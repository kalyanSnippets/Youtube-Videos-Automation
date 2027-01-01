import { resolveLLM } from "./llm";
import { loadPromptLibrary } from "./library";
import { processComment, type ProcessDeps, type ProcessOutcome } from "./processor";
import {
  dbStore,
  enqueueComment,
  expireOldQueued,
  getCommentRow,
  getConnection,
  instagramBusy,
  instagramPausedUntil,
  instagramRepliesLeftThisHour,
  publicRepliesOffUntil,
  mergeInstagramMeta,
  instagramUsage,
  pauseInstagram,
  queuedInstagram,
  queueStoredComments,
  reopenComment,
  requeueRateLimited,
  rowToComment,
  updateConnectionToken,
  type CommentRow,
  type ConnectionRow,
} from "./store";
import { BUSY_PERCENT, InstagramPublicReplyBlocked, usagePercent } from "./ig-gate";
import { matchKeyword } from "./matcher";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import {
  getInstagramMediaContext,
  instagramGraphBase,
  type InstagramMode,
  refreshInstagramToken,
  replyToInstagramComment,
  getUnifiedPageAccess,
  sendInstagramPrivateReply,
  sendInstagramButtonMessage,
  sendInstagramText,
  subscribePageMessaging,
  userFollowsAccount,
  BUTTON_CHECK,
  BUTTON_GET,
  BUTTON_TEXT,
  instagramUsername,
  type ButtonFormat,
  type ButtonTap,
} from "./instagram";
import { DEFAULT_IG_BUTTON, fillButtonText } from "./templates";
import { getVideoContexts, listRecentThreads, refreshYouTubeToken, replyToYouTubeComment } from "./youtube";
import type { IncomingComment, MediaContext } from "./types";

/** Live wiring of the processor to the database, the prompt doc and the real platform APIs. */

export function botPaused(): boolean {
  return /^(1|true|yes)$/i.test(process.env.COMMENT_BOT_PAUSED ?? "");
}
function dryRun(): boolean {
  return /^(1|true|yes)$/i.test(process.env.COMMENT_BOT_DRY_RUN ?? "");
}

async function baseDeps(): Promise<Omit<ProcessDeps, "senders">> {
  return { store: dbStore, library: await loadPromptLibrary(), llm: resolveLLM(), dryRun: dryRun() };
}

function tally(outcomes: ProcessOutcome[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const o of outcomes) counts[o] = (counts[o] ?? 0) + 1;
  return counts;
}

// ---------------------------------------------------------------- YouTube

export async function youtubeAccessToken(conn: ConnectionRow): Promise<string> {
  const fresh = conn.accessToken && conn.accessTokenExpiresAt && conn.accessTokenExpiresAt.getTime() > Date.now() + 60_000;
  if (fresh) return conn.accessToken!;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !conn.refreshToken) throw new Error("YouTube needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and a reconnect.");
  const token = await refreshYouTubeToken({ refreshToken: conn.refreshToken, clientId, clientSecret });
  const expiresAt = new Date(Date.now() + token.expires_in * 1000);
  await updateConnectionToken("YOUTUBE", token.access_token, expiresAt);
  return token.access_token;
}

