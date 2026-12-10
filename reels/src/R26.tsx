import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r26_words.json";
import face from "../public/r/r26_face.json";
import run from "../public/r/r26_run.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 26: Obscura, v3 = v2 "real" look + motion layer (3D Fluent emojis, official logos, camera tilts, cursor, whips, OpusClip-style captions).
   v2 notes (the user asked for realistic: real websites, real look, real things).
   Dark, clean tech style: near-black stage, real browser/terminal/editor windows, Inter only, one accent colour.
   No mascot, emoji or cartoon clips. Everything on screen is real:
   - page-load recordings of wired.com and nasa.gov, and a real Playwright run that visited 50 public sites
     (10 Dec 2026, headless Chromium in this container): 186.5 s total, peak Chromium RSS ~2.0 GB, 48 screenshots,
     two failures (ibm.com timeout, pypi.org certificate error), several sites blocked the bot. Data: public/r/r26_run.json.
   - github.com/h4ckf0r0day/obscura recorded the same day (39.5k stars, Apache-2.0); README speed table and Puppeteer code.
   - one photoreal Higgsfield shot (labelled "AI footage" on screen).
   Times = seconds on the 66.03 s cut, plus a 2.8 s end card. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
type Row = { n: number; site: string; ok: boolean; ms: number; title: string; mem_mb: number; t: number };
const RUN = run as { total_s: number; peak_mem_mb: number; rows: Row[] };
const BASE = "r/r26fx_aroll.mp4";
const MATTE = "r/r26_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R26_FRAMES = Math.ceil(END * FPS);

const BG = "#0A0B0D", PANEL = "#15171B", LINE = "#2A2D34", TXT = "#F4F4F5", MUTED = "#8B9099", AC = "#FF6A3D", GOOD = "#3DDC97", BAD = "#FF5C5C";
const L = (abs: number, a: number) => f(abs) - f(a);
const ease = Easing.out(Easing.cubic);
const backE = Easing.out(Easing.back(1.2)); // one personality: quick, slight overshoot
const pop = (frame: number, at: number, d = 7) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const fade = (frame: number, at: number, d = 6) => interpolate(frame - at, [0, d], [0, 1], clamp);
const shortTitle = (r: Row) => (r.ok ? (r.title || "(no title)") : r.title.includes("Timeout") ? "timed out" : "failed");
const blocked = (r: Row) => /just a moment|403|access denied|attention required|technical difficulties/i.test(r.title);

/* ---------- speaker placement (same as the cream style) ---------- */
const smooth = (arr: number[], t: number) => {
  const i = Math.max(0, FT.t.findIndex((x) => x > t) - 1); let s = 0, n = 0;
  for (let k = Math.max(0, i - 3); k <= Math.min(arr.length - 1, i + 3); k++) { s += arr[k]; n++; }
  return s / n;
};
const CARD = { x: 40, y: 1010, w: 1000, h: 870, r: 40 };
const SC = 0.98;
const placement = (t: number) => {
  const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  return { left: (1080 - 1080 * SC) / 2, top: CARD.y - 170 - hairTop * SC };
};

/* ---------- shared look ---------- */
const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: BG }}>
    <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 0%, rgba(255,106,61,0.10), transparent 55%)" }} />
    {children}
  </AbsoluteFill>
);
const In: React.FC<{ at: number; x: number; y: number; w: number; h?: number; children: React.ReactNode; z?: number }> = ({ at, x, y, w, h, children }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 8);
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: Math.min(1, k * 1.6), transform: `translateY(${(1 - k) * 24}px) scale(${0.97 + 0.03 * k})` }}>{children}</div>;
};
const Dots = () => <div style={{ display: "flex", gap: 9 }}>{["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 99, background: c }} />)}</div>;
const Win: React.FC<{ url?: string; title?: string; h: number; children: React.ReactNode; light?: boolean }> = ({ url, title, h, children, light }) => (
  <div style={{ width: "100%", height: h, borderRadius: 18, overflow: "hidden", background: light ? "#fff" : PANEL, border: `1px solid ${LINE}`, boxShadow: "0 30px 70px rgba(0,0,0,0.55)" }}>
    <div style={{ height: 50, display: "flex", alignItems: "center", gap: 16, padding: "0 18px", background: "#1C1E23", borderBottom: `1px solid ${LINE}` }}>
      <Dots />
      {url !== undefined
        ? <div style={{ flex: 1, height: 32, borderRadius: 8, background: "#0F1013", display: "flex", alignItems: "center", padding: "0 14px", fontFamily: INTER, fontSize: 20, color: "#C4C7CE" }}><span style={{ color: MUTED, marginRight: 8 }}>🔒</span>{url}</div>
        : <div style={{ fontFamily: MONO, fontSize: 20, color: MUTED }}>{title}</div>}
    </div>
    <div style={{ position: "relative", height: h - 50, overflow: "hidden" }}>{children}</div>
  </div>
);
const Tag: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = MUTED }) => (
  <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 2, textTransform: "uppercase", color }}>{children}</div>
);
const Title: React.FC<{ at: number; y: number; size?: number; children: React.ReactNode; x?: number }> = ({ at, y, size = 84, children, x = 60 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 8);
  return <div style={{ position: "absolute", left: x, right: 60, top: y, fontFamily: INTER, fontWeight: 800, fontSize: size, lineHeight: 1.04, letterSpacing: -size * 0.035, color: TXT, opacity: Math.min(1, k * 1.6), transform: `translateY(${(1 - k) * 18}px)` }}>{children}</div>;
};
const A: React.FC<{ children: React.ReactNode; c?: string }> = ({ children, c = AC }) => <span style={{ color: c }}>{children}</span>;
const Chip: React.FC<{ at: number; children: React.ReactNode; on?: boolean }> = ({ at, children, on }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 7);
  return <div style={{ display: "inline-flex", padding: "10px 20px", borderRadius: 999, border: `1px solid ${on ? AC : LINE}`, background: on ? "rgba(255,106,61,0.12)" : PANEL, color: on ? AC : "#D4D6DB", fontFamily: INTER, fontWeight: 600, fontSize: 28, opacity: Math.min(1, k * 1.6), transform: `scale(${0.9 + 0.1 * k})` }}>{children}</div>;
};
const Stat: React.FC<{ at: number; x: number; y: number; w: number; label: string; value: string; color?: string; note?: string }> = ({ at, x, y, w, label, value, color = TXT, note }) => (
  <In at={at} x={x} y={y} w={w}>
    <div style={{ padding: "24px 28px", borderRadius: 18, background: PANEL, border: `1px solid ${LINE}` }}>
      <Tag>{label}</Tag>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 76, letterSpacing: -3, color, marginTop: 6, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      {note && <div style={{ fontFamily: INTER, fontSize: 22, color: MUTED, marginTop: 4 }}>{note}</div>}
    </div>
  </In>
);
const Timer: React.FC<{ from: number; max?: number; color?: string }> = ({ from, max, color = BAD }) => {
  const frame = useCurrentFrame(); let s = Math.max(0, (frame - from) / FPS); if (max) s = Math.min(s, max);
  return <span style={{ fontFamily: MONO, fontWeight: 700, color, fontVariantNumeric: "tabular-nums" }}>{s.toFixed(1)} s</span>;
};
const Loader: React.FC<{ size?: number }> = ({ size = 26 }) => {
  const frame = useCurrentFrame();
  return <div style={{ width: size, height: size, borderRadius: 99, border: `3px solid ${LINE}`, borderTopColor: AC, transform: `rotate(${frame * 16}deg)` }} />;
};
const Source: React.FC<{ at: number; y: number; children: React.ReactNode }> = ({ at, y, children }) => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", left: 60, right: 60, top: y, fontFamily: INTER, fontSize: 22, color: MUTED, opacity: fade(frame, at) }}>{children}</div>;
};

