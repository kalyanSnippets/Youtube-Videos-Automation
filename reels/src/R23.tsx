import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r23_words.json";
import face from "../public/r/r23_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 23: "I built a game with Claude Code" (Awesome Game Dev Agent Skills). Same glass look as Reels 21-22, head pop-out card.
   The game is real: games/escape-room/index.html, built in three.js r187 following the repo's router, which picked
   threejs-scene-setup, threejs-materials-lighting, camera-systems, input-systems, game-ui-ux and game-feel. Footage = scripted runs of it.
   Facts checked 6 Dec 2026 on github.com/gamedev-skills/awesome-gamedev-agent-skills: 79 skills + a router, 12 engines, 13.6k stars, Apache-2.0.
   Times = seconds on the 59.7 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
const BASE = "r/r23_aroll.mp4";
const MATTE = "r/r23_matte.webm";
const OUTRO = 3.5;
const END = D.duration + OUTRO;
export const R23_FRAMES = Math.ceil(END * FPS);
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
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "14px 28px", borderRadius: 999, ...glass, color, fontFamily: INTER, fontWeight: 800, fontSize: size, transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5), whiteSpace: "nowrap" }}>{children}</div>;
};
const Title: React.FC<{ at: number; y: number; size?: number; children: React.ReactNode }> = ({ at, y, size = 96, children }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 10); if (frame < at) return null;
  return <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: size, letterSpacing: -3, lineHeight: 1.04, color: TXT, opacity: Math.min(1, k * 1.4), filter: `blur(${(1 - Math.min(1, k)) * 10}px)`, transform: `translateY(${(1 - k) * 24}px)` }}>{children}</div>;
};
const Grad: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ background: `linear-gradient(90deg, ${CY}, #A78BFA)`, WebkitBackgroundClip: "text", color: "transparent" }}>{children}</span>;
/* the pre-rendered 3D Android phone (portrait, transparent clip) showing an Instagram screen */
const Phone: React.FC<{ clip: string; x: number; y: number; w?: number; h?: number; at?: number }> = ({ clip, x, y, w = 1080, h = 1000, at = 0 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  return <Sequence from={at} layout="none"><OffthreadVideo src={staticFile(`b/r23/${clip}.webm`)} transparent muted style={{ position: "absolute", left: x, top: y, width: w, height: h }} /></Sequence>;
};
/* side labels next to the phone */
const Side: React.FC<{ items: [number, React.ReactNode, string?][]; a: number; x?: number; y?: number }> = ({ items, a, x = 40, y = 180 }) => (
  <div style={{ position: "absolute", left: x, top: y, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 22 }}>
    {items.map(([at, c, col], i) => <Tag key={i} at={L(at, a)} size={32} color={col ?? TXT}>{c}</Tag>)}
  </div>
);
/* Chrome-style browser window (light) */
const Browser: React.FC<{ x: number; y: number; w: number; h: number; url: string; at?: number; children?: React.ReactNode }> = ({ x, y, w, h, url, at = 0, children }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 8); if (frame < at) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 16, overflow: "hidden", background: "#fff", boxShadow: "0 30px 70px rgba(0,0,0,0.55)", opacity: Math.min(1, k * 1.5), transform: `scale(${0.95 + 0.05 * k})` }}>
      <div style={{ height: 40, background: "#DEE1E6", display: "flex", alignItems: "flex-end", padding: "0 12px", gap: 8 }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 99, background: c, marginBottom: 13 }} />)}
        <div style={{ marginLeft: 12, background: "#fff", borderRadius: "10px 10px 0 0", padding: "8px 18px", fontFamily: INTER, fontSize: 17, color: "#333", fontWeight: 600 }}>{url.split("/")[0]}</div>
      </div>
      <div style={{ height: 44, background: "#fff", display: "flex", alignItems: "center", padding: "0 14px", borderBottom: "1px solid #E3E3E3" }}>
        <div style={{ flex: 1, height: 32, borderRadius: 99, background: "#F1F3F4", display: "flex", alignItems: "center", padding: "0 16px", fontFamily: INTER, fontSize: 18, color: "#202124" }}>🔒 {url}</div>
      </div>
      <div style={{ position: "relative", height: h - 84, overflow: "hidden" }}>{children}</div>
    </div>
  );
};
const Cursor: React.FC<{ x: number; y: number }> = ({ x, y }) => <svg style={{ position: "absolute", left: x, top: y, filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.6))" }} width={38} height={50} viewBox="0 0 19 25"><path d="M1 1 L1 20 L6 15 L9.5 23 L12.5 21.8 L9 14 L16 14 Z" fill="#fff" stroke="#111" strokeWidth={1.4} strokeLinejoin="round" /></svg>;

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

