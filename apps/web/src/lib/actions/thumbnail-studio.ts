"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { applyToYouTube, createJob, deleteJob, redoJob } from "@/lib/thumbnail-studio";

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function guard<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    await requireAdmin();
    return { ok: true, value: await fn() };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

function refresh(id?: string) {
  revalidatePath("/thumbnails");
  if (id) revalidatePath(`/thumbnails/${id}`);
}

export async function startThumbnailJobAction(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const r = await guard(() => createJob({ url: String(form.get("url") ?? ""), notes: String(form.get("notes") ?? "") }));
  if (!r.ok) return { error: r.error };
  refresh();
  redirect(`/thumbnails/${r.value.id}`);
}

export async function redoThumbnailsAction(id: string, feedback: string): Promise<Result> {
  const r = await guard(() => redoJob(id, feedback));
  refresh(id);
  return r.ok ? { ok: true } : r;
}

export async function applyThumbnailAction(id: string, imageId: string): Promise<Result> {
  const r = await guard(() => applyToYouTube(id, { imageId }));
  refresh(id);
  return r.ok ? { ok: true, message: `Thumbnail ${r.value.number} is now on ${r.value.url}` } : r;
}

export async function deleteThumbnailJobAction(id: string): Promise<void> {
  const r = await guard(() => deleteJob(id));
  if (!r.ok) throw new Error(r.error);
  refresh();
  redirect("/thumbnails");
}
