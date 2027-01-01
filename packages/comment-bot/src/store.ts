import { and, desc, eq, gt, inArray, isNotNull, lt, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import type { IncomingComment, Platform } from "./types";
import { RATE_LIMIT_NOTE } from "./limits";
import { BUSY_PERCENT, PUBLIC_REPLY_BLOCK_HOURS, configureInstagramGate, usagePercent, type InstagramUsage, type LimitDetail } from "./ig-gate";

export const MAX_ATTEMPTS = 3;
/** A PROCESSING row older than this is assumed to belong to a crashed run and may be retried. */
const STALE_PROCESSING_MS = 10 * 60 * 1000;

export type CommentRow = typeof schema.commentReplies.$inferSelect;
export type ConnectionRow = typeof schema.socialConnections.$inferSelect;
/** QUEUED = waiting its turn (Instagram is paced, or paused by Meta's limit). */
export type CommentStatus = "PROCESSING" | "REPLIED" | "SKIPPED" | "FAILED" | "DRY_RUN" | "QUEUED";

export interface CommentPatch {
  status?: CommentStatus;
  action?: string;
  matchedKeyword?: string | null;
  publicReply?: string | null;
  privateReply?: string | null;
  skipReason?: string | null;
  error?: string | null;
  attempts?: number;
}

export interface BotStore {
  /** Atomically take ownership of a comment. Returns the row (with anything already sent) or null if another run owns it / it is done. */
  claim(comment: IncomingComment): Promise<CommentRow | null>;
  update(platform: Platform, commentId: string, patch: CommentPatch): Promise<void>;
  /** Comment ids that need no more work (done, or failed too many times, or in flight). */
  settledIds(platform: Platform, commentIds: string[]): Promise<Set<string>>;
  /** Same author already got this keyword on this media in the last day. */
  alreadyDelivered(platform: Platform, comment: IncomingComment, keyword: string): Promise<boolean>;
  retryable(platform: Platform, limit: number): Promise<CommentRow[]>;
}

export function rowToComment(row: CommentRow): IncomingComment {
  return {
    platform: row.platform as Platform,
    commentId: row.commentId,
    text: row.commentText,
    authorId: row.authorId ?? undefined,
    authorName: row.authorName ?? undefined,
    mediaId: row.mediaId ?? undefined,
    parentCommentId: row.parentCommentId ?? undefined,
    commentedAt: row.commentedAt ?? undefined,
  };
}

const t = schema.commentReplies;


function retryCondition() {
  const staleBefore = new Date(Date.now() - STALE_PROCESSING_MS);
  return or(
    eq(t.status, "QUEUED"),
    and(lt(t.attempts, MAX_ATTEMPTS), or(eq(t.status, "FAILED"), and(eq(t.status, "PROCESSING"), lt(t.updatedAt, staleBefore)))),
  );
}

export const dbStore: BotStore = {
  async claim(comment) {
    const inserted = await db
      .insert(t)
      .values({
        platform: comment.platform,
        commentId: comment.commentId,
        mediaId: comment.mediaId,
        parentCommentId: comment.parentCommentId,
        authorId: comment.authorId,
        authorName: comment.authorName,
        commentText: comment.text,
        commentedAt: comment.commentedAt,
        status: "PROCESSING",
        attempts: 1,
      })
      .onConflictDoNothing({ target: [t.platform, t.commentId] })
      .returning();
    if (inserted[0]) return inserted[0];
    const retried = await db
      .update(t)
      .set({ status: "PROCESSING", attempts: sql`${t.attempts} + 1`, updatedAt: new Date() })
      .where(and(eq(t.platform, comment.platform), eq(t.commentId, comment.commentId), retryCondition()))
      .returning();
    return retried[0] ?? null;
  },

  async update(platform, commentId, patch) {
    await db
      .update(t)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(t.platform, platform), eq(t.commentId, commentId)));
  },

  async settledIds(platform, commentIds) {
    if (!commentIds.length) return new Set();
    const rows = await db
      .select({ commentId: t.commentId, status: t.status, attempts: t.attempts, updatedAt: t.updatedAt })
      .from(t)
      .where(and(eq(t.platform, platform), inArray(t.commentId, commentIds)));
    const staleBefore = Date.now() - STALE_PROCESSING_MS;
    return new Set(
      rows
        .filter((r) => {
          const retry =
            r.status === "QUEUED" ||
            (r.attempts < MAX_ATTEMPTS && (r.status === "FAILED" || (r.status === "PROCESSING" && r.updatedAt.getTime() < staleBefore)));
          return !retry;
        })
        .map((r) => r.commentId),
    );
  },

  async alreadyDelivered(platform, comment, keyword) {
    if (!comment.authorId) return false;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const rows = await db
      .select({ id: t.id })
      .from(t)
      .where(
        and(
          eq(t.platform, platform),
          eq(t.authorId, comment.authorId),
          comment.mediaId ? eq(t.mediaId, comment.mediaId) : sql`true`,
          eq(t.matchedKeyword, keyword),
          eq(t.status, "REPLIED"),
          ne(t.commentId, comment.commentId),
          gt(t.createdAt, since),
        ),
      )
      .limit(1);
    return rows.length > 0;
  },

  async retryable(platform, limit) {
    return db
      .select()
      .from(t)
      .where(and(eq(t.platform, platform), retryCondition()))
      .orderBy(t.createdAt)
      .limit(limit);
  },
};

