"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The home hero: the whole YouTube channel laid out like an editing timeline. Long videos sit on
 * one track and Shorts on another, every video a clip with its real thumbnail, newest on the left.
 * Moving the pointer runs a lens along both tracks: the clip under the playhead opens to full size,
 * its neighbours open less, and the rest stay thin slivers. The playhead carries that video's date.
 *
 * Which clip opens comes from the pointer's place along the track, never from where clips are drawn
 * right now, so the lens can't flicker. Motion is two springs (the lens position and its anchor),
 * run only while something moves; under reduced motion they land at once.
 */

export interface TimelineVideo {
  href: string;
  title: string;
  thumb: string;
  date: string | null;
  meta: string | null;
}

type Lane = { id: "long" | "short"; label: string; items: TimelineVideo[]; aspect: number };

const SIGMA = 1.35;
const GAP = 3;
const MIN = 3;

/** Clip widths and lefts for a lens at fractional index f. */
function layout(n: number, f: number, full: number, width: number) {
  const w = Array.from({ length: n }, (_, i) => Math.exp(-(((i + 0.5 - f) / SIGMA) ** 2)));
  const W = w.reduce((a, b) => a + b, 0);
  const room = width - GAP * Math.max(0, n - 1);
  let base = n - W > 0.001 ? (room - full * W) / (n - W) : full;
  base = Math.min(full, Math.max(MIN, base));
  const widths = w.map((x) => base + (full - base) * x);
  const lefts: number[] = [];
  let x = 0;
  for (const wd of widths) {
    lefts.push(x);
    x += wd + GAP;
  }
  return { widths, lefts, total: x - GAP };
}

