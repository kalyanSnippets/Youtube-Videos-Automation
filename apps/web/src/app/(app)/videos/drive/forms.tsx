"use client";

import { useActionState, useRef } from "react";
import { checkDriveNowAction, saveDriveFolderAction, saveDriveVideoAction, type DriveActionState } from "@/lib/actions/drive-videos";
import { inputClass } from "@/components/form-fields";

function Note({ state }: { state: DriveActionState }) {
  if (state.error) return <p className="text-sm text-status-danger">{state.error}</p>;
  if (state.message) return <p className="text-sm text-status-success">{state.message}</p>;
  return null;
}

export function CheckNowForm() {
  const [state, action, pending] = useActionState<DriveActionState, FormData>(checkDriveNowAction, {});
  return (
    <form action={action} className="space-y-1 text-right">
      <button disabled={pending} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:border-accent-cyan/40 disabled:opacity-50">
        {pending ? "Checking…" : "Check Drive now"}
      </button>
      <Note state={state} />
    </form>
  );
}

export function FolderForm({ current }: { current: string }) {
  const [state, action, pending] = useActionState<DriveActionState, FormData>(saveDriveFolderAction, {});
  return (
    <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
      <input name="folder" defaultValue={current} className={`${inputClass} min-w-0 flex-1 text-xs`} />
      <button disabled={pending} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:border-accent-cyan/40 disabled:opacity-50">
        {pending ? "Saving…" : "Save folder"}
      </button>
      <div className="w-full">
        <Note state={state} />
      </div>
    </form>
  );
}

export function DriveVideoForm({ video }: { video: { id: string; title: string; summary: string | null; status: string; slug: string } }) {
  const [state, action, pending] = useActionState<DriveActionState, FormData>(saveDriveVideoAction, {});
  // Which button was pressed: set here because the pressed button's own value can get lost on submit.
  const intent = useRef<HTMLInputElement>(null);
  const press = (value: string) => () => {
    if (intent.current) intent.current.value = value;
  };
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={video.id} />
      <input type="hidden" name="intent" defaultValue="save" ref={intent} />
      <label className="block space-y-1">
        <span className="text-xs font-medium">Title</span>
        <input name="title" defaultValue={video.title} className={inputClass} />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-medium">Short description</span>
        <textarea name="summary" defaultValue={video.summary ?? ""} rows={2} className={inputClass} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {video.status !== "approved" && (
          <button onClick={press("approve")} disabled={pending} className="rounded-lg bg-accent-cyan text-bg font-medium text-sm px-4 py-2 disabled:opacity-50">
            Approve and show on website
          </button>
        )}
        <button onClick={press("save")} disabled={pending} className="rounded-lg border border-border px-3 py-2 text-sm hover:border-accent-cyan/40 disabled:opacity-50">
          Save
        </button>
        {video.status === "approved" && (
          <>
            <a href={`/library/${video.slug}`} target="_blank" className="text-sm text-accent-cyan">View on website ↗</a>
            <button onClick={press("unapprove")} disabled={pending} className="text-sm text-text-dim underline hover:text-text">
              Take off website
            </button>
          </>
        )}
        {video.status !== "hidden" ? (
          <button onClick={press("hide")} disabled={pending} className="text-sm text-text-dim underline hover:text-text">
            Hide
          </button>
        ) : (
          <button onClick={press("unapprove")} disabled={pending} className="text-sm text-text-dim underline hover:text-text">
            Unhide
          </button>
        )}
      </div>
      <Note state={state} />
    </form>
  );
}
