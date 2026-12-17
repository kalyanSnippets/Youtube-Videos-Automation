import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r31_words.json";
import face from "../public/r/r31_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 31: "Brutal truth for startups" + Iconik AI, Canvas Board house style (reference build R26b).
   Real screens: iconikai.com captured 17 Dec 2026 (180 skills, 174.2k installs on the Explore page).
   Times are seconds on the 119.56 s cut, plus the end card. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r31b_aroll.mp4";
const MATTE = "r/r31_matte.webm";
const OUTRO = 3.4;
const END = D.duration + OUTRO;
export const R31_FRAMES = Math.ceil(END * FPS);
const CTA: [number, number] = [115.1, 119.56];

/* palette (light, like the reference) */
const BG = "#F8F9FD", INK = "#111827", MUTED = "#6B7280", LINE = "#E4E7EF", DOT = "#D5DAE6";
const BLUE = "#2F6BFF", GREEN = "#10B981", ORANGE = "#FF5C38", RED = "#EF4444", GOLD = "#F5B83D";
const SHADOW = "0 18px 40px rgba(17,24,39,0.08), 0 2px 6px rgba(17,24,39,0.05)";

const backE = Easing.out(Easing.back(1.5));
const io = Easing.inOut(Easing.cubic);
const useT = () => useCurrentFrame() / FPS;
const prog = (t: number, a: number, d = 0.3, e: (x: number) => number = backE) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: e });
const lin = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const EMO = (n: string) => staticFile(`b/r31/emoji/${n}.png`);
const LOGO = (n: string) => staticFile(`b/r31/logo/${n}`);
const SHOT = (n: string) => staticFile(`b/r31/shots/${n}.jpg`);

