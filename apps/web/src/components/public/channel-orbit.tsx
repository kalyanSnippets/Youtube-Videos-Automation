"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SiteLogo } from "@/components/site-logo";

/**
 * The home hero: every YouTube video circling the channel's logo. Shorts ride the inner ring and
 * long videos the outer one, turning in opposite directions. Moving the pointer across the stage
 * turns the rings (dragging does the same on a phone); the video at the front of each ring grows
 * to full colour, and the caption names the one on the ring the pointer is nearer.
 *
 * The turn comes from the pointer's place across the stage, never from where thumbnails are drawn,
 * so nothing flickers. One spring carries it, running only while it moves; under reduced motion it
 * lands at once. At rest the newest video of each ring is at the front.
 */

export interface OrbitVideo {
  href: string;
  title: string;
  thumb: string;
  meta: string | null;
}

type Ring = { id: "long" | "short"; items: OrbitVideo[]; radius: number; dir: 1 | -1; aspect: number };

export function ChannelOrbit({ long, shorts }: { long: OrbitVideo[]; shorts: OrbitVideo[] }) {
  const rings: Ring[] = (
    [
      { id: "short", items: shorts, radius: 0.27, dir: 1, aspect: 9 / 16 },
      { id: "long", items: long, radius: 0.43, dir: -1, aspect: 16 / 9 },
    ] as Ring[]
  ).filter((r) => r.items.length > 0);

  const boxRef = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLAnchorElement | null)[][]>([]);
  const st = useRef({ x: 0, v: 0, t: 0, raf: 0, last: 0, reduced: false, drag: null as null | { x: number; t: number } });
  const ringOf = useRef<"long" | "short">(long.length ? "long" : "short");
  const [front, setFront] = useState<{ ring: "long" | "short"; index: number }>({ ring: ringOf.current, index: 0 });
  const frontRef = useRef(front);

  const draw = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const W = box.clientWidth, H = box.clientHeight;
    const cx = W / 2, cy = H / 2;
    const fronts: Record<string, number> = {};
    rings.forEach((ring, ri) => {
      const n = ring.items.length;
      const R = Math.min(W * ring.radius, H * (ring.id === "long" ? 0.8 : 0.5));
      const tilt = 0.5;
      // thumbnails shrink a little when a ring is crowded
      const crowd = Math.min(1, (2 * Math.PI * R) / n / (ring.id === "long" ? 70 : 34));
      const baseH = (ring.id === "long" ? Math.min(80, W * 0.115) : Math.min(104, W * 0.15)) * (0.7 + 0.3 * crowd);
      const h = baseH, w = h * ring.aspect;
      let best = -2, bi = 0;
      ring.items.forEach((_, i) => {
        const el = els.current[ri]?.[i];
        if (!el) return;
        const a = (i / n) * Math.PI * 2 + st.current.x * ring.dir + Math.PI / 2;
        const z = Math.sin(a);
        const x = cx + Math.cos(a) * R;
        const y = cy + z * R * tilt + (ring.id === "short" ? R * 0.12 : 0);
        const near = (z + 1) / 2;
        const isFront = z > 0.985 - Math.min(0.2, 1.5 / n);
        const s = 0.42 + near * 0.58 + (isFront ? 0.3 : 0);
        el.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px) scale(${s.toFixed(3)})`;
        el.style.width = `${w.toFixed(1)}px`;
        el.style.height = `${h.toFixed(1)}px`;
        el.style.zIndex = String(Math.round(near * 400) + (z > 0 ? 400 : 0) + (ring.id === "long" ? 1 : 0));
        el.style.opacity = (0.14 + near ** 1.6 * 0.86).toFixed(3);
        if (z > best) {
          best = z;
          bi = i;
        }
      });
      ring.items.forEach((_, i) => {
        const el = els.current[ri]?.[i];
        if (el) el.dataset.front = i === bi ? "1" : "0";
      });
      fronts[ring.id] = bi;
    });
    const next = { ring: ringOf.current, index: fronts[ringOf.current] ?? 0 };
    if (next.ring !== frontRef.current.ring || next.index !== frontRef.current.index) {
      frontRef.current = next;
      setFront(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [long, shorts]);

  const tick = useCallback(
    (now: number) => {
      const s = st.current;
      const dt = Math.min(0.032, (now - (s.last || now)) / 1000);
      s.last = now;
      if (s.reduced) {
        s.x = s.t;
        s.v = 0;
      } else {
        s.v += (120 * (s.t - s.x) - 22 * s.v) * dt;
        s.x += s.v * dt;
      }
      draw();
      if (Math.abs(s.t - s.x) > 0.0005 || Math.abs(s.v) > 0.0005) s.raf = requestAnimationFrame(tick);
      else {
        s.x = s.t;
        draw();
        s.raf = 0;
        s.last = 0;
      }
    },
    [draw],
  );
  const wake = useCallback(() => {
    if (!st.current.raf) st.current.raf = requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    st.current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ro = new ResizeObserver(() => draw());
    ro.observe(box);
    draw();
    const s = st.current;
    return () => {
      ro.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [draw]);

  /** Which ring the pointer is nearer: inside the inner ellipse means Shorts. */
  const pickRing = (px: number, py: number, W: number, H: number) => {
    if (rings.length < 2) return;
    const inner = rings.find((r) => r.id === "short")!;
    const R = Math.min(W * inner.radius, H * 0.5) * 1.25;
    const d = Math.hypot((px - W / 2) / R, (py - H / 2) / (R * 0.4 + 60));
    ringOf.current = d < 1 ? "short" : "long";
  };

  const onMove = (e: React.PointerEvent) => {
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    pickRing(px, py, r.width, r.height);
    const s = st.current;
    if (e.pointerType === "mouse") {
      // the whole width is one full turn, centred on rest
      s.t = (0.5 - px / r.width) * Math.PI * 2;
    } else if (s.drag) {
      s.t = s.drag.t - ((e.clientX - s.drag.x) / r.width) * Math.PI * 2;
    }
    wake();
  };
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") st.current.drag = { x: e.clientX, t: st.current.t };
    onMove(e);
  };
  const onUp = () => {
    st.current.drag = null;
  };
  const onLeave = (e: React.PointerEvent) => {
    st.current.drag = null;
    if (e.pointerType === "mouse") {
      st.current.t = 0;
      ringOf.current = long.length ? "long" : "short";
      wake();
    }
  };
  /** Keyboard: tabbing to a thumbnail turns its ring until it's at the front. */
  const onFocus = (ri: number, i: number) => {
    const ring = rings[ri]!;
    ringOf.current = ring.id;
    st.current.t = (-(i / ring.items.length) * Math.PI * 2) * ring.dir;
    wake();
  };

  if (!rings.length) return null;
  const ring = rings.find((r) => r.id === front.ring) ?? rings[0]!;
  const video = ring.items[front.index] ?? ring.items[0];

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-baseline justify-between gap-4 px-5 pt-5 sm:px-7">
        <span className="bl-label bl-num">
          {long.length} videos · {shorts.length} Shorts
        </span>
        <span className="bl-label hidden sm:inline" aria-hidden>
          Move across to turn
        </span>
      </div>

      <div
        ref={boxRef}
        className="bl-orbit relative flex-1 touch-pan-y select-none"
        onPointerMove={onMove}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onLeave}
      >
        <div className="bl-orbit__hub" aria-hidden>
          <SiteLogo size={72} tone="public" className="!rounded-full" />
        </div>
        {rings.map((r, ri) => (
          <div key={r.id} role="list" aria-label={r.id === "long" ? "Videos" : "Shorts"}>
            {r.items.map((v, i) => (
              <Link
                key={v.href}
                href={v.href}
                role="listitem"
                ref={(el) => {
                  (els.current[ri] ??= [])[i] = el;
                }}
                className="bl-orb"
                data-front="0"
                aria-label={v.title}
                onFocus={() => onFocus(ri, i)}
                draggable={false}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={r.id === "long" ? v.thumb.replace(/\/hqdefault\.jpg$/, "/mqdefault.jpg") : v.thumb}
                  alt=""
                  loading={i < 16 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                />
              </Link>
            ))}
          </div>
        ))}
      </div>

      <div className="flex min-h-[4.75rem] items-end px-5 pb-5 pt-3 sm:px-7 sm:pb-6" aria-live="polite">
        {video && (
          <p className="min-w-0">
            <span className="bl-label block">
              {ring.id === "long" ? "Video" : "Short"}
              {video.meta ? ` · ${video.meta}` : ""}
            </span>
            <Link href={video.href} className="bl-link line-clamp-1 text-[1.0625rem]">
              {video.title}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
