"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

/**
 * A titled section you can fold away. It remembers open/closed per section in this browser, so
 * Mission Control stays the way you left it.
 */
export function CollapsibleSection({
  id,
  title,
  badge,
  defaultOpen = true,
  children,
}: {
  id: string;
  title: string;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const key = `kalyan-os-section-${id}`;
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved === "0" || saved === "1") setOpen(saved === "1");
    } catch {
      // storage blocked: keep the default
    }
  }, [key]);
  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(key, next ? "1" : "0");
    } catch {
      // ignore
    }
  }
  return (
    <section className="space-y-3">
      <h2>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={`section-${id}`}
          className="flex w-full items-center gap-2 text-left text-sm font-semibold uppercase tracking-wide text-text-dim hover:text-text"
        >
          <ChevronDown size={16} className={`transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden />
          <span>{title}</span>
          {badge}
        </button>
      </h2>
      <div id={`section-${id}`} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
