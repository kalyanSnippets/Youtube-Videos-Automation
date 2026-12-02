"use server";

import { afterGate } from "@/lib/autopilot";
import { startAgentStep } from "@/lib/agent-jobs";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import { approveScript } from "@yaos/agents";

export async function runStoryWriterAction(projectId: string) {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
  if (!project) throw new Error("Project not found");
  await startAgentStep(projectId, "script");
}

export async function approveScriptAction(formData: FormData) {
  const projectId = String(formData.get("projectId"));
  const scriptId = String(formData.get("scriptId"));
  const override = formData.get("override") === "on";
  const overrideReason = String(formData.get("overrideReason") ?? "");

  await approveScript(db, projectId, scriptId, "User", override, override ? overrideReason : undefined);
  await afterGate(projectId, "script");

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/script`);
  revalidatePath("/dashboard");
}
