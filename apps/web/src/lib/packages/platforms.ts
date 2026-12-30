import { open } from "node:fs/promises";
import { getConnection, igFetch, instagramGraphBase, youtubeAccessToken, type InstagramMode } from "@yaos/comment-bot";

/**
 * Posting for Upload Packages.
 * YouTube: the video is uploaded as a private draft (resumable upload, so a big file survives a
 * hiccup), the thumbnail set, and on approval it's switched to public.
 * Instagram: the API has no drafts, so the Reel is only created on approval, from a signed link to
 * the file on our server.
 */

const YT = "https://www.googleapis.com/youtube/v3";
const YT_UPLOAD = "https://www.googleapis.com/upload/youtube/v3";

export interface YouTubeMeta {
  title: string;
  description: string;
  tags: string[];
  categoryId?: string;
}

export async function ytToken(): Promise<string> {
  const conn = await getConnection("YOUTUBE");
  if (!conn) throw new Error("YouTube isn't connected. Connect it on Comment Bot → Setup.");
  return youtubeAccessToken(conn);
}

async function ytError(res: Response, what: string): Promise<never> {
  const body = await res.text().catch(() => "");
  let msg = body.slice(0, 300);
  try {
    msg = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? msg;
  } catch {
    /* not JSON */
  }
  if (res.status === 403 && /insufficient|scope/i.test(msg)) msg += " (reconnect YouTube on Comment Bot → Setup to allow uploads)";
  if (/quota/i.test(msg)) msg += " (YouTube's daily upload quota is used up; it resets at midnight Pacific time)";
  throw new Error(`YouTube ${what} failed (${res.status}): ${msg}`);
}

function snippet(meta: YouTubeMeta) {
  return {
    title: meta.title.slice(0, 100),
    description: meta.description.slice(0, 5000),
    tags: meta.tags.slice(0, 30),
    categoryId: meta.categoryId ?? "28", // Science & Technology
  };
}

/** Resumable upload as a private draft. Returns the YouTube video id. */
export async function uploadYouTubeDraft(file: string, size: number, meta: YouTubeMeta, onProgress?: (sent: number) => Promise<void>): Promise<string> {
  const token = await ytToken();
  const start = await fetch(`${YT_UPLOAD}/videos?uploadType=resumable&part=snippet,status`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json; charset=UTF-8",
      "x-upload-content-length": String(size),
      "x-upload-content-type": "video/*",
    },
    body: JSON.stringify({
      snippet: snippet(meta),
      status: { privacyStatus: "private", selfDeclaredMadeForKids: false, embeddable: true },
    }),
  });
  if (!start.ok) await ytError(start, "upload start");
  const location = start.headers.get("location");
  if (!location) throw new Error("YouTube didn't give an upload address.");

  const CHUNK = 32 * 1024 * 1024; // multiple of 256 KB, as YouTube asks
  const fh = await open(file, "r");
  try {
    let offset = 0;
    let tries = 0;
    while (offset < size) {
      const len = Math.min(CHUNK, size - offset);
      const buf = Buffer.alloc(len);
      await fh.read(buf, 0, len, offset);
      let res: Response;
      try {
        res = await fetch(location, {
          method: "PUT",
          headers: { authorization: `Bearer ${await ytToken()}`, "content-length": String(len), "content-range": `bytes ${offset}-${offset + len - 1}/${size}` },
          body: new Uint8Array(buf),
          signal: AbortSignal.timeout(10 * 60_000),
        });
      } catch (error) {
        if (++tries > 5) throw error;
        // Ask YouTube how much it has, then carry on from there.
        const check = await fetch(location, { method: "PUT", headers: { authorization: `Bearer ${await ytToken()}`, "content-range": `bytes */${size}` } }).catch(() => null);
        const range = check?.headers.get("range")?.match(/bytes=0-(\d+)/);
        offset = range ? Number(range[1]) + 1 : offset;
        continue;
      }
      if (res.status === 308) {
        const range = res.headers.get("range")?.match(/bytes=0-(\d+)/);
        offset = range ? Number(range[1]) + 1 : offset + len;
        tries = 0;
        await onProgress?.(offset);
        continue;
      }
      if (res.ok) {
        const json = (await res.json()) as { id?: string };
        if (!json.id) throw new Error("YouTube finished the upload without a video id.");
        await onProgress?.(size);
        return json.id;
      }
      if (res.status >= 500 && ++tries <= 5) continue;
      await ytError(res, "upload");
    }
    throw new Error("The upload ended without YouTube confirming it.");
  } finally {
    await fh.close();
  }
}

