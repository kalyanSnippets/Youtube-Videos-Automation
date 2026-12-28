"use client";

import { useEffect, useRef } from "react";

/** Rises and fades in once when it scrolls into view (IntersectionObserver, never a scroll listener). */
export function Reveal({ children, className = "", i = 0, as: Tag = "div" }: { children: React.ReactNode; className?: string; i?: number; as?: "div" | "section" | "li" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            el.dataset.shown = "true";
            io.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <Tag ref={ref as any} className={`nv-reveal ${className}`} style={{ "--i": i } as React.CSSProperties}>
      {children}
    </Tag>
  );
}

/**
 * The tagline: each word lights up as it crosses a line 60% down the screen, in reading order.
 * One observer per word; words marked with *stars* light up in the accent colour.
 */
export function TaglineReveal({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const words = Array.from(root.querySelectorAll<HTMLElement>(".nv-word"));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const w of words) w.dataset.on = "true";
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          // Below the line: muted. Above it (scrolled past): lit.
          el.dataset.on = e.isIntersecting || e.boundingClientRect.top < 0 ? "true" : "false";
        }
      },
      { rootMargin: "0px 0px -40% 0px", threshold: 0 },
    );
    for (const w of words) io.observe(w);
    return () => io.disconnect();
  }, []);
  const parts = text.split(/\s+/);
  return (
    <p ref={ref} className={className}>
      {parts.map((w, i) => {
        const mark = /^\*.*\*[.,!?]?$/.test(w);
        return (
          <span key={i}>
            <span className="nv-word" data-mark={mark ? "true" : undefined}>
              {w.replace(/\*/g, "")}
            </span>{" "}
          </span>
        );
      })}
    </p>
  );
}
