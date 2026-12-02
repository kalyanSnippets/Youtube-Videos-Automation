import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r21_words.json";
import face from "../public/r/r21_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 21: PhoneBox (AI with Kalyan, GitHub Goldmine). Style: glass product film -- deep navy stage with soft colour light blobs,
   frosted-glass cards, a floating 3D landscape phone showing the project's real dashboard screens (MIT, docs/screenshots), cyan-violet accent;
   speaker in a glass card with the head popping out. Facts checked 2 Dec 2026 on github.com/ersinkoc/phonebox: 10.6k stars, MIT,
   146 widgets, 30 templates, USB or Wi-Fi, Android 5+, Windows/macOS/Linux, Claude Code sessions and permission prompts. Times = seconds on the 46.57 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
const BASE = "r/r21fx_aroll.mp4";
const MATTE = "r/r21_matte.webm";
const OUTRO = 3.5;
const END = D.duration + OUTRO;
export const R21_FRAMES = Math.ceil(END * FPS);
const VIO = "#5EE7FF"; const CREAM = "#070B18", INK = "#0A1022", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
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
const FZ = 1.3; // full-face zoom
const placement = (t: number) => {
  const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  const vw = 1080 * SC, vh = 1920 * SC;
  const top = Math.max(CARD.y + CARD.h - vh + 2, CARD.y - 200 - hairTop * SC); // head rises above the card edge; video always fills the card
  const left = Math.min(CARD.x, Math.max(CARD.x + CARD.w - vw, 540 - smooth(FT.cx, t) * SC)); // keep the face centred
  return { left, top };
};

