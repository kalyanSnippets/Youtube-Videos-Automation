"use client";

import { useFormStatus } from "react-dom";
import { Sparkles } from "lucide-react";

export function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-accent-cyan px-6 py-3 text-sm font-semibold text-bg shadow-lg shadow-accent-cyan/20 transition hover:brightness-110 disabled:opacity-60"
    >
      <Sparkles size={16} /> {pending ? "Starting…" : "Start idea research"}
    </button>
  );
}
