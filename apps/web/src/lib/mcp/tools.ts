import { afterGate } from "@/lib/autopilot";
import { resourceUrl } from "@/lib/packages/site-resources";
import { approvePackageCore, approveValueGateCore } from "@/lib/gates";
import type { StoredIdeaReport, StoredValueGate, Suggestion } from "@yaos/agents";
import { desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import {
  clearPromptLibraryCache,
  getCommentRow,
  processStoredComment,
  recentComments,
  replyStats,
  replyWithText,
  resolveContentKind,
  splitKeywords,
  type CommentRow,
} from "@yaos/comment-bot";
import {
  approveScriptVersion,
  requestScript,
  selectIdea,
  AGENT_STEPS,
  isAgentStep,
  isIdeaResearchReport,
  isScriptPlan,
  FORMAT_LABELS,
  LANGUAGE_LABELS,
  VIDEO_TYPE_LABELS,
  isVideoType,
  type ScriptFormat,
  type ScriptLanguage,
  type ScriptPlan,
} from "@yaos/agents";
import { CONTENT_TYPES, type ContentType } from "@yaos/shared";
import { latestStats } from "@/lib/channel-stats";
import { startAgentStep } from "@/lib/agent-jobs";
import { createProjectRecord } from "@/lib/projects-core";
import { importUploadPackage, linkPlannedPost, listPlannedPosts } from "@/lib/upload-packages";
import { refreshPublicSite } from "@/lib/public-data";
import { readAttachment, readUpload } from "@/lib/prompt-import";
import { driveSettings, folderIdFrom, folderUrl, listDriveVideos, scanDriveFolder, setDriveFolder, setDriveVideo, CHECK_EVERY_MS } from "@/lib/drive-videos";
import { setAttachment } from "@/lib/video-files";
import { numberedImages } from "@/lib/packages/telegram-pictures";
import { applyToYouTube as applyStudioThumbnail, createJob as createThumbnailJob, getJob as getThumbnailJob, jobImages, JOB_STATUS, listJobs as listThumbnailJobs, redoJob as redoThumbnailJob } from "@/lib/thumbnail-studio";
import { approvePackage as approveVideoPackage, approvePictures, createDrivePackage, getPackage as getVideoPackage, listPackages as listVideoPackages, postToInstagram, redoPart, retryPackage } from "@/lib/packages/core";
import { STATUS_LABEL as PACKAGE_STATUS } from "@/lib/packages/pipeline";
import { runVideoSync } from "@/lib/video-sync";
import { getMissionData } from "@/lib/mission";

/**
 * The tools Hermes (or any MCP client holding the key) can use in AI with Kalyan OS. Reads are
 * free to call; writes change the site, the videos or post replies, and say so in their
 * description so the agent confirms with the creator first.
 */

type Json = Record<string, unknown>;
export interface Tool {
  name: string;
  description: string;
  inputSchema: Json;
  /** Changes something (shown in the description; the Kalyan OS skill asks Hermes to confirm these). */
  write: boolean;
  run(args: Json): Promise<unknown>;
}

const site = () => (process.env.SITE_URL ?? process.env.URL ?? "").replace(/\/$/, "");
type VideoRow = typeof schema.videos.$inferSelect;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown, d: number, max: number) => Math.min(max, Math.max(1, Number.isFinite(Number(v)) ? Number(v) : d));
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

function kindLabel(v: Pick<VideoRow, "platform" | "format">): string {
  if (v.platform === "YOUTUBE") return v.format === "SHORT" ? "YouTube Short" : "YouTube video";
  return v.format === "REEL" ? "Instagram Reel" : "Instagram post";
}

function videoSummary(v: VideoRow) {
  return {
    id: v.id,
    title: v.title,
    type: kindLabel(v),
    published: v.publishedAt?.toISOString().slice(0, 10) ?? null,
    keyword: v.keyword,
    has_content: Boolean(v.prompt?.trim() || v.attachmentName || v.zipName),
    content_kind: resolveContentKind(v),
    file: v.attachmentName,
    zip: v.zipName,
    bot_on: v.botEnabled,
    hidden: v.hidden,
    views: v.views,
    page: `${site()}/v/${v.slug}`,
    watch: v.watchUrl,
  };
}

