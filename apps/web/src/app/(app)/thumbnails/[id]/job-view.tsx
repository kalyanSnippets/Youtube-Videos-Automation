"use client";

import { useState, useTransition } from "react";
import { Download, RefreshCw, Trash2, Youtube } from "lucide-react";
import { applyThumbnailAction, deleteThumbnailJobAction, redoThumbnailsAction } from "@/lib/actions/thumbnail-studio";
import { inputClass } from "@/components/form-fields";

type Img = { id: string; number: number; chosen: boolean; score: number | null; notes: string[]; prompt: string; data: string };

export function JobView({ id, images, working, appliedImageId }: { id: string; images: Img[]; working: boolean; appliedImageId: string | null }) {
  const [feedback, setFeedback] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>, done?: string) =>
    start(async () => {
      const r = await fn();
      setMessage(r.ok ? { ok: true, text: r.message ?? done ?? "Done." } : { ok: false, text: r.error });
    });

  return (
    <div className="space-y-5">
      {images.length === 0 ? (
        <div className="panel p-8 text-center text-sm text-text-dim">
          {working ? "Working on it: reading the video, planning 3 stories and drawing them. This page updates by itself." : "No thumbnails yet."}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {images.map((img) => {
            const lines = img.prompt.split("\n").filter(Boolean);
            return (
              <div key={img.id} className={`panel overflow-hidden ${img.chosen ? "ring-2 ring-accent-cyan" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.data} alt={`Thumbnail ${img.number}`} className="aspect-video w-full object-cover" />
                <div className="space-y-2 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      Thumbnail {img.number}
                      {img.chosen ? " ⭐" : ""}
                      {img.id === appliedImageId ? " · on YouTube" : ""}
                    </span>
                    {img.score != null && <span className={img.score >= 90 ? "text-status-success" : "text-status-warning"}>{img.score}/100</span>}
                  </div>
                  <p className="text-xs">{lines[0]}</p>
                  {lines.slice(1, 3).map((l, i) => (
                    <p key={i} className="text-xs text-text-dim">
                      {l}
                    </p>
                  ))}
                  {img.notes.length > 0 && (
                    <details className="text-xs text-text-dim">
                      <summary className="cursor-pointer">Reviewer&apos;s notes</summary>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {img.notes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <a href={img.data} download={`thumbnail-${img.number}.jpg`} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs hover:bg-bg-raised">
                      <Download size={13} /> Download
                    </a>
                    <button
                      disabled={pending}
                      onClick={() => {
                        if (confirm(`Put thumbnail ${img.number} on this YouTube video now? It changes the live thumbnail.`)) run(() => applyThumbnailAction(id, img.id));
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs hover:bg-bg-raised disabled:opacity-60"
                    >
                      <Youtube size={13} /> Set as YouTube thumbnail
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {message && <p className={`text-sm ${message.ok ? "text-status-success" : "text-status-danger"}`}>{message.text}</p>}
      {!working && (
        <div className="panel p-4 space-y-2">
          <p className="text-sm font-medium">Make new ones</p>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={2}
            placeholder="What to change: e.g. 'more dramatic, Claude logo cracking', 'my face bigger', 'fewer words'"
            className={inputClass}
          />
          <div className="flex flex-wrap gap-2">
            <button
              disabled={pending}
              onClick={() => run(() => redoThumbnailsAction(id, feedback), "Making new ones. This page updates by itself.")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-cyan px-3.5 py-2 text-sm font-medium text-bg hover:brightness-110 disabled:opacity-60"
            >
              <RefreshCw size={14} /> Make 3 new thumbnails
            </button>
            <button
              disabled={pending}
              onClick={() => {
                if (confirm("Delete this and its thumbnails?")) start(() => deleteThumbnailJobAction(id));
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-text-dim hover:bg-bg-raised disabled:opacity-60"
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
