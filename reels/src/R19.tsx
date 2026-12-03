import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r19_words.json";
import face from "../public/r/r19_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 19: Cloudflare security-audit skill (AI with Kalyan, GitHub Goldmine). Style: dark security HUD -- near-black stage with a green
   grid and scanlines, neon-green terminal text, red only for danger, HUD corner brackets, glitch titles; v2: every screen is a real-looking app (Chrome, VS Code, Windows Terminal + Claude Code, a 3D Android phone), photoreal AI clips; speaker in a "camera feed" card
   with a REC dot and the head popping out. Facts checked 2 Dec 2026 on github.com/cloudflare/security-audit-skill: 81.7k stars (re-checked 3 Dec 2026), MIT,
   six-phase audit (recon, hunting, validation, structured output, independent verification, reporting -> REPORT.md).
   Install: npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit. Times = seconds on the 47.56 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
const BASE = "r/r19fx_aroll.mp4";
const MATTE = "r/r19_matte.webm";
const OUTRO = 3.0;
const END = D.duration + OUTRO;
export const R19_FRAMES = Math.ceil(END * FPS);
const GREEN = "#2BFF88"; const CREAM = "#060A08", INK = "#04120B", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
const SERIF = "'Playfair Display', serif";
const L = (abs: number, a: number) => f(abs) - f(a);
const backE = Easing.out(Easing.back(1.5));
const pop = (frame: number, at: number, d = 8) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const fadeIn = (frame: number, at: number, d = 6) => interpolate(frame - at, [0, d], [0, 1], clamp);

/* ---------- speaker placement ---------- */
const smooth = (arr: number[], t: number) => { // face track sampled every 0.2 s, averaged over ±0.6 s so the card stays steady
  const i = Math.max(0, FT.t.findIndex((x) => x > t) - 1); let s = 0, n = 0;
  for (let k = Math.max(0, i - 3); k <= Math.min(arr.length - 1, i + 3); k++) { s += arr[k]; n++; }
  return s / n;
};
const CARD = { x: 40, y: 1010, w: 1000, h: 870, r: 48 };
const SC = 1.1;
const placement = (t: number) => {
  const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  const vw = 1080 * SC, vh = 1920 * SC;
  const top = Math.max(CARD.y + CARD.h - vh + 2, CARD.y - 200 - hairTop * SC); // head rises above the card edge; video always fills the card
  const left = Math.min(CARD.x, Math.max(CARD.x + CARD.w - vw, 540 - smooth(FT.cx, t) * SC)); // keep the face centred
  return { left, top };
};

