"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import type { PackageContent } from "@yaos/database";
import { requireAdmin } from "@/lib/admin";
import {
  addOwnImage,
  approvePackage,
  chooseImage,
  createDrivePackage,
  createUploadPackage,
  deletePackage,
  editContent,
  postToInstagram,
  redoPart,
  retryPackage,
  type RedoPart,
} from "@/lib/packages/core";
import { faceKey } from "@/lib/packages/faces";

type Result = { ok: true; id?: string } | { ok: false; error: string };

async function guard<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    await requireAdmin();
    return { ok: true, value: await fn() };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

function refresh(id?: string) {
  revalidatePath("/packages");
  if (id) revalidatePath(`/packages/${id}`);
}

export async function startUploadAction(p: { fileName: string; size: number; notes: string; platforms: string[] }): Promise<Result> {
  const r = await guard(() => createUploadPackage(p));
  if (!r.ok) return r;
  refresh();
  return { ok: true, id: r.value.id };
}

export async function startDriveAction(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const r = await guard(() =>
    createDrivePackage({
      url: String(form.get("url") ?? "").trim(),
      notes: String(form.get("notes") ?? ""),
      platforms: form.getAll("platforms").map(String),
    }),
  );
  if (!r.ok) return { error: r.error };
  refresh();
  redirect(`/packages/${r.value.id}`);
}

export async function approveAction(id: string, publishAt: string | null): Promise<Result> {
  const r = await guard(() => approvePackage(id, publishAt ? new Date(publishAt) : null));
  refresh(id);
  return r.ok ? { ok: true } : r;
}

export async function postInstagramAction(id: string): Promise<Result> {
  const r = await guard(() => postToInstagram(id));
  refresh(id);
  return r.ok ? { ok: true } : r;
}

export async function retryAction(id: string): Promise<Result> {
  const r = await guard(() => retryPackage(id));
  refresh(id);
  return r.ok ? { ok: true } : r;
}

export async function deleteAction(form: FormData): Promise<void> {
  const id = String(form.get("id"));
  await requireAdmin();
  await deletePackage(id);
  refresh();
  redirect("/packages");
}

export async function editAction(
  id: string,
  patch: { youtube?: Partial<PackageContent["youtube"]>; instagram?: Partial<PackageContent["instagram"]>; resources?: PackageContent["resources"]; platforms?: string[] },
): Promise<Result> {
  const r = await guard(() => editContent(id, patch));
  refresh(id);
  return r.ok ? { ok: true } : r;
}

export async function redoAction(id: string, part: RedoPart, feedback: string): Promise<Result> {
  const r = await guard(() => redoPart(id, part, feedback.slice(0, 2000)));
  refresh(id);
  return r.ok ? { ok: true } : r;
}

export async function chooseImageAction(id: string, imageId: string): Promise<Result> {
  const r = await guard(() => chooseImage(id, imageId));
  refresh(id);
  return r.ok ? { ok: true } : r;
}

export async function addImageAction(id: string, kind: "thumbnail" | "cover", dataUrl: string): Promise<Result> {
  const r = await guard(() => addOwnImage(id, kind, dataUrl));
  refresh(id);
  return r.ok ? { ok: true } : r;
}

/** Settings: one face photo with its background removed (made in the browser), saved next to the photo. */
export async function saveFaceCutoutAction(photoIndex: number, dataUrl: string): Promise<Result> {
  const r = await guard(async () => {
    if (!/^data:image\/(png|webp);base64,/.test(dataUrl)) throw new Error("The cut-out must be a PNG or WEBP.");
    if (dataUrl.length > 3_000_000) throw new Error("The cut-out is too big.");
    const [row] = await db.select({ photos: schema.siteSettings.facePhotos, cut: schema.siteSettings.faceCutouts }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1));
    const photo = row?.photos?.[photoIndex];
    if (!photo) throw new Error("That photo isn't saved any more.");
    const key = faceKey(photo);
    const faceCutouts = [...(row?.cut ?? []).filter((c) => c.key !== key), { key, data: dataUrl }];
    await db.update(schema.siteSettings).set({ faceCutouts, updatedAt: new Date() }).where(eq(schema.siteSettings.id, 1));
  });
  revalidatePath("/settings");
  revalidatePath("/packages/new");
  return r.ok ? { ok: true } : r;
}

/** Settings: the face photos the thumbnail maker works from (3-5, resized in the browser). */
export async function saveFacePhotosAction(photos: string[]): Promise<Result> {
  const r = await guard(async () => {
    await ensureSchemaPatches();
    const clean = photos.filter((p) => /^data:image\/(png|jpe?g|webp);base64,/.test(p)).slice(0, 5);
    if (clean.some((p) => p.length > 1_200_000)) throw new Error("A photo is too big; pick smaller ones.");
    // Keep only the cut-outs of photos that are still here.
    const [row] = await db.select({ cut: schema.siteSettings.faceCutouts }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1));
    const keys = new Set(clean.map(faceKey));
    const faceCutouts = (row?.cut ?? []).filter((c) => keys.has(c.key));
    await db
      .insert(schema.siteSettings)
      .values({ id: 1, facePhotos: clean, faceCutouts })
      .onConflictDoUpdate({ target: schema.siteSettings.id, set: { facePhotos: clean, faceCutouts, updatedAt: new Date() } });
  });
  revalidatePath("/settings");
  revalidatePath("/packages/new");
  return r.ok ? { ok: true } : r;
}
