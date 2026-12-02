import Link from "next/link";
import { db, ensureSchemaPatches } from "@yaos/database";
import { loadStepRules, RULE_KEYS, RULE_LABELS, SUGGESTED_RULES } from "@yaos/agents";
import { StepRulesForm } from "@/components/admin/step-rules-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Step rules" };

export default async function StepRulesPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { step } = await searchParams;
  await ensureSchemaPatches();
  const { rules, autopilot, competitors } = await loadStepRules(db);
  const keys = RULE_KEYS.map((k) => ({ key: k, ...RULE_LABELS[k], suggested: SUGGESTED_RULES[k] }));
  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-4xl">
      <div>
        <p className="text-xs text-text-faint">
          <Link href="/settings" className="hover:text-text">
            Settings
          </Link>{" "}
          / Step rules
        </p>
        <h1 className="text-xl font-semibold">Step rules</h1>
        <p className="text-sm text-text-dim">
          Your rules for each Start New Video step. They are added to the AI&apos;s instructions every time that step runs, and they win if anything
          conflicts. The suggestions come from your AI with Kalyan skills; edit them freely, or reset a box to the suggestion.
        </p>
      </div>
      <StepRulesForm keys={keys} rules={rules} autopilot={autopilot} competitors={competitors} focus={step} />
    </div>
  );
}