export function ChannelTimeline({ long, shorts }: { long: TimelineVideo[]; shorts: TimelineVideo[] }) {
  const lanes: Lane[] = [
    { id: "long", label: "Videos", items: long, aspect: 16 / 9 },
    { id: "short", label: "Shorts", items: shorts, aspect: 9 / 16 },
  ].filter((l) => l.items.length > 0) as Lane[];

  const boxRef = useRef<HTMLDivElement>(null);
  const laneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const headRef = useRef<HTMLDivElement>(null);
  const state = useRef({ width: 0, px: 0, pv: 0, pt: 0, hover: false, raf: 0, last: 0, reduced: false });
  const [active, setActive] = useState<{ lane: number; index: number }>({ lane: 0, index: 0 });
  const activeRef = useRef(active);
  const pointerLane = useRef(0);

  /** Draws both tracks for lens position px (pixels along the track) and the playhead. */
  const draw = useCallback(() => {
    const s = state.current;
    if (!s.width) return;
    // At rest the lens sits on the newest clip, at the left edge.
    const x = s.px;
    let next = activeRef.current;
    lanes.forEach((lane, li) => {
      const el = laneRefs.current[li];
      if (!el) return;
      const n = lane.items.length;
      const h = el.clientHeight;
      const full = h * lane.aspect;
      const f = Math.min(n - 0.001, Math.max(0, (x / s.width) * n));
      const { widths, lefts, total } = layout(n, f, full, s.width);
      const i = Math.floor(f);
      const at = lefts[i]! + (f - i) * widths[i]!;
      let shift = x - at;
      shift = total > s.width ? Math.min(0, Math.max(s.width - total, shift)) : 0;
      const kids = el.children;
      for (let k = 0; k < n; k++) {
        const c = kids[k] as HTMLElement | undefined;
        if (!c) continue;
        c.style.transform = `translateX(${(lefts[k]! + shift).toFixed(2)}px)`;
        c.style.width = `${widths[k]!.toFixed(2)}px`;
        c.dataset.open = widths[k]! > full * 0.35 ? "1" : "0";
        c.dataset.active = k === Math.floor(f) ? "1" : "0";
      }
      if (li === pointerLane.current) next = { lane: li, index: i };
    });
    if (headRef.current) {
      headRef.current.style.transform = `translateX(${x.toFixed(2)}px)`;
      // the date slides from left-aligned to right-aligned so it never leaves the box
      const pill = headRef.current.firstElementChild as HTMLElement | null;
      if (pill) pill.style.transform = `translateX(${(-Math.min(1, Math.max(0, x / s.width)) * 100).toFixed(1)}%)`;
    }
    if (next.lane !== activeRef.current.lane || next.index !== activeRef.current.index) {
      activeRef.current = next;
      setActive(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [long, shorts]);

  const tick = useCallback(
    (now: number) => {
      const s = state.current;
      const dt = Math.min(0.032, (now - (s.last || now)) / 1000);
      s.last = now;
      if (s.reduced) {
        s.px = s.pt;
        s.pv = 0;
      } else {
        // a spring for where: k 170, c 26
        s.pv += (170 * (s.pt - s.px) - 26 * s.pv) * dt;
        s.px += s.pv * dt;
      }
      draw();
      if (Math.abs(s.pt - s.px) > 0.2 || Math.abs(s.pv) > 0.2) s.raf = requestAnimationFrame(tick);
      else {
        s.px = s.pt;
        draw();
        s.raf = 0;
        s.last = 0;
      }
    },
    [draw],
  );

  const wake = useCallback(() => {
    const s = state.current;
    if (!s.raf) s.raf = requestAnimationFrame(tick);
  }, [tick]);

  const restX = useCallback(() => {
    const n = lanes[0]?.items.length ?? 1;
    return (0.5 / n) * state.current.width;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [long, shorts]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const s = state.current;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const measure = () => {
      s.width = box.clientWidth;
      if (!s.hover) s.pt = s.px = restX();
      draw();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [draw, restX]);

  const move = (e: React.PointerEvent) => {
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const s = state.current;
    s.hover = true;
    s.pt = Math.min(r.width - 0.5, Math.max(0, e.clientX - r.left));
    // which track the pointer is over, from the tracks' fixed boxes
    laneRefs.current.forEach((el, li) => {
      if (!el) return;
      const lr = el.getBoundingClientRect();
      if (e.clientY >= lr.top - 12 && e.clientY <= lr.bottom + 12) pointerLane.current = li;
    });
    wake();
  };
  const leave = () => {
    const s = state.current;
    s.hover = false;
    s.pt = restX();
    pointerLane.current = 0;
    wake();
  };
  const focusClip = (li: number, k: number) => {
    const s = state.current;
    const n = lanes[li]!.items.length;
    s.hover = true;
    pointerLane.current = li;
    s.pt = ((k + 0.5) / n) * s.width;
    wake();
  };

  if (!lanes.length) return null;
  const lane = lanes[active.lane] ?? lanes[0]!;
  const video = lane.items[Math.min(active.index, lane.items.length - 1)];

  return (
    <div className="flex flex-1 flex-col">
      <div className="relative px-5 pt-5 sm:px-7">
        <div className="flex items-baseline justify-between">
          <span className="bl-label">Newest</span>
          <span className="bl-label">
            {long.length} videos · {shorts.length} Shorts
          </span>
          <span className="bl-label">Oldest</span>
        </div>
      </div>

      <div
        ref={boxRef}
        className="relative mx-5 mt-9 flex-1 touch-pan-y select-none sm:mx-7"
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={leave}
      >
        <div className="flex h-full flex-col justify-center gap-6 py-6">
          {lanes.map((l, li) => (
            <div key={l.id} className="space-y-2">
              <p className="bl-label">
                {l.label} <span className="bl-num opacity-70">{l.items.length}</span>
              </p>
              <div
                ref={(el) => {
                  laneRefs.current[li] = el;
                }}
                className={`bl-track relative overflow-hidden ${l.id === "long" ? "h-[clamp(96px,11vw,150px)]" : "h-[clamp(140px,15vw,210px)]"}`}
              >
                {l.items.map((v, k) => (
                  <Link
                    key={v.href}
                    href={v.href}
                    className="bl-take"
                    data-open="0"
                    onFocus={() => focusClip(li, k)}
                    aria-label={v.title}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={l.id === "long" ? v.thumb.replace(/\/hqdefault\.jpg$/, "/mqdefault.jpg") : v.thumb} alt="" loading={k < 24 ? "eager" : "lazy"} decoding="async" draggable={false} />
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* The playhead: a hairline with a rubber knob, carrying the date of the clip it's on. */}
        <div ref={headRef} className="bl-playhead" aria-hidden>
          <span className="bl-playhead__date bl-num">{video?.date ?? ""}</span>
        </div>
      </div>

      <div className="flex min-h-[4.75rem] items-end justify-between gap-4 px-5 pb-5 pt-3 sm:px-7 sm:pb-6" aria-live="polite">
        {video && (
          <p className="min-w-0">
            <span className="bl-label block">
              {lane.id === "long" ? "Video" : "Short"}
              {video.meta ? ` · ${video.meta}` : ""}
            </span>
            <Link href={video.href} className="bl-link line-clamp-1 text-[1.0625rem]">
              {video.title}
            </Link>
          </p>
        )}
        <span className="bl-label hidden shrink-0 sm:block" aria-hidden>
          Move along the timeline
        </span>
      </div>
    </div>
  );
}