/* ---------- shared look ---------- */
const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 35%, #0D1A13 0%, #060A08 70%)" }}>
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(43,255,136,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(43,255,136,0.06) 1px, transparent 1px)", backgroundSize: "60px 60px", backgroundPosition: `0 ${frame * 0.5}px` }} />
      <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 2px, transparent 2px 4px)" }} />
      {children}
    </AbsoluteFill>
  );
};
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
const Serif: React.FC<{ at: number; x?: number; y: number; size?: number; color?: string; children: React.ReactNode; center?: boolean; rot?: number }> = ({ at, x = 0, y, size = 120, color = INK, children, center = true, rot = 0 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 9);
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: center ? 0 : x, right: center ? 0 : undefined, top: y, textAlign: center ? "center" : "left", fontFamily: MONO, fontWeight: 800, fontSize: size, lineHeight: 1.05, letterSpacing: -2, textShadow: "0 0 24px rgba(43,255,136,0.25)", color, opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 30}px) scale(${0.9 + 0.1 * k}) rotate(${rot}deg)` }}>{children}</div>;
};
const Pill: React.FC<{ at: number; bg?: string; color?: string; children: React.ReactNode; size?: number }> = ({ at, bg = INK, color = "#fff", children, size = 34 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at);
  if (frame < at) return null;
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 24px", borderRadius: 999, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: "0 0 24px rgba(43,255,136,0.18)", border: "1px solid rgba(43,255,136,0.35)", transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5) }}>{children}</div>;
};
const Row: React.FC<{ y: number; children: React.ReactNode; gap?: number }> = ({ y, children, gap = 16 }) => <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", gap }}>{children}</div>;

/* ---------- our pixel mascot: a little miner robot (original design) ---------- */
const PAL: Record<string, string> = { k: "#1B1D22", y: GOLD, Y: "#B98A22", s: "#8FA3B8", S: "#62758A", m: "#5CF2C8", w: "#FFFFFF", o: OR, b: "#9C6B3C", g: "#C9CED6" };
const BOT = [
  "...kkkkkk...", "..kyyyyyyk..", ".kyyyYYyyyk.", "kkkkkkkkkkkk", ".kssssssssk.", ".ksmmssmmsk.", ".ksmmssmmsk.", ".kssssssssk.",
  "..kkkkkkkk..", ".kSssssssSk.", "kSsskyykssSk", ".kSssssssSk.", "..kk....kk..",
];
const PROPS: Record<string, string[]> = {
  pick: ["..kkkkk", ".kgggggk", "kgk.b.kgk", "k...b...k", "....b....", "....b....", "....b...."],
  glass: [".kkkk..", "kwwwwk.", "kwwwwk.", "kwwwwk.", ".kkkkb.", ".....bb", "......b"],
  broom: ["...b...", "...b...", "...b...", "...b...", "..yyy..", ".yYyYy.", "yYyYyYy"],
  key: ["..kkk....", ".kyyyk...", ".ky.yk...", ".kyyykkkkk", "..kkk.yky", "......yky"],
  star: ["....y....", "...yyy...", "yyyyyyyyy", ".yyyyyyy.", "..yyyyy..", ".yy...yy.", "yy.....yy"],
};
const Grid: React.FC<{ rows: string[]; px: number }> = ({ rows, px }) => (
  <svg width={Math.max(...rows.map((r) => r.length)) * px} height={rows.length * px} style={{ display: "block", imageRendering: "pixelated" as const }}>
    {rows.flatMap((r, y) => [...r].map((c, x) => (PAL[c] ? <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px} height={px} fill={PAL[c]} /> : null)))}
  </svg>
);
const Mascot: React.FC<{ x: number; y: number; prop?: keyof typeof PROPS; at?: number; px?: number; flip?: boolean }> = ({ x, y, prop, at = 0, px = 11, flip }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const hop = Math.floor((frame - at) / 8) % 2 ? -px : 0; const k = pop(frame, at, 8);
  return (
    <div style={{ position: "absolute", left: x, top: y + hop + (1 - k) * 40, display: "flex", alignItems: "flex-end", gap: px, transform: `scaleX(${flip ? -1 : 1})`, opacity: k, filter: "drop-shadow(0 8px 0 rgba(40,30,20,0.12))" }}>
      <Grid rows={BOT} px={px} />
      {prop && <div style={{ marginBottom: px * 4, transform: `rotate(${Math.sin(frame / 5) * 8}deg)` }}><Grid rows={PROPS[prop]} px={px} /></div>}
    </div>
  );
};

/* particle burst (sparkles / coins flying out from a point) */
const Burst: React.FC<{ x: number; y: number; at: number; items?: string[]; n?: number; dist?: number }> = ({ x, y, at, items = ["✨", "🪙", "⭐"], n = 10, dist = 190 }) => {
  const frame = useCurrentFrame(); const u = (frame - at) / 22; if (u < 0 || u > 1) return null;
  const e = 1 - Math.pow(1 - u, 3);
  return <>{Array.from({ length: n }, (_, i) => { const ang = (i / n) * Math.PI * 2 + 0.3; return <div key={i} style={{ position: "absolute", left: x + Math.cos(ang) * dist * e - 20, top: y + Math.sin(ang) * dist * e - 20, fontSize: 40, opacity: 1 - u * u, transform: `scale(${1.2 - 0.6 * u}) rotate(${i * 30 + u * 120}deg)` }}>{items[i % items.length]}</div>; })}</>;
};

/* ---------- beats: dark security HUD, but every screen is a real-looking app (top area is 0..~780 in split shots) ---------- */
const useAbs = (a: number) => useCurrentFrame() / FPS + a;
const HudBox: React.FC<{ x: number; y: number; w: number; h: number; color?: string; at?: number; children?: React.ReactNode }> = ({ x, y, w, h, color = GREEN, at = 0, children }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 8); if (frame < at) return null;
  const c = (s: React.CSSProperties) => <div style={{ position: "absolute", width: 26, height: 26, borderColor: color, borderStyle: "solid", borderWidth: 0, ...s }} />;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: Math.min(1, k * 1.5), transform: `scale(${0.94 + 0.06 * k})`, background: "rgba(8,18,13,0.88)", border: `1px solid ${color}44`, borderRadius: 14, boxShadow: `0 0 40px ${color}22` }}>
      {c({ left: -2, top: -2, borderLeftWidth: 4, borderTopWidth: 4 })}{c({ right: -2, top: -2, borderRightWidth: 4, borderTopWidth: 4 })}
      {c({ left: -2, bottom: -2, borderLeftWidth: 4, borderBottomWidth: 4 })}{c({ right: -2, bottom: -2, borderRightWidth: 4, borderBottomWidth: 4 })}
      {children}
    </div>
  );
};
const Glitch: React.FC<{ at: number; children: React.ReactNode; y: number; size?: number; color?: string }> = ({ at, children, y, size = 96, color = RED }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const j = frame - at < 10 ? (frame % 3) * 6 - 6 : 0;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: MONO, fontWeight: 800, fontSize: size, color, letterSpacing: -1, textShadow: `${j}px 0 0 #00E5FF, ${-j}px 0 0 #FF2D55, 0 0 30px ${color}88`, opacity: pop(frame, at, 4) }}>{children}</div>
  );
};
const SEGOE = "'Segoe UI', Inter, sans-serif";
const enter = (frame: number, at: number) => { const k = pop(frame, at, 9); return { opacity: Math.min(1, k * 1.5), transform: `translateY(${(1 - Math.min(1, k)) * 30}px) scale(${0.96 + 0.04 * k})` }; };
/* VS Code (Dark Modern) */
const SX = { kw: "#569CD6", ctl: "#C586C0", fn: "#DCDCAA", str: "#CE9178", v: "#9CDCFE", cm: "#6A9955", ty: "#4EC9B0", p: "#D4D4D4" };
const k_ = (c: keyof typeof SX, s: string) => <span style={{ color: SX[c] }}>{s}</span>;
const Ln: React.FC<{ n: number; bar?: string; bg?: string; children?: React.ReactNode; op?: number }> = ({ n, bar, bg, children, op = 1 }) => (
  <div style={{ display: "flex", height: 38, alignItems: "center", background: bg, opacity: op }}>
    <div style={{ width: 6, alignSelf: "stretch", background: bar ?? "transparent" }} />
    <div style={{ width: 52, textAlign: "right", paddingRight: 18, color: "#6E7681" }}>{n}</div>
    <div style={{ whiteSpace: "pre", color: SX.p }}>{children}</div>
  </div>
);
const VSCode: React.FC<{ x: number; y: number; w: number; h: number; file: string; at?: number; children?: React.ReactNode; panel?: React.ReactNode; panelH?: number; tabs?: string[] }> = ({ x, y, w, h, file, at = 0, children, panel, panelH = 0, tabs }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const icon = (d: React.ReactNode, on = false) => <svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke={on ? "#E6E6E6" : "#7D7D7D"} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 12, overflow: "hidden", background: "#1F1F1F", border: "1px solid #3C3C3C", boxShadow: "0 30px 70px rgba(0,0,0,0.6)", fontFamily: MONO, fontSize: 19, fontVariantLigatures: "none", ...enter(frame, at) }}>
      <div style={{ height: 40, background: "#181818", borderBottom: "1px solid #2B2B2B", display: "flex", alignItems: "center", padding: "0 14px", fontFamily: SEGOE, fontSize: 17, color: "#CCCCCC" }}>
        <span style={{ color: "#3794FF", fontWeight: 900, marginRight: 16 }}>⟨⟩</span><span style={{ color: "#9D9D9D" }}>File&nbsp;&nbsp;Edit&nbsp;&nbsp;Selection&nbsp;&nbsp;View</span>
        <div style={{ margin: "0 auto", padding: "4px 60px", background: "#2A2A2A", border: "1px solid #3C3C3C", borderRadius: 6, color: "#A0A0A0" }}>🔍 myshop</div>
        <span style={{ color: "#9D9D9D", letterSpacing: 18 }}>—☐✕</span>
      </div>
      <div style={{ display: "flex", height: h - 40 - 30 }}>
        <div style={{ width: 58, background: "#181818", borderRight: "1px solid #2B2B2B", display: "flex", flexDirection: "column", alignItems: "center", gap: 22, paddingTop: 14 }}>
          <div style={{ borderLeft: "3px solid #0078D4", paddingLeft: 9, marginLeft: -12 }}>{icon(<><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /></>, true)}</div>
          {icon(<><circle cx={11} cy={11} r={7} /><path d="m21 21-4.3-4.3" /></>)}
          {icon(<><circle cx={6} cy={6} r={2.5} /><circle cx={6} cy={18} r={2.5} /><circle cx={18} cy={8} r={2.5} /><path d="M6 8.5v7M18 10.5c0 4-6 3-10 6" /></>)}
          {icon(<><rect x={3} y={3} width={7} height={7} /><rect x={14} y={3} width={7} height={7} /><rect x={3} y={14} width={7} height={7} /><rect x={14} y={14} width={7} height={7} /></>)}
        </div>
        <div style={{ width: 160, background: "#181818", borderRight: "1px solid #2B2B2B", fontFamily: SEGOE, fontSize: 17, color: "#CCCCCC", padding: "10px 0" }}>
          <div style={{ padding: "0 14px 8px", fontSize: 14, color: "#9D9D9D", letterSpacing: 1 }}>EXPLORER</div>
          {["⌄ myshop", "  ⌄ api", "     orders.ts", "     auth.ts", "  › lib", "  › pages", "   REPORT.md", "   package.json"].map((r, i) => (
            <div key={i} style={{ whiteSpace: "pre", padding: "3px 14px", background: r.trim() === file ? "#37373D" : undefined, color: r.trim() === file ? "#fff" : undefined }}>{r}</div>
          ))}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <div style={{ height: 40, display: "flex", background: "#181818", fontFamily: SEGOE, fontSize: 17 }}>
            {(tabs ?? [file]).map((t, i) => <div key={t} style={{ padding: "0 18px", display: "flex", alignItems: "center", gap: 8, color: i === 0 ? "#fff" : "#9D9D9D", background: i === 0 ? "#1F1F1F" : "#181818", borderTop: i === 0 ? "2px solid #0078D4" : "2px solid transparent", borderRight: "1px solid #2B2B2B" }}><span style={{ color: t.endsWith(".md") ? "#519ABA" : "#3178C6", fontWeight: 900, fontSize: 13 }}>{t.endsWith(".md") ? "M↓" : "TS"}</span>{t}<span style={{ color: "#9D9D9D", marginLeft: 6 }}>✕</span></div>)}
          </div>
          <div style={{ position: "relative", flex: 1, paddingTop: 8, overflow: "hidden" }}>{children}</div>
          {panel && <div style={{ height: panelH, borderTop: "1px solid #2B2B2B", background: "#181818", fontFamily: SEGOE, fontSize: 18, color: "#CCCCCC" }}>{panel}</div>}
        </div>
      </div>
      <div style={{ height: 30, background: "#181818", borderTop: "1px solid #2B2B2B", display: "flex", alignItems: "center", fontFamily: SEGOE, fontSize: 16, color: "#9D9D9D" }}>
        <div style={{ background: "#0078D4", color: "#fff", height: "100%", display: "flex", alignItems: "center", padding: "0 12px" }}>⟩⟨</div>
        <span style={{ marginLeft: 12 }}>⑂ main</span><span style={{ marginLeft: 16 }}>⊗ 0 ⚠ 1</span><span style={{ marginLeft: "auto", marginRight: 14 }}>TypeScript&nbsp;&nbsp;UTF-8</span>
      </div>
    </div>
  );
};
/* the route as written by the AI (no ownership check) */
const routeHead = [
  <>{k_("ctl", "import")} {"{ "}{k_("v", "Router")}{" }"} {k_("ctl", "from")} {k_("str", '"express"')};</>,
  <>{k_("ctl", "import")} {"{ "}{k_("v", "db")}{" }"} {k_("ctl", "from")} {k_("str", '"../lib/db"')};</>,
  <> </>,
  <>{k_("v", "router")}.{k_("fn", "get")}({k_("str", '"/orders/:id"')}, {k_("v", "requireLogin")}, {k_("kw", "async")} ({k_("v", "req")}, {k_("v", "res")}) {k_("kw", "=>")} {"{"}</>,
  <>{"  "}{k_("kw", "const")} {k_("v", "order")} = {k_("ctl", "await")} {k_("v", "db")}.{k_("v", "orders")}.{k_("fn", "find")}({k_("v", "req")}.{k_("v", "params")}.{k_("v", "id")});</>,
];
const routeTail = [<>{"  "}{k_("v", "res")}.{k_("fn", "json")}({k_("v", "order")});</>, <>{"});"}</>];
/* Chrome (light) */
const Chrome: React.FC<{ x: number; y: number; w: number; url: React.ReactNode; at?: number; children?: React.ReactNode; h: number; glow?: string }> = ({ x, y, w, url, at = 0, children, h, glow }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 12, overflow: "hidden", background: "#fff", boxShadow: glow ? `0 0 0 4px ${glow}, 0 0 70px ${glow}88` : "0 30px 70px rgba(0,0,0,0.6)", ...enter(frame, at) }}>
      <div style={{ height: 44, background: "#DEE1E6", display: "flex", alignItems: "flex-end", padding: "0 10px", fontFamily: SEGOE, fontSize: 17 }}>
        <div style={{ width: 250, height: 36, background: "#fff", borderRadius: "10px 10px 0 0", display: "flex", alignItems: "center", padding: "0 14px", gap: 8, color: "#202124" }}><span style={{ width: 16, height: 16, borderRadius: 4, background: "#111" }} />myshop · Order<span style={{ marginLeft: "auto", color: "#5F6368" }}>✕</span></div>
        <div style={{ padding: "0 14px 8px", color: "#5F6368", fontSize: 22 }}>+</div>
        <div style={{ marginLeft: "auto", paddingBottom: 8, color: "#5F6368", letterSpacing: 18 }}>—☐✕</div>
      </div>
      <div style={{ height: 52, display: "flex", alignItems: "center", gap: 16, padding: "0 16px", borderBottom: "1px solid #E0E0E0", fontFamily: SEGOE, color: "#5F6368", fontSize: 22 }}>
        <span>←</span><span>→</span><span>↻</span>
        <div style={{ flex: 1, height: 36, borderRadius: 18, background: "#F1F3F4", display: "flex", alignItems: "center", padding: "0 16px", gap: 10, fontSize: 20, color: "#202124" }}><span style={{ fontSize: 16 }}>🔒</span>{url}</div>
        <span>⋮</span>
      </div>
      <div style={{ position: "relative", height: h - 96, overflow: "hidden" }}>{children}</div>
    </div>
  );
};
/* Windows Terminal running Claude Code */
const Term: React.FC<{ x: number; y: number; w: number; h: number; at?: number; title?: string; children?: React.ReactNode }> = ({ x, y, w, h, at = 0, title = "Windows PowerShell", children }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 12, overflow: "hidden", background: "#0C0C0C", border: "1px solid #3A3A3A", boxShadow: "0 30px 70px rgba(0,0,0,0.6)", ...enter(frame, at) }}>
      <div style={{ height: 44, background: "#1F1F1F", display: "flex", alignItems: "flex-end", padding: "0 8px", fontFamily: SEGOE, fontSize: 17, color: "#E6E6E6" }}>
        <div style={{ height: 36, padding: "0 14px", background: "#0C0C0C", borderRadius: "8px 8px 0 0", display: "flex", alignItems: "center", gap: 10 }}><span style={{ color: "#3A96DD", fontWeight: 900 }}>❯_</span>{title}<span style={{ color: "#8A8A8A", marginLeft: 10 }}>✕</span></div>
        <div style={{ padding: "0 14px 8px", color: "#8A8A8A" }}>+ ⌄</div>
        <div style={{ marginLeft: "auto", paddingBottom: 8, color: "#BDBDBD", letterSpacing: 18 }}>—☐✕</div>
      </div>
      <div style={{ padding: "16px 22px", fontFamily: MONO, fontSize: 22, lineHeight: 1.55, color: "#CCCCCC" }}>{children}</div>
    </div>
  );
};
const ORANGE = "#D97757";
const PS = () => <span style={{ color: "#CCCCCC" }}>PS C:\dev\myshop&gt; </span>;
const Show: React.FC<{ at: number; children: React.ReactNode }> = ({ at, children }) => { const frame = useCurrentFrame(); return frame >= at ? <div style={{ opacity: fadeIn(frame, at, 4) }}>{children}</div> : null; };
const CCWelcome: React.FC<{ at: number }> = ({ at }) => (
  <Show at={at}>
    <div style={{ margin: "8px 0", border: `2px solid ${ORANGE}`, borderRadius: 10, padding: "8px 16px", width: 640 }}>
      <div><span style={{ color: ORANGE }}>✻</span> Welcome to <b style={{ color: "#fff" }}>Claude Code</b>!</div>
      <div style={{ color: "#8A8A8A", marginTop: 4 }}>  /help for help, /status for your current setup</div>
      <div style={{ color: "#8A8A8A" }}>  cwd: C:\dev\myshop</div>
    </div>
  </Show>
);
const CCInput: React.FC<{ text: string; at: number; cps?: number; sent?: number }> = ({ text, at, cps = 26, sent }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ margin: "8px 0", border: "2px solid #5A5A5A", borderRadius: 10, padding: "6px 16px", color: "#fff" }}>
      &gt; {frame >= at && (sent && frame >= sent ? "" : <Typewriter text={text} delay={at} cps={cps} caret caretColor="#fff" />)}
    </div>
  );
};

