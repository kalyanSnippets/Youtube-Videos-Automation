"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Scissors, X } from "lucide-react";
import { saveFaceCutoutAction, saveFacePhotosAction } from "@/lib/actions/upload-package";
import { cutOut } from "./cutout";

/** iPhone photos (HEIC) only open in Safari: turn them into JPEG first so every browser can read them. */
async function readable(file: File): Promise<Blob> {
  const heic = /image\/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
  if (!heic) return file;
  try {
    return await createImageBitmap(file).then(() => file); // Safari reads HEIC itself
  } catch {
    const heic2any = (await import("heic2any")).default;
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
    return Array.isArray(out) ? out[0]! : out;
  }
}

/** Shrink a photo in the browser to a ~1024px JPEG data: URL. */
export async function shrink(file: File, max = 1024): Promise<string> {
  const bitmap = await createImageBitmap(await readable(file));
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** The 3-5 face photos every thumbnail and cover is made from. Settings → Upload Packages, and on New upload package. */
export function FacePhotos({ initial, initialCutouts = [], compact = false }: { initial: string[]; initialCutouts?: (string | null)[]; compact?: boolean }) {
  const [photos, setPhotos] = useState(initial);
  const [cutouts, setCutouts] = useState<(string | null)[]>(initial.map((_, i) => initialCutouts[i] ?? null));
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cutting, setCutting] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  /** Make the missing cut-outs (in this browser) and save each one. */
  async function makeCutouts(list: string[], have: (string | null)[]) {
    const todo = list.map((p, i) => (have[i] ? -1 : i)).filter((i) => i >= 0);
    if (!todo.length) return;
    setCutting(true);
    const next = [...have];
    let failed = 0;
    for (const i of todo) {
      try {
        const c = await cutOut(list[i]!);
        const r = await saveFaceCutoutAction(i, c);
        if (!r.ok) throw new Error(r.error);
        next[i] = c;
        setCutouts([...next]);
      } catch (e) {
        failed++;
        setMsg(`Couldn't cut out photo ${i + 1}: ${(e as Error).message}`);
      }
    }
    setCutting(false);
    if (!failed) setMsg("Saved. Your face is cut out of each photo, ready for thumbnails.");
  }

  // Photos saved before cut-outs existed: make them once.
  useEffect(() => {
    if (photos.length && cutouts.some((c) => !c)) void makeCutouts(photos, cutouts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(next: string[], nextCutouts: (string | null)[]) {
    setBusy(true);
    setMsg(null);
    const r = await saveFacePhotosAction(next);
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    setPhotos(next);
    setCutouts(nextCutouts);
    setMsg("Saved.");
    await makeCutouts(next, nextCutouts);
  }

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const added = await Promise.all([...files].slice(0, 5).map((f) => shrink(f)));
    await save([...photos, ...added].slice(0, 5), [...cutouts, ...added.map(() => null)].slice(0, 5));
  }

  const body = (
    <>
      <p className="text-sm text-text-dim">
        3–5 clear photos of your face (different expressions: excited, shocked, smiling, pointing; good light). The site cuts you out of each
        photo and puts your real face on every thumbnail and cover, so it never looks different. Stored privately in your app.
      </p>
      <div className="flex flex-wrap gap-3">
        {photos.map((p, i) => (
          <div key={i} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cutouts[i] ?? p}
              alt={`Face photo ${i + 1}${cutouts[i] ? " (cut out)" : ""}`}
              className={`h-24 w-24 rounded-xl border border-border ${cutouts[i] ? "object-contain bg-[repeating-conic-gradient(#8883_0_25%,transparent_0_50%)] bg-[length:12px_12px]" : "object-cover"}`}
            />
            {!cutouts[i] && cutting && (
              <span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-md bg-bg/80 py-0.5 text-[10px] text-text-dim">
                <Scissors size={10} /> cutting out…
              </span>
            )}
            <button
              type="button"
              aria-label="Remove photo"
              disabled={busy || cutting}
              onClick={() =>
                save(
                  photos.filter((_, j) => j !== i),
                  cutouts.filter((_, j) => j !== i),
                )
              }
              className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border border-border bg-bg-panel text-text-dim hover:text-status-danger"
            >
              <X size={13} />
            </button>
          </div>
        ))}
        {photos.length < 5 && (
          <button
            type="button"
            disabled={busy || cutting}
            onClick={() => input.current?.click()}
            className="grid h-24 w-24 place-items-center rounded-xl border-2 border-dashed border-border text-text-faint hover:border-accent-cyan/50 hover:text-text"
          >
            <ImagePlus size={22} />
            <span className="sr-only">Add photos</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => add(e.target.files)} />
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
