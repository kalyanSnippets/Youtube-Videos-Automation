"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { zipSizeText } from "@/lib/zip-sizes";

const CHUNK = 8 * 1024 * 1024;
const MAX = 100 * 1024 * 1024;

/**
 * The post's full ZIP (up to 100 MB). Uploads straight away in 8 MB pieces (no Save needed);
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
    if (file.size > MAX) return setMsg({ ok: false, text: `That ZIP is ${zipSizeText(file.size)}. The limit is 100 MB: for bigger files, put a Google Drive link in "Extra link" instead.` });
    setProgress(0);
    try {
      let offset = 0;
      let last: { done?: boolean; message?: string; error?: string } = {};
      while (offset < file.size) {
        const piece = file.slice(offset, offset + CHUNK);
        let tries = 0;
        for (;;) {
          try {
            const res = await fetch(`/api/videos/${videoId}/zip`, {
              method: "PUT",
              headers: { "x-offset": String(offset), "x-total": String(file.size), "x-name": encodeURIComponent(file.name) },
              body: piece,
            });
            last = await res.json();
            if (!res.ok) throw Object.assign(new Error(last.error ?? `Upload failed (${res.status})`), { final: res.status < 500 });
            break;
          } catch (error) {
            if ((error as { final?: boolean }).final || ++tries >= 3) throw error;
            await new Promise((r) => setTimeout(r, 1500 * tries));
          }
        }
        offset += piece.size;
        setProgress(Math.round((offset / file.size) * 100));
      }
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
              : "All the files for this video in one .zip, up to 100 MB. Viewers download it from the post's page."}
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
