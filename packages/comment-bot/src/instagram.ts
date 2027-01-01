import { createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingComment, MediaContext } from "./types";
import { igFetch, InstagramRateLimitError, isInstagramRateLimit } from "./ig-gate";
export { igFetch, InstagramRateLimitError, InstagramPublicReplyBlocked, isInstagramRateLimit, parseUsageHeaders, configureInstagramGate, usagePercent, BUSY_PERCENT, LIMIT_CODES, type InstagramUsage } from "./ig-gate";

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
    await igFetch(`${FB_GRAPH}/me/assigned_instagram_accounts?${new URLSearchParams({ fields: "id,username", access_token: accessToken })}`, undefined, { ignorePause: true }),
    "account lookup",
  ).catch(() => ({ data: [] as { id: string; username?: string }[] }));
  if (direct.data?.length) return direct.data.map((a) => ({ id: String(a.id), username: a.username ?? a.id }));
  // Fallback for accounts reached through a Facebook Page.
  const pages = await readJson<{ data?: { instagram_business_account?: { id: string; username?: string } }[] }>(
    await igFetch(`${FB_GRAPH}/me/accounts?${new URLSearchParams({ fields: "instagram_business_account{id,username}", access_token: accessToken })}`, undefined, { ignorePause: true }),
    "page lookup",
  ).catch(() => ({ data: [] }));
  return (pages.data ?? [])
    .map((p) => p.instagram_business_account)
    .filter((a): a is { id: string; username?: string } => Boolean(a?.id))
    .map((a) => ({ id: String(a.id), username: a.username ?? a.id }));
}

/**
 * The Facebook Page linked to the Instagram account, with the Page's own token. Replies sent with a
 * Page token count against the account's own allowance (Meta's "business use case" limit; private
 * replies: 750 an hour), not against the app-wide limit that a personal login token uses
 * ("200 calls an hour x the app's daily users", error #4). This is how big tools like ManyChat send.
 */
export async function getUnifiedPageAccess(accessToken: string, igAccountId: string): Promise<{ pageId: string; pageToken: string; pageName: string }> {
  type FbPage = { id: string; name?: string; access_token?: string; instagram_business_account?: { id: string }; connected_instagram_account?: { id: string } };
  const fields = "id,name,access_token,instagram_business_account{id},connected_instagram_account{id}";
  const get = async <T,>(path: string, params: Record<string, string>): Promise<T> =>
    readJson<T>(await igFetch(`${FB_GRAPH}/${path}?${new URLSearchParams({ ...params, access_token: accessToken })}`, undefined, { ignorePause: true }), "page lookup");
  const pages = new Map<string, FbPage>();
  const add = (list: FbPage[] | undefined) => list?.forEach((p) => pages.set(String(p.id), { ...pages.get(String(p.id)), ...p }));
  const problems: string[] = [];

  // 1. Pages the login can manage directly.
  await get<{ data?: FbPage[] }>("me/accounts", { fields, limit: "100" }).then((r) => add(r.data), (e: Error) => problems.push(`me/accounts: ${e.message}`));
  // 2. Pages owned by (or shared with) the business portfolios the login can see.
  if (![...pages.values()].some((p) => linkedTo(p, igAccountId))) {
    const businesses = await get<{ data?: { id: string }[] }>("me/businesses", { fields: "id", limit: "50" }).catch((e: Error) => (problems.push(`me/businesses: ${e.message}`), { data: [] }));
    for (const b of businesses.data ?? []) {
      for (const edge of ["owned_pages", "client_pages"]) {
        await get<{ data?: FbPage[] }>(`${b.id}/${edge}`, { fields, limit: "100" }).then((r) => add(r.data), () => undefined);
      }
    }
  }
  // 3. Ask Meta which Pages this login was given (the Pages ticked in the Facebook window), then read each one.
  let tokenInfo = "";
  if (![...pages.values()].some((p) => linkedTo(p, igAccountId) && p.access_token)) {
    const info = await debugToken(accessToken);
    if (info) {
      tokenInfo = ` The login is a ${info.type ?? "?"} login with: ${info.scopes.join(", ") || "no permissions"}.`;
      for (const id of info.pageIds) {
        await get<FbPage>(id, { fields }).then((p) => add([p]), (e: Error) => problems.push(`page ${id}: ${e.message}`));
      }
    }
  }
  const list = [...pages.values()];
  // The Page linked to this Instagram account; if Facebook hides that link but shared exactly one Page, that one.
  let page = list.find((p) => linkedTo(p, igAccountId)) ?? (list.length === 1 && !list[0].instagram_business_account && !list[0].connected_instagram_account ? list[0] : undefined);
  if (page && !page.access_token) {
    const more = await get<FbPage>(page.id, { fields: "id,name,access_token" }).catch(() => null);
    if (more?.access_token) page = { ...page, ...more };
  }
  if (page?.access_token) return { pageId: String(page.id), pageToken: page.access_token, pageName: page.name ?? page.id };
  const seen = list.length ? `Facebook shared ${list.length} Page(s): ${list.map((p) => `${p.name ?? p.id}${linkedTo(p, igAccountId) ? " (no Page token)" : p.instagram_business_account || p.connected_instagram_account ? " (linked to another Instagram)" : ""}`).join(", ")}` : "Facebook shared no Pages with the app";
  throw new Error(`${seen}.${tokenInfo}${problems.length ? ` ${problems.join("; ")}` : ""}`.slice(0, 600));
}

