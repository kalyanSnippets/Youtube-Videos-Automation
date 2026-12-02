"use client";

import { useEffect, useState } from "react";

/** How many things need Kalyan (from /api/mission), refreshed every minute. Shared by both menus. */
export function useNeedsCount(): { count: number; red: number } {
  const [state, setState] = useState({ count: 0, red: 0 });
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/mission", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => alive && d && setState({ count: Number(d.count) || 0, red: Number(d.red) || 0 }))
        .catch(() => undefined);
    load();
    const id = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return state;
}

export function NeedsBadge({ count, red, className = "" }: { count: number; red: number; className?: string }) {
  if (!count) return null;
  return (
    <span
      className={`inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white ${red ? "bg-status-danger" : "bg-status-warning"} ${className}`}
      aria-label={`${count} thing${count === 1 ? "" : "s"} need you`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
