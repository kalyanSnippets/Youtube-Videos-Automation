import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r20_words.json";
import face from "../public/r/r20_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 20: Kimi Agent Swarm (AI with Kalyan). Style: dark tech keynote -- near-black stage with a hairline grid, one electric-violet
   accent, giant scrambling numbers, light sweeps, snap-to-grid motion; speaker in a minimal dark card with the head popping out.
   Facts checked 2 Dec 2026 on kimi.com/en/help/agent/agent-swarm: up to 300 sub-agents, 4,000+ tool calls, currently powered by Kimi K3.
   Times = seconds on the 45.2 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
const BASE = "r/r20fx_aroll.mp4";
const MATTE = "r/r20_matte.webm";
const OUTRO = 3.5;
const END = D.duration + OUTRO;
export const R20_FRAMES = Math.ceil(END * FPS);
const VIO = "#A78BFA"; const CREAM = "#07060B", INK = "#0B0814", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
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
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 30%, #1A1430 0%, #07060B 72%)" }}>
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(167,139,250,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(167,139,250,0.07) 1px, transparent 1px)", backgroundSize: "90px 90px", backgroundPosition: `0 ${frame * 0.3}px` }} />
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
/* ---------- beats: dark tech keynote, one violet accent (top area is 0..~990 in split shots) ---------- */
const useAbs = (a: number) => useCurrentFrame() / FPS + a;
const rnd = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
const PANEL = "rgba(20,16,32,0.92)", LINE = "rgba(167,139,250,0.28)", DIM = "#8A84A3", TXT = "#EDEAF7";
const Panel: React.FC<{ x: number; y: number; w: number; h: number; at?: number; glow?: boolean; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, w, h, at = 0, glow, children, style }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 8); if (frame < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 26, background: PANEL, border: `1.5px solid ${glow ? VIO : LINE}`, boxShadow: glow ? `0 0 60px ${VIO}55` : "0 30px 60px rgba(0,0,0,0.45)", opacity: Math.min(1, k * 1.5), transform: `scale(${0.94 + 0.06 * k})`, overflow: "hidden", ...style }}>{children}</div>;
};
const Label: React.FC<{ at: number; y: number; children: React.ReactNode; size?: number; color?: string }> = ({ at, y, children, size = 30, color = DIM }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  return <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: 4, textTransform: "uppercase", color, opacity: fadeIn(frame, at, 8) }}>{children}</div>;
};
/* light sweep across a big title */
const Sweep: React.FC<{ at: number; y: number; h: number }> = ({ at, y, h }) => {
  const frame = useCurrentFrame(); const u = (frame - at) / 18; if (u < 0 || u > 1) return null;
  return <div style={{ position: "absolute", top: y, height: h, left: -300 + u * 1700, width: 220, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.10), transparent)", transform: "skewX(-20deg)" }} />;
};