export async function runYouTubePoll(options: { timeBudgetMs?: number; maxComments?: number } = {}) {
  if (botPaused()) return { platform: "YOUTUBE", skipped: "paused" };
  const conn = await getConnection("YOUTUBE");
  if (!conn) return { platform: "YOUTUBE", skipped: "not connected" };
  const started = Date.now();
  const budget = options.timeBudgetMs ?? 5_000;
  const accessToken = await youtubeAccessToken(conn);
  const channelId = conn.accountId;

  const backfillHours = Number(process.env.YOUTUBE_BACKFILL_HOURS ?? 48);
  const cutoff = conn.connectedAt.getTime() - backfillHours * 3600_000;
  const threads = await listRecentThreads(accessToken, channelId);
  const settled = await dbStore.settledIds("YOUTUBE", threads.map((t) => t.comment.commentId));
  const todo = threads
    .filter((t) => t.canReply && !t.ownerAlreadyReplied)
    .filter((t) => t.comment.authorId !== channelId)
    .filter((t) => (t.comment.commentedAt?.getTime() ?? 0) >= cutoff)
    .filter((t) => !settled.has(t.comment.commentId))
    .map((t) => t.comment)
    .reverse() // oldest first
    .slice(0, options.maxComments ?? 3);

  if (!todo.length) return { platform: "YOUTUBE", seen: threads.length, processed: {} };

  const videos = await getVideoContexts(accessToken, todo.map((c) => c.mediaId!).filter(Boolean)).catch(() => new Map<string, MediaContext>());
  const deps: ProcessDeps = {
    ...(await baseDeps()),
    getMedia: async (c) => (c.mediaId ? videos.get(c.mediaId) : undefined),
    senders: { publicReply: async (c, text) => void (await replyToYouTubeComment(accessToken, c.commentId, text)) },
  };
  const outcomes: ProcessOutcome[] = [];
  for (const comment of todo) {
    if (Date.now() - started > budget) break; // the rest are picked up by the next poll
    outcomes.push(await processComment(deps, comment));
  }
  return { platform: "YOUTUBE", seen: threads.length, pending: todo.length, processed: tally(outcomes) };
}

// ---------------------------------------------------------------- Instagram

/*
 * Meta gives this app a small hourly allowance of Instagram calls (reads and writes together; a
 * reply is 2 calls: the DM and the public reply). Going over it blocks the app ("#4 Application
 * request limit reached"), and every call made while blocked makes the block longer. So:
 *  - every call goes through igFetch (ig-gate.ts), which stops all calls while paused;
 *  - replies wait in a queue (comment_replies.status = 'QUEUED') and are sent one at a time,
 *    paced by Meta's own usage numbers (paceFor below);
 *  - a comment that hit the limit goes back in the queue, it doesn't fail.
 */

/** The post's caption and link: from our own videos table first (no API call), then Instagram, cached. */
const mediaCache = new Map<string, { ctx: MediaContext; at: number }>();
const MEDIA_TTL_MS = 6 * 3600_000;

async function mediaContext(token: string, graph: string, mediaId: string): Promise<MediaContext | undefined> {
  const hit = mediaCache.get(mediaId);
  if (hit && Date.now() - hit.at < MEDIA_TTL_MS) return hit.ctx;
  const [row] = await db
    .select({ description: schema.videos.description, url: schema.videos.watchUrl })
    .from(schema.videos)
    .where(and(eq(schema.videos.platform, "INSTAGRAM"), eq(schema.videos.externalId, mediaId)))
    .catch(() => []);
  let ctx: MediaContext | undefined = row ? { description: row.description ?? undefined, url: row.url ?? undefined } : undefined;
  // Not synced yet: one read, unless Instagram is paused or busy (the reply works without it).
  if (!ctx && !(await instagramPausedUntil()) && !(await instagramBusy())) ctx = await getInstagramMediaContext(token, mediaId, graph);
  if (ctx) mediaCache.set(mediaId, { ctx, at: Date.now() });
  return ctx;
}

type IgAuth = { token: string; senderId: string; viaPage: boolean; graph: string };

/** Looked up again at most every 6 hours when it isn't there (e.g. the Page isn't shared with the app). */
const PAGE_LOOKUP_EVERY_MS = 6 * 3600_000;

/**
 * Which token replies are sent with. Facebook-login ("unified") connections send as the linked Facebook
 * Page with the Page's token when we have it: that uses the account's own allowance instead of the small
 * app-wide one (see getUnifiedPageAccess). Found automatically, no reconnect needed.
 */
