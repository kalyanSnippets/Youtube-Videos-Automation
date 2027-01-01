import React, { createContext, useContext, useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, Easing, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { FPS, INTER } from "./lib";
import { LOGO } from "./r42logos";

/* Amber Viewfinder kit (ref-amber-viewfinder): palette, HUD, arc type, cartridges, panels, headline. */
export const C = { lo: "#FFB066", mid: "#F88C3B", hi: "#C04800", cream: "#FFD9A8", edge: "#F0A048", mute: "#A89C90", dark: "#1A0E04" };
export const OR = `linear-gradient(135deg, ${C.lo}, ${C.mid} 45%, ${C.hi})`;
export const BIG = "'Big Shoulders R42', Impact, sans-serif";
export const BOD = "'Bodoni R42', serif";
const cl = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
export const eo = Easing.out(Easing.cubic);
export const ip = (t: number, a: number, b: number, x = 0, y = 1, e: (n: number) => number = eo) => interpolate(t, [a, b], [x, y], { ...cl, easing: e });
export const back = Easing.out(Easing.back(1.7));

/* absolute time (seconds on the cut) inside any Sequence */
export const Start = createContext(0);
export const useT = () => useContext(Start) + useCurrentFrame() / FPS;

/* fonts must be ready before arcs are measured */
export const Fonts: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ok, set] = useState(false); const [h] = useState(() => delayRender("r42 fonts"));
  useEffect(() => {
    const a = new FontFace("Big Shoulders R42", `url(${staticFile("fonts/BigShouldersDisplay-800-normal.woff2")})`, { weight: "800" });
    const b = new FontFace("Bodoni R42", `url(${staticFile("fonts/BodoniModa-500-italic.woff2")})`, { weight: "500", style: "italic" });
    Promise.all([a.load(), b.load()]).then((l) => { l.forEach((x) => (document.fonts as any).add(x)); set(true); continueRender(h); });
  }, [h]);
  return ok ? <>{children}</> : null;
};
let ctx: CanvasRenderingContext2D | null = null;
const measure = (s: string, size: number) => { ctx = ctx ?? document.createElement("canvas").getContext("2d"); ctx!.font = `800 ${size}px 'Big Shoulders R42'`; return ctx!.measureText(s).width; };

export const gradText = (bg: string): React.CSSProperties => ({ backgroundImage: bg, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" });
const SILVER = "linear-gradient(180deg, #ffffff 10%, #d9d4cf 55%, #8d8681)";

/* words bent on an arc; each word flies in from the right, blurred, when spoken */
export const Arc: React.FC<{ words: [string, number, ("o" | "box")?][]; y: number; size: number; bend?: number; cx?: number; out?: number }> = ({ words, y, size, bend = 0.1, cx = 540, out }) => {
  const t = useT(); const gap = size * 0.2;
  const ws = words.map(([w]) => [...w].map((c) => measure(c, size)));
  const wl = ws.map((a) => a.reduce((p, c) => p + c, 0)); const total = wl.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  let x = -total / 2;
  const o = out ? ip(t, out, out + 0.16, 1, 0) : 1;
  return (
    <div style={{ position: "absolute", left: cx, top: y, opacity: o, filter: o < 1 ? `blur(${(1 - o) * 18}px)` : "drop-shadow(0 10px 16px rgba(0,0,0,0.55))" }}>
      {words.map(([w, at, k], i) => {
        const p = ip(t, at - 0.06, at + 0.17), x0 = x; x += wl[i] + gap; let lx = x0;
        const mid = x0 + wl[i] / 2, ang = (mid / 540) * bend * 2;
        return (
          <div key={i} style={{ opacity: Math.min(1, p * 1.4), transform: `translate(${(1 - p) * 420}px, ${(1 - p) * 70}px) rotate(${(1 - p) * 16}deg)`, filter: p < 0.98 ? `blur(${(1 - p) * 16}px)` : undefined }}>
            {k === "box" && p > 0.9 && (
              <div style={{ position: "absolute", left: mid, top: (mid * mid / 540) * bend, width: wl[i] + 34, height: size * 1.06, transform: `translate(-50%,-50%) rotate(${ang}rad)`, background: "rgba(150,92,8,0.62)", border: "3px dashed rgba(255,226,180,0.9)" }}>
                {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b], n) => <div key={n} style={{ position: "absolute", left: `${a * 100}%`, top: `${b * 100}%`, width: 16, height: 16, margin: -8, background: "#fff", border: `3px solid ${C.mid}` }} />)}
              </div>
            )}
            {[...w].map((c, j) => {
              const cw = ws[i][j], px = lx + cw / 2; lx += cw;
              return <span key={j} style={{ position: "absolute", left: px, top: (px * px / 540) * bend, transform: `translate(-50%,-50%) rotate(${(px / 540) * bend * 2}rad)`, fontFamily: BIG, fontWeight: 800, fontSize: size, lineHeight: 1.15, whiteSpace: "pre", ...gradText(k === "o" ? OR : SILVER) }}>{c}</span>;
            })}
          </div>
        );
      })}
    </div>
  );
};

