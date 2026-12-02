"use client";

import { useFormStatus } from "react-dom";
import { Trash2 } from "lucide-react";

function Submit({ label, pendingLabel, className, icon }: { label: string; pendingLabel: string; className: string; icon: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {icon && <Trash2 size={14} aria-hidden />}
      {pending ? pendingLabel : label}
    </button>
  );
}

/**
 * A small form that asks "Are you sure?" before running a delete (or hide) action.
 * Use it anywhere: <ConfirmForm action={deleteX} fields={{ id }} confirm="Delete this?" />
 */
export function ConfirmForm({
  action,
  fields,
  confirm,
  label = "Delete",
  pendingLabel = "Deleting…",
  icon = true,
  variant = "subtle",
}: {
  action: (form: FormData) => void | Promise<void>;
  fields: Record<string, string>;
  confirm: string;
  label?: string;
  pendingLabel?: string;
  icon?: boolean;
  variant?: "subtle" | "danger" | "link";
}) {
  const className =
    variant === "danger"
      ? "inline-flex items-center gap-1.5 rounded-lg border border-status-danger/40 bg-status-danger/10 px-3 py-1.5 text-sm text-status-danger hover:bg-status-danger/20 disabled:opacity-50"
      : variant === "link"
        ? "inline-flex items-center gap-1 text-xs text-status-danger hover:underline disabled:opacity-50"
        : "inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-text-dim hover:border-status-danger/50 hover:text-status-danger disabled:opacity-50";
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
      className="inline"
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Submit label={label} pendingLabel={pendingLabel} className={className} icon={icon} />
    </form>
  );
}
