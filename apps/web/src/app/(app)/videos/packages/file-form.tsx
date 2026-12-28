"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { plannedPostFileAction, type PlannedFileState } from "@/lib/actions/packages";
import { MAX_UPLOAD_MB, SMALL_FILE_BYTES, uploadInPieces } from "@/lib/upload-pieces";

/** Attach the file viewers download for one package item: Word, PDF, text or Markdown, up to 500 MB (over 5 MB goes in 8 MB pieces). */
export function PlannedFileForm({ postId, fileName }: { postId: string; fileName: string | null }) {
  const [state, action, pending] = useActionState<PlannedFileState, FormData>(plannedPostFileAction, {});
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [big, setBig] = useState<{ progress?: number; error?: string; message?: string } | null>(null);

  async function uploadBig(f: File) {
    if (f.size > MAX_UPLOAD_MB * 1024 * 1024) return setBig({ error: `That file is over ${MAX_UPLOAD_MB} MB. Put a Google Drive link in the item instead.` });
    setBig({ progress: 0 });
    try {
      const r = await uploadInPieces(`/api/uploads/planned/${postId}`, f, (progress) => setBig({ progress }));
      setBig({ message: r.message ?? `${f.name} saved.` });
      router.refresh();
    } catch (error) {
      setBig({ error: `Upload stopped: ${(error as Error).message}. Pick the file again to try once more.` });
    }
  }
  const busy = pending || big?.progress != null;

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
      <label className={`cursor-pointer rounded-lg border border-border px-3 py-1.5 hover:border-accent-cyan/40 ${busy ? "opacity-50" : ""}`}>
        {big?.progress != null ? `Uploading… ${big.progress}%` : pending ? "Saving…" : fileName ? "Replace file" : "📄 Attach the file people download"}
        <input
          name="file"
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > SMALL_FILE_BYTES) {
              e.target.value = "";
              return void uploadBig(f);
            }
            setBig(null);
            form.current?.requestSubmit();
          }}
        />
      </label>
      {fileName && (
        <button name="remove" value="1" disabled={pending} className="text-text-dim underline hover:text-text">
          Remove file
        </button>
      )}
      {big?.error && <span className="w-full text-status-danger">{big.error}</span>}
      {big?.message && <span className="w-full text-status-success">{big.message}</span>}
      {state.error && <span className="w-full text-status-danger">{state.error}</span>}
      {state.message && <span className="w-full text-status-success">{state.message}</span>}
    </form>
  );
}
