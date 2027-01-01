/**
 * The one door every Instagram (Meta Graph) call goes through.
 *
 * Meta counts every call this app makes (reads and writes). When the count gets too high it answers
 * error #4 / #17 / #613 / #80002 ("Application request limit reached") and blocks the app for a while.
 * Each call made while blocked makes the block last longer, so once that happens this gate stops
 * every Instagram call until Meta says access is back. It also reads Meta's usage headers on every
 * answer, so the bot can slow down before the limit is reached.
 *
 * Pure module (no database): store.ts plugs in where the pause and usage are kept.
 */

/** Meta's limit codes: 4 app limit, 17 user limit, 32 page limit, 613 call rate, 80002 Instagram business limit, 368 spam block. */
export const LIMIT_CODES = new Set([4, 17, 32, 368, 613, 80002]);
const LIMIT_SUBCODES = new Set([2207051, 2207042, 2534022, 1390008]);

/** Usage percentages from X-App-Usage / X-Business-Use-Case-Usage (the highest of each). */
export interface InstagramUsage {
  callCount: number;
  cpuTime: number;
  totalTime: number;
  /** Minutes until access comes back, when Meta says (only while limited). */
  regainMinutes?: number;
  at: string;
}

export function usagePercent(u: Pick<InstagramUsage, "callCount" | "cpuTime" | "totalTime">): number {
  return Math.max(u.callCount, u.cpuTime, u.totalTime);
}

/** Above this, the bot slows down (one reply a minute) and skips extra reads. */
export const BUSY_PERCENT = 75;

type UsageEntry = { call_count?: number; total_cputime?: number; total_time?: number; estimated_time_to_regain_access?: number };

export function parseUsageHeaders(headers: Headers, now = new Date()): InstagramUsage | null {
  const entries: UsageEntry[] = [];
  for (const name of ["x-app-usage", "x-business-use-case-usage", "x-ad-account-usage"]) {
    const raw = headers.get(name);
    if (!raw) continue;
    try {
      const json = JSON.parse(raw) as UsageEntry | Record<string, UsageEntry[]>;
      if ("call_count" in json || "total_time" in json || "total_cputime" in json) entries.push(json as UsageEntry);
      else for (const list of Object.values(json as Record<string, UsageEntry[]>)) if (Array.isArray(list)) entries.push(...list);
    } catch {
      // A header Meta sent in some other shape: ignore it.
    }
  }
  if (!entries.length) return null;
  const max = (k: keyof UsageEntry) => Math.max(0, ...entries.map((e) => Number(e[k] ?? 0) || 0));
  const regain = max("estimated_time_to_regain_access");
  return { callCount: max("call_count"), cpuTime: max("total_cputime"), totalTime: max("total_time"), regainMinutes: regain > 0 ? regain : undefined, at: now.toISOString() };
}

export function isInstagramRateLimit(p: { status?: number; code?: number; subcode?: number; message?: string }): boolean {
  if (p.status === 429) return true;
  if (p.code !== undefined && LIMIT_CODES.has(p.code)) return true;
  if (p.subcode !== undefined && LIMIT_SUBCODES.has(p.subcode)) return true;
  return /limit how often|rate limit|request limit reached|too many (calls|requests)|temporarily blocked|\(#(4|17|32|613|80002)\)/i.test(p.message ?? "");
}

/**
 * Instagram/Meta asked us to stop for a while. Not a broken comment: the same reply goes through
 * once the pause is over. `alreadyPaused` = the gate stopped the call before it was made.
 */
export class InstagramRateLimitError extends Error {
  retryAfterMinutes?: number;
  alreadyPaused: boolean;
  pausedUntil?: Date;
  constructor(message: string, opts: { retryAfterMinutes?: number; alreadyPaused?: boolean; pausedUntil?: Date } = {}) {
    super(message);
    this.name = "InstagramRateLimitError";
    this.retryAfterMinutes = opts.retryAfterMinutes;
    this.alreadyPaused = opts.alreadyPaused ?? false;
    this.pausedUntil = opts.pausedUntil;
  }
}

/**
 * Instagram's spam check (code 368) refused a PUBLIC reply. Only public replies stop (for a day);
 * DMs, the part that delivers the resource, keep going.
 */
export class InstagramPublicReplyBlocked extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InstagramPublicReplyBlocked";
  }
}

