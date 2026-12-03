"use server";

import { revalidatePath } from "next/cache";
import { db } from "@yaos/database";
import { approveScriptVersion, isScriptFormat, isScriptLanguage, isVideoType, requestScript } from "@yaos/agents";
import { startAgentStep } from "@/lib/agent-jobs";

/** Step 2 · Script: the page's buttons. Each returns an error message instead of throwing, so the page can show it. */

type Result = { ok: true } | { ok: false; error: string };

function refresh(projectId: string) {
  revalidatePath(`/projects/${projectId}/script`);
  revalidatePath(`/projects/${projectId}`);
}

export async function writeScriptAction(projectId: string, input: { format: string; language: string; videoType?: string; notes?: string }): Promise<Result> {
  try {
    if (!isScriptFormat(input.format) || !isScriptLanguage(input.language)) return { ok: false, error: "Pick a format and a language." };
    const videoType = isVideoType(input.videoType) ? input.videoType : "AUTO";
    await requestScript(db, projectId, { kind: "full", format: input.format, language: input.language, videoType, feedback: input.notes?.trim().slice(0, 2000) || undefined });
    await startAgentStep(projectId, "script");
    refresh(projectId);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function rewritePartAction(projectId: string, input: { fromScriptId: string; partId: string; format: string; language: string; feedback: string }): Promise<Result> {
  try {
    if (!input.feedback.trim()) return { ok: false, error: "Say what you'd like changed in this part." };
    if (!isScriptFormat(input.format) || !isScriptLanguage(input.language)) return { ok: false, error: "Unknown format or language." };
    await requestScript(db, projectId, {
      kind: "part",
      format: input.format,
      language: input.language,
      fromScriptId: input.fromScriptId,
      partId: input.partId,
      feedback: input.feedback.trim().slice(0, 2000),
    });
    await startAgentStep(projectId, "script");
    refresh(projectId);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function approveScriptVersionAction(projectId: string, scriptId: string): Promise<Result> {
  try {
    await approveScriptVersion(db, projectId, scriptId, "Kalyan");
    refresh(projectId);
    revalidatePath("/mission");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
