import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r35_words.json";
import face from "../public/r/r35_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 35: 3 new Claude features (usernames, Home Screen widgets, dictation / Quick write). v2: hard switches between full-screen face
   and full-screen animated UI demos (recreations of the Help Center steps), mystery cards, real widget image from the changelog.
   Plan notes from the Help Center: profiles and widgets need Pro/Max/Ultra; Quick write works on Free. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r35_aroll.mp4";
const MATTE = "r/r35_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R35_FRAMES = Math.ceil(END * FPS);
const CREAM = "#F1EDE5", INK = "#16181D", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
const SERIF = "'Playfair Display', serif";
const B = (n: string) => staticFile(`b/r35/${n}`);
const L = (abs: number, a: number) => f(abs) - f(a);
const backE = Easing.out(Easing.back(1.5));
const pop = (frame: number, at: number, d = 8) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const fadeIn = (frame: number, at: number, d = 6) => interpolate(frame - at, [0, d], [0, 1], clamp);

/* ---------- speaker placement ---------- */
const smooth = (arr: number[], t: number) => {
  const i = Math.max(0, FT.t.findIndex((x) => x > t) - 1); let s = 0, n = 0;
  for (let k = Math.max(0, i - 3); k <= Math.min(arr.length - 1, i + 3); k++) { s += arr[k]; n++; }
  return s / n;
};
const CARD = { x: 40, y: 1010, w: 1000, h: 870, r: 48 };
const SC = 0.98;
const placement = (t: number) => {
  const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  return { left: (1080 - 1080 * SC) / 2, top: CARD.y - 170 - hairTop * SC };
};

