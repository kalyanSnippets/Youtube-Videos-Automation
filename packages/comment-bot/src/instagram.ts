import { createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingComment, MediaContext } from "./types";

/**
 * Instagram API with Instagram Login (graph.instagram.com). Works with a Business or Creator
 * account and does not need a Facebook Page. Comments arrive by webhook; the bot answers with
 * a public reply (POST /{comment-id}/replies) and a private reply DM (POST /{ig-id}/messages
 * with recipient.comment_id). Meta allows one private reply per comment, within 7 days.
 */
export const IG_VERSION = process.env.INSTAGRAM_GRAPH_VERSION ?? "v24.0";
const GRAPH = `https://graph.instagram.com/${IG_VERSION}`;

/**
 * Apps created since late 2026 can't use Instagram Login; Meta puts them on "Unified login":
 * Facebook Login for Business with a configuration (config_id) that issues a never-expiring
 * system-user token, and every call goes to graph.facebook.com. Same endpoints and webhook
 * payloads, different host and login. A connection's metadata.mode says which one it uses.
 */
export const FB_VERSION = process.env.META_GRAPH_VERSION ?? "v26.0";
export const FB_GRAPH = `https://graph.facebook.com/${FB_VERSION}`;
export type InstagramMode = "unified" | "instagram-login";

export function instagramGraphBase(mode: InstagramMode | undefined): string {
  return mode === "unified" ? FB_GRAPH : GRAPH;
}

export function unifiedAuthUrl(p: { appId: string; configId: string; redirectUri: string; state: string }): string {
  const q = new URLSearchParams({
    client_id: p.appId,
    config_id: p.configId,
    redirect_uri: p.redirectUri,
    response_type: "code",
    override_default_response_type: "true",
    state: p.state,
  });
  return `https://www.facebook.com/${FB_VERSION}/dialog/oauth?${q}`;
}

/** Code -> system-user token (Unified login). These tokens normally never expire. */
export async function exchangeUnifiedCode(p: { code: string; appId: string; appSecret: string; redirectUri: string }) {
  return readJson<{ access_token: string; expires_in?: number }>(
    await fetch(
      `${FB_GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: p.appId, client_secret: p.appSecret, redirect_uri: p.redirectUri, code: p.code })}`,
    ),
    "code exchange",
  );
}

/** The Instagram professional account(s) the system user was given. */
export async function getUnifiedInstagramAccounts(accessToken: string): Promise<{ id: string; username: string }[]> {
  const direct = await readJson<{ data?: { id: string; username?: string }[] }>(
    await fetch(`${FB_GRAPH}/me/assigned_instagram_accounts?${new URLSearchParams({ fields: "id,username", access_token: accessToken })}`),
    "account lookup",
  ).catch(() => ({ data: [] as { id: string; username?: string }[] }));
  if (direct.data?.length) return direct.data.map((a) => ({ id: String(a.id), username: a.username ?? a.id }));
  // Fallback for accounts reached through a Facebook Page.
  const pages = await readJson<{ data?: { instagram_business_account?: { id: string; username?: string } }[] }>(
    await fetch(`${FB_GRAPH}/me/accounts?${new URLSearchParams({ fields: "instagram_business_account{id,username}", access_token: accessToken })}`),
    "page lookup",
  ).catch(() => ({ data: [] }));
  return (pages.data ?? [])
    .map((p) => p.instagram_business_account)
    .filter((a): a is { id: string; username?: string } => Boolean(a?.id))
    .map((a) => ({ id: String(a.id), username: a.username ?? a.id }));
}

/** Best effort: subscribe the account's comment events to this app. Returns an error message instead of throwing. */
export async function subscribeUnifiedWebhooks(accessToken: string, igAccountId: string): Promise<string | null> {
  try {
    await readJson(
      await fetch(`${FB_GRAPH}/${igAccountId}/subscribed_apps?${new URLSearchParams({ subscribed_fields: "comments", access_token: accessToken })}`, { method: "POST" }),
      "webhook subscription",
    );
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}
export const INSTAGRAM_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
  // Upload Packages post Reels on approval.
  "instagram_business_content_publish",
];

