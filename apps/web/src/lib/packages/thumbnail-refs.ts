import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { topicReferences, type ThumbReference } from "@yaos/agents";

/**
 * The thumbnails of the best-performing YouTube videos on the topic (any channel, last 4 months), so
 * the planner can learn what gets clicks for it. Needs YOUTUBE_API_KEY; returns [] without it.
 */
export async function topThumbnails(queries: string[], count = 6): Promise<{ refs: ThumbReference[]; note: string | null }> {
  const clean = [...new Set(queries.map((q) => q.trim()).filter(Boolean))].slice(0, 2);
  if (!clean.length) return { refs: [], note: "no topic" };
  const search = await topicReferences(clean, { days: 120, count });
  const refs: ThumbReference[] = [];
  for (const c of search.references) {
    const v = c.reference;
    if (!v) continue;
    const thumb = await fetchThumb(v.videoId, v.thumbnail).catch(() => null);
    if (!thumb) continue;
    refs.push({ title: v.title, channel: c.channelTitle ?? c.name, views: v.views, vsNormal: v.vsNormal, isShort: v.isShort, url: v.url, thumb });
  }
  return { refs, note: search.note ?? null };
}

async function fetchThumb(videoId: string, fallback: string): Promise<string | null> {
  for (const url of [`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`, fallback]) {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!res?.ok) continue;
    const buf = Buffer.from(await res.arrayBuffer());
    // YouTube's "no thumbnail" placeholder is tiny.
    if (buf.length < 3_000) continue;
    const small = await sharp(buf).resize(640, 360, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    return `data:image/jpeg;base64,${small.toString("base64")}`;
  }
  return null;
}

/** A smaller copy of a picture for the planner to look at. */
export async function preview(dataUrl: string, size = 384): Promise<string> {
  const buf = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  const out = await sharp(buf).resize(size, size, { fit: "inside" }).flatten({ background: "#808080" }).jpeg({ quality: 80 }).toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

/** A plain bold gradient, the last-resort background. */
export async function gradientBackground(accent: string, kind: "thumbnail" | "cover"): Promise<string> {
  const [w, h] = kind === "thumbnail" ? [1280, 720] : [1080, 1920];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><radialGradient id="g" cx="0.7" cy="0.4" r="0.9"><stop offset="0" stop-color="${accent}" stop-opacity="0.85"/><stop offset="0.55" stop-color="#1a1033"/><stop offset="1" stop-color="#07060d"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  const out = await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

/** Kalyan's style board: screenshots of thumbnails he likes (src/lib/packages/style-board), sent with every plan. */
export async function styleBoard(): Promise<string[]> {
  for (const dir of [path.join(process.cwd(), "src/lib/packages/style-board"), path.join(process.cwd(), "apps/web/src/lib/packages/style-board")]) {
    const files = await readdir(dir).catch(() => null);
    if (!files) continue;
    const out: string[] = [];
    for (const f of files.filter((x) => /\.(jpe?g|png|webp)$/i.test(x)).sort().slice(0, 6)) {
      const buf = await readFile(path.join(dir, f));
      out.push(`data:image/jpeg;base64,${(await sharp(buf).resize({ width: 640, withoutEnlargement: true }).jpeg({ quality: 72 }).toBuffer()).toString("base64")}`);
    }
    return out;
  }
  return [];
}