/** Public replies are switched off for this long after Instagram's spam check (368). */
export const PUBLIC_REPLY_BLOCK_HOURS = 24;

/** What Meta said when it stopped us, kept so the Activity page can show the reason. */
export interface LimitDetail {
  message: string;
  code?: number;
  subcode?: number;
  /** What the bot was doing: "private reply (DM)", "public reply", "post list"… */
  during: string;
  status: number;
}

/** A friendly name for the call, from its address. */
export function callName(url: string): string {
  const path = url.split("?")[0];
  if (/\/messages$/.test(path)) return "private reply (DM)";
  if (/\/replies$/.test(path)) return "public reply";
  if (/\/media(_publish)?$/.test(path)) return "posts / Reel publishing";
  if (/\/(me\/accounts|debug_token|businesses)/.test(path)) return "connecting";
  return "reading a post";
}

export interface InstagramGateHooks {
  /** When Instagram calls may start again (null = not paused). */
  pausedUntil(): Promise<Date | null>;
  /** A limit answer came back: pause everything. Returns when calls start again. */
  onLimit(regainMinutes: number | undefined, detail: LimitDetail): Promise<Date>;
  /** Instagram's spam check refused a public reply: switch public replies off for a while. */
  onPublicReplyBlock?(detail: LimitDetail): Promise<void>;
  /** Usage headers from any answer. */
  onUsage(usage: InstagramUsage): void;
}

let hooks: InstagramGateHooks | null = null;

/** store.ts plugs the database in here. Tests can plug in fakes, or null to switch the gate off. */
export function configureInstagramGate(h: InstagramGateHooks | null): void {
  hooks = h;
}

/**
 * fetch() for Meta's Graph API. Refuses to call while paused, reads the usage headers, and turns a
 * limit answer into a pause plus an InstagramRateLimitError. Other answers come back as they are.
 */
export async function igFetch(url: string, init?: RequestInit, opts: { ignorePause?: boolean } = {}): Promise<Response> {
  // Connecting (login, account and Page lookups) is rare and started by Kalyan: it goes through even while paused.
  const until = hooks && !opts.ignorePause ? await hooks.pausedUntil() : null;
  if (until) throw new InstagramRateLimitError(`Instagram is paused until ${until.toISOString()} (Meta's request limit)`, { alreadyPaused: true, pausedUntil: until });
  const res = await fetch(url, init);
  const usage = parseUsageHeaders(res.headers);
  if (usage && hooks) hooks.onUsage(usage);
  if (!res.ok) {
    const json = (await res.clone().json().catch(() => ({}))) as { error?: { message?: string; code?: number; error_subcode?: number } | string };
    const err = typeof json.error === "object" ? json.error : undefined;
    const message = typeof json.error === "string" ? json.error : err?.message;
    if (isInstagramRateLimit({ status: res.status, code: err?.code, subcode: err?.error_subcode, message })) {
      const detail: LimitDetail = { message: message ?? "request limit reached", code: err?.code, subcode: err?.error_subcode, during: callName(url), status: res.status };
      if (err?.code === 368 && detail.during === "public reply") {
        await hooks?.onPublicReplyBlock?.(detail).catch(() => undefined);
        throw new InstagramPublicReplyBlocked(`Instagram refused the public reply (spam check): ${detail.message}`);
      }
      const pausedUntil = hooks ? await hooks.onLimit(usage?.regainMinutes, detail).catch(() => undefined) : undefined;
      throw new InstagramRateLimitError(`Instagram request failed (${res.status}): ${message ?? "request limit reached"}`, { retryAfterMinutes: usage?.regainMinutes, pausedUntil });
    }
  }
  return res;
}