/* giant word that sits between the room and the speaker cut-out */
export const Giant: React.FC<{ w: string; at: number; out: number; y?: number; width?: number }> = ({ w, at, out, y = 300, width = 900 }) => {
  const t = useT(); const size = (100 * width) / measure(w, 100); const h = size * 0.83;
  const p = ip(t, at - 0.08, at + 0.25), q = ip(t, out - 0.02, out + 0.2, 0, 1, Easing.in(Easing.cubic)), sel = ip(t, at + 0.25, at + 0.55);
  return (
    <div style={{ position: "absolute", left: 540 - width / 2, top: y, width, height: h, opacity: Math.min(1, p * 2) * (1 - q), transform: `perspective(1400px) rotateY(${-7 + p * 2}deg) scale(${1.5 - 0.5 * p + (t - at) * 0.022 + q * 0.7})`, filter: p < 0.98 || q > 0.02 ? `blur(${(1 - p) * 20 + q * 26}px)` : undefined }}>
      <div style={{ position: "absolute", left: 0, top: -size * 0.185, fontFamily: BIG, fontWeight: 800, fontSize: size, lineHeight: 1.2, whiteSpace: "nowrap", ...gradText(OR) }}>{w}</div>
      <div style={{ position: "absolute", left: -32, top: -26, width: (width + 64) * sel, height: h + 52, border: "3px dashed rgba(255,235,210,0.85)", opacity: sel }}>
        {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b], n) => <div key={n} style={{ position: "absolute", left: `${a * 100}%`, top: `${b * 100}%`, width: 18, height: 18, margin: -9, background: "#fff", border: `4px solid ${C.mid}` }} />)}
      </div>
    </div>
  );
};