export async function getConnection(platform: Platform): Promise<ConnectionRow | null> {
  const [row] = await db.select().from(schema.socialConnections).where(eq(schema.socialConnections.platform, platform));
  return row ?? null;
}

export async function saveConnection(row: typeof schema.socialConnections.$inferInsert): Promise<void> {
  const now = new Date();
  await db
    .insert(schema.socialConnections)
    .values({ ...row, connectedAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: schema.socialConnections.platform,
      set: { ...row, connectedAt: now, updatedAt: now },
    });
}

export async function updateConnectionToken(platform: Platform, accessToken: string, expiresAt: Date): Promise<void> {
  await db
    .update(schema.socialConnections)
    .set({ accessToken, accessTokenExpiresAt: expiresAt, updatedAt: new Date() })
    .where(eq(schema.socialConnections.platform, platform));
}

// ---------------------------------------------------------------- Instagram limit: pause and usage

const sc = schema.socialConnections;

/** Merge keys into the Instagram connection's metadata in the database (never overwrites other keys). */
export async function mergeInstagramMeta(patch: Record<string, unknown>): Promise<void> {
  await db
    .update(sc)
    .set({ metadata: sql`coalesce(${sc.metadata}, '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb`, updatedAt: new Date() })
    .where(eq(sc.platform, "INSTAGRAM"));
}

type LimitMeta = { rateLimitedUntil?: string | null; rateLimitHits?: number; lastRateLimitAt?: string; igUsage?: InstagramUsage | null };

/** Read from the database at most every 15 seconds; pausing updates it at once. */
let pauseCache: { until: Date | null; at: number } | null = null;
let usageCache: InstagramUsage | null = null;
let usageSavedAt = 0;

/** Pause length when Meta doesn't say: 60 minutes, then doubling for repeat hits within a day, up to 6 hours. */
export function cooldownMinutes(hitsToday: number): number {
  return Math.min(60 * 2 ** Math.max(0, hitsToday - 1), 360);
}

/** Until when every Instagram call is paused because of Meta's limit (null = not paused). */
export async function instagramPausedUntil(): Promise<Date | null> {
  const now = Date.now();
  if (!pauseCache || now - pauseCache.at > 15_000) {
    const conn = await getConnection("INSTAGRAM").catch(() => null);
    const meta = (conn?.metadata ?? {}) as LimitMeta;
    pauseCache = { until: meta.rateLimitedUntil ? new Date(meta.rateLimitedUntil) : null, at: now };
    if (!usageCache && meta.igUsage) usageCache = meta.igUsage;
  }
  return pauseCache.until && pauseCache.until.getTime() > now ? pauseCache.until : null;
}

/**
 * Meta said stop: pause every Instagram call until it says access is back (its
 * estimated_time_to_regain_access), or cooldownMinutes() when it doesn't say. Returns when calls restart.
 */
