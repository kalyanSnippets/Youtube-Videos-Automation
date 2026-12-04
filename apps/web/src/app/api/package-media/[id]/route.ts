import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import { fileSize } from "@/lib/packages/media";
import { checkMediaSignature, loadPackage, videoPath } from "@/lib/packages/pipeline";
import { sessionEmailFromRequest } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * An Upload Package's video, or a picture (kind=cover|thumbnail|image&image=<id>).
 * Instagram fetches the video and cover from here with a signed link (it can't sign in);
 * the admin page uses it with the normal sign-in. Supports byte ranges so videos can be scrubbed.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") ?? "video";
  const signed = checkMediaSignature(id, kind, url.searchParams.get("exp") ?? "", url.searchParams.get("sig") ?? "");
  if (!signed && !(await sessionEmailFromRequest(request))) return new Response("Not allowed", { status: 403 });
  const row = await loadPackage(id).catch(() => null);
  if (!row) return new Response("Not found", { status: 404 });

  if (kind !== "video") {
    const imageId = url.searchParams.get("image");
    const where = imageId
      ? and(eq(schema.packageImages.packageId, id), eq(schema.packageImages.id, imageId))
      : and(eq(schema.packageImages.packageId, id), eq(schema.packageImages.kind, kind), eq(schema.packageImages.chosen, true));
    const [img] = await db.select({ data: schema.packageImages.data }).from(schema.packageImages).where(where).limit(1);
    const m = img?.data.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (!m) return new Response("Not found", { status: 404 });
    let body: Uint8Array = Buffer.from(m[2]!, "base64");
    let type = m[1]!;
    // Instagram only takes JPEG covers.
    if (signed && kind === "cover" && type !== "image/jpeg") {
      const { toJpeg } = await import("@/lib/packages/media");
      const { packageDir } = await import("@/lib/packages/media");
      body = new Uint8Array(await toJpeg(img!.data, 1080, 1920, packageDir(id)));
      type = "image/jpeg";
    }
    return new Response(body as BodyInit, { headers: { "content-type": type, "cache-control": "private, max-age=3600" } });
  }

  const file = row.filePath ?? videoPath(row);
  const size = await fileSize(file);
  if (!size) return new Response("The video file isn't on the server any more", { status: 404 });
  const type = /\.mov$/i.test(file) ? "video/quicktime" : /\.webm$/i.test(file) ? "video/webm" : "video/mp4";
  const range = request.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { "content-type": type, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes" },
    });
  }
  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(stream, { headers: { "content-type": type, "content-length": String(size), "accept-ranges": "bytes" } });
}
