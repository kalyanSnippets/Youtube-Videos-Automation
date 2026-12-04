"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Film, UploadCloud } from "lucide-react";
import { startDriveAction, startUploadAction } from "@/lib/actions/upload-package";
import { inputClass } from "@/components/form-fields";
import { cn } from "@/lib/utils";

const CHUNK = 8 * 1024 * 1024;

function Platforms({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (p: string) => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p]);
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">Post on</legend>
      <div className="flex flex-wrap gap-2">
        {[
          ["youtube", "YouTube"],
          ["instagram", "Instagram Reel"],
        ].map(([id, label]) => (
          <label key={id} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm", value.includes(id!) ? "border-accent-cyan/50 bg-accent-cyan/10" : "border-border")}>
            <input type="checkbox" name="platforms" value={id} checked={value.includes(id!)} onChange={() => toggle(id!)} className="accent-[rgb(var(--c-cyan))]" />
            {label}
          </label>
        ))}
      </div>
      <p className="text-xs text-text-faint">Leave both off and Hermes decides: vertical up to 3 min → YouTube Short + Reel; longer → YouTube only.</p>
    </fieldset>
  );
}

export function Uploader() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function send(pkgId: string, f: File) {
    let offset = 0;
    let tries = 0;
    while (offset < f.size) {
      const piece = f.slice(offset, Math.min(offset + CHUNK, f.size));
      try {
        const res = await fetch(`/api/packages/${pkgId}/upload`, { method: "PUT", headers: { "x-offset": String(offset) }, body: piece });
        const json = (await res.json()) as { received?: number; done?: boolean; error?: string };
        if (!res.ok) throw new Error(json.error ?? `Upload failed (${res.status})`);
        offset = json.received ?? offset + piece.size;
        tries = 0;
        setProgress(Math.min(100, (offset / f.size) * 100));
        if (json.done) return;
      } catch (e) {
        // Dropped connection: wait and send the same piece again (up to ~1 minute).
        if (++tries > 6) throw e;
        await new Promise((r) => setTimeout(r, 2000 * tries));
      }
    }
  }

  async function start() {
    if (!file) return;
    setError(null);
    setProgress(0);
    const r = await startUploadAction({ fileName: file.name, size: file.size, notes, platforms });
    if (!r.ok || !r.id) {
      setError(r.ok ? "Couldn't start the upload." : r.error);
      setProgress(null);
      return;
    }
    try {
      await send(r.id, file);
      router.push(`/packages/${r.id}`);
    } catch (e) {
      setError(`${(e as Error).message}. Keep this page open and try again.`);
      setProgress(null);
    }
  }

  const uploading = progress !== null;
  return (
    <div className="panel p-5 space-y-4">
      <button
        type="button"
        disabled={uploading}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files[0];
          if (f) setFile(f);
        }}
        className={cn(
          "flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition",
          drag ? "border-accent-cyan bg-accent-cyan/5" : "border-border hover:border-accent-cyan/50",
        )}
      >
        {file ? <Film className="text-accent-cyan" size={28} /> : <UploadCloud className="text-text-faint" size={28} />}
        <span className="font-medium">{file ? file.name : "Drop your edited video here, or click to choose"}</span>
        <span className="text-xs text-text-dim">{file ? `${(file.size / 1e6).toFixed(0)} MB` : "MP4, MOV, M4V, WEBM or MKV · up to 12 GB"}</span>
      </button>
      <input ref={input} type="file" accept="video/*,.mkv" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Notes for Hermes (optional)</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className={inputClass}
          placeholder="e.g. Topic is Claude Code skills. Add my GitHub link. The resource for SECURE is the 10-point security checklist."
        />
      </label>

      <Platforms value={platforms} onChange={setPlatforms} />

      {uploading && (
        <div className="space-y-1.5" aria-live="polite">
          <div className="h-2 overflow-hidden rounded-full bg-bg-raised">
            <div className="h-full rounded-full bg-accent-cyan transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-xs text-text-dim">Uploading… {progress!.toFixed(0)}%. Keep this page open until it finishes.</p>
        </div>
      )}
      {error && <p className="text-sm text-status-danger">{error}</p>}

      <button
        type="button"
        onClick={start}
        disabled={!file || uploading}
        className="rounded-lg bg-accent-cyan px-4 py-2.5 text-sm font-medium text-bg hover:brightness-110 disabled:opacity-50"
      >
        {uploading ? "Uploading…" : "Upload and make the package"}
      </button>
    </div>
  );
}

export function DriveForm() {
  const [state, action, pending] = useActionState(startDriveAction, undefined);
  const [platforms, setPlatforms] = useState<string[]>([]);
  return (
    <form action={action} className="mt-4 space-y-4">
      <input name="url" required placeholder="https://drive.google.com/file/d/…/view" className={inputClass} />
      <textarea name="notes" rows={2} className={inputClass} placeholder="Notes for Hermes (optional)" />
      <Platforms value={platforms} onChange={setPlatforms} />
      {state?.error && <p className="text-sm text-status-danger">{state.error}</p>}
      <button disabled={pending} className="rounded-lg border border-border bg-bg-raised px-4 py-2 text-sm font-medium hover:border-accent-cyan/50 disabled:opacity-50">
        {pending ? "Starting…" : "Get it from Drive and make the package"}
      </button>
    </form>
  );
}
