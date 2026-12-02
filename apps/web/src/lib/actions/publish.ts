"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { requireAdmin } from "@/lib/admin";
import { startAgentStep } from "@/lib/agent-jobs";

/** Ready to post: the last Start New Video step, and the small edits Kalyan makes before posting. */

export async function runPublishingAction(projectId: string): Promise<void> {
  await requireAdmin();
  await ensureSchemaPatches();
  await startAgentStep(projectId, "publish");
  revalidatePath(`/projects/${projectId}/publish`);
}

async function packageFor(projectId: string) {
  const [pkg] = await db.select().from(schema.publishPackages).where(eq(schema.publishPackages.projectId, projectId));
  if (!pkg) throw new Error("No package yet.");
  return pkg;
}

/** Choose the title. The comment bot matches the live video by this title, so it follows along. */
export async function selectTitleAction(form: FormData): Promise<void> {
  await requireAdmin();
  const projectId = String(form.get("projectId") ?? "");
  const title = String(form.get("title") ?? "").trim().slice(0, 300);
  const pkg = await packageFor(projectId);
  if (!title) return;
  await db.update(schema.publishPackages).set({ selectedTitle: title, updatedAt: new Date() }).where(eq(schema.publishPackages.id, pkg.id));
  if (pkg.plannedPostId) {
    await db.update(schema.plannedPosts).set({ youtubeTitle: title, updatedAt: new Date() }).where(eq(schema.plannedPosts.id, pkg.plannedPostId));
  }
  revalidatePath(`/projects/${projectId}/publish`);
}

export interface ResourceEditState {
  ok?: boolean;
  error?: string;
}

/** Edit the comment keyword and what viewers get, before the video goes live. */
export async function saveResourceAction(_prev: ResourceEditState, form: FormData): Promise<ResourceEditState> {
  try {
    await requireAdmin();
    const projectId = String(form.get("projectId") ?? "");
    const keyword = String(form.get("keyword") ?? "").trim().replace(/\s+/g, "").toUpperCase().slice(0, 30);
    const name = String(form.get("name") ?? "").trim().slice(0, 200);
    const kind = form.get("kind") === "prompt" ? "prompt" : "resource";
    const text = String(form.get("text") ?? "").trim();
    if (keyword.length < 2) return { error: "The keyword needs at least 2 letters." };
    if (text.length < 10) return { error: "Write what viewers get (at least a sentence)." };
    const pkg = await packageFor(projectId);
    await db
      .update(schema.publishPackages)
      .set({ commentKeyword: keyword, resourceName: name || pkg.resourceName, resourceKind: kind, resourceText: text, updatedAt: new Date() })
      .where(eq(schema.publishPackages.id, pkg.id));
    if (pkg.plannedPostId) {
      await db
        .update(schema.plannedPosts)
        .set({ keywords: keyword, promptName: name || pkg.resourceName, prompt: text, updatedAt: new Date() })
        .where(eq(schema.plannedPosts.id, pkg.plannedPostId));
    }
    revalidatePath(`/projects/${projectId}/publish`);
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save." };
  }
}