const Hook: React.FC = () => { // full: "Up to 300 AI agents working on one task"
  const frame = useCurrentFrame(); const t = frame / FPS;
  const lock = 0.75; const scr = t < lock;
  const digits = scr ? [0, 1, 2].map((i) => Math.floor(rnd(frame * 3 + i) * 10)).join("") : "300";
  const gather = interpolate(t, [0.3, 1.6], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const toTask = interpolate(t, [2.3, 2.9], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <Stage>
      {Array.from({ length: 300 }, (_, i) => {
        const sx = rnd(i) * 1080, sy = rnd(i + 999) * 1920;
        const ang = rnd(i + 77) * Math.PI * 2, rad = 300 + rnd(i + 55) * 170;
        const ox = 540 + Math.cos(ang + t * 0.6) * rad, oy = 640 + Math.sin(ang + t * 0.6) * rad * 0.8;
        const x0 = sx + (ox - sx) * gather, y0 = sy + (oy - sy) * gather;
        const x = x0 + (540 - x0) * toTask, y = y0 + (1230 - y0) * toTask;
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(frame / 7 + i));
        return <div key={i} style={{ position: "absolute", left: x - 5, top: y - 5, width: 10, height: 10, borderRadius: 99, background: i % 9 === 0 ? "#fff" : VIO, opacity: tw * (1 - toTask * 0.3), boxShadow: `0 0 12px ${VIO}` }} />;
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: 450, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 340, letterSpacing: -16, color: scr ? "#5B5470" : "#fff", textShadow: scr ? undefined : `0 0 80px ${VIO}AA`, transform: `scale(${scr ? 1 : 1 + 0.06 * (1 - pop(frame, f(lock), 8))})` }}>{digits}</div>
      <Sweep at={f(lock)} y={470} h={340} />
      <Label at={f(1.0)} y={860} size={40} color={VIO}>AI agents</Label>
      <Row y={1170}><Pill at={f(2.25)} bg={VIO} color="#0B0814" size={46}>🎯 one task</Pill></Row>
    </Stage>
  );
};
const Ridic: React.FC = () => <Row y={210}><Pill at={L(3.5, 3.1)} bg="rgba(20,16,32,0.9)" color="#fff" size={52}>ridiculous? 🤯</Pill></Row>;

const TOOLS = ["🦙", "🧠", "🎨", "🗣️", "📝", "🔍", "🎬", "🤖", "📊", "🧩", "🎵", "📷", "💬", "⚙️", "🧪", "📚", "🛰️", "🖥️", "🔊", "✂️"];
const Tiles: React.FC = () => { // "think about this… compare 20 open-source AI tools that run on Windows"
  const a = 4.75; const frame = useCurrentFrame();
  const shown = Math.round(interpolate(frame, [L(6.86, a), L(8.0, a)], [0, 20], clamp));
  return (
    <>
      {frame < L(6.5, a) && <Serif at={L(4.85, a)} y={300} size={92} color="#fff">think about this…</Serif>}
      {frame >= L(6.5, a) && <Serif at={L(6.5, a)} y={50} size={72} color="#fff">compare <span style={{ color: VIO }}>20</span> AI tools</Serif>}
      {Array.from({ length: shown }, (_, i) => {
        const c = i % 5, r = Math.floor(i / 5); const at = L(6.86, a) + i * (L(8.0, a) - L(6.86, a)) / 20;
        return (
          <Panel key={i} x={95 + c * 182} y={170 + r * 140} w={162} h={120} at={at}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 4 }}>
              <div style={{ fontSize: 46 }}>{TOOLS[i]}</div>
              <div style={{ fontFamily: MONO, fontSize: 20, color: DIM }}>tool {String(i + 1).padStart(2, "0")}</div>
            </div>
          </Panel>
        );
      })}
      <Row y={760}><Pill at={L(8.94, a)} bg="rgba(20,16,32,0.92)" color="#fff">🪟 runs on Windows · open source</Pill></Row>
    </>
  );
};

const COLS: [string, number][] = [["GitHub link", 9.86], ["What it does", 10.54], ["Runs locally?", 12.16], ["Hardware", 13.32]];
const Sheet: React.FC = () => { // the four columns he asks for, all in one spreadsheet
  const a = 9.4; const t = useAbs(a); const frame = useCurrentFrame();
  return (
    <>
      <Panel x={60} y={70} w={960} h={700} at={0}>
        <div style={{ height: 56, display: "flex", alignItems: "center", padding: "0 24px", fontFamily: MONO, fontSize: 24, color: DIM, borderBottom: `1px solid ${LINE}` }}>📊 ai_tools_windows.xlsx</div>
        <div style={{ display: "flex", borderBottom: `1px solid ${LINE}` }}>
          <div style={{ width: 110, padding: "18px 0", textAlign: "center", fontFamily: MONO, fontSize: 24, color: DIM }}>tool</div>
          {COLS.map(([c, at], i) => (
            <div key={i} style={{ width: 212, padding: "18px 10px", fontFamily: INTER, fontWeight: 800, fontSize: 27, color: t >= at ? "#0B0814" : "transparent", background: t >= at ? VIO : "transparent", borderLeft: `1px solid ${LINE}`, transform: `translateY(${t >= at ? (1 - pop(frame, L(at, a), 8)) * -20 : 0}px)` }}>{c}</div>
          ))}
        </div>
        {Array.from({ length: 9 }, (_, r) => (
          <div key={r} style={{ display: "flex", height: 62, borderBottom: `1px solid ${LINE}` }}>
            <div style={{ width: 110, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30 }}>{TOOLS[r]}</div>
            {COLS.map((_, i) => <div key={i} style={{ width: 212, borderLeft: `1px solid ${LINE}`, display: "flex", alignItems: "center", padding: "0 14px" }}><div style={{ width: 40 + rnd(r * 4 + i) * 110, height: 12, borderRadius: 6, background: "rgba(255,255,255,0.06)" }} /></div>)}
          </div>
        ))}
      </Panel>
      <Row y={800}><Pill at={L(14.84, a)} bg={VIO} color="#0B0814">all in one spreadsheet</Pill></Row>
    </>
  );
};

