"use client";

import { useCallback, useRef, useState } from "react";
import { Check, Copy, Download, FileText } from "lucide-react";
import { PdfDocument } from "./pdf-document";
import { HtmlDocument } from "./html-document";

type Body =
  | { type: "pdf"; url: string }
  | { type: "html"; html: string }
  /** A prompt: shown as-is in a copy box. */
  | { type: "prompt"; text: string };

/**
 * The resource or prompt from a video, shown in full on its page: a bar on top with the name,
 * Download (for uploaded files) and Copy, then the document itself.
 */
export function ResourceViewer({
  title,
  kind,
  body,
  download,
}: {
  title: string;
  kind: "prompt" | "resource";
  body: Body;
  download?: { url: string; name: string; size: string | null };
}) {
  const docRef = useRef<HTMLDivElement>(null);
  const [pdfText, setPdfText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const onText = useCallback((t: string) => setPdfText(t), []);

  async function copyAll() {
    const text = body.type === "prompt" ? body.text : body.type === "pdf" ? pdfText ?? "" : docRef.current?.innerText.replace(/\n?Copy\n/g, "\n") ?? "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const copyLabel = kind === "prompt" ? "Copy prompt" : "Copy all text";
  const isPdf = download?.name.toLowerCase().endsWith(".pdf");

  return (
    <section className="space-y-4">
      <div className="bl-card sticky top-3 z-10 flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          <FileText size={19} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="bl-label">{kind === "prompt" ? "Prompt" : "Resource"}</p>
          <p className="truncate font-medium">{title}</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          {download && (
            <a href={download.url} className="bl-umber flex-1 sm:flex-none">
              <Download size={16} aria-hidden /> {isPdf ? "Download PDF" : "Download"}
              {download.size && <span className="hidden font-normal opacity-75 sm:inline">{download.size}</span>}
            </a>
          )}
          <button
            type="button"
            onClick={copyAll}
            disabled={body.type === "pdf" && !pdfText}
            className={`${download ? "bl-pill" : "bl-umber"} flex-1 sm:flex-none`}
          >
            {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copied ? "Copied" : copyLabel}
          </button>
          <span className="sr-only" role="status">
            {copied ? "Copied to the clipboard" : ""}
          </span>
        </div>
      </div>

      <div ref={docRef}>
        {body.type === "pdf" && <PdfDocument url={body.url} onText={onText} />}
        {body.type === "html" && <HtmlDocument html={body.html} />}
        {body.type === "prompt" && (
          <pre className="bl-card whitespace-pre-wrap break-words p-6 font-[inherit] text-[1rem] leading-[1.65] text-[var(--color-ink)] sm:p-8">{body.text}</pre>
        )}
      </div>
    </section>
  );
}
