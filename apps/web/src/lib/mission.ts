import { createHash } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { botPaused, hasAnalyticsScope, listConnections, recentComments, replyStats, type CommentRow } from "@yaos/comment-bot";
import { latestStats, type PlatformStats } from "@/lib/channel-stats";
import { listPlannedPosts } from "@/lib/upload-packages";

/**
 * Mission Control: everything that needs Kalyan, what each automation is doing, today's numbers
 * and a timeline. Built once here and used by the Mission Control page, the menu badge and
 * Hermes's `overview` tool, so the morning brief and the page always agree.
 */

export interface PendingCommentLite {
  id: string;
  platform: string;
  author: string | null;
  text: string;
  status: string;
}

export type NeedAction =
  | { kind: "retry-comments"; items: PendingCommentLite[] }
  | { kind: "bot-on-and-reply"; videoId: string; botOn: boolean; items: PendingCommentLite[] }
  | { kind: "bot-on"; videoId: string }
  | { kind: "link"; label: string; href: string };

export interface NeedItem {
  id: string;
  /** Fingerprint of what this is about; an ignored item reappears when it changes. */
  sig?: string;
  level: "red" | "amber";
  title: string;
  detail?: string;
  action?: NeedAction;
}

export type Light = "green" | "amber" | "red" | "grey";

export interface AutomationCard {
  id: string;
  name: string;
  light: Light;
  status: string;
  detail?: string;
  href: string;
}

export interface FeedItem {
  at: string;
  icon: string;
  text: string;
  level: "info" | "warn" | "error";
  href?: string;
}

export interface Glance {
  youtube: PlatformStats | null;
  instagram: PlatformStats | null;
  replied24h: number;
  failed24h: number;
  seen24h: number;
  newVideos7d: number;
  siteVisits: number;
}

export interface IgnoredNeed extends NeedItem {
  /** ISO time it comes back, or null for "ignored for good". */
  until: string | null;
}

export interface MissionData {
  needs: NeedItem[];
  ignored: IgnoredNeed[];
  glance: Glance;
  automations: AutomationCard[];
  feed: FeedItem[];
  generatedAt: string;
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const AGENT_LABEL: Record<string, string> = {
  IDEA_RESEARCH: "Idea research",
  VIEWER_VALUE: "Viewer Value Gate",
  PUBLISHING_STRATEGIST: "Ready-to-post package",
  COMPETITOR_ANALYST: "Reference research",
  TRUST_CLAIMS_RESEARCHER: "Fact check",
  EXPERIMENT_DESIGNER: "Experiment design",
  STORY_WRITER: "Script writing",
  PRODUCTION_DIRECTOR: "Production plan",
  ASSET_PLANNER: "Shot list",
};

/** "3 min ago", "2 h ago", "yesterday". */
export function ago(date: Date | string | null | undefined, now = Date.now()): string {
  if (!date) return "never";
  const ms = now - new Date(date).getTime();
  if (ms < MIN) return "just now";
  if (ms < HOUR) return `${Math.round(ms / MIN)} min ago`;
  if (ms < DAY) return `${Math.round(ms / HOUR)} h ago`;
  if (ms < 2 * DAY) return "yesterday";
  return `${Math.round(ms / DAY)} days ago`;
}

function kind(v: { platform: string; format: string | null }): string {
  if (v.platform === "YOUTUBE") return v.format === "SHORT" ? "YouTube Short" : "YouTube video";
  return v.format === "REEL" ? "Instagram Reel" : "Instagram post";
}

const short = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const cleanTitle = (t: string) => t.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, " ").replace(/\s{2,}/g, " ").trim() || t;
const lite = (c: CommentRow): PendingCommentLite => ({ id: c.id, platform: c.platform, author: c.authorName, text: c.commentText, status: c.status });