/* ---------- Reel 23 scenes (times = seconds on the 59.7 s cut) ---------- */
const GW = 1000, GH = Math.round(1000 * 720 / 1632); // game frame inside the browser card
const Game: React.FC<{ clips: [number, number, string, number, number?][] }> = ({ clips }) => { // [a, b, src, from, zoom]
  const t = useCurrentFrame() / FPS;
  return <>{clips.map(([a, b, src, from, zoom], i) => t >= a && t < b ? (
    <div key={i} style={{ position: "absolute", inset: 0, transform: zoom ? `scale(${interpolate(t, [a, a + 0.5], [1, zoom], { ...clamp, easing: Easing.inOut(Easing.cubic) })})` : undefined, transformOrigin: "50% 4%" }}>
      <Sequence from={f(a)} layout="none"><OffthreadVideo src={staticFile(`b/r23/${src}.mp4`)} muted startFrom={Math.round(from * FPS)} style={{ position: "absolute", left: 0, top: 0, width: GW, height: GH }} /></Sequence>
    </div>) : null)}</>;
};
const GameCard: React.FC<{ clips: [number, number, string, number, number?][]; at?: number }> = ({ clips, at = 0 }) => (
  <Browser x={40} y={40} w={GW} h={GH + 84} url="the-room · three.js r187 · built by Claude Code" at={at}><Game clips={clips} /></Browser>
);
const Chip: React.FC<{ at: number; children: React.ReactNode; color?: string; size?: number }> = ({ at, children, color, size = 34 }) => <Tag at={f(at)} size={size} color={color ?? TXT}>{children}</Tag>;