/* ---------- shared look ---------- */
const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: CREAM }}>
    <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(22,24,29,0.09) 1.6px, transparent 1.6px)", backgroundSize: "36px 36px", backgroundPosition: "18px 18px" }} />
    {children}
  </AbsoluteFill>
);
const Card: React.FC<{ x: number; y: number; w: number; h?: number; at?: number; children?: React.ReactNode; dark?: boolean; style?: React.CSSProperties }> = ({ x, y, w, h, at = 0, children, dark, style }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at);
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 28, background: dark ? "#15171C" : "#FFFFFF", boxShadow: "0 24px 50px rgba(40,30,20,0.16), 0 4px 10px rgba(40,30,20,0.08)", transform: `scale(${0.92 + 0.08 * k})`, opacity: Math.min(1, k * 1.5), overflow: "hidden", ...style }}>{children}</div>;
};
const MacBar: React.FC<{ title: string; dark?: boolean }> = ({ title, dark = true }) => (
  <div style={{ height: 54, display: "flex", alignItems: "center", gap: 12, padding: "0 22px", background: dark ? "#1E2027" : "#F3F1EC", borderBottom: `1px solid ${dark ? "#2A2D35" : "#E4E0D8"}` }}>
    {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 16, height: 16, borderRadius: 99, background: c }} />)}
    <div style={{ marginLeft: 12, fontFamily: MONO, fontWeight: 500, fontSize: 24, color: dark ? "#8C919C" : "#6B6F78" }}>{title}</div>
  </div>
);
const Serif: React.FC<{ at: number; x?: number; y: number; size?: number; color?: string; children: React.ReactNode; center?: boolean }> = ({ at, x = 0, y, size = 120, color = INK, children, center = true }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 9);
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: center ? 0 : x, right: center ? 0 : undefined, top: y, textAlign: center ? "center" : "left", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: size, lineHeight: 1.0, letterSpacing: -2, color, opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 30}px) scale(${0.9 + 0.1 * k})`, textShadow: color === "#fff" ? "0 6px 24px rgba(0,0,0,0.55)" : undefined }}>{children}</div>;
};
const Pill: React.FC<{ at: number; bg?: string; color?: string; children: React.ReactNode; size?: number }> = ({ at, bg = INK, color = "#fff", children, size = 34 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at);
  if (frame < at) return null;
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 24px", borderRadius: 999, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: "0 10px 24px rgba(40,30,20,0.15)", transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5), whiteSpace: "nowrap" }}>{children}</div>;
};
const Row: React.FC<{ y: number; children: React.ReactNode; gap?: number }> = ({ y, children, gap = 16 }) => <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", gap }}>{children}</div>;

/* ---------- our pixel mascot (original design) ---------- */
const PAL: Record<string, string> = { k: "#1B1D22", y: GOLD, Y: "#B98A22", s: "#8FA3B8", S: "#62758A", m: "#5CF2C8", w: "#FFFFFF", o: OR, b: "#9C6B3C", g: "#C9CED6" };
const BOT = ["...kkkkkk...", "..kyyyyyyk..", ".kyyyYYyyyk.", "kkkkkkkkkkkk", ".kssssssssk.", ".ksmmssmmsk.", ".ksmmssmmsk.", ".kssssssssk.", "..kkkkkkkk..", ".kSssssssSk.", "kSsskyykssSk", ".kSssssssSk.", "..kk....kk.."];
const PROPS: Record<string, string[]> = {
  pick: ["..kkkkk", ".kgggggk", "kgk.b.kgk", "k...b...k", "....b....", "....b....", "....b...."],
  glass: [".kkkk..", "kwwwwk.", "kwwwwk.", "kwwwwk.", ".kkkkb.", ".....bb", "......b"],
  key: ["..kkk....", ".kyyyk...", ".ky.yk...", ".kyyykkkkk", "..kkk.yky", "......yky"],
  star: ["....y....", "...yyy...", "yyyyyyyyy", ".yyyyyyy.", "..yyyyy..", ".yy...yy.", "yy.....yy"],
};
const Grid: React.FC<{ rows: string[]; px: number }> = ({ rows, px }) => (
  <svg width={Math.max(...rows.map((r) => r.length)) * px} height={rows.length * px} style={{ display: "block" }}>
    {rows.flatMap((r, y) => [...r].map((c, x) => (PAL[c] ? <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px} height={px} fill={PAL[c]} /> : null)))}
  </svg>
);
const Mascot: React.FC<{ x: number; y: number; prop?: keyof typeof PROPS; at?: number; px?: number }> = ({ x, y, prop, at = 0, px = 11 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const hop = Math.floor((frame - at) / 8) % 2 ? -px : 0; const k = pop(frame, at, 8);
  return (
    <div style={{ position: "absolute", left: x, top: y + hop + (1 - k) * 40, display: "flex", alignItems: "flex-end", gap: px, opacity: k, filter: "drop-shadow(0 8px 0 rgba(40,30,20,0.12))" }}>
      <Grid rows={BOT} px={px} />
      {prop && <div style={{ marginBottom: px * 4, transform: `rotate(${Math.sin(frame / 5) * 8}deg)` }}><Grid rows={PROPS[prop]} px={px} /></div>}
    </div>
  );
};
const Burst: React.FC<{ x: number; y: number; at: number; items?: string[]; n?: number; dist?: number }> = ({ x, y, at, items = ["✨", "⭐"], n = 10, dist = 190 }) => {
  const frame = useCurrentFrame(); const u = (frame - at) / 22; if (u < 0 || u > 1) return null;
  const e = 1 - Math.pow(1 - u, 3);
  return <>{Array.from({ length: n }, (_, i) => { const ang = (i / n) * Math.PI * 2 + 0.3; return <div key={i} style={{ position: "absolute", left: x + Math.cos(ang) * dist * e - 20, top: y + Math.sin(ang) * dist * e - 20, fontSize: 40, opacity: 1 - u * u, transform: `scale(${1.2 - 0.6 * u})` }}>{items[i % items.length]}</div>; })}</>;
};

/* ---------- real-screen card: a 1920x1200 capture with zoom keys and highlight boxes in capture pixels ---------- */
type Key = [number, number, number, number]; // [abs time, scale (1 = fit width), centre x, centre y] in capture px
type Box = { at: number; x: number; y: number; w: number; h: number; c?: string; label?: string; below?: boolean };
const SW = 1920, SH = 1200;
const Screen: React.FC<{ a: number; src: string; video?: boolean; from?: number; url: string; keys: Key[]; boxes?: Box[]; x?: number; y?: number; w?: number; h?: number; at?: number }> = ({ a, src, video, from = 0, url, keys, boxes = [], x = 40, y = 210, w = 1000, h = 600, at = 0 }) => {
  const frame = useCurrentFrame(); const t = a + frame / FPS;
  const ts = keys.map((k) => k[0]);
  const ease = { ...clamp, easing: Easing.inOut(Easing.cubic) };
  const val = (i: number) => (keys.length === 1 ? keys[0][i] : interpolate(t, ts, keys.map((k) => k[i]), ease));
  const vh = h - 54; const base = w / SW; const s = base * val(1);
  const cx = val(2), cy = val(3);
  const left = w / 2 - cx * s, top = vh / 2 - cy * s;
  return (
    <Card x={x} y={y} w={w} h={h} at={at}>
      <MacBar title={url} dark={false} />
      <div style={{ position: "relative", width: w, height: vh, overflow: "hidden", background: "#fff" }}>
        <div style={{ position: "absolute", left, top, width: SW * s, height: SH * s }}>
          {video ? <OffthreadVideo src={B(src)} muted startFrom={Math.round(from * FPS)} style={{ width: "100%", height: "100%" }} /> : <Img src={B(src)} style={{ width: "100%", height: "100%" }} />}
          {boxes.map((b, i) => { const k = interpolate(t - b.at, [0, 0.3], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) }); if (k <= 0) return null; const c = b.c ?? OR; return (
            <div key={i} style={{ position: "absolute", left: b.x * s - 8, top: b.y * s - 6, width: (b.w * s + 16) * k, height: b.h * s + 12, border: `5px solid ${c}`, borderRadius: 12, background: `${c}22`, boxShadow: `0 0 0 4px ${c}22` }}>
              {b.label && <div style={{ position: "absolute", left: -5, top: b.below ? b.h * s + 20 : -50, opacity: k, background: c, color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 26, padding: "6px 14px", borderRadius: 10, whiteSpace: "nowrap" }}>{b.label}</div>}
            </div>); })}
        </div>
      </div>
    </Card>
  );
};
/* stock clip in a card */
const Clip: React.FC<{ src: string; from?: number; x?: number; y?: number; w?: number; h?: number; pos?: string; zoom?: [number, number] }> = ({ src, from = 0, x = 40, y = 210, w = 1000, h = 600, pos = "50% 50%", zoom = [1.0, 1.08] }) => {
  const frame = useCurrentFrame(); const z = interpolate(frame, [0, 200], zoom, clamp);
  return <Card x={x} y={y} w={w} h={h}><OffthreadVideo src={B(src)} muted startFrom={Math.round(from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, transform: `scale(${z})` }} /></Card>;
};
const Credit: React.FC<{ children: React.ReactNode; y?: number }> = ({ children }) => (
  <div style={{ position: "absolute", left: 56, top: 766, fontFamily: INTER, fontWeight: 700, fontSize: 21, color: "#4A4E57", background: "rgba(255,255,255,0.9)", borderRadius: 999, padding: "6px 14px", boxShadow: "0 4px 12px rgba(0,0,0,0.12)" }}>{children}</div>
);

/* ---------- v2 demo kit: everything in absolute reel seconds ---------- */
const useT = (a: number) => a + useCurrentFrame() / FPS;
const ap = (t: number, t0: number, d = 0.28) => interpolate(t - t0, [0, d], [0, 1], { ...clamp, easing: backE });
const lin = (t: number, t0: number, t1: number) => interpolate(t, [t0, t1], [0, 1], clamp);
const eio = (t: number, t0: number, t1: number) => interpolate(t, [t0, t1], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
const typed = (s: string, t: number, t0: number, t1: number) => s.slice(0, Math.round(s.length * lin(t, t0, t1)));
const Caret: React.FC<{ t: number; c?: string }> = ({ t, c = OR }) => <span style={{ color: c, opacity: Math.floor(t * 4) % 2 ? 1 : 0, fontWeight: 400 }}>|</span>;
const CL = "#FAF9F5", SIDE = "#F0EEE6", LINE = "#E3DFD5", GREY = "#6B6F78";

type P = [number, number, number];
const Cursor: React.FC<{ t: number; path: P[]; clicks?: number[]; hide?: number }> = ({ t, path, clicks = [], hide = 1e9 }) => {
  if (t < path[0][0] || t >= hide) return null;
  const ts = path.map((p) => p[0]); const e = { ...clamp, easing: Easing.inOut(Easing.cubic) };
  const x = path.length > 1 ? interpolate(t, ts, path.map((p) => p[1]), e) : path[0][1];
  const y = path.length > 1 ? interpolate(t, ts, path.map((p) => p[2]), e) : path[0][2];
  const c = clicks.find((c) => t >= c && t < c + 0.45); const press = clicks.some((c) => t >= c && t < c + 0.12);
  return (
    <>
      {c !== undefined && <div style={{ position: "absolute", left: x - 40, top: y - 40, width: 80, height: 80, borderRadius: 99, border: `5px solid ${OR}`, opacity: 1 - (t - c) / 0.45, transform: `scale(${0.4 + ((t - c) / 0.45) * 1.2})`, zIndex: 60 }} />}
      <svg style={{ position: "absolute", left: x - 6, top: y - 4, zIndex: 61, transform: `scale(${press ? 0.85 : 1})`, filter: "drop-shadow(0 4px 6px rgba(0,0,0,.35))" }} width={46} height={58} viewBox="0 0 22 28"><path d="M2 2 L2 22 L7.5 17 L11 25.5 L14.5 24 L11 15.8 L18.5 15.8 Z" fill="#fff" stroke="#111" strokeWidth="1.6" strokeLinejoin="round" /></svg>
    </>
  );
};
const Tap: React.FC<{ t: number; at: number; x: number; y: number; hold?: number }> = ({ t, at, x, y, hold = 0 }) => {
  const u = t - at; if (u < 0 || u > hold + 0.5) return null;
  const fill = hold ? Math.min(1, u / hold) : 1; const out = u > hold ? (u - hold) / 0.5 : 0;
  return (
    <div style={{ position: "absolute", left: x - 50, top: y - 50, width: 100, height: 100, zIndex: 60, opacity: 1 - out }}>
      <div style={{ position: "absolute", inset: 22, borderRadius: 99, background: "rgba(255,255,255,0.75)", border: "4px solid rgba(22,24,29,0.5)" }} />
      {hold > 0 && <svg width={100} height={100} style={{ position: "absolute", inset: 0 }}><circle cx={50} cy={50} r={44} fill="none" stroke={OR} strokeWidth={7} strokeDasharray={`${fill * 276} 276`} transform="rotate(-90 50 50)" strokeLinecap="round" /></svg>}
      {out > 0 && <div style={{ position: "absolute", inset: 0, borderRadius: 99, border: `5px solid ${OR}`, transform: `scale(${1 + out})`, opacity: 1 - out }} />}
    </div>
  );
};
const Toggle: React.FC<{ k: number; s?: number }> = ({ k, s = 1 }) => (
  <div style={{ width: 96 * s, height: 56 * s, borderRadius: 99, background: k > 0.5 ? MINT : "#C9CCD3", position: "relative", flexShrink: 0 }}>
    <div style={{ position: "absolute", top: 5 * s, left: (5 + 40 * k) * s, width: 46 * s, height: 46 * s, borderRadius: 99, background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,.25)" }} />
  </div>
);
const Win: React.FC<{ t: number; at: number; x: number; y: number; w: number; h: number; title: string; children?: React.ReactNode; bg?: string }> = ({ t, at, x, y, w, h, title, children, bg = CL }) => {
  const k = ap(t, at, 0.35); if (t < at) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 26, overflow: "hidden", background: bg, boxShadow: "0 30px 70px rgba(40,30,20,0.22), 0 4px 12px rgba(40,30,20,0.08)", transform: `translateY(${(1 - k) * 60}px) scale(${0.94 + 0.06 * k})`, opacity: Math.min(1, k * 1.5) }}>
      <MacBar title={title} dark={false} />
      <div style={{ position: "relative", width: w, height: h - 54, overflow: "hidden" }}>{children}</div>
    </div>
  );
};
const Title: React.FC<{ t: number; items: [number, React.ReactNode][]; y?: number; size?: number; color?: string }> = ({ t, items, y = 92, size = 72, color = INK }) => {
  let i = -1; items.forEach((it, j) => { if (t >= it[0]) i = j; }); if (i < 0) return null;
  const k = ap(t, items[i][0], 0.3);
  return <div style={{ position: "absolute", left: 30, right: 30, top: y, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: size, lineHeight: 1.05, letterSpacing: -1.5, color, opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 24}px) scale(${0.92 + 0.08 * k})` }}>{items[i][1]}</div>;
};
const Chip: React.FC<{ t: number; at: number; x?: number; y: number; bg?: string; color?: string; size?: number; children: React.ReactNode; until?: number }> = ({ t, at, x, y, bg = INK, color = "#fff", size = 28, children, until = 1e9 }) => {
  if (t < at || t >= until) return null; const k = ap(t, at);
  const box = <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "10px 22px", borderRadius: 999, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: "0 10px 24px rgba(40,30,20,0.18)", transform: `scale(${0.8 + 0.2 * k})`, opacity: Math.min(1, k * 1.5), whiteSpace: "nowrap" }}>{children}</div>;
  return x === undefined ? <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", zIndex: 40 }}>{box}</div> : <div style={{ position: "absolute", left: x, top: y, zIndex: 40 }}>{box}</div>;
};
const Plan: React.FC<{ t: number; at: number; y?: number; free?: boolean }> = ({ t, at, y = 190, free }) => <Chip t={t} at={at} y={y} bg={free ? MINT : "#fff"} color={free ? "#fff" : INK} size={26}>{free ? "✓ works on the FREE plan" : "needs Pro · Max · Ultra"}</Chip>;
const DemoTag: React.FC<{ y: number; text?: string }> = ({ y, text = "demo recreation · steps from the Claude Help Center" }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 21, color: "#8A8E97" }}>{text}</div>
);
const Logo: React.FC<{ src: string; c: string; s: number }> = ({ src, c, s }) => <div style={{ width: s, height: s, background: c, WebkitMaskImage: `url(${B(src)})`, maskImage: `url(${B(src)})`, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center", flexShrink: 0 }} />;
const Bar: React.FC<{ w: number; c?: string; h?: number }> = ({ w, c = "#DCD8CE", h = 16 }) => <div style={{ width: w, height: h, borderRadius: 99, background: c }} />;

/* ---------- chapter pill: only features already reached are named ---------- */
const CH: [string, number, number][] = [["Usernames", 15.78, 42.9], ["Widgets", 44.22, 61.15], ["Dictation", 63.56, 92.3]];
const ChapterBar: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t < 14.7 || t >= 92.3) return null;
  const k = interpolate(t, [14.7, 15.0], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 18, display: "flex", justifyContent: "center", opacity: k, zIndex: 70 }}>
      <div style={{ display: "flex", gap: 6, padding: 7, borderRadius: 999, background: "rgba(22,24,29,0.92)", boxShadow: "0 10px 26px rgba(0,0,0,0.25)" }}>
        {CH.map(([n, a, b], i) => { const named = t >= a, on = named && t < b, done = t >= b; const fill = on ? interpolate(t, [a, b], [0, 1], clamp) : done ? 1 : 0; return (
          <div key={n} style={{ position: "relative", overflow: "hidden", borderRadius: 999, padding: "7px 18px", background: on ? "#2A2D35" : "transparent", fontFamily: INTER, fontWeight: 800, fontSize: 24, color: on ? "#fff" : done ? MINT : "#8C919C" }}>
            {on && <div style={{ position: "absolute", left: 0, bottom: 0, height: 5, width: `${fill * 100}%`, background: OR }} />}
            {done ? "✓" : `${i + 1}`} {named ? n : "🔒 ???"}
          </div>); })}
      </div>
    </div>
  );
};

