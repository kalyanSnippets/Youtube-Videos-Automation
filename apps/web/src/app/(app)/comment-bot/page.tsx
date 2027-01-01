import { publicRepliesOffUntil, sendsViaPage, instagramHourlyCap, instagramPausedUntil, instagramRepliesLastHour, instagramUsage, listConnections, queueCounts, recentComments, replyStats, resolveLLM, usagePercent, type CommentRow } from "@yaos/comment-bot";
import Image from "next/image";
import { inArray } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import { formatRelativeTime, indiaTime } from "@/lib/utils";
import { videoDetailParts, videoKind } from "@/lib/video-details";
import { cleanTitle } from "@/lib/video-match";
import { thumbSrc } from "@/lib/public-data";
import { BotHeader } from "./bot-header";
import { RowSend, SendProgress, type PendingComment } from "./send-progress";
import { ConfirmForm } from "@/components/confirm-form";
import { hideCommentAction } from "@/lib/actions/manage";
import { sendQueuedInstagramNow, recheckInstagramPage } from "@/lib/actions/comment-bot";

export const dynamic = "force-dynamic";

const STUCK_MS = 60_000;

function isStuck(c: CommentRow): boolean {
  return c.status === "PROCESSING" && Date.now() - c.updatedAt.getTime() > STUCK_MS;
}

function statusPill(c: CommentRow): { label: string; className: string } {
  if (isStuck(c)) return { label: "Stuck", className: "bg-status-danger/10 text-status-danger border-status-danger/30" };
  switch (c.status) {
    case "REPLIED":
      return { label: "Replied", className: "bg-status-success/10 text-status-success border-status-success/30" };
    case "FAILED":
      return { label: "Failed", className: "bg-status-danger/10 text-status-danger border-status-danger/30" };
    case "SKIPPED":
      return { label: "No reply", className: "bg-bg-raised text-text-dim border-border" };
    case "QUEUED":
      return { label: "Waiting", className: "bg-status-warning/10 text-status-warning border-status-warning/30" };
    case "DRY_RUN":
      return { label: "Dry run", className: "bg-accent-purple/10 text-accent-purple border-accent-purple/30" };
    default:
      return { label: "Sending…", className: "bg-accent-cyan/10 text-accent-cyan border-accent-cyan/30" };
  }
}

function whatHappened(c: CommentRow): string | null {
  switch (c.action) {
    case "KEYWORD":
      return `Sent the ${c.matchedKeyword} prompt`;
    case "KEYWORD_AND_ANSWER":
      return `Answered and sent the ${c.matchedKeyword} prompt`;
    case "AI_ANSWER":
      return "Answered the question";
    case "GENERAL":
      return "Said thanks";
    default:
      return null;
  }
}

type VideoRow = typeof schema.videos.$inferSelect;

/** The videos these comments were left on, keyed "PLATFORM:external id". */
async function videosFor(comments: CommentRow[]): Promise<Map<string, VideoRow>> {
  const ids = [...new Set(comments.map((c) => c.mediaId).filter((id): id is string => Boolean(id)))];
  if (!ids.length) return new Map();
  const rows = await db.select().from(schema.videos).where(inArray(schema.videos.externalId, ids)).catch(() => [] as VideoRow[]);
  return new Map(rows.map((v) => [`${v.platform}:${v.externalId}`, v]));
}

function VideoBadge({ v }: { v: VideoRow }) {
  const portrait = v.format === "SHORT" || v.format === "REEL";
  const details = [videoKind(v), ...videoDetailParts(v)];
  return (
    <a href={v.watchUrl} target="_blank" rel="noopener" className="group mb-2 flex items-center gap-2.5 rounded-lg bg-bg-raised/60 p-1.5 pr-3 hover:bg-bg-raised">
      <span className={`relative shrink-0 overflow-hidden rounded bg-bg-raised ${portrait ? "h-12 w-7" : "h-10 w-16"}`}>
        <Image src={thumbSrc(v)} alt="" fill sizes="56px" className="object-cover" unoptimized />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-medium text-text group-hover:text-accent-cyan">{cleanTitle(v.title) || v.title}</span>
        <span className="block truncate text-[11px] text-text-dim tabular-nums">{details.join(" · ")}</span>
        <span className="block truncate text-[11px]">
          <span className={v.botEnabled ? "text-status-success" : "text-text-faint"}>Bot {v.botEnabled ? "on" : "off"}</span>
          {v.keyword && <span className="text-text-dim"> · keyword <span className="text-accent-cyan">{v.keyword}</span></span>}
        </span>
      </span>
    </a>
  );
}

