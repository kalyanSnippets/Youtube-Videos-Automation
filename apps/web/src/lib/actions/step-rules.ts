"use server";

import { revalidatePath } from "next/cache";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { loadStepRules, normaliseStepRules, RULE_KEYS, SUGGESTED_RULES, type Competitor, type RuleKey } from "@yaos/agents";
import { requireAdmin } from "@/lib/admin";
import { recordEvent } from "@/lib/events";

export interface StepRulesState {
  error?: string;
  saved?: string;
}

/** "Nate Herk | UC2ojq..." per line, or a bare channel id, or a youtube.com/channel/UC... link. */
function parseCompetitors(text: string): Competitor[] {
  const out: Competitor[] = [];
  for (const line of text.split("\n")) {
    const id = line.match(/UC[\w-]{22}/)?.[0];
    if (!id) continue;
    const name = line.split("|")[0]!.replace(/https?:\/\/\S+/, "").replace(id, "").trim() || id;
    out.push({ name: name.slice(0, 80), channelId: id });
  }
  return out;
}

/** Settings → Step rules: save all rules, or reset one box to the suggestion. */
export async function saveStepRules(_prev: StepRulesState, form: FormData): Promise<StepRulesState> {
  try {
    await requireAdmin();
    await ensureSchemaPatches();
    const current = await loadStepRules(db);
    const reset = String(form.get("reset") ?? "") as RuleKey | "";
    const rules = { ...current.rules };
    for (const k of RULE_KEYS) {
      const v = form.get(`rule.${k}`);
      if (typeof v === "string") rules[k] = v.slice(0, 8000);
    }
    if (reset && (RULE_KEYS as readonly string[]).includes(reset)) rules[reset] = SUGGESTED_RULES[reset];
    const competitorsText = form.get("competitors");
    const competitors = typeof competitorsText === "string" ? parseCompetitors(competitorsText) : current.competitors;
    const stepRules = normaliseStepRules({ rules, autopilot: form.get("autopilot") === "on", competitors });
    await db
      .insert(schema.siteSettings)
      .values({ id: 1, stepRules })
      .onConflictDoUpdate({ target: schema.siteSettings.id, set: { stepRules, updatedAt: new Date() } });
    await recordEvent("admin", reset ? `Reset the ${reset} step rules to the suggestion` : "Changed the Studio step rules");
    revalidatePath("/settings/rules");
    return { saved: reset ? "Reset to the suggestion and saved." : "Saved. The next AI steps follow these rules." };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