/* ---------- motion layer (v3): 3D emojis (Microsoft Fluent, MIT), official logos, camera moves ---------- */
const EMO = (n: string) => staticFile(`b/r26/emoji/${n}.png`);
const LOGO = (n: string) => staticFile(`b/r26/logo/${n}`);
const Emo: React.FC<{ n: string; at: number; x: number; y: number; size?: number; float?: boolean; spin?: boolean }> = ({ n, at, x, y, size = 120, float = true, spin }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const u = frame - at;
  const k = interpolate(u, [0, 9], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2.2)) });
  const bob = float ? Math.sin(u / 9) * 8 : 0; const rot = spin ? (1 - k) * -180 : Math.sin(u / 13) * 6;
  return <Img src={EMO(n)} style={{ position: "absolute", left: x, top: y + bob, width: size, height: size, transform: `scale(${k}) rotate(${rot}deg)`, filter: "drop-shadow(0 14px 18px rgba(0,0,0,0.45))" }} />;
};
const Logo: React.FC<{ src: string; at: number; x: number; y: number; size?: number; from?: [number, number]; plate?: boolean; sweep?: boolean; scale?: number }> = ({ src, at, x, y, size = 120, from = [0, 60], plate = true, sweep = true, scale = 1 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const u = frame - at;
  const k = interpolate(u, [0, 11], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.6)) });
  const sw = interpolate(u, [8, 26], [-1.2, 1.4], clamp);
  return <div style={{ position: "absolute", left: x + from[0] * (1 - k), top: y + from[1] * (1 - k), width: size, height: size, opacity: Math.min(1, k * 1.5), transform: `scale(${(0.6 + 0.4 * k) * scale})`, borderRadius: size * 0.26, overflow: "hidden", background: plate ? "linear-gradient(160deg,#24262C,#141519)" : undefined, border: `1px solid ${plate ? LINE : "#3A3E46"}`, boxShadow: plate ? "0 18px 40px rgba(0,0,0,0.55)" : "0 0 0 1px rgba(255,255,255,0.06), 0 18px 40px rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center" }}>
    <Img src={src} style={{ width: plate ? "64%" : "100%", height: plate ? "64%" : "100%", objectFit: "contain" }} />
    {sweep && <div style={{ position: "absolute", inset: 0, background: `linear-gradient(110deg, transparent ${40 + sw * 50}%, rgba(255,255,255,0.35) ${48 + sw * 50}%, transparent ${56 + sw * 50}%)` }} />}
  </div>;
};
/* camera: a slow push and a gentle 3D tilt on a real screen */
const Tilt: React.FC<{ children: React.ReactNode; from?: [number, number]; to?: [number, number]; push?: [number, number]; dur?: number; origin?: string }> = ({ children, from = [14, -10], to = [3, -2], push = [0.94, 1.04], dur = 60, origin = "50% 40%" }) => {
  const frame = useCurrentFrame(); const k = interpolate(frame, [0, dur], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return <div style={{ position: "absolute", inset: 0, perspective: 1400 }}><div style={{ position: "absolute", inset: 0, transformOrigin: origin, transform: `rotateX(${from[0] + (to[0] - from[0]) * k}deg) rotateY(${from[1] + (to[1] - from[1]) * k}deg) scale(${push[0] + (push[1] - push[0]) * k})` }}>{children}</div></div>;
};
const Cursor: React.FC<{ path: [number, number, number][]; click?: number }> = ({ path, click }) => { // [frame, x, y]
  const frame = useCurrentFrame(); if (frame < path[0][0]) return null;
  const xs = path.map((p) => p[0]); const x = interpolate(frame, xs, path.map((p) => p[1]), { ...clamp, easing: Easing.inOut(Easing.cubic) }); const y = interpolate(frame, xs, path.map((p) => p[2]), { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const press = click !== undefined ? interpolate(frame, [click - 2, click, click + 4], [1, 0.82, 1], clamp) : 1;
  const r = click !== undefined ? interpolate(frame, [click, click + 14], [0, 70], clamp) : 0; const ro = click !== undefined ? interpolate(frame, [click, click + 14], [0.7, 0], clamp) : 0;
  return <>
    {click !== undefined && frame >= click && <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: 999, border: `4px solid ${AC}`, opacity: ro }} />}
    <svg style={{ position: "absolute", left: x - 6, top: y - 4, transform: `scale(${press})`, transformOrigin: "6px 4px", filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.5))" }} width={44} height={56} viewBox="0 0 22 28"><path d="M2 2 L2 22 L7 17 L10.5 25 L14 23.5 L10.6 15.8 L17.5 15.8 Z" fill="#fff" stroke="#111" strokeWidth={1.6} strokeLinejoin="round" /></svg>
  </>;
};
const Sweep: React.FC<{ at: number; dur?: number }> = ({ at, dur = 18 }) => { // a light sweep across the frame
  const frame = useCurrentFrame(); const u = (frame - at) / dur; if (u < 0 || u > 1) return null;
  return <AbsoluteFill style={{ pointerEvents: "none", background: `linear-gradient(115deg, transparent ${u * 140 - 30}%, rgba(255,255,255,0.10) ${u * 140 - 15}%, transparent ${u * 140}%)` }} />;
};
const SpeedLines: React.FC<{ at: number; y: number; h: number }> = ({ at, y, h }) => {
  const frame = useCurrentFrame(); const u = frame - at; if (u < 0 || u > 16) return null;
  return <>{Array.from({ length: 9 }, (_, i) => { const yy = y + ((i * 53) % h); const x = interpolate(u, [0, 16], [-300, 1300 + i * 40]); return <div key={i} style={{ position: "absolute", left: x - (i % 3) * 120, top: yy, width: 220 + (i % 3) * 80, height: 3, borderRadius: 3, background: "linear-gradient(90deg, transparent, rgba(61,220,151,0.8))", opacity: 1 - u / 16 }} />; })}</>;
};
const Gauge: React.FC<{ value: number; max: number; x: number; y: number; at: number; label: string; unit: string }> = ({ value, max, x, y, at, label, unit }) => {
  const frame = useCurrentFrame(); const k = interpolate(frame, [at, at + 40], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const v = value * k; const p = v / max; const R = 150; const ang = Math.PI * (1 - p);
  const col = p > 0.7 ? BAD : p > 0.4 ? "#FEBC2E" : GOOD;
  const arc = (a0: number, a1: number) => `M ${R + R * Math.cos(a0)} ${R - R * Math.sin(a0)} A ${R} ${R} 0 0 1 ${R + R * Math.cos(a1)} ${R - R * Math.sin(a1)}`;
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: 2 * R + 40, opacity: fade(frame, at) }}>
    <svg width={2 * R + 40} height={R + 30} style={{ overflow: "visible" }}><g transform="translate(20,20)">
      <path d={arc(Math.PI, 0)} stroke="#22252B" strokeWidth={26} fill="none" strokeLinecap="round" />
      {p > 0.005 && <path d={arc(Math.PI, ang)} stroke={col} strokeWidth={26} fill="none" strokeLinecap="round" />}
      <line x1={R} y1={R} x2={R + (R - 40) * Math.cos(ang)} y2={R - (R - 40) * Math.sin(ang)} stroke="#fff" strokeWidth={6} strokeLinecap="round" /><circle cx={R} cy={R} r={12} fill="#fff" />
    </g></svg>
    <div style={{ textAlign: "center", marginTop: -6, fontFamily: INTER, fontWeight: 800, fontSize: 58, color: col, fontVariantNumeric: "tabular-nums", letterSpacing: -2 }}>{v.toFixed(1)} {unit}</div>
    <div style={{ textAlign: "center" }}><Tag>{label}</Tag></div>
  </div>;
};

