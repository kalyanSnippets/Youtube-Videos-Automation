"use server";

import { revalidatePath } from "next/cache";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { checkHermes, normaliseImageRoutes } from "@yaos/ai-providers";
import { normaliseRoutes, TASK_KINDS } from "@yaos/agents";
import { requireAdmin } from "@/lib/admin";
import { recordEvent } from "@/lib/events";

export interface AiRoutesState {
  error?: string;
  saved?: string;
}

/** Settings → AI models: save which provider/model each task kind uses. */
export async function saveAiRoutes(_prev: AiRoutesState, form: FormData): Promise<AiRoutesState> {
  try {
    await requireAdmin();
    await ensureSchemaPatches();
    const raw: Record<string, unknown> = {};
    for (const t of TASK_KINDS) {
      raw[t.id] = {
        provider: String(form.get(`${t.id}.provider`) ?? ""),
        model: String(form.get(`${t.id}.model`) ?? ""),
        webSearch: form.get(`${t.id}.webSearch`) === "on",
        backups: [0, 1].map((i) => ({ provider: String(form.get(`${t.id}.backup${i}.provider`) ?? ""), model: String(form.get(`${t.id}.backup${i}.model`) ?? "") })),
      };
    }
    const images = normaliseImageRoutes(
      [0, 1, 2]
        .map((i) => ({ via: String(form.get(`images${i}.via`) ?? ""), model: String(form.get(`images${i}.model`) ?? "") }))
        .filter((r) => r.via && r.via !== "none"),
    );
    const aiRoutes = { ...normaliseRoutes(raw), images };
    await db
      .insert(schema.siteSettings)
      .values({ id: 1, aiRoutes })
      .onConflictDoUpdate({ target: schema.siteSettings.id, set: { aiRoutes, updatedAt: new Date() } });
    await recordEvent("admin", "Changed the AI model routing table");
    revalidatePath("/settings");
    return { saved: "Saved. New Studio steps use these models." };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

export async function testHermesConnection(): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  return checkHermes();
}