export async function pauseInstagram(now = Date.now(), regainMinutes?: number, detail?: LimitDetail): Promise<Date> {
  const conn = await getConnection("INSTAGRAM");
  const meta = (conn?.metadata ?? {}) as LimitMeta;
  const current = meta.rateLimitedUntil ? new Date(meta.rateLimitedUntil) : null;
  if (current && current.getTime() > now) {
    pauseCache = { until: current, at: now };
    return current; // already paused (several calls hit it at once)
  }
  const recent = meta.lastRateLimitAt && now - new Date(meta.lastRateLimitAt).getTime() < 24 * 3600_000;
  const hits = (recent ? meta.rateLimitHits ?? 0 : 0) + 1;
  // Meta's own estimate plus a minute of margin; our own guess when it gives none.
  const minutes = regainMinutes && regainMinutes > 0 ? Math.min(regainMinutes + 1, 24 * 60) : cooldownMinutes(hits);
  const until = new Date(now + minutes * 60_000);
  // Instagram's spam check (368): identical-looking public comments are its main trigger, so they stop for a day.
  const publicOff = detail?.code === 368 ? { publicRepliesOffUntil: new Date(now + PUBLIC_REPLY_BLOCK_HOURS * 3600_000).toISOString() } : {};
  // Learn the safe speed: next time, stay at 3/4 of what was sent in the hour before Meta said stop.
  const sentLastHour = await instagramRepliesLastHour(now).catch(() => 0);
  const learnedCap = Math.max(10, Math.floor(sentLastHour * 0.75));
  await mergeInstagramMeta({
    rateLimitedUntil: until.toISOString(),
    rateLimitHits: hits,
    lastRateLimitAt: new Date(now).toISOString(),
    lastLimit: { ...(detail ?? { message: "Instagram request limit", during: "unknown", status: 0 }), at: new Date(now).toISOString(), sentLastHour, pauseMinutes: minutes, metaSaidMinutes: regainMinutes ?? null },
    learnedCap,
    learnedCapAt: new Date(now).toISOString(),
    ...publicOff,
  });
  pauseCache = { until, at: now };
  return until;
}

/** Instagram refused a public reply as spam: public replies stop for a day, DMs keep going (no pause). */
export async function blockPublicReplies(now = Date.now(), detail?: LimitDetail): Promise<void> {
  await mergeInstagramMeta({
    publicRepliesOffUntil: new Date(now + PUBLIC_REPLY_BLOCK_HOURS * 3600_000).toISOString(),
    lastPublicBlock: { ...(detail ?? {}), at: new Date(now).toISOString() },
  });
}

/** Until when public replies are off (Instagram's spam check), or null. */
export function publicRepliesOffUntil(conn?: { metadata: unknown } | null, now = Date.now()): Date | null {
  const v = (conn?.metadata as { publicRepliesOffUntil?: string } | undefined)?.publicRepliesOffUntil;
  return v && new Date(v).getTime() > now ? new Date(v) : null;
}

/** Usage headers from an answer: kept in memory, saved at most once a minute (or when it crosses 75%). */
export function recordInstagramUsage(usage: InstagramUsage): void {
  const crossed = usageCache ? usagePercent(usageCache) <= BUSY_PERCENT !== usagePercent(usage) <= BUSY_PERCENT : true;
  usageCache = usage;
  if (crossed || Date.now() - usageSavedAt > 60_000) {
    usageSavedAt = Date.now();
    void mergeInstagramMeta({ igUsage: usage }).catch(() => undefined);
  }
}

/** The latest usage Meta reported (percent of the hourly allowance), if it's from the last 15 minutes. */
export async function instagramUsage(): Promise<InstagramUsage | null> {
  if (!usageCache) await instagramPausedUntil();
  if (!usageCache) {
    const conn = await getConnection("INSTAGRAM").catch(() => null);
    usageCache = ((conn?.metadata ?? {}) as LimitMeta).igUsage ?? null;
  }
  if (!usageCache) return null;
  const at = new Date(usageCache.at).getTime();
  // A reading taken before a pause ended says nothing about now: Meta reset the count when it let us back in.
  const pauseEnd = pauseCache?.until?.getTime() ?? 0;
  if (pauseEnd && at <= pauseEnd && Date.now() >= pauseEnd) return null;
  return Date.now() - at < 15 * 60_000 ? usageCache : null;
}

/** Over 75% of Meta's allowance: slow down, skip extra reads. */
export async function instagramBusy(): Promise<boolean> {
  const u = await instagramUsage();
  return Boolean(u && usagePercent(u) > BUSY_PERCENT);
}

// Every Instagram call in the app goes through igFetch; this is where it finds the pause and saves usage.
configureInstagramGate({
  pausedUntil: () => instagramPausedUntil(),
  onLimit: (minutes, detail) => pauseInstagram(Date.now(), minutes, detail),
  onPublicReplyBlock: (detail) => blockPublicReplies(Date.now(), detail),
  onUsage: (u) => recordInstagramUsage(u),
});

/** Tests: forget the cached pause and usage. */
export function resetInstagramLimitCache(): void {
  pauseCache = null;
  usageCache = null;
  usageSavedAt = 0;
}

// ---------------------------------------------------------------- Hourly reply cap

/**
 * At most this many Instagram replies in any hour (default 40), whatever the queue holds, so the bot
 * stays well under Meta's app limit and never gets paused. INSTAGRAM_REPLIES_PER_HOUR changes it.
 */