const Hook: React.FC = () => (
  <>
    <Phone clip="p_hook" x={-280} y={-110} w={1640} h={1154} />
    <div style={{ position: "absolute", left: 40, top: 820 }}><Chip at={0.4}>🎮 my game idea</Chip></div>
    <div style={{ position: "absolute", right: 40, top: 820 }}><Chip at={2.9} color={CY}>🤖 Claude Code?</Chip></div>
  </>
);
const Picture: React.FC = () => { // full: inside the room
  const frame = useCurrentFrame(); const t = frame / FPS;
  const x = interpolate(t, [4.75, 8.3], [-1380, -1480]);
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <Sequence from={f(4.75)} layout="none"><OffthreadVideo src={staticFile("b/r23/game_win.mp4")} muted startFrom={0} style={{ position: "absolute", left: x, top: 0, width: 4352, height: 1920 }} /></Sequence>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.75) 100%)" }} />
      <Row y={300}><Tag at={f(6.1)} size={44}>a creepy little room</Tag></Row>
    </AbsoluteFill>
  );
};
const Elements: React.FC = () => (
  <>
    <GameCard clips={[[8.3, 10.35, "game_win", 1.1], [10.35, 11.6, "game_tour", 7.2], [11.6, 12.9, "game_tour", 8.3, 2.2]]} />
    <Row y={620} gap={14}><Chip at={9.26}>🖼 key behind the painting</Chip></Row>
    <Row y={712} gap={14}><Chip at={10.44} color="#FF9B9B">🔒 locked door</Chip><Chip at={11.64} color="#FFD76A">⏱ 60 s</Chip></Row>
  </>
);
const Task: React.FC = () => (
  <>
    <GameCard clips={[[12.85, 16.2, "game_win", 4.73], [16.2, 18.8, "game_lose", 5.4]]} />
    <Row y={620} gap={14}><Chip at={14.18} color="#7CF5C8">🗝 find the key</Chip><Chip at={14.92} color="#7CF5C8">🚪 escape</Chip></Row>
    <Row y={712}><Chip at={17.64} color="#FF6B6B" size={40}>💀 game over</Chip></Row>
  </>
);
const Simple: React.FC = () => <Row y={130}><Pill at={f(18.95)} bg={INK} color="#fff" size={48}>🤔 simple…?</Pill></Row>;
const Hard: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const items: [number, string, string][] = [[21.26, "🏃", "movement"], [22.32, "🔎", "clues"], [22.68, "💥", "collision detection"], [23.98, "⏱", "a timer"]];
  const all = interpolate(t, [24.72, 25.2], [0, 1], clamp);
  return (
    <>
      <Title at={f(21.2) + 2} y={40} size={78}>the <Grad>hard part</Grad></Title>
      <div style={{ position: "absolute", left: 140, top: 170, width: 800, borderRadius: 34, ...glass, padding: "26px 34px", display: "flex", flexDirection: "column", gap: 16 }}>
        {items.map(([a, ic, s], i) => { const k = pop(frame, f(a)); return t < a ? <div key={i} style={{ height: 96 }} /> : (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 22, height: 96, padding: "0 26px", borderRadius: 22, background: `rgba(94,231,255,${0.06 + 0.14 * all})`, border: `2px solid rgba(94,231,255,${0.25 + 0.6 * all})`, transform: `scale(${0.9 + 0.1 * k})`, opacity: Math.min(1, k * 1.5), fontFamily: INTER, fontWeight: 800, fontSize: 46, color: TXT }}>
            <span style={{ fontSize: 50 }}>{ic}</span>{s}<span style={{ marginLeft: "auto", fontSize: 40, opacity: all }}>🔗</span>
          </div>); })}
      </div>
      <Row y={760}><Tag at={f(24.72)} size={36} color="#FFD76A">…all working together 😵‍💫</Tag></Row>
    </>
  );
};
const Repo: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const stars = Math.round(interpolate(t, [27.1, 27.9], [0, 13.6], { ...clamp, easing: Easing.out(Easing.cubic) }) * 10) / 10;
  const hl = interpolate(t, [28.0, 28.3], [0, 1], clamp);
  const n = Math.round(interpolate(t, [31.68, 32.6], [0, 79], { ...clamp, easing: Easing.out(Easing.cubic) }));
  const ENG = ["Godot", "Unity", "Unreal", "Roblox", "three.js", "Phaser", "PixiJS", "Bevy", "Defold", "LÖVE", "pygame", "Ebitengine"];
  if (t < 30.5) return (
    <>
      <Browser x={40} y={40} w={1000} h={620} url="github.com/gamedev-skills/awesome-gamedev-agent-skills" at={f(26.0)}>
        <Img src={staticFile("b/r23/gh_top.png")} style={{ position: "absolute", width: 1280, left: -12, top: -20 }} />
        {hl > 0 && <div style={{ position: "absolute", left: 50, top: 168, width: 720, height: 70, borderRadius: 14, border: `5px solid ${CY}`, opacity: hl, boxShadow: `0 0 24px ${CY}` }} />}
      </Browser>
      <Row y={700} gap={14}><Chip at={27.1} color="#FFD76A">⭐ {stars.toFixed(1)}K</Chip><Chip at={27.5}>Apache-2.0 · free</Chip></Row>
    </>
  );
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 30, textAlign: "center", fontFamily: INTER, fontWeight: 900, color: TXT, opacity: fadeIn(frame, f(30.5), 6) }}>
        <div style={{ fontSize: 210, lineHeight: 1, letterSpacing: -8 }}><Grad>{n}</Grad></div>
        <div style={{ fontSize: 50, marginTop: 4 }}>game-dev skills for your AI agent</div>
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 400, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14 }}>
        {ENG.map((e, i) => <Chip key={e} at={33.86 + i * 0.06} size={34} color={e === "three.js" ? CY : TXT}>{e}</Chip>)}
      </div>
      <Row y={720}><Chip at={34.6} size={34} color="#FFD76A">12 engines</Chip></Row>
    </>
  );
};
const Clever: React.FC = () => <Row y={130}><Pill at={f(35.4)} bg={INK} color="#FFD76A" size={50}>💡 the clever part</Pill></Row>;
const SKILLS = "ai-behavior-trees-utility-ai audio-design bevy-ecs camera-systems card-game create-game-assets defold-core dialogue-systems ebitengine-game fps-shooter game-ai game-docs game-feel game-jam game-ui-ux godot-2d-movement godot-3d-essentials godot-animation godot-audio godot-csharp godot-export godot-gdscript godot-gdscript-headless-testing godot-multiplayer godot-nodes-scenes godot-physics godot-resources godot-shaders godot-signals-groups godot-tilemap godot-ui-control input-systems itch-publish level-design love2d-core performance-optimization phaser-arcade-physics phaser-core physics-tuning pixijs-rendering platformer procedural-gen prototype-fast puzzle pygame-core roblox-characters roblox-datastores roblox-luau roblox-networking roblox-physics roblox-simulator-economy roblox-studio-workflow roblox-ui roguelike rpg save-systems shader-programming steam-publish survival-crafting threejs-gltf-loading threejs-materials-lighting threejs-scene-setup tower-defense unity-animation unity-build-pipeline unity-build-size unity-csharp-scripting unity-input-system unity-navmesh unity-physics unity-scriptableobjects unity-tilemap-2d unreal-behavior-trees unreal-blueprints unreal-cpp-gameplay unreal-enhanced-input unreal-niagara unreal-packaging visual-novel".split(" ");
const Scroll: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const y = interpolate(t, [37.3, 40.6], [0, -(SKILLS.length * 52 - 560)], { ...clamp, easing: Easing.inOut(Easing.quad) });
  return (
    <>
      <div style={{ position: "absolute", left: 120, top: 40, width: 840, height: 640, borderRadius: 30, overflow: "hidden", background: "#0C1020", border: "1.5px solid rgba(255,255,255,0.2)", opacity: fadeIn(frame, f(37.1) + 2, 6) }}>
        <MacBar title="skills/  ·  79 folders" />
        <div style={{ position: "absolute", left: 30, right: 30, top: 70 + y, fontFamily: MONO, fontSize: 32, lineHeight: "52px", color: "#C9D3E8", filter: `blur(${Math.min(3, Math.abs(interpolate(t, [37.6, 38.5, 39.8, 40.5], [0, 3, 3, 0], clamp)))}px)` }}>
          {SKILLS.map((s, i) => <div key={s}>📁 {s}</div>)}
        </div>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, #0C1020 0%, transparent 20%, transparent 80%, #0C1020 100%)", pointerEvents: "none" }} />
      </div>
      <Row y={730}><Tag at={f(39.2)} size={40}>which one?? 🤯</Tag></Row>
    </>
  );
};
const PICKS = ["threejs-scene-setup", "threejs-materials-lighting", "camera-systems", "input-systems", "game-ui-ux", "game-feel"];
const Router: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const glow = interpolate(t, [43.9, 44.3], [0, 1], clamp);
  const line = (x1: number, y1: number, x2: number, y2: number, at: number) => { const k = interpolate(t, [at, at + 0.3], [0, 1], clamp); return <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * k} y2={y1 + (y2 - y1) * k} stroke={CY} strokeWidth={5} strokeLinecap="round" opacity={0.8} />; };
  return (
    <>
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={1080} height={1000}>
        {line(290, 140, 540, 250, 42.3)}{line(790, 140, 540, 250, 43.42)}
        {PICKS.map((_, i) => <React.Fragment key={i}>{line(540, 380, i % 2 ? 790 : 290, 470 + Math.floor(i / 2) * 100, 44.26 + i * 0.08)}</React.Fragment>)}
      </svg>
      <div style={{ position: "absolute", left: 40, top: 80, width: 500, display: "flex", justifyContent: "center" }}><Chip at={42.1} color={CY}>🎮 engine: three.js</Chip></div>
      <div style={{ position: "absolute", left: 540, top: 80, width: 500, display: "flex", justifyContent: "center" }}><Chip at={43.2} color="#FFD76A">🚪 first-person escape room</Chip></div>
      <div style={{ position: "absolute", left: 340, top: 250, width: 400, height: 130, borderRadius: 30, ...glass, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 56, color: TXT, opacity: fadeIn(frame, f(40.9), 6), boxShadow: `0 0 ${60 * glow}px rgba(94,231,255,${0.7 * glow}), inset 0 1px 0 rgba(255,255,255,0.35)` }}>🧭 router</div>
      {PICKS.map((p, i) => <div key={p} style={{ position: "absolute", left: i % 2 ? 560 : 60, top: 440 + Math.floor(i / 2) * 100, width: 460, display: "flex", justifyContent: "center" }}><Chip at={44.26 + i * 0.12} size={28} color="#7CF5C8">✓ {p}</Chip></div>)}
    </>
  );
};
const TERM: [number, string, string?][] = [
  [46.25, "> build a 60-second first-person escape room in three.js", "#fff"],
  [46.8, "● router → 6 skills"],
  [47.15, "  Read skills/web-engines/threejs-scene-setup/SKILL.md", "#8C919C"],
  [47.45, "✓ scene, camera, renderer, Timer loop", "#7CF5C8"],
  [47.7, "✓ flickering bulb + shadows", "#7CF5C8"],
  [47.95, "✓ WASD + mouse look + collisions", "#7CF5C8"],
  [48.2, "✓ painting → key → door → 60 s timer", "#7CF5C8"],
];
const Road: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  if (t < 48.6) return (
    <div style={{ position: "absolute", left: 40, top: 60, width: 1000, height: 640, borderRadius: 26, overflow: "hidden", background: "#0D0F14", border: "1.5px solid rgba(255,255,255,0.18)", boxShadow: "0 30px 70px rgba(0,0,0,0.55)", opacity: fadeIn(frame, f(46.1) + 2, 5) }}>
      <MacBar title="claude — the-room" />
      <div style={{ padding: "26px 30px", fontFamily: MONO, fontSize: 30, lineHeight: 1.65 }}>
        {TERM.map(([a, s, c], i) => t >= a ? <div key={i} style={{ color: c ?? CY, whiteSpace: "nowrap" }}>{i === 0 ? s.slice(0, Math.max(0, Math.floor((t - a) * 70))) : s}</div> : null)}
      </div>
    </div>
  );
  return (
    <>
      <Phone clip="p_road" x={-280} y={-130} w={1640} h={1154} at={f(48.6)} />
      <Row y={700}><Tag at={f(48.9)} size={36} color={CY}>🗺 a roadmap → a working game</Tag></Row>
    </>
  );
};
const Cta: React.FC = () => (
  <>
    <Title at={f(53.1)} y={40} size={92}>comment <Grad>GAME</Grad></Title>
    <div style={{ position: "absolute", left: 90, right: 90, top: 210, display: "flex", flexDirection: "column", gap: 20, alignItems: "center" }}>
      <Tag at={f(52.6)} size={44}>📦 the GitHub repo</Tag>
      <Tag at={f(55.4)} size={44} color="#FFD76A">🎮 play my escape room</Tag>
      <Tag at={f(56.0)} size={44} color={CY}>📝 my exact prompt</Tag>
    </div>
  </>
);
const Follow: React.FC = () => {
  return (
    <>
      <Title at={f(56.8)} y={90} size={96}>AI with Kalyan</Title>
      <Row y={260}><div style={{ position: "relative" }}><FollowBtn tap={f(57.1)} /></div></Row>
      <Title at={f(58.2)} y={470} size={60}><Grad>genuinely useful<br />GitHub finds</Grad></Title>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 14, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Phone clip="p_outro" x={-280} y={-100} w={1640} h={1154} at={0} />
        <Row y={860}><Tag at={2} color="#FFD76A">⛏ GITHUB GOLDMINE</Tag></Row>
        <Title at={6} y={960} size={120}><Grad>The Room</Grad></Title>
        <Row y={1140}><Tag at={10} size={44}>💬 comment GAME</Tag></Row>
        <Row y={1260}><div style={{ position: "relative" }}><FollowBtn tap={f(1.2)} size={52} /></div></Row>
        <Row y={1420}><Tag at={16} size={30}>🎮 play it + repo · aiwithkalyan.com</Tag></Row>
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
const CUTS: Cut[] = [];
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
const AI: AiClip[] = [ // Higgsfield photoreal clip (seedance 2.5, 720p, 4 s)
  { a: 19.84, b: 21.2, src: "b/r23/ai_dev.mp4", from: 0.3, tag: "😩 movement? collisions? a timer?" },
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
  { a: 0, b: 4.75, kind: "split", C: Hook },
  { a: 4.75, b: 8.3, kind: "full", C: Picture },
  { a: 8.3, b: 12.85, kind: "split", C: Elements },
  { a: 12.85, b: 18.8, kind: "split", C: Task },
  { a: 18.8, b: 19.84, kind: "face", C: Simple },
  { a: 19.84, b: 26.0, kind: "split", C: Hard },
  { a: 26.0, b: 35.1, kind: "split", C: Repo },
  { a: 35.1, b: 37.1, kind: "face", C: Clever },
  { a: 37.1, b: 40.85, kind: "split", C: Scroll },
  { a: 40.85, b: 46.1, kind: "split", C: Router },
  { a: 46.1, b: 51.5, kind: "split", C: Road },
  { a: 51.5, b: 56.7, kind: "split", C: Cta },
  { a: 56.7, b: D.duration, kind: "split", C: Follow },
  { a: D.duration, b: END, kind: "full", C: Outro },
];
/* scenes inside the cut use absolute time; the outro counts from its own start */
const Abs: React.FC<{ s: Seg }> = ({ s }) => s.C ? (s.a < D.duration ? <Sequence from={-f(s.a)} layout="none"><s.C /></Sequence> : <s.C />) : null;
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
  const k = 1; void prev;
  const z = 1;
  const off = f(s.a);
  return (
    <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
      {s.kind === "split" ? <SplitShot offset={off}><Abs s={s} /></SplitShot> : <Abs s={s} />}
    </AbsoluteFill>
  );
};

/* captions: bold white word chunks over the chest (face/split), a black pill on full graphics */
const chunks = chunkWords(D.words, 3, 16);
const KEY = /^(Claude|Code|game|GAME|key|painting|door|60|timer|GitHub|79|12|router|roadmap|escape|over|Awesome|Game|Dev|Agent|Skills|engines?)/;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= D.duration) return null;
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

