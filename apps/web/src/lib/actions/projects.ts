"use server";

import { redirect } from "next/navigation";
import { createProjectRecord } from "@/lib/projects-core";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import type { ContentType, PresentationMode } from "@yaos/shared";
import { getCurrentUser } from "@/lib/auth";

export async function createProject(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in.");
  const project = await createProjectRecord({
    seedIdea: String(formData.get("seedIdea") ?? ""),
    contentType: String(formData.get("contentType") ?? "explainer") as ContentType,
    targetDurationMinutes: Number(formData.get("targetDurationMinutes") ?? 8),
    language: String(formData.get("language") ?? "en"),
    budgetTier: String(formData.get("budgetTier") ?? "low_free_first"),
    evergreenOrTrend: String(formData.get("evergreenOrTrend") ?? "evergreen"),
    researchDepth: String(formData.get("researchDepth") ?? "standard"),
    presentationMode: String(formData.get("presentationMode") ?? "") as PresentationMode | "",
  });
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  redirect(`/projects/${project.id}/ideas`);
}

export async function archiveProject(projectId: string) {
  await db.update(schema.projects).set({ archivedAt: new Date() }).where(eq(schema.projects.id, projectId));
  revalidatePath("/dashboard");
  revalidatePath("/projects");
}

export async function unarchiveProject(projectId: string) {
  await db.update(schema.projects).set({ archivedAt: null }).where(eq(schema.projects.id, projectId));
  revalidatePath("/dashboard");
  revalidatePath("/projects");
}

export async function deleteProject(projectId: string) {
  await db.delete(schema.projects).where(eq(schema.projects.id, projectId));
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  redirect("/projects");
}
