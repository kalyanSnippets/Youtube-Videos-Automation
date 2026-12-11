import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r26_words.json";
import face from "../public/r/r26_face.json";
import run from "../public/r/r26_run.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 26b: Obscura, "canvas" remake. Same voice, cut and length as the approved R26 v3.
   Look: one big light board (dot grid) with ten stations; a virtual camera glides from station to station,
   lines with data dots connect them, and it pulls back over the whole map at the end.
   Kalyan is a cut-out at the bottom the whole time, except the "Comment CLAUDE" ending (full-screen face with the comment box).
   Facts: only the verified ones from R26 (repo page and README on 10 Dec 2026, and our own Chromium test run, labelled "our test").
   Times are seconds on the 66.03 s cut, plus a 2.8 s end card. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
type Row = { n: number; site: string; ok: boolean; ms: number; title: string; mem_mb: number; t: number };
const RUN = run as { total_s: number; peak_mem_mb: number; rows: Row[] };
const BASE = "r/r26fx_aroll.mp4";
const MATTE = "r/r26_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R26B_FRAMES = Math.ceil(END * FPS);
const CTA: [number, number] = [56.5, 62.75];

/* palette (light, like the reference) */
const BG = "#F8F9FD", INK = "#111827", MUTED = "#6B7280", LINE = "#E4E7EF", DOT = "#D5DAE6";
const BLUE = "#2F6BFF", GREEN = "#10B981", ORANGE = "#FF5C38", RED = "#EF4444", GOLD = "#F5B83D";
const SHADOW = "0 18px 40px rgba(17,24,39,0.08), 0 2px 6px rgba(17,24,39,0.05)";

const backE = Easing.out(Easing.back(1.5));
const io = Easing.inOut(Easing.cubic);
const useT = () => useCurrentFrame() / FPS;
const prog = (t: number, a: number, d = 0.3, e: (x: number) => number = backE) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: e });
const lin = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const EMO = (n: string) => staticFile(`b/r26/emoji/${n}.png`);
const LOGO = (n: string) => staticFile(`b/r26/logo/${n}`);
const SHOT = (n: number) => staticFile(`b/r26/shots/${String(n).padStart(2, "0")}.jpg`);

/* ---------- the map: ten stations (world coordinates, each zone 1000 x 840) ---------- */
type St = { id: number; name: string; x: number; y: number; t: number };
const ST: St[] = [
  { id: 1, name: "Claude Code", x: 600, y: 600, t: 0 },
  { id: 2, name: "The find", x: 1800, y: 600, t: 6.9 },
  { id: 3, name: "50 websites", x: 3000, y: 600, t: 10.3 },
  { id: 4, name: "Behind the scenes", x: 3000, y: 1800, t: 17.7 },
  { id: 5, name: "The problem", x: 3000, y: 1800, t: 23.9 },
  { id: 6, name: "Obscura", x: 1800, y: 1800, t: 26.45 },
  { id: 7, name: "No Chrome", x: 600, y: 1800, t: 33.4 },
  { id: 8, name: "Speed", x: 600, y: 3000, t: 37.3 },
  { id: 9, name: "Plug it in", x: 1800, y: 3000, t: 40.6 },
  { id: 10, name: "The big picture", x: 3000, y: 3000, t: 48.95 },
];
const ZW = 1000, ZH = 840;
/* camera keys: [start, duration, worldX, worldY, scale] - each move starts a beat before the word it lands on */
const WHOLE: [number, number, number] = [1800, 1800, 0.285];
const KEYS: [number, number, number, number, number][] = [
  [0, 0, 600, 600, 1.12],
  [0.0, 1.8, 600, 600, 1.0],
  [4.7, 0.6, 600, 640, 0.97],
  [6.75, 0.65, 1800, 600, 1.0],
  [10.15, 0.65, 3000, 600, 1.0],
  [17.55, 0.7, 3000, 1800, 1.0],
  [22.8, 0.5, 3000, 1810, 0.94],
  [26.25, 0.7, 1800, 1800, 1.0],
  [33.25, 0.65, 600, 1800, 1.0],
  [37.15, 0.7, 600, 3000, 1.0],
  [40.45, 0.65, 1800, 3000, 1.0],
  [48.8, 0.7, 3000, 3000, 1.0],
  [54.85, 1.5, WHOLE[0], WHOLE[1], WHOLE[2]],
];
const FY = 560; // screen y the camera centres on (the board sits above the head)
const cam = (t: number) => {
  let i = 0; for (let k = 0; k < KEYS.length; k++) if (KEYS[k][0] <= t) i = k;
  const k = KEYS[i], p = KEYS[Math.max(0, i - 1)];
  const u = k[1] ? io(Math.min(1, Math.max(0, (t - k[0]) / k[1]))) : 1;
  const travel = Math.hypot(k[2] - p[2], k[3] - p[3]) > 300 ? Math.sin(Math.PI * u) * 0.14 : 0; // fly out a little on long moves
  const drift = 1 + 0.018 * Math.min(1, Math.max(0, (t - k[0] - k[1]) / 5)); // slow push while holding
  return { x: p[2] + (k[2] - p[2]) * u, y: p[3] + (k[3] - p[3]) * u, s: (p[4] + (k[4] - p[4]) * u) * (1 - travel) * (i === KEYS.length - 1 ? 1 : drift), moving: k[1] > 0 && t - k[0] < k[1] };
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
/* a small browser card (real screenshot from our test) */
const MiniWin: React.FC<{ n: number; w: number; loading?: boolean; label?: string }> = ({ n, w, loading, label }) => (
  <div style={{ width: w, borderRadius: 12, overflow: "hidden", background: "#fff", border: `1px solid ${LINE}`, boxShadow: SHADOW }}>
    <div style={{ height: w * 0.09, display: "flex", alignItems: "center", gap: w * 0.02, padding: `0 ${w * 0.04}px`, background: "#F3F4F8" }}>
      {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: w * 0.03, height: w * 0.03, borderRadius: 99, background: c }} />)}
      {label && <div style={{ marginLeft: w * 0.03, fontFamily: INTER, fontSize: w * 0.055, color: MUTED }}>{label}</div>}
    </div>
    <div style={{ position: "relative", height: w * 0.58 }}>
      <Img src={SHOT(n)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 0%", filter: loading ? "grayscale(0.6) blur(1px)" : undefined, opacity: loading ? 0.55 : 1 }} />
      {loading && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><Spinner size={w * 0.16} /></div>}
    </div>
  </div>
);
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
  if (t >= CTA[0]) return null;
  return <div style={{ position: "absolute", left: x, top: y0 - arc + (u < 1 ? 0 : hop), filter: "drop-shadow(0 8px 0 rgba(17,24,39,0.10))" }}><Bot px={7} /></div>;
};