/* ---------- beats ---------- */
const Start: React.FC = () => {
  const frame = useCurrentFrame();
  return <>
    <Logo src={LOGO("claude.svg")} at={2} x={470} y={130} size={140} from={[0, -120]} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 290, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 54, color: "#fff", letterSpacing: -1.5, textShadow: "0 4px 18px rgba(0,0,0,0.6)", opacity: fade(frame, L(0.7, 0)), transform: `translateY(${interpolate(frame, [L(0.7, 0), L(0.7, 0) + 8], [16, 0], clamp)}px)` }}>Claude Code</div>
  </>;
};
const LoadWin: React.FC<{ src: string; url: string; at: number; y?: number; h?: number; turtle?: boolean }> = ({ src, url, at, y = 230, h = 540, turtle }) => {
  const frame = useCurrentFrame(); const crawl = interpolate(frame, [at, at + 150], [0.02, 0.3], clamp);
  return <In at={at} x={60} y={y} w={960}>
    <Win url={url} h={h}>
      <OffthreadVideo src={staticFile(src)} muted style={{ width: 960, height: 600, objectFit: "cover", objectPosition: "50% 0%", background: "#fff" }} />
      <div style={{ position: "absolute", right: 16, bottom: 16, display: "flex", alignItems: "center", gap: 12, padding: "10px 16px", borderRadius: 12, background: "rgba(10,11,13,0.85)", fontSize: 26 }}><Loader /><Timer from={at} /></div>
      {turtle && <div style={{ position: "absolute", left: 0, top: 0, height: 5, width: `${crawl * 100}%`, background: AC }} />}
    </Win>
    {turtle && <Img src={EMO("turtle")} style={{ position: "absolute", left: 960 * crawl - 50, top: -62, width: 96, height: 96, transform: `rotate(${Math.sin(frame / 4) * 4}deg)`, filter: "drop-shadow(0 10px 12px rgba(0,0,0,0.5))" }} />}
  </In>;
};
const Slow: React.FC = () => {
  const a = 1.94;
  return <>
    <Tilt from={[10, 0]} to={[0, 0]} push={[0.96, 1.08]} dur={30}><LoadWin src="b/r26/load0.mp4" url="wired.com" at={2} y={250} turtle /></Tilt>
    <Title at={L(2.06, a)} y={90} size={80}>Painfully <A c={BAD}>slow</A>.</Title>
  </>;
};
const Tabs: React.FC = () => {
  const frame = useCurrentFrame(); const a = 4.85;
  const wins: [string, string, boolean][] = [["b/r26/load2.mp4", "theverge.com", true], ["b/r26/shots/10.jpg", "bbc.com", false], ["b/r26/load0.mp4", "wired.com", true], ["b/r26/load1.mp4", "nasa.gov", true]];
  return <>
    <Title at={L(5.44, a)} y={80} size={72}>Browsing <A>multiple</A> websites</Title>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1000, perspective: 1600 }}>
      {wins.map(([src, url, vid], i) => {
        const at = 1 + i * 5; const k = interpolate(frame - at, [0, 12], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.3)) }); if (frame < at) return null;
        const fan = (i - 1.5); const x = 150 + fan * 70, y = 240 + i * 46;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 780, opacity: Math.min(1, k * 1.5), transform: `translateY(${(1 - k) * 200}px) rotateY(${-18 + fan * 2}deg) rotateZ(${fan * 2.5}deg) scale(${0.9 + 0.1 * k})`, transformOrigin: "50% 100%" }}>
          <Win url={url} h={440}>
            {vid ? <OffthreadVideo src={staticFile(src)} muted style={{ width: 780, height: 490, objectFit: "cover", objectPosition: "50% 0%", background: "#fff" }} /> : <Img src={staticFile(src)} style={{ width: 780, height: 490, objectFit: "cover" }} />}
            <div style={{ position: "absolute", right: 12, bottom: 12, padding: 8, borderRadius: 10, background: "rgba(10,11,13,0.85)" }}><Loader size={22} /></div>
          </Win>
        </div>;
      })}
    </div>
    <Emo n="hourglass_not_done" at={L(5.9, a)} x={880} y={760} size={110} />
  </>;
};
const Someone: React.FC = () => {
  const frame = useCurrentFrame(); const at = L(7.6, 6.9);
  return <>
    <Logo src={LOGO("github.svg")} at={at} x={480} y={120} size={120} from={[0, -80]} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 262, display: "flex", justifyContent: "center", opacity: fade(frame, at + 4) }}>
      <div style={{ padding: "12px 24px", borderRadius: 14, background: "rgba(10,11,13,0.7)", border: "1px solid rgba(255,255,255,0.15)", fontFamily: INTER, fontWeight: 700, fontSize: 38, color: "#fff" }}>someone on <span style={{ color: AC }}>GitHub</span></div>
    </div>
  </>;
};
const Clever: React.FC = () => {
  const frame = useCurrentFrame(); const a = 8.45; const q = "headless browser for AI agents";
  const typed = q.slice(0, Math.round(interpolate(frame, [2, 26], [0, q.length], clamp)));
  const click = L(9.8, a); const opened = frame >= click + 4;
  return <>
    <Title at={L(9.14, a)} y={70} size={74}>A <A>clever</A> way around it.</Title>
    <In at={1} x={60} y={210} w={960}>
      <Win url="github.com/search" h={520}>
        <div style={{ padding: 24 }}>
          <div style={{ height: 58, borderRadius: 10, border: `1px solid ${LINE}`, background: "#0F1013", display: "flex", alignItems: "center", gap: 12, padding: "0 18px", fontFamily: INTER, fontSize: 28, color: TXT }}>🔍 {typed}<span style={{ opacity: frame % 16 < 8 ? 1 : 0 }}>|</span></div>
          {frame > 26 && <div style={{ marginTop: 22, padding: "22px 24px", borderRadius: 14, border: `1px solid ${opened ? AC : LINE}`, background: opened ? "rgba(255,106,61,0.08)" : "#121317", opacity: fade(frame, 26), transform: `scale(${opened ? 1.02 : 1})` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}><Img src={LOGO("obscura.png")} style={{ width: 44, height: 44, borderRadius: 8 }} /><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 32, color: "#6CB6FF" }}>h4ckf0r0day/obscura</div></div>
            <div style={{ fontFamily: INTER, fontSize: 26, color: "#C4C7CE", marginTop: 10 }}>The headless browser for AI agents and web scraping</div>
            <div style={{ fontFamily: INTER, fontSize: 22, color: MUTED, marginTop: 12 }}>● Rust · ★ 39.5k</div>
          </div>}
          {frame > 34 && <div style={{ marginTop: 14, padding: "18px 24px", borderRadius: 14, border: `1px solid ${LINE}`, background: "#121317", opacity: 0.45 * fade(frame, 34), height: 70 }} />}
        </div>
      </Win>
    </In>
    <Cursor path={[[14, 980, 760], [click, 560, 360]]} click={click} />
    <Emo n="light_bulb" at={L(9.14, a)} x={900} y={40} size={110} />
    <Sweep at={click + 2} />
  </>;
};
const LOG = RUN.rows;
const Fifty: React.FC = () => {
  const frame = useCurrentFrame(); const a = 10.3;
  const t0 = L(11.6, a), t1 = L(13.9, a);
  const shown = Math.round(interpolate(frame, [t0, t1], [0, 50], clamp));
  const gridAt = L(13.7, a); const okShots = LOG.filter((r) => r.ok);
  return <>
    <Title at={L(11.56, a)} y={70} size={72}>Claude, visit <A>{frame < t0 ? 50 : Math.max(1, shown)}</A> websites</Title>
    <Logo src={LOGO("claude.svg")} at={L(11.56, a)} x={900} y={40} size={110} from={[80, 0]} />
    {frame < gridAt + 6 && <div style={{ opacity: interpolate(frame, [gridAt, gridAt + 6], [1, 0], clamp) }}><In at={1} x={60} y={210} w={960}>
      <Win title="terminal · node visit50.js  (real run, sped up)" h={560}>
        <div style={{ padding: "16px 22px", fontFamily: MONO, fontSize: 21, lineHeight: 1.5, color: "#C4C7CE" }}>
          {LOG.slice(Math.max(0, shown - 13), shown).map((r) => (
            <div key={r.n} style={{ whiteSpace: "nowrap", overflow: "hidden" }}>
              <span style={{ color: MUTED }}>[{String(r.n).padStart(2, " ")}/50]</span>{" "}
              <span style={{ color: r.ok ? (blocked(r) ? "#FEBC2E" : GOOD) : BAD }}>{r.ok ? (blocked(r) ? "blk" : "ok ") : "ERR"}</span>{" "}
              <span style={{ color: TXT }}>{String(r.ms).padStart(6, " ")} ms</span>  {r.site}
            </div>
          ))}
        </div>
      </Win>
    </In></div>}
    {frame >= gridAt && <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1000, perspective: 1500 }}>
      <div style={{ position: "absolute", left: 60, top: 220, width: 960, display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 8, transform: `rotateX(${interpolate(frame, [gridAt, gridAt + 60], [22, 8], clamp)}deg)`, transformOrigin: "50% 100%" }}>
        {okShots.slice(0, 48).map((r, i) => {
          const at = gridAt + Math.floor(i * 0.8); const k = interpolate(frame - at, [0, 10], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.4)) });
          const col = i % 8, row = Math.floor(i / 8); const dx = (3.5 - col) * 118, dy = 230 - row * 80;
          return <div key={r.n} style={{ aspectRatio: "16 / 10", borderRadius: 6, overflow: "hidden", border: `1px solid ${LINE}`, opacity: frame < at ? 0 : Math.min(1, k * 1.8), transform: `translate(${dx * (1 - k)}px, ${dy * (1 - k)}px) scale(${0.3 + 0.7 * k})` }}>
            <Img src={staticFile(`b/r26/shots/${String(r.n).padStart(2, "0")}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>;
        })}
      </div>
    </div>}
    {frame >= gridAt && <Source at={gridAt + 10} y={740}>Real screenshots from our test run · 10 Dec 2026</Source>}
    <Emo n="bar_chart" at={L(15.94, a)} x={880} y={770} size={110} />
  </>;
};
const Simple: React.FC = () => {
  const a = 16.55;
  return <>
    <Title at={L(16.7, a)} y={200} size={96}>Sounds simple,<br /><A>right?</A></Title>
    <Emo n="thinking_face" at={L(17.3, a)} x={780} y={210} size={170} spin />
    <In at={L(16.9, a)} x={60} y={490} w={960}>
      <Win title="terminal" h={150}>
        <div style={{ padding: "22px 24px", fontFamily: MONO, fontSize: 28, color: TXT }}><span style={{ color: GOOD }}>✓</span> done · 50 sites</div>
      </Win>
    </In>
  </>;
};
const MemChart: React.FC<{ at: number; w?: number }> = ({ at, w = 960 }) => {
  const frame = useCurrentFrame(); const W = w, H = 170; const max = 2200;
  const k = interpolate(frame, [at, at + 40], [0, 1], { ...clamp, easing: ease });
  const pts = LOG.map((r, i) => [(i / (LOG.length - 1)) * W, H - (r.mem_mb / max) * H]);
  const n = Math.max(2, Math.round(pts.length * k));
  const d = pts.slice(0, n).map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return <svg width={W} height={H} style={{ overflow: "visible", opacity: frame < at ? 0 : 1 }}>
    {[1, 2].map((g) => <g key={g}><line x1={0} x2={W} y1={H - (g * 1024 / max) * H} y2={H - (g * 1024 / max) * H} stroke={LINE} strokeDasharray="4 6" /><text x={W - 4} y={H - (g * 1024 / max) * H - 6} textAnchor="end" fill={MUTED} fontFamily="Inter" fontSize={18}>{g} GB</text></g>)}
    <path d={`${d} L${pts[n - 1][0]},${H} L0,${H} Z`} fill="rgba(255,92,92,0.15)" />
    <path d={d} fill="none" stroke={BAD} strokeWidth={4} strokeLinejoin="round" />
    <circle cx={pts[n - 1][0]} cy={pts[n - 1][1]} r={7} fill={BAD} />
  </svg>;
};
const Heavy: React.FC = () => {
  const frame = useCurrentFrame(); const a = 17.7; const mins = Math.floor(RUN.total_s / 60), secs = Math.round(RUN.total_s % 60);
  const grow = interpolate(frame, [L(19.2, a), L(22.6, a)], [1, 1.35], clamp) * (1 + Math.sin(frame / 3) * 0.015 * (frame > L(22.04, a) ? 1 : 0));
  return <>
    <Title at={L(17.94, a)} y={70} size={70}>Behind the scenes</Title>
    <Logo src={LOGO("chrome.svg")} at={L(18.9, a)} x={110} y={230} size={190} scale={grow} />
    <Gauge value={RUN.peak_mem_mb / 1024} max={2.5} x={560} y={190} at={L(19.2, a)} label="Chromium memory, peak" unit="GB" />
    <Emo n="brick" at={L(22.04, a)} x={290} y={205} size={110} float={false} spin />
    <Stat at={L(20.68, a)} x={60} y={520} w={420} label="50 pages took" value={`${mins}m ${secs}s`} color={BAD} />
    <Emo n="hourglass_not_done" at={L(20.9, a)} x={380} y={520} size={90} />
    <In at={L(19.4, a)} x={520} y={545} w={500}><MemChart at={L(19.6, a)} w={500} /></In>
    <Source at={L(19.5, a)} y={760}>Our test: headless Chromium via Playwright, 50 public sites, 10 Dec 2026</Source>
  </>;
};
const Problem: React.FC = () => {
  const frame = useCurrentFrame(); const a = 22.85;
  const slow = [...LOG].sort((x, y) => y.ms - x.ms).slice(0, 5);
  const shake = frame >= L(24.1, a) && frame < L(24.1, a) + 8 ? Math.sin(frame * 3) * 6 : 0;
  return <>
    <Title at={L(23.36, a)} y={70} size={80}>That's the <A c={BAD}>problem</A>.</Title>
    <Emo n="exploding_head" at={L(24.1, a)} x={860} y={40} size={130} spin />
    <In at={L(23.6, a)} x={60} y={210} w={960}>
      <div style={{ padding: "24px 28px", borderRadius: 18, background: PANEL, border: `1px solid ${LINE}`, transform: `translateX(${shake}px)` }}>
        <Tag>Slowest pages in our run</Tag>
        {slow.map((r, i) => {
          const k = interpolate(frame, [L(23.8, a) + i * 4, L(23.8, a) + i * 4 + 16], [0, 1], { ...clamp, easing: ease });
          return <div key={r.n} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 18 }}>
            <div style={{ width: 210, fontFamily: INTER, fontWeight: 600, fontSize: 26, color: TXT }}>{r.site}</div>
            <div style={{ flex: 1, height: 26, borderRadius: 6, background: "#1E2025" }}><div style={{ width: `${(r.ms / 20002) * 100 * k}%`, height: "100%", borderRadius: 6, background: `linear-gradient(90deg, #FF8A5C, ${BAD})` }} /></div>
            <div style={{ width: 150, textAlign: "right", fontFamily: MONO, fontSize: 24, color: r.ok ? TXT : BAD }}>{r.ok ? `${(r.ms / 1000 * k).toFixed(1)} s` : "timeout"}</div>
          </div>;
        })}
      </div>
    </In>
    <Source at={L(25.0, a)} y={690}>Time to the page's load event, one visit each</Source>
  </>;
};
const Reveal: React.FC = () => {
  const frame = useCurrentFrame(); const a = 26.45;
  const stars = interpolate(frame, [L(27.1, a), L(28.2, a)], [0, 39.5], { ...clamp, easing: ease });
  return <Stage>
    <Logo src={LOGO("obscura.png")} at={L(26.9, a)} x={60} y={150} size={150} from={[-120, 0]} plate={false} />
    <div style={{ position: "absolute", left: 240, top: 150 }}><Tag color={AC}>Open-source · GitHub</Tag></div>
    <Title at={L(27.1, a)} x={236} y={185} size={130}>Obscura</Title>
    <Logo src={LOGO("rust.svg")} at={L(27.4, a)} x={880} y={160} size={120} from={[120, 0]} />
    <div style={{ position: "absolute", left: 0, top: 360, width: 1080, height: 720 }}>
      <Tilt from={[24, -8]} to={[6, 0]} push={[0.88, 1.0]} dur={45} origin="50% 0%">
        <In at={1} x={60} y={0} w={960}>
          <Win url="github.com/h4ckf0r0day/obscura" h={650}>
            <OffthreadVideo src={staticFile("b/r26/gh_top.mp4")} muted style={{ width: 960, height: 600, objectFit: "cover", objectPosition: "50% 0%" }} />
          </Win>
        </In>
      </Tilt>
    </div>
    <div style={{ position: "absolute", left: 60, top: 1090, display: "flex", gap: 16 }}>
      <Chip at={L(27.1, a)} on>★ {stars.toFixed(1)}k stars</Chip><Chip at={L(27.5, a)}>Apache-2.0</Chip><Chip at={L(27.8, a)}>3.2k forks</Chip>
    </div>
    <Emo n="sparkles" at={L(28.2, a)} x={720} y={1060} size={100} spin />
    <Emo n="star" at={L(27.2, a)} x={860} y={1060} size={110} spin />
    <Source at={L(28.0, a)} y={1180}>Read from the repository page on 10 Dec 2026</Source>
    <Sweep at={2} dur={20} />
  </Stage>;
};
const Rust: React.FC = () => {
  const a = 29.35;
  return <>
    <Title at={0} y={70} size={70}>Open source. Built in <A>Rust</A>.</Title>
    <Tilt from={[0, 12]} to={[0, 2]} push={[0.95, 1.02]} dur={60}>
      <In at={2} x={60} y={180} w={960}>
        <Win url="github.com/h4ckf0r0day/obscura#readme" h={430} light>
          <OffthreadVideo src={staticFile("b/r26/gh_native.mp4")} muted style={{ position: "absolute", left: -30, top: -60, width: 1440, height: 900 }} />
        </Win>
      </In>
    </Tilt>
    <Logo src={LOGO("rust.svg")} at={L(30.02, a)} x={860} y={560} size={130} from={[0, 80]} />
    <Emo n="crab" at={L(30.2, a)} x={740} y={600} size={100} spin />
    <Emo n="robot" at={L(31.74, a)} x={60} y={760} size={110} />
    <div style={{ position: "absolute", left: 60, right: 340, top: 640, display: "flex", flexWrap: "wrap", gap: 12 }}>
      <Chip at={L(30.02, a)} on>rust</Chip><Chip at={L(30.4, a)}>headless</Chip><Chip at={L(31.74, a)} on>AI agents</Chip><Chip at={L(32.2, a)}>playwright</Chip><Chip at={L(32.5, a)}>puppeteer</Chip>
    </div>
  </>;
};
const Attention: React.FC = () => {
  const frame = useCurrentFrame();
  return <>
    <Emo n="eyes" at={L(34.22, 33.4)} x={470} y={110} size={140} spin />
    <div style={{ position: "absolute", left: 0, right: 0, top: 270, display: "flex", justifyContent: "center", opacity: fade(frame, L(34.0, 33.4)) }}>
      <div style={{ padding: "12px 24px", borderRadius: 14, background: "rgba(10,11,13,0.7)", border: "1px solid rgba(255,255,255,0.15)", fontFamily: INTER, fontWeight: 700, fontSize: 38, color: "#fff" }}>what caught my attention</div>
    </div>
  </>;
};
const NoChrome: React.FC = () => {
  const frame = useCurrentFrame(); const a = 35.3; const hit = L(36.08, a);
  const c = interpolate(frame, [hit, hit + 6], [0, 1], { ...clamp, easing: ease }); const s = interpolate(frame, [hit + 6, hit + 13], [0, 1], { ...clamp, easing: ease });
  const shake = frame >= hit && frame < hit + 7 ? Math.sin(frame * 4) * 8 : 0;
  return <>
    <Title at={L(35.5, a)} y={70} size={76}>No Chrome <A>underneath</A>.</Title>
    <div style={{ position: "absolute", left: 400, top: 190, width: 280, height: 280, transform: `translateX(${shake}px)`, filter: `grayscale(${s * 0.85}) brightness(${1 - s * 0.3})` }}>
      <Logo src={LOGO("chrome.svg")} at={1} x={0} y={0} size={280} sweep={false} />
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={280} height={280}>
        {[["M140 20 L128 90 L150 120 L118 170 L138 260", 1], ["M150 120 L210 140 L250 200", 0.7], ["M128 90 L70 80 L30 120", 0.6]].map(([d, w], i) => <path key={i} d={d as string} fill="none" stroke="#0A0B0D" strokeWidth={8 * (w as number)} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - c} />)}
        <line x1={20} y1={260} x2={20 + 240 * s} y2={260 - 240 * s} stroke={BAD} strokeWidth={20} strokeLinecap="round" />
      </svg>
    </div>
    <Emo n="collision" at={hit} x={640} y={170} size={120} spin />
    <In at={L(36.3, a)} x={60} y={510} w={960}>
      <div style={{ padding: "22px 28px", borderRadius: 18, background: PANEL, border: `1px solid ${LINE}` }}>
        <Tag>From the Obscura README</Tag>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 38, lineHeight: 1.2, color: TXT, marginTop: 10 }}>“Native rendering without a <span style={{ color: BAD }}>Chromium browser process</span>.”</div>
        <div style={{ fontFamily: INTER, fontSize: 24, color: MUTED, marginTop: 12 }}>Runs JavaScript through V8, exposes a Chrome DevTools Protocol endpoint.</div>
      </div>
    </In>
  </>;
};
const BENCH: [string, number, number][] = [["Static HTML", 51, 500], ["JS + XHR + fetch", 84, 800], ["Dynamic scripts", 78, 700]];
const Speed: React.FC = () => {
  const frame = useCurrentFrame(); const a = 37.3; const go = L(38.02, a); const ms = Math.max(0, frame - go) * 24;
  return <Stage>
    <div style={{ position: "absolute", left: 60, top: 120 }}><Tag color={AC}>Page load · Obscura vs Chrome</Tag></div>
    <Title at={2} y={160} size={110}>~9–10× <A>faster</A></Title>
    <Emo n="high_voltage" at={go + 2} x={860} y={140} size={140} spin />
    <SpeedLines at={go + 1} y={350} h={520} />
    <div style={{ position: "absolute", left: 60, right: 60, top: 340 }}>
      {BENCH.map(([name, o, c], i) => <div key={i} style={{ marginBottom: 30, opacity: fade(frame, 4 + i * 4) }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, color: TXT, marginBottom: 10 }}>{name}</div>
        {([["obscura.png", "Obscura", o, GOOD], ["chrome.svg", "Chrome", c, BAD]] as [string, string, number, string][]).map(([lg, who, v, col]) => {
          const p = Math.min(1, ms / v);
          return <div key={who} style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
            <Img src={LOGO(lg)} style={{ width: 34, height: 34, objectFit: "contain" }} />
            <div style={{ width: 110, fontFamily: INTER, fontSize: 24, color: MUTED }}>{who}</div>
            <div style={{ flex: 1, height: 30, borderRadius: 6, background: "#1E2025", position: "relative" }}>
              <div style={{ width: `${p * (v / 800) * 100}%`, minWidth: p > 0 ? 8 : 0, height: "100%", borderRadius: 6, background: col, boxShadow: p >= 1 && who === "Obscura" ? `0 0 18px ${GOOD}` : undefined }} />
              {who === "Chrome" && p > 0 && p < 1 && <Img src={EMO("turtle")} style={{ position: "absolute", left: `calc(${p * (v / 800) * 100}% - 22px)`, top: -16, width: 52, height: 52 }} />}
            </div>
            <div style={{ width: 130, textAlign: "right", fontFamily: MONO, fontSize: 26, color: p >= 1 ? col : MUTED }}>{p >= 1 ? `${who === "Chrome" ? "~" : ""}${v} ms` : "…"}</div>
          </div>;
        })}
      </div>)}
    </div>
    <In at={L(38.6, a)} x={60} y={1010} w={960}>
      <Win url="github.com/h4ckf0r0day/obscura#benchmarks" h={330} light>
        <OffthreadVideo src={staticFile("b/r26/gh_bench.mp4")} muted style={{ width: 1200, height: 750, objectFit: "cover", objectPosition: "0% 0%", marginLeft: -20 }} />
      </Win>
    </In>
    <Source at={L(38.4, a)} y={1365}>Source: Obscura README, page-load benchmarks. Our ratio: 500/51, 800/84, 700/78.</Source>
  </Stage>;
};
const Best: React.FC = () => <>
  <Title at={L(40.92, 40.6)} y={300} size={110}>The <A>best</A> part:</Title>
  <Emo n="sparkles" at={L(41.0, 40.6)} x={780} y={160} size={150} spin />
