"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { startAgentStep } from "@/lib/agent-jobs";
import { approvePackageCore, approveValueGateCore } from "@/lib/gates";

export async function approveValueGateAction(form: FormData): Promise<void> {
  await requireAdmin();
  const projectId = String(form.get("projectId") ?? "");
  await approveValueGateCore(projectId);
  revalidatePath(`/projects/${projectId}/value`);
  revalidatePath("/mission");
}

export async function runValueGateAction(form: FormData): Promise<void> {
  await requireAdmin();
  const projectId = String(form.get("projectId") ?? "");
  await startAgentStep(projectId, "value");
  revalidatePath(`/projects/${projectId}/value`);
}

export async function approvePackageAction(form: FormData): Promise<void> {
  await requireAdmin();
  const projectId = String(form.get("projectId") ?? "");
  await approvePackageCore(projectId);
  revalidatePath(`/projects/${projectId}/publish`);
  revalidatePath("/mission");
}
