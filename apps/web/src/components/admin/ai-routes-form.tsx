"use client";

import { useActionState, useState, useTransition } from "react";
import { IMAGE_VIAS, type AIRoute, type ImageRoute } from "@yaos/ai-providers";
import { saveAiRoutes, testHermesConnection, type AiRoutesState } from "@/lib/actions/ai-routes";
import { inputClass } from "@/components/form-fields";

type Kind = { id: string; label: string; description: string };

const PROVIDERS = [
  { id: "nous", label: "Nous Portal" },
  { id: "openai-codex", label: "ChatGPT subscription" },
];

/** The routing table: one row per task kind, each picking a Hermes provider + model. */
export function AiRoutesForm({
  kinds,
  routes,
  hermesReady,
  imageRoutes,
  keys,
}: {
  kinds: Kind[];
  routes: Record<string, AIRoute>;
  hermesReady: boolean;
  imageRoutes: ImageRoute[];
  /** Which direct API keys are set on the server (names only). */
  keys: Record<string, boolean>;
}) {
  const [state, action, pending] = useActionState<AiRoutesState, FormData>(saveAiRoutes, {});
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, startTest] = useTransition();

  return (
    <form action={action} className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className={hermesReady ? "text-status-success" : "text-status-warning"}>
          {hermesReady ? "✓ Hermes API key is set on the server." : "Hermes API isn't set up yet: Studio uses your direct API keys until it is."}
        </span>
        <button
          type="button"
          disabled={testing}
          onClick={() => startTest(async () => setTest(await testHermesConnection()))}
          className="rounded-lg border border-border px-3 py-1.5 text-xs text-text-dim hover:text-text disabled:opacity-50"
        >
          {testing ? "Testing…" : "Test connection"}
        </button>
        {test && <span className={`text-xs ${test.ok ? "text-status-success" : "text-status-danger"}`}>{test.message}</span>}
      </div>

      <div className="space-y-3">
        {kinds.map((k) => {
          const r = routes[k.id]!;
          return (
            <div key={k.id} className="rounded-lg border border-border-subtle p-3 sm:p-4 space-y-2">
              <div>
                <p className="text-sm font-medium">{k.label}</p>
                <p className="text-xs text-text-dim">{k.description}</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-[200px_1fr_auto] sm:items-center">
                <select name={`${k.id}.provider`} defaultValue={r.provider} className={inputClass} aria-label={`${k.label} provider`}>
                  {PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  {!PROVIDERS.some((p) => p.id === r.provider) && <option value={r.provider}>{r.provider}</option>}
                </select>
                <input name={`${k.id}.model`} defaultValue={r.model} className={`${inputClass} font-mono text-[13px]`} aria-label={`${k.label} model`} />
                <label className="flex items-center gap-2 text-xs text-text-dim whitespace-nowrap">
                  <input type="checkbox" name={`${k.id}.webSearch`} defaultChecked={Boolean(r.webSearch)} />
                  Research mode (web search)
                </label>
              </div>
              {[0, 1].map((i) => {
                const b = r.backups?.[i];
                return (
                  <div key={i} className="grid gap-2 sm:grid-cols-[200px_1fr] sm:items-center">
                    <select name={`${k.id}.backup${i}.provider`} defaultValue={b?.provider ?? "nous"} className={`${inputClass} text-xs`} aria-label={`${k.label} backup ${i + 1} provider`}>
                      {PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          Backup {i + 1}: {p.label}
                        </option>
                      ))}
                      {b && !PROVIDERS.some((p) => p.id === b.provider) && <option value={b.provider}>{b.provider}</option>}
                    </select>
                    <input
                      name={`${k.id}.backup${i}.model`}
                      defaultValue={b?.model ?? ""}
                      placeholder="Backup model (empty = none)"
                      className={`${inputClass} font-mono text-xs`}
                      aria-label={`${k.label} backup ${i + 1} model`}
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border border-border-subtle p-3 sm:p-4 space-y-2">
        <div>
          <p className="text-sm font-medium">Pictures</p>
          <p className="text-xs text-text-dim">
            Thumbnail and cover backgrounds. Tried in order: if one fails (no credit, limit), the next one makes the picture. Your face is never drawn by AI: your real photo is
            placed on top.
          </p>
        </div>
        {[0, 1, 2].map((i) => {
          const r = imageRoutes[i];
          return (
            <div key={i} className="grid gap-2 sm:grid-cols-[260px_1fr] sm:items-center">
              <select name={`images${i}.via`} defaultValue={r?.via ?? "none"} className={`${inputClass} text-xs`} aria-label={`Picture model ${i + 1}`}>
                <option value="none">{i === 0 ? "Main" : `Backup ${i}`}: none</option>
                {IMAGE_VIAS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {i === 0 ? "Main" : `Backup ${i}`}: {v.label}
                    {v.key && !keys[v.key] ? " (no key yet)" : ""}
                  </option>
                ))}
              </select>
              <input name={`images${i}.model`} defaultValue={r?.model ?? ""} placeholder="Model (empty = default)" className={`${inputClass} font-mono text-xs`} aria-label={`Picture model ${i + 1} name`} />
            </div>
          );
        })}
        <p className="text-xs text-text-faint">
          OpenAI needs OPENAI_API_KEY {keys.OPENAI_API_KEY ? <span className="text-status-success">(set ✓)</span> : <span className="text-status-warning">(not set)</span>}, Gemini needs
          GEMINI_API_KEY {keys.GEMINI_API_KEY ? <span className="text-status-success">(set ✓)</span> : <span className="text-status-warning">(not set)</span>} in the server&apos;s env file.
        </p>
      </div>

      <p className="text-xs text-text-faint">
        Model names as Hermes shows them, e.g. <code>anthropic/claude-opus-5.5</code>, <code>anthropic/claude-fable-5.2</code> (Nous Portal) or{" "}
        <code>gpt-6-astra</code> (ChatGPT). Backups are tried in order when a model fails or hits its usage limit. Comment-bot replies always use Gemini Flash directly, so they stay instant.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-accent-cyan text-bg font-medium text-sm px-5 py-2 disabled:opacity-50">
          {pending ? "Saving…" : "Save models"}
        </button>
        {state.error && <span className="text-sm text-status-danger">{state.error}</span>}
        {state.saved && <span className="text-sm text-status-success">{state.saved}</span>}
      </div>
    </form>
  );
}