export function instagramHourlyCap(conn?: { metadata: unknown } | null, now = Date.now()): number {
  const env = Number(process.env.INSTAGRAM_REPLIES_PER_HOUR);
  // Sending with the Facebook Page's token: the account's own (much bigger) allowance applies.
  const base = Number.isFinite(env) && env > 0 ? Math.floor(env) : sendsViaPage(conn) ? 120 : 40;
  const m = (conn?.metadata ?? {}) as { learnedCap?: number; learnedCapAt?: string };
  if (!m.learnedCap || !m.learnedCapAt) return base;
  // After a limit hit the cap drops to the learned safe speed, then goes up by 5 for every hour without a problem.
  const cleanHours = Math.max(0, Math.floor((now - new Date(m.learnedCapAt).getTime()) / 3600_000));
  return Math.min(base, m.learnedCap + 5 * cleanHours);
}

/** Replies go out with the Facebook Page's token (see getUnifiedPageAccess). */
export function sendsViaPage(conn: { metadata: unknown } | null | undefined): boolean {
  const m = (conn?.metadata ?? {}) as { mode?: string; pageToken?: string; pageId?: string };
  return m.mode === "unified" && Boolean(m.pageToken && m.pageId);
}

/** Instagram replies actually sent (a DM or a public reply) in the last 60 minutes. */
export async function instagramRepliesLastHour(now = Date.now()): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(t)
    .where(
      and(
        eq(t.platform, "INSTAGRAM"),
        eq(t.status, "REPLIED"),
        gt(t.updatedAt, new Date(now - 3600_000)),
        or(isNotNull(t.privateReply), isNotNull(t.publicReply)),
      ),
    );
  return row?.n ?? 0;
}

/** How many more replies may go out this hour (0 = the cap is reached, the rest wait). */
export async function instagramRepliesLeftThisHour(conn?: { metadata: unknown } | null): Promise<number> {
  return Math.max(0, instagramHourlyCap(conn) - (await instagramRepliesLastHour()));
}

// ---------------------------------------------------------------- Instagram reply queue

/** Meta accepts a private reply only within 7 days of the comment; we stop a little before. */
export const DM_WINDOW_MS = 6.5 * 24 * 3600_000;

/** Errors from earlier versions that were really Meta's limit, not a broken comment. */
const LIMIT_ERROR_SQL = sql`(${t.error} like ${RATE_LIMIT_NOTE + "%"} or ${t.error} ilike ${"%limit how often%"} or ${t.error} ilike ${"%request limit reached%"} or ${t.error} ilike ${"%(#4)%"} or ${t.error} ilike ${"%(#17)%"} or ${t.error} ilike ${"%(#613)%"} or ${t.error} ilike ${"%80002%"} or ${t.error} ilike ${"%paused until%"})`;

function windowStart(now = Date.now()): Date {
  return new Date(now - DM_WINDOW_MS);
}

/** Put a new comment in the queue (webhook while paused or busy). A comment already stored is left as it is. */
export async function enqueueComment(comment: IncomingComment): Promise<void> {
  await db
    .insert(t)
    .values({
      platform: comment.platform,
      commentId: comment.commentId,
      mediaId: comment.mediaId,
      parentCommentId: comment.parentCommentId,
      authorId: comment.authorId,
      authorName: comment.authorName,
      commentText: comment.text,
      commentedAt: comment.commentedAt,
      status: "QUEUED",
      attempts: 0,
    })
    .onConflictDoNothing({ target: [t.platform, t.commentId] });
}

/** "Send all" / "Retry": put stored comments in the queue. Never touches one that's already answered. */
export async function queueStoredComments(ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const rows = await db
    .update(t)
    .set({ status: "QUEUED", attempts: 0, error: null, skipReason: null, updatedAt: new Date() })
    .where(and(inArray(t.id, ids), inArray(t.status, ["FAILED", "SKIPPED", "QUEUED"])))
    .returning({ id: t.id });
  return rows.length;
}

/** Comments that failed only because of Meta's limit go back in the queue (still inside the 7-day window). */
export async function requeueRateLimited(now = Date.now()): Promise<number> {
  const rows = await db
    .update(t)
    .set({ status: "QUEUED", attempts: 0, error: null, updatedAt: new Date() })
    .where(and(eq(t.platform, "INSTAGRAM"), eq(t.status, "FAILED"), LIMIT_ERROR_SQL, gt(sql`coalesce(${t.commentedAt}, ${t.createdAt})`, windowStart(now))))
    .returning({ id: t.id });
  return rows.length;
}