function toPending(c: CommentRow): PendingComment {
  return { id: c.id, platform: c.platform, author: c.authorName, text: c.commentText, status: isStuck(c) ? "FAILED" : c.status };
}

export default async function CommentBotActivityPage() {
  const [connections, comments, stats, queue, pausedUntil, usage, thisHour] = await Promise.all([
    listConnections().catch(() => []),
    recentComments(60).catch(() => [] as CommentRow[]),
    replyStats().catch(() => ({}) as Record<string, number>),
    queueCounts().catch(() => ({ waiting: 0, sent: 0, failed: 0 })),
    instagramPausedUntil().catch(() => null),
    instagramUsage().catch(() => null),
    instagramRepliesLastHour().catch(() => 0),
  ]);
  const igMeta = (connections.find((c) => c.platform === "INSTAGRAM")?.metadata ?? {}) as { mode?: string; pageName?: string; pageError?: string | null };
  const viaPage = sendsViaPage(connections.find((c) => c.platform === "INSTAGRAM"));
  const cap = instagramHourlyCap(connections.find((c) => c.platform === "INSTAGRAM"));
  const lastLimit = (igMeta as { lastLimit?: { message: string; code?: number; during: string; at: string; sentLastHour?: number; metaSaidMinutes?: number | null } }).lastLimit;
  const learned = (igMeta as { learnedCap?: number }).learnedCap;
  const igConnected = connections.some((c) => c.platform === "INSTAGRAM");
  const dmMeta = igMeta as {
    dmSubscribedAt?: string | null;
    dmSubscribeError?: string | null;
    lastDmWebhook?: { at: string; summary: string };
    lastTap?: { at: string; outcome: string };
    tapLog?: { at: string; who?: string; outcome: string }[];
    pendingTaps?: unknown[];
  };
  const publicOff = publicRepliesOffUntil(connections.find((c) => c.platform === "INSTAGRAM"));
  const usagePct = usage ? usagePercent(usage) : null;
  const videos = await videosFor(comments);
  const llm = resolveLLM();
  const yt = connections.find((c) => c.platform === "YOUTUBE");
  const ig = connections.find((c) => c.platform === "INSTAGRAM");
  const needsRetry = comments.filter((c) => c.status === "FAILED" || isStuck(c));

  const chip = (ok: boolean, label: string) => (
    <span className={`badge border ${ok ? "bg-status-success/10 text-status-success border-status-success/30" : "bg-status-warning/10 text-status-warning border-status-warning/30"}`}>
      {ok ? "✓" : "!"} {label}
    </span>
  );

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl">
      <BotHeader subtitle="Every comment the bot saw, what it replied, and anything that needs a retry." />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {chip(Boolean(yt), yt ? `YouTube: ${yt.accountName}` : "YouTube not connected")}
        {chip(Boolean(ig), ig ? `Instagram: ${ig.accountName}` : "Instagram not connected")}
        {chip(Boolean(llm), llm ? "AI replies on" : "AI off (no key)")}
        {ig && igMeta.mode === "unified" && chip(viaPage, viaPage ? `Sending as Page: ${igMeta.pageName ?? "Facebook Page"}` : "Sending without the Facebook Page (small limit)")}
        <span className="w-full sm:w-auto sm:ml-auto text-text-dim">
          Last 24 hours: <span className="text-text font-medium">{stats.REPLIED ?? 0}</span> replied · {stats.SKIPPED ?? 0} no reply ·{" "}
          <span className={stats.FAILED ? "text-status-danger" : ""}>{stats.FAILED ?? 0} failed</span>
        </span>
      </div>

      {ig && igMeta.mode === "unified" && !viaPage && (
        <div className="panel border border-status-warning/40 bg-status-warning/10 p-4 text-sm">
          <p className="font-medium text-status-warning">Replies are using the small app limit</p>
          <p className="mt-1 text-text-dim">
            The site couldn&apos;t get your Facebook Page&apos;s access, so replies count against Meta&apos;s small app-wide limit (about 200 calls an hour).
            {igMeta.pageError && !/pages_show_list/.test(igMeta.pageError)
              ? " Your saved login doesn't include the Page permissions yet. Go to Setup → Connect Instagram, finish the Facebook steps and tick your Facebook Page when asked."
              : " To fix it: go to Setup → Connect Instagram and, in the Facebook window, tick the Facebook Page linked to your Instagram (choose \"Edit access\" or \"Opt in to all current and future Pages\" if offered)."}
            {igMeta.pageError ? ` (What the site found: ${igMeta.pageError})` : ""}
          </p>
          <form action={recheckInstagramPage} className="mt-3">
            <button className="rounded-lg border border-status-warning/50 px-3 py-2 text-xs font-medium text-status-warning hover:bg-status-warning/10">Check again</button>
          </form>
        </div>
      )}

      {igConnected && (
        <div className="panel p-4 text-xs text-text-dim space-y-1">
          <p className="text-sm font-medium text-text">Button DM check</p>
          <p>
            Button taps reaching the site:{" "}
            {dmMeta.lastDmWebhook || dmMeta.dmSubscribedAt ? "yes ✓" : dmMeta.dmSubscribeError ? `not yet (${dmMeta.dmSubscribeError})` : "not seen yet"}
          </p>
          <p>
            Last DM event from Instagram:{" "}
            {dmMeta.lastDmWebhook ? `${indiaTime(dmMeta.lastDmWebhook.at)} (India time): ${dmMeta.lastDmWebhook.summary}` : "none yet. If someone tapped the button, Meta isn't sending DM events to the site."}
          </p>
          {dmMeta.tapLog?.length ? (
            <div>
              <p>Last button taps (India time):</p>
              <ul className="mt-1 space-y-0.5">
                {dmMeta.tapLog.map((t, i) => (
                  <li key={i}>
                    {indiaTime(t.at)} · {t.who ? `@${t.who}` : "someone"} · {t.outcome}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p>Last button tap: {dmMeta.lastTap ? `${indiaTime(dmMeta.lastTap.at)} (India time): ${dmMeta.lastTap.outcome}` : "none yet"}</p>
          )}
          {dmMeta.pendingTaps?.length ? <p>{dmMeta.pendingTaps.length} tap answer(s) didn&apos;t go through yet. The bot tries again every minute.</p> : null}
        </div>
      )}

      {publicOff && (
        <div className="panel p-4 text-sm text-text-dim">
          <span className="font-medium text-text">Public comment replies are off until {indiaTime(publicOff.toISOString())} (India time).</span>{" "}
          Instagram&apos;s spam check mostly reacts to many similar public comments, so the bot only sends the DMs with the resource for now.
        </div>
      )}

      {pausedUntil ? (
        <div className="panel border border-status-warning/40 bg-status-warning/10 p-4 text-sm">
          <p className="font-medium text-status-warning">Paused — Instagram limit, resuming at {indiaTime(pausedUntil)} (India time)</p>
          <p className="mt-1 text-text-dim">
            Instagram asked the site to stop for a while. Nothing has failed: {queue.waiting} repl{queue.waiting === 1 ? "y is" : "ies are"} waiting in the queue and go out one at a time after that, oldest first, keyword comments first. No button needed.
          </p>
          <form action={sendQueuedInstagramNow} className="mt-3 flex flex-wrap items-center gap-3">
            <button className="rounded-lg border border-status-warning/50 px-3 py-2 text-xs font-medium text-status-warning hover:bg-status-warning/10">Send now</button>
            <span className="text-xs text-text-dim">
              Ends the pause and starts sending now, a couple a minute (at most {cap} this hour). If Instagram still says no, it pauses again, and the wait can get longer.
            </span>
          </form>
          {lastLimit && (
            <p className="mt-2 text-xs text-text-dim">
              What Instagram said ({indiaTime(lastLimit.at)}, while sending a {lastLimit.during}
              {lastLimit.sentLastHour !== undefined ? `, after ${lastLimit.sentLastHour} replies that hour` : ""}): “{lastLimit.message}”
              {lastLimit.code !== undefined ? ` (code ${lastLimit.code})` : ""}
              {lastLimit.metaSaidMinutes ? `. Instagram said to wait ${lastLimit.metaSaidMinutes} minutes.` : "."}
              {learned ? ` The bot now sends at most ${cap} an hour and goes up by 5 every hour without a problem.` : ""}
            </p>
          )}
        </div>
      ) : (
        queue.waiting > 0 && (
          <div className="panel p-4 text-sm text-text-dim">
            <span className="font-medium text-text">{queue.waiting} Instagram repl{queue.waiting === 1 ? "y" : "ies"} in the queue.</span> The site sends them one at a time
            {thisHour >= cap
              ? `. This hour's ${cap} are sent, so the rest go out next hour. No button needed.`
              : usagePct !== null && usagePct > 75
                ? `, slowly for now (Instagram usage is at ${usagePct}% of its hourly limit). No button needed.`
                : `, a couple a minute and at most ${cap} an hour. No button needed.`}
          </div>
        )
      )}

      <div className="flex flex-wrap gap-2 text-sm" aria-label="Reply queue">
        <span className="badge border bg-status-warning/10 text-status-warning border-status-warning/30">Waiting: {queue.waiting}</span>
        <span className="badge border bg-status-success/10 text-status-success border-status-success/30">Sent (24 h): {queue.sent}</span>
        <span className={`badge border ${thisHour >= cap ? "bg-status-warning/10 text-status-warning border-status-warning/30" : "bg-bg-raised text-text-dim border-border"}`}>This hour: {thisHour} of {cap}</span>
        <span className={`badge border ${queue.failed ? "bg-status-danger/10 text-status-danger border-status-danger/30" : "bg-bg-raised text-text-dim border-border"}`}>Failed (24 h): {queue.failed}</span>
        {usagePct !== null && <span className="badge border bg-bg-raised text-text-dim border-border">Instagram usage: {usagePct}% of hourly limit</span>}
      </div>

      {needsRetry.length > 0 && <SendProgress label={`Retry ${needsRetry.length} failed`} items={needsRetry.map(toPending)} />}

      <section className="panel divide-y divide-border-subtle overflow-hidden">
        {comments.map((c) => {
          const pill = statusPill(c);
          const what = whatHappened(c);
          const canSend = c.status === "FAILED" || c.status === "SKIPPED" || c.status === "DRY_RUN" || isStuck(c) || (c.status === "QUEUED" && !pausedUntil);
          const video = c.mediaId ? videos.get(`${c.platform}:${c.mediaId}`) : undefined;
          return (
            <div key={c.id} className="p-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <div className="min-w-0">
                {video && <VideoBadge v={video} />}
                <p className="text-xs text-text-dim">
                  {c.platform === "YOUTUBE" ? "YouTube" : "Instagram"} · {c.authorName ?? "viewer"} · {formatRelativeTime(c.createdAt)}
                </p>
                <p className="mt-1 text-sm line-clamp-3">“{c.commentText}”</p>
              </div>
              <div className="min-w-0 text-sm text-text-dim">
                {what && <p className="text-xs font-medium text-text">{what}</p>}
                {c.privateReply && <p className="mt-1 line-clamp-2"><span className="text-text">DM:</span> {c.privateReply}</p>}
                {c.publicReply && <p className="mt-1 line-clamp-3"><span className="text-text">Reply:</span> {c.publicReply}</p>}
                {c.status === "SKIPPED" && c.skipReason && <p className="mt-1 text-xs">Why no reply: {c.skipReason}</p>}
                {c.status === "REPLIED" && c.skipReason === "Link sent after the button tap" && <p className="mt-1 text-xs text-status-success">✓ They tapped the button and got the link</p>}
                {c.status === "QUEUED" && (
                  <p className="mt-1 text-xs text-status-warning">{pausedUntil ? `Waiting for Instagram's limit to clear (about ${indiaTime(pausedUntil)} India time)` : "Waiting its turn in the queue"}</p>
                )}
                {c.error && (c.status === "FAILED" || isStuck(c)) && <p className="mt-1 text-xs text-status-danger">{c.error}</p>}
                {isStuck(c) && !c.error && <p className="mt-1 text-xs text-status-danger">The server stopped before the reply was sent. Click Retry.</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:block sm:text-right">
                <span className={`badge border ${pill.className}`}>{pill.label}</span>
                {canSend && <RowSend item={toPending(c)} />}
                <ConfirmForm action={hideCommentAction} fields={{ id: c.id }} confirm="Remove this comment from the list? (The bot won't reply to it again.)" label="Remove" pendingLabel="Removing…" variant="link" />
              </div>
            </div>
          );
        })}
        {comments.length === 0 && <p className="p-4 sm:p-6 text-center text-sm text-text-dim">No comments yet. New comments show up here within a minute.</p>}
      </section>
    </div>
  );
}