/* ---------- the map: stations (world coordinates, each zone 1000 x 840) ---------- */
type St = { id: number; name: string; x: number; y: number; t: number };
const ST: St[] = [
  { id: 1, name: "Brutal truth", x: 600, y: 600, t: 0 },
  { id: 2, name: "2027", x: 1800, y: 600, t: 7.7 },
  { id: 3, name: "Stop", x: 3000, y: 600, t: 14.5 },
  { id: 4, name: "We already have", x: 3000, y: 1800, t: 19.0 },
  { id: 5, name: "The real thing", x: 1800, y: 1800, t: 32.0 },
  { id: 6, name: "The harness", x: 1800, y: 1800, t: 46.2 },
  { id: 7, name: "Who's building", x: 600, y: 1800, t: 60.5 },
  { id: 8, name: "Iconik", x: 600, y: 3000, t: 70.5 },
  { id: 9, name: "Connect once", x: 1800, y: 3000, t: 77.0 },
  { id: 10, name: "Teams + memory", x: 3000, y: 3000, t: 86.5 },
  { id: 11, name: "The gap", x: 1800, y: 2400, t: 93.8 },
  { id: 12, name: "Explore", x: 3000, y: 4200, t: 102.2 },
  { id: 13, name: "Made in India", x: 1800, y: 4200, t: 110.0 },
];
const ZW = 1000, ZH = 840;
const WHOLE: [number, number, number] = [1800, 2400, 0.215];
const KEYS: [number, number, number, number, number][] = [
  [0, 0, 600, 600, 1.12],
  [0.0, 1.8, 600, 600, 1.0],
  [7.55, 0.65, 1800, 600, 1.0],
  [14.35, 0.65, 3000, 600, 1.0],
  [18.85, 0.7, 3000, 1800, 1.0],
  [31.85, 0.7, 1800, 1800, 1.0],
  [46.05, 0.6, 1800, 1800, 0.93],
  [60.35, 0.7, 600, 1800, 1.0],
  [70.35, 0.7, 600, 3000, 1.0],
  [76.85, 0.65, 1800, 3000, 1.0],
  [86.35, 0.65, 3000, 3000, 1.0],
  [93.65, 1.5, WHOLE[0], WHOLE[1], WHOLE[2]],
  [102.05, 1.2, 3000, 4200, 1.0],
  [109.85, 0.65, 1800, 4200, 1.0],
];
const FY = 560;
const cam = (t: number) => {
  let i = 0; for (let k = 0; k < KEYS.length; k++) if (KEYS[k][0] <= t) i = k;
  const k = KEYS[i], p = KEYS[Math.max(0, i - 1)];
  const u = k[1] ? io(Math.min(1, Math.max(0, (t - k[0]) / k[1]))) : 1;
  const travel = Math.hypot(k[2] - p[2], k[3] - p[3]) > 300 && k[4] > 0.5 && p[4] > 0.5 ? Math.sin(Math.PI * u) * 0.14 : 0;
  const hold = i === 11 ? 1 : 1 + 0.018 * Math.min(1, Math.max(0, (t - k[0] - k[1]) / 5));
  return { x: p[2] + (k[2] - p[2]) * u, y: p[3] + (k[3] - p[3]) * u, s: (p[4] + (k[4] - p[4]) * u) * (1 - travel) * hold, moving: k[1] > 0 && t - k[0] < k[1] };
};
const stationAt = (t: number) => { let s = ST[0]; for (const x of ST) if (x.t <= t) s = x; return s; };
/* ---------- small parts ---------- */
const Card: React.FC<{ x: number; y: number; w: number; h?: number; at: number; children?: React.ReactNode; pad?: number; style?: React.CSSProperties; from?: [number, number] }> = ({ x, y, w, h, at, children, pad = 0, style, from = [0, 40] }) => {
  const t = useT(); if (t < at) return null; const k = prog(t, at, 0.32);
  return <div style={{ position: "absolute", left: x + from[0] * (1 - k), top: y + from[1] * (1 - k), width: w, height: h, padding: pad, boxSizing: "border-box", borderRadius: 24, background: "#fff", border: `1px solid ${LINE}`, boxShadow: SHADOW, opacity: Math.min(1, k * 1.6), transform: `scale(${0.88 + 0.12 * k})`, ...style }}>{children}</div>;
};
const Chip: React.FC<{ x: number; y: number; at: number; c?: string; solid?: boolean; size?: number; emo?: string; rot?: number; children: React.ReactNode }> = ({ x, y, at, c = BLUE, solid, size = 30, emo, rot = 0, children }) => {
  const t = useT(); if (t < at) return null; const k = prog(t, at, 0.28, Easing.out(Easing.back(2.2)));
  return <div style={{ position: "absolute", left: x, top: y, display: "inline-flex", alignItems: "center", gap: 10, padding: `${size * 0.32}px ${size * 0.7}px`, borderRadius: 999, whiteSpace: "nowrap", background: solid ? c : "#fff", border: `2px solid ${c}`, color: solid ? "#fff" : c, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: SHADOW, transform: `scale(${k}) rotate(${rot}deg)`, transformOrigin: "0% 50%" }}>
    {emo && <Img src={EMO(emo)} style={{ width: size * 1.35, height: size * 1.35 }} />}{children}
  </div>;
};
const Emo: React.FC<{ n: string; at: number; x: number; y: number; size?: number }> = ({ n, at, x, y, size = 110 }) => {
  const t = useT(); if (t < at) return null; const u = t - at;
  const k = prog(t, at, 0.3, Easing.out(Easing.back(2.4)));
  return <Img src={EMO(n)} style={{ position: "absolute", left: x, top: y + Math.sin(u * 3.2) * 8, width: size, height: size, transform: `scale(${k}) rotate(${Math.sin(u * 2.2) * 7}deg)`, filter: "drop-shadow(0 12px 14px rgba(17,24,39,0.22))" }} />;
};
const LogoTile: React.FC<{ n: string; size: number; pad?: number; bg?: string }> = ({ n, size, pad = 0.18, bg = "#fff" }) => (
  <div style={{ width: size, height: size, flex: "none", borderRadius: size * 0.24, background: bg, border: `1px solid ${LINE}`, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
    <Img src={LOGO(n)} style={{ width: `${100 - pad * 200}%`, height: `${100 - pad * 200}%`, objectFit: "contain" }} />
  </div>
);
const Txt: React.FC<{ size?: number; w?: number; c?: string; mono?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ size = 32, w = 700, c = INK, mono, children, style }) => (
  <div style={{ fontFamily: mono ? MONO : INTER, fontWeight: w, fontSize: size, color: c, letterSpacing: mono ? 0 : -0.02 * size, lineHeight: 1.15, ...style }}>{children}</div>
);
const Spinner: React.FC<{ size?: number; c?: string }> = ({ size = 28, c = BLUE }) => {
  const t = useT();
  return <div style={{ width: size, height: size, borderRadius: 99, border: `${size * 0.14}px solid ${LINE}`, borderTopColor: c, transform: `rotate(${t * 400}deg)`, boxSizing: "border-box" }} />;
};
const Stamp: React.FC<{ x: number; y: number; at: number; c: string; rot?: number; size?: number; children: React.ReactNode }> = ({ x, y, at, c, rot = -8, size = 76, children }) => {
  const t = useT(); if (t < at) return null; const u = t - at;
  const k = interpolate(u, [0, 0.12, 0.22], [2.4, 0.92, 1], clamp);
  return <div style={{ position: "absolute", left: x, top: y, padding: `${size * 0.16}px ${size * 0.42}px`, border: `${size * 0.09}px solid ${c}`, borderRadius: size * 0.22, background: "rgba(255,255,255,0.92)", color: c, fontFamily: INTER, fontWeight: 900, fontSize: size, letterSpacing: -1, whiteSpace: "nowrap", textTransform: "uppercase", opacity: interpolate(u, [0, 0.06], [0, 1], clamp), transform: `rotate(${rot}deg) scale(${k})`, boxShadow: `0 16px 34px ${c}33` }}>{children}</div>;
};
const Cursor: React.FC<{ path: [number, number, number][]; click?: number }> = ({ path, click }) => { // [seconds, x, y]
  const t = useT(); if (t < path[0][0]) return null;
  const ts = path.map((p) => p[0]); const x = interpolate(t, ts, path.map((p) => p[1]), { ...clamp, easing: io }); const y = interpolate(t, ts, path.map((p) => p[2]), { ...clamp, easing: io });
  const press = click !== undefined ? interpolate(t, [click - 0.07, click, click + 0.13], [1, 0.8, 1], clamp) : 1;
  const r = click !== undefined ? interpolate(t, [click, click + 0.45], [0, 60], clamp) : 0; const ro = click !== undefined ? interpolate(t, [click, click + 0.45], [0.8, 0], clamp) : 0;
  return <>
    {click !== undefined && t >= click && <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: 999, border: `4px solid ${BLUE}`, opacity: ro }} />}
    <svg style={{ position: "absolute", left: x - 6, top: y - 4, transform: `scale(${press})`, transformOrigin: "6px 4px", filter: "drop-shadow(0 6px 8px rgba(17,24,39,0.35))" }} width={44} height={56} viewBox="0 0 22 28"><path d="M2 2 L2 22 L7 17 L10.5 25 L14 23.5 L10.6 15.8 L17.5 15.8 Z" fill={INK} stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" /></svg>
  </>;
};
const Count: React.FC<{ a: number; b: number; from?: number; to: number; fmt?: (v: number) => string }> = ({ a, b, from = 0, to, fmt = (v) => String(Math.round(v)) }) => {
  const t = useT(); return <>{fmt(from + (to - from) * interpolate(t, [a, b], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) }))}</>;
};
const Typed: React.FC<{ text: string; a: number; b: number; caret?: boolean }> = ({ text, a, b, caret = true }) => {
  const t = useT(); const n = Math.round(lin(t, a, b) * text.length);
  return <>{text.slice(0, n)}{caret && t >= a && t < b + 0.6 && <span style={{ opacity: Math.floor(t * 4) % 2 ? 0 : 1, color: BLUE }}>|</span>}</>;
};
const Bar: React.FC<{ a: number; d?: number; to: number; c: string; h?: number; w: number }> = ({ a, d = 0.6, to, c, h = 18, w }) => {
  const t = useT(); const k = interpolate(t, [a, a + d], [0, to], { ...clamp, easing: Easing.out(Easing.cubic) });
  return <div style={{ width: w, height: h, borderRadius: h, background: "#EEF1F6", overflow: "hidden" }}><div style={{ width: `${k * 100}%`, height: "100%", borderRadius: h, background: c }} /></div>;
};
const Burst: React.FC<{ x: number; y: number; at: number; c?: string[]; n?: number; dist?: number }> = ({ x, y, at, c = [BLUE, GREEN, ORANGE, GOLD], n = 14, dist = 170 }) => {
  const t = useT(); const u = (t - at) / 0.7; if (u < 0 || u > 1) return null; const e = 1 - Math.pow(1 - u, 3);
  return <>{Array.from({ length: n }, (_, i) => { const ang = (i / n) * Math.PI * 2 + 0.2; const s = 10 + (i % 3) * 5; return <div key={i} style={{ position: "absolute", left: x + Math.cos(ang) * dist * e - s / 2, top: y + Math.sin(ang) * dist * e - s / 2, width: s, height: s, borderRadius: i % 2 ? 99 : 3, background: c[i % c.length], opacity: 1 - u * u, transform: `rotate(${u * 200}deg)` }} />; })}</>;
};

