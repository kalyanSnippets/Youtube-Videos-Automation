"use server";

import { startAgentStep } from "@/lib/agent-jobs";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import { selectIdea } from "@yaos/agents";
import { afterGate } from "@/lib/autopilot";

export async function rerunIdeaResearch(projectId: string) {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
  if (!project) throw new Error("Project not found");
  await startAgentStep(projectId, "ideas");
}

export async function selectIdeaAction(projectId: string, ideaId: string) {
  await selectIdea(db, projectId, ideaId);
  await afterGate(projectId, "idea");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/ideas`);
  revalidatePath(`/projects/${projectId}/overview`);
  revalidatePath("/dashboard");
}
