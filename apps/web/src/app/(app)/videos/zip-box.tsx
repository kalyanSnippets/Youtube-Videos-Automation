"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { zipSizeText } from "@/lib/zip-sizes";
import { MAX_UPLOAD_MB, uploadInPieces } from "@/lib/upload-pieces";

const MAX = MAX_UPLOAD_MB * 1024 * 1024;

/**
 * The post's full ZIP (up to 500 MB). Uploads straight away in 8 MB pieces (no Save needed);
 * viewers get a "Download ZIP" button on the post's page, which is where the DM links.
 */
export function ZipBox({ videoId, zip }: { videoId: string; zip: { name: string; size: number | null } | null }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState(zip);
  const [progress, setProgress] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function upload(file: File) {
    setMsg(null);
    if (!file.name.toLowerCase().endsWith(".zip")) return setMsg({ ok: false, text: "Pick a .zip file." });
    if (file.size > MAX) return setMsg({ ok: false, text: `That ZIP is ${zipSizeText(file.size)}. The limit is 500 MB: for bigger files, put a Google Drive link in "Extra link" instead.` });
    setProgress(0);
    try {
      const last = await uploadInPieces(`/api/videos/${videoId}/zip`, file, setProgress);
      setCurrent({ name: file.name, size: file.size });
      setMsg({ ok: true, text: last.message ?? "Uploaded." });
      router.refresh();
    } catch (error) {
      setMsg({ ok: false, text: (error as Error).message });
    } finally {
      setProgress(null);
    }
  }

  async function remove() {
    if (!confirm("Remove the ZIP? Viewers won't be able to download it any more.")) return;
    const res = await fetch(`/api/videos/${videoId}/zip`, { method: "DELETE" });
    if (res.ok) {
      setCurrent(null);
      setMsg({ ok: true, text: "ZIP removed." });
      router.refresh();
    } else setMsg({ ok: false, text: "Couldn't remove it. Try again." });
  }

  return (
    <div className="space-y-2 rounded-lg border border-border px-3 py-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-w-0 flex-1">
          🗂️ <span className="font-medium">{current ? current.name : "Full ZIP (optional)"}</span>
          <span className="block text-xs text-text-dim">
            {current
              ? `${current.size ? `${zipSizeText(current.size)} · ` : ""}Viewers get a “Download ZIP” button on this post's page (the DM links there).`
              : "All the files for this video in one .zip, up to 500 MB. Viewers download it from the post's page."}
          </span>
        </span>
        <button type="button" disabled={progress !== null} onClick={() => ref.current?.click()} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:border-accent-cyan/40 disabled:opacity-50">
          {current ? "Replace ZIP" : "Upload ZIP"}
        </button>
        {current && progress === null && (
          <button type="button" onClick={remove} className="text-xs text-status-danger hover:underline">
            Remove
          </button>
        )}
        <input
          ref={ref}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void upload(f);
          }}
        />
      </div>
      {progress !== null && (
        <div className="h-1.5 w-full overflow-hidden rounded bg-bg-raised">
          <div className="h-full bg-accent-cyan transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
      {progress !== null && <p className="text-xs text-accent-cyan">Uploading… {progress}%</p>}
      {msg && <p className={`text-xs ${msg.ok ? "text-status-success" : "text-status-danger"}`}>{msg.text}</p>}
    </div>
  );
}