export function instagramAuthUrl(p: { appId: string; redirectUri: string; state: string }): string {
  const q = new URLSearchParams({
    client_id: p.appId,
    redirect_uri: p.redirectUri,
    response_type: "code",
    scope: INSTAGRAM_SCOPES.join(","),
    state: p.state,
  });
  return `https://www.instagram.com/oauth/authorize?${q}`;
}

/**
 * Instagram's anti-spam limit ("We limit how often you can post, comment or do other things…"). It is
 * not a broken comment: the account has to slow down for a while, then the same reply goes through.
 */
export class InstagramRateLimitError extends Error {
  /** Meta's own estimate of when access comes back, in minutes, when it sends one. */
  retryAfterMinutes?: number;
  constructor(message: string, retryAfterMinutes?: number) {
    super(message);
    this.name = "InstagramRateLimitError";
    this.retryAfterMinutes = retryAfterMinutes;
  }
}

/** "estimated_time_to_regain_access" (minutes) from Meta's usage headers, if any. */
export function regainMinutes(headers: Headers): number | undefined {
  let best: number | undefined;
  for (const name of ["x-business-use-case-usage", "x-app-usage", "x-ad-account-usage"]) {
    const raw = headers.get(name);
    if (!raw) continue;
    for (const m of raw.matchAll(/"estimated_time_to_regain_access"\s*:\s*(\d+)/g)) {
      const n = Number(m[1]);
      if (n > 0) best = Math.max(best ?? 0, n);
    }
  }
  return best;
}

/** Meta's rate and spam limit codes: 4, 17, 32, 613 (call limits), 368 (blocked for spam), and these subcodes. */
const LIMIT_CODES = new Set([4, 17, 32, 613, 368]);
const LIMIT_SUBCODES = new Set([2207051, 2207042, 2534022, 1390008]);

export function isInstagramRateLimit(p: { status?: number; code?: number; subcode?: number; message?: string }): boolean {
  if (p.status === 429) return true;
  if (p.code !== undefined && LIMIT_CODES.has(p.code)) return true;
  if (p.subcode !== undefined && LIMIT_SUBCODES.has(p.subcode)) return true;
  return /limit how often|rate limit|request limit reached|too many (calls|requests)|temporarily blocked|try again later|\(#(4|17|32|613)\)/i.test(p.message ?? "");
}

async function readJson<T>(response: Response, what: string): Promise<T> {
  const json = (await response.json().catch(() => ({}))) as T & {
    error?: { message?: string; code?: number; error_subcode?: number } | string;
    error_message?: string;
  };
  if (!response.ok) {
    const msg = typeof json.error === "string" ? json.error : json.error?.message ?? json.error_message ?? "unknown error";
    const code = typeof json.error === "object" ? json.error.code : undefined;
    const subcode = typeof json.error === "object" ? json.error.error_subcode : undefined;
    const text = `Instagram ${what} failed (${response.status}): ${msg}`;
    if (isInstagramRateLimit({ status: response.status, code, subcode, message: msg })) throw new InstagramRateLimitError(text, regainMinutes(response.headers));
    throw new Error(text);
  }
  return json;
}

/** Code -> short-lived token -> 60-day long-lived token, plus the account id webhooks use. */
export async function exchangeInstagramCode(p: { code: string; appId: string; appSecret: string; redirectUri: string }) {
  const short = await readJson<{ access_token: string }>(
    await fetch("https://api.instagram.com/oauth/access_token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: p.appId,
        client_secret: p.appSecret,
        grant_type: "authorization_code",
        redirect_uri: p.redirectUri,
        code: p.code.replace(/#_$/, ""),
      }),
    }),
    "code exchange",
  );
  const long = await readJson<{ access_token: string; expires_in: number }>(
    await fetch(
      `https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: p.appSecret, access_token: short.access_token })}`,
    ),
    "long-lived token exchange",
  );
  return long;
}

