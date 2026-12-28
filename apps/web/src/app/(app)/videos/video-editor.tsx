"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { importPrompt, removeVideoPrompt, saveVideo, type VideoFormState } from "@/lib/actions/videos";
import { inputClass } from "@/components/form-fields";
import { ConfirmForm } from "@/components/confirm-form";
import { hideVideoAction } from "@/lib/actions/manage";
import type { VideoRowData } from "./types";
import { ZipBox } from "./zip-box";
import { useRouter } from "next/navigation";
import { MAX_UPLOAD_MB, SMALL_FILE_BYTES, uploadInPieces } from "@/lib/upload-pieces";

/** Edits one video's prompt: name, keyword, text (typed, or imported from a file / Google Doc), extra link. */
export function VideoEditor({ video, onDone }: { video: VideoRowData; onDone: () => void }) {
  const [state, action, pending] = useActionState<VideoFormState, FormData>(saveVideo, {});
  const [prompt, setPrompt] = useState(video.prompt ?? "");
  const [keyword, setKeyword] = useState(video.keyword ?? "");
  const [sendTo, setSendTo] = useState(video.sendTo ?? "");
  const [source, setSource] = useState<{ source: string; filename: string | null } | null>(null);
  const [importing, startImport] = useTransition();
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [docLink, setDocLink] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  // An uploaded document is kept as-is and sent to viewers as a download; its text only fills the box below.
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const attachedName = pendingFile?.name ?? (removeFile ? null : video.attachment?.name ?? null);
  const router = useRouter();
  const [bigProgress, setBigProgress] = useState<number | null>(null);

  /** Files over 5 MB go straight to the server in 8 MB pieces (no Save needed); the text box is left as it is. */
  async function uploadBig(f: File) {
    if (f.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setImportMsg({ ok: false, text: `That file is ${(f.size / 1024 / 1024).toFixed(0)} MB. The limit is ${MAX_UPLOAD_MB} MB: for bigger files, put a Google Drive link in "Extra link" instead.` });
      return;
    }
    setImportMsg(null);
    setBigProgress(0);
    try {
      const r = await uploadInPieces(`/api/uploads/video/${video.id}`, f, setBigProgress);
      setImportMsg({ ok: true, text: r.message ?? `${f.name} is live.` });
      setPendingFile(null);
      setRemoveFile(false);
      router.refresh();
    } catch (error) {
      setImportMsg({ ok: false, text: `Upload stopped: ${(error as Error).message}. Pick the file again to try once more.` });
    } finally {
      setBigProgress(null);
    }
  }

  function runImport(fd: FormData) {
    startImport(async () => {
      const r = await importPrompt(fd);
      if (r.error || (!r.text && !r.filename)) {
        if (fd.get("file")) setPendingFile(null);
        setImportMsg({ ok: false, text: r.error ?? "Nothing to import." });
        return;
      }
      if (r.text) setPrompt(r.text);
      if (r.keyword && !keyword) setKeyword(r.keyword);
      setSource({ source: r.source ?? "text", filename: r.filename ?? null });
      setImportMsg({
        ok: true,
        text: r.filename
          ? `${r.filename} is ready. Click Save: your site shows it as it looks, with a Download button.`
          : `Imported ${(r.text ?? "").length.toLocaleString()} characters. Check it below, then Save.`,
      });
    });
  }

  return (
    <div className="border-t border-border-subtle bg-bg-raised/40 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-full sm:w-auto text-xs font-medium text-text-dim">Fill the prompt from:</span>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={importing || bigProgress != null} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:border-accent-cyan/40 disabled:opacity-50">
          📄 A file (.docx, .pdf, .txt, .md, up to {MAX_UPLOAD_MB} MB)
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".docx,.pdf,.txt,.md"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = "";
            if (f.size > SMALL_FILE_BYTES) return void uploadBig(f);
            const fd = new FormData();
            fd.set("file", f);
            setPendingFile(f);
            setRemoveFile(false);
            runImport(fd);
          }}
        />
        <div className="flex w-full sm:w-auto sm:flex-1 sm:min-w-[260px] gap-2">
          <input value={docLink} onChange={(e) => setDocLink(e.target.value)} placeholder="…or paste a Google Doc link" className={`${inputClass} py-1.5 text-xs`} />
          <button
            type="button"
            disabled={importing || !docLink.trim()}
            onClick={() => {
              const fd = new FormData();
              fd.set("docLink", docLink);
              runImport(fd);
            }}
            className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs hover:border-accent-cyan/40 disabled:opacity-50"
          >
            Import
          </button>
        </div>
      </div>
      {importing && <p className="text-xs text-accent-cyan">Reading…</p>}
      {bigProgress != null && (
        <div className="space-y-1">
          <p className="text-xs text-accent-cyan">Uploading the file… {bigProgress}%. Keep this page open.</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border">
            <div className="h-full bg-accent-cyan transition-[width]" style={{ width: `${bigProgress}%` }} />
          </div>
        </div>
      )}
      {importMsg && <p className={`text-xs ${importMsg.ok ? "text-status-success" : "text-status-danger"}`}>{importMsg.text}</p>}

      {attachedName && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-accent-cyan/30 bg-accent-cyan/5 px-3 py-2.5 text-sm">
          <span className="min-w-0 flex-1">
            📎 <span className="font-medium">{attachedName}</span>
            <span className="block text-xs text-text-dim">
              Sent as a file: the bot DMs a download link, and the website shows a Download button.
              {pendingFile ? " Click Save to keep it." : ""}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              if (pendingFile) setPendingFile(null);
              else setRemoveFile(true);
            }}
            className="text-xs text-status-danger hover:underline"
          >
            Remove file
          </button>
        </div>
      )}

      <ZipBox videoId={video.id} zip={video.zip} />

      <form
        action={(fd) => {
          if (pendingFile) fd.set("attachment", pendingFile);
          if (removeFile) fd.set("removeAttachment", "on");
          return action(fd);
        }}
        className="space-y-4"
      >
        <input type="hidden" name="id" value={video.id} />
        <input type="hidden" name="promptSource" value={source?.source ?? ""} />
        <input type="hidden" name="promptFilename" value={source?.filename ?? ""} />

        <label className="block space-y-1">
          <span className="text-xs font-medium">{attachedName ? "Text from the file (for search; the website shows the file itself)" : "Prompt or resource text"}</span>
          <textarea
            name="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={8}
            placeholder="Paste or type the prompt, or import it from a file / Google Doc above."
            className={`${inputClass} font-mono text-[13px]`}
          />
          <span className="block text-[11px] text-text-faint">
            {attachedName
              ? "Viewers see the file itself on your site, formatted as it looks, and can copy from it. The bot sends a download link."
              : "This is what viewers see and copy on your site, and what the bot sends. Upload a file above to share a document instead."}
          </span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium">Viewers see this as</span>
          <select name="contentKind" defaultValue={video.contentKind ?? ""} className={`${inputClass} sm:max-w-[360px]`}>
            <option value="">Automatic (now: {video.kind === "prompt" ? "a prompt" : "a resource"})</option>
            <option value="prompt">A prompt (text to paste into an AI)</option>
            <option value="resource">A resource (a guide, setup steps, template or file)</option>
          </select>
          <span className="block text-[11px] text-text-faint">Changes the wording on your site and in the bot&apos;s messages: &ldquo;Here&apos;s the prompt…&rdquo; or &ldquo;Here&apos;s the resource…&rdquo;.</span>
        </label>

        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <label className="block space-y-1">
            <span className="text-xs font-medium">Keyword</span>
            <input name="keyword" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="e.g. GAME" className={inputClass} />
            <span className="block text-[11px] text-text-faint">The word viewers comment, in any case (game, Game, GAME). Several? Separate with commas.</span>
          </label>
          <label className="block space-y-1 sm:col-span-2 sm:order-last">
            <span className="text-xs font-medium">Who gets the resource</span>
            {/* Remounted on each change so the form's reset after saving keeps the latest choice. */}
            <select key={`send-${sendTo}`} name="sendTo" defaultValue={sendTo} onChange={(e) => setSendTo(e.target.value)} className={`${inputClass} sm:max-w-[420px]`}>
              <option value="">Only people who comment the keyword</option>
              <option value="emoji">Anyone who comments only emojis (🔥, 😍…), plus the keyword</option>
              <option value="all">Anyone who comments anything, plus the keyword</option>
            </select>
            <span className="block text-[11px] text-text-faint">
              For &ldquo;comment any emoji and I&apos;ll send it&rdquo;. Works on this post only. The keyword can stay empty. Each person gets it once a day,
              and questions are still answered.
            </span>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium">Name (optional)</span>
            <input name="resourceTitle" defaultValue={video.resourceTitle ?? ""} placeholder="e.g. Immich setup guide" className={inputClass} />
            <span className="block text-[11px] text-text-faint">Shown at the top of the document on your site. Defaults to the file name or the video title.</span>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium">Extra link (optional)</span>
          <input name="extraLink" defaultValue={video.extraLink ?? ""} placeholder="https://… a tool, template or download" className={inputClass} />
        </label>

        <div className="space-y-2">
          {video.twin && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="twinId" value={video.twin.id} defaultChecked={!video.twin.hasPrompt} className="mt-1" />
              <span>
                Also use this for <span className="font-medium">{video.twin.label}</span>
                <span className="block text-xs text-text-dim">Looks like the same content on {video.platform === "YOUTUBE" ? "Instagram" : "YouTube"}. Tick to give it the same prompt and keyword.</span>
              </span>
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="hidden" defaultChecked={video.hidden} />
            Hide this video from the website and the bot
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button disabled={pending} className="rounded-lg bg-accent-cyan text-bg font-medium text-sm px-5 py-2 disabled:opacity-50">
            {pending ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={onDone} className="rounded-lg border border-border px-4 py-2 text-sm text-text-dim hover:text-text">
            Close
          </button>
          {state.error && <p className="text-sm text-status-danger">{state.error}</p>}
          {state.saved && <p className="text-sm text-status-success">{state.saved}</p>}
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-4 border-t border-border-subtle pt-3">
        <ConfirmForm
          action={hideVideoAction}
          fields={{ id: video.id, show: video.hidden ? "1" : "0" }}
          confirm={video.hidden ? "Show this video on your website again?" : "Hide this video from your website and the comment bot? (You can show it again from the Hidden filter.)"}
          label={video.hidden ? "Show video again" : "Hide video"}
          pendingLabel="Saving…"
          variant="link"
          icon={false}
        />
      {video.prompt && (
        <form action={removeVideoPrompt} onSubmit={(e) => !confirm("Remove this video's prompt and keyword?") && e.preventDefault()}>
          <input type="hidden" name="id" value={video.id} />
          <button className="text-xs text-status-danger hover:underline">Remove prompt</button>
        </form>
      )}
      </div>
    </div>
  );
}
