"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import { requireAdmin } from "@/lib/admin";
import { folderIdFrom, scanDriveFolder, setDriveFolder } from "@/lib/drive-videos";

export interface DriveActionState {
  error?: string;
  message?: string;
}

function refresh() {
  revalidatePath("/videos/drive");
  revalidatePath("/library", "layout");
}

/** "Check Drive now": read the folder straight away instead of waiting for the 12-hour check. */
export async function checkDriveNowAction(_prev: DriveActionState, _form: FormData): Promise<DriveActionState> {
  try {
    await requireAdmin();
    const r = await scanDriveFolder();
    refresh();
    const parts = [
      r.added.length ? `Found ${r.added.length} new video${r.added.length === 1 ? "" : "s"}: ${r.added.join(", ")}.` : "No new videos.",
      r.guidesAdded.length ? `New guide for ${r.guidesAdded.join(", ")}.` : "",
      r.problems.length ? `Problem: ${r.problems.join("; ")}` : "",
    ];
    return { message: parts.filter(Boolean).join(" ") };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

export async function saveDriveFolderAction(_prev: DriveActionState, form: FormData): Promise<DriveActionState> {
  try {
    await requireAdmin();
    const id = folderIdFrom(String(form.get("folder") ?? ""));
    if (!id) return { error: "Paste the folder's link from Google Drive (https://drive.google.com/drive/folders/…)." };
    await setDriveFolder(id);
    refresh();
    return { message: "Saved. Press “Check Drive now” to read it." };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

/** Save the title and summary, and approve / hide / move back to waiting. */
export async function saveDriveVideoAction(_prev: DriveActionState, form: FormData): Promise<DriveActionState> {
  try {
    await requireAdmin();
    const id = String(form.get("id") ?? "");
    const [row] = await db.select({ id: schema.driveVideos.id, status: schema.driveVideos.status }).from(schema.driveVideos).where(eq(schema.driveVideos.id, id));
    if (!row) return { error: "That video no longer exists. Refresh the page." };
    const title = String(form.get("title") ?? "").trim().slice(0, 300);
    if (!title) return { error: "Give the video a title." };
    const summary = String(form.get("summary") ?? "").trim().slice(0, 1000) || null;
    const intent = String(form.get("intent") ?? "save");
    const status = intent === "approve" ? "approved" : intent === "hide" ? "hidden" : intent === "unapprove" ? "new" : row.status;
    await db
      .update(schema.driveVideos)
      .set({ title, summary, status, ...(intent === "approve" ? { approvedAt: new Date() } : {}), updatedAt: new Date() })
      .where(eq(schema.driveVideos.id, id));
    refresh();
    const message =
      intent === "approve" ? "Approved. It's now in your Video library on the website." : intent === "hide" ? "Hidden. It won't show on the website." : intent === "unapprove" ? "Taken off the website. It's waiting for your OK again." : "Saved.";
    return { message };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