/* ---------- mystery cards (nothing revealed up front) ---------- */
const MCard: React.FC<{ t: number; at: number; x: number; y: number; w: number; h: number; num: string; flip?: number; name?: string; icon?: string; hl?: boolean; is?: number }> = ({ t, at, x, y, w, h, num, flip = 1e9, name, icon, hl, is = 0.34 }) => {
  if (t < at) return null; const k = ap(t, at, 0.3);
  const r = interpolate(t, [flip, flip + 0.4], [0, 180], { ...clamp, easing: Easing.inOut(Easing.cubic) }); const back = r > 90;
  const glow = hl ? 0.5 + 0.5 * Math.sin(t * 6) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: `scale(${0.85 + 0.15 * k}) perspective(1400px) rotateY(${back ? r - 180 : r}deg)`, opacity: Math.min(1, k * 1.5) }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 34, background: back ? "#fff" : INK, border: hl ? `6px solid ${OR}` : "none", boxShadow: `0 24px 50px rgba(40,30,20,0.2)${hl ? `, 0 0 ${30 + 30 * glow}px ${OR}` : ""}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: w * 0.1, color: back ? "#8C919C" : "#6B7280" }}>{num}</div>
        {back ? <><div style={{ fontSize: w * is, lineHeight: 1 }}>{icon}</div><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: w * (is < 0.3 ? 0.09 : 0.12), color: INK, textAlign: "center", padding: "0 20px", lineHeight: 1.1 }}>{name}</div></>
          : <><div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: w * 0.5, color: hl ? OR : "#fff", lineHeight: 1 }}>?</div><div style={{ fontSize: w * 0.12 }}>🔒</div></>}
      </div>
    </div>
  );
};
const Mystery: React.FC = () => {
  const a = 10.4; const t = useT(a);
  return (
    <Stage>
      <Title t={t} items={[[10.5, <>how to set up <span style={{ color: OR }}>each one</span></>]]} y={230} size={92} />
      <MCard t={t} at={10.9} x={60} y={520} w={300} h={420} num="01" />
      <MCard t={t} at={11.2} x={390} y={520} w={300} h={420} num="02" />
      <MCard t={t} at={11.5} x={720} y={520} w={300} h={420} num="03" hl={t >= 12.6} />
      <Chip t={t} at={12.92} x={700} y={448} bg={OR}>🏆 best one · FREE</Chip>
      <Title t={t} items={[[13.86, <>stay till the end 👀</>]]} y={1030} size={88} />
      <Mascot x={470} y={1200} prop="key" at={L(11.6, a)} px={9} />
    </Stage>
  );
};
const Unlock: React.FC<{ a: number; t: number; t0: number; flip: number; t1: number; num: string; name: string; icon: string }> = ({ a, t, t0, flip, t1, num, name, icon }) => {
  if (t >= t1 + 0.3) return null; const out = lin(t, t1, t1 + 0.3);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - out, transform: `scale(${1 - 0.1 * out})`, zIndex: 30 }}>
      <MCard t={t} at={t0} x={240} y={420} w={600} h={760} num={num} flip={flip} name={name} icon={icon} />
      {t >= flip + 0.35 && <Burst x={540} y={800} at={L(flip + 0.35, a)} />}
    </div>
  );
};

/* ---------- 1 · usernames: the public page ---------- */
const ARTS: [string, string, string][] = [["📊", "Budget tracker", "#DDE8FF"], ["🎮", "Word game", "#FFE3D6"], ["✅", "Habit app", "#D8F3E6"], ["🍳", "Recipe finder", "#FFF1C9"]];
const ProfileDemo: React.FC = () => {
  const a = 14.7; const t = useT(a); const frame = useCurrentFrame();
  const url1 = "claude.ai", url2 = "/u/", url3 = "your-username";
  const url = typed(url1, t, 19.6, 19.9) + (t >= 20.36 ? url2 : "") + typed(url3, t, 20.72, 21.2);
  const loaded = t >= 21.5; const wy = 330;
  const hover = t >= 26.4; const copied = t >= 27.0;
  return (
    <Stage>
      <Unlock a={a} t={t} t0={14.75} flip={15.7} t1={17.0} num="01" name="Claude usernames" icon="🪪" />
      {t >= 17.0 && <>
        <Title t={t} items={[[17.0, <>your own <span style={{ color: OR }}>public page</span></>], [22.8, <>show off what you <span style={{ color: OR }}>built</span></>], [25.5, <>people can <span style={{ color: OR }}>copy</span> it</>]]} />
        <Plan t={t} at={17.2} y={196} />
        <Win t={t} at={17.0} x={40} y={wy} w={1000} h={1200} title="Claude profile" bg="#fff">
          <div style={{ margin: "22px 28px", height: 66, borderRadius: 18, background: "#F1F0EC", display: "flex", alignItems: "center", gap: 14, padding: "0 24px", fontFamily: INTER, fontWeight: 700, fontSize: 34, color: INK, border: t >= 19.5 && t < 21.4 ? `3px solid ${OR}` : "3px solid transparent" }}>
            <span style={{ fontSize: 26 }}>🔒</span>{url}{t < 21.4 && <Caret t={t} />}
          </div>
          {!loaded && t >= 21.2 && <div style={{ position: "absolute", left: 470, top: 400, width: 60, height: 60, borderRadius: 99, border: "6px solid #E3DFD5", borderTopColor: OR, transform: `rotate(${frame * 20}deg)` }} />}
          {loaded && <div style={{ padding: "10px 44px", opacity: lin(t, 21.5, 21.75) }}>
            <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
              <div style={{ width: 150, height: 150, borderRadius: 99, background: `linear-gradient(135deg, ${OR}, ${GOLD})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 70, color: "#fff" }}>Y</div>
              <div>
                <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 52, color: INK }}>Your Name</div>
                <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 32, color: OR }}>@your-username</div>
                <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 28, color: GREY, marginTop: 6 }}>I build simple AI tools ✨ · 🔗 yoursite.com</div>
              </div>
            </div>
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK, margin: "40px 0 18px" }}>Artifacts {t >= 22.8 && <span style={{ color: GREY, fontWeight: 600 }}>· {Math.min(4, Math.floor((t - 22.8) / 0.35) + 1)}</span>}</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
              {ARTS.map(([ic, n, c], i) => { const at = 22.8 + i * 0.35; const k = ap(t, at); if (t < at) return <div key={n} style={{ height: 300 }} />; const hv = i === 0 && hover; return (
                <div key={n} style={{ height: 300, borderRadius: 24, border: `3px solid ${hv ? OR : LINE}`, overflow: "hidden", position: "relative", transform: `scale(${(0.8 + 0.2 * k) * (hv ? 1.03 : 1)})`, opacity: Math.min(1, k * 1.5), boxShadow: hv ? "0 18px 36px rgba(40,30,20,.18)" : undefined }}>
                  <div style={{ height: 200, background: c, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 96 }}>{ic}</div>
                  <div style={{ padding: "18px 22px", fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK }}>{n}</div>
                  {hv && <div style={{ position: "absolute", right: 16, top: 16, padding: "10px 18px", borderRadius: 14, background: copied ? MINT : INK, color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 24 }}>{copied ? "✓ Copied" : "⧉ Make a copy"}</div>}
                </div>); })}
            </div>
          </div>}
        </Win>
        <Chip t={t} at={25.94} x={640} y={wy + 300} bg="#fff" color={INK} size={26} until={28.3}>👀 visitors: 12</Chip>
        <Cursor t={t} path={[[25.6, 1000, 1500], [26.5, 400, 990]]} clicks={[26.94]} />
        <Chip t={t} at={27.1} y={1440} bg={MINT}>✓ copied to their own Claude</Chip>
        <DemoTag y={1548} />
      </>}
    </Stage>
  );
};

