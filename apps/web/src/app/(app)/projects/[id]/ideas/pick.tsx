"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, FileText, X } from "lucide-react";
import { selectIdeaAction } from "@/lib/actions/ideas";

/** "Pick this" on a suggestion: saves the pick, then asks whether to go on to the script. */
export function PickButton({
  projectId,
  ideaId,
  title,
  selected,
}: {
  projectId: string;
  ideaId: string;
  title: string;
  selected: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (selected) {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-status-success/15 px-3 py-2 text-xs font-semibold text-status-success"
        >
          <Check size={14} /> Your pick
        </button>
        {open && (
          <ContinueDialog
            projectId={projectId}
            title={title}
            onClose={() => setOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await selectIdeaAction(projectId, ideaId);
            setOpen(true);
            router.refresh();
          })
        }
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent-cyan px-3 py-2 text-xs font-semibold text-bg transition hover:brightness-110 disabled:opacity-60"
      >
        {pending ? "Saving…" : "Pick this"}
      </button>
      {open && (
        <ContinueDialog
          projectId={projectId}
          title={title}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ContinueDialog({
  projectId,
  title,
  onClose,
}: {
  projectId: string;
  title: string;
  onClose: () => void;
}) {
  const router = useRouter();
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-border bg-bg-raised p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-status-success/15 text-status-success">
            <Check size={20} />
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-text-faint hover:text-text"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wide text-text-faint">
            Idea picked
          </p>
          <p className="font-semibold">{title}</p>
        </div>
        <p className="text-sm text-text-dim">
          Continue with script generation? That&apos;s Step 2.
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm text-text-dim hover:text-text"
          >
            Not yet
          </button>
          <button
            type="button"
            onClick={() => router.push(`/projects/${projectId}/next-step`)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent-cyan px-4 py-2 text-sm font-semibold text-bg"
          >
            <FileText size={15} /> Continue to script
          </button>
        </div>
      </div>
    </div>
  );
}