export async function refreshInstagramToken(accessToken: string): Promise<{ access_token: string; expires_in: number }> {
  return readJson(
    await fetch(`https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: accessToken })}`),
    "token refresh",
  );
}

export async function getInstagramProfile(accessToken: string): Promise<{ id: string; username: string }> {
  const json = await readJson<{ user_id?: string; id?: string; username: string }>(
    await fetch(`${GRAPH}/me?${new URLSearchParams({ fields: "user_id,username", access_token: accessToken })}`),
    "profile lookup",
  );
  // user_id is the professional account id that webhooks send as entry.id.
  return { id: String(json.user_id ?? json.id), username: json.username };
}

/** Tell Meta to send this account's comment events to the app's webhook. */
export async function subscribeInstagramWebhooks(accessToken: string): Promise<void> {
  await readJson(
    await fetch(`${GRAPH}/me/subscribed_apps?${new URLSearchParams({ subscribed_fields: "comments", access_token: accessToken })}`, { method: "POST" }),
    "webhook subscription",
  );
}

export async function getInstagramMediaContext(accessToken: string, mediaId: string, base = GRAPH): Promise<MediaContext> {
  try {
    const json = await readJson<{ caption?: string; permalink?: string }>(
      await fetch(`${base}/${mediaId}?${new URLSearchParams({ fields: "caption,permalink", access_token: accessToken })}`),
      "media lookup",
    );
    return { description: json.caption, url: json.permalink };
  } catch {
    return {};
  }
}

export async function replyToInstagramComment(accessToken: string, commentId: string, message: string, base = GRAPH): Promise<string> {
  const json = await readJson<{ id?: string }>(
    await fetch(`${base}/${commentId}/replies`, {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ message }),
    }),
    "comment reply",
  );
  return json.id ?? "";
}

export async function sendInstagramPrivateReply(accessToken: string, igAccountId: string, commentId: string, text: string, base = GRAPH): Promise<void> {
  await readJson(
    await fetch(`${base}/${igAccountId}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({ recipient: { comment_id: commentId }, message: { text } }),
    }),
    "private reply",
  );
}

/** Meta signs every webhook body with the app secret: X-Hub-Signature-256: sha256=<hex>. */
export function verifyMetaSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const given = header.slice("sha256=".length);
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(expected, "hex"));
}

interface WebhookBody {
  object?: string;
  entry?: {
    id?: string;
    time?: number;
    changes?: {
      field?: string;
      value?: {
        id?: string;
        text?: string;
        parent_id?: string;
        from?: { id?: string; username?: string; self_ig_scoped_id?: string };
        media?: { id?: string; media_product_type?: string };
      };
    }[];
  }[];
}

/** Pull comment events out of a webhook payload. Comments written by the account itself are dropped here. */
export function parseInstagramWebhook(body: unknown): { accountId: string; comment: IncomingComment }[] {
  const parsed = body as WebhookBody;
  if (parsed?.object !== "instagram") return [];
  const out: { accountId: string; comment: IncomingComment }[] = [];
  for (const entry of parsed.entry ?? []) {
    const accountId = String(entry.id ?? "");
    for (const change of entry.changes ?? []) {
      if (change.field !== "comments" && change.field !== "live_comments") continue;
      const v = change.value;
      if (!v?.id || typeof v.text !== "string") continue;
      // The bot's own replies come back as webhook events too; ignoring them prevents reply loops.
      if (v.from?.id && v.from.id === accountId) continue;
      out.push({
        accountId,
        comment: {
          platform: "INSTAGRAM",
          commentId: String(v.id),
          text: v.text,
          authorId: v.from?.id,
          authorName: v.from?.username,
          mediaId: v.media?.id,
          parentCommentId: v.parent_id,
          commentedAt: entry.time ? new Date(entry.time * 1000) : new Date(),
        },
      });
    }
  }
  return out;
}