/* ---------- the pixel mascot (his own robot from Reel 17) ---------- */
const PAL: Record<string, string> = { k: "#1B1D22", y: GOLD, Y: "#B98A22", s: "#8FA3B8", S: "#62758A", m: "#5CF2C8", w: "#FFFFFF" };
const BOT = ["...kkkkkk...", "..kyyyyyyk..", ".kyyyYYyyyk.", "kkkkkkkkkkkk", ".kssssssssk.", ".ksmmssmmsk.", ".ksmmssmmsk.", ".kssssssssk.", "..kkkkkkkk..", ".kSssssssSk.", "kSsskyykssSk", ".kSssssssSk.", "..kk....kk.."];
const Bot: React.FC<{ px: number }> = ({ px }) => (
  <svg width={12 * px} height={13 * px} style={{ display: "block", imageRendering: "pixelated" as const }}>
    {BOT.flatMap((r, y) => [...r].map((c, x) => (PAL[c] ? <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px} height={px} fill={PAL[c]} /> : null)))}
  </svg>
);
const MASCOT_OFF: [number, number] = [-480, 300];
const Mascot: React.FC = () => {
  const t = useT(); const cur = stationAt(t); const i = ST.indexOf(cur); const prev = ST[Math.max(0, i - 1)];
  const u = io(Math.min(1, Math.max(0, (t - cur.t + 0.15) / 0.65)));
  const x = prev.x + (cur.x - prev.x) * u + MASCOT_OFF[0], y0 = prev.y + (cur.y - prev.y) * u + MASCOT_OFF[1];
  const arc = Math.sin(Math.PI * u) * 260; const hop = Math.floor(t * 3.75) % 2 ? -7 : 0;
  if (t >= CTA[0] || (t >= 93.7 && t < 102.1)) return null;
  return <div style={{ position: "absolute", left: x, top: y0 - arc + (u < 1 ? 0 : hop), filter: "drop-shadow(0 8px 0 rgba(17,24,39,0.10))" }}><Bot px={7} /></div>;
};

/* ---------- world background: zones + connecting lines with data dots ---------- */
const LINKS: [number, number, number][] = [[0, 1, 7.7], [1, 2, 14.5], [2, 3, 19.0], [3, 4, 32.0], [4, 6, 60.5], [6, 7, 70.5], [7, 8, 77.0], [8, 9, 86.5], [9, 11, 102.2], [11, 12, 110.0]];
const Links: React.FC = () => {
  const t = useT();
  return <svg width={3600} height={3600} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
    {LINKS.map(([a, b, on], i) => {
      const A = ST[a], B = ST[b]; const live = t >= on - 0.2; const k = lin(t, on - 0.2, on + 0.4);
      const len = Math.hypot(B.x - A.x, B.y - A.y);
      return <g key={i}>
        <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={DOT} strokeWidth={8} strokeDasharray="4 22" strokeLinecap="round" />
        {live && <line x1={A.x} y1={A.y} x2={A.x + (B.x - A.x) * k} y2={A.y + (B.y - A.y) * k} stroke={BLUE} strokeWidth={8} strokeLinecap="round" opacity={0.85} />}
        {live && [0, 1, 2, 3].map((j) => { const p = ((t - on) * 260 / len + j / 4) % 1; return p >= 0 ? <circle key={j} cx={A.x + (B.x - A.x) * p} cy={A.y + (B.y - A.y) * p} r={13} fill="#fff" stroke={BLUE} strokeWidth={6} /> : null; })}
      </g>;
    })}
  </svg>;
};
const Zone: React.FC<{ s: St; children?: React.ReactNode }> = ({ s, children }) => {
  const t = useT(); const live = t >= s.t - 0.3;
  return <div style={{ position: "absolute", left: s.x - ZW / 2, top: s.y - ZH / 2, width: ZW, height: ZH }}>
    <div style={{ position: "absolute", inset: 0, borderRadius: 40, background: "rgba(255,255,255,0.55)", border: `3px ${live ? "solid" : "dashed"} ${live ? "#DCE3F5" : DOT}` }} />
    <div style={{ position: "absolute", left: 28, top: -26, padding: "8px 18px", borderRadius: 999, background: live ? INK : "#fff", border: `2px solid ${live ? INK : DOT}`, fontFamily: MONO, fontWeight: 700, fontSize: 24, color: live ? "#fff" : MUTED }}>{String(s.id).padStart(2, "0")} · {s.name}</div>
    {children}
  </div>;
};