/* ---------- world background: zones + connecting lines with data dots ---------- */
const LINKS: [number, number, number][] = [[0, 1, 6.9], [1, 2, 10.3], [2, 3, 17.7], [3, 5, 24.76], [5, 6, 33.4], [6, 7, 37.3], [7, 8, 40.6], [8, 9, 48.95]];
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

/* ---------- stations (local coords 0..1000 x 0..840) ---------- */
const S1: React.FC = () => {
  const t = useT(); const crawl = interpolate(t, [2.0, 4.9], [0.03, 0.22], clamp);
  return <>
    <Card x={230} y={70} w={540} h={250} at={0.05} pad={34}>
      <div style={{ display: "flex", alignItems: "center", gap: 26 }}><LogoTile n="claude.svg" size={120} pad={0.16} bg="#FFF4EE" /><div><Txt size={58} w={800}>Claude Code</Txt><Txt size={26} w={600} c={GREEN} style={{ marginTop: 8 }}>● agent ready</Txt></div></div>
      <div style={{ marginTop: 26, display: "flex", gap: 10 }}>{[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ flex: 1, height: 10, borderRadius: 9, background: t > 0.4 + i * 0.12 ? BLUE : "#EEF1F6" }} />)}</div>
    </Card>
    <Chip x={640} y={30} at={1.18} c={GREEN} solid emo="sparkles" rot={4}>amazing</Chip>
    <Card x={110} y={370} w={780} h={200} at={2.0} pad={28}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}><Spinner size={34} c={ORANGE} /><Txt size={32} w={700}>browsing the web…</Txt></div>
        <Txt size={40} w={800} c={RED} mono><Count a={2.0} b={6.9} to={47} fmt={(v) => `00:${String(Math.round(v)).padStart(2, "0")}`} /></Txt>
      </div>
      <div style={{ position: "relative", marginTop: 34 }}>
        <div style={{ height: 22, borderRadius: 22, background: "#EEF1F6", overflow: "hidden" }}><div style={{ width: `${crawl * 100}%`, height: "100%", background: ORANGE, borderRadius: 22 }} /></div>
        {t >= 3.4 && <Img src={EMO("snail")} style={{ position: "absolute", left: 740 * crawl - 30, top: -62, width: 80, height: 80, transform: `scale(${prog(t, 3.4)}) rotate(${Math.sin(t * 6) * 4}deg)` }} />}
      </div>
    </Card>
    <Chip x={600} y={330} at={3.06} c={RED} solid size={28} rot={-3}>painfully slow</Chip>
    {[[5.44, 40, 10], [5.62, 270, 20], [5.9, 500, 30], [6.14, 730, 40]].map(([at, x, n], i) => <Card key={i} x={x} y={612} w={230} at={at} style={{ background: "transparent", border: "none", boxShadow: "none", transform: `rotate(${(i - 1.5) * 2.5}deg)` }}><MiniWin n={n} w={230} loading /></Card>)}
    <Emo n="hourglass_not_done" at={6.3} x={890} y={560} size={90} />
  </>;
};
const S2: React.FC = () => {
  const t = useT(); const open = t >= 9.8;
  return <>
    <Card x={190} y={50} w={620} h={130} at={7.0} pad={24} style={{ display: "flex", alignItems: "center", gap: 22 }}>
      <LogoTile n="github.svg" size={82} pad={0.16} bg={INK} /><Txt size={44} w={800}>someone on <span style={{ color: BLUE }}>GitHub</span></Txt>
    </Card>
    <Card x={70} y={230} w={860} h={430} at={7.9} pad={28}>
      <div style={{ height: 66, borderRadius: 14, border: `2px solid ${t >= 8 ? BLUE : LINE}`, display: "flex", alignItems: "center", gap: 14, padding: "0 20px", fontFamily: INTER, fontSize: 30, color: INK }}>🔍 <Typed text="headless browser for AI agents" a={8.0} b={8.9} /></div>
      {t >= 9.0 && <div style={{ marginTop: 24, padding: "22px 24px", borderRadius: 18, border: `2px solid ${open ? BLUE : LINE}`, background: open ? "#EEF3FF" : "#fff", opacity: lin(t, 9.0, 9.2), transform: `translateY(${(1 - lin(t, 9.0, 9.2)) * 20}px) scale(${open ? 1.02 : 1})` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}><Img src={LOGO("obscura.png")} style={{ width: 56, height: 56, borderRadius: 12 }} /><Txt size={34} w={800} c={BLUE}>h4ckf0r0day/obscura</Txt></div>
        <Txt size={26} w={500} c={MUTED} style={{ marginTop: 12 }}>The headless browser for AI agents and web scraping</Txt>
        <Txt size={24} w={600} c={MUTED} style={{ marginTop: 12 }}><span style={{ color: ORANGE }}>●</span> Rust · ★ 39.5k</Txt>
      </div>}
      {t >= 9.15 && <div style={{ marginTop: 16, height: 70, borderRadius: 18, border: `2px solid ${LINE}`, opacity: 0.6 * lin(t, 9.15, 9.35) }} />}
    </Card>
    <Cursor path={[[9.1, 900, 780], [9.75, 470, 400]]} click={9.8} />
    <Chip x={600} y={690} at={9.14} c={ORANGE} solid emo="light_bulb" rot={-3}>a clever way around it</Chip>
  </>;
};
const S3: React.FC = () => {
  const t = useT(); const rows = RUN.rows.slice(0, 50); const shown = Math.round(interpolate(t, [12.62, 14.0], [0, 50], clamp));
  const sheetRows = Math.round(interpolate(t, [14.5, 15.95], [0, 9], clamp));
  return <>
    <Card x={60} y={20} w={880} h={110} at={10.45} pad={22} style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <LogoTile n="claude.svg" size={66} pad={0.16} bg="#FFF4EE" /><Txt size={30} w={600} c={INK} mono><Typed text="visit 50 sites → collect → spreadsheet" a={11.1} b={13.4} /></Txt>
    </Card>
    <Card x={40} y={170} w={600} h={470} at={12.3} pad={24}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><Txt size={34} w={800}><span style={{ color: BLUE }}>{shown}</span> / 50 websites</Txt><Txt size={20} w={600} c={MUTED}>our test · 10 Dec</Txt></div>
      <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 6 }}>
        {rows.map((r, i) => <div key={r.n} style={{ aspectRatio: "16 / 11", borderRadius: 6, overflow: "hidden", background: r.ok ? "#EEF1F6" : "#FDECEC", opacity: i < shown ? 1 : 0.12, transform: `scale(${i < shown ? 1 : 0.7})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {r.ok ? i < shown && <Img src={SHOT(r.n)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 0%" }} /> : <span style={{ color: RED, fontFamily: INTER, fontWeight: 900, fontSize: 22 }}>✕</span>}
        </div>)}
      </div>
    </Card>
    <Card x={680} y={170} w={290} h={470} at={13.5} pad={0} style={{ overflow: "hidden" }}>
      <div style={{ padding: "16px 18px", background: "#E8F7F0", display: "flex", alignItems: "center", gap: 10 }}><Img src={EMO("bar_chart")} style={{ width: 40, height: 40 }} /><Txt size={26} w={800} c={GREEN}>sheet.xlsx</Txt></div>
      {rows.filter((r) => r.ok).slice(0, 9).map((r, i) => <div key={r.n} style={{ display: "flex", gap: 8, padding: "9px 16px", borderTop: `1px solid ${LINE}`, opacity: i < sheetRows ? 1 : 0.15 }}>
        <Txt size={17} w={700} c={MUTED} mono style={{ width: 24 }}>{i + 1}</Txt><Txt size={18} w={600} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", width: 200 }}>{r.site}</Txt>
      </div>)}
    </Card>
    {/* data dots flying from the grid into the sheet */}
    {t >= 13.6 && t < 16.2 && Array.from({ length: 7 }, (_, j) => { const p = ((t - 13.6) * 1.4 + j / 7) % 1; return <div key={j} style={{ position: "absolute", left: 560 + p * 220, top: 400 - Math.sin(p * Math.PI) * 120 + j * 6, width: 22, height: 22, borderRadius: 99, background: j % 2 ? GREEN : BLUE, opacity: Math.sin(p * Math.PI) }} />; })}
    <Stamp x={240} y={680} at={16.94} c={GREEN} rot={-6} size={64}>simple, right?</Stamp>
    <Emo n="thinking_face" at={17.46} x={830} y={660} size={100} />
  </>;
};
const S4: React.FC = () => {
  const t = useT(); const run0 = 19.08;
  return <>
    <Chip x={40} y={36} at={17.95} c={INK} solid size={30}>behind the scenes</Chip>
    {/* conveyor */}
    <div style={{ position: "absolute", left: 30, top: 440, width: 640, height: 56, borderRadius: 30, background: "#E7EAF2", overflow: "hidden", opacity: lin(t, 18.0, 18.3) }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: `repeating-linear-gradient(90deg, transparent 0 34px, #CDD3E1 34px 46px)`, backgroundPosition: `${t >= run0 ? (t - run0) * 160 : 0}px 0` }} />
    </div>
    {[11, 22, 33, 44].map((n, i) => {
      const p = t >= run0 ? ((t - run0) * 0.24 + i / 4) % 1 : i / 4; const x = 20 + p * 600; const y = 290;
      return <div key={n} style={{ position: "absolute", left: x, top: y, opacity: lin(t, 18.1, 18.4) * (p > 0.86 ? (1 - p) / 0.14 : 1), transform: `scale(${p > 0.86 ? 1 - (p - 0.86) * 2 : 1})` }}>
        <MiniWin n={n} w={150} loading />
        <div style={{ marginTop: 8 }}><Bar a={18.2 + i * 0.3} d={3 + i} to={0.7} c={ORANGE} h={10} w={150} /></div>
      </div>;
    })}
    <Card x={660} y={150} w={310} h={380} at={18.85} pad={26} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      <Img src={LOGO("chrome.svg")} style={{ width: 150, height: 150, transform: `rotate(${t >= run0 ? (t - run0) * 90 : 0}deg)` }} />
      <Txt size={36} w={800}>Chrome</Txt>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Spinner size={26} c={ORANGE} /><Txt size={22} w={600} c={MUTED}>loading pages…</Txt></div>
    </Card>
    <Emo n="hourglass_not_done" at={20.68} x={560} y={110} size={96} />
    <Card x={40} y={560} w={600} h={230} at={21.9} pad={26}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><Txt size={28} w={800}>Chromium memory</Txt><Txt size={20} w={600} c={MUTED}>our test · 50 sites</Txt></div>
      <div style={{ marginTop: 18 }}><Bar a={22.05} d={0.9} to={0.86} c={RED} h={30} w={548} /></div>
      <div style={{ marginTop: 16, display: "flex", justifyContent: "space-between" }}>
        <Txt size={40} w={900} c={RED}>~<Count a={22.05} b={22.95} to={RUN.peak_mem_mb / 1024} fmt={(v) => v.toFixed(1)} /> GB peak</Txt>
        <Txt size={40} w={900} c={INK}><Count a={22.05} b={22.95} to={RUN.total_s} fmt={(v) => v.toFixed(0)} /> s</Txt>
      </div>
    </Card>
    <Stamp x={570} y={600} at={24.1} c={RED} rot={-9} size={80}>problem</Stamp>
    <Emo n="exploding_head" at={24.15} x={880} y={470} size={100} />
    <Chip x={680} y={560 + 160} at={24.76} c={BLUE} solid size={26}>← a GitHub fix</Chip>
  </>;
};
const S6: React.FC = () => {
  const t = useT(); const rev = 27.1;
  return <>
    <Card x={150} y={40} w={700} h={320} at={26.85} pad={30} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
        <Img src={LOGO("obscura.png")} style={{ width: 150, height: 150, borderRadius: 34, transform: `scale(${t >= rev ? 1 : 0.6}) rotate(${(1 - prog(t, rev, 0.4)) * -30}deg)`, opacity: t >= rev ? 1 : 0.25, boxShadow: SHADOW }} />
        <Txt size={100} w={900} style={{ letterSpacing: -5, opacity: prog(t, rev, 0.25), transform: `translateX(${(1 - prog(t, rev, 0.3)) * 30}px)` }}>Obscura</Txt>
      </div>
      <Txt size={28} w={600} c={MUTED} style={{ marginTop: 14, opacity: lin(t, 27.6, 27.9) }}>headless browser for AI agents</Txt>
    </Card>
    <Burst x={500} y={200} at={rev} n={18} dist={420} />
    <Card x={60} y={410} w={420} h={170} at={27.85} pad={26}>
      <Txt size={22} w={700} c={MUTED}>GitHub stars · 10 Dec</Txt>
      <Txt size={70} w={900} c={INK} style={{ marginTop: 8 }}><span style={{ color: GOLD }}>★</span> <Count a={27.9} b={29.2} to={39.5} fmt={(v) => `${v.toFixed(1)}k`} /></Txt>
    </Card>
    <Chip x={520} y={420} at={28.48} c={GREEN} solid size={30}>open source · Apache-2.0</Chip>
    <Card x={520} y={500} w={420} h={130} at={29.9} pad={22} style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <LogoTile n="rust.svg" size={84} pad={0.14} bg={INK} /><Txt size={40} w={800}>built in Rust</Txt>
    </Card>
    <Emo n="crab" at={30.1} x={860} y={600} size={96} />
    <Chip x={90} y={660} at={31.72} c={BLUE} solid emo="robot" size={34}>AI agents</Chip>
    <Chip x={420} y={680} at={32.58} c={ORANGE} solid emo="high_voltage" size={34}>automation</Chip>
  </>;
};
const S7: React.FC = () => {
  const t = useT(); const strike = 36.08, out = 36.3, inn = 36.62;
  const ko = interpolate(t, [out, out + 0.35], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const ki = interpolate(t, [inn, inn + 0.4], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.4)) });
  return <>
    <Chip x={60} y={36} at={34.2} c={INK} solid emo="eyes" size={30}>what caught my attention</Chip>
    <Card x={230} y={150} w={540} h={130} at={33.6} pad={24} style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <LogoTile n="claude.svg" size={80} pad={0.16} bg="#FFF4EE" /><Txt size={38} w={800}>your AI agent</Txt>
    </Card>
    <svg style={{ position: "absolute", left: 480, top: 285, opacity: lin(t, 33.8, 34.1) }} width={40} height={70}><path d="M20 0 V54 M6 42 L20 58 L34 42" stroke={MUTED} strokeWidth={6} fill="none" strokeLinecap="round" /></svg>
    <div style={{ position: "absolute", left: 150, top: 360, width: 700, height: 230, borderRadius: 28, border: `4px dashed ${DOT}`, opacity: lin(t, 33.8, 34.1) }}>
      <Txt size={22} w={700} c={MUTED} mono style={{ position: "absolute", left: 24, top: -36 }}>underneath</Txt>
    </div>
    {t >= 33.9 && ko < 1 && <div style={{ position: "absolute", left: 180 + ko * 700, top: 390, width: 640, height: 170, borderRadius: 22, background: "#fff", border: `2px solid ${t >= strike ? RED : LINE}`, boxShadow: SHADOW, display: "flex", alignItems: "center", gap: 24, padding: "0 30px", boxSizing: "border-box", opacity: (1 - ko) * lin(t, 33.9, 34.2), transform: `rotate(${ko * 18}deg)` }}>
      <Img src={LOGO("chrome.svg")} style={{ width: 100, height: 100, filter: t >= strike ? "grayscale(0.7)" : undefined }} /><Txt size={40} w={800} c={t >= strike ? RED : INK}>Chrome running</Txt>
      {t >= strike && <svg style={{ position: "absolute", left: 0, top: 0 }} width={640} height={170}><line x1={20} y1={150} x2={20 + 600 * lin(t, strike, strike + 0.15)} y2={150 - 130 * lin(t, strike, strike + 0.15)} stroke={RED} strokeWidth={12} strokeLinecap="round" /></svg>}
    </div>}
    {t >= inn && <div style={{ position: "absolute", left: 180 - (1 - ki) * 700, top: 390, width: 640, height: 170, borderRadius: 22, background: "#fff", border: `3px solid ${GREEN}`, boxShadow: `0 18px 40px ${GREEN}33`, display: "flex", alignItems: "center", gap: 24, padding: "0 30px", boxSizing: "border-box" }}>
      <Img src={LOGO("obscura.png")} style={{ width: 100, height: 100, borderRadius: 22 }} /><div><Txt size={40} w={800}>Obscura engine</Txt><Txt size={24} w={600} c={GREEN} style={{ marginTop: 6 }}>no Chromium process · README</Txt></div>
    </div>}
    <Burst x={500} y={475} at={inn + 0.3} />
  </>;
};
const BENCH: [string, number, number][] = [["Static page", 51, 500], ["JS + XHR", 84, 800], ["Dynamic page", 78, 700]];
const S8: React.FC = () => {
  const t = useT(); const W = 560;
  return <>
    <Chip x={50} y={36} at={37.45} c={INK} solid size={28}>reported by the developers</Chip>
    <Card x={40} y={130} w={920} h={560} at={37.55} pad={30}>
      <div style={{ display: "flex", gap: 28, marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><div style={{ width: 22, height: 22, borderRadius: 6, background: GREEN }} /><Txt size={24} w={700}>Obscura</Txt></div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><div style={{ width: 22, height: 22, borderRadius: 6, background: "#C3C9D6" }} /><Txt size={24} w={700}>headless Chrome</Txt></div>
      </div>
      {BENCH.map(([name, o, c], i) => {
        const a = 38.6 + i * 0.35;
        return <div key={name} style={{ marginTop: 22 }}>
          <Txt size={26} w={700} c={MUTED}>{name}</Txt>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 8 }}><Bar a={a + 0.2} d={0.25} to={o / 800} c={GREEN} h={26} w={W} /><Txt size={30} w={900} c={GREEN} style={{ width: 200 }}><Count a={a + 0.2} b={a + 0.45} to={o} /> ms</Txt></div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 8 }}><Bar a={a} d={1.3} to={c / 800} c="#C3C9D6" h={26} w={W} /><Txt size={30} w={800} c={MUTED} style={{ width: 200 }}>~<Count a={a} b={a + 1.3} to={c} /> ms</Txt></div>
        </div>;
      })}
      <Txt size={20} w={600} c={MUTED} style={{ marginTop: 22 }}>Source: Obscura README benchmarks</Txt>
    </Card>
    <Emo n="rocket" at={39.0} x={820} y={40} size={110} />
  </>;
};
const CODE: [string, string][] = [
  ["k", "const browser = await puppeteer.connect({"],
  ["h", "  browserWSEndpoint: 'ws://127.0.0.1:9222/devtools/browser',"],
  ["", "});"],
];
const S9: React.FC = () => {
  const t = useT(); const plug = 47.95;
  const cable = (fy: number, at: number) => {
    const k = interpolate(t, [Math.max(at + 0.3, 46.4), plug], [0, 1], { ...clamp, easing: io });
    const d = `M 380 ${fy} C 520 ${fy}, 520 300, 650 300`;
    return t >= at ? <path d={d} fill="none" stroke={t >= plug ? GREEN : "#B8C0D0"} strokeWidth={9} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} /> : null;
  };
  const total = CODE.reduce((s, [, l]) => s + l.length + 1, 0); let left = Math.round(interpolate(t, [44.9, 47.3], [0, total], clamp));
  return <>
    <Chip x={50} y={36} at={40.9} c={GOLD} solid emo="star" size={30}>the best part</Chip>
    <svg width={1000} height={600} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{cable(215, 43.82)}{cable(385, 44.64)}</svg>
    <Card x={40} y={150} w={340} h={130} at={43.8} pad={22} from={[-80, 0]} style={{ display: "flex", alignItems: "center", gap: 18 }}><LogoTile n="puppeteer.svg" size={84} pad={0.1} /><Txt size={34} w={800}>Puppeteer</Txt></Card>
    <Card x={40} y={320} w={340} h={130} at={44.62} pad={22} from={[-80, 0]} style={{ display: "flex", alignItems: "center", gap: 18 }}><LogoTile n="playwright.svg" size={84} pad={0.1} /><Txt size={34} w={800}>Playwright</Txt></Card>
    <Card x={640} y={190} w={320} h={220} at={46.2} pad={22} from={[80, 0]} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, border: `3px solid ${t >= plug ? GREEN : LINE}` }}>
      <Img src={LOGO("obscura.png")} style={{ width: 100, height: 100, borderRadius: 22 }} /><Txt size={32} w={800}>Obscura</Txt>
    </Card>
    <Chip x={680} y={430} at={plug} c={GREEN} solid size={26}>● connected</Chip>
    <Emo n="electric_plug" at={46.4} x={520} y={250} size={90} />
    <Burst x={650} y={300} at={plug} />
    <Card x={40} y={520} w={920} h={240} at={44.75} style={{ background: "#151821", border: "1px solid #2A2F3C", overflow: "hidden" }}>
      <div style={{ height: 44, display: "flex", alignItems: "center", gap: 10, padding: "0 18px", background: "#1E2230" }}>{["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 9, background: c }} />)}<Txt size={18} w={600} c="#8A93A6" mono style={{ marginLeft: 10 }}>from the Obscura README</Txt></div>
      <div style={{ padding: "18px 24px" }}>{CODE.map(([k, l], i) => { const n = Math.max(0, Math.min(l.length, left)); left -= l.length + 1; return <div key={i} style={{ fontFamily: MONO, fontSize: 25, lineHeight: 1.7, color: k === "h" ? "#7EE2B8" : k === "k" ? "#9DB8FF" : "#E6E8EE", whiteSpace: "pre" }}>{l.slice(0, n)}</div>; })}</div>
    </Card>
  </>;
};
const S10: React.FC = () => {
  const t = useT();
  const node = (x: number, at: number, logo: string | null, label: string, sub?: React.ReactNode) => <Card x={x} y={120} w={270} h={270} at={at} pad={20} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
    {logo ? <Img src={LOGO(logo)} style={{ width: 110, height: 110, borderRadius: logo.endsWith("png") ? 24 : 0 }} /> : sub}<Txt size={32} w={800}>{label}</Txt>
  </Card>;
  return <>
    {node(30, 49.5, "claude.svg", "Claude")}
    {node(365, 52.0, "obscura.png", "lighter browser")}
    {node(700, 50.4, null, "50 websites", <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 4, width: 170 }}>{Array.from({ length: 50 }, (_, i) => <div key={i} style={{ width: 13, height: 13, borderRadius: 3, background: lin(t, 50.5 + i * 0.012, 50.6 + i * 0.012) > 0.5 ? BLUE : "#E4E7EF" }} />)}</div>)}
    {/* flowing dots between the nodes */}
    {t >= 52.1 && [[300, 365], [635, 700]].map(([a, b], s) => Array.from({ length: 4 }, (_, j) => { const p = ((t - 52.1) * 1.3 + j / 4) % 1; return <div key={`${s}${j}`} style={{ position: "absolute", left: a + (b - a) * p - 10, top: 245, width: 20, height: 20, borderRadius: 99, background: s ? GREEN : BLUE }} />; }))}
    <Emo n="feather" at={52.0} x={560} y={70} size={90} />
    <Chip x={170} y={470} at={53.3} c={GREEN} solid emo="check_mark_button" size={34}>no need to change your setup</Chip>
    <Chip x={300} y={580} at={49.9} c={BLUE} size={28}>researching…</Chip>
  </>;
};
const STN = [S1, S2, S3, S4, null, S6, S7, S8, S9, S10];