/** Queued comments past the 7-day window can never get a DM: those are real failures. */
export async function expireOldQueued(now = Date.now()): Promise<number> {
  const rows = await db
    .update(t)
    .set({ status: "FAILED", attempts: MAX_ATTEMPTS, error: "Too old: Instagram only allows a DM reply within 7 days of the comment", updatedAt: new Date() })
    .where(and(eq(t.platform, "INSTAGRAM"), eq(t.status, "QUEUED"), lt(sql`coalesce(${t.commentedAt}, ${t.createdAt})`, windowStart(now))))
    .returning({ id: t.id });
  return rows.length;
}

/** Queued (and retryable failed) Instagram comments, oldest first. The runner puts keyword comments first. */
export async function queuedInstagram(limit = 200): Promise<CommentRow[]> {
  return db
    .select()
    .from(t)
    .where(and(eq(t.platform, "INSTAGRAM"), or(eq(t.status, "QUEUED"), and(eq(t.status, "FAILED"), lt(t.attempts, MAX_ATTEMPTS)))))
    .orderBy(sql`coalesce(${t.commentedAt}, ${t.createdAt})`)
    .limit(limit);
}

/** Activity counts: waiting in the queue now, sent and failed in the last 24 hours. */
export async function queueCounts(): Promise<{ waiting: number; sent: number; failed: number }> {
  const since = new Date(Date.now() - 24 * 3600_000);
  const [row] = await db
    .select({
      waiting: sql<number>`count(*) filter (where ${t.status} = 'QUEUED')::int`,
      sent: sql<number>`count(*) filter (where ${t.status} = 'REPLIED' and ${t.updatedAt} > ${since})::int`,
      failed: sql<number>`count(*) filter (where ${t.status} = 'FAILED' and ${t.updatedAt} > ${since})::int`,
    })
    .from(t)
    .where(eq(t.hidden, false));
  return row ?? { waiting: 0, sent: 0, failed: 0 };
}

export async function listConnections(): Promise<ConnectionRow[]> {
  return db.select().from(schema.socialConnections);
}

export async function recentComments(limit = 50): Promise<CommentRow[]> {
  // Entries removed from the list stay in the table (so they're never answered twice) but aren't shown.
  return db.select().from(t).where(eq(t.hidden, false)).orderBy(desc(t.createdAt)).limit(limit);
}

export async function replyStats(): Promise<Record<string, number>> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rows = await db
    .select({ status: t.status, n: sql<number>`count(*)::int` })
    .from(t)
    .where(and(gt(t.createdAt, since), isNotNull(t.status)))
    .groupBy(t.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n]));
}

/** Give every FAILED comment a fresh set of attempts; the next scheduled run (within a minute) retries them. */
export async function resetFailedComments(): Promise<number> {
  const rows = await db
    .update(t)
    .set({ attempts: 0, error: null, updatedAt: new Date() })
    .where(eq(t.status, "FAILED"))
    .returning({ id: t.id });
  return rows.length;
}

export async function getCommentRow(id: string): Promise<CommentRow | null> {
  const [row] = await db.select().from(t).where(eq(t.id, id));
  return row ?? null;
}

/** Let a FAILED or SKIPPED comment be processed again right now. Never re-opens one that was already answered. */
export async function reopenComment(id: string): Promise<boolean> {
  const rows = await db
    .update(t)
    .set({ status: "FAILED", attempts: 0, error: null, skipReason: null, updatedAt: new Date() })
    .where(
      and(
        eq(t.id, id),
        or(
          eq(t.status, "FAILED"),
          eq(t.status, "QUEUED"),
          eq(t.status, "SKIPPED"),
          eq(t.status, "DRY_RUN"),
          // stuck "working" for over a minute: the request that owned it was cut off
          and(eq(t.status, "PROCESSING"), lt(t.updatedAt, new Date(Date.now() - 60_000))),
        ),
      ),
    )
    .returning({ id: t.id });
  return rows.length > 0;
}

/**
 * A reply that was cut off mid-way (Netlify stopped the request) stays "PROCESSING". After a few
 * minutes mark it FAILED with an explanation, so it shows a Retry button and is retried automatically.
 */
export async function failStaleProcessing(olderThanMs = 3 * 60_000): Promise<number> {
  const rows = await db
    .update(t)
    .set({ status: "FAILED", error: "Timed out: the server stopped before the reply was sent. Click Retry to send it now.", updatedAt: new Date() })
    .where(and(eq(t.status, "PROCESSING"), lt(t.updatedAt, new Date(Date.now() - olderThanMs))))
    .returning({ id: t.id });
  return rows.length;
}

/** "Remove from list" on the Comment Bot page. The row stays so the bot never replies to it again. */
export async function hideComment(id: string): Promise<void> {
  await db.update(t).set({ hidden: true, updatedAt: new Date() }).where(eq(t.id, id));
}