const Tabs: React.FC = () => { // "doing that properly, that's a lot of tabs"
  const a = 15.3; const frame = useCurrentFrame(); const t = useAbs(a);
  const n = Math.round(interpolate(t, [15.4, 16.9], [3, 147], { ...clamp, easing: Easing.in(Easing.cubic) }));
  const wins = Math.min(12, Math.round(interpolate(t, [15.4, 16.6], [1, 12], clamp)));
  return (
    <>
      {Array.from({ length: wins }, (_, i) => (
        <Panel key={i} x={90 + i * 34} y={120 + i * 40} w={720} h={430} at={0} style={{ background: "#16121F" }}>
          <div style={{ height: 46, display: "flex", gap: 4, padding: "8px 10px 0", background: "#100D18" }}>
            {Array.from({ length: 7 }, (_, j) => <div key={j} style={{ flex: 1, borderRadius: "8px 8px 0 0", background: j === 0 ? "#2A2338" : "#1C1727", fontFamily: MONO, fontSize: 14, color: DIM, padding: "8px 6px", overflow: "hidden", whiteSpace: "nowrap" }}>github.com/…</div>)}
          </div>
          <div style={{ padding: 24 }}>{[0, 1, 2, 3].map((k) => <div key={k} style={{ height: 14, width: `${50 + rnd(i * 5 + k) * 45}%`, borderRadius: 7, background: "rgba(255,255,255,0.07)", marginTop: 18 }} />)}</div>
        </Panel>
      ))}
      <Row y={720}><Pill at={0} bg="#E5484D" color="#fff" size={44}>🗂️ {n} tabs open</Pill></Row>
    </>
  );
};

const Page: React.FC = () => { // full: the real Kimi help page
  const a = 17.7; const frame = useCurrentFrame();
  return (
    <Stage>
      <Serif at={L(18.86, a)} y={110} size={100} color="#fff">Agent <span style={{ color: VIO }}>Swarm</span></Serif>
      <Sweep at={L(19.2, a)} y={110} h={110} />
      <Panel x={110} y={270} w={860} h={1060} at={2} glow>
        <div style={{ height: 54, display: "flex", alignItems: "center", gap: 12, padding: "0 22px", background: "#100D18", borderBottom: `1px solid ${LINE}` }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 15, height: 15, borderRadius: 99, background: c }} />)}
          <div style={{ marginLeft: 10, fontFamily: MONO, fontSize: 22, color: DIM }}>kimi.com/help · Agent Swarm</div>
        </div>
        <OffthreadVideo src={staticFile("b/r20/kimi_page.mp4")} muted startFrom={f(1.2)} style={{ width: 860, height: 1720, objectFit: "cover", objectPosition: "50% 0%" }} />
      </Panel>
      <Row y={1370}><Pill at={L(20.5, a)} bg={VIO} color="#0B0814" size={40}>⚡ powered by Kimi K3</Pill></Row>
      <Row y={1470}><Pill at={L(20.9, a)} bg="rgba(20,16,32,0.92)" color={DIM} size={26}>beta · availability depends on your Kimi plan</Pill></Row>
      {frame < 0 && null}
    </Stage>
  );
};

