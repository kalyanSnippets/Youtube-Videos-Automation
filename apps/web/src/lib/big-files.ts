import { createReadStream } from "node:fs";
import { appendFile, copyFile, mkdir, rename, rm, stat, truncate } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { mediaDir } from "@/lib/packages/media";

/**
 * Files viewers download that are too big for the database (up to 500 MB): sent from the admin page in
 * 8 MB pieces, or streamed from Drive, and kept on the VPS disk under MEDIA_DIR/downloads.
 * Small files (5 MB and under) still live in the database as before.
 */

export const MAX_BIG_BYTES = 500 * 1024 * 1024;
export const BIG_CHUNK_BYTES = 8 * 1024 * 1024; // under Next's 10 MB request limit
export const MAX_BIG_TEXT = "500 MB";

export type FileScope = "video" | "planned" | "drive-guide";

/** A post's guide file, a planned post's file or a Drive guide: MEDIA_DIR/downloads/files/<scope>/<id>. */
export function bigFilePath(scope: FileScope, id: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("bad id");
  return path.join(mediaDir(), "downloads", "files", scope, id);
}

export async function sizeOf(file: string): Promise<number> {
  return stat(file).then((s) => s.size).catch(() => 0);
}

/**
 * Add one piece to `<final>.part`. offset 0 starts over; a piece sent again after a dropped
 * connection is taken again. When the last piece is in, returns the part file to check and move.
 */
export async function receivePiece(final: string, p: { offset: number; total: number; bytes: Uint8Array }): Promise<{ received: number; done: boolean; part: string }> {
  if (!p.total || p.total > MAX_BIG_BYTES) throw new Error(`The file must be under ${MAX_BIG_TEXT}. For bigger files, put a Google Drive link in the post instead.`);
  const part = `${final}.part`;
  await mkdir(path.dirname(final), { recursive: true });
  if (p.offset === 0) await rm(part, { force: true });
  let have = await sizeOf(part);
  if (p.offset > have) throw new Error(`Missing data: the server has ${have} bytes, this piece starts at ${p.offset}.`);
  if (p.offset < have) {
    await truncate(part, p.offset);
    have = p.offset;
  }
  if (have + p.bytes.length > p.total) throw new Error("More data than the file size.");
  await appendFile(part, p.bytes);
  const received = have + p.bytes.length;
  return { received, done: received >= p.total, part };
}

/** Download a URL straight to disk (never all in memory), stopping at `max` bytes. */
export async function streamToFile(url: string, dest: string, max = MAX_BIG_BYTES, tooBig = `The file is over ${MAX_BIG_TEXT}.`): Promise<number> {
  const res = await fetch(url, { redirect: "follow", cache: "no-store" });
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`);
  if (Number(res.headers.get("content-length") ?? 0) > max) throw new Error(tooBig);
  const part = `${dest}.part`;
  await mkdir(path.dirname(dest), { recursive: true });
  await rm(part, { force: true });
  let size = 0;
  try {
    for await (const chunk of Readable.fromWeb(res.body as import("node:stream/web").ReadableStream<Uint8Array>)) {
      size += (chunk as Buffer).length;
      if (size > max) throw new Error(tooBig);
      await appendFile(part, chunk as Buffer);
    }
  } catch (error) {
    await rm(part, { force: true });
    throw error;
  }
  await rename(part, dest);
  return size;
}

export async function moveFile(from: string, to: string): Promise<void> {
  await mkdir(path.dirname(to), { recursive: true });
  await rename(from, to);
}

export async function copyBigFile(from: string, to: string): Promise<void> {
  await mkdir(path.dirname(to), { recursive: true });
  await copyFile(from, `${to}.part`);
  await rename(`${to}.part`, to);
}

export async function removeFile(file: string): Promise<void> {
  await rm(file, { force: true });
  await rm(`${file}.part`, { force: true });
}

/** Stream a file from disk as a download (or inline, for the PDF viewer). Null when it isn't there. */
export async function fileResponse(file: string, p: { name: string; type: string; inline?: boolean; cache?: string }): Promise<Response | null> {
  const size = await sizeOf(file);
  if (!size) return null;
  const ascii = p.name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>, {
    headers: {
      "content-type": p.type,
      "content-length": String(size),
      "content-disposition": `${p.inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(p.name)}`,
      "cache-control": p.cache ?? "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}
