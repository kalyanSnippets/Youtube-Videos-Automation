import { promises as fs } from "node:fs";
import path from "node:path";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import { mediaDir } from "@/lib/packages/media";

/**
 * Our own copy of each post's thumbnail, on the server disk (MEDIA_DIR/thumbs/<video id>).
 *
 * Instagram's picture links expire after a few days. Before, an expired link made the site ask
 * Instagram's API for a new one whenever a visitor looked at the picture, and every one of those asks
 * used up the app's small hourly allowance that the comment bot needs. Now the picture is saved once,
 * straight from Instagram's picture server (that is not an API call), while the link is still fresh
 * (right after the video sync reads the post list), and visitors only ever get our copy.
 */

function thumbPath(videoId: string): string {
  return path.join(mediaDir(), "thumbs", videoId.replace(/[^0-9a-f-]/gi, ""));
}

function sniffType(bytes: Buffer): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (bytes.subarray(0, 3).toString() === "GIF") return "image/gif";
  return null;
}

/** Our saved copy, if there is one. */
export async function readThumb(videoId: string): Promise<{ bytes: Buffer; type: string } | null> {
  const bytes = await fs.readFile(thumbPath(videoId)).catch(() => null);
  const type = bytes ? sniffType(bytes) : null;
  return bytes && type ? { bytes, type } : null;
}

export async function hasThumb(videoId: string): Promise<boolean> {
  return fs.stat(thumbPath(videoId)).then((s) => s.size > 0).catch(() => false);
}

/** Download a picture from a public image link (a CDN, not an API) and keep it. Null if it isn't an image. */
export async function saveThumbFromUrl(videoId: string, url: string | null | undefined): Promise<{ bytes: Buffer; type: string } | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (thumbnail copy)" }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    const type = sniffType(bytes);
    if (!type || bytes.length > 8 * 1024 * 1024) return null;
    const file = thumbPath(videoId);
    // A disk that can't be written (e.g. Netlify) still serves the picture, just without keeping it.
    await fs
      .mkdir(path.dirname(file), { recursive: true })
      .then(() => fs.writeFile(`${file}.tmp`, bytes))
      .then(() => fs.rename(`${file}.tmp`, file))
      .catch(() => undefined);
    return { bytes, type };
  } catch {
    return null;
  }
}

/** Save the Instagram thumbnails we don't have yet, while their links are fresh. Returns how many were saved. */
export async function cacheInstagramThumbs(limit = 300, timeBudgetMs = 60_000): Promise<{ saved: number; failed: number }> {
  const rows = await db
    .select({ id: schema.videos.id, url: schema.videos.thumbnailUrl })
    .from(schema.videos)
    .where(and(eq(schema.videos.platform, "INSTAGRAM"), isNotNull(schema.videos.thumbnailUrl)));
  const started = Date.now();
  let saved = 0;
  let failed = 0;
  for (const r of rows) {
    if (saved + failed >= limit || Date.now() - started > timeBudgetMs) break;
    if (await hasThumb(r.id)) continue;
    if (await saveThumbFromUrl(r.id, r.url)) saved++;
    else failed++;
  }
  return { saved, failed };
}
