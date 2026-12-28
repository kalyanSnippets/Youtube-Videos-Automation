import { createReadStream } from "node:fs";
import { appendFile, mkdir, open, rename, rm, stat, truncate } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { mediaDir } from "@/lib/packages/media";
import { zipSizeText as sizeText } from "@/lib/zip-sizes";

/**
 * Full ZIP downloads (up to 100 MB) for a post (Channel → Videos) or a Drive reel (its folder's .zip).
 * The bytes live on the VPS disk, MEDIA_DIR/downloads/<videos|drive>/<id>.zip; the database only keeps
 * the name and size. Viewers get them from /v/<slug>/zip and /library/<slug>/zip.
 */

export const MAX_ZIP_BYTES = 100 * 1024 * 1024;
export const ZIP_CHUNK_BYTES = 8 * 1024 * 1024; // under Next's 10 MB request limit

type ZipKind = "videos" | "drive";

export function zipPath(kind: ZipKind, id: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("bad id");
  return path.join(mediaDir(), "downloads", kind, `${id}.zip`);
}

/** "My Files (v2).zip" -> "My_Files_v2.zip": safe in a download header and on every phone. */
export function cleanZipName(name: string): string {
  const base = (name || "files").replace(/\.zip$/i, "").replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 200) || "files";
  return `${base}.zip`;
}


/** A real ZIP starts with "PK" (local file header, or the empty-archive marker). */
async function looksLikeZip(file: string): Promise<boolean> {
  const fh = await open(file, "r");
  try {
    const buf = Buffer.alloc(4);
    await fh.read(buf, 0, 4, 0);
    return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 3 || buf[2] === 5) && (buf[3] === 4 || buf[3] === 6);
  } finally {
    await fh.close();
  }
}

/**
 * One piece of a post's ZIP from the admin page (sent in order, 8 MB at a time). offset 0 starts
 * over; a piece sent again after a dropped connection is taken again. The last piece checks it's a
 * real ZIP and puts it live.
 */
export async function receiveVideoZipChunk(
  videoId: string,
  p: { offset: number; total: number; name: string; bytes: Uint8Array },
): Promise<{ received: number; done: boolean; message?: string }> {
  await ensureSchemaPatches();
  if (!p.name.toLowerCase().endsWith(".zip")) throw new Error("Upload a .zip file.");
  if (!p.total || p.total > MAX_ZIP_BYTES) throw new Error("The ZIP must be under 100 MB. For bigger files, put a Google Drive link in the post instead.");
  const [video] = await db.select({ id: schema.videos.id }).from(schema.videos).where(eq(schema.videos.id, videoId));
  if (!video) throw new Error("No such video.");
  const final = zipPath("videos", videoId);
  const part = `${final}.part`;
  await mkdir(path.dirname(final), { recursive: true });
  if (p.offset === 0) await rm(part, { force: true });
  let have = await stat(part).then((s) => s.size).catch(() => 0);
  if (p.offset > have) throw new Error(`Missing data: the server has ${have} bytes, this piece starts at ${p.offset}.`);
  if (p.offset < have) {
    await truncate(part, p.offset);
    have = p.offset;
  }
  if (have + p.bytes.length > p.total) throw new Error("More data than the file size.");
  await appendFile(part, p.bytes);
  const received = have + p.bytes.length;
  if (received < p.total) return { received, done: false };
  if (!(await looksLikeZip(part))) {
    await rm(part, { force: true });
    throw new Error("That file isn't a real ZIP. Make it again with “Compress” (Mac) or “Send to → Compressed folder” (Windows).");
  }
  await rename(part, final);
  const name = cleanZipName(p.name);
  await db.update(schema.videos).set({ zipName: name, zipSize: received, updatedAt: new Date() }).where(eq(schema.videos.id, videoId));
  return { received, done: true, message: `${name} (${sizeText(received)}) is live. Viewers get a “Download ZIP” button on the post's page.` };
}

export async function removeVideoZip(videoId: string): Promise<void> {
  await ensureSchemaPatches();
  await rm(zipPath("videos", videoId), { force: true });
  await rm(`${zipPath("videos", videoId)}.part`, { force: true });
  await db.update(schema.videos).set({ zipName: null, zipSize: null, updatedAt: new Date() }).where(eq(schema.videos.id, videoId));
}

/**
 * Copy a Drive reel's ZIP to the server. Drive's usercontent link with confirm=t skips the
 * "can't scan this file for viruses" page that big files get. Streams to disk, stops at 100 MB.
 */
export async function copyDriveZip(driveVideoId: string, zip: { id: string; name: string }): Promise<{ name: string; size: number }> {
  const url = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(zip.id)}&export=download&confirm=t`;
  const res = await fetch(url, { redirect: "follow", cache: "no-store" });
  if (!res.ok || !res.body) throw new Error(`Drive download failed (${res.status})`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_ZIP_BYTES) throw new Error("The ZIP is over 100 MB. Make it smaller, or put a Google Drive link in the guide instead.");
  const final = zipPath("drive", driveVideoId);
  const part = `${final}.part`;
  await mkdir(path.dirname(final), { recursive: true });
  await rm(part, { force: true });
  let size = 0;
  try {
    for await (const chunk of Readable.fromWeb(res.body as import("node:stream/web").ReadableStream<Uint8Array>)) {
      size += (chunk as Buffer).length;
      if (size > MAX_ZIP_BYTES) throw new Error("The ZIP is over 100 MB. Make it smaller, or put a Google Drive link in the guide instead.");
      await appendFile(part, chunk as Buffer);
    }
    if (!(await looksLikeZip(part))) throw new Error("Drive sent a web page instead of the ZIP. Is the folder shared as “Anyone with the link”?");
  } catch (error) {
    await rm(part, { force: true });
    throw error;
  }
  await rename(part, final);
  const name = cleanZipName(zip.name);
  await db.update(schema.driveVideos).set({ zipFileId: zip.id, zipName: name, zipSize: size, updatedAt: new Date() }).where(eq(schema.driveVideos.id, driveVideoId));
  return { name, size };
}

/** The download response, streamed from disk. */
export async function zipResponse(kind: ZipKind, id: string, name: string): Promise<Response> {
  const file = zipPath(kind, id);
  const size = await stat(file).then((s) => s.size).catch(() => 0);
  if (!size) return new Response("This ZIP isn't on the server any more.", { status: 404 });
  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>;
  return new Response(stream, {
    headers: {
      "content-type": "application/zip",
      "content-length": String(size),
      "content-disposition": `attachment; filename="${cleanZipName(name)}"`,
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}

