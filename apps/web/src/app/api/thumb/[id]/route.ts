import { eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { readThumb, saveThumbFromUrl } from "@/lib/thumb-cache";

export const dynamic = "force-dynamic";

/**
 * Serves a video's thumbnail from our own domain, from our saved copy on the server (lib/thumb-cache.ts).
 * No copy yet: the stored link is tried (a picture server, not an API) and saved. This route NEVER calls
 * Instagram's API: visitors must not use up the allowance the comment bot needs. An Instagram post
 * whose link has expired gets a fresh link and copy at the next video sync. YouTube falls back to its
 * standard thumbnail address. If nothing works we return a neutral placeholder.
 */

const PLACEHOLDER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#12151d"/><stop offset="1" stop-color="#1d2230"/></linearGradient></defs><rect width="16" height="9" fill="url(#g)"/><path d="M7 3.2v2.6L9.3 4.5z" fill="#3fe6cf" opacity=".55"/></svg>`;

function imageResponse(img: { bytes: Buffer; type: string }): Response {
  return new Response(new Uint8Array(img.bytes), {
    headers: {
      "content-type": img.type,
      // Browsers keep it a day; Netlify's CDN keeps it a day and serves stale copies for a week while refreshing.
      "cache-control": "public, max-age=86400",
      "netlify-cdn-cache-control": "public, durable, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const placeholder = () =>
    new Response(PLACEHOLDER, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=600" } });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return placeholder();
  await ensureSchemaPatches();

  const [video] = await db.select().from(schema.videos).where(eq(schema.videos.id, id)).catch(() => []);
  if (!video || video.hidden) return placeholder();

  const copy = (await readThumb(video.id)) ?? (await saveThumbFromUrl(video.id, video.thumbnailUrl));
  if (copy) return imageResponse(copy);
  if (video.platform !== "INSTAGRAM") {
    const fallback = await saveThumbFromUrl(video.id, `https://i.ytimg.com/vi/${video.externalId}/hqdefault.jpg`);
    if (fallback) return imageResponse(fallback);
  }
  return placeholder();
}