/** What Meta says about a login: its type, permissions and the Pages it was given (needs the app id and secret). */
export async function debugToken(accessToken: string): Promise<{ type?: string; scopes: string[]; pageIds: string[] } | null> {
  const appId = process.env.INSTAGRAM_APP_ID;
  const secret = process.env.INSTAGRAM_APP_SECRET;
  if (!appId || !secret) return null;
  try {
    const json = await readJson<{ data?: { type?: string; scopes?: string[]; granular_scopes?: { scope: string; target_ids?: string[] }[] } }>(
      await igFetch(`${FB_GRAPH}/debug_token?${new URLSearchParams({ input_token: accessToken, access_token: `${appId}|${secret}` })}`, undefined, { ignorePause: true }),
      "login check",
    );
    const d = json.data ?? {};
    const pageIds = new Set<string>();
    for (const g of d.granular_scopes ?? []) if (g.scope.startsWith("pages_")) for (const id of g.target_ids ?? []) pageIds.add(String(id));
    return { type: d.type, scopes: d.scopes ?? [], pageIds: [...pageIds] };
  } catch {
    return null;
  }
}

function linkedTo(p: { instagram_business_account?: { id: string }; connected_instagram_account?: { id: string } }, igId: string): boolean {
  return p.instagram_business_account?.id === igId || p.connected_instagram_account?.id === igId;
}

