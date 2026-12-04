"use server";

import { revalidatePath } from "next/cache";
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
  redoPart,
  retryPackage,
  type RedoPart,
} from "@/lib/packages/core";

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

/** Settings: the face photos the thumbnail maker works from (3-5, resized in the browser). */
export async function saveFacePhotosAction(photos: string[]): Promise<Result> {
  const r = await guard(async () => {
    await ensureSchemaPatches();
    const clean = photos.filter((p) => /^data:image\/(png|jpe?g|webp);base64,/.test(p)).slice(0, 5);
    if (clean.some((p) => p.length > 1_200_000)) throw new Error("A photo is too big; pick smaller ones.");
    await db.insert(schema.siteSettings).values({ id: 1, facePhotos: clean }).onConflictDoUpdate({ target: schema.siteSettings.id, set: { facePhotos: clean, updatedAt: new Date() } });
  });
  revalidatePath("/settings");
  revalidatePath("/packages/new");
  return r.ok ? { ok: true } : r;
}