const GROUPS = ["search", "read", "compare", "write"];
const Swarm: React.FC = () => { // "coordinate up to 300 sub-agents working on different parts in parallel"
  const a = 21.2; const frame = useCurrentFrame(); const t = useAbs(a);
  const fly = interpolate(t, [22.4, 23.6], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const n = Math.round(300 * fly); const grp = t >= 24.6;
  return (
    <>
      <Panel x={330} y={60} w={420} h={110} at={0} glow>
        <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 44, color: "#fff" }}>🎯 one big job</div>
      </Panel>
      {Array.from({ length: 300 }, (_, i) => {
        const c = i % 25, r = Math.floor(i / 25);
        const g = Math.floor(c / 6.25);
        const tx = 115 + c * 35.5 + g * 6, ty = 230 + r * 34;
        const d = Math.min(1, Math.max(0, fly * 1.6 - rnd(i) * 0.6));
        const x = 540 + (tx - 540) * d, y = 115 + (ty - 115) * d;
        const pulse = 0.5 + 0.5 * Math.abs(Math.sin(frame / 6 + c * 0.4 + r * 0.2));
        return d > 0 ? <div key={i} style={{ position: "absolute", left: x - 7, top: y - 7, width: 14, height: 14, borderRadius: 4, background: grp ? ["#A78BFA", "#7DD3FC", "#F9A8D4", "#FDE68A"][g] : VIO, opacity: grp ? pulse : 0.9, boxShadow: `0 0 10px ${VIO}88` }} /> : null;
      })}
      {grp && GROUPS.map((g, i) => <div key={g} style={{ position: "absolute", left: 115 + i * 228, top: 640, width: 210, textAlign: "center", fontFamily: MONO, fontWeight: 700, fontSize: 24, color: ["#A78BFA", "#7DD3FC", "#F9A8D4", "#FDE68A"][i], opacity: fadeIn(frame, L(24.6, a) + i * 3) }}>{g}</div>)}
      <Row y={690}><Pill at={L(22.5, a)} bg="rgba(20,16,32,0.92)" color="#fff" size={42}>sub-agents: <span style={{ color: VIO, minWidth: 90, display: "inline-block" }}>{n}</span></Pill></Row>
    </>
  );
};