const Open: React.FC = () => ( // full face opening
  <>
    <Row y={150}><Pill at={2} bg="rgba(8,18,13,0.85)" color={GREEN}>▶ app_status: LIVE</Pill></Row>
    <Serif at={L(0.3, 0)} y={250} size={92} color="#fff">your AI-built app</Serif>
    <Serif at={L(1.5, 0)} y={360} size={84} color={GREEN}>looks perfect ✓</Serif>
  </>
);
const Side: React.FC<{ at: number; x: number; y: number; children: React.ReactNode; color?: string }> = ({ at, x, y, children, color = GREEN }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 8);
  return <div style={{ position: "absolute", left: x, top: y, padding: "14px 24px", borderRadius: 999, background: "rgba(8,18,13,0.9)", border: `2px solid ${color}`, color, fontFamily: INTER, fontWeight: 900, fontSize: 34, transform: `scale(${0.8 + 0.2 * k})`, opacity: Math.min(1, k * 1.5), boxShadow: `0 0 30px ${color}44` }}>{children}</div>;
};
const ShopApp: React.FC = () => { // "the buttons work, the checkout works, brilliant": real Android phone with the shop app
  const a = 2.2;
  return (
    <>
      <Sequence from={0} layout="none"><OffthreadVideo src={staticFile("b/r19/p_shop.webm")} transparent muted style={{ position: "absolute", left: 140, top: -70, width: 1000, height: 907 }} /></Sequence>
      <Side at={L(2.32, a)} x={40} y={250}>✓ buttons</Side>
      <Side at={L(3.32, a)} x={40} y={360}>✓ checkout</Side>
      <Side at={L(4.2, a)} x={40} y={470} color="#fff">brilliant ✨</Side>
    </>
  );
};
const Orders: React.FC = () => { // "what if someone can open another customer's order?": a real browser, the id in the URL changes
  const a = 4.75; const t = useAbs(a); const frame = useCurrentFrame();
  const typed = t >= 7.52; const swap = t >= 7.82;
  const id = typed ? "1043" : "1042";
  return (
    <>
      <Row y={36}><Pill at={L(5.38, a)} bg="rgba(8,18,13,0.9)" color="#fff" size={32}>🤔 the question nobody asks</Pill></Row>
      <Chrome x={40} y={130} w={1000} h={690} at={L(4.85, a)} glow={swap ? RED : undefined} url={<span><span style={{ color: "#5F6368" }}>myshop.app/orders/</span><span style={{ background: typed && !swap ? "#C2DBFF" : undefined, color: swap ? RED : "#202124", fontWeight: swap ? 800 : 400 }}>{id}</span>{typed && !swap && Math.floor(frame / 6) % 2 === 0 ? "|" : ""}</span>}>
        <Img src={staticFile(swap ? "b/r19/order2.png" : "b/r19/order1.png")} style={{ width: 1000, height: 594 }} />
      </Chrome>
      {swap && <div style={{ position: "absolute", left: 590, top: 470, padding: "12px 22px", border: `5px solid ${RED}`, borderRadius: 12, color: RED, fontFamily: INTER, fontWeight: 900, fontSize: 44, transform: `rotate(-8deg) scale(${pop(frame, L(8.1, a), 6)})`, background: "rgba(255,255,255,0.85)" }}>NOT YOUR ORDER</div>}
      {frame >= L(7.8, a) && frame < L(8.0, a) && <AbsoluteFill style={{ background: "rgba(255,45,85,0.16)" }} />}
    </>
  );
};
const Code: React.FC = () => { // "because your app forgot to check who actually owns it"
  const a = 9.4; const t = useAbs(a); const frame = useCurrentFrame();
  return (
    <>
      <VSCode x={40} y={40} w={1000} h={640} file="orders.ts" at={0}>
        {routeHead.map((c, i) => <Ln key={i} n={i + 1}>{c}</Ln>)}
        <Ln n={6} bg={t >= 9.74 ? "rgba(255,59,59,0.16)" : undefined} bar={t >= 9.74 ? RED : undefined}>{t >= 9.74 ? <span style={{ color: "#F48771", fontStyle: "italic" }}>{"  // ← no check: does this order belong to req.user?"}</span> : ""}</Ln>
        {routeTail.map((c, i) => <Ln key={i} n={i + 7}>{c}</Ln>)}
        {t >= 10.46 && (
          <>
            <div style={{ position: "absolute", left: 58 + 11.4 * 8, top: 8 + 38 * 4 + 30, width: 11.4 * 5, height: 4, backgroundImage: `repeating-linear-gradient(135deg, #F14C4C 0 3px, transparent 3px 6px)` }} />
            <div style={{ position: "absolute", left: 120, top: 8 + 38 * 8 + 10, width: 600, padding: "12px 16px", background: "#252526", border: "1px solid #454545", borderRadius: 6, fontFamily: SEGOE, fontSize: 19, color: "#CCCCCC", boxShadow: "0 8px 20px rgba(0,0,0,0.5)", ...enter(frame, L(10.46, a)) }}>
              <div><span style={{ color: "#F14C4C" }}>⊗</span> <b>Missing ownership check</b></div>
              <div style={{ color: "#9D9D9D", marginTop: 4 }}>Any signed-in user can read any order by changing <code style={{ fontFamily: MONO }}>:id</code>.</div>
            </div>
          </>
        )}
      </VSCode>
      <Glitch at={L(10.3, a)} y={720} size={56} color={RED}>forgot to check the owner</Glitch>
    </>
  );
};
const SecProblem: React.FC = () => ( // full face: "that's a security problem"
  <>
    <Glitch at={L(13.6, 13.6)} y={180} size={92}>⚠ SECURITY PROBLEM</Glitch>
    <Row y={330}><Pill at={L(13.6, 13.6)} bg="rgba(8,18,13,0.85)" color="#9FB8AA" size={30}>design ✗ · security ⚠</Pill></Row>
  </>
);
const Repo: React.FC = () => { // full dark: the real Cloudflare repo
  const a = 14.25; const frame = useCurrentFrame();
  const stars = Math.round(interpolate(frame, [L(15.5, a), L(16.6, a)], [0, 81.7], { ...clamp, easing: Easing.out(Easing.cubic) }) * 10) / 10;
  return (
    <Stage>
      <Serif at={L(19.5, a)} y={150} size={84} color={GREEN}>security-audit skill</Serif>
      <Chrome x={60} y={290} w={960} h={700} at={2} url={<span style={{ color: "#202124" }}>github.com/cloudflare/security-audit-skill</span>}>
        <OffthreadVideo src={staticFile("b/r19/gh_top.mp4")} muted style={{ width: 960, height: 604, objectFit: "cover", objectPosition: "50% 0%" }} />
      </Chrome>
      <Row y={1030}><Pill at={L(15.8, a)} bg="#F38020" color="#fff">☁️ by Cloudflare</Pill><Pill at={L(15.5, a)} bg="rgba(8,18,13,0.9)" color={GREEN}>⭐ {stars.toFixed(1)}K</Pill><Pill at={L(16.4, a)} bg="rgba(8,18,13,0.9)" color="#E8FFF1">MIT</Pill></Row>
    </Stage>
  );
};
const Install: React.FC = () => { // "add it to your coding agent, point it at your own app and ask for a proper security review"
  const a = 21.2; const frame = useCurrentFrame();
  return (
    <>
      <Term x={40} y={40} w={1000} h={720} at={0}>
        <div><PS /><span style={{ color: "#F9F1A5" }}>npx</span> <Typewriter text="skills add https://github.com/cloudflare/security-audit-skill --skill security-audit" delay={L(21.3, a)} cps={70} caret={frame < L(22.6, a)} caretColor="#fff" /></div>
        <Show at={L(22.55, a)}><div style={{ color: "#16C60C" }}>✓ security-audit installed</div></Show>
        <Show at={L(22.85, a)}><div><PS /><span style={{ color: "#F9F1A5" }}>claude</span></div></Show>
        <CCWelcome at={L(23.3, a)} />
        {frame >= L(23.3, a) && <CCInput text="security audit this codebase" at={L(24.46, a)} cps={24} />}
        <Show at={L(25.65, a)}><div><span style={{ color: "#fff" }}>⏺</span> <b style={{ color: "#fff" }}>Skill</b>(security-audit)</div><div style={{ color: ORANGE }}>✻ Mapping the codebase…</div></Show>
      </Term>
      <Side at={L(22.84, a)} x={700} y={640} color={GREEN}>📂 your own app</Side>
    </>
  );
};
const Risky: React.FC = () => { // "instead of just saying 'this looks risky'"
  const a = 27.6; const frame = useCurrentFrame();
  const cross = interpolate(frame, [L(29.68, a), L(30.1, a)], [0, 1], clamp);
  return (
    <>
      <VSCode x={40} y={40} w={1000} h={640} file="orders.ts" at={0} panelH={170} panel={
        <div style={{ padding: "8px 18px" }}>
          <div style={{ display: "flex", gap: 26, fontSize: 15, letterSpacing: 1, color: "#9D9D9D", marginBottom: 10 }}><span style={{ color: "#fff", borderBottom: "1px solid #0078D4" }}>PROBLEMS 1</span><span>OUTPUT</span><span>TERMINAL</span></div>
          {frame >= L(28.6, a) && <div style={{ position: "relative", display: "inline-block", fontSize: 26, padding: "6px 0", ...enter(frame, L(28.6, a)) }}>
            <span style={{ color: "#CCA700" }}>⚠</span> This code looks risky. <span style={{ color: "#9D9D9D" }}>ai-review(1:1)</span>
            <div style={{ position: "absolute", left: -6, right: -6, top: "50%", height: 6, background: RED, transform: `scaleX(${cross})`, transformOrigin: "left", borderRadius: 4 }} />
          </div>}
        </div>}>
        {[...routeHead, ...routeTail].map((c, i) => <Ln key={i} n={i + 1}>{c}</Ln>)}
      </VSCode>
      <Serif at={L(27.7, a)} y={710} size={66} color="#fff">not just "looks risky"…</Serif>
    </>
  );
};
const Pipeline: React.FC = () => { // investigate → validate → report (the skill's six real phases), then the real REPORT.md shape
  const a = 30.4; const t = useAbs(a); const frame = useCurrentFrame();
  const step = (at: number, title: string, sub?: string) => t >= at ? (
    <div style={{ opacity: fadeIn(frame, L(at, a), 4) }}><span style={{ color: GREEN }}>⏺</span> <span style={{ color: "#fff" }}>{title}</span>{sub && <div style={{ color: "#8A8A8A" }}>  ⎿ {sub}</div>}</div>
  ) : null;
  return (
    <>
      <Term x={40} y={40} w={1000} h={720} at={0} title="claude — myshop">
        <div style={{ color: "#8A8A8A" }}>&gt; security audit this codebase</div>
        {step(31.0, "Phase 1 · Reconnaissance", "architecture.md, coverage-ledger.json")}
        {step(31.72, "Phase 2 · Coverage-led hunting", "isolated hunters, one per ledger unit")}
        {step(33.32, "Phase 3 · Candidate validation", "a fresh verifier tries to disprove each one")}
        {step(34.0, "Phase 4 · Structured output → findings.json")}
        {t >= 34.0 && <div style={{ paddingLeft: 30 }}><span style={{ color: "#F14C4C" }}>confirmed 1</span> · <span style={{ color: "#F9F1A5" }}>needs_validation 1</span> · <span style={{ color: "#8A8A8A" }}>rejected 4</span></div>}
        {step(34.6, "Phase 5 · Independent record verification")}
        {step(35.0, "Phase 6 · Reporting → REPORT.md")}
        {t >= 31.0 && t < 35.2 && <div style={{ color: ORANGE }}>{"✻✢✳✶"[Math.floor(frame / 4) % 4]} {t < 33.32 ? "Hunting…" : "Validating…"}</div>}
      </Term>
      {t >= 35.2 && (
        <VSCode x={120} y={170} w={900} h={600} file="REPORT.md" tabs={["REPORT.md", "orders.ts"]} at={L(35.2, a)}>
          <div style={{ padding: "10px 30px", fontFamily: SEGOE, color: "#CCCCCC", fontSize: 21, lineHeight: 1.5 }}>
            <div style={{ fontSize: 34, fontWeight: 700, color: "#fff", borderBottom: "1px solid #3C3C3C", paddingBottom: 6 }}>Security audit report</div>
            <div style={{ fontSize: 26, fontWeight: 700, color: "#fff", marginTop: 12 }}>Confirmed (1)</div>
            <div style={{ fontWeight: 700, color: "#fff", marginTop: 6 }}>Missing ownership check on GET /orders/:id</div>
            <div>• Severity: <span style={{ color: "#F14C4C", fontWeight: 700 }}>High</span></div>
            <div>• Source: <code style={{ fontFamily: MONO, color: SX.str }}>api/orders.ts:5</code></div>
            <div>• Fix: compare <code style={{ fontFamily: MONO, color: SX.v }}>order.userId</code> with <code style={{ fontFamily: MONO, color: SX.v }}>req.user.id</code>, return 403</div>
            <div style={{ fontSize: 26, fontWeight: 700, color: "#fff", marginTop: 12 }}>Needs validation (1)</div>
          </div>
        </VSCode>
      )}
    </>
  );
};
const Check: React.FC = () => { // "give the code a security check": the fix lands, re-check passes
  const a = 38.4; const t = useAbs(a); const frame = useCurrentFrame();
  const fixed = t >= 40.54, done = t >= 41.72;
  const add = (n: number, c: React.ReactNode, i: number) => <div key={n} style={{ opacity: fadeIn(frame, L(40.54 + i * 0.12, a), 4) }}><Ln n={n} bar="#2EA043" bg="rgba(46,160,67,0.16)">{c}</Ln></div>;
  return (
    <>
      <VSCode x={40} y={40} w={1000} h={640} file="orders.ts" at={0}>
        {routeHead.map((c, i) => <Ln key={i} n={i + 1}>{c}</Ln>)}
        {fixed ? [
          add(6, <>{"  "}{k_("ctl", "if")} ({k_("v", "order")}.{k_("v", "userId")} !== {k_("v", "req")}.{k_("v", "user")}.{k_("v", "id")}) {"{"}</>, 0),
          add(7, <>{"    "}{k_("ctl", "return")} {k_("v", "res")}.{k_("fn", "status")}(<span style={{ color: "#B5CEA8" }}>403</span>).{k_("fn", "json")}({"{ "}{k_("v", "error")}: {k_("str", '"Not your order"')}{" }"});</>, 1),
          add(8, <>{"  }"}</>, 2),
        ] : <Ln n={6} />}
        {routeTail.map((c, i) => <Ln key={i} n={i + (fixed ? 9 : 7)}>{c}</Ln>)}
        {done && <div style={{ position: "absolute", right: 20, bottom: 20, width: 440, padding: "14px 18px", background: "#252526", border: "1px solid #454545", borderRadius: 6, fontFamily: SEGOE, fontSize: 19, color: "#CCCCCC", boxShadow: "0 8px 24px rgba(0,0,0,0.5)", ...enter(frame, L(41.72, a)) }}><span style={{ color: "#2EA043" }}>✓</span> security-audit: finding fixed, re-check passed</div>}
      </VSCode>
      <Serif at={L(40.54, a)} y={710} size={60} color={GREEN}>🛡️ security check first</Serif>
    </>
  );
};
const FollowBtn: React.FC<{ tap: number; size?: number }> = ({ tap, size = 60 }) => {
  const frame = useCurrentFrame(); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      <div style={{ display: "inline-flex", transform: `scale(${press})` }}>
        <div style={{ padding: `${size * 0.35}px ${size * 0.9}px`, borderRadius: 999, background: on ? "#0C1410" : GREEN, color: on ? GREEN : "#04120B", fontFamily: INTER, fontWeight: 900, fontSize: size, boxShadow: `0 0 34px ${GREEN}66`, border: `3px solid ${GREEN}` }}>{on ? "✓ Following" : "Follow"}</div>
      </div>
      <div style={{ position: "absolute", right: -40, top: interpolate(frame, [0, tap], [120, 30], clamp), fontSize: size * 1.1, opacity: frame < tap + 20 ? 1 : 0 }}>👆</div>
    </>
  );
};
const Follow: React.FC = () => {
  const a = 44.2;
  return (
    <>
      <Serif at={2} y={80} size={84} color="#fff">AI with Kalyan</Serif>
      <Row y={230}><div style={{ position: "relative" }}><FollowBtn tap={L(44.4, a)} /></div></Row>
      <Serif at={L(45.6, a)} y={440} size={56} color={GREEN}>GitHub projects that solve real problems</Serif>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 14, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={520}><Pill at={2} bg="rgba(8,18,13,0.9)" color={GREEN}>⛏ GITHUB GOLDMINE</Pill></Row>
        <Serif at={6} y={620} size={92} color="#fff">security-audit skill</Serif>
        <Row y={780}><Pill at={10} bg={GREEN} color="#04120B">💬 comment SECURE</Pill></Row>
        <Row y={880}><div style={{ position: "relative" }}><FollowBtn tap={f(1.2)} size={52} /></div></Row>
        <Row y={1040}><Pill at={16} bg="rgba(8,18,13,0.9)" color="#C8E6D4" size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
      </div>
    </Stage>
  );
};