export async function getMissionData(): Promise<MissionData> {
  await ensureSchemaPatches();
  const now = Date.now();
  const since24h = new Date(now - DAY);

  const [videos, comments, counts, seen, stats, connections, beats, runs, projects, packages, events] = await Promise.all([
    db.select().from(schema.videos).where(eq(schema.videos.hidden, false)).orderBy(desc(schema.videos.publishedAt)).catch(() => []),
    recentComments(200).catch(() => [] as CommentRow[]),
    replyStats().catch(() => ({}) as Record<string, number>),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.commentReplies)
      .where(gt(schema.commentReplies.createdAt, since24h))
      .then((r) => r[0]?.n ?? 0)
      .catch(() => 0),
    latestStats().catch(() => ({ youtube: null, instagram: null })),
    listConnections().catch(() => []),
    db.select().from(schema.systemHeartbeats).catch(() => []),
    db.select().from(schema.agentRuns).orderBy(desc(schema.agentRuns.createdAt)).limit(40).catch(() => []),
    db.select().from(schema.projects).where(isNull(schema.projects.archivedAt)).orderBy(desc(schema.projects.updatedAt)).limit(20).catch(() => []),
    listPlannedPosts().catch(() => []),
    db.select().from(schema.activityLog).orderBy(desc(schema.activityLog.at)).limit(30).catch(() => []),
  ]);

  const byMedia = new Map(videos.map((v) => [`${v.platform}:${v.externalId}`, v]));
  const beat = new Map(beats.map((b) => [b.name, b]));
  const projectTitle = new Map(projects.map((p) => [p.id, p.title]));
  const needs: NeedItem[] = [];

  // --- Connections and automations that stopped -------------------------------------------
  const yt = connections.find((c) => c.platform === "YOUTUBE");
  const ig = connections.find((c) => c.platform === "INSTAGRAM");
  if (!yt) needs.push({ id: "conn-yt", level: "red", title: "YouTube isn't connected", detail: "The comment bot and video sync can't see YouTube.", action: { kind: "link", label: "Connect", href: "/comment-bot/setup" } });
  else if (!hasAnalyticsScope(yt.metadata))
    needs.push({ id: "yt-analytics", level: "amber", title: "YouTube Analytics is off", detail: "Views, watch % and subscribers per video need it. Reconnect YouTube once.", action: { kind: "link", label: "Turn on", href: "/analytics" } });
  if (!ig) needs.push({ id: "conn-ig", level: "red", title: "Instagram isn't connected", action: { kind: "link", label: "Connect", href: "/comment-bot/setup" } });
  else {
    const mode = (ig.metadata as { mode?: string } | null)?.mode;
    const exp = ig.accessTokenExpiresAt?.getTime();
    if (mode !== "unified" && exp && exp - now < 7 * DAY)
      needs.push({ id: "ig-token", level: "amber", title: "Instagram login expires soon", detail: `In ${Math.max(0, Math.round((exp - now) / DAY))} days. Reconnect Instagram to renew it.`, action: { kind: "link", label: "Reconnect", href: "/comment-bot/setup" } });
  }
  if (botPaused()) needs.push({ id: "paused", level: "amber", title: "The comment bot is paused", detail: "COMMENT_BOT_PAUSED is on in the site settings, so nobody gets replies." });
  if (/^(1|true|yes)$/i.test(process.env.COMMENT_BOT_DRY_RUN ?? "")) needs.push({ id: "dry-run", level: "amber", title: "The comment bot is in dry-run mode", detail: "It plans replies but posts nothing (COMMENT_BOT_DRY_RUN)." });

  const bot = beat.get("comment-bot");
  if (bot && now - bot.lastAt.getTime() > 10 * MIN)
    needs.push({ id: "bot-stalled", level: "red", title: `The comment bot hasn't run since ${ago(bot.lastAt, now)}`, detail: "It normally checks every minute. On the VPS: tail /var/log/kalyan-os-jobs.log" });
  else if (bot && !bot.ok) needs.push({ id: "bot-error", sig: bot.note ?? "", level: "red", title: "The comment bot hit a problem", detail: bot.note ?? undefined });
  const sync = beat.get("video-sync");
  if (sync && now - sync.lastAt.getTime() > 3 * HOUR) needs.push({ id: "sync-stalled", level: "amber", title: `New videos haven't been checked since ${ago(sync.lastAt, now)}`, detail: "It normally runs every hour." });
  else if (sync && !sync.ok) needs.push({ id: "sync-error", sig: sync.note ?? "", level: "amber", title: "The last video check had a problem", detail: sync.note ?? undefined });
  const update = beat.get("site-update");
  if (update && !update.ok) needs.push({ id: "update-failed", sig: update.lastAt.toISOString(), level: "red", title: "The last site update failed", detail: update.note ?? undefined });

  // --- Comments ---------------------------------------------------------------------------
  const failed = comments.filter(
    (c) => (c.status === "FAILED" && now - c.createdAt.getTime() < 7 * DAY) || (c.status === "PROCESSING" && now - c.updatedAt.getTime() > 3 * MIN),
  );
  if (failed.length)
    needs.push({
      id: "failed-comments",
      level: "red",
      title: `${failed.length} comment${failed.length === 1 ? "" : "s"} didn't get a reply`,
      detail: failed[0]?.error ? `Latest error: ${short(failed[0].error, 120)}` : undefined,
      action: { kind: "retry-comments", items: failed.map(lite) },
      sig: failed.map((c) => c.id).sort().join(","),
    });

  const botOff = new Map<string, CommentRow[]>();
  for (const c of comments) {
    if (c.status !== "SKIPPED" || !/Bot is off/i.test(c.skipReason ?? "") || now - c.createdAt.getTime() > 14 * DAY || !c.mediaId) continue;
    const key = `${c.platform}:${c.mediaId}`;
    botOff.set(key, [...(botOff.get(key) ?? []), c]);
  }
  for (const [key, list] of botOff) {
    const v = byMedia.get(key);
    if (!v) continue;
    needs.push({
      id: `bot-off-${v.id}`,
      level: "amber",
      title: `${list.length} comment${list.length === 1 ? "" : "s"} on “${short(cleanTitle(v.title))}” got no reply`,
      detail: v.botEnabled ? "The bot is on now; reply to them." : "Its bot was off. Turn it on and reply to them.",
      action: { kind: "bot-on-and-reply", videoId: v.id, botOn: v.botEnabled, items: list.map(lite) },
      sig: list.map((c) => c.id).sort().join(","),
    });
  }

  // --- Videos -----------------------------------------------------------------------------
  const recent = (v: (typeof videos)[number], days: number) => (v.publishedAt ? now - v.publishedAt.getTime() < days * DAY : false);
  const empty = videos.filter((v) => recent(v, 21) && !v.prompt?.trim() && !v.attachmentName && !v.zipName);
  for (const v of empty.slice(0, 3))
    needs.push({ id: `empty-${v.id}`, level: "amber", title: `New ${kind(v)} has no prompt or resource`, detail: short(cleanTitle(v.title), 90), action: { kind: "link", label: "Add", href: `/videos#v-${v.id}` } });
  if (empty.length > 3)
    needs.push({ id: "empty-more", sig: empty.slice(3).map((v) => v.id).sort().join(","), level: "amber", title: `${empty.length - 3} more new videos have no prompt or resource`, action: { kind: "link", label: "See them", href: "/videos" } });
  for (const v of videos.filter((x) => recent(x, 30) && x.keyword && (x.prompt?.trim() || x.attachmentName || x.zipName) && !x.botEnabled).slice(0, 5)) {
    if (botOff.has(`${v.platform}:${v.externalId}`)) continue; // already listed above with its comments
    needs.push({ id: `bot-off-video-${v.id}`, level: "amber", title: `Bot is off on “${short(cleanTitle(v.title))}”`, detail: `It has keyword ${v.keyword} and a ${v.attachmentName ? "file" : "prompt"} ready, but won't reply.`, action: { kind: "bot-on", videoId: v.id } });
  }
  const stale = packages.filter((p) => !p.matchedVideoIds.length && now - p.createdAt.getTime() > 7 * DAY);
  if (stale.length)
    needs.push({ id: "packages-stale", sig: stale.map((p) => p.id).sort().join(","), level: "amber", title: `${stale.length} upload-package video${stale.length === 1 ? " hasn't" : "s haven't"} matched a posted video in a week`, detail: "Posted under a different title? Pick the video by hand.", action: { kind: "link", label: "Fix", href: "/videos/packages" } });

  // --- Upload Packages (video → full package, waits for approval) --------------------------
  const videoPkgs = await db
    .select({ id: schema.videoPackages.id, title: schema.videoPackages.title, status: schema.videoPackages.status, error: schema.videoPackages.error })
    .from(schema.videoPackages)
    .where(inArray(schema.videoPackages.status, ["ready", "failed"]))
    .catch(() => []);
  for (const p of videoPkgs) {
    if (p.status === "ready")
      needs.push({ id: `vpkg-ready-${p.id}`, level: "amber", title: `Upload package ready: “${short(p.title)}”`, detail: "Check it and press Publish.", action: { kind: "link", label: "Review", href: `/packages/${p.id}` } });
    else
      needs.push({ id: `vpkg-failed-${p.id}`, sig: p.error ?? "", level: "red", title: `Upload package stopped: “${short(p.title)}”`, detail: p.error ? short(p.error, 140) : undefined, action: { kind: "link", label: "Open", href: `/packages/${p.id}` } });
  }

  // --- Studio -----------------------------------------------------------------------------
  const runsByProject = new Map<string, (typeof runs)[number][]>();
  for (const r of runs) runsByProject.set(r.projectId, [...(runsByProject.get(r.projectId) ?? []), r]);
  const ideaProjects = projects.filter((p) => p.currentStage === "IDEA_RESEARCH").map((p) => p.id);
  const scriptProjects = projects.filter((p) => p.currentStage === "SCRIPT_DRAFTED").map((p) => p.id);
  const [ideas, scripts, readyPackages] = await Promise.all([
    ideaProjects.length ? db.select({ projectId: schema.videoIdeas.projectId, selected: schema.videoIdeas.isSelected }).from(schema.videoIdeas).where(inArray(schema.videoIdeas.projectId, ideaProjects)) : [],
    scriptProjects.length ? db.select({ projectId: schema.scripts.projectId, status: schema.scripts.status }).from(schema.scripts).where(and(inArray(schema.scripts.projectId, scriptProjects), eq(schema.scripts.status, "DRAFT"))) : [],
    projects.length
      ? db
          .select({ projectId: schema.publishPackages.projectId, approvedAt: schema.publishPackages.approvedAt })
          .from(schema.publishPackages)
          .where(inArray(schema.publishPackages.projectId, projects.map((p) => p.id)))
          .catch(() => [])
      : [],
  ]);
  for (const p of projects) {
    const latest = runsByProject.get(p.id)?.[0];
    const running = latest && (latest.status === "RUNNING" || latest.status === "QUEUED") && now - latest.createdAt.getTime() < 16 * MIN;
    if (latest?.status === "FAILED" && now - latest.createdAt.getTime() < 3 * DAY) {
      needs.push({ id: `run-failed-${p.id}`, sig: latest.id, level: "red", title: `${AGENT_LABEL[latest.agentName] ?? latest.agentName} failed for “${short(p.title)}”`, detail: latest.errorDetails ? short(latest.errorDetails, 140) : undefined, action: { kind: "link", label: "Open", href: `/projects/${p.id}` } });
      continue;
    }
    if (running) continue;
    const projectIdeas = ideas.filter((i) => i.projectId === p.id);
    if (projectIdeas.length && !projectIdeas.some((i) => i.selected))
      needs.push({ id: `pick-${p.id}`, sig: String(projectIdeas.length), level: "amber", title: `Pick an idea for “${short(p.title)}”`, detail: `${projectIdeas.length} researched idea${projectIdeas.length === 1 ? "" : "s"} waiting.`, action: { kind: "link", label: "Pick", href: `/projects/${p.id}/ideas` } });
    const gate = p.valueGate as { ideaId?: string; decision?: string; score?: number; approvedAt?: string } | null;
    if (gate && gate.ideaId === p.selectedIdeaId && !gate.approvedAt)
      needs.push({
        id: `value-${p.id}`,
        sig: `${gate.ideaId}-${gate.decision}-${gate.score}`,
        level: "amber",
        title: `Viewer Value Gate says ${(gate.decision ?? "").toLowerCase()} for “${short(p.title)}”`,
        detail: `${Math.round(gate.score ?? 0)}/100. Apply the fixes, pick another idea, or go ahead anyway.`,
        action: { kind: "link", label: "Check", href: `/projects/${p.id}/value` },
      });
    if (scripts.some((s) => s.projectId === p.id))
      needs.push({ id: `script-${p.id}`, level: "amber", title: `Approve the script for “${short(p.title)}”`, action: { kind: "link", label: "Review", href: `/projects/${p.id}/script` } });
    if (readyPackages.some((r) => r.projectId === p.id && !r.approvedAt))
      needs.push({ id: `package-${p.id}`, level: "amber", title: `Approve the ready-to-post package for “${short(p.title)}”`, action: { kind: "link", label: "Review", href: `/projects/${p.id}/publish` } });
  }

  needs.sort((a, b) => (a.level === b.level ? 0 : a.level === "red" ? -1 : 1));

  // Ignored / snoozed items: hidden while the snooze lasts and nothing about them has changed.
  const ignores = await db.select().from(schema.missionIgnores).catch(() => []);
  const ignoreById = new Map(ignores.map((i) => [i.id, i]));
  const ignored: IgnoredNeed[] = [];
  const shown: NeedItem[] = [];
  for (const n of needs) {
    const ig = ignoreById.get(n.id);
    if (ig && ig.sig === needSig(n) && (!ig.until || ig.until.getTime() > now)) ignored.push({ ...n, until: ig.until?.toISOString() ?? null });
    else shown.push(n);
  }

  // --- Automations ------------------------------------------------------------------------
  const automations: AutomationCard[] = [];
  {
    const age = bot ? now - bot.lastAt.getTime() : Infinity;
    const light: Light = !bot ? "grey" : botPaused() ? "amber" : !bot.ok || age > 10 * MIN ? "red" : age > 3 * MIN ? "amber" : "green";
    automations.push({
      id: "comment-bot",
      name: "Comment bot",
      light,
      status: !bot ? "Waiting for its first run" : botPaused() ? "Paused" : `Last check ${ago(bot.lastAt, now)}`,
      detail: `${counts.REPLIED ?? 0} replies in 24 h${counts.FAILED ? ` · ${counts.FAILED} failed` : ""}${bot?.note ? ` · ${bot.note}` : ""}`,
      href: "/comment-bot",
    });
  }
  {
    const age = sync ? now - sync.lastAt.getTime() : Infinity;
    const light: Light = !sync ? "grey" : !sync.ok ? "amber" : age < 2 * HOUR ? "green" : age < 6 * HOUR ? "amber" : "red";
    automations.push({ id: "video-sync", name: "Video sync", light, status: sync ? `Last check ${ago(sync.lastAt, now)}` : "Waiting for its first run", detail: sync?.note ?? "Checks YouTube and Instagram every hour", href: "/videos" });
  }
  {
    const active = runs.filter((r) => (r.status === "RUNNING" || r.status === "QUEUED") && now - r.createdAt.getTime() < 16 * MIN);
    const last = runs.find((r) => r.status === "COMPLETED" || r.status === "FAILED");
    const recentFail = runs.find((r) => r.status === "FAILED" && now - r.createdAt.getTime() < DAY);
    automations.push({
      id: "studio",
      name: "Studio agents",
      light: active.length ? "green" : recentFail ? "red" : "grey",
      status: active.length
        ? `Working: ${active.map((r) => `${AGENT_LABEL[r.agentName] ?? r.agentName} for “${short(projectTitle.get(r.projectId) ?? "a project", 30)}”`).join(", ")}`
        : "Idle",
      detail: last ? `Last: ${AGENT_LABEL[last.agentName] ?? last.agentName} ${last.status === "FAILED" ? "failed" : "finished"} ${ago(last.finishedAt ?? last.createdAt, now)}` : "Start a new video to put them to work",
      href: "/projects",
    });
  }
  {
    const h = beat.get("hermes");
    const writesToday = events.filter((e) => e.source === "hermes" && now - e.at.getTime() < DAY).length;
    automations.push({
      id: "hermes",
      name: "Hermes",
      light: !h ? "grey" : now - h.lastAt.getTime() < DAY ? "green" : "grey",
      status: !h ? "Not connected yet" : `Last active ${ago(h.lastAt, now)}`,
      detail: h ? `${h.note ?? ""}${writesToday ? ` · ${writesToday} change${writesToday === 1 ? "" : "s"} today` : ""}` : "Connect it in Settings → Hermes",
      href: "/settings#hermes",
    });
  }
  {
    automations.push({
      id: "site-update",
      name: "Site updates",
      light: !update ? "grey" : update.ok ? "green" : "red",
      status: update ? `Last update ${ago(update.lastAt, now)}` : "No updates reported yet",
      detail: update?.note ?? "Installs new versions automatically",
      href: "/settings",
    });
  }

  // --- Feed -------------------------------------------------------------------------------
  const feed: FeedItem[] = [];
  for (const c of comments.slice(0, 40)) {
    const v = c.mediaId ? byMedia.get(`${c.platform}:${c.mediaId}`) : undefined;
    const where = c.platform === "YOUTUBE" ? "YouTube" : "Instagram";
    const who = c.authorName ? `@${c.authorName.replace(/^@/, "")}` : "a viewer";
    if (c.status === "REPLIED") {
      const what = c.action === "KEYWORD" || c.action === "KEYWORD_AND_ANSWER" ? `sent the ${c.matchedKeyword} ${c.privateReply ? "DM" : "link"}` : c.action === "AI_ANSWER" ? "answered a question" : "said thanks";
      feed.push({ at: c.updatedAt.toISOString(), icon: "💬", level: "info", text: `Replied to ${who} on ${where}: ${what}${v ? ` (“${short(cleanTitle(v.title), 40)}”)` : ""}`, href: "/comment-bot" });
    } else if (c.status === "FAILED") {
      feed.push({ at: c.updatedAt.toISOString(), icon: "⚠️", level: "error", text: `Reply to ${who} on ${where} failed${c.error ? `: ${short(c.error, 80)}` : ""}`, href: "/comment-bot" });
    }
  }
  for (const v of videos.filter((x) => now - x.createdAt.getTime() < 14 * DAY).slice(0, 15))
    feed.push({ at: v.createdAt.toISOString(), icon: "🎬", level: "info", text: `New ${kind(v)} found: “${short(cleanTitle(v.title))}”`, href: `/videos#v-${v.id}` });
  for (const r of runs.filter((x) => x.status === "COMPLETED" || x.status === "FAILED").slice(0, 15))
    feed.push({
      at: (r.finishedAt ?? r.createdAt).toISOString(),
      icon: "🤖",
      level: r.status === "FAILED" ? "error" : "info",
      text: `${AGENT_LABEL[r.agentName] ?? r.agentName} ${r.status === "FAILED" ? "failed" : "finished"} for “${short(projectTitle.get(r.projectId) ?? "a project", 40)}”`,
      href: `/projects/${r.projectId}`,
    });
  const ICON: Record<string, string> = { hermes: "🧠", deploy: "🚀", "video-sync": "🎬", "comment-bot": "💬", packages: "📦", admin: "⚙️", studio: "🎯" };
  for (const e of events) {
    const href = (e.meta as { href?: string } | null)?.href?.replace(/^https?:\/\/[^/]+/, "");
    feed.push({ at: e.at.toISOString(), icon: e.level === "error" ? "⚠️" : ICON[e.source] ?? "•", level: e.level as FeedItem["level"], text: e.summary, ...(href ? { href } : {}) });
  }
  feed.sort((a, b) => b.at.localeCompare(a.at));

  return {
    needs: shown,
    ignored,
    glance: {
      youtube: stats.youtube,
      instagram: stats.instagram,
      replied24h: counts.REPLIED ?? 0,
      failed24h: counts.FAILED ?? 0,
      seen24h: seen,
      newVideos7d: videos.filter((v) => now - v.createdAt.getTime() < 7 * DAY).length,
      siteVisits: videos.reduce((n, v) => n + (v.pageViews ?? 0), 0),
    },
    automations,
    feed: feed.slice(0, 40),
    generatedAt: new Date(now).toISOString(),
  };
}

/** The fingerprint stored when an item is ignored (short hash of its sig, or its id). */
export function needSig(n: Pick<NeedItem, "id" | "sig">): string {
  return createHash("sha1").update(`${n.id}|${n.sig ?? ""}`).digest("hex").slice(0, 16);
}