export async function setYouTubeThumbnail(videoId: string, jpeg: Buffer): Promise<void> {
  const res = await fetch(`${YT_UPLOAD}/thumbnails/set?videoId=${encodeURIComponent(videoId)}`, {
    method: "POST",
    headers: { authorization: `Bearer ${await ytToken()}`, "content-type": "image/jpeg" },
    body: new Uint8Array(jpeg),
  });
  if (!res.ok) await ytError(res, "thumbnail");
}

/** Update the text, and the privacy ("public" to publish; "private" with publishAt to schedule). */
export async function updateYouTubeVideo(videoId: string, meta: YouTubeMeta, privacy: "private" | "public", publishAt?: Date | null): Promise<{ privacy: string }> {
  const res = await fetch(`${YT}/videos?part=snippet,status`, {
    method: "PUT",
    headers: { authorization: `Bearer ${await ytToken()}`, "content-type": "application/json" },
    body: JSON.stringify({
      id: videoId,
      snippet: snippet(meta),
      status: { privacyStatus: publishAt ? "private" : privacy, selfDeclaredMadeForKids: false, embeddable: true, ...(publishAt ? { publishAt: publishAt.toISOString() } : {}) },
    }),
  });
  if (!res.ok) await ytError(res, "update");
  const json = (await res.json()) as { status?: { privacyStatus?: string; publishAt?: string } };
  return { privacy: json.status?.publishAt ? "scheduled" : (json.status?.privacyStatus ?? privacy) };
}

export async function youtubeConnected(): Promise<boolean> {
  return Boolean(await getConnection("YOUTUBE").catch(() => null));
}

// ------------------------------------------------------------------ Instagram

async function igConn() {
  const conn = await getConnection("INSTAGRAM");
  if (!conn?.accessToken) throw new Error("Instagram isn't connected. Connect it on Comment Bot → Setup.");
  const graph = instagramGraphBase((conn.metadata as { mode?: InstagramMode } | null)?.mode);
  return { token: conn.accessToken, accountId: conn.accountId, graph };
}

export async function instagramConnected(): Promise<boolean> {
  return Boolean((await getConnection("INSTAGRAM").catch(() => null))?.accessToken);
}

async function igJson<T>(res: Response, what: string): Promise<T> {
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; error_user_msg?: string } };
  if (!res.ok || json.error) {
    let msg = json.error?.error_user_msg ?? json.error?.message ?? `HTTP ${res.status}`;
    if (/permission|scope|OAuthException/i.test(msg)) msg += " (reconnect Instagram on Comment Bot → Setup to allow posting)";
    throw new Error(`Instagram ${what} failed: ${msg}`);
  }
  return json;
}

/** Create the Reel from public links, wait until Instagram has processed it, publish it. */
export async function publishInstagramReel(p: { videoUrl: string; coverUrl?: string | null; caption: string }): Promise<{ id: string; permalink: string | null }> {
  const { token, accountId, graph } = await igConn();
  const params = new URLSearchParams({
    media_type: "REELS",
    video_url: p.videoUrl,
    caption: p.caption.slice(0, 2200),
    share_to_feed: "true",
    access_token: token,
  });
  if (p.coverUrl) params.set("cover_url", p.coverUrl);
  const container = await igJson<{ id: string }>(await igFetch(`${graph}/${accountId}/media`, { method: "POST", body: params }), "Reel upload");

  // Instagram downloads and processes the video; this can take a few minutes for a long Reel.
  const deadline = Date.now() + 12 * 60_000;
  for (;;) {
    await new Promise((r) => setTimeout(r, 30_000)); // every 30 s: each check uses Meta's allowance
    const s = await igJson<{ status_code?: string; status?: string }>(
      await igFetch(`${graph}/${container.id}?${new URLSearchParams({ fields: "status_code,status", access_token: token })}`),
      "Reel status",
    );
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram couldn't process the video: ${s.status ?? s.status_code}`);
    if (Date.now() > deadline) throw new Error("Instagram is still processing the video after 12 minutes. Try Publish again later.");
  }
  const published = await igJson<{ id: string }>(
    await igFetch(`${graph}/${accountId}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: container.id, access_token: token }) }),
    "Reel publish",
  );
  const info = await igFetch(`${graph}/${published.id}?${new URLSearchParams({ fields: "permalink", access_token: token })}`)
    .then((r) => r.json() as Promise<{ permalink?: string }>)
    .catch(() => ({}) as { permalink?: string });
  return { id: published.id, permalink: info.permalink ?? null };
}