/* ---------- premium layer: AI opening shot + stock "meme moment" cutaways ---------- */
const Scribble: React.FC<{ kind: "arrow" | "circle"; x: number; y: number; w: number; h: number; rot?: number }> = ({ kind, x, y, w, h, rot = 0 }) => {
  const frame = useCurrentFrame(); const k = interpolate(frame, [2, 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const d = kind === "circle"
    ? `M ${w * 0.5} 6 C ${w * 0.95} 4, ${w - 4} ${h * 0.75}, ${w * 0.55} ${h - 6} C ${w * 0.1} ${h - 2}, 4 ${h * 0.35}, ${w * 0.35} 10 C ${w * 0.5} 4, ${w * 0.62} 8, ${w * 0.66} 14`
    : `M 10 10 C ${w * 0.3} ${h * 0.1}, ${w * 0.75} ${h * 0.35}, ${w - 20} ${h - 30} M ${w - 20} ${h - 30} L ${w - 70} ${h - 46} M ${w - 20} ${h - 30} L ${w - 36} ${h - 86}`;
  return <svg style={{ position: "absolute", left: x, top: y, transform: `rotate(${rot}deg)`, overflow: "visible" }} width={w} height={h}><path d={d} fill="none" stroke={RED} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} style={{ filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.35))" }} /></svg>;
};
type Cut = { a: number; b: number; src: string; from: number; tag?: string; land?: boolean; mark?: { kind: "arrow" | "circle"; x: number; y: number; w: number; h: number; rot?: number }; pos?: string };
const CUTS: Cut[] = [ // one stock meme moment
  { a: 8.55, b: 9.4, src: "b/r19/mx25575.mp4", from: 8.0, land: true },
];
const CutShot: React.FC<{ c: Cut }> = ({ c }) => {
  const frame = useCurrentFrame(); const z = interpolate(frame, [0, f(c.b - c.a)], [1.08, 1.0], clamp);
  const k = interpolate(frame, [0, 3], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ opacity: k, background: "#000" }}>
      {c.land ? <>
        <AbsoluteFill style={{ filter: "blur(28px) brightness(0.55)", transform: "scale(1.15)" }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
        <div style={{ position: "absolute", left: 0, top: 560, width: 1080, height: 608, transform: `scale(${z})`, boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: 1080, height: 608, objectFit: "cover" }} /></div>
      </> : <AbsoluteFill style={{ transform: `scale(${z})` }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: c.pos ?? "50% 50%" }} /></AbsoluteFill>}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.25), transparent 25%, transparent 70%, rgba(0,0,0,0.45))" }} />
      {c.mark && <Scribble {...c.mark} />}
      {c.tag && <Row y={330}><Pill at={3} bg={INK} color={GOLD} size={46}>{c.tag}</Pill></Row>}
    </AbsoluteFill>
  );
};
const OPEN_END = 0; // the AI shot now lands on the "tokens wasted" line, not the opening
type AiClip = { a: number; b: number; src: string; from: number; tag?: string };
const AI: AiClip[] = [ // Higgsfield photoreal clips: 28 + 12 + 12 = 52 credits (+1.5 for the shoe photo in the shop app)
  { a: 11.6, b: 13.6, src: "b/r19/ai_hero2.mp4", from: 0.6, tag: "🔓 not a design problem" },
  { a: 26.0, b: 27.6, src: "b/r19/ai_lens2.mp4", from: 2.2, tag: "🔍 here's the interesting part" },
  { a: 36.8, b: 38.4, src: "b/r19/ai_publish2.mp4", from: 0.3, tag: "🚀 before you publish" },
];
const AiShot: React.FC<{ c: AiClip }> = ({ c }) => {
  const frame = useCurrentFrame(); const dur = f(c.b - c.a);
  const z = interpolate(frame, [0, dur], [1.0, 1.08], clamp);
  const k = Math.min(interpolate(frame, [0, 4], [0, 1], clamp), interpolate(frame, [dur - 4, dur], [1, 0], clamp));
  return (
    <AbsoluteFill style={{ opacity: k, background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
      {c.tag && <Row y={170}><Pill at={4} bg={INK} color={GOLD} size={46}>{c.tag}</Pill></Row>}
    </AbsoluteFill>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 2.2, kind: "face", C: Open },
  { a: 2.2, b: 4.75, kind: "split", C: ShopApp },
  { a: 4.75, b: 9.4, kind: "split", C: Orders },
  { a: 9.4, b: 11.6, kind: "split", C: Code },
  { a: 11.6, b: 14.25, kind: "face", C: SecProblem },
  { a: 14.25, b: 21.2, kind: "full", C: Repo },
  { a: 21.2, b: 27.6, kind: "split", C: Install },
  { a: 27.6, b: 30.4, kind: "split", C: Risky },
  { a: 30.4, b: 38.4, kind: "split", C: Pipeline },
  { a: 38.4, b: 42.1, kind: "split", C: Check },
  { a: 42.1, b: 44.2, kind: "face" },
  { a: 44.2, b: D.duration, kind: "split", C: Follow },
  { a: D.duration, b: END, kind: "full", C: Outro },
];
const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b) ?? SEGS[SEGS.length - 1];

/* split: cream top graphics + speaker in a rounded bottom card, head popping out over the graphics */
const SplitShot: React.FC<{ offset: number; children: React.ReactNode }> = ({ offset, children }) => {
  const frame = useCurrentFrame(); const t = (frame + offset) / FPS; const p = placement(t);
  const vw = 1080 * SC, vh = 1920 * SC;
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 40 }}>{children}</div>
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", boxShadow: "0 0 50px rgba(43,255,136,0.18)", border: "2px solid rgba(43,255,136,0.45)", background: "#000" }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
        <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0 2px, transparent 2px 4px)" }} />
        <div style={{ position: "absolute", left: 26, top: 24, display: "flex", alignItems: "center", gap: 10, fontFamily: MONO, fontWeight: 800, fontSize: 26, color: "#fff", textShadow: "0 2px 6px rgba(0,0,0,0.8)" }}><span style={{ width: 18, height: 18, borderRadius: 99, background: RED, opacity: Math.floor(frame / 15) % 2 ? 1 : 0.35 }} />REC · CAM_01</div>
      </div>
      {/* the pop-out: the cut-out person, only above the card edge */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 80, overflow: "hidden", WebkitMaskImage: `linear-gradient(180deg, #000 0px, #000 ${CARD.y + 24}px, transparent ${CARD.y + 80}px)`, maskImage: `linear-gradient(180deg, #000 0px, #000 ${CARD.y + 24}px, transparent ${CARD.y + 80}px)` }}>
        <OffthreadVideo src={staticFile(MATTE)} transparent muted startFrom={offset} style={{ position: "absolute", left: p.left, top: p.top, width: vw, height: vh }} />
      </div>
    </Stage>
  );
};
const Shot: React.FC<{ s: Seg; prev?: Seg }> = ({ s, prev }) => {
  const frame = useCurrentFrame(); const { durationInFrames: dur } = useVideoConfig(); void dur;
  const k = 1;
  const z = prev && prev.kind === s.kind ? 1 : interpolate(frame, [0, 8], [1.04, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const off = f(s.a);
  return (
    <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
      {s.kind === "split" ? <SplitShot offset={off}>{s.C && <s.C />}</SplitShot> : s.kind === "full" ? (s.C ? <s.C /> : null) : s.C ? <s.C /> : null}
    </AbsoluteFill>
  );
};

/* captions: bold white word chunks over the chest (face/split), a black pill on full graphics */
const chunks = chunkWords(D.words, 3, 16);
const KEY = /^(security|SECURE|Cloudflare|GitHub|order|owns|audit|report|vulnerabilities|risky)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 42.16 && t < 44.2) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t); const inCut = CUTS.some((c) => t >= c.a && t < c.b) || AI.some((c) => t >= c.a && t < c.b);
  const top = inCut ? 1500 : s.kind === "split" ? 1640 : s.kind === "face" ? 1450 : 1700;
  return (
    <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px", ...(s.kind === "full" && !inCut ? { background: INK, borderRadius: 999, padding: "10px 30px" } : {}) }}>
        {c.words.map((w, i) => {
          const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 68, letterSpacing: -1.5, color: KEY.test(word) ? GREEN : "#fff", opacity: on ? 1 : 0.55, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block", textShadow: s.kind === "full" && !inCut ? undefined : "0 4px 14px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.8)" }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel19: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    [0.05, "blip", 0.12], [1.5, "ding", 0.08], [2.28, "click", 0.12], [3.28, "click", 0.12], [4.2, "ding", 0.1], [4.8, "signal", 0.06],
    [7.52, "click", 0.1], [7.82, "glitch", 0.12], [8.1, "impact", 0.07], [8.55, "whoosh", 0.06], [9.74, "glitch", 0.1], [11.6, "impact", 0.08], [13.08, "glitch", 0.1],
    [14.25, "swish", 0.07], [15.5, "blip", 0.1], [19.5, "ding", 0.08], [21.3, "typing", 0.14], [22.55, "ding", 0.06], [24.46, "typing", 0.12], [25.65, "uplink", 0.08], [26.0, "whoosh", 0.06],
    [28.6, "pop", 0.1], [29.9, "glitch", 0.1], [31.2, "blip", 0.08], [31.7, "blip", 0.08], [33.32, "blip", 0.08], [34.0, "click", 0.1], [35.2, "ding", 0.1],
    [36.8, "whoosh", 0.07], [40.54, "typing", 0.1], [41.72, "ding", 0.12], [44.4, "pop", 0.12], [D.duration + 1.2, "8bit_levelup", 0.08],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf * 1.3})`, transformOrigin: "50% 46%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((s, i) => (s.kind === "face" && !s.C ? null : (
        <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
          {s.kind === "face" ? s.C && <s.C /> : <Shot s={s} prev={SEGS[i - 1]} />}
        </Sequence>
      )))}
      {CUTS.map((c, i) => <Sequence key={`c${i}`} from={f(c.a)} durationInFrames={f(c.b) - f(c.a)}><CutShot c={c} /></Sequence>)}
      {AI.map((c, i) => <Sequence key={`ai${i}`} from={f(c.a)} durationInFrames={f(c.b) - f(c.a)}><AiShot c={c} /></Sequence>)}
      <Captions />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r19_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