/* a real iconikai.com screenshot in a light browser card */
const Web: React.FC<{ n: string; w: number; h: number; url?: string; pos?: string; z?: number }> = ({ n, w, h, url = "iconikai.com", pos = "50% 0%", z = 1 }) => (
  <div style={{ width: w, borderRadius: 18, overflow: "hidden", background: "#fff", border: `1px solid ${LINE}`, boxShadow: SHADOW }}>
    <div style={{ height: 46, display: "flex", alignItems: "center", gap: 10, padding: "0 18px", background: "#F3F4F8" }}>
      {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 99, background: c }} />)}
      <div style={{ marginLeft: 12, padding: "4px 14px", borderRadius: 8, background: "#fff", fontFamily: INTER, fontSize: 20, color: MUTED }}>🔒 {url}</div>
    </div>
    <div style={{ height: h - 46, overflow: "hidden" }}><Img src={SHOT(n)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, transform: `scale(${z})`, transformOrigin: pos }} /></div>
  </div>
);
const Big: React.FC<{ x: number; y: number; at: number; size?: number; c?: string; children: React.ReactNode }> = ({ x, y, at, size = 88, c = INK, children }) => {
  const t = useT(); if (t < at) return null; const k = prog(t, at, 0.32);
  return <div style={{ position: "absolute", left: x, top: y + (1 - k) * 30, opacity: Math.min(1, k * 1.5), fontFamily: INTER, fontWeight: 900, fontSize: size, letterSpacing: -0.035 * size, color: c, lineHeight: 1.02, whiteSpace: "nowrap" }}>{children}</div>;
};

