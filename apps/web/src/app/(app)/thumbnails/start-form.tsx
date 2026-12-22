"use client";

import { useActionState } from "react";
import { Sparkles } from "lucide-react";
import { startThumbnailJobAction } from "@/lib/actions/thumbnail-studio";
import { inputClass } from "@/components/form-fields";

export function StartForm() {
  const [state, action, pending] = useActionState(startThumbnailJobAction, {});
  return (
    <form action={action} className="panel p-4 space-y-3">
      <label className="block space-y-1">
        <span className="text-sm font-medium">YouTube link</span>
        <input name="url" required placeholder="https://youtu.be/…" className={inputClass} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Notes (optional)</span>
        <textarea
          name="notes"
          rows={2}
          placeholder="Anything Hermes should know: the main point, an idea you have, what to avoid…"
          className={inputClass}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent-cyan px-3.5 py-2 text-sm font-medium text-bg hover:brightness-110 disabled:opacity-60"
        >
          <Sparkles size={15} /> {pending ? "Starting…" : "Make 3 thumbnails"}
        </button>
        <span className="text-xs text-text-dim">Takes about 5-15 minutes. They also arrive on Telegram.</span>
      </div>
      {state?.error && <p className="text-sm text-status-danger">{state.error}</p>}
    </form>
  );
}