const Manual: React.FC = () => { // "you don't have to sit there creating every single worker yourself"
  const a = 26.1; const frame = useCurrentFrame(); const t = useAbs(a);
  const clicks = [26.4, 26.8, 27.15, 27.5, 27.85, 28.15];
  const made = clicks.filter((c) => t >= c).length;
  const cross = interpolate(t, [28.45, 28.75], [0, 1], clamp);
  return (
    <>
      <Panel x={120} y={80} w={840} h={620} at={0}>
        <div style={{ padding: 30 }}>
          <div style={{ display: "inline-block", padding: "16px 30px", borderRadius: 16, background: VIO, color: "#0B0814", fontFamily: INTER, fontWeight: 900, fontSize: 36, transform: `scale(${clicks.some((c) => t >= c && t < c + 0.12) ? 0.92 : 1})` }}>+ Add agent</div>
          <div style={{ marginTop: 24, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            {Array.from({ length: made }, (_, i) => <div key={i} style={{ padding: "16px 20px", borderRadius: 14, background: "#1C1727", border: `1px solid ${LINE}`, fontFamily: MONO, fontSize: 24, color: TXT, transform: `scale(${pop(frame, L(clicks[i], a), 6)})` }}>🤖 worker_{i + 1} · role? prompt?</div>)}
          </div>
        </div>
      </Panel>
      {t < 28.4 && <div style={{ position: "absolute", left: 330 + (t * 40 % 2), top: 150, fontSize: 64 }}>👆</div>}
      {cross > 0 && <svg style={{ position: "absolute", left: 120, top: 80 }} width={840} height={620}><line x1={60} y1={60} x2={60 + 720 * cross} y2={60 + 500 * cross} stroke="#E5484D" strokeWidth={22} strokeLinecap="round" /><line x1={780} y1={60} x2={780 - 720 * cross} y2={60 + 500 * cross} stroke="#E5484D" strokeWidth={22} strokeLinecap="round" /></svg>}
      <Row y={740}><Pill at={L(28.5, a)} bg="rgba(20,16,32,0.92)" color="#fff">no manual setup needed</Pill></Row>
    </>
  );
};

const Goal: React.FC = () => { // "you just describe the goal… divide the research and bring the results together"
  const a = 29.1; const frame = useCurrentFrame(); const t = useAbs(a);
  const tasks = ["links", "features", "local?", "hardware", "licence", "OS"];
  const fan = interpolate(t, [31.4, 32.0], [0, 1], clamp);
  const filled = Math.round(interpolate(t, [33.1, 34.0], [0, 4], clamp));
  return (
    <>
      <Panel x={70} y={60} w={940} h={150} at={0} glow>
        <div style={{ padding: "22px 30px", fontFamily: MONO, fontSize: 28, color: TXT, lineHeight: 1.45 }}>
          <span style={{ color: VIO }}>goal ›</span> <Typewriter text="Compare 20 open-source AI tools for Windows. Put it all in one spreadsheet." delay={L(29.6, a)} cps={34} caretColor={VIO} />
        </div>
      </Panel>
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={1080} height={1000}>
        {tasks.map((_, i) => <line key={i} x1={540} y1={210} x2={540 + (110 + i * 172 - 540) * fan} y2={210 + 110 * fan} stroke={VIO} strokeOpacity={0.6} strokeWidth={3} />)}
      </svg>
      {tasks.map((k, i) => t >= 31.5 + i * 0.08 ? (
        <div key={k} style={{ position: "absolute", left: 50 + i * 172, top: 320, width: 150, padding: "12px 0", textAlign: "center", borderRadius: 14, background: "#1C1727", border: `1.5px solid ${VIO}`, fontFamily: MONO, fontSize: 21, color: TXT, transform: `scale(${pop(frame, L(31.5 + i * 0.08, a), 6)})` }}>🤖 {t >= 32.06 ? k : "agent"}</div>
      ) : null)}
      {t >= 32.8 && (
        <Panel x={170} y={410} w={740} h={268} at={L(32.8, a)}>
          {Array.from({ length: 4 }, (_, r) => (
            <div key={r} style={{ display: "flex", alignItems: "center", height: 66, borderBottom: `1px solid ${LINE}`, padding: "0 20px", gap: 18, fontFamily: MONO, fontSize: 24, color: r < filled ? TXT : "transparent" }}>
              <span style={{ fontSize: 30 }}>{TOOLS[r]}</span><span>github.com/…</span><span style={{ color: "#7DD3FC" }}>{r % 2 ? "✓ local" : "✓ local"}</span><span style={{ color: DIM }}>{["8 GB", "16 GB", "4 GB", "GPU", "8 GB"][r]}</span>{r < filled && <span style={{ marginLeft: "auto", color: VIO }}>✓</span>}
            </div>
          ))}
        </Panel>
      )}
      <Row y={700}><Pill at={L(33.1, a)} bg={VIO} color="#0B0814">results merged into one sheet</Pill></Row>
    </>
  );
};
const CheckSrc: React.FC = () => <Row y={210}><Pill at={L(35.9, 34.3)} bg="rgba(20,16,32,0.92)" color="#fff" size={50}>🔗 check the source links</Pill></Row>;

const FollowBtn: React.FC<{ tap: number; size?: number }> = ({ tap, size = 60 }) => {
  const frame = useCurrentFrame(); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      <div style={{ display: "inline-flex", transform: `scale(${press})` }}>
        <div style={{ padding: `${size * 0.35}px ${size * 0.9}px`, borderRadius: 999, background: on ? "#14101F" : VIO, color: on ? VIO : "#0B0814", fontFamily: INTER, fontWeight: 900, fontSize: size, boxShadow: `0 0 34px ${VIO}66`, border: `3px solid ${VIO}` }}>{on ? "✓ Following" : "Follow"}</div>
      </div>
      <div style={{ position: "absolute", right: -40, top: interpolate(frame, [0, tap], [120, 30], clamp), fontSize: size * 1.1, opacity: frame < tap + 20 ? 1 : 0 }}>👆</div>
    </>
  );
};
const Follow: React.FC = () => {
  const a = 41.4;
  return (
    <>
      <Serif at={2} y={90} size={96} color="#fff">AI with Kalyan</Serif>
      <Row y={260}><div style={{ position: "relative" }}><FollowBtn tap={L(41.9, a)} /></div></Row>
      <Serif at={L(42.8, a)} y={480} size={58} color={VIO}>practical ways to use AI agents</Serif>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 14, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={500}><Pill at={2} bg="rgba(20,16,32,0.92)" color={VIO}>⚡ AI WITH KALYAN</Pill></Row>
        <Serif at={6} y={600} size={100} color="#fff">Kimi Agent <span style={{ color: VIO }}>Swarm</span></Serif>
        <Row y={780}><Pill at={10} bg={VIO} color="#0B0814" size={44}>💬 comment KIMI</Pill></Row>
        <Row y={890}><div style={{ position: "relative" }}><FollowBtn tap={f(1.2)} size={52} /></div></Row>
        <Row y={1050}><Pill at={16} bg="rgba(20,16,32,0.92)" color={TXT} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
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
  { a: 4.0, b: 4.75, src: "b/r20/mx43832.mp4", from: 0.2, land: true },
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
const OPEN_END = 0; // the AI shot now lands on the "tokens wasted" line, not the opening
type AiClip = { a: number; b: number; src: string; from: number; tag?: string };
const AI: AiClip[] = [ // Higgsfield clips: 28 + 10 + 10 = 48 credits
  { a: 16.3, b: 17.95, src: "b/r20/ai_hero.mp4", from: 1.4, tag: "🗂️ a LOT of tabs" },
  { a: 24.9, b: 26.1, src: "b/r20/ai_conductor.mp4", from: 1.2, tag: "🎼 all working in parallel" },
  { a: 34.3, b: 35.8, src: "b/r20/ai_check.mp4", from: 2.3, tag: "🔗 check the sources" },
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
  { a: 0, b: 3.1, kind: "full", C: Hook },
  { a: 3.1, b: 4.75, kind: "face", C: Ridic },
  { a: 4.75, b: 9.4, kind: "split", C: Tiles },
  { a: 9.4, b: 15.3, kind: "split", C: Sheet },
  { a: 15.3, b: 17.7, kind: "split", C: Tabs },
  { a: 17.7, b: 21.2, kind: "full", C: Page },
  { a: 21.2, b: 26.1, kind: "split", C: Swarm },
  { a: 26.1, b: 29.1, kind: "split", C: Manual },
  { a: 29.1, b: 34.3, kind: "split", C: Goal },
  { a: 34.3, b: 37.7, kind: "face", C: CheckSrc },
  { a: 37.7, b: 41.4, kind: "face" },
  { a: 41.4, b: D.duration, kind: "split", C: Follow },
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
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", boxShadow: "0 0 60px rgba(167,139,250,0.25)", border: "1.5px solid rgba(167,139,250,0.5)", background: "#000" }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
      </div>
      {/* the pop-out: the cut-out person, only above the card edge */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 2, overflow: "hidden", filter: "drop-shadow(0 0 18px rgba(167,139,250,0.35))" }}>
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
const KEY = /^(300|Kimi|KIMI|Agent|Swarm|K3|spreadsheet|GitHub|tabs|sub|goal|parallel|source|ridiculous)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 37.75 && t < 41.4) || t >= D.duration) return null;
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

export const Reel20: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    [0.05, "blip", 0.1], [0.75, "impact", 0.08], [1.0, "swish", 0.06], [2.25, "pop", 0.1], [2.5, "whoosh", 0.05], [3.1, "swish", 0.06],
    [3.5, "pop", 0.1], [4.0, "whoosh", 0.06], [4.85, "swish", 0.06], [6.5, "ding", 0.07], [6.9, "typing", 0.08], [8.94, "pop", 0.1],
    [9.86, "click", 0.1], [10.54, "click", 0.1], [12.16, "click", 0.1], [13.32, "click", 0.1], [14.84, "ding", 0.08], [15.4, "typing", 0.1],
    [16.3, "impact", 0.08], [17.7, "swish", 0.07], [19.2, "ding", 0.08], [20.5, "pop", 0.1], [22.4, "uplink", 0.08], [24.6, "blip", 0.08],
    [24.9, "whoosh", 0.06], [26.4, "click", 0.1], [26.8, "click", 0.1], [27.15, "click", 0.1], [27.5, "click", 0.1], [27.85, "click", 0.1],
    [28.45, "glitch", 0.08], [29.6, "typing", 0.12], [31.5, "signal", 0.07], [33.1, "ding", 0.08], [34.3, "whoosh", 0.06], [35.9, "pop", 0.1],
    [41.9, "pop", 0.12], [D.duration + 1.2, "8bit_levelup", 0.08],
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
      <Music src="r/r20_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};