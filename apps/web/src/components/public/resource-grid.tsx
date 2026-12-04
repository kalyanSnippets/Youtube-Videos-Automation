"use client";

import Link from "next/link";
import Image from "next/image";

export interface GridItem {
  href: string;
  title: string;
  summary: string | null;
  keywords: string[];
  thumbnail?: string | null;
  /** Small label, e.g. "Free prompt" or "Free resource". */
  badge?: string;
  badgeTone?: "prompt" | "resource" | "dim";
  /** Extra text shown next to the badge and included in search, e.g. the date. */
  meta?: string;
}

export type CardShape = "video" | "portrait" | "square" | "none";

const ASPECT: Record<CardShape, string> = { video: "aspect-video", portrait: "aspect-[9/16]", square: "aspect-square", none: "" };
const COLUMNS: Record<CardShape, string> = {
  video: "sm:grid-cols-2 lg:grid-cols-3",
  portrait: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
  square: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
  none: "sm:grid-cols-2 lg:grid-cols-3",
};

export function matches(item: GridItem, term: string): boolean {
  return [item.title, item.summary ?? "", item.meta ?? "", ...item.keywords].join(" ").toLowerCase().includes(term);
}

export function CardGrid({ items, shape = "video" }: { items: GridItem[]; shape?: CardShape }) {
  const compact = shape === "portrait" || shape === "square";
  return (
    <div className={`grid gap-x-6 gap-y-8 ${COLUMNS[shape]}`}>
      {items.map((r) => (
        <Link key={r.href} href={r.href} className="bl-tile">
          {r.thumbnail && shape !== "none" && (
            <div className={`bl-thumb ${ASPECT[shape]}`}>
              <Image src={r.thumbnail} alt="" fill sizes="(min-width: 1024px) 420px, 50vw" className="object-cover" unoptimized />
            </div>
          )}
          <div className={`${compact ? "gap-2 p-4" : "gap-3 p-6"} flex flex-1 flex-col`}>
            {(r.badge || r.meta) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {r.badge && (
                  <span className="bl-tag" data-tone={r.badgeTone ?? "dim"}>
                    {r.badge}
                  </span>
                )}
                {r.meta && <span className="bl-label bl-num">{r.meta}</span>}
              </div>
            )}
            <h3 className={`bl-tile__title font-semibold leading-snug tracking-[-0.01em] transition-colors ${compact ? "line-clamp-3 text-[0.9375rem]" : "text-[1.125rem]"}`}>{r.title}</h3>
            {r.summary && <p className={`bl-muted ${compact ? "line-clamp-2 text-sm" : "line-clamp-3 text-[0.9375rem]"}`}>{r.summary}</p>}
            {r.keywords.length > 0 && (
              <p className="bl-label mt-auto pt-1">
                Comment{" "}
                {r.keywords.slice(0, 3).map((k, i) => (
                  <span key={k}>
                    {i > 0 && " or "}
                    <span className="font-semibold text-[var(--color-ink)]">{k}</span>
                  </span>
                ))}
              </p>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