export async function instagramAuth(conn: ConnectionRow, force = false): Promise<IgAuth> {
  const meta = (conn.metadata ?? {}) as { mode?: InstagramMode; pageId?: string; pageToken?: string; pageLookupAt?: string };
  const graph = instagramGraphBase(meta.mode);
  const personal: IgAuth = { token: conn.accessToken!, senderId: conn.accountId, viaPage: false, graph };
  if (meta.mode !== "unified") return personal;
  if (meta.pageId && meta.pageToken && !force) {
    await ensureDmSubscription(meta.pageId, meta.pageToken, conn.metadata);
    return { token: meta.pageToken, senderId: meta.pageId, viaPage: true, graph };
  }
  if (!force && meta.pageLookupAt && Date.now() - new Date(meta.pageLookupAt).getTime() < PAGE_LOOKUP_EVERY_MS) return personal;
  try {
    const page = await getUnifiedPageAccess(conn.accessToken!, conn.accountId);
    await mergeInstagramMeta({ pageLookupAt: new Date().toISOString(), ...page, pageError: null, dmSubscribedAt: null });
    await ensureDmSubscription(page.pageId, page.pageToken, {});
    return { token: page.pageToken, senderId: page.pageId, viaPage: true, graph };
  } catch (error) {
    await mergeInstagramMeta({ pageLookupAt: new Date().toISOString(), pageError: (error as Error).message.slice(0, 300) }).catch(() => undefined);
  }
  return personal;
}

/**
 * Button taps arrive as DM events, which Meta only sends once the Page is subscribed to them.
 * Done once per Page (tried again every 6 hours if it failed).
 */
async function ensureDmSubscription(pageId: string, pageToken: string, metadata: unknown): Promise<void> {
  const m = (metadata ?? {}) as { dmSubscribedAt?: string | null; dmSubscribeTriedAt?: string; lastDmWebhook?: unknown };
  // Taps already arrive through the Instagram webhook: the Page subscription isn't needed.
  if (m.dmSubscribedAt || m.lastDmWebhook) return;
  if (m.dmSubscribeTriedAt && Date.now() - new Date(m.dmSubscribeTriedAt).getTime() < PAGE_LOOKUP_EVERY_MS) return;
  const error = await subscribePageMessaging(pageId, pageToken);
  await mergeInstagramMeta(error ? { dmSubscribeTriedAt: new Date().toISOString(), dmSubscribeError: error.slice(0, 300) } : { dmSubscribedAt: new Date().toISOString(), dmSubscribeError: null }).catch(() => undefined);
}