/* ---------- shared look ---------- */
const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame(); const s = frame / 60;
  const blob = (x: number, y: number, r: number, c: string) => <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: 999, background: c, filter: "blur(120px)", opacity: 0.55 }} />;
  return (
    <AbsoluteFill style={{ background: "linear-gradient(170deg, #0B1230 0%, #070B18 60%, #0A0716 100%)", overflow: "hidden" }}>
      {blob(220 + Math.sin(s) * 80, 380 + Math.cos(s * 0.8) * 60, 300, "#2F6BFF")}
      {blob(880 + Math.cos(s * 0.7) * 70, 760 + Math.sin(s * 0.9) * 80, 320, "#8B5CF6")}
      {blob(540 + Math.sin(s * 0.6) * 120, 1500, 340, "#0EA5B7")}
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
  return <div style={{ position: "absolute", left: center ? 0 : x, right: center ? 0 : undefined, top: y, textAlign: center ? "center" : "left", fontFamily: INTER, fontWeight: 900, fontSize: size, lineHeight: 1.05, letterSpacing: -3, color, opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 30}px) scale(${0.9 + 0.1 * k}) rotate(${rot}deg)` }}>{children}</div>;
};
const Pill: React.FC<{ at: number; bg?: string; color?: string; children: React.ReactNode; size?: number }> = ({ at, bg = INK, color = "#fff", children, size = 34 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at);
  if (frame < at) return null;
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 24px", borderRadius: 999, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: "0 10px 30px rgba(0,0,0,0.4)", border: "1px solid rgba(167,139,250,0.35)", transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5) }}>{children}</div>;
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
/* ---------- beats: glass product film with real things only (top area is 0..~990 in split shots) ---------- */
const useAbs = (a: number) => useCurrentFrame() / FPS + a;
const CY = "#5EE7FF", TXT = "#F4F7FF", DIM = "rgba(235,240,255,0.62)";
const glass: React.CSSProperties = { background: "linear-gradient(145deg, rgba(255,255,255,0.16), rgba(255,255,255,0.05))", backdropFilter: "blur(26px)", WebkitBackdropFilter: "blur(26px)", border: "1.5px solid rgba(255,255,255,0.28)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35), 0 30px 70px rgba(0,0,20,0.45)" };
const Tag: React.FC<{ at: number; children: React.ReactNode; size?: number; color?: string }> = ({ at, children, size = 36, color = TXT }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at); if (frame < at) return null;
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "14px 28px", borderRadius: 999, ...glass, color, fontFamily: INTER, fontWeight: 800, fontSize: size, transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5) }}>{children}</div>;
};
const Title: React.FC<{ at: number; y: number; size?: number; children: React.ReactNode }> = ({ at, y, size = 96, children }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 10); if (frame < at) return null;
  return <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: size, letterSpacing: -3, lineHeight: 1.04, color: TXT, opacity: Math.min(1, k * 1.4), filter: `blur(${(1 - Math.min(1, k)) * 10}px)`, transform: `translateY(${(1 - k) * 24}px)` }}>{children}</div>;
};
const Grad: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ background: `linear-gradient(90deg, ${CY}, #A78BFA)`, WebkitBackgroundClip: "text", color: "transparent" }}>{children}</span>;
/* the pre-rendered 3D Android phone (transparent clip) */
const Phone: React.FC<{ clip: string; x: number; y: number; w?: number; h?: number; at?: number }> = ({ clip, x, y, w = 1080, h = 900, at = 0 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  return <Sequence from={at} layout="none"><OffthreadVideo src={staticFile(`b/r21/${clip}.webm`)} transparent muted style={{ position: "absolute", left: x, top: y, width: w, height: h }} /></Sequence>;
};
/* a desktop window (Windows 11 dark) */
const Win: React.FC<{ x: number; y: number; w: number; h: number; title: string; icon?: string; at?: number; children?: React.ReactNode; active?: boolean }> = ({ x, y, w, h, title, icon = "🗔", at = 0, children, active = true }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 8); if (frame < at) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 14, overflow: "hidden", background: "#202020", border: `1px solid ${active ? "#4A4A4A" : "#333"}`, boxShadow: "0 30px 70px rgba(0,0,0,0.55)", opacity: Math.min(1, k * 1.5), transform: `scale(${0.95 + 0.05 * k})` }}>
      <div style={{ height: 44, display: "flex", alignItems: "center", padding: "0 0 0 16px", background: active ? "#2B2B2B" : "#242424", fontFamily: "'Segoe UI', Inter, sans-serif", fontSize: 20, color: "#E6E6E6" }}>
        <span style={{ marginRight: 10 }}>{icon}</span>{title}
        <div style={{ marginLeft: "auto", display: "flex", height: "100%" }}>{["—", "☐", "✕"].map((c) => <div key={c} style={{ width: 56, display: "flex", alignItems: "center", justifyContent: "center", color: "#CFCFCF", fontSize: 18 }}>{c}</div>)}</div>
      </div>
      <div style={{ position: "relative", height: h - 44 }}>{children}</div>
    </div>
  );
};
const Cursor: React.FC<{ x: number; y: number }> = ({ x, y }) => <svg style={{ position: "absolute", left: x, top: y, filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.6))" }} width={38} height={50} viewBox="0 0 19 25"><path d="M1 1 L1 20 L6 15 L9.5 23 L12.5 21.8 L9 14 L16 14 Z" fill="#fff" stroke="#111" strokeWidth={1.4} strokeLinejoin="round" /></svg>;
/* real PhoneBox desktop app screenshot (2880x1960) with a pan/zoom */
const DeskApp: React.FC<{ x: number; y: number; w: number; h: number; zoom?: [number, number, number]; at?: number; zAt?: number; zDur?: number }> = ({ x, y, w, h, zoom, at = 0, zAt = 0, zDur = 18 }) => {
  const frame = useCurrentFrame();
  const s0 = w / 2880; const k = zoom ? interpolate(frame, [zAt, zAt + zDur], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) }) : 0;
  const s = s0 * (1 + ((zoom?.[2] ?? 1) - 1) * k);
  const cx = zoom ? interpolate(k, [0, 1], [1440, zoom[0]]) : 1440, cy = zoom ? interpolate(k, [0, 1], [h / 2 / s0, zoom[1]]) : h / 2 / s0;
  return (
    <Win x={x} y={y} w={w} h={h + 44} title="PhoneBox — settings (127.0.0.1:8765)" icon="📱" at={at}>
      <Img src={staticFile("b/r21/settings-editor.png")} style={{ position: "absolute", width: 2880 * s, height: 1960 * s, left: w / 2 - cx * s, top: h / 2 - cy * s }} />
    </Win>
  );
};

