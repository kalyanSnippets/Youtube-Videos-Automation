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
 * Each video owns one slice of the stage's width (newest on the left), so the video under the
 * pointer's place is exactly the one that lands at the front. Only the ring the pointer is on turns.
 * Each ring has its own spring, running only while it moves; under reduced motion it lands at once.
 * At rest the newest video of each ring is at the front.
 */

export interface OrbitVideo {
  href: string;
  title: string;
  thumb: string;
  meta: string | null;
}

type Ring = { id: "long" | "short"; items: OrbitVideo[]; radius: number; dir: 1 | -1; aspect: number };
type Spring = { x: number; v: number; k: number };

export function ChannelOrbit({ long, shorts }: { long: OrbitVideo[]; shorts: OrbitVideo[] }) {
  const rings: Ring[] = (
    [
      { id: "short", items: shorts, radius: 0.27, dir: 1, aspect: 9 / 16 },
      { id: "long", items: long, radius: 0.43, dir: -1, aspect: 16 / 9 },
    ] as Ring[]
  ).filter((r) => r.items.length > 0);

  const boxRef = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLAnchorElement | null)[][]>([]);
  /** One spring per ring. k is the target step (which video sits at the front), x the drawn turn. */
  const springs = useRef<Spring[]>([]);
  const st = useRef({ raf: 0, last: 0, reduced: false, drag: null as null | { x: number; k: number } });
  const ringOf = useRef<"long" | "short">(long.length ? "long" : "short");
  const [front, setFront] = useState<{ ring: "long" | "short"; index: number }>({ ring: ringOf.current, index: 0 });

  const spring = (ri: number) => (springs.current[ri] ??= { x: 0, v: 0, k: 0 });
  /** The turn that puts step k of a ring exactly at the front. */
  const turnFor = (ring: Ring, k: number) => -(k / ring.items.length) * Math.PI * 2 * ring.dir;
  const mod = (k: number, n: number) => ((k % n) + n) % n;

  const draw = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const W = box.clientWidth, H = box.clientHeight;
    const cx = W / 2, cy = H / 2;
    rings.forEach((ring, ri) => {
      const n = ring.items.length;
      const sp = spring(ri);
      const R = Math.min(W * ring.radius, H * (ring.id === "long" ? 0.8 : 0.5));
      const tilt = 0.5;
      // thumbnails shrink a little when a ring is crowded
      const crowd = Math.min(1, (2 * Math.PI * R) / n / (ring.id === "long" ? 70 : 34));
      const h = (ring.id === "long" ? Math.min(112, W * 0.15) : Math.min(150, W * 0.2)) * (0.8 + 0.2 * crowd);
      const w = h * ring.aspect;
      const angle = (i: number) => (i / n) * Math.PI * 2 + sp.x * ring.dir + Math.PI / 2;
      let best = -2, bi = 0;
      for (let i = 0; i < n; i++) {
        const z = Math.sin(angle(i));
        if (z > best) {
          best = z;
          bi = i;
        }
      }
      ring.items.forEach((_, i) => {
        const el = els.current[ri]?.[i];
        if (!el) return;
        const a = angle(i);
        const z = Math.sin(a);
        const x = cx + Math.cos(a) * R;
        const y = cy + z * R * tilt + (ring.id === "short" ? R * 0.12 : 0);
        const near = (z + 1) / 2;
        const isFront = i === bi;
        const s = 0.45 + near * 0.55 + (isFront ? 0.3 : 0);
        el.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px) scale(${s.toFixed(3)})`;
        el.style.width = `${w.toFixed(1)}px`;
        el.style.height = `${h.toFixed(1)}px`;
        el.style.zIndex = String(Math.round(near * 400) + (z > 0 ? 400 : 0) + (ring.id === "long" ? 1 : 0) + (isFront ? (ring.id === ringOf.current ? 1000 : 10) : 0));
        el.style.opacity = (0.16 + near ** 1.6 * 0.84).toFixed(3);
        el.dataset.front = isFront ? "1" : "0";
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [long, shorts]);

  const tick = useCallback(
    (now: number) => {
      const s = st.current;
      const dt = Math.min(0.032, (now - (s.last || now)) / 1000);
      s.last = now;
      let moving = false;
      rings.forEach((ring, ri) => {
        const sp = spring(ri);
        const t = turnFor(ring, sp.k);
        if (s.reduced) {
          sp.x = t;
          sp.v = 0;
        } else {
          sp.v += (140 * (t - sp.x) - 24 * sp.v) * dt;
          sp.x += sp.v * dt;
        }
        if (Math.abs(t - sp.x) > 0.0005 || Math.abs(sp.v) > 0.0005) moving = true;
        else {
          sp.x = t;
          sp.v = 0;
        }
      });
      draw();
      if (moving) s.raf = requestAnimationFrame(tick);
      else {
        s.raf = 0;
        s.last = 0;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draw],
  );
  const wake = useCallback(() => {
    if (!st.current.raf) st.current.raf = requestAnimationFrame(tick);
  }, [tick]);

  /** Point a ring at step k and name that video in the caption. */
  const aim = (ri: number, k: number) => {
    const ring = rings[ri];
    if (!ring) return;
    spring(ri).k = k;
    if (ringOf.current !== ring.id) {
      ringOf.current = ring.id;
      draw();
    }
    const next = { ring: ring.id, index: mod(k, ring.items.length) };
    setFront((f) => (f.ring === next.ring && f.index === next.index ? f : next));
    wake();
  };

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

  /** Which ring the pointer is on: inside the inner ellipse means Shorts. */
  const pickRing = (px: number, py: number, W: number, H: number) => {
    if (rings.length < 2) return 0;
    const si = rings.findIndex((r) => r.id === "short");
    const inner = rings[si]!;
    const R = Math.min(W * inner.radius, H * 0.5) * 1.25;
    const d = Math.hypot((px - W / 2) / R, (py - H / 2 - R * 0.1) / (R * 0.4 + 70));
    return d < 1 ? si : 1 - si;
  };

  const onMove = (e: React.PointerEvent) => {
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const s = st.current;
    if (e.pointerType === "mouse") {
      // left edge is the newest video, right edge the oldest: each video owns its own slice of width
      const ri = pickRing(px, py, r.width, r.height);
      const n = rings[ri]!.items.length;
      aim(ri, Math.min(n - 1, Math.max(0, Math.floor((px / r.width) * n))));
    } else if (s.drag) {
      // on a phone, each finger-width of drag moves one video along
      const ri = rings.findIndex((x) => x.id === ringOf.current);
      const step = Math.max(28, r.width / rings[ri]!.items.length);
      aim(ri, s.drag.k - Math.round((e.clientX - s.drag.x) / step));
    }
  };
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") return onMove(e);
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const ri = pickRing(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    ringOf.current = rings[ri]!.id;
    st.current.drag = { x: e.clientX, k: spring(ri).k };
  };
  const onUp = () => {
    st.current.drag = null;
  };
  const onLeave = (e: React.PointerEvent) => {
    st.current.drag = null;
    if (e.pointerType === "mouse") {
      rings.forEach((_, ri) => (spring(ri).k = 0));
      const home = long.length ? "long" : "short";
      ringOf.current = home;
      draw();
      setFront({ ring: home, index: 0 });
      wake();
    }
  };
  /** Keyboard: tabbing to a thumbnail turns its ring until it's at the front. */
  const onFocus = (ri: number, i: number) => aim(ri, i);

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
              {ring.id === "long" ? "Video" : "Short"} {front.index + 1} of {ring.items.length}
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