export const Reel23: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    [0.05, "whoosh", 0.06], [0.4, "pop", 0.07], [2.9, "ding", 0.06], [4.75, "whoosh", 0.06], [6.1, "pop", 0.07], [8.3, "swish", 0.06],
    [9.26, "pop", 0.08], [10.44, "glitch", 0.06], [11.64, "click", 0.08], [12.85, "swish", 0.05], [14.18, "8bit_coin", 0.06], [14.92, "ding", 0.07],
    [16.9, "click", 0.06], [17.64, "impact", 0.07], [18.8, "swish", 0.05], [19.84, "whoosh", 0.05], [21.26, "pop", 0.07], [22.32, "pop", 0.07],
    [22.68, "pop", 0.07], [23.98, "pop", 0.07], [24.72, "glitch", 0.05], [26.0, "swish", 0.06], [27.1, "8bit_coin", 0.05], [28.0, "ding", 0.07],
    [30.5, "whoosh", 0.05], [31.68, "pop", 0.08], [33.86, "swish", 0.05], [35.1, "swish", 0.05], [35.4, "pop", 0.08], [37.1, "swish", 0.05],
    [39.2, "pop", 0.07], [40.85, "swish", 0.05], [42.1, "pop", 0.07], [43.2, "pop", 0.07], [44.26, "ding", 0.08], [46.1, "swish", 0.05],
    [47.45, "click", 0.04], [47.7, "click", 0.04], [47.95, "click", 0.04], [48.2, "click", 0.04], [48.6, "whoosh", 0.06], [51.5, "swish", 0.05],
    [52.6, "pop", 0.07], [53.1, "ding", 0.08], [55.4, "pop", 0.07], [56.0, "pop", 0.07], [56.7, "swish", 0.05], [57.1, "pop", 0.1],
    [D.duration + 1.2, "8bit_levelup", 0.08],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf * FZ})`, transformOrigin: "50% 46%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((s, i) => (s.kind === "face" && !s.C ? null : (
        <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
          {s.kind === "face" ? <Abs s={s} /> : <Shot s={s} prev={SEGS[i - 1]} />}
        </Sequence>
      )))}
      {CUTS.map((c, i) => <Sequence key={`c${i}`} from={f(c.a)} durationInFrames={f(c.b) - f(c.a)}><CutShot c={c} /></Sequence>)}
      {AI.map((c, i) => <Sequence key={`ai${i}`} from={f(c.a)} durationInFrames={f(c.b) - f(c.a)}><AiShot c={c} /></Sequence>)}
      <Captions />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r23_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};