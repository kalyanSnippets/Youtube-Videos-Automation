"use client";

import { useActionState, useEffect, useState } from "react";
import { saveResourceAction, type ResourceEditState } from "@/lib/actions/publish";
import { inputClass } from "@/components/form-fields";

/** The keyword and what viewers get. Editable until the video goes live. */
export function ResourceEditor({
  projectId,
  keyword,
  name,
  kind,
  text,
}: {
  projectId: string;
  keyword: string;
  name: string;
  kind: string;
  text: string;
}) {
  const [state, action, pending] = useActionState<ResourceEditState, FormData>(saveResourceAction, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="grid gap-3 sm:grid-cols-[160px_1fr_140px]">
        <label className="text-xs text-text-dim space-y-1">
          <span>Comment keyword</span>
          <input name="keyword" defaultValue={keyword} className={`${inputClass} uppercase`} maxLength={30} />
        </label>
        <label className="text-xs text-text-dim space-y-1">
          <span>Name</span>
          <input name="name" defaultValue={name} className={inputClass} maxLength={200} />
        </label>
        <label className="text-xs text-text-dim space-y-1">
          <span>Type</span>
          <select name="kind" defaultValue={kind === "prompt" ? "prompt" : "resource"} className={inputClass}>
            <option value="resource">Resource</option>
            <option value="prompt">Prompt</option>
          </select>
        </label>
      </div>
      <label className="block text-xs text-text-dim space-y-1">
        <span>What viewers get (Markdown)</span>
        <textarea name="text" defaultValue={text} rows={12} className={`${inputClass} font-mono text-xs leading-relaxed`} />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-accent-cyan text-bg font-medium text-sm px-3.5 py-2 disabled:opacity-50">
          {pending ? "Saving…" : "Save"}
        </button>
        {state.ok && <span className="text-xs text-status-success">Saved. The bot will use this.</span>}
        {state.error && <span className="text-xs text-status-danger">{state.error}</span>}
      </div>
    </form>
  );
}

/** Posting checklist; ticks are remembered on this device. */
export function Checklist({ projectId, items }: { projectId: string; items: string[] }) {
  const key = `ready-checklist:${projectId}`;
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(key) ?? "[]"));
    } catch {
      /* private mode */
    }
  }, [key]);
  const toggle = (i: number) => {
    const next = done.includes(i) ? done.filter((d) => d !== i) : [...done, i];
    setDone(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  };
  return (
    <div>
      <p className="mb-2 text-xs text-text-dim">
        {done.length}/{items.length} done
      </p>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i}>
            <label className="flex items-start gap-2.5 text-sm cursor-pointer">
              <input type="checkbox" checked={done.includes(i)} onChange={() => toggle(i)} className="mt-0.5 h-4 w-4 accent-[var(--color-accent-cyan,#22d3ee)]" />
              <span className={done.includes(i) ? "line-through text-text-faint" : ""}>{item}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
