"use client";

import { useActionState, useRef } from "react";
import { plannedPostFileAction, type PlannedFileState } from "@/lib/actions/packages";

/** Attach the file viewers download for one package item: Word, PDF, text or Markdown, up to 5 MB. */
export function PlannedFileForm({ postId, fileName }: { postId: string; fileName: string | null }) {
  const [state, action, pending] = useActionState<PlannedFileState, FormData>(plannedPostFileAction, {});
  const form = useRef<HTMLFormElement>(null);

  return (
    <form ref={form} action={action} className="flex flex-wrap items-center gap-2 text-xs">
      <input type="hidden" name="postId" value={postId} />
      {fileName ? (
        <span className="text-text">
          📎 Download: <span className="font-medium">{fileName}</span>
        </span>
      ) : (
        <span className="text-text-dim">No file yet. Viewers get a PDF made from the prompt text.</span>
      )}
      <label className={`cursor-pointer rounded-lg border border-border px-3 py-1.5 hover:border-accent-cyan/40 ${pending ? "opacity-50" : ""}`}>
        {pending ? "Saving…" : fileName ? "Replace file" : "📄 Attach the file people download"}
        <input
          name="file"
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          disabled={pending}
          onChange={(e) => {
            if (e.target.files?.length) form.current?.requestSubmit();
          }}
        />
      </label>
      {fileName && (
        <button name="remove" value="1" disabled={pending} className="text-text-dim underline hover:text-text">
          Remove file
        </button>
      )}
      {state.error && <span className="w-full text-status-danger">{state.error}</span>}
      {state.message && <span className="w-full text-status-success">{state.message}</span>}
    </form>
  );
}