/* ---------- 1 · usernames: setting it up ---------- */
const FIELDS: [string, string, number, number][] = [["Username", "@your-username", 35.6, 36.15], ["Name", "Your Name", 36.44, 36.85], ["Bio", "I make simple AI videos", 37.22, 37.85], ["Links", "aiwithkalyan.com", 38.3, 38.85]];
const MENU = ["⚙️  Settings", "✨  Create Claude profile", "❓  Get help", "↪  Log out"];
const SetupDemo: React.FC = () => {
  const a = 28.3; const t = useT(a);
  const wy = 330, menuOn = t >= 31.85, modal = t >= 34.75; const tog = eio(t, 40.02, 40.22);
  const hoverCreate = t >= 33.3;
  return (
    <Stage>
      <Title t={t} items={[[28.36, <>set it up in <span style={{ color: OR }}>1 minute</span></>], [30.74, <>① bottom-left → <span style={{ color: OR }}>your name</span></>], [33.34, <>② <span style={{ color: OR }}>Create Claude profile</span></>], [35.26, <>③ username · name · <span style={{ color: OR }}>bio</span></>], [39.24, <>④ <span style={{ color: MINT }}>Public profile</span> ON</>]]} size={66} />
      <Plan t={t} at={28.5} y={196} />
      <Win t={t} at={28.3} x={40} y={wy} w={1000} h={1200} title="claude.ai">
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 330, background: SIDE, borderRight: `1px solid ${LINE}`, padding: "26px 22px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: SERIF, fontWeight: 700, fontSize: 36, color: INK }}><Img src={B("claude_color.svg")} style={{ width: 40, height: 40 }} /> Claude</div>
          <div style={{ marginTop: 30, fontFamily: INTER, fontWeight: 700, fontSize: 26, color: OR }}>＋ New chat</div>
          <div style={{ marginTop: 30, fontFamily: INTER, fontWeight: 700, fontSize: 20, color: GREY }}>Recents</div>
          {["Reel script ideas", "Budget sheet", "Trip plan", "Email draft"].map((s) => <div key={s} style={{ marginTop: 16, fontFamily: INTER, fontWeight: 500, fontSize: 24, color: "#3B3E45" }}>{s}</div>)}
          <div style={{ position: "absolute", left: 14, right: 14, bottom: 18, height: 86, borderRadius: 18, background: t >= 31.4 && !modal ? "#E4E0D5" : "transparent", border: t >= 31.4 && t < 31.9 ? `3px solid ${OR}` : "3px solid transparent", display: "flex", alignItems: "center", gap: 14, padding: "0 12px" }}>
            <div style={{ width: 54, height: 54, borderRadius: 99, background: OR, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 28, display: "flex", alignItems: "center", justifyContent: "center" }}>Y</div>
            <div><div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, color: INK }}>Your Name</div><div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 19, color: GREY }}>Pro plan</div></div>
          </div>
          {menuOn && !modal && <div style={{ position: "absolute", left: 14, bottom: 116, width: 420, borderRadius: 18, background: "#fff", boxShadow: "0 18px 40px rgba(0,0,0,.18)", padding: 10, transform: `scale(${0.9 + 0.1 * ap(t, 31.85)})`, transformOrigin: "bottom left", zIndex: 5 }}>
            {MENU.map((m, i) => <div key={m} style={{ padding: "16px 18px", borderRadius: 12, fontFamily: INTER, fontWeight: i === 1 ? 800 : 600, fontSize: 25, color: INK, background: i === 1 && hoverCreate ? `${OR}26` : "transparent", border: i === 1 && hoverCreate ? `3px solid ${OR}` : "3px solid transparent" }}>{m}</div>)}
          </div>}
        </div>
        <div style={{ position: "absolute", left: 330, right: 0, top: 380, textAlign: "center", fontFamily: SERIF, fontSize: 50, color: INK }}>✻ Good evening</div>
        <div style={{ position: "absolute", left: 380, right: 50, top: 480, height: 110, borderRadius: 24, background: "#fff", border: `2px solid ${LINE}`, fontFamily: INTER, fontSize: 26, color: "#A3A7AF", padding: "24px 26px" }}>How can I help you today?</div>
        {modal && <div style={{ position: "absolute", inset: 0, background: `rgba(22,24,29,${0.35 * lin(t, 34.75, 35.0)})`, zIndex: 8 }}>
          <div style={{ position: "absolute", left: 70, top: 90, width: 860, height: 980, borderRadius: 30, background: "#fff", padding: "40px 46px", transform: `scale(${0.9 + 0.1 * ap(t, 34.75)})`, opacity: lin(t, 34.75, 34.95), boxShadow: "0 30px 60px rgba(0,0,0,.25)" }}>
            <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 48, color: INK }}>Create your profile</div>
            {FIELDS.map(([lb, v, t0, t1], i) => { const act = t >= t0 - 0.2 && t < (FIELDS[i + 1]?.[2] ?? 39.0) - 0.2; return (
              <div key={lb} style={{ marginTop: 26 }}>
                <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, color: GREY }}>{lb}</div>
                <div style={{ marginTop: 8, height: 76, borderRadius: 16, border: `3px solid ${act ? OR : LINE}`, padding: "0 22px", display: "flex", alignItems: "center", fontFamily: INTER, fontWeight: 700, fontSize: 32, color: INK }}>{typed(v, t, t0, t1)}{act && <Caret t={t} />}</div>
              </div>); })}
            <div style={{ marginTop: 34, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 22px", borderRadius: 18, background: tog > 0.5 ? `${MINT}18` : "#F4F3EF", border: `3px solid ${t >= 39.24 ? MINT : "transparent"}` }}>
              <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK }}>🌐 Public profile</div><Toggle k={tog} />
            </div>
            <div style={{ marginTop: 30, height: 80, borderRadius: 18, background: tog > 0.5 ? INK : "#C9CCD3", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 800, fontSize: 30 }}>Create profile</div>
          </div>
        </div>}
      </Win>
      <Cursor t={t} path={[[28.3, 700, 980], [30.8, 700, 980], [31.5, 190, 1460], [32.6, 190, 1460], [33.3, 260, 1222], [34.9, 260, 1222], [35.4, 600, 700], [36.3, 600, 820], [37.1, 600, 935], [38.15, 600, 1050], [39.4, 600, 1050], [39.95, 920, 1180]]} clicks={[31.75, 34.62, 35.45, 40.02]} />
      {t >= 40.25 && <Burst x={920} y={1180} at={L(40.25, a)} items={["✨", "✅"]} />}
      <DemoTag y={1548} />
    </Stage>
  );
};
const FirstCome: React.FC = () => (
  <>
    <Serif at={L(41.0, 40.9)} y={230} size={96} color="#fff">first come,</Serif>
    <Serif at={L(41.9, 40.9)} y={340} size={96} color={GOLD}>first served ⏱</Serif>
  </>
);

