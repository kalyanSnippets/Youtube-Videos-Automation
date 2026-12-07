import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";

/** Short fingerprint of a face photo, so its cut-out stays matched to it when photos are added or removed. */
export function faceKey(photo: string): string {
  return createHash("sha1").update(photo).digest("hex").slice(0, 16);
}

export interface Face {
  index: number;
  photo: string;
  /** The photo with its background removed, or null if it wasn't made yet. */
  cutout: string | null;
}

/** Kalyan's face photos (Settings), each with its cut-out. */
export async function loadFaces(): Promise<Face[]> {
  const [s] = await db.select({ photos: schema.siteSettings.facePhotos, cut: schema.siteSettings.faceCutouts }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1));
  const cut = new Map((s?.cut ?? []).map((c) => [c.key, c.data]));
  return (s?.photos ?? []).slice(0, 5).map((photo, index) => ({ index, photo, cutout: cut.get(faceKey(photo)) ?? null }));
}