/* ---------- viewfinder ---------- */
const fmtTC = (t: number) => { const s = Math.floor(t), fr = Math.floor((t - s) * 30); const z = (n: number) => String(n).padStart(2, "0"); return `00:${z(Math.floor(s / 60))}:${z(s % 60)}:${z(fr)}`; };
export const HUD: React.FC<{ label: string; hot?: boolean }> = ({ label, hot }) => {
  const t = useT(); const c = hot ? C.mid : "#fff", b = `4px solid ${c}`, s: React.CSSProperties = { position: "absolute", width: 66, height: 66 };
  return (
    <AbsoluteFill>
      <div style={{ ...s, left: 42, top: 42, borderLeft: b, borderTop: b }} /><div style={{ ...s, right: 42, top: 42, borderRight: b, borderTop: b }} />
      <div style={{ ...s, left: 42, bottom: 42, borderLeft: b, borderBottom: b }} /><div style={{ ...s, right: 42, bottom: 42, borderRight: b, borderBottom: b }} />
      <div style={{ position: "absolute", left: 92, top: 68, fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#fff", fontVariantNumeric: "tabular-nums" }}>{fmtTC(t)}</div>
      <div style={{ position: "absolute", right: 92, top: 68, fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "rgba(255,255,255,0.72)" }}>{label}</div>
    </AbsoluteFill>
  );
};
/* curved dial; v = value under the pointer */
export const Dial: React.FC<{ v: number; text: string; step?: number; span?: number; y?: number; op?: number; lab?: (n: number) => string; min?: number; max?: number }> = ({ v, text, step = 1, span = 4, y = 1640, op = 1, lab = (n) => `${n}`, min = 0, max = 99 }) => {
  const R = 900, els: React.ReactNode[] = [];
  for (let i = Math.ceil((v - span / 2) / step * 10); i <= (v + span / 2) / step * 10; i++) {
    const n = (i * step) / 10; if (n < min - 1e-6 || n > max + 1e-6) continue; const a = ((n - v) / span) * 0.92, big = i % 10 === 0, x = 540 + Math.sin(a) * R, yy = R - Math.cos(a) * R, o = 1 - Math.abs(a) / 0.5;
    els.push(<div key={i} style={{ position: "absolute", left: x, top: yy, width: big ? 4 : 2, height: big ? 32 : 17, background: "#fff", opacity: o * (big ? 1 : 0.65), transform: `rotate(${a}rad)`, transformOrigin: "50% 0" }} />);
    if (big) els.push(<div key={`l${i}`} style={{ position: "absolute", left: x - Math.sin(a) * 62, top: yy + Math.cos(a) * 62, transform: `translate(-50%,-50%) rotate(${a}rad)`, fontFamily: INTER, fontWeight: 600, fontSize: 28, color: "#fff", opacity: o }}>{lab(n)}</div>);
  }
  return <div style={{ position: "absolute", left: 0, top: y, opacity: op }}>{els}
    <div style={{ position: "absolute", left: 540, top: -62, transform: "translate(-50%,-50%)", fontFamily: INTER, fontWeight: 700, fontSize: 42, color: C.mid, whiteSpace: "nowrap" }}>{text}</div>
    <div style={{ position: "absolute", left: 528, top: -30, borderLeft: "12px solid transparent", borderRight: "12px solid transparent", borderTop: `18px solid ${C.mid}` }} /></div>;
};
/* straight ruler with named stops; p = 0..1 */
export const Ruler: React.FC<{ stops: string[]; p: number; y?: number; op?: number }> = ({ stops, p, y = 1700, op = 1 }) => {
  const N = (stops.length - 1) * 12;
  return <div style={{ position: "absolute", left: 140, top: y, width: 800, opacity: op }}>
    {Array.from({ length: N + 1 }, (_, i) => <div key={i} style={{ position: "absolute", left: (800 * i) / N, top: i % 12 ? 14 : 0, width: i % 12 ? 2 : 4, height: i % 12 ? 18 : 32, background: i / N <= p ? C.mid : "rgba(255,255,255,0.75)" }} />)}
    {stops.map((s, i) => { const on = Math.abs(i / (stops.length - 1) - p) < 0.06; return <div key={s} style={{ position: "absolute", left: (800 * i) / (stops.length - 1), top: 62, transform: "translate(-50%,-50%)", fontFamily: INTER, fontWeight: 700, fontSize: 30, color: on ? C.mid : "rgba(255,255,255,0.75)", whiteSpace: "nowrap" }}>{s}</div>; })}
    <div style={{ position: "absolute", left: 800 * p - 10, top: -32, borderLeft: "12px solid transparent", borderRight: "12px solid transparent", borderTop: `18px solid ${C.mid}` }} /></div>;
};

/* ---------- cartridge (our own pixel art) ---------- */
const PX: Record<string, string[]> = {
  page: ["00111100", "01111110", "01111110", "00111100", "00000000", "01111110", "11111111", "11111111"],
  play: ["01100000", "01111000", "01111110", "01111111", "01111110", "01111000", "01100000", "00000000"],
  cart: ["11000000", "01111111", "01011010", "01011010", "01111110", "01000000", "01111110", "00100100"],
  pack: ["00011000", "01111110", "11011011", "11111111", "11011011", "11011011", "11111111", "00000000"],
};
export const Cart: React.FC<{ icon: string; size?: number; ry?: number; rx?: number; tone?: number }> = ({ icon, size = 220, ry = 0, rx = 0, tone = 0 }) => {
  const g = [["#FFE0AE", "#C79A62", "#8C6334"], ["#FFA44D", "#D9601A", "#8A3406"], ["#FFC24A", "#E08A14", "#8F4E05"]][tone], d = "M10 0H82L100 18V86H10Q0 86 0 76V10Q0 0 10 0Z", L = 9, th = size * 0.13;
  const side = Math.abs(ry % 360) > 90 && Math.abs(ry % 360) < 270;
  return (
    <div style={{ width: size, height: size, transformStyle: "preserve-3d", transform: `perspective(1100px) rotateX(${rx}deg) rotateY(${ry}deg)` }}>
      {Array.from({ length: L }, (_, i) => {
        const front = side ? i === 0 : i === L - 1;
        return <svg key={i} viewBox="0 0 100 100" style={{ position: "absolute", inset: 0, transform: `translateZ(${(i / (L - 1) - 0.5) * th}px)` }}>
          <defs><linearGradient id={`c${tone}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={g[0]} /><stop offset="1" stopColor={g[1]} /></linearGradient></defs>
          {Array.from({ length: 8 }, (_, k) => <rect key={k} x={16 + k * 9} y={84} width={5} height={14} fill={front ? g[0] : g[2]} />)}
          <path d={d} fill={front ? `url(#c${tone})` : g[2]} />
          {front && !side && <><rect x={14} y={16} width={72} height={60} rx={6} fill="#1A0B02" />{Array.from({ length: 8 }, (_, k) => <rect key={k} x={18 + k * 7.6} y={6} width={4} height={4} fill={g[2]} opacity={0.7} />)}
            {PX[icon].flatMap((r, y) => [...r].map((c, x) => c === "1" ? <rect key={`${x}${y}`} x={28 + x * 5.6} y={24 + y * 5.6} width={5.7} height={5.7} fill="#FFB53D" /> : null))}</>}
        </svg>;
      })}
    </div>
  );
};

/* ---------- panels ---------- */
export const Logo: React.FC<{ n: string; s: number; c?: string }> = ({ n, s, c = C.dark }) => <svg viewBox="0 0 24 24" width={s} height={s} style={{ display: "block" }}><path d={LOGO[n]} fill={c} /></svg>;
export const Tile: React.FC<{ n?: string; s?: number; children?: React.ReactNode }> = ({ n, s = 76, children }) => <div style={{ width: s, height: s, borderRadius: s * 0.24, flex: "none", background: `linear-gradient(160deg, ${C.lo}, #DE7F22)`, display: "grid", placeItems: "center", boxShadow: "inset 0 2px 0 rgba(255,255,255,0.35)" }}>{n ? <Logo n={n} s={s * 0.56} /> : children}</div>;
export const Panel: React.FC<{ x?: number; y: number; w?: number; h: number; on?: number; at?: number; r?: number; pad?: boolean; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x = 110, y, w = 860, h, on = 0, at = -1, r = 34, children, style }) => {
  const t = useT(); const p = at < 0 ? 1 : ip(t, at, at + 0.3);
  return <div style={{ position: "absolute", left: x, top: y + (1 - p) * 60, width: w, height: h, opacity: p, filter: p < 0.98 ? `blur(${(1 - p) * 12}px)` : undefined, borderRadius: r, background: "linear-gradient(165deg, #43301C, #2B1D0F 55%, #20150A)", border: `2px solid rgba(240,160,72,${0.22 + on * 0.78})`, boxShadow: `0 0 ${60 * on}px rgba(248,140,59,${0.42 * on}), 0 30px 60px rgba(0,0,0,0.5)`, ...style }}>{children}</div>;
};
export const Tx: React.FC<{ s?: number; w?: number; c?: string; style?: React.CSSProperties; children: React.ReactNode }> = ({ s = 32, w = 600, c = "#fff", style, children }) => <div style={{ fontFamily: INTER, fontWeight: w, fontSize: s, color: c, lineHeight: 1.25, letterSpacing: -0.3, whiteSpace: "nowrap", ...style }}>{children}</div>;
export const Tick: React.FC<{ at: number; s?: number; no?: boolean }> = ({ at, s = 46, no }) => { const t = useT(); const p = ip(t, at, at + 0.25, 0, 1, back); return <div style={{ width: s, height: s, flex: "none", borderRadius: "50%", background: no ? "#5B4A3A" : `linear-gradient(160deg, ${C.lo}, ${C.mid})`, display: "grid", placeItems: "center", transform: `scale(${Math.max(0, p)})` }}><svg viewBox="0 0 24 24" width={s * 0.6} height={s * 0.6} fill="none" stroke={no ? "#fff" : C.dark} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"><path d={no ? "M6 6L18 18M18 6L6 18" : "M5 12.5L10 17.5L19 7"} /></svg></div>; };
export const Tag: React.FC<{ x: number; y: number; at: number; children: React.ReactNode; out?: number; dim?: boolean; s?: number }> = ({ x, y, at, children, out, dim, s = 32 }) => { const t = useT(); const p = ip(t, at, at + 0.24, 0, 1, back), o = out ? ip(t, out, out + 0.15, 1, 0) : 1; return <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${Math.max(0, p)})`, opacity: o, padding: "12px 28px", borderRadius: 99, background: dim ? "#57422C" : `linear-gradient(160deg, ${C.lo}, ${C.mid})`, boxShadow: dim ? undefined : "0 0 34px rgba(248,140,59,0.45)", fontFamily: INTER, fontWeight: 700, fontSize: s, color: dim ? C.cream : C.dark, whiteSpace: "nowrap" }}>{children}</div>; };
/* path = [time, x, y][]; clicks squash the pointer */
export const Cursor: React.FC<{ path: [number, number, number][]; clicks?: number[]; who?: string; from?: number; to?: number }> = ({ path, clicks = [], who = "Claude", from = -1, to = 999 }) => {
  const t = useT(); if (t < from || t > to) return null; const ts = path.map((p) => p[0]), io = { ...cl, easing: Easing.inOut(Easing.cubic) };
  const x = interpolate(t, ts, path.map((p) => p[1]), io), y = interpolate(t, ts, path.map((p) => p[2]), io);
  const k = Math.max(0, ...clicks.map((c) => 1 - Math.abs(t - c) / 0.1)); const ai = who === "Claude";
  return <div style={{ position: "absolute", left: x, top: y, transform: `scale(${1 - 0.18 * k})`, transformOrigin: "0 0", filter: "drop-shadow(0 8px 12px rgba(0,0,0,0.5))" }}>
    <svg width={56} height={62} viewBox="0 0 28 31"><path d="M2 2L25 13L14.5 16.5L10 27Z" fill={ai ? C.mid : "#fff"} stroke={ai ? "#fff" : C.dark} strokeWidth={2} strokeLinejoin="round" /></svg>
    <div style={{ position: "absolute", left: 40, top: 48, padding: "6px 18px", borderRadius: 99, background: ai ? C.mid : "#fff", fontFamily: INTER, fontWeight: 700, fontSize: 26, color: C.dark, whiteSpace: "nowrap" }}>{who}</div></div>;
};
export const Vid: React.FC<{ id: number; from?: number; style?: React.CSSProperties }> = ({ id, from = 0, style }) => <OffthreadVideo src={staticFile(`b/r42/${id}.mp4`)} muted startFrom={Math.round(from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "sepia(0.35) saturate(0.95) brightness(0.85) contrast(1.08)", ...style }} />;

/* ---------- headline = captions ---------- */
export type HL = { a: number; b: number; eye: string; l1: [string, number][]; l2: [string, number][] };
export const Headline: React.FC<{ h: HL }> = ({ h }) => {
  const t = useT(); if (t < h.a || t >= h.b) return null;
  const word = ([w, at]: [string, number], i: number) => { const p = ip(t, at - 0.07, at + 0.14); return <span key={i} style={{ opacity: p, filter: p < 0.98 ? `blur(${(1 - p) * 14}px)` : undefined, marginRight: "0.24em" }}>{w}</span>; };
  const last = (h.l2.length ? h.l2 : h.l1).slice(-1)[0][1], u = ip(t, last + 0.1, last + 0.5), o = ip(t, h.b - 0.12, h.b, 1, 0);
  return <div style={{ position: "absolute", left: 0, top: 236, width: 1080, textAlign: "center", opacity: o }}>
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 22, opacity: ip(t, h.a, h.a + 0.15) }}><div style={{ width: 52, height: 2, background: "#7c6e60" }} /><Tx s={24} w={600} c={C.mute} style={{ letterSpacing: 4.4 }}>{h.eye.toUpperCase()}</Tx><div style={{ width: 52, height: 2, background: "#7c6e60" }} /></div>
    <div style={{ marginTop: 10, height: 88, fontFamily: INTER, fontWeight: 700, fontSize: 74, lineHeight: "88px", letterSpacing: -3, color: "#fff", whiteSpace: "nowrap", paddingLeft: "0.24em" }}>{h.l1.map(word)}</div>
    <div style={{ height: 112, fontFamily: BOD, fontStyle: "italic", fontWeight: 500, fontSize: 92, lineHeight: "108px", color: C.cream, textShadow: "0 0 26px rgba(248,140,59,0.6)", whiteSpace: "nowrap", paddingLeft: "0.24em" }}>{h.l2.map(word)}</div>
    <div style={{ margin: "8px auto 0", width: 380 * u, height: 4, borderRadius: 4, background: `linear-gradient(90deg, transparent, ${C.lo}, transparent)`, boxShadow: `0 0 18px ${C.mid}` }} />
  </div>;
};
export const Stage: React.FC = () => { const t = useT(); return <AbsoluteFill style={{ background: "#000" }}>
  <AbsoluteFill style={{ background: "linear-gradient(180deg, #150201, #000 24%)" }} />
  <AbsoluteFill style={{ background: `radial-gradient(620px 640px at 540px 900px, rgba(92,46,8,${0.5 + Math.sin(t * 1.3) * 0.08}), transparent)` }} />
  <AbsoluteFill style={{ background: "radial-gradient(760px 820px at 1080px 1920px, rgba(112,14,0,0.62), transparent)" }} /></AbsoluteFill>; };