/** The Page token stopped working (Page removed, permission taken back): go back to the personal token. */
function pageTokenRejected(error: unknown): boolean {
  const e = error as Error;
  return e?.name !== "InstagramRateLimitError" && e?.name !== "InstagramPublicReplyBlocked" && /\((#10|#100|#190|#200|#230)\)|OAuthException|access token|permission/i.test(e?.message ?? "");
}

async function instagramDeps(conn: ConnectionRow, base: Omit<ProcessDeps, "senders">): Promise<ProcessDeps> {
  let auth = await instagramAuth(conn);
  const personal: IgAuth = { token: conn.accessToken!, senderId: conn.accountId, viaPage: false, graph: auth.graph };
  const send = async <T,>(fn: (a: IgAuth) => Promise<T>): Promise<T> => {
    try {
      return await fn(auth);
    } catch (error) {
      if (!auth.viaPage || !pageTokenRejected(error)) throw error;
      await mergeInstagramMeta({ pageToken: null, pageId: null, pageLookupAt: new Date().toISOString(), pageError: (error as Error).message.slice(0, 300) }).catch(() => undefined);
      auth = personal;
      return fn(auth);
    }
  };
  return {
    ...base,
    getMedia: async (c) => (c.mediaId ? mediaContext(auth.token, auth.graph, c.mediaId) : undefined),
    onRateLimit: (minutes) => pauseInstagram(Date.now(), minutes),
    senders: {
      publicReply: async (c, text) => {
        // After Instagram's spam check, public comments stay off for a day; the DM still goes.
        const off = publicRepliesOffUntil((await getConnection("INSTAGRAM")) ?? conn);
        if (off) throw new InstagramPublicReplyBlocked(`Public replies are off until ${off.toISOString()} (Instagram's spam check)`);
        await send(async (a) => void (await replyToInstagramComment(a.token, c.commentId, text, a.graph)));
      },
      privateReply: async (c, text) => {
        const flow = base.library.templates?.igButton;
        if (flow?.enabled) {
          // ManyChat style: a hello with a button, no link. The link goes out when they tap (handleInstagramButtonTaps).
          const meta = (((await getConnection("INSTAGRAM")) ?? conn).metadata ?? {}) as { buttonFormat?: ButtonFormat };
          try {
            const format = await send((a) =>
              sendInstagramButtonMessage(a.token, a.senderId, { comment_id: c.commentId }, fillButtonText(flow.opener, { name: c.authorName, keyword: undefined, account: conn.accountName ?? undefined }), { title: flow.buttonLabel, payload: `${BUTTON_GET}${c.commentId}` }, a.graph, meta.buttonFormat),
            );
            if (format !== meta.buttonFormat) await mergeInstagramMeta({ buttonFormat: format }).catch(() => undefined);
            return;
          } catch (error) {
            const name = (error as Error).name;
            if (name === "InstagramRateLimitError" || name === "InstagramPublicReplyBlocked") throw error;
            // Instagram refused every button format: send the link the old way so nobody is left waiting.
            console.warn("[comment-bot] button DM refused, sending the link directly:", (error as Error).message);
          }
        }
        await send((a) => sendInstagramPrivateReply(a.token, a.senderId, c.commentId, text, a.graph));
      },
    },
  };
}

/** How many replies a minute, and how far apart, from Meta's usage (percent of the hourly allowance). */
export function paceFor(percent: number | null): { perRun: number; gapMs: number; everyMinutes: number } {
  if (percent === null || percent < 50) return { perRun: 2, gapMs: 20_000, everyMinutes: 1 }; // up to ~120 an hour
  if (percent < BUSY_PERCENT) return { perRun: 1, gapMs: 0, everyMinutes: 1 }; // ~60 an hour
  if (percent < 95) return { perRun: 1, gapMs: 0, everyMinutes: 5 }; // busy: ~12 an hour
  return { perRun: 0, gapMs: 0, everyMinutes: 5 }; // nearly out: wait for the hour to roll over
}

/** When the last Instagram reply was sent (this server), for pacing webhook replies and the queue. */
let lastInstagramSendAt = 0;

async function currentPace() {
  const usage = await instagramUsage();
  return paceFor(usage ? usagePercent(usage) : null);
}

/** Can a reply go out right now, or must it wait in the queue? */
async function mayReplyNow(): Promise<boolean> {
  if (await instagramPausedUntil()) return false;
  const conn = await getConnection("INSTAGRAM");
  if ((await instagramRepliesLeftThisHour(conn)) <= 0) return false; // hourly cap reached: wait in the queue
  const pace = await currentPace();
  if (!pace.perRun) return false;
  const gap = Math.max(pace.gapMs, pace.everyMinutes > 1 ? pace.everyMinutes * 60_000 : 20_000);
  return Date.now() - lastInstagramSendAt >= gap;
}

const SENT: ProcessOutcome[] = ["REPLIED", "FAILED", "QUEUED"];

/** Webhook comments: answered straight away when the pace allows, otherwise queued for the minute tick. */
export async function handleInstagramComments(events: { accountId: string; comment: IncomingComment }[]) {
  if (botPaused() || !events.length) return { platform: "INSTAGRAM", skipped: botPaused() ? "paused" : "no comments" };
  const conn = await getConnection("INSTAGRAM");
  if (!conn?.accessToken) return { platform: "INSTAGRAM", skipped: "not connected" };
  const deps = await instagramDeps(conn, await baseDeps());
  const outcomes: ProcessOutcome[] = [];
  for (const { accountId, comment } of events) {
    if (accountId !== conn.accountId) continue; // event for some other account
    if (comment.authorId === conn.accountId) continue;
    if (!(await mayReplyNow())) {
      await enqueueComment(comment);
      outcomes.push("QUEUED");
      continue;
    }
    const outcome = await processComment(deps, comment);
    if (SENT.includes(outcome)) lastInstagramSendAt = Date.now();
    outcomes.push(outcome);
  }
  return { platform: "INSTAGRAM", processed: tally(outcomes) };
}

/** Keyword comments first (people waiting for a guide), then the rest; oldest first within each. */
function keywordFirst(rows: CommentRow[], entries: Awaited<ReturnType<typeof loadPromptLibrary>>["entries"]): CommentRow[] {
  const score = (r: CommentRow) => (r.matchedKeyword || matchKeyword(r.commentText, entries) ? 0 : 1);
  return [...rows].sort((a, b) => score(a) - score(b) || (a.commentedAt ?? a.createdAt).getTime() - (b.commentedAt ?? b.createdAt).getTime());
}

/**
 * The minute tick: send queued Instagram replies, slowly. Nothing while Meta has us paused; otherwise
 * as many as paceFor() allows, one at a time. Also puts comments that failed only because of the
 * limit back in the queue, and fails the ones past the 7-day DM window.
 */
export async function drainInstagramQueue(options: { timeBudgetMs?: number } = {}) {
  if (botPaused()) return { platform: "INSTAGRAM", skipped: "paused" };
  let conn = await getConnection("INSTAGRAM");
  if (!conn?.accessToken) return { platform: "INSTAGRAM", skipped: "not connected" };
  const requeued = await requeueRateLimited();
  const expired = await expireOldQueued();
  // Answers to button taps that didn't go through: tried again every minute, even while paused.
  await retryPendingTaps().catch((e) => console.error("[comment-bot] tap retry failed", e));
  const pausedUntil = await instagramPausedUntil();
  if (pausedUntil) return { platform: "INSTAGRAM", requeued, expired, paused: `Meta's limit, resuming at ${pausedUntil.toISOString()}` };
  const pace = await currentPace();
  if (!pace.perRun) return { platform: "INSTAGRAM", requeued, expired, waiting: "usage over 95%, waiting for it to drop" };
  // Find the Page token first (once), so the bigger allowance and cap apply.
  await instagramAuth(conn);
  conn = (await getConnection("INSTAGRAM")) ?? conn; // picks up a Page token found just now
  const left = await instagramRepliesLeftThisHour(conn);
  if (left <= 0) return { platform: "INSTAGRAM", requeued, expired, waiting: "hourly cap reached, the rest go out next hour" };
  if (pace.everyMinutes > 1 && Date.now() - lastInstagramSendAt < pace.everyMinutes * 60_000) return { platform: "INSTAGRAM", requeued, expired, waiting: "busy, one reply every 5 minutes" };

  const base = await baseDeps();
  const rows = keywordFirst(await queuedInstagram(200), base.library.entries);
  if (!rows.length) return { platform: "INSTAGRAM", requeued, expired, sent: {} };
  const deps = await instagramDeps(conn, base);
  const started = Date.now();
  const budget = options.timeBudgetMs ?? 45_000;
  const outcomes: ProcessOutcome[] = [];
  let sends = 0;
  for (const row of rows) {
    if (sends >= Math.min(pace.perRun, left) || Date.now() - started > budget) break;
    if (sends > 0 && pace.gapMs) {
      if (Date.now() - started + pace.gapMs > budget) break;
      await new Promise((r) => setTimeout(r, pace.gapMs));
    }
    const outcome = await processComment(deps, rowToComment(row));
    outcomes.push(outcome);
    if (SENT.includes(outcome)) {
      sends++;
      lastInstagramSendAt = Date.now();
    }
    if (await instagramPausedUntil()) break; // Meta said stop: everything else waits
  }
  return { platform: "INSTAGRAM", requeued, expired, queued: rows.length, sent: tally(outcomes) };
}

/** Older name, kept for the scheduler. */
export const retryInstagramFailures = (_limit?: number) => drainInstagramQueue();

/** Instagram long-lived tokens last 60 days; refresh once fewer than 10 remain. A failed refresh waits an hour. */
let tokenRefreshFailedAt = 0;
export async function refreshInstagramTokenIfNeeded() {
  const conn = await getConnection("INSTAGRAM");
  // Unified-login system-user tokens don't expire and can't be refreshed this way.
  if ((conn?.metadata as { mode?: string } | null)?.mode === "unified") return { refreshed: false, note: "system-user token" };
  if (!conn?.accessToken || !conn.accessTokenExpiresAt) return { refreshed: false };
  const daysLeft = (conn.accessTokenExpiresAt.getTime() - Date.now()) / 86_400_000;
  if (daysLeft > 10) return { refreshed: false, daysLeft: Math.round(daysLeft) };
  if (Date.now() - tokenRefreshFailedAt < 3600_000) return { refreshed: false, note: "waiting an hour after a failed refresh" };
  if (await instagramPausedUntil()) return { refreshed: false, note: "Instagram paused" };
  try {
    const token = await refreshInstagramToken(conn.accessToken);
    await updateConnectionToken("INSTAGRAM", token.access_token, new Date(Date.now() + token.expires_in * 1000));
    return { refreshed: true };
  } catch (error) {
    tokenRefreshFailedAt = Date.now();
    throw error;
  }
}

// ---------------------------------------------------------------- One comment, on demand

export interface ProcessNowResult {
  outcome: ProcessOutcome | "NOT_FOUND" | "NOT_CONNECTED" | "PAUSED";
  /** Instagram replies are paused by Meta's limit until then. */
  pausedUntil?: string | null;
  status?: string;
  publicReply?: string | null;
  privateReply?: string | null;
  error?: string | null;
  skipReason?: string | null;
}

/** "Retry" / "Send now" from the Comment Bot page: process one stored comment immediately. */
export async function processStoredComment(id: string): Promise<ProcessNowResult> {
  if (botPaused()) return { outcome: "PAUSED" };
  const row = await getCommentRow(id);
  if (!row) return { outcome: "NOT_FOUND" };
  if (row.status === "REPLIED") return { outcome: "ALREADY_HANDLED", status: row.status, publicReply: row.publicReply, privateReply: row.privateReply };
  // Instagram goes through the queue: sent now if the pace allows, otherwise by the minute tick.
  if (row.platform === "INSTAGRAM" && !(await mayReplyNow())) {
    await queueStoredComments([id]);
    return { outcome: "QUEUED", status: "QUEUED", pausedUntil: (await instagramPausedUntil())?.toISOString() ?? null };
  }
  await reopenComment(id);
  const comment = rowToComment(row);
  const conn = await getConnection(comment.platform);
  if (!conn?.accessToken && comment.platform === "INSTAGRAM") return { outcome: "NOT_CONNECTED" };
  if (!conn) return { outcome: "NOT_CONNECTED" };

  let deps: ProcessDeps;
  try {
    if (comment.platform === "INSTAGRAM") {
      deps = await instagramDeps(conn, await baseDeps());
    } else {
      const token = await youtubeAccessToken(conn);
      const videos = comment.mediaId ? await getVideoContexts(token, [comment.mediaId]).catch(() => new Map<string, MediaContext>()) : new Map<string, MediaContext>();
      deps = {
        ...(await baseDeps()),
        getMedia: async (c) => (c.mediaId ? videos.get(c.mediaId) : undefined),
        senders: { publicReply: async (c, text) => void (await replyToYouTubeComment(token, c.commentId, text)) },
      };
    }
  } catch (error) {
    // Couldn't even start (e.g. the login needs reconnecting): record why on the comment.
    const message = (error as Error).message;
    await dbStore.update(comment.platform, comment.commentId, { status: "FAILED", error: message }).catch(() => undefined);
    return { outcome: "FAILED", status: "FAILED", error: message };
  }
  const outcome = await processComment(deps, comment);
  if (comment.platform === "INSTAGRAM" && SENT.includes(outcome)) lastInstagramSendAt = Date.now();
  const after = await getCommentRow(id);
  return {
    outcome,
    status: after?.status,
    publicReply: after?.publicReply,
    privateReply: after?.privateReply,
    error: after?.error,
    skipReason: after?.skipReason,
    pausedUntil: comment.platform === "INSTAGRAM" ? (await instagramPausedUntil())?.toISOString() ?? null : null,
  };
}

/**
 * Posts your own words as the public reply to a stored comment (used by Hermes: "reply to Kavya
 * with …"). Works on YouTube and Instagram, and records the reply on the Comment Bot page.
 */
export async function replyWithText(id: string, text: string): Promise<{ platform: string; author: string | null }> {
  const row = await getCommentRow(id);
  if (!row) throw new Error("That comment isn't in the Comment Bot list.");
  const message = text.trim().slice(0, 2000);
  if (!message) throw new Error("The reply is empty.");
  const conn = await getConnection(row.platform as "YOUTUBE" | "INSTAGRAM");
  if (!conn) throw new Error(`${row.platform === "YOUTUBE" ? "YouTube" : "Instagram"} isn't connected.`);
  if (row.platform === "YOUTUBE") {
    await replyToYouTubeComment(await youtubeAccessToken(conn), row.commentId, message);
  } else {
    if (!conn.accessToken) throw new Error("Instagram isn't connected.");
    const auth = await instagramAuth(conn);
    await replyToInstagramComment(auth.token, row.commentId, message, auth.graph);
  }
  await dbStore.update(row.platform as "YOUTUBE" | "INSTAGRAM", row.commentId, { status: "REPLIED", action: "AI_ANSWER", publicReply: message, error: null, skipReason: null });
  return { platform: row.platform, author: row.authorName };
}


/**
 * Someone tapped a button in the DM. With the follow check on, people who don't follow get a
 * "follow first" message with an "I followed" button; followers (or when Instagram doesn't say) get the link.
 */
export async function handleInstagramButtonTaps(taps: ButtonTap[]): Promise<{ sent: number; askedToFollow: number; failed: number }> {
  const result = { sent: 0, askedToFollow: 0, failed: 0 };
  const conn = await getConnection("INSTAGRAM");
  if (!conn?.accessToken || !taps.length) return result;
  const auth = await instagramAuth(conn);
  const flow = (await loadPromptLibrary()).templates?.igButton ?? DEFAULT_IG_BUTTON;
  const same = (a: string, b: string) => a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "") === b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  for (const tap of taps) {
    let recheck = tap.payload.startsWith(BUTTON_CHECK);
    let commentId = "";
    try {
      let row: typeof schema.commentReplies.$inferSelect | undefined;
      if (tap.payload.startsWith(BUTTON_TEXT)) {
        // The tap came as plain words: only the button's own words count, matched to their latest comment.
        const words = tap.payload.slice(BUTTON_TEXT.length);
        recheck = same(words, flow.followedLabel);
        if (!recheck && !same(words, flow.buttonLabel)) continue;
        const username = await instagramUsername(auth.token, tap.userId, auth.graph);
        if (!username) throw new Error("couldn't read the username for a typed tap");
        [row] = await db
          .select()
          .from(schema.commentReplies)
          .where(and(eq(schema.commentReplies.platform, "INSTAGRAM"), eq(schema.commentReplies.authorName, username)))
          .orderBy(desc(schema.commentReplies.createdAt))
          .limit(1);
        commentId = row?.commentId ?? "";
      } else {
        commentId = tap.payload.slice((recheck ? BUTTON_CHECK : BUTTON_GET).length);
        [row] = await db
          .select()
          .from(schema.commentReplies)
          .where(and(eq(schema.commentReplies.platform, "INSTAGRAM"), eq(schema.commentReplies.commentId, commentId)))
          .limit(1);
      }
      const vars = { name: row?.authorName ?? undefined, account: conn.accountName ?? undefined };
      if (flow.followGate && (await userFollowsAccount(auth.token, tap.userId, auth.graph)) === false) {
        // Same friendly ask each time (like ManyChat), with a button to the profile and one to check again.
        const account = (conn.accountName ?? "").replace(/^@/, "");
        const buttons = [
          ...(account ? [{ title: flow.profileLabel, url: `https://www.instagram.com/${account}/` }] : []),
          { title: flow.followedLabel, payload: `${BUTTON_CHECK}${commentId}` },
        ];
        await sendInstagramButtonMessage(auth.token, auth.senderId, { id: tap.userId }, fillButtonText(flow.followAsk, vars), buttons, auth.graph, ((conn.metadata ?? {}) as { buttonFormat?: ButtonFormat }).buttonFormat, true);
        result.askedToFollow++;
        await noteTap(tap, row?.authorName, recheck ? "tapped I followed, but no follow yet: asked again" : "asked to follow first");
        continue;
      }
      const text = row?.privateReply || "Sorry, I couldn't find that one anymore 🙏 Please comment the keyword on the post again.";
      // The link goes out as a button ("Open it here"), like ManyChat. If that's refused, the full DM as plain text.
      const link = row?.privateReply?.match(/https?:\/\/\S+/)?.[0]?.replace(/[).,!]+$/, "");
      const mostlyLink = !!row?.privateReply && row.privateReply.replace(/https?:\/\/\S+/g, "").trim().length < 300;
      let sentAsButton = false;
      if (link && mostlyLink) {
        sentAsButton = await sendInstagramButtonMessage(auth.token, auth.senderId, { id: tap.userId }, fillButtonText(flow.linkText, vars), { title: flow.linkLabel, url: link }, auth.graph, undefined, true)
          .then(() => true)
          .catch((e: Error) => {
            if (e.name === "InstagramRateLimitError") throw e;
            return false;
          });
      }
      if (!sentAsButton) await sendInstagramText(auth.token, auth.senderId, tap.userId, text, auth.graph);
      if (row?.privateReply) await db.update(schema.commentReplies).set({ skipReason: "Link sent after the button tap", updatedAt: new Date() }).where(eq(schema.commentReplies.id, row.id));
      result.sent++;
      await noteTap(tap, row?.authorName, "link sent");
    } catch (error) {
      console.error("[comment-bot] button tap failed", commentId, (error as Error).message);
      result.failed++;
      await noteTap(tap, undefined, `failed, trying again every minute: ${(error as Error).message.slice(0, 160)}`, true);
    }
  }
  return result;
}

