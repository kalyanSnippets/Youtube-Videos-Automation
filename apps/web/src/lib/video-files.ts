import { eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";

export interface StoredFile {
  name: string;
  type: string;
  size: number;
  base64: string;
}

/** Store (or with null, remove) the document a video sends as a download. */
export async function setAttachment(videoId: string, file: StoredFile | null): Promise<void> {
  if (!file) {
    await db.delete(schema.videoAttachments).where(eq(schema.videoAttachments.videoId, videoId));
    await db.update(schema.videos).set({ attachmentName: null, attachmentType: null, attachmentSize: null }).where(eq(schema.videos.id, videoId));
    return;
  }
  await db
    .insert(schema.videoAttachments)
    .values({ videoId, data: file.base64, html: null, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.videoAttachments.videoId, set: { data: file.base64, html: null, updatedAt: new Date() } });
  await db.update(schema.videos).set({ attachmentName: file.name, attachmentType: file.type, attachmentSize: file.size }).where(eq(schema.videos.id, videoId));
}

