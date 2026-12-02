"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@yaos/database";
import { hideComment } from "@yaos/comment-bot";
import { requireAdmin } from "@/lib/admin";
import { recordEvent } from "@/lib/events";

/**
 * Delete actions used by the Delete buttons across the admin (each button asks "Are you sure?"
 * first). Deleting a project removes everything inside it (ideas, research, scripts, plans, runs).
 */
const str = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function deleteProjectAction(form: FormData): Promise<void> {
  await requireAdmin();
  const id = str(form, "id");
  const [p] = await db.select({ title: schema.projects.title }).from(schema.projects).where(eq(schema.projects.id, id));
  if (p) {
    await db.delete(schema.projects).where(eq(schema.projects.id, id));
    await recordEvent("admin", `Deleted Studio project “${p.title.slice(0, 80)}”`);
  }
  revalidatePath("/projects");
  revalidatePath("/dashboard");
  revalidatePath("/mission");
  if (str(form, "redirect")) redirect("/projects");
}

export async function deleteIdeaAction(form: FormData): Promise<void> {
  await requireAdmin();
  const projectId = str(form, "projectId");
  await db.delete(schema.videoIdeas).where(and(eq(schema.videoIdeas.id, str(form, "id")), eq(schema.videoIdeas.projectId, projectId)));
  revalidatePath(`/projects/${projectId}/ideas`);
  revalidatePath("/mission");
}

export async function deleteScriptAction(form: FormData): Promise<void> {
  await requireAdmin();
  const projectId = str(form, "projectId");
  await db.delete(schema.scripts).where(and(eq(schema.scripts.id, str(form, "id")), eq(schema.scripts.projectId, projectId)));
  revalidatePath(`/projects/${projectId}/script`);
  revalidatePath("/mission");
}

export async function deleteAgentRunAction(form: FormData): Promise<void> {
  await requireAdmin();
  await db.delete(schema.agentRuns).where(eq(schema.agentRuns.id, str(form, "id")));
  revalidatePath("/agent-runs");
  revalidatePath("/mission");
}

/** Clears finished (completed / failed / cancelled) runs from the Agent Runs list. */
export async function clearFinishedRunsAction(): Promise<void> {
  await requireAdmin();
  await db.delete(schema.agentRuns).where(inArray(schema.agentRuns.status, ["COMPLETED", "FAILED", "CANCELLED"]));
  revalidatePath("/agent-runs");
  revalidatePath("/mission");
}

/** Removes a comment from the Comment Bot list. It stays stored so the bot never answers it twice. */
export async function hideCommentAction(form: FormData): Promise<void> {
  await requireAdmin();
  await hideComment(str(form, "id"));
  revalidatePath("/comment-bot");
  revalidatePath("/mission");
}

export async function deleteSubscriberAction(form: FormData): Promise<void> {
  await requireAdmin();
  await db.delete(schema.newsletterSubscribers).where(eq(schema.newsletterSubscribers.id, str(form, "id")));
  revalidatePath("/subscribers");
}

/**
 * Videos can't be deleted (YouTube/Instagram would bring them back on the next check), so "Delete"
 * hides them from the website and the bot. They stay under the Hidden filter, where they can be shown again.
 */
export async function hideVideoAction(form: FormData): Promise<void> {
  await requireAdmin();
  const hidden = str(form, "show") !== "1";
  await db.update(schema.videos).set({ hidden, botEnabled: hidden ? false : undefined, updatedAt: new Date() }).where(eq(schema.videos.id, str(form, "id")));
  const { clearPromptLibraryCache } = await import("@yaos/comment-bot");
  clearPromptLibraryCache();
  const { refreshPublicSite } = await import("@/lib/public-data");
  refreshPublicSite();
  revalidatePath("/videos");
  revalidatePath("/mission");
}