const Reveal: React.FC = () => { // full: "look at what it could actually become"
  const a = 2.95;
  return (
    <Stage>
      <Title at={L(3.0, a)} y={300} size={104}>look what it<br /><Grad>could become</Grad></Title>
      <Phone clip="p_reveal" x={0} y={620} at={L(3.05, a)} />
      <Row y={1400} gap={14}><Tag at={L(3.9, a)} size={30}>⏰ clock</Tag><Tag at={L(4.05, a)} size={30}>♫ music</Tag><Tag at={L(4.2, a)} size={30}>📊 PC stats</Tag></Row>
    </Stage>
  );
};
const PanelBeat: React.FC = () => { // "a tiny control panel for your computer": the real desktop app + the phone docked in front
  const a = 4.95;
  return (
    <>
      <Title at={L(5.0, a)} y={40} size={74}>a tiny <Grad>control panel</Grad></Title>
      <DeskApp x={50} y={150} w={760} h={517} at={L(5.1, a)} />
      <Phone clip="p_dock" x={260} y={300} w={820} h={577} at={L(5.4, a)} />
    </>
  );
};
/* Windows Task Manager > Performance (faithful dark-mode recreation) */
const TMItem: React.FC<{ name: string; sub: string; on: boolean; color: string; seed: number }> = ({ name, sub, on, color, seed }) => {
  const frame = useCurrentFrame();
  const pts = Array.from({ length: 24 }, (_, i) => `${i * 4},${22 - (0.5 + 0.45 * Math.sin((frame + i * 3) / 6 + seed)) * 18}`).join(" ");
  return (
    <div style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 14px", borderRadius: 8, background: on ? "#3A3A3A" : "transparent", borderLeft: `4px solid ${on ? color : "transparent"}` }}>
      <svg width={96} height={26} style={{ border: `1px solid ${color}`, background: "#1B1B1B" }}><polyline points={pts} fill="none" stroke={color} strokeWidth={2} /></svg>
      <div style={{ fontFamily: "'Segoe UI', Inter, sans-serif" }}><div style={{ fontSize: 24, color: "#F0F0F0", fontWeight: 600 }}>{name}</div><div style={{ fontSize: 18, color: "#A8A8A8" }}>{sub}</div></div>
    </div>
  );
};
const Gauges: React.FC = () => { // "check whether it's your CPU or GPU or RAM"
  const a = 11.0; const frame = useCurrentFrame(); const t = useAbs(a);
  const sel = t >= 14.32 ? 2 : t >= 13.52 ? 1 : 0;
  const items: [string, string, string, number][] = [["CPU", "97% 4.20 GHz", "#3AA0FF", 97], ["GPU 0", "NVIDIA GPU · 68%", "#C17CFF", 68], ["Memory", "14.8/16.0 GB (93%)", "#E26BFF", 93]];
  const [, , col, val] = items[sel];
  const big = Array.from({ length: 60 }, (_, i) => `${i * 10.5},${300 - Math.min(0.99, (val / 100) * (0.82 + 0.18 * Math.sin((frame + i * 5) / 7 + sel))) * 290}`).join(" ");
  return (
    <>
      <Win x={50} y={70} w={980} h={640} title="Task Manager" icon="📈" at={0}>
        <div style={{ display: "flex", height: "100%" }}>
          <div style={{ width: 52, background: "#1C1C1C" }} />
          <div style={{ width: 330, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontFamily: "'Segoe UI', Inter", fontSize: 26, fontWeight: 700, color: "#fff", margin: "4px 0 10px 6px" }}>Performance</div>
            {items.map(([n, s, c], i) => <TMItem key={n} name={n} sub={s} on={i === sel && t >= 12.5} color={c} seed={i} />)}
            <TMItem name="Disk 0 (C:)" sub="SSD · 12%" on={false} color="#5FD068" seed={4} />
          </div>
          <div style={{ flex: 1, padding: "20px 26px", fontFamily: "'Segoe UI', Inter" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><div style={{ fontSize: 40, fontWeight: 700, color: "#fff" }}>{items[sel][0]}</div><div style={{ fontSize: 22, color: col, fontWeight: 700 }}>{val}%</div></div>
            <div style={{ fontSize: 18, color: "#A8A8A8", margin: "6px 0 10px" }}>% Utilization · 60 seconds</div>
            <svg width={560} height={310} style={{ border: `1px solid ${col}`, background: `linear-gradient(${col}22 1px, transparent 1px) 0 0 / 100% 31px, #191919` }}><polygon points={`0,310 ${big} 619.5,310`} fill={`${col}33`} /><polyline points={big} fill="none" stroke={col} strokeWidth={3} /></svg>
          </div>
        </div>
      </Win>
      {[[12.62, "CPU"], [13.52, "GPU"], [14.32, "RAM"]].map(([at, l], i) => t >= (at as number) ? <div key={i} style={{ position: "absolute", left: 100 + i * 0, top: 0 }} /> : null)}
      <Row y={755} gap={16}><Tag at={L(12.62, a)} color="#7CC4FF">CPU?</Tag><Tag at={L(13.52, a)} color="#D6A8FF">GPU?</Tag><Tag at={L(14.32, a)} color="#F0A8FF">RAM?</Tag></Row>
    </>
  );
};
const Menus: React.FC = () => { // "instead of digging through menus": Start > Settings > System > About, then crossed out
  const a = 14.75; const frame = useCurrentFrame(); const t = useAbs(a);
  const step = t >= 15.45 ? 3 : t >= 15.2 ? 2 : t >= 14.95 ? 1 : 0;
  const cross = interpolate(t, [15.75, 16.05], [0, 1], clamp);
  const cur: [number, number][] = [[200, 240], [300, 300], [460, 340], [600, 470]];
  const [cx, cy] = cur[step];
  return (
    <>
      <Win x={60} y={140} w={520} h={680} title="Start" icon="⊞" at={0} active={step === 0}>
        <div style={{ padding: 20, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 18, fontFamily: "'Segoe UI', Inter", color: "#ddd", fontSize: 20, textAlign: "center" }}>{["⚙️ Settings", "📁 Files", "🌐 Edge", "🖼️ Photos", "🧮 Calc", "📝 Notepad", "🎵 Media", "📷 Camera", "🗂️ Office"].map((c) => <div key={c} style={{ padding: "16px 0", borderRadius: 8, background: "#2C2C2C" }}>{c}</div>)}</div>
      </Win>
      {step >= 1 && <Win x={260} y={220} w={620} h={560} title="Settings" icon="⚙️" at={L(14.95, a)} active={step === 1}><div style={{ padding: 24, fontFamily: "'Segoe UI', Inter", color: "#ddd", fontSize: 24, lineHeight: 2.1 }}>🖥️ System<br />📶 Network & internet<br />🔋 Power & battery<br />🛠️ Advanced</div></Win>}
      {step >= 2 && <Win x={400} y={300} w={600} h={460} title="System › About" icon="🖥️" at={L(15.2, a)} active={step === 2}><div style={{ padding: 24, fontFamily: "'Segoe UI', Inter", color: "#ddd", fontSize: 22, lineHeight: 1.9 }}>Device specifications<br /><span style={{ color: "#999" }}>Processor · Installed RAM · Graphics</span><br />Related: Task Manager ›</div></Win>}
      {step >= 3 && <Win x={300} y={420} w={620} h={360} title="Resource Monitor" icon="📊" at={L(15.45, a)}><div style={{ padding: 20, fontFamily: "'Segoe UI', Inter", color: "#bbb", fontSize: 20, lineHeight: 1.8 }}>CPU ▸ Processes ▸ Services<br />Memory ▸ Hard faults/sec<br />Disk ▸ Network ▸ …</div></Win>}
      <Cursor x={cx} y={cy} />
      {cross > 0 && <svg style={{ position: "absolute", left: 60, top: 130 }} width={960} height={680}><line x1={40} y1={40} x2={40 + 880 * cross} y2={40 + 600 * cross} stroke="#FF6B6B" strokeWidth={22} strokeLinecap="round" /><line x1={920} y1={40} x2={920 - 880 * cross} y2={40 + 600 * cross} stroke="#FF6B6B" strokeWidth={22} strokeLinecap="round" /></svg>}
      {frame < 0 && null}
    </>
  );
};
const OnPhone: React.FC = () => ( // full: "the numbers are right there on your phone"
  <Stage>
    <Title at={L(16.2, 16.15)} y={300} size={98}>right there<br /><Grad>on your phone</Grad></Title>
    <Phone clip="p_system" x={0} y={620} at={0} />
    <Row y={1400} gap={14}><Tag at={L(16.8, 16.15)} size={30} color="#7CF5C8">CPU 41%</Tag><Tag at={L(17.0, 16.15)} size={30} color="#B7F36B">GPU 37%</Tag><Tag at={L(17.2, 16.15)} size={30} color="#C4B5FD">RAM 22 GB</Tag></Row>
  </Stage>
);
const Repo: React.FC = () => { // full: the real repo
  const a = 18.0; const frame = useCurrentFrame();
  const stars = Math.round(interpolate(frame, [L(18.5, a), L(19.5, a)], [0, 10.6], { ...clamp, easing: Easing.out(Easing.cubic) }) * 10) / 10;
  return (
    <Stage>
      <Title at={L(19.46, a)} y={140} size={120}><Grad>PhoneBox</Grad></Title>
      <Win x={70} y={320} w={940} h={760} title="github.com/ersinkoc/phonebox" icon="🌐" at={2}>
        <OffthreadVideo src={staticFile("b/r21/gh.mp4")} muted style={{ width: 940, height: 808, objectFit: "cover", objectPosition: "0% 0%" }} />
      </Win>
      <Row y={1120}><Tag at={L(18.5, a)} color="#FFD76A">⭐ {stars.toFixed(1)}K</Tag><Tag at={L(18.9, a)}>MIT · free</Tag><Tag at={L(19.3, a)} size={30}>Win · Mac · Linux</Tag></Row>
    </Stage>
  );
};
const Connect: React.FC = () => { // "connect an Android phone to a small desktop app over USB or Wi-Fi"
  const a = 20.1; const frame = useCurrentFrame(); const t = useAbs(a);
  const app = t >= 22.55;
  return (
    <>
      {!app && <Phone clip="p_cable" x={0} y={40} w={1080} h={760} at={0} />}
      {!app && <Row y={60}><Tag at={L(20.5, a)} size={32}>📱 any Android 5+ phone</Tag></Row>}
      {app && <DeskApp x={70} y={90} w={940} h={560} at={L(22.55, a)} zoom={[553, 80, 2.4]} zAt={L(22.75, a)} zDur={14} />}
      {app && t >= 23.2 && <div style={{ position: "absolute", left: 420, top: 335, width: 360, height: 110, borderRadius: 999, border: "6px solid #3BE37A", boxShadow: "0 0 40px #3BE37A", opacity: fadeIn(frame, L(23.2, a), 5) }} />}
      <Row y={720} gap={24}><Tag at={L(23.04, a)}>🔌 USB</Tag><Tag at={L(23.8, a)}>📶 Wi-Fi</Tag></Row>
    </>
  );
};
const Widgets: React.FC = () => { // "build your own dashboard with widgets and shortcuts"
  const a = 24.8; const t = useAbs(a);
  return (
    <>
      {t < 26.0 && <DeskApp x={70} y={90} w={940} h={560} at={0} zoom={[1830, 990, 1.9]} zAt={4} zDur={20} />}
      {t >= 26.0 && <Phone clip="p_deck" x={0} y={40} w={1080} h={760} at={L(26.0, a)} />}
      <Row y={720} gap={20}><Tag at={L(25.6, a)} color={CY}>146 widgets</Tag><Tag at={L(26.66, a)} color="#C4B5FD">shortcuts · 30 templates</Tag></Row>
    </>
  );
};
const More: React.FC = () => <Row y={210}><Tag at={L(27.6, 27.45)} size={52}>one more thing 👀</Tag></Row>;
const Sessions: React.FC = () => { // real PhoneBox demo footage: sessions -> Claude Code permission prompt -> allowed
  const a = 29.45;
  return (
    <>
      <Phone clip="p_tour" x={0} y={90} w={1080} h={760} at={0} />
      <Row y={60}><Tag at={L(30.18, a)} color="#FFB27A" size={38}>✳️ Claude Code sessions</Tag></Row>
      <Row y={780}><Tag at={L(33.56, a)} size={32}>permission request → Allow / Deny</Tag></Row>
    </>
  );
};
const Windows: React.FC = () => { // "not constantly checking windows just to check what the agent is doing"
  const a = 35.35; const t = useAbs(a);
  const cross = interpolate(t, [36.8, 37.1], [0, 1], clamp); const phone = t >= 37.6;
  const wins: [string, string][] = [["Visual Studio Code", "🟦"], ["Windows Terminal", "⬛"], ["Claude Code — terminal", "✳️"], ["Microsoft Edge", "🌐"]];
  const front = Math.floor(Math.max(0, t - 35.4) / 0.32) % 4;
  return (
    <>
      {!phone && wins.map(([n, ic], i) => { const o = (i - front + 4) % 4; return <Win key={n} x={90 + o * 40} y={110 + o * 50} w={760} h={480} title={n} icon={ic} active={o === 3}><div style={{ padding: 22, fontFamily: MONO, fontSize: 22, color: "#9AA4B2", lineHeight: 1.7 }}>{i === 2 ? <>● agent running…<br />› editing src/app.ts<br />? waiting for permission</> : i === 0 ? <>src/app.ts<br />export function main() {"{"}<br />  …</> : i === 1 ? <>PS C:\dev&gt; npm test<br />…</> : <>docs · issues · PR #412</>}</div></Win>; })}
      {!phone && cross > 0 && <svg style={{ position: "absolute", left: 80, top: 100 }} width={920} height={680}><line x1={30} y1={30} x2={30 + 860 * cross} y2={30 + 620 * cross} stroke="#FF6B6B" strokeWidth={22} strokeLinecap="round" /><line x1={890} y1={30} x2={890 - 860 * cross} y2={30 + 620 * cross} stroke="#FF6B6B" strokeWidth={22} strokeLinecap="round" /></svg>}
      {phone && <Phone clip="p_status" x={0} y={60} w={1080} h={760} at={L(37.6, a)} />}
      {phone && <Row y={760}><Tag at={L(37.9, a)} color={CY}>👀 just glance at the phone</Tag></Row>}
    </>
  );
};
const FollowBtn: React.FC<{ tap: number; size?: number }> = ({ tap, size = 60 }) => {
  const frame = useCurrentFrame(); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      <div style={{ display: "inline-flex", transform: `scale(${press})` }}>
        <div style={{ padding: `${size * 0.35}px ${size * 0.9}px`, borderRadius: 999, ...(on ? glass : { background: `linear-gradient(90deg, ${CY}, #A78BFA)` }), color: on ? TXT : "#06101A", fontFamily: INTER, fontWeight: 900, fontSize: size }}>{on ? "✓ Following" : "Follow"}</div>
      </div>
      <div style={{ position: "absolute", right: -40, top: interpolate(frame, [0, tap], [120, 30], clamp), fontSize: size * 1.1, opacity: frame < tap + 20 ? 1 : 0 }}>👆</div>
    </>
  );
};
const Follow: React.FC = () => {
  const a = 42.3;
  return (
    <>
      <Title at={2} y={90} size={96}>AI with Kalyan</Title>
      <Row y={260}><div style={{ position: "relative" }}><FollowBtn tap={L(42.55, a)} /></div></Row>
      <Title at={L(43.98, a)} y={470} size={60}><Grad>clever uses of free,<br />open-source tools</Grad></Title>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 14, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Phone clip="p_spin" x={0} y={30} at={0} />
        <Row y={880}><Tag at={2} color="#FFD76A">⛏ GITHUB GOLDMINE</Tag></Row>
        <Title at={6} y={980} size={120}><Grad>PhoneBox</Grad></Title>
        <Row y={1160}><Tag at={10} size={44}>💬 comment PHONE</Tag></Row>
        <Row y={1280}><div style={{ position: "relative" }}><FollowBtn tap={f(1.2)} size={52} /></div></Row>
        <Row y={1440}><Tag at={16} size={30}>📘 full setup guide · aiwithkalyan.com</Tag></Row>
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
const CUTS: Cut[] = [ // one stock moment: a real person editing a video
  { a: 7.15, b: 9.2, src: "b/r21/mx41292.mp4", from: 0.3, tag: "🎬 editing a video" },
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
      {c.tag && <Row y={330}><Pill at={3} bg={INK} color={VIO} size={46}>{c.tag}</Pill></Row>}
    </AbsoluteFill>
  );
};
const _OE = 0; // the AI shot now lands on the "tokens wasted" line, not the opening
type AiClip = { a: number; b: number; src: string; from: number; tag?: string };
const AI: AiClip[] = [ // Higgsfield photoreal clips: 28 + 12 + 12 = 52 credits
  { a: 0, b: 2.95, src: "b/r21/ai_bin2.mp4", from: 0.75, tag: "📱 that old Android phone" },
  { a: 9.2, b: 11.0, src: "b/r21/ai_fan2.mp4", from: 1.0, tag: "🔥 fan going crazy" },
  { a: 34.05, b: 35.35, src: "b/r21/ai_allow2.mp4", from: 2.2, tag: "✅ tap Allow from your phone" },
];
const AiShot: React.FC<{ c: AiClip }> = ({ c }) => {
  const frame = useCurrentFrame(); const dur = f(c.b - c.a);
  const z = interpolate(frame, [0, dur], [1.0, 1.08], clamp);
  const k = Math.min(interpolate(frame, [0, 4], [0, 1], clamp), interpolate(frame, [dur - 4, dur], [1, 0], clamp));
  return (
    <AbsoluteFill style={{ opacity: k, background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
      {c.tag && <Row y={170}><Pill at={4} bg={INK} color={VIO} size={46}>{c.tag}</Pill></Row>}
    </AbsoluteFill>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 2.95, kind: "face" },
  { a: 2.95, b: 4.95, kind: "full", C: Reveal },
  { a: 4.95, b: 7.15, kind: "split", C: PanelBeat },
  { a: 7.15, b: 11.0, kind: "face" },
  { a: 11.0, b: 14.75, kind: "split", C: Gauges },
  { a: 14.75, b: 16.15, kind: "split", C: Menus },
  { a: 16.15, b: 18.0, kind: "full", C: OnPhone },
  { a: 18.0, b: 20.1, kind: "full", C: Repo },
  { a: 20.1, b: 24.8, kind: "split", C: Connect },
  { a: 24.8, b: 27.45, kind: "split", C: Widgets },
  { a: 27.45, b: 29.45, kind: "face", C: More },
  { a: 29.45, b: 35.35, kind: "split", C: Sessions },
  { a: 35.35, b: 39.5, kind: "split", C: Windows },
  { a: 39.5, b: 42.3, kind: "face" },
  { a: 42.3, b: D.duration, kind: "split", C: Follow },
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
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4), 0 30px 80px rgba(0,0,30,0.55)", border: "2px solid rgba(255,255,255,0.35)", background: "#000" }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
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
  const k = prev && prev.kind === s.kind ? 1 : interpolate(frame, [0, 5], [0, 1], clamp);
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
const KEY = /^(PhoneBox|PHONE|Android|phone|CPU|GPU|RAM|GitHub|USB|Wi-Fi|widgets|Claude|Code|permission|control)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 39.55 && t < 42.3) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t); const inCut = CUTS.some((c) => t >= c.a && t < c.b) || AI.some((c) => t >= c.a && t < c.b);
  const top = inCut ? 1500 : s.kind === "split" ? 1640 : s.kind === "face" ? 1450 : 1700;
  return (
    <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px", ...(s.kind === "full" && !inCut ? { background: INK, borderRadius: 999, padding: "10px 30px" } : {}) }}>
        {c.words.map((w, i) => {
          const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 68, letterSpacing: -1.5, color: KEY.test(word) ? VIO : "#fff", opacity: on ? 1 : 0.55, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block", textShadow: s.kind === "full" && !inCut ? undefined : "0 4px 14px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.8)" }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel21: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    [0.05, "blip", 0.1], [1.2, "ding", 0.06], [2.95, "swish", 0.07], [3.3, "whoosh", 0.06], [4.95, "swish", 0.06], [5.86, "pop", 0.1],
    [7.15, "whoosh", 0.05], [9.2, "impact", 0.08], [11.0, "swish", 0.06], [12.62, "ding", 0.08], [13.52, "ding", 0.08], [14.32, "ding", 0.08],
    [14.95, "click", 0.1], [15.2, "click", 0.1], [15.45, "click", 0.1], [15.75, "glitch", 0.08], [16.15, "swish", 0.07], [18.0, "swish", 0.07], [18.5, "8bit_coin", 0.06], [19.46, "ding", 0.08],
    [20.9, "click", 0.12], [21.1, "uplink", 0.07], [22.55, "swish", 0.06], [23.04, "click", 0.1], [23.8, "signal", 0.07], [25.68, "pop", 0.08], [26.4, "ding", 0.07],
    [27.6, "pop", 0.1], [30.18, "pop", 0.1], [31.04, "whoosh", 0.05], [33.56, "ding", 0.1], [34.05, "whoosh", 0.06], [35.7, "click", 0.06], [36.0, "click", 0.06], [36.35, "click", 0.06], [36.8, "glitch", 0.08],
    [37.7, "swish", 0.06], [42.55, "pop", 0.12], [D.duration + 1.2, "8bit_levelup", 0.08],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf * FZ})`, transformOrigin: "50% 46%" }}>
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
      <Music src="r/r21_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};