/** A video by id, by its page slug, "latest" (optionally "latest short/reel/youtube/instagram"), or words from its title. */
async function findVideo(ref: unknown): Promise<VideoRow> {
  const r = str(ref);
  if (!r) throw new Error("Say which video: its id, 'latest', 'latest short', or words from its title.");
  if (isUuid(r)) {
    const [v] = await db.select().from(schema.videos).where(eq(schema.videos.id, r));
    if (v) return v;
  }
  const [bySlug] = await db.select().from(schema.videos).where(eq(schema.videos.slug, r));
  if (bySlug) return bySlug;
  const latest = r.toLowerCase().match(/^(latest|newest|last)\s*(short|reel|video|youtube|instagram|post)?$/);
  const all = await db.select().from(schema.videos).where(eq(schema.videos.hidden, false)).orderBy(desc(schema.videos.publishedAt));
  if (latest) {
    const want = latest[2];
    const pick = all.find((v) =>
      !want ? true
      : want === "short" ? v.platform === "YOUTUBE" && v.format === "SHORT"
      : want === "reel" ? v.platform === "INSTAGRAM" && v.format === "REEL"
      : want === "youtube" || want === "video" ? v.platform === "YOUTUBE"
      : v.platform === "INSTAGRAM",
    );
    if (pick) return pick;
  }
  const words = r.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const scored = all
    .map((v) => ({ v, score: words.filter((w) => `${v.title} ${v.keyword ?? ""}`.toLowerCase().includes(w)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) throw new Error(`No video matches "${r}". Use list_videos to see them.`);
  if (scored.length > 1 && scored[0]!.score === scored[1]!.score && scored[0]!.score < words.length) {
    throw new Error(
      `"${r}" matches several videos: ${scored.slice(0, 5).map((x) => `${kindLabel(x.v)} "${x.v.title}" (id ${x.v.id})`).join("; ")}. Use the id.`,
    );
  }
  return scored[0]!.v;
}

async function findProject(ref: unknown) {
  const r = str(ref);
  if (isUuid(r)) {
    const [p] = await db.select().from(schema.projects).where(eq(schema.projects.id, r));
    if (p) return p;
  }
  const rows = await db
    .select()
    .from(schema.projects)
    .where(r && r !== "latest" ? or(ilike(schema.projects.title, `%${r}%`), ilike(schema.projects.seedIdea, `%${r}%`)) : undefined)
    .orderBy(desc(schema.projects.createdAt))
    .limit(1);
  if (!rows[0]) throw new Error(`No Studio project matches "${r}". Use list_projects.`);
  return rows[0];
}

function commentSummary(c: CommentRow, videos: Map<string, VideoRow>) {
  const v = c.mediaId ? videos.get(`${c.platform}:${c.mediaId}`) : undefined;
  return {
    id: c.id,
    platform: c.platform,
    author: c.authorName,
    text: c.commentText,
    when: c.createdAt.toISOString(),
    status: c.status,
    what_bot_did: c.action,
    reply: c.publicReply,
    dm: c.privateReply,
    why_no_reply: c.skipReason,
    error: c.error,
    video: v ? { id: v.id, title: v.title, bot_on: v.botEnabled } : null,
  };
}

async function videosForComments(comments: CommentRow[]) {
  const ids = [...new Set(comments.map((c) => c.mediaId).filter((x): x is string => Boolean(x)))];
  const rows = ids.length ? await db.select().from(schema.videos).where(inArray(schema.videos.externalId, ids)) : [];
  return new Map(rows.map((v) => [`${v.platform}:${v.externalId}`, v]));
}

function changed() {
  clearPromptLibraryCache();
  refreshPublicSite();
}

/** Downloads a file for a video (Google Drive "anyone with the link" files work too). */
async function downloadFile(url: string): Promise<File> {
  let target = url;
  const drive = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (drive) target = `https://drive.google.com/uc?export=download&id=${drive[1]}`;
  const docs = url.match(/docs\.google\.com\/document\/d\/([\w-]+)/);
  if (docs) target = `https://docs.google.com/document/d/${docs[1]}/export?format=pdf`;
  const res = await fetch(target, { redirect: "follow", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Couldn't download the file (${res.status}). Make sure the link is public.`);
  const type = res.headers.get("content-type") ?? "";
  if (type.includes("text/html")) throw new Error("That link opens a web page, not a file. Share it as 'Anyone with the link' or use a direct download link.");
  const disposition = res.headers.get("content-disposition") ?? "";
  const fromHeader = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1];
  const ext = type.includes("pdf") ? "pdf" : type.includes("wordprocessingml") ? "docx" : type.includes("markdown") ? "md" : "txt";
  const name = decodeURIComponent(fromHeader ?? "") || (docs ? "document.pdf" : url.split("/").pop()?.split("?")[0] || `file.${ext}`);
  return new File([await res.arrayBuffer()], /\.(pdf|docx|md|txt)$/i.test(name) ? name : `${name}.${ext}`, { type });
}

async function attach(video: VideoRow, file: File) {
  const stored = await readAttachment(file); // size (5 MB) and type checks
  const text = await readUpload(file).catch(() => null);
  await setAttachment(video.id, stored);
  if (!video.prompt?.trim() && text?.text) {
    await db.update(schema.videos).set({ prompt: text.text, promptSource: "file", promptFilename: stored.name, updatedAt: new Date() }).where(eq(schema.videos.id, video.id));
  }
  changed();
  return { ok: true, video: video.title, file: stored.name, size_kb: Math.round(stored.size / 1024), page: `${site()}/v/${video.slug}` };
}

export const TOOLS: Tool[] = [
  // ------------------------------------------------------------------ read
  {
    name: "overview",
    write: false,
    description:
      "START HERE. What needs Kalyan's attention right now (needs_you: the same red/amber list as the Mission Control page), each automation's status, today's numbers, plus details: comments the bot failed on, new videos with no prompt/resource, upload-package videos still waiting, Studio projects in progress, plus subscriber/follower numbers and bot reply counts for the last 24 hours.",
    inputSchema: { type: "object", properties: {} },
    async run() {
      await ensureSchemaPatches();
      const [videos, comments, stats, counts, packages, projects] = await Promise.all([
        db.select().from(schema.videos).where(eq(schema.videos.hidden, false)).orderBy(desc(schema.videos.publishedAt)),
        recentComments(60),
        latestStats(),
        replyStats().catch(() => ({})),
        listPlannedPosts(),
        db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)).limit(5),
      ]);
      const vmap = await videosForComments(comments);
      const mission = await getMissionData();
      const failed = comments.filter((c) => c.status === "FAILED" || (c.status === "PROCESSING" && Date.now() - c.updatedAt.getTime() > 60_000));
      const botOff = comments.filter((c) => c.status === "SKIPPED" && /Bot is off/.test(c.skipReason ?? "")).slice(0, 10);
      return {
        // Same list as the Mission Control page: red = urgent, amber = should do soon. Empty = all clear.
        needs_you: mission.needs.map((n) => ({
          level: n.level,
          title: n.title,
          detail: n.detail,
          link: n.action?.kind === "link" ? `${site()}${n.action.href}` : `${site()}/mission`,
        })),
        ignored_count: mission.ignored.length,
        automations: mission.automations.map((a) => ({ name: a.name, light: a.light, status: a.status, detail: a.detail })),
        today: mission.glance,
        youtube: stats.youtube,
        instagram: stats.instagram,
        bot_last_24h: counts,
        failed_comments: failed.map((c) => commentSummary(c, vmap)),
        comments_skipped_because_bot_off: botOff.map((c) => commentSummary(c, vmap)),
        videos_needing_content: videos.filter((v) => !v.prompt?.trim() && !v.attachmentName && !v.zipName).slice(0, 15).map(videoSummary),
        videos_with_bot_on: videos.filter((v) => v.botEnabled).length,
        newest_videos: videos.slice(0, 5).map(videoSummary),
        upload_packages_waiting: packages.filter((p) => !p.matchedVideoIds.length).map((p) => ({ id: p.id, label: p.label, keywords: p.keywords })),
        studio_projects: projects.map((p) => ({ id: p.id, title: p.title, stage: p.currentStage, updated: p.updatedAt.toISOString() })),
      };
    },
  },
  {
    name: "list_videos",
    write: false,
    description: "List Kalyan's YouTube videos/Shorts and Instagram Reels/posts with keyword, whether they have a prompt/resource, bot on/off, views and public page link.",
    inputSchema: {
      type: "object",
      properties: {
        platform: { type: "string", enum: ["youtube", "instagram", "all"], default: "all" },
        filter: { type: "string", enum: ["all", "needs_content", "ready", "bot_on", "bot_off", "hidden"], default: "all" },
        search: { type: "string", description: "Words from the title or keyword" },
        limit: { type: "number", default: 20 },
      },
    },
    async run(a) {
      let rows = await db.select().from(schema.videos).orderBy(desc(schema.videos.publishedAt));
      const p = str(a.platform);
      if (p === "youtube") rows = rows.filter((v) => v.platform === "YOUTUBE");
      if (p === "instagram") rows = rows.filter((v) => v.platform === "INSTAGRAM");
      const f = str(a.filter) || "all";
      const has = (v: VideoRow) => Boolean(v.prompt?.trim() || v.attachmentName || v.zipName);
      rows = rows.filter((v) =>
        f === "hidden" ? v.hidden
        : v.hidden ? false
        : f === "needs_content" ? !has(v)
        : f === "ready" ? has(v)
        : f === "bot_on" ? v.botEnabled
        : f === "bot_off" ? !v.botEnabled
        : true,
      );
      const q = str(a.search).toLowerCase();
      if (q) rows = rows.filter((v) => `${v.title} ${v.keyword ?? ""}`.toLowerCase().includes(q));
      return rows.slice(0, num(a.limit, 20, 100)).map(videoSummary);
    },
  },
  {
    name: "get_video",
    write: false,
    description: "Full details of one video: description, keyword, the prompt/resource text (first 3000 characters), attached file, bot switch, stats and links. 'video' can be an id, 'latest', 'latest short', 'latest reel', or words from the title.",
    inputSchema: { type: "object", properties: { video: { type: "string" } }, required: ["video"] },
    async run(a) {
      const v = await findVideo(a.video);
      return {
        ...videoSummary(v),
        description: v.description?.slice(0, 1500) ?? null,
        name: v.resourceTitle,
        content_text: v.prompt?.slice(0, 3000) ?? null,
        content_kind_setting: v.contentKind ?? "automatic",
        extra_link: v.extraLink,
        duration_seconds: v.durationSeconds,
        stats: { views: v.views, watch_minutes: v.watchMinutes, avg_view_percent: v.avgViewPercent, subscribers_gained: v.subscribersGained, likes: v.likes, comments: v.commentsCount, site_visits: v.pageViews },
        file_download: v.attachmentName ? `${site()}/v/${v.slug}/file` : null,
        zip_download: v.zipName ? `${site()}/v/${v.slug}/zip` : null,
      };
    },
  },
  {
    name: "analytics",
    write: false,
    description: "Channel numbers (YouTube subscribers, Instagram followers, 7-day change) and the best and weakest recent videos by views, watch % and subscribers gained.",
    inputSchema: { type: "object", properties: { limit: { type: "number", default: 10 } } },
    async run(a) {
      const [stats, videos] = await Promise.all([latestStats(), db.select().from(schema.videos).where(eq(schema.videos.hidden, false)).orderBy(desc(schema.videos.publishedAt))]);
      const withViews = videos.filter((v) => v.views !== null);
      const n = num(a.limit, 10, 50);
      const row = (v: VideoRow) => ({ title: v.title, type: kindLabel(v), published: v.publishedAt?.toISOString().slice(0, 10), views: v.views, avg_view_percent: v.avgViewPercent, subscribers_gained: v.subscribersGained, site_visits: v.pageViews });
      return {
        youtube: stats.youtube,
        instagram: stats.instagram,
        note: withViews.length ? undefined : "No per-video YouTube Analytics yet. Turn on YouTube Analytics (Reconnect YouTube) to get views and watch %.",
        latest_videos: videos.slice(0, n).map(row),
        top_by_views: [...withViews].sort((x, y) => (y.views ?? 0) - (x.views ?? 0)).slice(0, n).map(row),
        top_by_subscribers: [...withViews].sort((x, y) => (y.subscribersGained ?? 0) - (x.subscribersGained ?? 0)).slice(0, n).map(row),
      };
    },
  },
  {
    name: "list_comments",
    write: false,
    description: "Recent YouTube and Instagram comments the comment bot saw, what it replied, and which failed or got no reply. Use the comment id with reply_to_comment or retry_comment.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["needs_attention", "failed", "replied", "no_reply", "all"], default: "all" },
        platform: { type: "string", enum: ["youtube", "instagram", "all"], default: "all" },
        limit: { type: "number", default: 20 },
      },
    },
    async run(a) {
      let rows = await recentComments(200);
      const p = str(a.platform);
      if (p === "youtube") rows = rows.filter((c) => c.platform === "YOUTUBE");
      if (p === "instagram") rows = rows.filter((c) => c.platform === "INSTAGRAM");
      const s = str(a.status) || "all";
      rows = rows.filter((c) =>
        s === "failed" ? c.status === "FAILED"
        : s === "replied" ? c.status === "REPLIED"
        : s === "no_reply" ? c.status === "SKIPPED"
        : s === "needs_attention" ? c.status === "FAILED" || (c.status === "SKIPPED" && /Bot is off|keyword/i.test(c.skipReason ?? ""))
        : true,
      );
      rows = rows.slice(0, num(a.limit, 20, 100));
      const vmap = await videosForComments(rows);
      return rows.map((c) => commentSummary(c, vmap));
    },
  },
  {
    name: "list_upload_packages",
    write: false,
    description: "Videos imported from Claude's upload packages: keyword, prompt name, and whether each has been matched to its posted video yet.",
    inputSchema: { type: "object", properties: {} },
    async run() {
      const [posts, videos] = await Promise.all([listPlannedPosts(), db.select({ id: schema.videos.id, title: schema.videos.title }).from(schema.videos)]);
      const titles = new Map(videos.map((v) => [v.id, v.title]));
      return posts.map((p) => ({
        id: p.id,
        label: p.label,
        keywords: p.keywords,
        prompt_name: p.promptName,
        status: p.matchedVideoIds.length ? "set up" : "waiting for the video",
        matched_videos: p.matchedVideoIds.map((id) => titles.get(id) ?? id),
        note: p.note,
      }));
    },
  },
  {
    name: "list_projects",
    write: false,
    description: "Studio video projects (the pre-production pipeline: idea research → references → claims → script → production plan → shot list) with their current stage.",
    inputSchema: { type: "object", properties: { limit: { type: "number", default: 10 } } },
    async run(a) {
      const rows = await db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)).limit(num(a.limit, 10, 50));
      return rows.map((p) => ({ id: p.id, title: p.title, stage: p.currentStage, content_type: p.contentType, created: p.createdAt.toISOString().slice(0, 10), link: `${site()}/projects/${p.id}` }));
    },
  },
  {
    name: "get_project",
    write: false,
    description: "One Studio project: stage, researched ideas (with ids for select_idea), the selected idea, the latest script (status and text), and whether an AI step is still running.",
    inputSchema: { type: "object", properties: { project: { type: "string", description: "Project id, words from its title, or 'latest'" } }, required: ["project"] },
    async run(a) {
      const p = await findProject(a.project);
      const [ideas, scripts, runs, [pkg]] = await Promise.all([
        db.select().from(schema.videoIdeas).where(eq(schema.videoIdeas.projectId, p.id)).orderBy(desc(schema.videoIdeas.overallScore)),
        db.select().from(schema.scripts).where(eq(schema.scripts.projectId, p.id)).orderBy(desc(schema.scripts.version)).limit(1),
        db.select().from(schema.agentRuns).where(eq(schema.agentRuns.projectId, p.id)).orderBy(desc(schema.agentRuns.createdAt)).limit(6),
        db.select().from(schema.publishPackages).where(eq(schema.publishPackages.projectId, p.id)),
      ]);
      const script = scripts[0];
      return {
        id: p.id,
        title: p.title,
        stage: p.currentStage,
        link: `${site()}/projects/${p.id}`,
        ideas: [...ideas].sort((x, y) => (x.rank ?? 99) - (y.rank ?? 99)).slice(0, 10).map((i) => ({ id: i.id, rank: i.rank, title: i.workingTitle, hook: i.hook, score: i.overallScore, selected: i.isSelected, why_now: i.whyNow })),
        idea_research: (() => {
          const r = p.ideaReport;
          if (!isIdeaResearchReport(r)) return null;
          const sug = (s: Suggestion) => ({ idea_id: s.ideaId, title: s.title, hook: s.hook, angle: s.angle, format: s.format, effort: s.effort, score: s.score, why: s.whyItWillWork, picked: Boolean(s.ideaId && s.ideaId === p.selectedIdeaId) });
          return {
            status: r.status,
            phase: r.phase,
            focus: r.focus,
            topics: r.topics,
            top_references: (r.references ?? []).map((c, n) => ({
              rank: n + 1,
              channel: c.channelTitle ?? c.name,
              subscribers: c.subscribers,
              video: c.reference ? { title: c.reference.title, url: c.reference.url, views: c.reference.views, views_per_hour: c.reference.viewsPerHour, vs_normal: c.reference.vsNormal, reach_pct: c.reference.reach, engagement_pct: c.reference.engagement, score: c.reference.score, age_days: c.reference.ageDays } : null,
              why_it_works: c.whyItWorks,
              suggestions: c.suggestions.map(sug),
            })),
            followed_creators: (r.followed ?? []).filter((c) => c.reference).map((c) => ({ creator: c.channelTitle ?? c.name, title: c.reference!.title, url: c.reference!.url, views: c.reference!.views })),
            market_now: r.market ? { summary: r.market.summary, trends: r.market.trends, gap_ideas: r.market.gapIdeas.map(sug) } : null,
            creators: r.creators.map((c) => ({
              creator: c.channelTitle ?? c.name,
              found_by_hermes: Boolean(c.discovered),
              reference: c.reference ? { title: c.reference.title, url: c.reference.url, views: c.reference.views, vs_normal: c.reference.vsNormal, age_days: c.reference.ageDays, short: c.reference.isShort } : null,
              why_it_works: c.whyItWorks,
              note: c.note,
              suggestions: c.suggestions.map(sug),
            })),
            errors: r.errors,
          };
        })(),
        idea_lab: (() => {
          const r = p.ideaReport as StoredIdeaReport | null;
          return r && !isIdeaResearchReport(r) ? { verdict: r.verdict, best: r.best, competitor_watch: r.competitorWatch, market_gap: r.marketGap } : null;
        })(),
        value_gate: (() => {
          const g = p.valueGate as StoredValueGate | null;
          return g && g.ideaId === p.selectedIdeaId ? { decision: g.decision, score: g.score, approved: Boolean(g.approvedAt), top_fixes: g.topFixes, blockers: g.blockers, promise: g.promise } : null;
        })(),
        latest_script: script ? { id: script.id, version: script.version, status: script.status, writing: isScriptPlan(script.plan) ? script.plan.status : undefined, words: script.estimatedWordCount, text: script.narrationMarkdown.slice(0, 6000), more: "Use get_script for the parts, the reference study and part ids." } : null,
        recent_ai_steps: runs.map((r) => ({ agent: r.agentName, status: r.status, model: r.providerUsed, error: r.errorDetails, at: r.createdAt.toISOString() })),
        ready_to_post: pkg
          ? {
              link: `${site()}/projects/${p.id}/publish`,
              titles: (pkg.titleOptions ?? []).map((t) => ({ title: t.title, score: t.score, chosen: t.title === pkg.selectedTitle })),
              thumbnails: pkg.thumbnailConcepts,
              description: pkg.description,
              hashtags: pkg.hashtags,
              pinned_comment: pkg.pinnedComment,
              instagram_caption: pkg.instagramCaption,
              comment_keyword: pkg.commentKeyword,
              resource: { name: pkg.resourceName, kind: pkg.resourceKind, text: pkg.resourceText?.slice(0, 4000) },
              checklist: pkg.checklist,
              shorts: pkg.shortsIdeas,
              approved: Boolean(pkg.approvedAt),
            }
          : null,
        steps_available: AGENT_STEPS,
      };
    },
  },
  {
    name: "get_brand_notes",
    write: false,
    description: "Kalyan's 'About me' notes that the comment bot's AI uses to answer viewer questions in his voice (gear, schedule, FAQs, links).",
    inputSchema: { type: "object", properties: {} },
    async run() {
      const [s] = await db.select({ about: schema.siteSettings.about, tagline: schema.siteSettings.tagline }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1));
      return { about: s?.about ?? "", tagline: s?.tagline ?? "" };
    },
  },

  // ------------------------------------------------------------------ write
  {
    name: "update_video",
    write: true,
    description:
      "WRITE: change a video's card. Set the comment keyword(s) (comma-separated), the prompt or resource text, its display name, whether viewers see it as a 'prompt' or 'resource', an extra link, the comment bot switch, or hide it. Only the fields you pass change. Changes show on the public site and in bot replies straight away.",
    inputSchema: {
      type: "object",
      properties: {
        video: { type: "string", description: "Video id, 'latest', 'latest short', 'latest reel', or words from the title" },
        keyword: { type: "string", description: "e.g. 'IMMICH' or 'GAME, GAMES'. Empty string removes it." },
        content_text: { type: "string", description: "The prompt or resource text viewers get. Empty string removes it." },
        name: { type: "string", description: "Display name, e.g. 'Immich setup guide'" },
        content_kind: { type: "string", enum: ["prompt", "resource", "automatic"] },
        extra_link: { type: "string" },
        bot_enabled: { type: "boolean", description: "Turn the comment bot on/off for this video" },
        hidden: { type: "boolean" },
      },
      required: ["video"],
    },
    async run(a) {
      const v = await findVideo(a.video);
      const set: Partial<typeof schema.videos.$inferInsert> = { updatedAt: new Date() };
      if (typeof a.keyword === "string") set.keyword = splitKeywords(a.keyword).join(", ") || null;
      if (typeof a.content_text === "string") {
        set.prompt = a.content_text.trim() || null;
        set.promptSource = a.content_text.trim() ? "hermes" : null;
      }
      if (typeof a.name === "string") set.resourceTitle = a.name.trim().slice(0, 200) || null;
      if (typeof a.content_kind === "string") set.contentKind = a.content_kind === "prompt" || a.content_kind === "resource" ? a.content_kind : null;
      if (typeof a.extra_link === "string") set.extraLink = /^https?:\/\//.test(a.extra_link.trim()) ? a.extra_link.trim() : null;
      if (typeof a.bot_enabled === "boolean") set.botEnabled = a.bot_enabled;
      if (typeof a.hidden === "boolean") set.hidden = a.hidden;
      await db.update(schema.videos).set(set).where(eq(schema.videos.id, v.id));
      changed();
      const [after] = await db.select().from(schema.videos).where(eq(schema.videos.id, v.id));
      return { ok: true, video: videoSummary(after!) };
    },
  },
  {
    name: "attach_file_from_url",
    write: true,
    description:
      "WRITE: attach a document (PDF, Word .docx, .md or .txt, up to 5 MB) to a video from a link: a public Google Drive file, a Google Doc (sent as PDF), GitHub raw link or any direct download. The website then shows it as a formatted document with a Download button, and the bot sends its download link.",
    inputSchema: { type: "object", properties: { video: { type: "string" }, url: { type: "string" } }, required: ["video", "url"] },
    async run(a) {
      const v = await findVideo(a.video);
      return attach(v, await downloadFile(str(a.url)));
    },
  },
  {
    name: "attach_file",
    write: true,
    description: "WRITE: attach a document you already have (e.g. a file Kalyan sent on Telegram) to a video. Pass the file as base64. PDF, .docx, .md or .txt, up to about 4 MB.",
    inputSchema: {
      type: "object",
      properties: { video: { type: "string" }, filename: { type: "string", description: "e.g. Immich_Setup_Guide.pdf" }, base64: { type: "string" } },
      required: ["video", "filename", "base64"],
    },
    async run(a) {
      const v = await findVideo(a.video);
      const bytes = Buffer.from(str(a.base64).replace(/^data:[^,]+,/, ""), "base64");
      return attach(v, new File([bytes], str(a.filename) || "resource.pdf"));
    },
  },
  {
    name: "remove_file",
    write: true,
    description: "WRITE: remove the attached document from a video.",
    inputSchema: { type: "object", properties: { video: { type: "string" } }, required: ["video"] },
    async run(a) {
      const v = await findVideo(a.video);
      await setAttachment(v.id, null);
      changed();
      return { ok: true, video: v.title };
    },
  },
  {
    name: "import_upload_package",
    write: true,
    description:
      "WRITE: import an upload package (the Markdown Claude writes for a batch of videos). Every video in it that offers something for a comment keyword is remembered; already-posted videos are set up now (keyword, prompt, bot on) and the rest are set up automatically when they go live.",
    inputSchema: { type: "object", properties: { markdown: { type: "string" } }, required: ["markdown"] },
    async run(a) {
      const summary = await importUploadPackage(str(a.markdown));
      changed();
      return summary;
    },
  },
  {
    name: "link_package_to_video",
    write: true,
    description: "WRITE: if an upload-package item matched the wrong video (or none), set it up on the right one. Get item ids from list_upload_packages.",
    inputSchema: { type: "object", properties: { package_item: { type: "string" }, video: { type: "string" } }, required: ["package_item", "video"] },
    async run(a) {
      const v = await findVideo(a.video);
      const note = await linkPlannedPost(str(a.package_item), v.id);
      changed();
      return { ok: true, note };
    },
  },
  {
    name: "reply_to_comment",
    write: true,
    description: "WRITE, PUBLIC: post Kalyan's own reply under a comment on YouTube or Instagram (visible to everyone). Get the comment id from list_comments or overview. Always show Kalyan the exact text and get a yes first.",
    inputSchema: { type: "object", properties: { comment_id: { type: "string" }, text: { type: "string" } }, required: ["comment_id", "text"] },
    async run(a) {
      const r = await replyWithText(str(a.comment_id), str(a.text));
      return { ok: true, posted_on: r.platform, to: r.author };
    },
  },
  {
    name: "retry_comment",
    write: true,
    description: "WRITE, PUBLIC: let the comment bot try a failed or skipped comment again now (after fixing the problem, e.g. turning the video's bot on). It posts the bot's normal reply.",
    inputSchema: { type: "object", properties: { comment_id: { type: "string" } }, required: ["comment_id"] },
    async run(a) {
      const row = await getCommentRow(str(a.comment_id));
      if (!row) throw new Error("That comment isn't in the Comment Bot list.");
      return processStoredComment(row.id);
    },
  },
  {
    name: "sync_videos_now",
    write: true,
    description: "Check YouTube and Instagram for new videos right now (normally this happens every hour) and refresh stats. New videos appear with the bot off.",
    inputSchema: { type: "object", properties: {} },
    async run() {
      const report = await runVideoSync();
      changed();
      return report;
    },
  },
  {
    name: "start_idea_research",
    write: true,
    description:
      "WRITE: Step 1 of a new video, Idea & Research. Use when Kalyan says 'start idea research', 'find me video ideas', 'what should I make next'. With a focus topic it researches that; without one it picks the hottest AI topics now. Finds the 5 best videos on it from all of YouTube (last 30 days, ranked by outlier, views/hour, reach, engagement), writes 3 ideas in Kalyan's style from each plus 3 market-gap ideas, and shows what his followed creators did on it. Runs in the background (1-3 minutes); a Telegram message arrives when it's ready. Then use get_project to read it and select_idea to pick one.",
    inputSchema: { type: "object", properties: { focus: { type: "string", description: "Optional topic to lean towards, e.g. 'Claude Code' or 'AI for small business'" } } },
    async run(a) {
      const p = await createProjectRecord({ seedIdea: str(a.focus) }, "AGENT");
      return { ok: true, project_id: p.id, title: p.title, link: `${site()}/projects/${p.id}/ideas`, next: "Idea & Research is running. Check get_project in about 2 minutes (or wait for the Telegram message)." };
    },
  },
  {
    name: "start_new_video",
    write: true,
    description:
      "WRITE: start a new Studio video project from an idea. The AI researches and scores video ideas in the background (1-3 minutes); then use get_project to see them and select_idea to pick one.",
    inputSchema: {
      type: "object",
      properties: {
        idea: { type: "string", description: "The topic or seed idea" },
        content_type: { type: "string", enum: [...CONTENT_TYPES] },
        duration_minutes: { type: "number", description: "Target length; 1 for a Short" },
        language: { type: "string", default: "en" },
      },
      required: ["idea"],
    },
    async run(a) {
      const type = (CONTENT_TYPES as readonly string[]).includes(str(a.content_type)) ? (str(a.content_type) as ContentType) : undefined;
      const p = await createProjectRecord(
        { seedIdea: str(a.idea), contentType: type, targetDurationMinutes: a.duration_minutes ? num(a.duration_minutes, 8, 60) : undefined, language: str(a.language) || "en" },
        "AGENT",
      );
      return { ok: true, project_id: p.id, title: p.title, link: `${site()}/projects/${p.id}/ideas`, next: "Idea research is running. Check get_project in about 2 minutes." };
    },
  },
  {
    name: "select_idea",
    write: true,
    description: "WRITE: pick which researched idea a Studio project goes ahead with (idea_id comes from get_project's idea_research suggestions). This finishes Step 1; ask Kalyan whether to continue to the script (Step 2).",
    inputSchema: { type: "object", properties: { project: { type: "string" }, idea_id: { type: "string" } }, required: ["project", "idea_id"] },
    async run(a) {
      const p = await findProject(a.project);
      await selectIdea(db, p.id, str(a.idea_id), "Hermes");
      await afterGate(p.id, "idea");
      return {
        ok: true,
        link: `${site()}/projects/${p.id}/script`,
        next: "Step 1 is done. Ask Kalyan: continue to the script? If yes, ask which format (long YouTube video, YouTube Short or Instagram Reel) and which language (English, Telugu + English mix, or Telugu), then call write_script.",
      };
    },
  },
  {
    name: "run_studio_step",
    write: true,
    description:
      "WRITE: run one AI step of a Studio project in the background: ideas (Idea Lab: verdict, competitor watch, 10 ranked ideas), value (Viewer Value Gate for the chosen idea), references (competitor videos), claims (fact check), methodology (experiment design), script (write the script), production (production plan; needs an approved script), assets (shot list), publish (the ready-to-post package: titles, thumbnail ideas, description, hashtags, pinned comment, Instagram caption, comment keyword + what viewers get, checklist; it also sets up the comment bot for when the video goes live). Takes 1-5 minutes; check with get_project.",
    inputSchema: {
      type: "object",
      properties: { project: { type: "string" }, step: { type: "string", enum: [...AGENT_STEPS] } },
      required: ["project", "step"],
    },
    async run(a) {
      const p = await findProject(a.project);
      const step = str(a.step);
      if (!isAgentStep(step)) throw new Error(`Unknown step. Use one of: ${AGENT_STEPS.join(", ")}`);
      await startAgentStep(p.id, step);
      return { ok: true, project: p.title, step, link: `${site()}/projects/${p.id}`, next: "Running in the background. Check get_project in 1-5 minutes." };
    },
  },
  {
    name: "write_script",
    write: true,
    description:
      "WRITE: Step 2 of a new video, Script. The site first checks the facts and exact steps on the web and picks the video type (unless one is given), then studies the reference videos behind the picked idea and writes a detailed teleprompter script, like Kalyan talking to a friend, split into parts (opening hook, background and main question, 4-6 connected ideas, mid-video rehook, mid-video subscribe moment, payoff, ending CTA), following Kalyan's Script Director guide. It also gives the video concept, a Freestyle Cue Sheet, production notes and viewer resources. Also use it to write the whole script again (pass notes with what to change). Runs in the background (2-5 minutes); a Telegram message arrives when it's ready. Then use get_script.",
    inputSchema: {
      type: "object",
      properties: {
        project: { type: "string", description: "Project id, words from its title, or 'latest'" },
        format: { type: "string", enum: ["long", "short", "reel"], description: "long = long YouTube video (8-10 min), short = YouTube Short, reel = Instagram Reel" },
        language: { type: "string", enum: ["english", "telugu_english", "telugu"], description: "telugu_english = Telugu + English mix written in English letters" },
        video_type: { type: "string", enum: ["auto", "tutorial", "test", "news", "comparison", "explainer", "list", "github", "challenge"], description: "Optional, default auto (the site picks the best type). github = GitHub Goldmine (1, 3 or 5 repos), challenge = build challenge. Each type tells the story differently." },
        notes: { type: "string", description: "Optional: anything the script should include, or what to change when writing it again" },
      },
      required: ["project", "format", "language"],
    },
    async run(a) {
      const p = await findProject(a.project);
      const format = ({ long: "LONG", short: "SHORT", reel: "REEL" } as Record<string, ScriptFormat>)[str(a.format).toLowerCase()];
      const language = ({ english: "en", telugu_english: "te-en", telugu: "te" } as Record<string, ScriptLanguage>)[str(a.language).toLowerCase()];
      if (!format || !language) throw new Error("format must be long, short or reel; language must be english, telugu_english or telugu.");
      const t = str(a.video_type).toUpperCase();
      const videoType = isVideoType(t) ? t : "AUTO";
      await requestScript(db, p.id, { kind: "full", format, language, videoType, feedback: str(a.notes).slice(0, 2000) || undefined });
      await startAgentStep(p.id, "script");
      return { ok: true, project: p.title, link: `${site()}/projects/${p.id}/script`, next: `Checking the facts, then writing a ${FORMAT_LABELS[format]} script in ${LANGUAGE_LABELS[language]}. Check get_script in about 3 minutes (or wait for the Telegram message).` };
    },
  },
  {
    name: "get_script",
    write: false,
    description: "Step 2: a project's script. Returns whether it's still being written, the latest finished version (or a chosen version): its parts (id, label, text to read, cues in [brackets] aren't spoken), what Hermes learned from the reference videos, the comment keyword, and whether it's approved.",
    inputSchema: { type: "object", properties: { project: { type: "string" }, version: { type: "number", description: "Optional version number; default the latest finished one" } }, required: ["project"] },
    async run(a) {
      const p = await findProject(a.project);
      const rows = (await db.select().from(schema.scripts).where(eq(schema.scripts.projectId, p.id)).orderBy(desc(schema.scripts.version))).filter((r) => isScriptPlan(r.plan));
      const latest = rows[0]?.plan as ScriptPlan | undefined;
      const done = rows.filter((r) => (r.plan as ScriptPlan).status === "done");
      const row = (a.version ? done.find((r) => r.version === Number(a.version)) : undefined) ?? done[0];
      const plan = row?.plan as ScriptPlan | undefined;
      return {
        link: `${site()}/projects/${p.id}/script`,
        writing: latest?.status === "writing",
        doing_now: latest?.status === "writing" ? latest.phase : undefined,
        last_error: latest?.status === "failed" ? latest.error : undefined,
        versions: done.map((r) => ({ version: r.version, approved: r.status === "APPROVED" })),
        script:
          row && plan
            ? {
                id: row.id,
                version: row.version,
                approved: row.status === "APPROVED",
                format: FORMAT_LABELS[plan.request.format],
                language: LANGUAGE_LABELS[plan.request.language],
                title: plan.title,
                keyword: plan.keyword,
                words: row.estimatedWordCount,
                minutes: row.estimatedDurationSeconds ? Math.round((row.estimatedDurationSeconds / 60) * 10) / 10 : null,
                video_type: plan.videoType ? VIDEO_TYPE_LABELS[plan.videoType] : undefined,
                facts_checked: plan.research
                  ? { summary: plan.research.summary, facts: plan.research.facts, steps: plan.research.steps, kept_out: plan.research.avoid }
                  : undefined,
                concept: plan.concept,
                study: plan.study,
                cue_sheet: plan.cueSheet,
                parts: plan.parts.map((x) => ({ part_id: x.id, kind: x.kind, label: x.label, purpose: x.purpose, seconds: x.seconds, text: x.text, on_screen: x.visual })),
                production_notes: plan.production,
                viewer_resources: plan.resources,
              }
            : null,
        next: row ? "Send the script part by part (label + text). Ask if he wants to change any part (rewrite_script_part), write it again (write_script with notes) or approve it (approve_script)." : latest?.status === "writing" ? "Still writing. Check again in a minute." : "No script yet: call write_script.",
      };
    },
  },
  {
    name: "rewrite_script_part",
    write: true,
    description: "WRITE: Step 2: rewrite ONE part of the latest script (part_id from get_script) following Kalyan's feedback, keeping the rest. Makes a new version; the old one is kept. Takes under a minute; then get_script.",
    inputSchema: {
      type: "object",
      properties: { project: { type: "string" }, part_id: { type: "string" }, feedback: { type: "string", description: "What Kalyan wants changed in this part" } },
      required: ["project", "part_id", "feedback"],
    },
    async run(a) {
      const p = await findProject(a.project);
      const rows = (await db.select().from(schema.scripts).where(eq(schema.scripts.projectId, p.id)).orderBy(desc(schema.scripts.version))).filter((r) => isScriptPlan(r.plan) && r.plan.status === "done");
      const from = rows.find((r) => (r.plan as ScriptPlan).parts.some((x) => x.id === str(a.part_id)));
      if (!from) throw new Error("No script part with that part_id. Call get_script for the ids.");
      const plan = from.plan as ScriptPlan;
      if (!str(a.feedback)) throw new Error("Pass the feedback: what should change in this part.");
      await requestScript(db, p.id, { kind: "part", format: plan.request.format, language: plan.request.language, fromScriptId: from.id, partId: str(a.part_id), feedback: str(a.feedback).slice(0, 2000) });
      await startAgentStep(p.id, "script");
      return { ok: true, link: `${site()}/projects/${p.id}/script`, next: "Rewriting that part. Check get_script in about 30-60 seconds." };
    },
  },
  {
    name: "approve_script",
    write: true,
    description: "WRITE: Step 2: approve a project's script (the latest finished version, or the version given). This finishes Step 2; it doesn't start any later step.",
    inputSchema: { type: "object", properties: { project: { type: "string" }, version: { type: "number" } }, required: ["project"] },
    async run(a) {
      const p = await findProject(a.project);
      const rows = (await db.select().from(schema.scripts).where(eq(schema.scripts.projectId, p.id)).orderBy(desc(schema.scripts.version))).filter(
        (r) => !isScriptPlan(r.plan) || r.plan.status === "done",
      );
      const script = (a.version ? rows.find((r) => r.version === Number(a.version)) : undefined) ?? rows[0];
      if (!script) throw new Error("This project has no script yet. Call write_script first.");
      await approveScriptVersion(db, p.id, script.id, "Kalyan (via Hermes)");
      return { ok: true, version: script.version, link: `${site()}/projects/${p.id}/script`, next: "Step 2 is done. Step 3 is the next one being built." };
    },
  },
  {
    name: "approve_value_gate",
    write: true,
    description: "WRITE: approve the Viewer Value Gate for a Studio project (needed when it said IMPROVE or DECLINE and Kalyan wants to go ahead anyway, or when Autopilot is off). With Autopilot on, research and the script then run by themselves.",
    inputSchema: { type: "object", properties: { project: { type: "string" } }, required: ["project"] },
    async run(a) {
      const p = await findProject(a.project);
      const r = await approveValueGateCore(p.id, "Kalyan (via Hermes)");
      return { ok: true, ...r };
    },
  },
  {
    name: "approve_package",
    write: true,
    description: "WRITE: mark a Studio project's ready-to-post package as approved (the last gate). The comment bot is already set up for when the video goes live.",
    inputSchema: { type: "object", properties: { project: { type: "string" } }, required: ["project"] },
    async run(a) {
      const p = await findProject(a.project);
      await approvePackageCore(p.id);
      return { ok: true, link: `${site()}/projects/${p.id}/publish`, next: "Post the video with the chosen title; the bot switches on when it goes live." };
    },
  },
  {
    name: "update_brand_notes",
    write: true,
    description: "WRITE: update the 'About me' notes the comment bot's AI uses to answer viewers (gear, schedule, FAQs, links). mode 'append' adds to the end; 'replace' overwrites.",
    inputSchema: {
      type: "object",
      properties: { notes: { type: "string" }, mode: { type: "string", enum: ["append", "replace"], default: "append" } },
      required: ["notes"],
    },
    async run(a) {
      const [s] = await db.select({ about: schema.siteSettings.about }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1));
      const notes = str(a.notes);
      const about = (str(a.mode) === "replace" ? notes : [s?.about ?? "", notes].filter(Boolean).join("\n\n")).slice(0, 8000);
      await db
        .insert(schema.siteSettings)
        .values({ id: 1, about })
        .onConflictDoUpdate({ target: schema.siteSettings.id, set: { about, updatedAt: new Date() } });
      changed();
      return { ok: true, length: about.length };
    },
  },
  {
    name: "make_upload_package",
    write: true,
    description:
      "WRITE: Kalyan's finished, edited video → a full YouTube + Instagram upload package. Use when he sends a Google Drive link and says 'make the upload package', 'upload this', 'prepare this video'. The app downloads the video (the Drive file must be shared as 'Anyone with the link'), transcribes it with ElevenLabs, you (Hermes) understand it, write 5 titles, description, tags, hashtags, pinned comment, Instagram caption and cover text, write the resource for every 'comment WORD' promise in the video, make thumbnails and covers, and every part is scored (90+ needed, lower parts are rewritten). Nothing is uploaded until he approves. Takes 5-15 minutes; a Telegram message arrives when it's ready. Then use get_upload_package and approve_upload_package.",
    inputSchema: {
      type: "object",
      properties: {
        drive_url: { type: "string", description: "Google Drive file link" },
        notes: { type: "string", description: "Anything Kalyan said about it: topic, links to add, what the resource should be" },
        platforms: { type: "array", items: { type: "string", enum: ["youtube", "instagram"] }, description: "Leave empty to decide from the video (vertical ≤3 min → both; longer → YouTube)" },
      },
      required: ["drive_url"],
    },
    async run(a) {
      const p = await createDrivePackage({ url: str(a.drive_url), notes: str(a.notes), platforms: Array.isArray(a.platforms) ? (a.platforms as unknown[]).map(String) : [] });
      return { ok: true, package_id: p.id, link: `${site()}/packages/${p.id}`, next: "It's downloading. Tell Kalyan it'll be ready in about 5-15 minutes (he gets a Telegram message), then use get_upload_package." };
    },
  },
  {
    name: "list_upload_packages_v2",
    write: false,
    description: "Kalyan's recent video upload packages (made from his edited videos) with their status: working, ready for his OK, published or stopped.",
    inputSchema: { type: "object", properties: {} },
    async run() {
      const rows = await listVideoPackages(15);
      return rows.map((r) => ({ id: r.id, title: r.title, status: PACKAGE_STATUS[r.status] ?? r.status, platforms: r.platforms, created: r.createdAt, link: `${site()}/packages/${r.id}` }));
    },
  },
  {
    name: "get_upload_package",
    write: false,
    description: "Read one video upload package: status, the chosen YouTube title and the other options, description, tags, Instagram caption, resources, the score per part (90+ needed), and links. Use it to show Kalyan the package before he approves.",
    inputSchema: { type: "object", properties: { package_id: { type: "string" } }, required: ["package_id"] },
    async run(a) {
      const r = await getVideoPackage(str(a.package_id));
      if (!r) throw new Error("No such upload package");
      const c = r.content;
      return {
        id: r.id,
        title: r.title,
        status: PACKAGE_STATUS[r.status] ?? r.status,
        error: r.error,
        platforms: r.platforms,
        link: `${site()}/packages/${r.id}`,
        youtube_draft: r.youtubeVideoId ? `https://youtu.be/${r.youtubeVideoId} (${r.youtubePrivacy})` : null,
        instagram: r.instagramPermalink,
        mode: r.publishMode
          ? "drafts: approving saves YouTube as a Private draft and sets up the comment bot; Instagram waits for post_upload_package_to_instagram"
          : "publish: approving posts everywhere",
        instagram_waiting: r.publishMode === "draft" && r.status === "published" && !r.instagramMediaId && r.platforms.includes("instagram"),
        from_drive_doc: Boolean(r.sourceDoc),
        pictures: (await numberedImages(r.id)).map((i) => ({ picture: `${i.kind} ${i.number}`, chosen: i.chosen, score: i.score, concept: i.concept })),
        promises: r.analysis?.promises ?? [],
        reviews: r.reviews,
        youtube: c ? { title: c.youtube.title, other_titles: c.youtube.titles.map((t) => t.title), description: c.youtube.description, tags: c.youtube.tags, hashtags: c.youtube.hashtags, pinned_comment: c.youtube.pinnedComment } : null,
        instagram_post: c ? c.instagram : null,
        resources: c ? c.resources.map((x) => ({ keyword: x.keyword, name: x.name, kind: x.kind, page: x.slug ? resourceUrl(x.slug) : null, pdf: x.slug ? `${resourceUrl(x.slug)}/pdf` : null, preview: x.content.slice(0, 600) })) : [],
        checks: c?.checks ?? [],
        latest: r.log.slice(-5).map((l) => l.message),
      };
    },
  },
  {
    name: "redo_upload_package_part",
    write: true,
    description: "WRITE: rewrite one part of a ready upload package with Kalyan's feedback (part: youtube = titles/description/tags, instagram = caption/hashtags, resources = the files viewers get, thumbnails = new thumbnails and covers). It's scored again (90+ needed). Takes 1-5 minutes.",
    inputSchema: {
      type: "object",
      properties: { package_id: { type: "string" }, part: { type: "string", enum: ["youtube", "instagram", "resources", "thumbnails"] }, feedback: { type: "string" } },
      required: ["package_id", "part", "feedback"],
    },
    async run(a) {
      const part = str(a.part) as "youtube" | "instagram" | "resources" | "thumbnails";
      if (!["youtube", "instagram", "resources", "thumbnails"].includes(part)) throw new Error("part must be youtube, instagram, resources or thumbnails");
      await redoPart(str(a.package_id), part, str(a.feedback));
      return { ok: true, next: "Redoing in the background. Check get_upload_package in a couple of minutes." };
    },
  },
  {
    name: "make_thumbnails",
    write: true,
    description:
      "WRITE: Thumbnail Studio. Make 3 thumbnail concepts for any YouTube video (Kalyan's own or not) with his Thumbnail Director rules. Pass the link and any notes he gave. It reads the video, plans, draws and scores them in the background (5-15 minutes) and sends them to his Telegram. Nothing changes on YouTube.",
    inputSchema: { type: "object", properties: { url: { type: "string" }, notes: { type: "string" } }, required: ["url"] },
    async run(a) {
      const row = await createThumbnailJob({ url: str(a.url), notes: str(a.notes) || null });
      return { job_id: row.id, link: `${site()}/thumbnails/${row.id}`, next: "Working. The pictures arrive on Telegram in 5-15 minutes; get_thumbnails shows progress." };
    },
  },
  {
    name: "get_thumbnails",
    write: false,
    description: "Read Thumbnail Studio jobs. With job_id: its status, what the video is about, and the thumbnails by number with scores and concepts. Without: the latest jobs.",
    inputSchema: { type: "object", properties: { job_id: { type: "string" } } },
    async run(a) {
      if (!str(a.job_id)) return { jobs: (await listThumbnailJobs(10)).map((j) => ({ job_id: j.id, title: j.title, status: JOB_STATUS[j.status] ?? j.status, video: `https://youtu.be/${j.youtubeId}`, on_youtube: Boolean(j.appliedAt) })) };
      const j = await getThumbnailJob(str(a.job_id));
      if (!j) throw new Error("No such thumbnail job");
      return {
        job_id: j.id,
        title: j.title,
        video: `https://youtu.be/${j.youtubeId}`,
        status: JOB_STATUS[j.status] ?? j.status,
        error: j.error,
        about: j.analysis?.summary ?? null,
        link: `${site()}/thumbnails/${j.id}`,
        thumbnails: (await jobImages(j.id)).map((i) => ({ thumbnail: i.number, best: i.chosen, score: i.score, concept: i.concept, on_youtube: i.id === j.appliedImageId })),
        latest: j.log.slice(-4).map((l) => l.message),
      };
    },
  },
  {
    name: "redo_thumbnails",
    write: true,
    description: "WRITE: make 3 new thumbnails for a Thumbnail Studio job with Kalyan's feedback (e.g. 'more dramatic', 'my face bigger'). They're sent to Telegram again.",
    inputSchema: { type: "object", properties: { job_id: { type: "string" }, feedback: { type: "string" } }, required: ["job_id", "feedback"] },
    async run(a) {
      await redoThumbnailJob(str(a.job_id), str(a.feedback));
      return { ok: true, next: "Making new ones (5-15 minutes). They arrive on Telegram." };
    },
  },
  {
    name: "set_youtube_thumbnail",
    write: true,
    description:
      "WRITE, PUBLIC: put one Thumbnail Studio picture on its YouTube video (changes the live thumbnail; only works for videos on Kalyan's channel). Only when he clearly says to put that number on YouTube.",
    inputSchema: { type: "object", properties: { job_id: { type: "string" }, thumbnail: { type: "number" } }, required: ["job_id", "thumbnail"] },
    async run(a) {
      const n = typeof a.thumbnail === "number" ? Math.round(a.thumbnail) : Number(str(a.thumbnail));
      if (!Number.isFinite(n)) throw new Error("thumbnail must be a number");
      const r = await applyStudioThumbnail(str(a.job_id), { number: n });
      return { ok: true, thumbnail: r.number, video: r.url };
    },
  },
  {
    name: "approve_upload_package_pictures",
    write: true,
    description:
      "WRITE, PUBLIC: Kalyan OKs the pictures the site sent him on Telegram (numbered \"Thumbnail 2\", \"Cover 1\"). Pass the numbers he picked (leave one out to keep the ⭐ best one). This uploads straight away: drafts mode (get_upload_package mode) saves to YouTube as a Private draft and Instagram waits; publish mode makes it public on YouTube and posts the Reel, so for publish mode confirm with him first that it goes public. If he wants changes instead, use redo_upload_package_part with part thumbnails.",
    inputSchema: {
      type: "object",
      properties: {
        package_id: { type: "string" },
        thumbnail: { type: "number", description: "The thumbnail number he picked" },
        cover: { type: "number", description: "The Instagram cover number he picked" },
      },
      required: ["package_id"],
    },
    async run(a) {
      const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);
      const r = await approvePictures(str(a.package_id), { thumbnail: num(a.thumbnail), cover: num(a.cover) });
      const row = await getVideoPackage(str(a.package_id));
      return {
        ok: true,
        chosen: r.chosen,
        next:
          row?.publishMode === "draft"
            ? "Saving to YouTube as a Private draft now. A Telegram message arrives when it's done; Instagram waits for post_upload_package_to_instagram."
            : "Publishing now. A Telegram message arrives when it's live.",
      };
    },
  },
  {
    name: "approve_upload_package",
    write: true,
    description: "WRITE, PUBLIC: publish a ready upload package. Only when Kalyan clearly says to publish/approve it. Uploads the video to YouTube and makes it public (or schedules it with publish_at), posts the Instagram Reel, and switches on the comment bot resource. Confirm the title and platforms with him first.",
    inputSchema: {
      type: "object",
      properties: { package_id: { type: "string" }, publish_at: { type: "string", description: "Optional ISO time to schedule on YouTube, e.g. 2026-12-05T18:30:00+05:30" } },
      required: ["package_id"],
    },
    async run(a) {
      const at = str(a.publish_at) ? new Date(str(a.publish_at)) : null;
      if (at && Number.isNaN(at.getTime())) throw new Error("publish_at isn't a valid time");
      await approveVideoPackage(str(a.package_id), at);
      return { ok: true, next: "Publishing. A Telegram message arrives when it's live; get_upload_package shows the links." };
    },
  },
  {
    name: "post_upload_package_to_instagram",
    write: true,
    description:
      "WRITE, PUBLIC: post a drafts-mode package's Reel to Instagram now (it goes live straight away: Instagram has no drafts for apps). Only when Kalyan clearly says to post it on Instagram. get_upload_package shows instagram_waiting.",
    inputSchema: { type: "object", properties: { package_id: { type: "string" } }, required: ["package_id"] },
    async run(a) {
      await postToInstagram(str(a.package_id));
      return { ok: true, next: "Posting. get_upload_package shows the Instagram link when it's live (1-3 minutes)." };
    },
  },
  {
    name: "retry_upload_package",
    write: true,
    description: "WRITE: try a stopped upload package again from the step that failed (after fixing the cause, e.g. sharing the Drive file or connecting YouTube).",
    inputSchema: { type: "object", properties: { package_id: { type: "string" } }, required: ["package_id"] },
    async run(a) {
      await retryPackage(str(a.package_id));
      return { ok: true };
    },
  },
  {
    name: "list_drive_videos",
    write: false,
    description:
      "READ: the finished videos found in Kalyan's Google Drive folder (checked every 12 hours), each with its setup guide, and whether it is waiting for his OK, on the website's Video library, or hidden. Use when he asks about Drive videos, the video library, or what's waiting for approval.",
    inputSchema: { type: "object", properties: { status: { type: "string", enum: ["new", "approved", "hidden", "all"], description: "Default: all" } } },
    async run(a) {
      const site = process.env.SITE_URL ?? "";
      const want = str(a.status) || "all";
      const [{ folderId, checkedAt }, rows] = await Promise.all([driveSettings(), listDriveVideos()]);
      const label = { new: "waiting for your OK", approved: "on the website", hidden: "hidden" } as Record<string, string>;
      return {
        folder: folderUrl(folderId),
        last_checked: checkedAt?.toISOString() ?? null,
        next_check: checkedAt ? new Date(checkedAt.getTime() + CHECK_EVERY_MS).toISOString() : "within a minute",
        admin_page: `${site}/videos/drive`,
        library_page: `${site}/library`,
        videos: rows
          .filter((v) => want === "all" || v.status === want)
          .map((v) => ({
            video_id: v.id,
            title: v.title,
            summary: v.summary,
            status: v.status,
            status_label: label[v.status] ?? v.status,
            video_file: v.fileName,
            guide_file: v.guideName ?? "no guide found yet",
            guide_link: v.guideName ? `${site}/library/${v.slug}/guide` : null,
            zip: v.zipName ? `${site}/library/${v.slug}/zip` : null,
            page: v.status === "approved" ? `${site}/library/${v.slug}` : null,
            found_at: v.createdAt.toISOString(),
          })),
      };
    },
  },
  {
    name: "check_drive_videos_now",
    write: true,
    description: "WRITE: check Kalyan's Google Drive folder for new videos right now instead of waiting for the 12-hour check. New ones wait for his OK. Use when he says he added a video to the folder.",
    inputSchema: { type: "object", properties: {} },
    async run() {
      const r = await scanDriveFolder();
      return { files_in_folder: r.files, new_videos: r.added, new_guides_for: r.guidesAdded, new_zips_for: r.zips, problems: r.problems, next: r.added.length ? "Show him the new ones (list_drive_videos) and ask whether to approve." : "Nothing new." };
    },
  },
  {
    name: "approve_drive_video",
    write: true,
    description:
      "WRITE, PUBLIC: put a Drive video on the website's Video library (aiwithkalyan.com/library) with its setup guide. Only when Kalyan clearly says to approve it. Optional title / summary change it first. Use action 'hide' to hide it, or 'unapprove' to take it off the website (back to waiting).",
    inputSchema: {
      type: "object",
      properties: {
        video_id: { type: "string", description: "From list_drive_videos" },
        action: { type: "string", enum: ["approve", "hide", "unapprove", "save"], description: "Default: approve. 'save' only changes the title / summary." },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["video_id"],
    },
    async run(a) {
      const action = (str(a.action) || "approve") as "approve" | "hide" | "unapprove" | "save";
      if (!["approve", "hide", "unapprove", "save"].includes(action)) throw new Error("action must be approve, hide, unapprove or save");
      const v = await setDriveVideo(str(a.video_id), action, { title: a.title === undefined ? undefined : str(a.title), summary: a.summary === undefined ? undefined : str(a.summary) });
      refreshPublicSite();
      const site = process.env.SITE_URL ?? "";
      return { ok: true, title: v.title, status: v.status, page: v.status === "approved" ? `${site}/library/${v.slug}` : null };
    },
  },
  {
    name: "set_drive_folder",
    write: true,
    description: "WRITE: change which Google Drive folder is checked for finished videos. Only when Kalyan gives a new folder link. The folder must be shared as 'Anyone with the link: Viewer'.",
    inputSchema: { type: "object", properties: { folder_link: { type: "string" } }, required: ["folder_link"] },
    async run(a) {
      const id = folderIdFrom(str(a.folder_link));
      if (!id) throw new Error("That isn't a Google Drive folder link (https://drive.google.com/drive/folders/…)");
      await setDriveFolder(id);
      return { ok: true, folder: folderUrl(id), next: "Call check_drive_videos_now to read it." };
    },
  },
];

export const TOOL_MAP = new Map(TOOLS.map((t) => [t.name, t]));

