import { eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import { bigFilePath, copyBigFile, fileResponse, removeFile } from "@/lib/big-files";

/**
 * A file viewers download. Small ones (5 MB and under) carry their bytes (base64, kept in the
 * database); big ones (up to 500 MB) point at a file on the server disk.
 */
export type StoredFile = { name: string; type: string; size: number } & ({ base64: string; path?: undefined } | { path: string; base64?: undefined });

/** Store (or with null, remove) the document a video sends as a download. */
export async function setAttachment(videoId: string, file: StoredFile | null): Promise<void> {
  const disk = bigFilePath("video", videoId);
  if (!file) {
    await db.delete(schema.videoAttachments).where(eq(schema.videoAttachments.videoId, videoId));
    await removeFile(disk);
    await db.update(schema.videos).set({ attachmentName: null, attachmentType: null, attachmentSize: null }).where(eq(schema.videos.id, videoId));
    return;
  }
  if (file.base64 === undefined) {
    // Big file: a copy of its own on disk (the source may be a planned post's file, used by several videos).
    if (file.path !== disk) await copyBigFile(file.path, disk);
    await db.delete(schema.videoAttachments).where(eq(schema.videoAttachments.videoId, videoId));
  } else {
    await db
      .insert(schema.videoAttachments)
      .values({ videoId, data: file.base64, html: null, updatedAt: new Date() })
      .onConflictDoUpdate({ target: schema.videoAttachments.videoId, set: { data: file.base64, html: null, updatedAt: new Date() } });
    await removeFile(disk);
  }
  await db.update(schema.videos).set({ attachmentName: file.name, attachmentType: file.type, attachmentSize: file.size }).where(eq(schema.videos.id, videoId));
}

/** The video's download from disk (big files), or null when it's in the database or missing. */
export function bigAttachmentResponse(videoId: string, name: string, type: string, inline = false): Promise<Response | null> {
  return fileResponse(bigFilePath("video", videoId), { name, type, inline });
}
