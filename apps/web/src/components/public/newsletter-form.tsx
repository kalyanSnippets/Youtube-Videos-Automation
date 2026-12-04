"use client";

import { useRef, useState } from "react";

/** The optional newsletter sign-up: one field and a button, on the Bloom paper. */
export function NewsletterForm({ source, title }: { source: string; title?: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setStatus("sending");
        const res = await fetch("/api/newsletter", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: form.get("email"), website: form.get("website"), source }),
        }).catch(() => null);
        const json = (await res?.json().catch(() => null)) as { error?: string } | null;
        if (res?.ok) setStatus("done");
        else {
          setStatus("error");
          setMessage(json?.error ?? "That didn't go through. Check the address and try again.");
          input.current?.focus();
        }
      }}
    >
      {title && <p className="bl-item">{title}</p>}
      {status === "done" ? (
        <p className="font-medium text-[var(--color-ok)]" role="status">
          You&rsquo;re on the list. The next one comes to your inbox.
        </p>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor={`nl-${source}`} className="sr-only">
            Your email
          </label>
          <input
            ref={input}
            id={`nl-${source}`}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            aria-invalid={status === "error" || undefined}
            className="bl-input sm:flex-1"
          />
          {/* Honeypot: real people never see or fill this. */}
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <button type="submit" disabled={status === "sending"} className="bl-umber h-[52px] px-6">
            {status === "sending" ? "Joining…" : "Join the list"}
          </button>
        </div>
      )}
      <p className={`bl-small min-h-[1lh] ${status === "error" ? "text-[var(--color-bad)]" : "bl-muted"}`} role={status === "error" ? "alert" : undefined}>
        {status === "error" ? message : status === "done" ? "" : "Optional. One short email per new resource. Unsubscribe any time."}
      </p>
    </form>
  );
}