type PendingTap = ButtonTap & { firstAt: string; tries: number };
const TAP_RETRY_HOURS = 24;

/** Keeps the last 10 taps (shown on Activity) and, for a failed answer, puts the tap on the retry list. */
async function noteTap(tap: ButtonTap & { firstAt?: string; tries?: number }, who: string | null | undefined, outcome: string, failed = false): Promise<void> {
  try {
    const conn = await getConnection("INSTAGRAM");
    const m = (conn?.metadata ?? {}) as { tapLog?: { at: string; who?: string; outcome: string }[]; pendingTaps?: PendingTap[] };
    const at = new Date().toISOString();
    const tapLog = [{ at, who: who ?? undefined, outcome }, ...(m.tapLog ?? [])].slice(0, 10);
    let pending = (m.pendingTaps ?? []).filter((p) => !(p.userId === tap.userId && p.payload === tap.payload));
    if (failed) {
      const firstAt = tap.firstAt ?? at;
      if (Date.now() - new Date(firstAt).getTime() < TAP_RETRY_HOURS * 3600_000) {
        pending = [...pending, { accountId: tap.accountId, userId: tap.userId, payload: tap.payload, firstAt, tries: (tap.tries ?? 0) + 1 }].slice(-50);
      }
    }
    await mergeInstagramMeta({ lastTap: { at, outcome }, tapLog, pendingTaps: pending });
  } catch {
    /* only a log */
  }
}

/** Tries the answers to failed taps again (called every minute). */
export async function retryPendingTaps(): Promise<number> {
  const conn = await getConnection("INSTAGRAM");
  const pending = (((conn?.metadata ?? {}) as { pendingTaps?: PendingTap[] }).pendingTaps ?? []);
  if (!pending.length) return 0;
  await mergeInstagramMeta({ pendingTaps: [] });
  for (const tap of pending) {
    // Each one goes back on the list by itself if it fails again (until 24 hours after the tap).
    await handleInstagramButtonTaps([tap]);
  }
  return pending.length;
}