/* ---------- the world + camera ---------- */
const World: React.FC = () => {
  const t = useT(); const c = cam(t);
  return <AbsoluteFill style={{ background: BG, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${540 - c.x * c.s}px, ${FY - c.y * c.s}px) scale(${c.s})` }}>
      <div style={{ position: "absolute", left: -3000, top: -3000, width: 9600, height: 9600, backgroundImage: `radial-gradient(${DOT} 3px, transparent 3.5px)`, backgroundSize: "44px 44px" }} />
      <Links />
      {ST.map((s, i) => { const C = STN[i]; return C ? <Zone key={s.id} s={s}><C /></Zone> : null; })}
      <Mascot />
    </div>
  </AbsoluteFill>;
};

/* top step counter, like the reference */
const Steps: React.FC = () => {
  const t = useT(); const s = stationAt(t); const since = t - s.t; const k = prog(t, s.t, 0.3);
  if (t >= 54.9) return null;
  return <div style={{ position: "absolute", left: 0, right: 0, top: 70, display: "flex", justifyContent: "center" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 24px", borderRadius: 999, background: "rgba(255,255,255,0.94)", border: `1px solid ${LINE}`, boxShadow: SHADOW }}>
      <Txt size={26} w={800} c={BLUE} mono>{String(s.id).padStart(2, "0")} / 10</Txt>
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
const Worth: React.FC = () => {
  const t = useT(); if (t < 55.75 || t >= CTA[0]) return null;
  return <><Stamp x={170} y={330} at={55.78} c={GREEN} rot={-7} size={92}>worth testing</Stamp><Emo n="test_tube" at={55.9} x={820} y={250} size={130} /></>;
};
const Follow: React.FC = () => {
  const t = useT(); if (t < CTA[1] || t >= D.duration) return null; const tap = 63.15; const on = t >= tap;
  const press = interpolate(t, [tap - 0.1, tap, tap + 0.15], [1, 0.93, 1], clamp);
  return <>
    <AbsoluteFill style={{ background: "rgba(248,249,253,0.55)" }} />
    <Card x={110} y={300} w={860} h={180} at={CTA[1] + 0.05} pad={28} style={{ display: "flex", alignItems: "center", gap: 24 }}>
      <Img src={staticFile("img/portrait26.png")} style={{ width: 112, height: 112, borderRadius: 99, objectFit: "cover", objectPosition: "50% 12%", background: "#EEF3FF", border: `3px solid ${BLUE}` }} />
      <div style={{ flex: 1 }}><Txt size={40} w={800}>AI with Kalyan</Txt><Txt size={24} w={600} c={MUTED} style={{ marginTop: 6 }}>@ai_with_kalyan · GitHub finds</Txt></div>
      <div style={{ transform: `scale(${press})`, padding: "16px 30px", borderRadius: 14, background: on ? "#EEF1F6" : BLUE, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: on ? INK : "#fff" }}>{on ? "Following" : "Follow"}</div>
    </Card>
    <Cursor path={[[CTA[1] + 0.1, 980, 700], [tap - 0.05, 860, 410]]} click={tap} />
    <Emo n="red_heart" at={tap + 0.05} x={850} y={170} size={110} />
    <Chip x={200} y={540} at={64.85} c={BLUE} solid emo="gem_stone" size={36}>more useful GitHub finds</Chip>
  </>;
};
const Outro: React.FC = () => {
  const t = useT(); if (t < D.duration) return null; const a = D.duration;
  const out = interpolate(t, [END - 0.5, END], [1, 0], clamp);
  return <AbsoluteFill style={{ background: BG, opacity: out * lin(t, a, a + 0.2) }}>
    <AbsoluteFill style={{ backgroundImage: `radial-gradient(${DOT} 2px, transparent 2.5px)`, backgroundSize: "36px 36px", opacity: 0.8 }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 470, display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
      <Img src={LOGO("obscura.png")} style={{ width: 190, height: 190, borderRadius: 44, boxShadow: SHADOW, transform: `scale(${prog(t, a + 0.05, 0.35)})` }} />
      <Txt size={140} w={900} style={{ letterSpacing: -6, opacity: lin(t, a + 0.15, a + 0.4) }}>Obscura</Txt>
    </div>
    <Chip x={260} y={920} at={a + 0.35} c={ORANGE} solid emo="speech_balloon" size={40}>Comment CLAUDE</Chip>
    <Chip x={150} y={1030} at={a + 0.55} c={BLUE} size={34}>Full setup guide · aiwithkalyan.com</Chip>
    <div style={{ position: "absolute", left: 470, top: 1180, opacity: lin(t, a + 0.7, a + 0.9) }}><Bot px={11} /></div>
  </AbsoluteFill>;
};

/* ---------- main ---------- */
export const Reel26b: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const inCta = t >= CTA[0] && t < CTA[1];
  const ctaK = Math.min(interpolate(t, [CTA[0], CTA[0] + 0.2], [0, 1], clamp), interpolate(t, [CTA[1] - 0.2, CTA[1]], [1, 0], clamp));
  const moveSfx: [number, string, number][] = KEYS.slice(3).map(([a]) => [a, "swish", 0.05]);
  const sfx: [number, string, number][] = [
    ...moveSfx,
    [0.05, "pop", 0.06], [1.18, "pop", 0.05], [2.0, "pop", 0.05], [3.06, "blip", 0.05], [5.44, "pop", 0.04], [5.9, "pop", 0.04], [6.14, "pop", 0.04],
    [7.0, "pop", 0.05], [8.0, "typing", 0.07], [9.8, "click", 0.09], [9.14, "pop", 0.05],
    [10.45, "pop", 0.05], [11.1, "typing", 0.06], [12.62, "blip", 0.05], [13.5, "pop", 0.05], [14.5, "blip", 0.04], [16.94, "impact", 0.05],
    [17.95, "pop", 0.05], [18.85, "pop", 0.05], [20.68, "pop", 0.04], [22.05, "blip", 0.05], [24.1, "impact", 0.07],
    [27.1, "ding", 0.07], [27.9, "blip", 0.04], [28.48, "pop", 0.05], [29.9, "pop", 0.05], [31.72, "pop", 0.05], [32.58, "pop", 0.05],
    [34.2, "pop", 0.05], [36.08, "click", 0.08], [36.3, "swish", 0.04], [36.62, "pop", 0.06],
    [37.45, "pop", 0.05], [38.6, "blip", 0.05], [39.0, "pop", 0.04],
    [40.9, "pop", 0.05], [43.8, "pop", 0.05], [44.62, "pop", 0.05], [44.9, "typing", 0.06], [46.2, "pop", 0.05], [47.95, "ding", 0.07],
    [49.5, "pop", 0.05], [50.4, "pop", 0.05], [52.0, "pop", 0.05], [53.3, "pop", 0.05], [55.78, "impact", 0.06],
    [CTA[1], "swish", 0.05], [63.15, "click", 0.09], [64.85, "pop", 0.05], [D.duration + 0.05, "swish", 0.05], [D.duration + 0.4, "pop", 0.05],
  ];
  return <AbsoluteFill style={{ background: BG }}>
    {!inCta || ctaK < 1 ? <>
      <World />
      <Worth />
      <Follow />
      {t < D.duration && <CutOut />}
      <Captions />
    </> : null}
    {(inCta || ctaK > 0) && <AbsoluteFill style={{ opacity: ctaK }}><OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} /></AbsoluteFill>}
    <Outro />
    <Audio src={staticFile(BASE)} />
    <Music src="r/r26_music.wav" total={END} base={0.06} boosts={[[D.duration, END, 0.11]]} />
    {sfx.map(([s, n, v], i) => <Sfx key={i} at={s} name={n} vol={v} />)}
  </AbsoluteFill>;
};