</>;
const CODE: [string, string][] = [
  ["kw", "import puppeteer from 'puppeteer-core';"],
  ["kw", "const browser = await puppeteer.connect({"],
  ["hl", "  browserWSEndpoint: 'ws://127.0.0.1:9222/devtools/browser',"],
  ["", "});"],
  ["", "await (await browser.newPage()).goto('https://news.ycombinator.com');"],
];
const Connect: React.FC = () => { // logos plug into Obscura with a cable, then the README code
  const frame = useCurrentFrame(); const a = 41.95;
  const pIn = L(43.82, a), wIn = L(44.64, a), plug = L(47.9, a);
  const cable = (from: [number, number], at: number) => {
    const k = interpolate(frame, [at + 8, plug], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
    const to: [number, number] = [790, 200]; const d = `M ${from[0]} ${from[1]} C ${from[0] + 220} ${from[1]}, ${to[0] - 220} ${to[1]}, ${to[0]} ${to[1]}`;
    return frame >= at ? <path d={d} fill="none" stroke={frame >= plug ? GOOD : "#3A3E46"} strokeWidth={7} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} style={{ filter: frame >= plug ? `drop-shadow(0 0 8px ${GOOD})` : undefined }} /> : null;
  };
  const total = CODE.reduce((s, [, l]) => s + l.length + 1, 0);
  const typed = Math.round(interpolate(frame, [L(44.9, a), L(47.4, a)], [0, total], clamp)); let left = typed;
  return <>
    <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} width={1080} height={420}>{cable([250, 130], pIn)}{cable([250, 290], wIn)}</svg>
    <Logo src={LOGO("puppeteer.svg")} at={pIn} x={110} y={60} size={140} from={[-160, 0]} />
    <Logo src={LOGO("playwright.svg")} at={wIn} x={110} y={220} size={140} from={[-160, 0]} />
    <div style={{ position: "absolute", left: 270, top: 92, fontFamily: INTER, fontWeight: 700, fontSize: 30, color: TXT, opacity: fade(frame, pIn + 4) }}>Puppeteer</div>
    <div style={{ position: "absolute", left: 270, top: 252, fontFamily: INTER, fontWeight: 700, fontSize: 30, color: TXT, opacity: fade(frame, wIn + 4) }}>Playwright</div>
    <Logo src={LOGO("obscura.png")} at={L(46.4, a)} x={790} y={110} size={180} from={[120, 0]} plate={false} />
    {frame >= plug && <div style={{ position: "absolute", left: 760, top: 300, padding: "8px 16px", borderRadius: 999, background: "rgba(61,220,151,0.15)", border: `1px solid ${GOOD}`, fontFamily: INTER, fontWeight: 700, fontSize: 26, color: GOOD, opacity: fade(frame, plug) }}>● connected</div>}
    <Emo n="electric_plug" at={plug - 4} x={700} y={150} size={90} spin />
    <Emo n="high_voltage" at={plug} x={930} y={70} size={90} spin />
    <In at={L(44.8, a)} x={60} y={420} w={960}>
      <Win title="scrape.js · from the Obscura README" h={340}>
        <div style={{ padding: "14px 0", fontFamily: MONO, fontSize: 22, lineHeight: 1.65 }}>
          {CODE.map(([k, ln], i) => { const show = ln.slice(0, Math.max(0, left)); left -= ln.length + 1; const hl = k === "hl" && frame >= plug;
            return <div key={i} style={{ display: "flex", background: hl ? "rgba(61,220,151,0.12)" : undefined, borderLeft: `4px solid ${hl ? GOOD : "transparent"}` }}>
              <span style={{ width: 50, textAlign: "right", paddingRight: 16, color: "#4B4F58" }}>{i + 1}</span>
              <span style={{ whiteSpace: "pre", color: k === "hl" ? "#9AD9FF" : k === "kw" ? "#E8A0FF" : "#D4D6DB" }}>{show}</span>
            </div>; })}
        </div>
      </Win>
    </In>
  </>;
};
const Wall: React.FC = () => { // full screen: all real screenshots in a turning 3D wall, Claude in the middle
  const frame = useCurrentFrame(); const shots = LOG.filter((r) => r.ok);
  return <Stage>
    <div style={{ position: "absolute", inset: 0, perspective: 1300 }}>
      <div style={{ position: "absolute", left: 40, top: 330, width: 1000, display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10, transform: `rotateY(${interpolate(frame, [0, 50], [-22, 8])}deg) rotateX(10deg) scale(${interpolate(frame, [0, 50], [1.1, 0.98], clamp)})` }}>
        {shots.slice(0, 48).map((r, i) => <div key={r.n} style={{ aspectRatio: "16 / 10", borderRadius: 8, overflow: "hidden", border: `1px solid ${LINE}`, opacity: fade(frame, Math.floor(i * 0.4), 4) }}>
          <Img src={staticFile(`b/r26/shots/${String(r.n).padStart(2, "0")}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>)}
      </div>
    </div>
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 50%, rgba(10,11,13,0.0) 20%, rgba(10,11,13,0.75) 70%)" }} />
    <Logo src={LOGO("claude.svg")} at={3} x={440} y={560} size={200} from={[0, 0]} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 180, textAlign: "center" }}><Tag color={AC}>Claude researching 50 websites</Tag></div>
  </Stage>;
};
const Lighter: React.FC = () => {
  const frame = useCurrentFrame(); const a = 48.95;
  const rows = interpolate(frame, [L(50.8, a), L(53.6, a)], [0, 50], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const vis = 9; const first = Math.max(0, Math.floor(rows) - vis);
  return <>
    <Title at={L(51.76, a)} y={70} size={70}>A <A c={GOOD}>lighter</A> browser setup</Title>
    <Emo n="feather" at={L(52.0, a)} x={880} y={30} size={130} />
    <In at={L(50.7, a)} x={60} y={180} w={960}>
      <Win title={`research.csv · ${Math.floor(rows)} / 50 rows`} h={560}>
        <div style={{ display: "grid", gridTemplateColumns: "54px 250px 1fr 120px", fontFamily: INTER, fontWeight: 600, fontSize: 20, color: MUTED, padding: "12px 16px", borderBottom: `1px solid ${LINE}` }}><div>#</div><div>site</div><div>title</div><div style={{ textAlign: "right" }}>load</div></div>
        {Array.from({ length: vis }, (_, i) => { const r = LOG[first + i]; if (!r || r.n > rows + 1) return null; const op = Math.min(1, rows - (r.n - 1));
          return <div key={r.n} style={{ display: "grid", gridTemplateColumns: "54px 250px 1fr 120px", alignItems: "center", height: 50, padding: "0 16px", borderBottom: `1px solid #1E2025`, fontFamily: INTER, fontSize: 21, color: TXT, opacity: op, transform: `translateX(${(1 - op) * 30}px)` }}>
            <div style={{ color: MUTED }}>{r.n}</div><div>{r.site}</div>
            <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", paddingRight: 12, color: !r.ok ? BAD : blocked(r) ? "#FEBC2E" : "#C4C7CE" }}>{!r.ok ? shortTitle(r) : blocked(r) ? `blocked · ${r.title}` : shortTitle(r)}</div>
            <div style={{ textAlign: "right", fontFamily: MONO, color: MUTED }}>{(r.ms / 1000).toFixed(1)} s</div>
          </div>; })}
      </Win>
    </In>
    <Emo n="check_mark_button" at={L(52.94, a)} x={60} y={770} size={90} spin />
    <Source at={L(51.0, a)} y={760}><span style={{ marginLeft: 110 }}>Real data from our Chromium test run. Obscura not benchmarked here.</span></Source>
  </>;
};
const Worth: React.FC = () => <>
  <Title at={L(55.48, 54.85)} y={300} size={110}>Worth <A>testing</A>.</Title>
  <Emo n="test_tube" at={L(55.78, 54.85)} x={800} y={150} size={150} spin />
</>;
const Follow: React.FC = () => {
  const frame = useCurrentFrame(); const a = 62.75; const tap = L(63.1, a); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.94, 1], clamp);
  return <>
    <In at={1} x={140} y={220} w={800}>
      <div style={{ padding: "28px 30px", borderRadius: 22, background: PANEL, border: `1px solid ${LINE}`, display: "flex", alignItems: "center", gap: 22 }}>
        <div style={{ width: 96, height: 96, borderRadius: 99, background: `linear-gradient(135deg, ${AC}, #FFB86B)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 800, fontSize: 40, color: "#fff" }}>AK</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: TXT }}>AI with Kalyan</div>
          <div style={{ fontFamily: INTER, fontSize: 24, color: MUTED }}>@ai_with_kalyan · GitHub finds</div>
        </div>
        <div style={{ transform: `scale(${press})`, padding: "14px 28px", borderRadius: 12, background: on ? "#2A2D34" : "#0095F6", fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#fff" }}>{on ? "Following" : "Follow"}</div>
      </div>
    </In>
    <Cursor path={[[0, 1000, 520], [tap, 820, 300]]} click={tap} />
    <Emo n="red_heart" at={tap + 2} x={840} y={130} size={110} spin />
    <Title at={L(64.9, a)} y={470} size={70}>More useful <A>GitHub</A> finds.</Title>
    <Emo n="gem_stone" at={L(65.0, a)} x={880} y={570} size={100} spin />
  </>;
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return <Stage><div style={{ position: "absolute", inset: 0, opacity: out }}>
    <Logo src={LOGO("obscura.png")} at={2} x={450} y={380} size={180} from={[0, -60]} plate={false} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 610, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 150, letterSpacing: -6, color: TXT, opacity: fade(frame, 5) }}>Obscura</div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 830, display: "flex", justifyContent: "center", gap: 14 }}><Chip at={10} on>Comment CLAUDE</Chip></div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 920, display: "flex", justifyContent: "center" }}><Chip at={16}>Full setup guide · aiwithkalyan.com</Chip></div>
    <Emo n="speech_balloon" at={12} x={720} y={790} size={100} spin />
    <Sweep at={4} dur={22} />
  </div></Stage>;
};

/* ---------- photoreal AI shot ---------- */
const AiShot: React.FC = () => {
  const frame = useCurrentFrame(); const dur = f(4.85 - 2.95);
  const k = Math.min(interpolate(frame, [0, 4], [0, 1], clamp), interpolate(frame, [dur - 3, dur], [1, 0], clamp));
  return <AbsoluteFill style={{ opacity: k, background: "#000" }}>
    <AbsoluteFill style={{ transform: `scale(${interpolate(frame, [0, dur], [1.0, 1.06], clamp)})` }}><OffthreadVideo src={staticFile("b/r26/ai_real.mp4")} muted startFrom={Math.round(1.9 * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
    <div style={{ position: "absolute", left: 40, top: 120, padding: "6px 12px", borderRadius: 8, background: "rgba(0,0,0,0.55)", fontFamily: INTER, fontSize: 20, color: "rgba(255,255,255,0.8)" }}>AI footage</div>
  </AbsoluteFill>;
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 1.94, kind: "face", C: Start },
  { a: 1.94, b: 4.85, kind: "split", C: Slow },
  { a: 4.85, b: 6.9, kind: "split", C: Tabs },
  { a: 6.9, b: 8.45, kind: "face", C: Someone },
  { a: 8.45, b: 10.3, kind: "split", C: Clever },
  { a: 10.3, b: 16.55, kind: "split", C: Fifty },
  { a: 16.55, b: 17.7, kind: "split", C: Simple },
  { a: 17.7, b: 22.85, kind: "split", C: Heavy },
  { a: 22.85, b: 26.45, kind: "split", C: Problem },
  { a: 26.45, b: 29.35, kind: "full", C: Reveal },
  { a: 29.35, b: 33.4, kind: "split", C: Rust },
  { a: 33.4, b: 35.3, kind: "face", C: Attention },
  { a: 35.3, b: 37.3, kind: "split", C: NoChrome },
  { a: 37.3, b: 40.6, kind: "full", C: Speed },
  { a: 40.6, b: 41.95, kind: "split", C: Best },
  { a: 41.95, b: 48.95, kind: "split", C: Connect },
  { a: 48.95, b: 50.6, kind: "full", C: Wall },
  { a: 50.6, b: 54.85, kind: "split", C: Lighter },
  { a: 54.85, b: 56.5, kind: "split", C: Worth },
  { a: 56.5, b: 62.75, kind: "face" },
  { a: 62.75, b: D.duration, kind: "split", C: Follow },
  { a: D.duration, b: END, kind: "full", C: Outro },
];
const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b) ?? SEGS[SEGS.length - 1];

/* whip-in for each new top graphic: slide + motion blur, then settle */
const Whip: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame(); const k = interpolate(frame, [0, 7], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 40, transform: `translateX(${(1 - k) * 140}px)`, filter: k < 1 ? `blur(${(1 - k) * 14}px)` : undefined, opacity: Math.min(1, k * 2) }}>{children}</div>;
};
const SplitShot: React.FC<{ offset: number; children: React.ReactNode }> = ({ offset, children }) => {
  const frame = useCurrentFrame(); const t = (frame + offset) / FPS; const p = placement(t);
  const vw = 1080 * SC, vh = 1920 * SC;
  return <Stage>
    <Whip>{children}</Whip>
    <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", border: `1px solid ${LINE}`, boxShadow: "0 30px 70px rgba(0,0,0,0.6)", background: "#000" }}>
      <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
    </div>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 2, overflow: "hidden", filter: "drop-shadow(0 10px 18px rgba(0,0,0,0.5))" }}>
      <OffthreadVideo src={staticFile(MATTE)} transparent muted startFrom={offset} style={{ position: "absolute", left: p.left, top: p.top, width: vw, height: vh }} />
    </div>
  </Stage>;
};
const Shot: React.FC<{ s: Seg; prev?: Seg }> = ({ s, prev }) => {
  const frame = useCurrentFrame(); const same = prev && prev.kind === s.kind;
  const k = same ? 1 : interpolate(frame, [0, 5], [0, 1], clamp);
  const z = same ? 1 : interpolate(frame, [0, 8], [1.03, 1], { ...clamp, easing: ease });
  return <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
    {s.kind === "split" ? <SplitShot offset={f(s.a)}>{s.C && <s.C />}</SplitShot> : s.C ? <s.C /> : null}
  </AbsoluteFill>;
};

/* captions, OpusClip-style: each word pops in, the spoken word sits on an orange box, a 3D emoji pops beside key words */
const chunks = chunkWords(D.words, 3, 16);
const CTA = [56.55, 62.7];
const KEYMOJI: [RegExp, string][] = [
  [/^amazing/i, "fire"], [/^slow/i, "turtle"], [/^websites/i, "globe_with_meridians"], [/^clever/i, "light_bulb"], [/^spreadsheet/i, "bar_chart"],
  [/^simple/i, "thinking_face"], [/^time/i, "hourglass_not_done"], [/^problem/i, "exploding_head"], [/^Obscura/i, "gem_stone"], [/^Rust/i, "crab"],
  [/^agents/i, "robot"], [/^attention/i, "eyes"], [/^impressive/i, "rocket"], [/^speed/i, "high_voltage"], [/^lighter/i, "feather"],
  [/^testing/i, "test_tube"], [/^follow/i, "red_heart"], [/^discoveries/i, "gem_stone"], [/^connect/i, "electric_plug"],
];
const Captions: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  if ((t >= CTA[0] && t < CTA[1]) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t); const inAi = t >= 2.95 && t < 4.85;
  const top = inAi ? 1540 : s.kind === "split" ? 1660 : s.kind === "face" ? 1480 : 1700;
  const emo = c.words.map((w) => KEYMOJI.find(([re]) => re.test(w.w))?.[1]).find(Boolean);
  const emoAt = c.words.find((w) => KEYMOJI.some(([re]) => re.test(w.w)))?.s ?? 0;
  return <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center", alignItems: "center" }}>
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: "4px 10px" }}>
      {c.words.map((w, i) => {
        const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
        const k = interpolate(frame, [f(w.s) - 1, f(w.s) + 4], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2.4)) });
        return <span key={i} style={{ position: "relative", display: "inline-block", padding: "2px 12px", borderRadius: 12, background: now ? AC : "transparent", fontFamily: INTER, fontWeight: 900, fontSize: 60, letterSpacing: -1.5, textTransform: "uppercase", color: "#fff", opacity: on ? 1 : 0, transform: `scale(${on ? 0.7 + 0.3 * k : 0.7}) rotate(${now ? -2 : 0}deg)`, textShadow: now ? "none" : "0 3px 0 rgba(0,0,0,0.6), 0 6px 16px rgba(0,0,0,0.5)", boxShadow: now ? "0 8px 20px rgba(255,106,61,0.35)" : undefined }}>{w.w.replace(/[,.?]$/, "")}</span>;
      })}
      {emo && t >= emoAt - 0.03 && <Img src={EMO(emo)} style={{ width: 78, height: 78, marginLeft: 4, transform: `scale(${interpolate(frame, [f(emoAt) - 1, f(emoAt) + 6], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2.6)) })}) rotate(${Math.sin(frame / 6) * 8}deg)`, filter: "drop-shadow(0 8px 10px rgba(0,0,0,0.5))" }} />}
    </div>
  </div>;
};

export const Reel26: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.04, 1.0], { ...clamp, easing: ease }) : 1;
  /* one small sound family: soft click on layout changes, typing on code/terminal, a low hit on the problem beats */
  const sfx: [number, string, number][] = [
    [1.94, "click", 0.08], [2.95, "impact", 0.05], [4.85, "click", 0.08], [8.45, "click", 0.08], [10.3, "click", 0.08], [11.6, "typing", 0.08],
    [13.9, "swish", 0.05], [16.55, "click", 0.08], [17.7, "click", 0.08], [20.68, "blip", 0.06], [22.04, "blip", 0.06], [22.85, "click", 0.08],
    [26.45, "swish", 0.06], [27.1, "ding", 0.06], [29.35, "click", 0.08], [35.3, "click", 0.08], [36.08, "swish", 0.05], [37.3, "swish", 0.06],
    [40.6, "click", 0.08], [41.95, "click", 0.08], [42.3, "typing", 0.08], [46.4, "typing", 0.06], [48.0, "ding", 0.06], [48.95, "swish", 0.06],
    [50.6, "click", 0.08], [54.85, "click", 0.08], [62.75, "click", 0.08], [63.1, "pop", 0.07], [D.duration + 0.05, "swish", 0.06],
  ];
  return <AbsoluteFill style={{ background: "#000" }}>
    <AbsoluteFill style={{ transform: `scale(${zf})`, transformOrigin: "50% 38%" }}><OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} /></AbsoluteFill>
    {SEGS.map((s, i) => (s.kind === "face" && !s.C ? null : (
      <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
        {s.kind === "face" ? s.C && <s.C /> : <Shot s={s} prev={SEGS[i - 1]} />}
      </Sequence>
    )))}
    <Sequence from={f(2.95)} durationInFrames={f(4.85) - f(2.95)}><AiShot /></Sequence>
    <Captions />
    <Audio src={staticFile(BASE)} />
    <Music src="r/r26_music.wav" total={END} base={0.06} boosts={[[D.duration, END, 0.11]]} />
    {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
  </AbsoluteFill>;
};

/* ---------- cover (feed + profile grid safe: key content inside y 300–1620) ---------- */
export const Cover26: React.FC = () => {
  const shots = LOG.filter((r) => r.ok).slice(0, 36);
  return <AbsoluteFill style={{ background: BG }}>
    <div style={{ position: "absolute", inset: 0, perspective: 1300, opacity: 0.45 }}>
      <div style={{ position: "absolute", left: -80, top: 120, width: 1240, display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 12, transform: "rotateX(28deg) rotateZ(-6deg)" }}>
        {shots.map((r) => <div key={r.n} style={{ aspectRatio: "16 / 10", borderRadius: 8, overflow: "hidden" }}><Img src={staticFile(`b/r26/shots/${String(r.n).padStart(2, "0")}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>)}
      </div>
    </div>
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,11,13,0.92) 0%, rgba(10,11,13,0.55) 35%, rgba(10,11,13,0.2) 60%, rgba(10,11,13,0.9) 100%)" }} />
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 70%, rgba(255,106,61,0.35), transparent 45%)" }} />
    <Img src={staticFile("img/portrait26.png")} style={{ position: "absolute", left: -40, top: 500, width: 1160, height: 2062, objectFit: "cover", filter: "drop-shadow(0 0 3px #fff) drop-shadow(0 0 40px rgba(255,106,61,0.65))" }} />
    <div style={{ position: "absolute", left: 60, right: 60, top: 300, textAlign: "center" }}>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 14, padding: "10px 22px", borderRadius: 999, background: "rgba(21,23,27,0.9)", border: `1px solid ${LINE}` }}>
        <Img src={LOGO("obscura.png")} style={{ width: 44, height: 44, borderRadius: 10 }} /><span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 34, color: TXT }}>Obscura · open source</span>
      </div>
      <div style={{ marginTop: 30, fontFamily: INTER, fontWeight: 900, fontSize: 132, lineHeight: 0.95, letterSpacing: -5, color: TXT, textTransform: "uppercase", textShadow: "0 8px 30px rgba(0,0,0,0.7)" }}>No Chrome</div>
      <div style={{ marginTop: 8, display: "inline-block", padding: "4px 26px", borderRadius: 18, background: AC, transform: "rotate(-2deg)", fontFamily: INTER, fontWeight: 900, fontSize: 104, letterSpacing: -4, color: "#fff", textTransform: "uppercase", boxShadow: "0 14px 34px rgba(255,106,61,0.45)" }}>needed</div>
      <div style={{ marginTop: 26, fontFamily: INTER, fontWeight: 700, fontSize: 46, color: "#E4E5E8", textShadow: "0 4px 18px rgba(0,0,0,0.8)" }}>A lighter browser for Claude</div>
    </div>
    <div style={{ position: "absolute", left: 50, top: 800, width: 170, height: 170 }}>
      <Img src={LOGO("chrome.svg")} style={{ width: 170, height: 170, filter: "grayscale(0.6) brightness(0.8)" }} />
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={170} height={170}><line x1={14} y1={156} x2={156} y2={14} stroke={BAD} strokeWidth={18} strokeLinecap="round" /></svg>
    </div>
    <Img src={EMO("high_voltage")} style={{ position: "absolute", left: 870, top: 790, width: 170, height: 170, transform: "rotate(12deg)", filter: "drop-shadow(0 14px 18px rgba(0,0,0,0.5))" }} />
  </AbsoluteFill>;
};