/** Best effort: subscribe the account's comment events to this app. Returns an error message instead of throwing. */
export async function subscribeUnifiedWebhooks(accessToken: string, igAccountId: string): Promise<string | null> {
  try {
    await readJson(
      await igFetch(`${FB_GRAPH}/${igAccountId}/subscribed_apps?${new URLSearchParams({ subscribed_fields: "comments,messages,messaging_postbacks", access_token: accessToken })}`, { method: "POST" }, { ignorePause: true }),
      "webhook subscription",
    ).catch(async () =>
      readJson(
        await igFetch(`${FB_GRAPH}/${igAccountId}/subscribed_apps?${new URLSearchParams({ subscribed_fields: "comments", access_token: accessToken })}`, { method: "POST" }, { ignorePause: true }),
        "webhook subscription",
      ),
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
    if (isInstagramRateLimit({ status: response.status, code, subcode, message: msg })) throw new InstagramRateLimitError(text);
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
    await igFetch(`https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: accessToken })}`),
    "token refresh",
  );
}

export async function getInstagramProfile(accessToken: string): Promise<{ id: string; username: string }> {
  const json = await readJson<{ user_id?: string; id?: string; username: string }>(
    await igFetch(`${GRAPH}/me?${new URLSearchParams({ fields: "user_id,username", access_token: accessToken })}`, undefined, { ignorePause: true }),
    "profile lookup",
  );
  // user_id is the professional account id that webhooks send as entry.id.
  return { id: String(json.user_id ?? json.id), username: json.username };
}

/** Tell Meta to send this account's comment events to the app's webhook. */
export async function subscribeInstagramWebhooks(accessToken: string): Promise<void> {
  await readJson(
    await igFetch(`${GRAPH}/me/subscribed_apps?${new URLSearchParams({ subscribed_fields: "comments,messages,messaging_postbacks", access_token: accessToken })}`, { method: "POST" }, { ignorePause: true }),
    "webhook subscription",
  ).catch(async () =>
    readJson(
      await igFetch(`${GRAPH}/me/subscribed_apps?${new URLSearchParams({ subscribed_fields: "comments", access_token: accessToken })}`, { method: "POST" }, { ignorePause: true }),
      "webhook subscription",
    ),
  );
}

export async function getInstagramMediaContext(accessToken: string, mediaId: string, base = GRAPH): Promise<MediaContext> {
  try {
    const json = await readJson<{ caption?: string; permalink?: string }>(
      await igFetch(`${base}/${mediaId}?${new URLSearchParams({ fields: "caption,permalink", access_token: accessToken })}`),
      "media lookup",
    );
    return { description: json.caption, url: json.permalink };
  } catch {
    return {};
  }
}

export async function replyToInstagramComment(accessToken: string, commentId: string, message: string, base = GRAPH): Promise<string> {
  const json = await readJson<{ id?: string }>(
    await igFetch(`${base}/${commentId}/replies`, {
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
    await igFetch(`${base}/${igAccountId}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({ recipient: { comment_id: commentId }, message: { text } }),
    }),
    "private reply",
  );
}

export type IgRecipient = { comment_id: string } | { id: string };
export type ButtonFormat = "button" | "generic" | "quick";

/** A button that sends a tap back to the bot (payload) or opens a web page (url). */
export type DmButton = { title: string; payload: string } | { title: string; url: string };

/** The three ways to put tappable buttons under a DM, best first. Quick replies can't open pages: the link goes in the text. */
function buttonMessage(format: ButtonFormat, text: string, button: DmButton | DmButton[]): Record<string, unknown> {
  const list = (Array.isArray(button) ? button : [button]).slice(0, 3);
  if (format === "quick") {
    const links = list.filter((b): b is { title: string; url: string } => "url" in b).map((b) => `${b.title}: ${b.url}`);
    const taps = list.filter((b): b is { title: string; payload: string } => "payload" in b);
    const body = [text, ...links].join("\n\n");
    return taps.length ? { text: body, quick_replies: taps.map((b) => ({ content_type: "text", title: b.title, payload: b.payload })) } : { text: body };
  }
  const buttons = list.map((b) => ("url" in b ? { type: "web_url", title: b.title, url: b.url } : { type: "postback", title: b.title, payload: b.payload }));
  if (format === "button") return { attachment: { type: "template", payload: { template_type: "button", text, buttons } } };
  return { attachment: { type: "template", payload: { template_type: "generic", elements: [{ title: text.slice(0, 80), subtitle: text.length > 80 ? text.slice(80, 160) : undefined, buttons }] } } };
}

/**
 * A DM with one button (ManyChat style). Tries a button template, then a generic card, then a quick reply,
 * starting with the format that worked last. Limit errors are thrown straight away (no second try).
 * Returns the format that worked.
 */
export async function sendInstagramButtonMessage(
  accessToken: string,
  senderId: string,
  recipient: IgRecipient,
  text: string,
  button: DmButton | DmButton[],
  base = GRAPH,
  prefer?: ButtonFormat,
  /** Answers to a person's own tap go out even while the bot is paused: they asked, it isn't spam. */
  ignorePause = false,
): Promise<ButtonFormat> {
  const order: ButtonFormat[] = ["button", "generic", "quick"];
  if (prefer) order.sort((a, b) => (a === prefer ? -1 : b === prefer ? 1 : 0));
  let last: Error | null = null;
  for (const format of order) {
    try {
      await readJson(
        await igFetch(`${base}/${senderId}/messages`, {
          method: "POST",
          headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
          body: JSON.stringify({ recipient, message: buttonMessage(format, text, button) }),
        }, { ignorePause }),
        "button message",
      );
      return format;
    } catch (error) {
      if ((error as Error).name === "InstagramRateLimitError") throw error;
      last = error as Error;
    }
  }
  throw last ?? new Error("button message failed");
}

/** A plain DM to someone who is already talking to the account (after a button tap). */
export async function sendInstagramText(accessToken: string, senderId: string, recipientId: string, text: string, base = GRAPH): Promise<void> {
  await readJson(
    await igFetch(`${base}/${senderId}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({ recipient: { id: recipientId }, message: { text } }),
    }, { ignorePause: true }),
    "message",
  );
}

/** Does this person follow the account? null = Instagram didn't say (then nobody is blocked). */
export async function userFollowsAccount(accessToken: string, userId: string, base = GRAPH): Promise<boolean | null> {
  try {
    const json = await readJson<{ is_user_follow_business?: boolean }>(
      await igFetch(`${base}/${userId}?${new URLSearchParams({ fields: "is_user_follow_business", access_token: accessToken })}`, undefined, { ignorePause: true }),
      "follow check",
    );
    return typeof json.is_user_follow_business === "boolean" ? json.is_user_follow_business : null;
  } catch {
    return null;
  }
}

/** Button payloads the bot sends: GET = the first button, CHECK = "I followed". */
export const BUTTON_GET = "YAOS_GET:";
export const BUTTON_CHECK = "YAOS_CHECK:";
/** A short DM with no button payload; only used when its words match a button. */
export const BUTTON_TEXT = "YAOS_TEXT:";

export interface ButtonTap {
  accountId: string;
  /** The person who tapped (Instagram-scoped id). */
  userId: string;
  payload: string;
}

/** Button taps (postbacks and quick replies) from a webhook payload. Other DMs and the account's own echoes are ignored. */
export function parseInstagramButtonTaps(body: unknown): ButtonTap[] {
  const parsed = body as { object?: string; entry?: { id?: string; messaging?: { sender?: { id?: string }; postback?: { payload?: string }; message?: { is_echo?: boolean; text?: string; quick_reply?: { payload?: string } } }[] }[] };
  if (parsed?.object !== "instagram" && parsed?.object !== "page") return [];
  const out: ButtonTap[] = [];
  for (const entry of parsed.entry ?? []) {
    // DM events come as entry.messaging, or (some app setups) as changes with field "messages" / "messaging_postbacks".
    const changes = ((entry as { changes?: { field?: string; value?: unknown }[] }).changes ?? [])
      .filter((c) => c.field === "messages" || c.field === "messaging_postbacks")
      .map((c) => c.value as NonNullable<typeof entry.messaging>[number]);
    for (const m of [...(entry.messaging ?? []), ...changes]) {
      if (m.message?.is_echo) continue;
      if (!m.sender?.id || m.sender.id === entry.id) continue;
      const payload = m.postback?.payload ?? m.message?.quick_reply?.payload;
      if (payload && (payload.startsWith(BUTTON_GET) || payload.startsWith(BUTTON_CHECK))) {
        out.push({ accountId: String(entry.id ?? ""), userId: String(m.sender.id), payload });
      } else if (!payload && typeof m.message?.text === "string" && m.message.text.trim().length <= 40) {
        // Some taps arrive as the button's words typed in the chat ("Send me the access"): the runner matches them.
        out.push({ accountId: String(entry.id ?? ""), userId: String(m.sender.id), payload: `${BUTTON_TEXT}${m.message.text.trim()}` });
      }
    }
  }
  return out;
}

/** The person's Instagram username, from their Instagram-scoped id (works once they message the account). */
export async function instagramUsername(accessToken: string, userId: string, base = GRAPH): Promise<string | null> {
  try {
    const json = await readJson<{ username?: string }>(
      await igFetch(`${base}/${userId}?${new URLSearchParams({ fields: "username", access_token: accessToken })}`, undefined, { ignorePause: true }),
      "username lookup",
    );
    return json.username ?? null;
  } catch {
    return null;
  }
}

/** A short summary of a webhook's DM events, saved so the Activity page can show what Meta sent. */
export function summariseDmWebhook(body: unknown): string | null {
  const parsed = body as { object?: string; entry?: { messaging?: Record<string, unknown>[]; changes?: { field?: string; value?: Record<string, unknown> }[] }[] };
  const kinds: string[] = [];
  for (const entry of parsed?.entry ?? []) for (const m of [...(entry.messaging ?? []), ...(entry.changes ?? []).filter((c) => c.field === "messages" || c.field === "messaging_postbacks").map((c) => c.value ?? {})]) {
    const msg = m.message as { is_echo?: boolean; text?: string; quick_reply?: unknown } | undefined;
    kinds.push(m.postback ? "button tap" : msg?.quick_reply ? "quick reply tap" : msg?.is_echo ? "own message" : msg ? `message "${String(msg.text ?? "").slice(0, 30)}"` : Object.keys(m).filter((k) => !["sender", "recipient", "timestamp"].includes(k)).join("/") || "other");
  }
  return kinds.length ? `${parsed.object}: ${kinds.join(", ")}` : null;
}

/** Best effort: send the Page's DM events (button taps) to the app. Returns an error message instead of throwing. */
export async function subscribePageMessaging(pageId: string, pageToken: string): Promise<string | null> {
  try {
    await readJson(
      await igFetch(`${FB_GRAPH}/${pageId}/subscribed_apps?${new URLSearchParams({ subscribed_fields: "messages,messaging_postbacks", access_token: pageToken })}`, { method: "POST" }, { ignorePause: true }),
      "DM subscription",
    );
    return null;
  } catch (error) {
    return (error as Error).message;
  }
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