/* ---------- stations (local coords 0..1000 x 0..840) ---------- */
const S1: React.FC = () => (
  <>
    <Big x={70} y={90} at={0.1} size={64} c={MUTED}>You might not like this…</Big>
    <Stamp x={150} y={210} at={2.44} c={RED} rot={-6} size={104}>brutal truth</Stamp>
    <Card x={70} y={470} w={560} h={150} at={3.6} pad={28} style={{ display: "flex", alignItems: "center", gap: 22 }}>
      <Img src={EMO("rocket")} style={{ width: 92, height: 92 }} />
      <div><Txt size={24} w={700} c={MUTED}>planning to start a</Txt><Txt size={46} w={900}>tech startup?</Txt></div>
    </Card>
    <Chip x={90} y={670} at={5.5} c={BLUE} solid emo="eyes" size={34}>watch this first</Chip>
    <Emo n="warning" at={2.6} x={800} y={470} size={130} />
  </>
);
const S2: React.FC = () => {
  const t = useT();
  const yr = t < 7.88 ? 2026 : 2027; const flip = interpolate(t, [7.88, 8.1], [0, 1], clamp);
  return (
    <>
      <Card x={70} y={60} w={420} h={300} at={7.75} pad={0} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <Txt size={26} w={700} c={MUTED} mono>almost here</Txt>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 150, letterSpacing: -6, color: yr === 2027 ? ORANGE : INK, transform: `scaleY(${0.6 + 0.4 * flip})` }}>{yr}</div>
      </Card>
      <Emo n="thinking" at={9.9} x={600} y={90} size={170} />
      <Card x={70} y={420} w={860} h={140} at={11.05} pad={26} style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <Img src={EMO("robot")} style={{ width: 84, height: 84 }} /><Txt size={44} w={800}>“<Typed text="I'll build an AI agent…" a={11.1} b={12.3} caret={false} />”</Txt>
      </Card>
      <Card x={70} y={600} w={860} h={140} at={12.45} pad={26} style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <Img src={EMO("bulb")} style={{ width: 84, height: 84 }} /><Txt size={44} w={800}>“<Typed text="…or maybe an AI tool" a={12.5} b={13.9} caret={false} />”</Txt>
      </Card>
    </>
  );
};
const S3: React.FC = () => {
  const t = useT(); const left = Math.max(0, 10 - Math.max(0, t - 15.86)); const arc = left / 10;
  return (
    <>
      <Emo n="stop_sign" at={14.6} x={80} y={70} size={210} />
      <Stamp x={330} y={110} at={14.68} c={RED} rot={-5} size={120}>stop it.</Stamp>
      <Card x={70} y={360} w={860} h={330} at={15.7} pad={36} style={{ display: "flex", alignItems: "center", gap: 40 }}>
        <svg width={240} height={240} viewBox="0 0 240 240"><circle cx={120} cy={120} r={100} fill="none" stroke="#EEF1F6" strokeWidth={22} /><circle cx={120} cy={120} r={100} fill="none" stroke={ORANGE} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${arc * 628} 628`} transform="rotate(-90 120 120)" /><text x={120} y={145} textAnchor="middle" fontFamily="Inter" fontWeight={900} fontSize={84} fill={INK}>{Math.ceil(left)}</text></svg>
        <div><Txt size={30} w={700} c={MUTED}>just give me</Txt><Txt size={64} w={900}>10 seconds</Txt><div style={{ marginTop: 14 }}><Txt size={28} w={700} c={BLUE}>⏱ could be your turning point</Txt></div></div>
      </Card>
    </>
  );
};
const AG: [string, string, number, string?][] = [["claude.svg", "Claude Code", 21.94], ["antigravity.png", "Antigravity", 23.24], ["codex.svg", "Codex", 23.96]];
const S4: React.FC = () => (
  <>
    <Big x={70} y={50} at={19.2} size={70}>we already have <span style={{ color: BLUE }}>agents</span></Big>
    {AG.map(([lg, n, at], i) => (
      <Card key={i} x={70 + i * 300} y={190} w={270} h={260} at={at} pad={0} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18 }}>
        <LogoTile n={lg} size={120} pad={0.14} /><Txt size={32} w={800}>{n}</Txt>
      </Card>
    ))}
    <Card x={70} y={510} w={860} h={130} at={26.4} pad={24} style={{ display: "flex", alignItems: "center", gap: 20, border: `2px solid ${ORANGE}` }}>
      <Img src={EMO("thinking")} style={{ width: 80, height: 80 }} /><Txt size={40} w={800}>Can you build a <span style={{ color: ORANGE }}>better</span> one?</Txt>
    </Card>
    <Chip x={90} y={690} at={28.62} c={INK} solid emo="magnifier" size={32}>“then what do I build?”</Chip>
  </>
);
const S5: React.FC = () => {
  const t = useT();
  const steps = [0, 1, 2];
  const wrap = lin(t, 47.4, 48.4); const hz = t >= 51.9;
  return (
    <>
      <Chip x={70} y={40} at={32.3} c={ORANGE} solid emo="bulb" size={34}>the real thing</Chip>
      <Card x={480} y={30} w={210} h={110} at={34.9} pad={14} style={{ display: "flex", alignItems: "center", gap: 10 }}><Img src={EMO("house")} style={{ width: 70, height: 70 }} /><Txt size={24} w={800}>one guy at home</Txt></Card>
      <Card x={720} y={30} w={220} h={110} at={36.5} pad={14} style={{ display: "flex", alignItems: "center", gap: 10 }}><Img src={EMO("office")} style={{ width: 70, height: 70 }} /><Txt size={24} w={800}>a whole company</Txt></Card>
      <Big x={70} y={170} at={38.0} size={56}>what they want: <span style={{ color: BLUE }}>steps</span></Big>
      {/* harness box wraps the steps */}
      {t >= 47.4 && <div style={{ position: "absolute", left: 50, top: 270, width: 900, height: 420, borderRadius: 32, border: `5px solid ${ORANGE}`, background: `rgba(255,92,56,${0.05 * wrap})`, clipPath: `inset(0 ${100 - wrap * 100}% 0 0)` }} />}
      {hz && <div style={{ position: "absolute", left: 330, top: 248, padding: "6px 26px", borderRadius: 999, background: ORANGE, fontFamily: INTER, fontWeight: 900, fontSize: 36, color: "#fff", transform: `scale(${prog(t, 51.9, 0.3, Easing.out(Easing.back(2.2)))})` }}>⚙️ HARNESS</div>}
      {steps.map((i) => (
        <React.Fragment key={i}>
          <Card x={90 + i * 290} y={320} w={240} h={130} at={39.56 + i * 0.25} pad={18} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><Txt size={34} w={900}>Step {i + 1}</Txt></Card>
          <Card x={90 + i * 290} y={480} w={240} h={150} at={42.32 + i * 0.3} pad={16} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", border: `2px solid ${GREEN}` }}><Img src={EMO("puzzle")} style={{ width: 62, height: 62 }} /><Txt size={28} w={800} c={GREEN}>skill</Txt></Card>
          {i < 2 && t > 49.56 && <div style={{ position: "absolute", left: 90 + i * 290 + 248, top: 372, width: 34, height: 8, borderRadius: 4, background: ORANGE }} />}
        </React.Fragment>
      ))}
      <Chip x={70} y={650} at={43.3} c={GREEN} size={26}>tells the agent how to do one job properly</Chip>
      <Chip x={70} y={720} at={54.7} c={INK} solid emo="gear" size={28}>runs the business</Chip>
      <Chip x={440} y={720} at={56.1} c={BLUE} solid emo="check" size={28}>solves the problem</Chip>
      <Emo n="fire" at={59.84} x={830} y={640} size={130} />
    </>
  );
};
const LANES: [string, string, number, string][] = [["Context", "brain", 66.34, BLUE], ["Memory", "memo", 68.1, GREEN], ["The harness", "gear", 69.66, ORANGE]];
const S7: React.FC = () => (
  <>
    <Chip x={70} y={40} at={60.8} c={INK} solid emo="hundred" size={32}>not making this up</Chip>
    <Big x={70} y={140} at={63.4} size={60}>new companies are building…</Big>
    {LANES.map(([n, e, at, c], i) => (
      <Card key={i} x={70} y={260 + i * 175} w={860} h={150} at={at - 0.1} pad={26} style={{ display: "flex", alignItems: "center", gap: 24, borderLeft: `10px solid ${c}` }}>
        <Img src={EMO(e)} style={{ width: 90, height: 90 }} /><Txt size={30} w={700} c={MUTED}>for</Txt><Txt size={52} w={900} c={c}>{n}</Txt>
        <div style={{ marginLeft: "auto" }}><Bar a={at} to={0.6 + i * 0.15} c={c} w={200} /></div>
      </Card>
    ))}
  </>
);
const S8: React.FC = () => (
  <>
    <Card x={70} y={40} w={860} h={150} at={73.9} pad={26} style={{ display: "flex", alignItems: "center", gap: 24 }}>
      <LogoTile n="iconik.svg" size={100} pad={0.12} /><div><Txt size={64} w={900}>Iconik</Txt><Txt size={24} w={700} c={MUTED}>the skill registry for AI agents</Txt></div>
    </Card>
    <div style={{ position: "absolute", left: 70, top: 230 }}><Card x={0} y={0} w={860} h={440} at={74.2} pad={0}><Web n="home_00000" w={860} h={440} pos="0% 20%" /></Card></div>
    <Chip x={150} y={690} at={75.3} c={BLUE} solid emo="puzzle" size={34}>180 skills</Chip>
    <Chip x={450} y={690} at={75.9} c={GREEN} solid emo="rocket" size={34}>174.2k installs</Chip>
    <Txt size={20} w={600} c={MUTED} mono style={{ position: "absolute", left: 156, top: 770 }}>iconikai.com · Explore page, 17 Dec 2026</Txt>
  </>
);
const S9: React.FC = () => {
  const t = useT(); const cable = lin(t, 80.74, 81.4);
  const ags: [string, string, number][] = [["claude.svg", "Claude", 78.32], ["antigravity.png", "Antigravity", 79.02], ["codex.svg", "any coding agent", 79.64]];
  return (
    <>
      <Big x={70} y={40} at={77.1} size={60}>connect once via <span style={{ color: BLUE }}>MCP</span></Big>
      {ags.map(([lg, n, at], i) => (
        <Card key={i} x={70} y={150 + i * 130} w={360} h={110} at={at} pad={16} style={{ display: "flex", alignItems: "center", gap: 16 }}><LogoTile n={lg} size={72} pad={0.14} /><Txt size={30} w={800}>{n}</Txt></Card>
      ))}
      <svg width={1000} height={840} style={{ position: "absolute", left: 0, top: 0 }}>
        {[0, 1, 2].map((i) => <path key={i} d={`M 430 ${205 + i * 130} C 520 ${205 + i * 130}, 520 335, 600 335`} fill="none" stroke={BLUE} strokeWidth={6} strokeDasharray="400" strokeDashoffset={400 * (1 - cable)} />)}
      </svg>
      <Card x={600} y={250} w={330} h={170} at={80.74} pad={20} style={{ display: "flex", alignItems: "center", gap: 16, border: `2px solid ${BLUE}` }}>
        <LogoTile n="iconik.svg" size={80} pad={0.12} /><div><Txt size={34} w={900}>Iconik</Txt><Txt size={22} w={700} c={BLUE}>MCP server</Txt></div>
      </Card>
      <div style={{ position: "absolute", left: 70, top: 560 }}><Card x={0} y={0} w={860} h={230} at={82.5} pad={0}><Web n="skill_00000" w={860} h={230} url="iconikai.com/skills/web-page-copy" pos="0% 8%" /></Card></div>
      <Chip x={500} y={480} at={82.6} c={GREEN} solid emo="check" size={30}>agent picks the right skill</Chip>
      <Emo n="exploding" at={85.62} x={830} y={430} size={130} />
    </>
  );
};
const S10: React.FC = () => (
  <>
    <div style={{ position: "absolute", left: 40, top: 30 }}><Card x={0} y={0} w={920} h={520} at={86.6} pad={0}><Web n="sec_harness" w={920} h={520} url="iconikai.com/#harness" pos="0% 0%" /></Card></div>
    <Chip x={50} y={590} at={89.4} c={BLUE} solid emo="handshake" size={32}>create a team</Chip>
    <Chip x={380} y={590} at={90.3} c={GREEN} solid emo="puzzle" size={32}>share skills</Chip>
    <Chip x={50} y={690} at={92.5} c={ORANGE} solid emo="brain" size={32}>all your memory in one place</Chip>
  </>
);
const S12: React.FC = () => (
  <>
    <Big x={70} y={40} at={102.4} size={62}>go explore it <span style={{ color: BLUE }}>once</span></Big>
    <div style={{ position: "absolute", left: 70, top: 150 }}><Card x={0} y={0} w={860} h={480} at={102.6} pad={0}><Web n="explore_00000" w={860} h={480} url="iconikai.com/explore" pos="0% 0%" /></Card></div>
    <Chip x={70} y={670} at={104.6} c={INK} solid emo="puzzle" size={30}>skills + harnesses</Chip>
    <Chip x={420} y={670} at={108.4} c={ORANGE} solid emo="bulb" size={30}>your startup idea?</Chip>
  </>
);
const Flag: React.FC<{ w: number }> = ({ w }) => (
  <div style={{ width: w, height: w * 0.66, borderRadius: 14, overflow: "hidden", boxShadow: SHADOW, border: `1px solid ${LINE}` }}>
    <div style={{ height: "33.4%", background: "#FF9933" }} /><div style={{ height: "33.3%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ width: w * 0.2, height: w * 0.2, borderRadius: 99, border: `${w * 0.018}px solid #000080` }} /></div><div style={{ height: "33.3%", background: "#138808" }} />
  </div>
);
const S13: React.FC = () => {
  const t = useT(); const k = prog(t, 111.26, 0.4);
  return (
    <>
      <div style={{ position: "absolute", left: 80, top: 80, transform: `scale(${k}) rotate(${-4 + Math.sin(t * 2) * 2}deg)`, opacity: Math.min(1, k * 2) }}><Flag w={300} /></div>
      <Big x={440} y={100} at={111.26} size={74}>our own</Big>
      <Big x={440} y={190} at={111.6} size={110} c={ORANGE}>desi</Big>
      <Big x={440} y={310} at={112.04} size={60}>platform</Big>
      <Stamp x={180} y={500} at={113.66} c={GREEN} rot={-5} size={80}>not a promotion</Stamp>
    </>
  );
};
const STN = [S1, S2, S3, S4, S5, null, S7, S8, S9, S10, null, S12, S13];

/* the gap: whole-map view, agents done, the middle gap filled */
const Gap: React.FC = () => {
  const t = useT(); if (t < 94.0 || t >= 102.4) return null;
  const a = ST[3], g = ST[4]; const filled = t >= 101.98; const pk = prog(t, 98.6, 0.4);
  return <>
    {t >= 95.9 && <div style={{ position: "absolute", left: a.x - 560, top: a.y - 480, width: 1120, height: 960, borderRadius: 60, border: `24px solid ${GREEN}`, opacity: prog(t, 95.9, 0.3) }} />}
    {t >= 95.9 && <div style={{ position: "absolute", left: a.x - 420, top: a.y - 760, padding: "20px 60px", borderRadius: 999, background: GREEN, fontFamily: INTER, fontWeight: 900, fontSize: 130, color: "#fff", transform: `scale(${prog(t, 95.9, 0.3)})` }}>agents ✓</div>}
    {t >= 98.6 && <div style={{ position: "absolute", left: g.x - 560, top: g.y - 480, width: 1120, height: 960, borderRadius: 60, border: `24px ${filled ? "solid" : "dashed"} ${filled ? BLUE : RED}`, background: filled ? "rgba(47,107,255,0.12)" : "rgba(239,68,68,0.06)", opacity: pk }} />}
    {t >= 98.6 && <div style={{ position: "absolute", left: g.x - 520, top: g.y + 520, padding: "20px 60px", borderRadius: 999, background: filled ? BLUE : RED, fontFamily: INTER, fontWeight: 900, fontSize: 130, color: "#fff", whiteSpace: "nowrap", transform: `scale(${filled ? prog(t, 101.98, 0.3) : pk})` }}>{filled ? "filled by Iconik" : "the gap"}</div>}
  </>;
};

/* ---------- the world + camera ---------- */
const World: React.FC = () => {
  const t = useT(); const c = cam(t);
  return <AbsoluteFill style={{ background: BG, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${540 - c.x * c.s}px, ${FY - c.y * c.s}px) scale(${c.s})` }}>
      <div style={{ position: "absolute", left: -3000, top: -3000, width: 9600, height: 9600, backgroundImage: `radial-gradient(${DOT} 3px, transparent 3.5px)`, backgroundSize: "44px 44px" }} />
      <Links />
      {ST.map((s, i) => { const C = STN[i]; return C ? <Zone key={s.id} s={s}><C /></Zone> : null; })}
      <Gap />
      <Mascot />
    </div>
  </AbsoluteFill>;
};

/* top step counter, like the reference */
const Steps: React.FC = () => {
  const t = useT(); const s = stationAt(t); const since = t - s.t; const k = prog(t, s.t, 0.3);
  if (t >= 93.7 && t < 102.1) return null; if (t >= CTA[0]) return null;
  return <div style={{ position: "absolute", left: 0, right: 0, top: 70, display: "flex", justifyContent: "center" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 24px", borderRadius: 999, background: "rgba(255,255,255,0.94)", border: `1px solid ${LINE}`, boxShadow: SHADOW }}>
      <Txt size={26} w={800} c={BLUE} mono>{String(s.id).padStart(2, "0")} / 13</Txt>
      <div style={{ width: 2, height: 26, background: LINE }} />
      <Txt size={26} w={700} style={{ opacity: since < 0.3 ? k : 1 }}>{s.name}</Txt>
    </div>
  </div>;
};

/* ---------- Kalyan as a cut-out at the bottom (matte synced to the a-roll) ---------- */
const smooth = (arr: number[], t: number) => {
  const i = Math.max(0, FT.t.findIndex((x) => x > t) - 1); let s = 0, n = 0;
  for (let k = Math.max(0, i - 3); k <= Math.min(arr.length - 1, i + 3); k++) { s += arr[k]; n++; }
  return s / n;
};
const SC = 0.66, HEAD = 1090;
const CutOut: React.FC = () => {
  const t = useT(); const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  const top = HEAD - hairTop * SC, left = (1080 - 1080 * SC) / 2;
  const fade = "linear-gradient(90deg, transparent 0%, #000 13%, #000 87%, transparent 100%)";
  return <div style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 0 3px #fff) drop-shadow(0 0 2px #fff) drop-shadow(0 20px 30px rgba(17,24,39,0.22))" }}>
    <div style={{ position: "absolute", left, top, width: 1080 * SC, height: 1920 * SC, WebkitMaskImage: fade, maskImage: fade }}>
      <OffthreadVideo src={staticFile(MATTE)} transparent muted style={{ width: "100%", height: "100%" }} />
    </div>
  </div>;
};

/* captions: one 3-word pill above the head; the spoken word sits on a blue highlight */
const chunks = chunkWords(D.words, 3, 16);
const Captions: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  if ((t >= CTA[0] - 0.05 && t < CTA[1]) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const k = interpolate(frame, [f(c.s) - 1, f(c.s) + 4], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  return <div style={{ position: "absolute", top: 985, left: 30, right: 30, display: "flex", justifyContent: "center" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "8px 10px", borderRadius: 20, background: "#fff", border: `1px solid ${LINE}`, boxShadow: "0 14px 30px rgba(17,24,39,0.14)", transform: `scale(${0.85 + 0.15 * k})` }}>
      {c.words.map((w, i) => {
        const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
        return <span key={i} style={{ padding: "4px 14px", borderRadius: 14, background: now ? BLUE : "transparent", fontFamily: INTER, fontWeight: 900, fontSize: 52, letterSpacing: -1.5, color: now ? "#fff" : INK, opacity: on ? 1 : 0.25 }}>{w.w.replace(/[,.?]$/, "")}</span>;
      })}
    </div>
  </div>;
};

/* ---------- overlays ---------- */
const Comment: React.FC = () => { // comment box over the full-screen face
  const t = useT(); if (t < CTA[0] || t >= CTA[1]) return null;
  const word = "ICONIK"; const n = Math.round(lin(t, 116.6, 117.2) * word.length); const sent = t >= 117.5;
  return <>
    <Card x={70} y={170} w={940} h={270} at={115.3} pad={30}>
      <Txt size={28} w={700} c={MUTED}>💬 Add a comment…</Txt>
      <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 18 }}>
        <div style={{ width: 70, height: 70, borderRadius: 99, background: `linear-gradient(135deg, ${BLUE}, ${ORANGE})`, flex: "none" }} />
        <div style={{ flex: 1, borderBottom: `4px solid ${INK}`, fontFamily: INTER, fontWeight: 900, fontSize: 66, letterSpacing: 3, color: INK, minHeight: 80 }}>{word.slice(0, n)}<span style={{ opacity: n < word.length && Math.floor(t * 4) % 2 ? 1 : 0, color: BLUE }}>|</span></div>
        <div style={{ width: 84, height: 84, borderRadius: 99, background: sent ? GREEN : BLUE, color: "#fff", display: "grid", placeItems: "center", fontFamily: INTER, fontWeight: 900, fontSize: 40 }}>{sent ? "✓" : "➤"}</div>
      </div>
    </Card>
    <Card x={110} y={470} w={860} h={120} at={118.3} pad={22} style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <Img src={EMO("speech")} style={{ width: 70, height: 70 }} /><div><Txt size={30} w={900}>ai_with_kalyan sent you a message</Txt><Txt size={24} w={700} c={MUTED}>🔗 Iconik link</Txt></div>
    </Card>
  </>;
};
const Outro: React.FC = () => {
  const t = useT(); if (t < D.duration) return null; const a = D.duration;
  const out = interpolate(t, [END - 0.5, END], [1, 0], clamp);
  const tap = a + 1.6; const on = t >= tap; const press = interpolate(t, [tap - 0.1, tap, tap + 0.15], [1, 0.93, 1], clamp);
  return <AbsoluteFill style={{ background: BG, opacity: out * lin(t, a, a + 0.2) }}>
    <AbsoluteFill style={{ backgroundImage: `radial-gradient(${DOT} 2px, transparent 2.5px)`, backgroundSize: "36px 36px", opacity: 0.8 }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 380, display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
      <div style={{ transform: `scale(${prog(t, a + 0.05, 0.35)})` }}><LogoTile n="iconik.svg" size={180} pad={0.12} /></div>
      <Txt size={130} w={900} style={{ letterSpacing: -5, opacity: lin(t, a + 0.15, a + 0.4) }}>Iconik</Txt>
    </div>
    <Chip x={300} y={790} at={a + 0.35} c={ORANGE} solid emo="speech" size={40}>Comment ICONIK</Chip>
    <Chip x={170} y={900} at={a + 0.55} c={BLUE} size={34}>Full guide · aiwithkalyan.com</Chip>
    <div style={{ position: "absolute", left: 170, top: 1010, opacity: lin(t, a + 0.8, a + 1.0), display: "flex", alignItems: "center", gap: 18, padding: "16px 24px", borderRadius: 24, background: "#fff", border: `1px solid ${LINE}`, boxShadow: SHADOW }}>
      <Txt size={34} w={900}>@ai_with_kalyan</Txt>
      <div style={{ transform: `scale(${press})`, padding: "12px 26px", borderRadius: 14, background: on ? "#EEF1F6" : BLUE, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: on ? INK : "#fff" }}>{on ? "Following" : "Follow"}</div>
    </div>
    <Cursor path={[[a + 0.9, 900, 1300], [tap - 0.05, 700, 1060]]} click={tap} />
    <div style={{ position: "absolute", left: 470, top: 1200, opacity: lin(t, a + 0.7, a + 0.9) }}><Bot px={11} /></div>
  </AbsoluteFill>;
};

/* ---------- main ---------- */
export const Reel31: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const inCta = t >= CTA[0] && t < CTA[1];
  const ctaK = Math.min(interpolate(t, [CTA[0], CTA[0] + 0.2], [0, 1], clamp), interpolate(t, [CTA[1] - 0.2, CTA[1]], [1, 0], clamp));
  const moveSfx: [number, string, number][] = KEYS.slice(3).map(([a]) => [a, "swish", 0.05]);
  const sfx: [number, string, number][] = [
    ...moveSfx,
    [0.1, "pop", 0.05], [2.44, "impact", 0.07], [3.6, "pop", 0.05], [5.5, "pop", 0.05], [7.88, "blip", 0.06], [9.9, "pop", 0.04], [11.1, "typing", 0.06], [12.5, "typing", 0.06],
    [14.68, "impact", 0.07], [15.7, "pop", 0.05], [16.0, "blip", 0.04], [19.2, "pop", 0.05], [21.94, "pop", 0.05], [23.24, "pop", 0.05], [23.96, "pop", 0.05], [26.4, "pop", 0.05], [28.62, "pop", 0.05],
    [32.3, "pop", 0.05], [34.9, "pop", 0.05], [36.5, "pop", 0.05], [38.0, "pop", 0.04], [39.56, "pop", 0.05], [42.32, "ding", 0.06], [43.3, "pop", 0.04], [47.4, "swish", 0.05], [51.9, "impact", 0.06], [54.7, "pop", 0.05], [56.1, "pop", 0.05], [59.84, "pop", 0.05],
    [60.8, "pop", 0.05], [63.4, "pop", 0.04], [66.24, "pop", 0.05], [68.0, "pop", 0.05], [69.56, "pop", 0.05],
    [73.9, "ding", 0.07], [75.3, "blip", 0.05], [75.9, "blip", 0.05], [77.1, "pop", 0.04], [78.32, "pop", 0.05], [79.02, "pop", 0.05], [79.64, "pop", 0.05], [80.74, "ding", 0.07], [82.6, "pop", 0.05], [85.62, "pop", 0.05],
    [86.6, "pop", 0.05], [89.4, "pop", 0.05], [90.3, "pop", 0.05], [92.5, "pop", 0.05], [95.9, "ding", 0.06], [98.6, "impact", 0.05], [101.98, "ding", 0.08],
    [102.6, "pop", 0.05], [104.6, "pop", 0.05], [108.4, "pop", 0.05], [111.26, "pop", 0.06], [113.66, "impact", 0.06],
    [CTA[0], "swish", 0.05], [116.6, "typing", 0.07], [117.5, "click", 0.08], [118.3, "pop", 0.06], [D.duration + 0.05, "swish", 0.05], [D.duration + 0.4, "pop", 0.05], [D.duration + 1.6, "click", 0.09],
  ];

  return <AbsoluteFill style={{ background: BG }}>
    {!inCta || ctaK < 1 ? <>
      <World />
      {t < D.duration && <CutOut />}
      <Captions />
    </> : null}
    {(inCta || ctaK > 0) && <AbsoluteFill style={{ opacity: ctaK }}><OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} /><Comment /></AbsoluteFill>}
    <Outro />
    <Audio src={staticFile("r/r31_aroll.mp4")} />
    <Music src="r/r31_music.wav" total={END} base={0.06} boosts={[[D.duration, END, 0.11]]} />
    {sfx.map(([s, n, v], i) => <Sfx key={i} at={s} name={n} vol={v} />)}
  </AbsoluteFill>;
};