/* ---------- 2 · widgets ---------- */
const WidgetIntro: React.FC = () => {
  const a = 42.9; const t = useT(a);
  return (
    <Stage>
      <Unlock a={a} t={t} t0={42.95} flip={44.0} t1={44.7} num="02" name="Phone widgets" icon="📱" />
      {t >= 44.7 && <>
        <Title t={t} items={[[44.76, <>Claude <span style={{ color: OR }}>builds</span> it for you</>], [46.84, <>right on your <span style={{ color: OR }}>home screen</span></>]]} />
        <Plan t={t} at={45.0} y={196} />
        <div style={{ position: "absolute", left: 40, top: 360, width: 1000, height: 563, borderRadius: 30, overflow: "hidden", boxShadow: "0 30px 70px rgba(40,30,20,0.22)", transform: `scale(${0.92 + 0.08 * ap(t, 44.8)}) scale(${1 + 0.04 * lin(t, 45, 48)})`, opacity: lin(t, 44.8, 45.0) }}>
          <Img src={B("widget_hero.png")} style={{ width: "100%", height: "100%" }} />
          {t >= 46.16 && <div style={{ position: "absolute", left: 152, top: 140, width: 696, height: 316, borderRadius: 40, border: `6px solid ${OR}`, opacity: lin(t, 46.16, 46.4), boxShadow: `0 0 0 8px ${OR}33` }} />}
        </div>
        <Chip t={t} at={46.2} x={60} y={960} bg={OR}>← a real Claude widget</Chip>
        <Chip t={t} at={47.0} y={1080} bg="#fff" color={INK}>📱 iPhone · iPad · Android</Chip>
        <DemoTag y={1548} text="Image: Claude changelog (official example)" />
      </>}
    </Stage>
  );
};
const PH = { x: 245, y: 150, w: 590, h: 1260 };
const Phone: React.FC<{ children?: React.ReactNode; wall?: string }> = ({ children, wall = CL }) => (
  <div style={{ position: "absolute", left: PH.x, top: PH.y, width: PH.w, height: PH.h, borderRadius: 84, background: "#121317", padding: 16, boxShadow: "0 40px 80px rgba(40,30,20,.32)" }}>
    <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 70, overflow: "hidden", background: wall }}>
      {children}
      <div style={{ position: "absolute", top: 20, left: "50%", marginLeft: -80, width: 160, height: 44, borderRadius: 99, background: "#121317", zIndex: 30 }} />
      <div style={{ position: "absolute", top: 26, left: 44, fontFamily: INTER, fontWeight: 800, fontSize: 26, color: wall === CL ? INK : "#fff", zIndex: 30 }}>9:41</div>
    </div>
  </div>
);
const TaskWidget: React.FC<{ c: string; w: number; h: number; k?: number }> = ({ c, w, h, k = 1 }) => (
  <div style={{ width: w, height: h, borderRadius: 40, background: c, padding: "26px 30px", boxSizing: "border-box", color: "#fff", fontFamily: INTER, transform: `scale(${k})` }}>
    <div style={{ fontWeight: 900, fontSize: w * 0.07 }}>Today's tasks</div>
    {[["Record reel", 0], ["Reply to comments", 0], ["Gym 💪", 1]].map(([s, d]) => <div key={s as string} style={{ marginTop: h * 0.07, fontWeight: 700, fontSize: w * 0.055, display: "flex", gap: 14, alignItems: "center", opacity: d ? 0.7 : 1 }}><span style={{ width: w * 0.05, height: w * 0.05, borderRadius: 8, border: "3px solid #fff", background: d ? "#fff" : "transparent", display: "inline-block" }} />{s}</div>)}
  </div>
);
const WPROMPT = "build me a widget for my phone home screen that shows today's tasks";
const WidgetChat: React.FC = () => {
  const a = 48.0; const t = useT(a); const frame = useCurrentFrame();
  const open = eio(t, 48.75, 49.1); const sent = t >= 53.25;
  const built = t >= 54.15; const orange = eio(t, 55.3, 55.6);
  const col = orange > 0.5 ? OR : "#1F4FD8";
  return (
    <Stage>
      <Phone>
        {/* home with the Claude icon */}
        {open < 1 && <div style={{ position: "absolute", inset: 0, background: "linear-gradient(160deg,#F6D9C6,#E9B9A0)", opacity: 1 - open }}>
          <div style={{ position: "absolute", left: 220, top: 520, width: 120, height: 120, borderRadius: 30, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 18px rgba(0,0,0,.15)" }}><Img src={B("claude_color.svg")} style={{ width: 80, height: 80 }} /></div>
          <div style={{ position: "absolute", left: 200, top: 650, width: 160, textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 22, color: "#fff" }}>Claude</div>
        </div>}
        {open > 0 && <div style={{ position: "absolute", inset: 0, background: CL, transform: `scale(${0.3 + 0.7 * open})`, opacity: open, transformOrigin: "50% 45%" }}>
          <div style={{ position: "absolute", top: 90, left: 0, right: 0, textAlign: "center", fontFamily: SERIF, fontWeight: 700, fontSize: 34, color: INK }}>Claude</div>
          {!sent && <div style={{ position: "absolute", top: 420, left: 0, right: 0, textAlign: "center", fontFamily: SERIF, fontSize: 40, color: INK }}>✻ How can I help?</div>}
          {sent && <div style={{ position: "absolute", top: 160, right: 26, width: 380, borderRadius: 26, background: "#E9E5DA", padding: "18px 22px", fontFamily: INTER, fontWeight: 600, fontSize: 23, color: INK, transform: `translateY(${(1 - ap(t, 53.25)) * 300}px)` }}>{WPROMPT}</div>}
          {t >= 53.62 && <div style={{ position: "absolute", top: 340, left: 26, right: 26 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: INTER, fontWeight: 700, fontSize: 24, color: INK }}><Img src={B("claude_color.svg")} style={{ width: 34, height: 34 }} />{built ? "Here's your widget:" : "Building your widget…"}</div>
            <div style={{ marginTop: 18, position: "relative" }}>
              {built ? <TaskWidget c={col} w={526} h={330} k={0.9 + 0.1 * ap(t, 54.15)} /> : <div style={{ width: 526, height: 330, borderRadius: 40, background: `linear-gradient(90deg,#E7E3D9 ${((frame * 6) % 200) - 100}%,#F3F0E8,#E7E3D9)` }} />}
              {t >= 54.5 && <div style={{ position: "absolute", right: -6, top: -14, padding: "8px 14px", borderRadius: 99, background: MINT, color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 22, transform: `scale(${ap(t, 54.5)})` }}>✓ check</div>}
            </div>
            {t >= 55.08 && <div style={{ marginTop: 22, marginLeft: "auto", width: 300, borderRadius: 24, background: "#E9E5DA", padding: "14px 20px", fontFamily: INTER, fontWeight: 600, fontSize: 23, color: INK, transform: `scale(${ap(t, 55.08)})` }}>✏️ make it orange</div>}
          </div>}
          <div style={{ position: "absolute", left: 22, right: 22, bottom: 40, minHeight: 92, borderRadius: 30, background: "#fff", border: `3px solid ${t >= 49.72 && !sent ? OR : LINE}`, padding: "18px 22px", fontFamily: INTER, fontWeight: 600, fontSize: 24, color: t >= 50.42 && !sent ? INK : "#A3A7AF", boxSizing: "border-box" }}>
            {sent ? "Reply to Claude…" : t >= 50.42 ? <>{typed(WPROMPT, t, 50.42, 53.1)}<Caret t={t} /></> : "Chat with Claude"}
          </div>
        </div>}
      </Phone>
      <Tap t={t} at={48.55} x={PH.x + 16 + 280} y={PH.y + 16 + 580} />
      <Tap t={t} at={53.15} x={PH.x + PH.w - 70} y={PH.y + PH.h - 110} />
      <Title t={t} items={[[48.08, <>open the <span style={{ color: OR }}>Claude app</span></>], [49.72, <>just <span style={{ color: OR }}>ask</span> for it</>], [53.62, <>Claude <span style={{ color: OR }}>builds</span> it ⚡</>], [54.5, <>check · <span style={{ color: OR }}>tweak</span></>]]} y={1440} size={68} />
      <DemoTag y={1548} />
    </Stage>
  );
};
const ICONS: [string, string][] = [["📷", "#3B82F6"], ["🗺️", "#10B981"], ["🎵", "#EF4444"], ["📅", "#F59E0B"], ["✉️", "#6366F1"], ["⚙️", "#6B7280"], ["📝", "#EAB308"], ["🌤️", "#0EA5E9"], ["📚", "#8B5CF6"], ["🎬", "#EC4899"], ["💬", "#22C55E"], ["🧭", "#14B8A6"]];
const HomeScreen: React.FC = () => {
  const a = 56.1; const t = useT(a);
  const jig = t >= 57.0 && t < 60.3; const sheet = t >= 58.65 && t < 60.25 ? eio(t, 58.65, 58.95) : t >= 60.25 ? 1 - eio(t, 60.25, 60.45) : 0;
  const placed = t >= 60.35; const fly = eio(t, 60.35, 60.7);
  const sx = PH.x + 16, sy = PH.y + 16;
  return (
    <Stage>
      <Phone wall="linear-gradient(165deg,#3A4A7A,#C9785A)">
        <div style={{ position: "absolute", left: 34, top: placed ? 120 + 330 * fly : 120, right: 34, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", rowGap: 46, columnGap: 20 }}>
          {ICONS.map(([e, c], i) => <div key={i} style={{ height: 106, borderRadius: 26, background: c, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 54, transform: jig ? `rotate(${Math.sin(t * 30 + i) * 3}deg)` : undefined }}>{e}</div>)}
        </div>
        {placed && <div style={{ position: "absolute", left: 34, top: 120, opacity: fly, transform: `scale(${0.6 + 0.4 * fly})`, transformOrigin: "50% 100%" }}><TaskWidget c={OR} w={490} h={300} /></div>}
        {jig && <div style={{ position: "absolute", left: 30, top: 70, padding: "10px 24px", borderRadius: 99, background: t >= 57.92 ? "#fff" : "rgba(255,255,255,0.35)", fontFamily: INTER, fontWeight: 800, fontSize: 24, color: INK, zIndex: 20 }}>Edit</div>}
        {t >= 58.05 && t < 58.7 && <div style={{ position: "absolute", left: 30, top: 130, width: 280, borderRadius: 20, background: "#fff", padding: 10, zIndex: 20, transform: `scale(${ap(t, 58.05)})`, transformOrigin: "top left" }}>
          {["＋ Add Widget", "Customize"].map((m, i) => <div key={m} style={{ padding: "14px 16px", borderRadius: 12, fontFamily: INTER, fontWeight: 800, fontSize: 24, color: INK, background: i === 0 && t >= 58.4 ? `${OR}26` : "transparent" }}>{m}</div>)}
        </div>}
        {sheet > 0 && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 760, borderRadius: "40px 40px 0 0", background: "#F4F3EF", transform: `translateY(${(1 - sheet) * 780}px)`, padding: "40px 30px", zIndex: 25 }}>
          <div style={{ height: 76, borderRadius: 20, background: "#E5E3DC", display: "flex", alignItems: "center", padding: "0 22px", fontFamily: INTER, fontWeight: 700, fontSize: 28, color: t >= 59.3 ? INK : "#9A9DA5", border: t >= 59.2 && t < 59.95 ? `3px solid ${OR}` : "3px solid transparent" }}>🔍 {t >= 59.3 ? <>{typed("Claude", t, 59.4, 59.9)}<Caret t={t} /></> : "Search widgets"}</div>
          {t >= 59.95 && <div style={{ marginTop: 26, height: 110, borderRadius: 22, background: "#fff", display: "flex", alignItems: "center", gap: 20, padding: "0 22px", border: `3px solid ${OR}`, transform: `scale(${ap(t, 59.95)})` }}><Img src={B("claude_color.svg")} style={{ width: 66, height: 66 }} /><span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: INK }}>Claude</span></div>}
          {t < 59.95 && ["Weather", "Calendar", "Notes"].map((s) => <div key={s} style={{ marginTop: 22, fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#9A9DA5" }}>{s}</div>)}
        </div>}
      </Phone>
      <Tap t={t} at={56.44} x={sx + 280} y={sy + 900} hold={0.5} />
      <Tap t={t} at={57.92} x={sx + 90} y={sy + 92} />
      <Tap t={t} at={58.45} x={sx + 130} y={sy + 165} />
      <Tap t={t} at={60.1} x={sx + 280} y={sy + 1360 - 760 + 40 + 76 + 26 + 55} />
      {placed && <Burst x={PH.x + PH.w / 2} y={PH.y + 290} at={L(60.6, a)} items={["✨", "⭐"]} dist={330} n={12} />}
      <Title t={t} items={[[56.22, <>long-press your <span style={{ color: OR }}>home screen</span></>], [57.92, <>tap <span style={{ color: OR }}>Edit → Add Widget</span></>], [59.3, <>search <span style={{ color: OR }}>Claude</span></>], [60.24, <>place it ✅</>]]} y={1440} size={64} />
      <DemoTag y={1548} text="demo recreation · iPhone steps from the Claude Help Center" />
    </Stage>
  );
};

/* ---------- 3 · dictation (face intro) ---------- */
const DictIntro: React.FC = () => {
  const a = 61.15; const t = useT(a);
  const outB = lin(t, 63.2, 63.45);
  return (
    <>
      {t < 63.45 && <div style={{ opacity: 1 - outB }}><Serif at={L(61.3, a)} y={200} size={92} color="#fff">saved the best</Serif><Serif at={L(62.2, a)} y={310} size={92} color={GOLD}>for last 🏆</Serif></div>}
      {t >= 63.3 && <div style={{ position: "absolute", inset: 0 }}>
        <MCard t={t} at={63.3} x={270} y={100} w={540} h={300} num="03" flip={63.5} name="Claude dictation" icon="🎙️" hl is={0.18} />
        <Chip t={t} at={64.2} y={425} bg="#fff" color={INK} size={26}>official name: “Quick write”</Chip>
        <Chip t={t} at={66.0} y={495} bg={MINT} size={30}>✓ works on the FREE plan</Chip>
      </div>}
    </>
  );
};
/* a compact Mac keyboard row with the right ⌘ key */
const KeyRow: React.FC<{ t: number; down: (t: number) => boolean; y: number; at: number }> = ({ t, down, y, at }) => {
  if (t < at) return null; const k = ap(t, at, 0.3); const d = down(t);
  const keys: [string, number, boolean?][] = [["fn", 90], ["⌃", 90], ["⌥", 90], ["⌘", 120], ["", 330], ["⌘", 120, true], ["⌥", 90]];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", gap: 12, opacity: Math.min(1, k * 1.5), transform: `translateY(${(1 - k) * 40}px)` }}>
      {keys.map(([s, w, hot], i) => <div key={i} style={{ position: "relative", width: w, height: 110, borderRadius: 20, background: hot && d ? OR : "#fff", border: `3px solid ${hot ? OR : "#D6D1C7"}`, boxShadow: hot && d ? `0 2px 0 #A9502E, 0 0 30px ${OR}` : "0 8px 0 #C9C2B5", transform: `translateY(${hot && d ? 6 : 0}px)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 800, fontSize: 40, color: hot && d ? "#fff" : INK }}>
        {s}{hot && <div style={{ position: "absolute", top: -54, left: "50%", transform: "translateX(-50%)", whiteSpace: "nowrap", fontFamily: INTER, fontWeight: 800, fontSize: 24, color: OR }}>{d ? "holding…" : "right ⌘"}</div>}
      </div>)}
    </div>
  );
};
const Wave: React.FC<{ t: number; on: boolean }> = ({ t, on }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 6, height: 50 }}>
    {Array.from({ length: 12 }, (_, i) => <div key={i} style={{ width: 7, borderRadius: 9, background: "#fff", height: on ? 10 + 36 * Math.abs(Math.sin(t * 9 + i * 1.3)) : 8 }} />)}
  </div>
);
const QWPill: React.FC<{ t: number; at: number; until: number; x: number; y: number }> = ({ t, at, until, x, y }) => {
  if (t < at || t >= until) return null; const k = ap(t, at);
  return <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "center", gap: 16, padding: "14px 26px", borderRadius: 999, background: INK, boxShadow: "0 16px 34px rgba(0,0,0,.3)", transform: `scale(${0.8 + 0.2 * k})`, opacity: k, zIndex: 50 }}>
    <span style={{ fontSize: 34 }}>🎙️</span><Wave t={t} on /><span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 26, color: "#fff" }}>Listening…</span>
  </div>;
};
const APPS: { at: number; logo?: string; c: string; name: string; field: string; text: string }[] = [
  { at: 66.6, c: "#6B6F78", name: "Notes", field: "New note", text: "Hey team, the report is ready. I'll share it by Friday." },
  { at: 72.8, logo: "gmail.svg", c: "#EA4335", name: "Gmail · New message", field: "To: sam@team.com", text: "Hi Sam, thanks for the update!" },
  { at: 73.24, logo: "slack.svg", c: "#4A154B", name: "Slack · #team", field: "Message #team", text: "On it 👍" },
  { at: 73.68, logo: "notion.svg", c: "#000000", name: "Notion · Meeting notes", field: "Meeting notes", text: "• Launch plan for Friday" },
  { at: 74.08, logo: "googledocs.svg", c: "#4285F4", name: "Google Docs · Script", field: "Script", text: "Hook: Claude just launched…" },
];
const DictDemo: React.FC = () => {
  const a = 66.6; const t = useT(a);
  let i = 0; APPS.forEach((p, j) => { if (t >= p.at) i = j; }); const app = APPS[i];
  const t0 = i === 0 ? 69.72 : app.at + 0.05, t1 = i === 0 ? 71.8 : app.at + 0.38;
  const grid = t >= 74.76;
  return (
    <Stage>
      <Title t={t} items={[[66.84, <>hold a key · <span style={{ color: OR }}>speak</span></>], [69.72, <>Claude <span style={{ color: OR }}>types</span> for you</>], [70.88, <>in almost <span style={{ color: OR }}>any app</span></>], [74.76, <><span style={{ color: OR }}>anything</span> ✨</>]]} />
      {!grid && <Win t={t} at={66.6} x={40} y={220} w={1000} h={760} title={app.name} bg="#fff">
        <div style={{ padding: "30px 40px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, paddingBottom: 22, borderBottom: `2px solid ${LINE}` }}>
            {app.logo ? <Logo src={app.logo} c={app.c} s={64} /> : <span style={{ fontSize: 56 }}>📝</span>}
            <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 34, color: INK }}>{app.field}</span>
          </div>
          <div style={{ marginTop: 34, fontFamily: INTER, fontWeight: 600, fontSize: 46, lineHeight: 1.35, color: INK }}>{typed(app.text, t, t0, t1)}<Caret t={t} /></div>
        </div>
      </Win>}
      {grid && APPS.slice(1).map((p, j) => { const at = 74.76 + j * 0.08; const k = ap(t, at); return (
        <div key={p.name} style={{ position: "absolute", left: 60 + (j % 2) * 490, top: 260 + Math.floor(j / 2) * 380, width: 470, height: 350, borderRadius: 30, background: "#fff", boxShadow: "0 20px 44px rgba(40,30,20,.16)", padding: 30, boxSizing: "border-box", transform: `scale(${0.7 + 0.3 * k})`, opacity: Math.min(1, k * 1.5) }}>
          <Logo src={p.logo!} c={p.c} s={90} />
          <div style={{ marginTop: 26, fontFamily: INTER, fontWeight: 700, fontSize: 30, color: INK }}>{p.text}</div>
        </div>); })}
      {grid && <Burst x={540} y={640} at={L(74.9, a)} />}
      <QWPill t={t} at={69.14} until={74.76} x={300} y={1010} />
      <KeyRow t={t} at={67.4} y={1200} down={(x) => x >= 68.46 && x < 74.76} />
      <DemoTag y={1548} text="demo recreation · Quick write (Claude desktop)" />
    </Stage>
  );
};

/* ---------- 3 · dictation: setting it up in Claude desktop ---------- */
const NAV = ["General", "Account", "Privacy", "Desktop app", "Connectors", "Billing"];
const DictSetup: React.FC = () => {
  const a = 75.3; const t = useT(a);
  const settings = t >= 77.3, desk = t >= 78.06; const scroll = eio(t, 79.04, 80.2) * 470;
  const mic = t >= 81.3 && t < 83.5, acc = t >= 83.75 && t < 84.35; const tog = eio(t, 84.85, 85.05);
  const wx = 40, wy = 200;
  const sec = (title: string, rows: [string, React.ReactNode][], hl = false) => (
    <div style={{ marginBottom: 40, padding: hl ? 20 : 0, borderRadius: 22, border: hl ? `4px solid ${OR}` : "4px solid transparent", background: hl ? `${OR}10` : "transparent" }}>
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 32, color: INK, marginBottom: 14 }}>{title}</div>
      {rows.map(([l, r]) => <div key={l} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 0", borderBottom: `2px solid ${LINE}`, fontFamily: INTER, fontWeight: 600, fontSize: 27, color: "#33363D" }}><span>{l}</span>{r}</div>)}
    </div>
  );
  return (
    <Stage>
      <Title t={t} items={[[75.34, <>open <span style={{ color: OR }}>Claude desktop</span></>], [76.98, <>Settings → <span style={{ color: OR }}>Desktop app</span></>], [79.04, <>find <span style={{ color: OR }}>Quick write</span></>], [81.04, <>allow the <span style={{ color: OR }}>permissions</span></>], [84.52, <>turn it <span style={{ color: MINT }}>ON</span></>], [85.4, <>hold <span style={{ color: OR }}>right ⌘</span> to talk</>]]} />
      <Plan t={t} at={75.6} y={1520} free />
      <Win t={t} at={75.34} x={wx} y={wy} w={1000} h={1290} title="Claude">
        {!settings && <>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 300, background: SIDE, borderRight: `1px solid ${LINE}`, padding: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: SERIF, fontWeight: 700, fontSize: 34, color: INK }}><Img src={B("claude_color.svg")} style={{ width: 38, height: 38 }} /> Claude</div>
            <div style={{ position: "absolute", left: 14, right: 14, bottom: 18, height: 80, borderRadius: 18, background: t >= 76.5 ? "#E4E0D5" : "transparent", display: "flex", alignItems: "center", gap: 12, padding: "0 12px" }}>
              <div style={{ width: 50, height: 50, borderRadius: 99, background: OR, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 26, display: "flex", alignItems: "center", justifyContent: "center" }}>Y</div>
              <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 23, color: INK }}>Your Name</div>
            </div>
            {t >= 76.9 && <div style={{ position: "absolute", left: 14, bottom: 108, width: 320, borderRadius: 18, background: "#fff", boxShadow: "0 18px 40px rgba(0,0,0,.18)", padding: 10, zIndex: 5 }}>
              {["⚙️  Settings", "❓  Get help"].map((m, i) => <div key={m} style={{ padding: "14px 16px", borderRadius: 12, fontFamily: INTER, fontWeight: 800, fontSize: 25, color: INK, background: i === 0 && t >= 77.05 ? `${OR}26` : "transparent" }}>{m}</div>)}
            </div>}
          </div>
          <div style={{ position: "absolute", left: 300, right: 0, top: 420, textAlign: "center", fontFamily: SERIF, fontSize: 50, color: INK }}>✻ Good evening</div>
        </>}
        {settings && <>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 290, background: SIDE, borderRight: `1px solid ${LINE}`, padding: "30px 16px" }}>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 32, color: INK, margin: "0 10px 24px" }}>Settings</div>
            {NAV.map((n) => { const on = n === "Desktop app" ? desk : n === "General" && !desk; return <div key={n} style={{ padding: "16px 16px", borderRadius: 14, fontFamily: INTER, fontWeight: on ? 800 : 600, fontSize: 26, color: on ? INK : GREY, background: on ? "#E4E0D5" : "transparent", border: n === "Desktop app" && t >= 77.6 && t < 78.6 ? `3px solid ${OR}` : "3px solid transparent" }}>{n}</div>; })}
          </div>
          <div style={{ position: "absolute", left: 290, right: 0, top: 0, bottom: 0, overflow: "hidden" }}>
            <div style={{ padding: "34px 40px", transform: `translateY(${-scroll}px)` }}>
              <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK, marginBottom: 30 }}>{desk ? "Desktop app" : "General"}</div>
              {desk ? <>
                {sec("Startup", [["Open at login", <Toggle key="a" k={1} s={0.8} />], ["Show in menu bar", <Toggle key="b" k={1} s={0.8} />]])}
                {sec("Shortcuts", [["Quick entry", <span key="c" style={{ fontFamily: MONO, color: GREY }}>⌥ Space</span>], ["Screenshot", <span key="d" style={{ fontFamily: MONO, color: GREY }}>⇧⌘ 5</span>]])}
                {sec("Quick write", [["Dictate anywhere", <Toggle key="e" k={tog} s={0.9} />], ["Dictate key", <span key="f" style={{ fontFamily: INTER, fontWeight: 800, color: t >= 85.4 ? OR : GREY, padding: "6px 14px", borderRadius: 10, border: t >= 85.4 ? `3px solid ${OR}` : "3px solid transparent" }}>Right ⌘ Command</span>], ["Clean up dictation", <Toggle key="g" k={1} s={0.8} />]], t >= 80.2)}
              </> : sec("Appearance", [["Theme", <span key="h" style={{ color: GREY }}>System</span>], ["Font", <span key="i" style={{ color: GREY }}>Default</span>]])}
            </div>
          </div>
        </>}
        {(mic || acc) && <div style={{ position: "absolute", inset: 0, background: "rgba(22,24,29,0.28)", zIndex: 9 }}>
          <div style={{ position: "absolute", left: 200, top: 360, width: 600, borderRadius: 26, background: "#F6F5F2", padding: "34px 36px", boxShadow: "0 30px 60px rgba(0,0,0,.3)", textAlign: "center", transform: `scale(${0.85 + 0.15 * ap(t, mic ? 81.3 : 83.75)})` }}>
            <div style={{ fontSize: 76 }}>{mic ? "🎙️" : "♿️"}</div>
            <div style={{ marginTop: 14, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK, lineHeight: 1.3 }}>{mic ? "“Claude” would like to access the Microphone." : "“Claude” would like to use Accessibility features."}</div>
            <div style={{ marginTop: 28, display: "flex", gap: 16 }}>
              <div style={{ flex: 1, padding: "16px 0", borderRadius: 14, background: "#E3E1DB", fontFamily: INTER, fontWeight: 700, fontSize: 26, color: INK }}>Don't Allow</div>
              <div style={{ flex: 1, padding: "16px 0", borderRadius: 14, background: "#2F6BFF", fontFamily: INTER, fontWeight: 800, fontSize: 26, color: "#fff" }}>Allow</div>
            </div>
          </div>
        </div>}
      </Win>
      <Cursor t={t} path={[[75.6, 700, 900], [76.4, 180, 1430], [76.9, 180, 1430], [77.25, 200, 1290], [77.4, 200, 1290], [77.85, 200, 600], [78.6, 200, 600], [79.0, 760, 900], [81.5, 760, 900], [83.0, 735, 950], [83.85, 735, 950], [84.2, 735, 950], [84.7, 960, 1000], [85.6, 960, 1000], [86.2, 930, 1090]]} clicks={[76.98, 77.32, 78.06, 83.35, 84.25, 84.88]} />
      {t >= 85.05 && <Burst x={960} y={1000} at={L(85.05, a)} items={["✨", "🎙️"]} />}
      {t >= 87.64 && <div style={{ position: "absolute", left: 360, top: 1180, width: 360, zIndex: 65 }}><Chip t={t} at={87.64} y={0} bg={OR} size={40}>⌘ right Command · Mac</Chip></div>}
      <DemoTag y={1580} text="demo recreation · steps from the Claude Help Center" />
    </Stage>
  );
};
const KeyDemo: React.FC = () => {
  const a = 88.6; const t = useT(a);
  const TXT = "Thanks! See you tomorrow 🙂";
  return (
    <Stage>
      <Title t={t} items={[[88.68, <>click any <span style={{ color: OR }}>text box</span></>], [90.12, <>hold the key · <span style={{ color: OR }}>speak</span></>]]} />
      <Win t={t} at={88.6} x={40} y={220} w={1000} h={620} title="any app" bg="#fff">
        <div style={{ margin: 40, height: 300, borderRadius: 22, border: `4px solid ${t >= 88.9 ? OR : LINE}`, padding: 30, fontFamily: INTER, fontWeight: 600, fontSize: 48, color: INK }}>{t >= 88.9 && <>{typed(TXT, t, 91.22, 92.2)}<Caret t={t} /></>}</div>
      </Win>
      <Cursor t={t} path={[[88.6, 800, 1000], [88.85, 520, 520]]} clicks={[88.9]} hide={89.6} />
      <QWPill t={t} at={90.6} until={99} x={300} y={880} />
      <KeyRow t={t} at={88.7} y={1200} down={(x) => x >= 90.12} />
    </Stage>
  );
};
const CommentBox: React.FC = () => {
  const frame = useCurrentFrame(); const a = 92.3;
  const p = pop(frame, L(92.5, a), 9); const o = interpolate(frame, [L(95.5, a), L(95.8, a)], [1, 0], clamp);
  const tap = L(96.9, a); const fp = pop(frame, L(95.9, a), 8); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      {frame >= L(92.5, a) && <div style={{ position: "absolute", left: 90, right: 90, top: 1240, transform: `scale(${0.7 + 0.3 * p})`, opacity: p * o, background: "#fff", borderRadius: 34, padding: "28px 34px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#6B7280" }}>Add a comment…</div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, marginTop: 8 }}>💬 <span style={{ color: OR }}>CLAUDE</span></div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#374151", marginTop: 8 }}>+ your favourite: 1, 2 or 3?</div>
      </div>}
      {frame >= L(95.9, a) && <div style={{ position: "absolute", left: "50%", top: 1300, transform: `translate(-50%,0) scale(${(0.7 + 0.3 * fp) * press})`, opacity: fp, display: "flex", alignItems: "center", gap: 20, background: "#fff", borderRadius: 999, padding: "16px 20px 16px 30px", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>@ai_with_kalyan</span>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: "#fff", background: on ? MINT : OR, borderRadius: 999, padding: "10px 26px" }}>{on ? "Following ✓" : "Follow"}</span>
      </div>}
      {frame >= L(95.9, a) && frame < tap + 14 && <div style={{ position: "absolute", left: interpolate(frame, [L(95.9, a), tap], [900, 760], clamp), top: interpolate(frame, [L(95.9, a), tap], [1480, 1340], clamp), fontSize: 70 }}>👆</div>}
      <Row y={200}><Pill at={L(93.2, a)} bg="#fff" color={INK}>which one did you like most? 🤔</Pill></Row>
    </>
  );
};
const Start: React.FC = () => {
  const a = 0;
  return (
    <>
      <Row y={150}><Pill at={L(1.5, a)} bg="#fff" color={INK}><Img src={B("claude_color.svg")} style={{ width: 40, height: 40 }} /> Claude just launched</Pill></Row>
      <Serif at={L(2.38, a)} y={230} size={130} color="#fff">3 new features</Serif>
      <Row y={390}><Pill at={L(4.4, a)} bg={RED} size={32}>😬 startups should be worried</Pill></Row>
      <Row y={470}><Pill at={L(7.6, a)} bg={MINT} size={32}>⭐ the best one is FREE</Pill></Row>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={500}><Pill at={2} bg="#fff" color={INK}><Img src={B("claude_color.svg")} style={{ width: 40, height: 40 }} /> 3 new Claude features</Pill></Row>
        <Serif at={6} y={640} size={92}>usernames · widgets</Serif>
        <Serif at={9} y={760} size={120} color={OR}>dictation</Serif>
        <Row y={940}><Pill at={12} bg={OR}>💬 comment CLAUDE</Pill></Row>
        <Row y={1040}><Pill at={18} bg="#fff" color={INK} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
        <Mascot x={470} y={1170} prop="star" at={14} px={11} />
      </div>
    </Stage>
  );
};

/* ---------- layouts: hard switches between full-screen face and full-screen demo ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 10.4, kind: "face", C: Start },
  { a: 10.4, b: 14.7, kind: "full", C: Mystery },
  { a: 14.7, b: 28.3, kind: "full", C: ProfileDemo },
  { a: 28.3, b: 40.9, kind: "full", C: SetupDemo },
  { a: 40.9, b: 42.9, kind: "face", C: FirstCome },
  { a: 42.9, b: 48.0, kind: "full", C: WidgetIntro },
  { a: 48.0, b: 56.1, kind: "full", C: WidgetChat },
  { a: 56.1, b: 61.15, kind: "full", C: HomeScreen },
  { a: 61.15, b: 66.6, kind: "face", C: DictIntro },
  { a: 66.6, b: 75.3, kind: "full", C: DictDemo },
  { a: 75.3, b: 88.6, kind: "full", C: DictSetup },
  { a: 88.6, b: 92.3, kind: "full", C: KeyDemo },
  { a: 92.3, b: D.duration, kind: "face", C: CommentBox },
  { a: D.duration, b: END, kind: "full", C: Outro },
];

const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b) ?? SEGS[SEGS.length - 1];

const SplitShot: React.FC<{ offset: number; children: React.ReactNode }> = ({ offset, children }) => {
  const frame = useCurrentFrame(); const t = (frame + offset) / FPS; const p = placement(t);
  const vw = 1080 * SC, vh = 1920 * SC;
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 40 }}>{children}</div>
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", boxShadow: "0 30px 60px rgba(40,30,20,0.22)", background: "#000" }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
      </div>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 2, overflow: "hidden", filter: "drop-shadow(0 10px 14px rgba(40,30,20,0.25))" }}>
        <OffthreadVideo src={staticFile(MATTE)} transparent muted startFrom={offset} style={{ position: "absolute", left: p.left, top: p.top, width: vw, height: vh }} />
      </div>
      {/* the same cut-out carried 140 px into the card and faded out, so there is no seam across the forehead */}
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: 140, overflow: "hidden", WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 35%, transparent 100%)", maskImage: "linear-gradient(180deg, #000 0%, #000 35%, transparent 100%)" }}>
        <OffthreadVideo src={staticFile(MATTE)} transparent muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
      </div>
    </Stage>
  );
};
const Shot: React.FC<{ s: Seg; prev?: Seg }> = ({ s, prev }) => {
  const frame = useCurrentFrame();
  const same = prev && prev.kind === s.kind;
  const k = same ? 1 : interpolate(frame, [0, 5], [0, 1], clamp);
  const z = same ? 1 : interpolate(frame, [0, 8], [1.04, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
      {s.kind === "split" ? <SplitShot offset={f(s.a)}>{s.C && <s.C />}</SplitShot> : s.C ? <s.C /> : null}
    </AbsoluteFill>
  );
};

const chunks = chunkWords(D.words, 3, 16);
const KEY = /^(Claude|claude\.ai|usernames?|widgets?|dictation|free|CLAUDE|Gmail|Slack|Notion|Google|Docs)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= 92.4) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t);
  const top = s.kind === "split" ? 1640 : s.kind === "face" ? 1450 : 1700;
  return (
    <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px", ...(s.kind === "full" ? { background: INK, borderRadius: 999, padding: "10px 30px" } : {}) }}>
        {c.words.map((w, i) => {
          const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 68, letterSpacing: -1.5, color: KEY.test(word) ? GOLD : "#fff", opacity: on ? 1 : 0.55, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block", textShadow: s.kind === "full" ? undefined : "0 4px 14px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.8)" }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel35: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const sfx: [number, string, number][] = [
    [0.05, "pop", 0.12], [1.5, "pop", 0.08], [2.38, "ding", 0.1], [4.4, "pop", 0.08], [7.6, "pop", 0.08],
    [10.4, "swish", 0.06], [10.9, "pop", 0.07], [11.2, "pop", 0.07], [11.5, "pop", 0.07], [12.92, "ding", 0.08],
    [14.7, "swish", 0.06], [15.7, "swish", 0.05], [16.05, "8bit_coin", 0.06], [17.0, "swish", 0.05], [19.6, "typing", 0.07], [20.72, "typing", 0.07], [21.5, "pop", 0.07],
    [22.8, "pop", 0.06], [23.15, "pop", 0.06], [23.5, "pop", 0.06], [23.85, "pop", 0.06], [26.94, "click", 0.1], [27.1, "ding", 0.08],
    [28.3, "swish", 0.06], [31.75, "click", 0.1], [31.85, "pop", 0.06], [34.62, "click", 0.1], [34.75, "pop", 0.07], [35.6, "typing", 0.07], [36.44, "typing", 0.07], [37.22, "typing", 0.07], [38.3, "typing", 0.07], [40.02, "click", 0.1], [40.25, "ding", 0.09],
    [40.9, "pop", 0.08], [42.9, "swish", 0.06], [44.0, "swish", 0.05], [44.35, "8bit_coin", 0.06], [44.8, "pop", 0.07], [46.16, "pop", 0.07],
    [48.0, "swish", 0.06], [48.55, "click", 0.09], [50.42, "typing", 0.08], [51.8, "typing", 0.07], [53.15, "click", 0.09], [53.62, "pop", 0.06], [54.15, "ding", 0.08], [55.08, "pop", 0.07],
    [56.1, "swish", 0.06], [56.44, "click", 0.08], [57.92, "click", 0.09], [58.45, "click", 0.09], [59.4, "typing", 0.07], [60.1, "click", 0.09], [60.6, "ding", 0.09],
    [61.15, "pop", 0.08], [63.5, "swish", 0.05], [63.85, "8bit_coin", 0.06], [66.0, "ding", 0.09],
    [66.6, "swish", 0.06], [68.46, "click", 0.1], [69.14, "pop", 0.07], [69.72, "typing", 0.08], [70.8, "typing", 0.07], [72.8, "pop", 0.07], [73.24, "pop", 0.07], [73.68, "pop", 0.07], [74.08, "pop", 0.07], [74.76, "ding", 0.08],
    [75.3, "swish", 0.06], [76.98, "click", 0.09], [77.32, "click", 0.09], [78.06, "click", 0.09], [79.04, "swish", 0.04], [80.2, "pop", 0.07], [81.3, "pop", 0.07], [83.35, "click", 0.09], [83.75, "pop", 0.07], [84.25, "click", 0.09], [84.88, "click", 0.1], [85.05, "ding", 0.09], [87.64, "pop", 0.08],
    [88.6, "swish", 0.06], [88.9, "click", 0.09], [90.12, "click", 0.09], [90.6, "pop", 0.06], [91.22, "typing", 0.08],
    [92.5, "pop", 0.1], [96.9, "click", 0.1], [D.duration + 0.05, "8bit_levelup", 0.08],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf})`, transformOrigin: "50% 38%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((s, i) => (
        <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
          {s.kind === "face" ? s.C && <s.C /> : <Shot s={s} prev={SEGS[i - 1]} />}
        </Sequence>
      ))}
      <ChapterBar />
      <Captions />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r35_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
