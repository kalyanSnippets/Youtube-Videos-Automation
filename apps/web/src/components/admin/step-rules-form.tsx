"use client";

import { useActionState } from "react";
import { saveStepRules, type StepRulesState } from "@/lib/actions/step-rules";
import { inputClass } from "@/components/form-fields";

interface Props {
  keys: { key: string; label: string; description: string; suggested: string }[];
  rules: Record<string, string>;
  autopilot: boolean;
  competitors: { name: string; channelId?: string; handle?: string }[];
  discoverExtra: number;
  focus?: string;
}

const BUTTON = "rounded-lg bg-accent-cyan text-bg font-medium text-sm px-4 py-2 disabled:opacity-50";

export function StepRulesForm({ keys, rules, autopilot, competitors, discoverExtra, focus }: Props) {
  const [state, action, pending] = useActionState<StepRulesState, FormData>(saveStepRules, {});
  const status = (
    <>
      {state.saved && <span className="text-xs text-status-success">{state.saved}</span>}
      {state.error && <span className="text-xs text-status-danger">{state.error}</span>}
    </>
  );
  return (
    <form action={action} className="space-y-4">
      <section className="panel p-5 space-y-4">
        {/* Step by step for now: Autopilot isn't shown; its setting is kept as it is. */}
        {autopilot && <input type="hidden" name="autopilot" value="on" />}
        <label className="block text-sm space-y-1.5">
          <span className="font-medium">Creators you follow</span>
          <span className="block text-xs text-text-dim">
            One per line: name | @handle | channel ID. The handle or the ID is enough (e.g. “Nate Herk | @nateherk”). References come from all of YouTube; this
            list adds a small “what your creators did on it” section.
          </span>
          <textarea
            name="competitors"
            rows={Math.max(5, competitors.length + 1)}
            defaultValue={competitors.map((c) => [c.name, c.handle ? c.handle.replace(/^@?/, "@") : "", c.channelId ?? ""].filter(Boolean).join(" | ")).join("\n")}
            className={`${inputClass} font-mono text-xs`}
          />
        </label>
        <input type="hidden" name="discoverExtra" value={discoverExtra} />
        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending} className={BUTTON}>
            {pending ? "Saving…" : "Save"}
          </button>
          {status}
        </div>
      </section>

      {keys.map((k) => {
        const changed = (rules[k.key] ?? "").trim() !== k.suggested.trim();
        return (
          <section key={k.key} id={k.key} className={`panel p-5 space-y-2 scroll-mt-20 ${focus === k.key ? "border-accent-cyan/60" : ""}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-medium">
                {k.label} {changed && <span className="ml-1 text-xs font-normal text-accent-cyan">· edited</span>}
              </h2>
              <p className="text-xs text-text-dim">{k.description}</p>
            </div>
            <textarea key={rules[k.key]} name={`rule.${k.key}`} rows={Math.min(18, Math.max(6, (rules[k.key] ?? "").split("\n").length + 2))} defaultValue={rules[k.key]} className={`${inputClass} text-[13px] leading-relaxed`} />
            <div className="flex items-center gap-3">
              <button type="submit" disabled={pending} className={BUTTON}>
                {pending ? "Saving…" : "Save"}
              </button>
              {changed && (
                <button
                  type="submit"
                  name="reset"
                  value={k.key}
                  disabled={pending}
                  onClick={(e) => {
                    if (!window.confirm("Replace this box with the suggested rules?")) e.preventDefault();
                  }}
                  className="rounded-lg border border-border px-3 py-2 text-sm text-text-dim hover:text-text"
                >
                  Reset to suggested
                </button>
              )}
              {status}
            </div>
          </section>
        );
      })}
    </form>
  );
}
