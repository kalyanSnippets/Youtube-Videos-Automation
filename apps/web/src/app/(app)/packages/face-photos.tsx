"use client";

import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { saveFacePhotosAction } from "@/lib/actions/upload-package";

/** Shrink a photo in the browser to a ~1024px JPEG data: URL. */
export async function shrink(file: File, max = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** The 3-5 face photos every thumbnail and cover is made from. Settings → Upload Packages, and on New upload package. */
export function FacePhotos({ initial, compact = false }: { initial: string[]; compact?: boolean }) {
  const [photos, setPhotos] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function save(next: string[]) {
    setBusy(true);
    setMsg(null);
    const r = await saveFacePhotosAction(next);
    setBusy(false);
    if (r.ok) setPhotos(next);
    setMsg(r.ok ? "Saved." : r.error);
  }

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const added = await Promise.all([...files].slice(0, 5).map((f) => shrink(f)));
    await save([...photos, ...added].slice(0, 5));
  }

  const body = (
    <>
      <p className="text-sm text-text-dim">
        3–5 clear photos of your face (different angles and expressions, good light). Hermes gives them to the image model so every thumbnail and
        cover looks like you. Stored privately in your app.
      </p>
      <div className="flex flex-wrap gap-3">
        {photos.map((p, i) => (
          <div key={i} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p} alt={`Face photo ${i + 1}`} className="h-24 w-24 rounded-xl border border-border object-cover" />
            <button
              type="button"
              aria-label="Remove photo"
              disabled={busy}
              onClick={() => save(photos.filter((_, j) => j !== i))}
              className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border border-border bg-bg-panel text-text-dim hover:text-status-danger"
            >
              <X size={13} />
            </button>
          </div>
        ))}
        {photos.length < 5 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="grid h-24 w-24 place-items-center rounded-xl border-2 border-dashed border-border text-text-faint hover:border-accent-cyan/50 hover:text-text"
          >
            <ImagePlus size={22} />
            <span className="sr-only">Add photos</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
      {msg && <p className="text-xs text-text-dim">{msg}</p>}
    </>
  );

  if (compact)
    return (
      <details className="panel p-5 space-y-3">
        <summary className="cursor-pointer font-medium">Your face photos for thumbnails ({photos.length})</summary>
        <div className="mt-3 space-y-3">{body}</div>
      </details>
    );
  return (
    <section className="panel p-5 space-y-3">
      <h2 className="font-medium">
        Your face photos for thumbnails {photos.length < 3 && <span className="badge ml-1 border border-status-warning/30 bg-status-warning/10 text-status-warning">add at least 3</span>}
      </h2>
      {body}
    </section>
  );
}
