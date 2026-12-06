import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r22_words.json";
import face from "../public/r/r22_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 22: OpenReply (AI with Kalyan, GitHub Goldmine). Same glass product-film look as Reel 21: deep navy stage, frosted cards,
   a 3D Android phone (portrait) showing a faithful Instagram recreation, real GitHub + openreply.dev screenshots, cyan-violet accent,
   speaker in a glass card with a clean head pop-out, hard cuts. Facts checked 6 Dec 2026 on github.com/diwenne/openreply and openreply.dev:
   3.7k stars, MIT, self-hosted, official Meta private-reply API (never asks for an Instagram password), optional public reply,
   tracked links with clicks/CTR per campaign. Times = seconds on the 50.4 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
const BASE = "r/r22fx_aroll.mp4";
const MATTE = "r/r22_matte.webm";
const OUTRO = 3.5;
const END = D.duration + OUTRO;
export const R22_FRAMES = Math.ceil(END * FPS);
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
const Phone: React.FC<{ clip: string; x: number; y: number; w?: number; h?: number; at?: number }> = ({ clip, x, y, w = 1000, h = 907, at = 0 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  return <Sequence from={at} layout="none"><OffthreadVideo src={staticFile(`b/r22/${clip}.webm`)} transparent muted style={{ position: "absolute", left: x, top: y, width: w, height: h }} /></Sequence>;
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

const Hook: React.FC = () => { // "you know those reels where someone says..."
  const a = 0;
  return (
    <>
      <Phone clip="p_reel" x={180} y={-40} at={0} />
      <Side a={a} y={260} items={[[0.6, "📱 those reels…"], [1.9, "💬 \"comment a word\"", CY]]} />
    </>
  );
};
const Covers: React.FC = () => { // "in all my videos... comment PHOTO and I'll send you the guide" — Kalyan's real covers
  const a = 3.2; const frame = useCurrentFrame();
  const cov: [string, number, number][] = [["cov15", 3.3, -12], ["cov17", 3.6, 0], ["cov21", 3.9, 12]];
  return (
    <>
      {cov.map(([c, at, rot], i) => {
        const k = pop(frame, L(at, a), 10); if (frame < L(at, a)) return null;
        return <Img key={c} src={staticFile(`b/r22/${c}.jpg`)} style={{ position: "absolute", left: 120 + i * 290 - 10, top: 90 + Math.abs(rot) * 3, width: 300, height: 533, objectFit: "cover", borderRadius: 26, boxShadow: "0 24px 60px rgba(0,0,0,0.6)", border: "3px solid rgba(255,255,255,0.5)", transform: `rotate(${rot * k}deg) scale(${0.7 + 0.3 * k}) translateY(${(1 - k) * 80}px)`, opacity: Math.min(1, k * 1.4) }} />;
      })}
      <Row y={690} gap={18}><Tag at={L(6.5, a)} size={44} color={CY}>💬 comment PHOTO</Tag><Tag at={L(7.7, a)} size={40}>→ 📘 guide</Tag></Row>
    </>
  );
};
const Flood: React.FC = () => { // full: "what happens when 300 people comment while you are asleep?"
  const a = 8.54; const frame = useCurrentFrame();
  const n = Math.round(interpolate(frame, [0, 80], [3, 300], { ...clamp, easing: Easing.in(Easing.quad) }));
  return (
    <Stage>
      <Title at={2} y={150} size={150}><Grad>{n}</Grad></Title>
      <Title at={4} y={320} size={56}>comments 💬</Title>
      <Phone clip="p_flood" x={40} y={420} w={1000} h={907} at={0} />
      <Row y={1380}><Tag at={L(11.06, a)} size={44}>🌙 while you're asleep</Tag></Row>
    </Stage>
  );
};
const Repo: React.FC = () => { // full: the real GitHub repo
  const a = 15.0; const frame = useCurrentFrame();
  const stars = Math.round(interpolate(frame, [L(15.4, a), L(16.4, a)], [0, 3.7], { ...clamp, easing: Easing.out(Easing.cubic) }) * 10) / 10;
  const sc = interpolate(frame, [0, f(2.6)], [1, 1.06], clamp);
  return (
    <Stage>
      <Title at={L(16.78, a)} y={150} size={124}><Grad>OpenReply</Grad></Title>
      <Browser x={60} y={340} w={960} h={700} url="github.com/diwenne/openreply" at={2}>
        <Img src={staticFile("b/r22/gh_top.png")} style={{ width: 960 * sc, transformOrigin: "0 0" }} />
      </Browser>
      <Row y={1090} gap={16}><Tag at={L(15.4, a)} color="#FFD76A">⭐ {stars.toFixed(1)}K</Tag><Tag at={L(15.8, a)}>MIT · free</Tag><Tag at={L(16.2, a)} size={30}>self-hosted</Tag></Row>
    </Stage>
  );
};
const Immich: React.FC = () => { // "last week I posted a video about Immich. Someone comments PHOTO, which matches the keyword and sends them the setup link in a DM"
  const a = 17.56;
  return (
    <>
      <Phone clip="p_immich" x={180} y={-40} at={0} />
      <Side a={a} y={200} items={[[18.1, "📸 my Immich reel"], [21.7, "💬 \"PHOTO\"", CY], [23.66, "⚡ keyword match", "#FFD76A"], [25.06, "📩 link in DM", "#7CF5C8"]]} />
    </>
  );
};
const Reply: React.FC = () => { // "it can reply publicly too"
  const a = 27.1;
  return (
    <>
      <Phone clip="p_reply" x={180} y={-40} at={0} />
      <Side a={a} y={300} items={[[27.3, "＋ public reply", CY], [27.7, "\"Sent you a DM 📩\""]]} />
    </>
  );
};
const Useful: React.FC = () => <Row y={210}><Tag at={L(29.0, 28.6)} size={52}>💡 the really useful part</Tag></Row>;
const Clicks: React.FC = () => { // "do people actually click the guide? ... track those links and manage campaigns from one dashboard"
  const a = 30.7; const frame = useCurrentFrame(); const t = useAbs(a);
  const dash = t >= 34.1;
  const z = interpolate(t, [35.3, 36.1], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const clicks = Math.round(interpolate(t, [35.9, 37.0], [0, 128], { ...clamp, easing: Easing.out(Easing.cubic) }));
  const tap = interpolate(t, [32.6, 32.85, 33.0], [1, 0.92, 1], clamp);
  return (
    <>
      {!dash && <>
        <Title at={2} y={90} size={84}>did they <Grad>click?</Grad> 🤔</Title>
        <div style={{ position: "absolute", left: 190, top: 300, width: 700, borderRadius: 30, overflow: "hidden", background: "#262626", fontFamily: INTER, color: "#fff", boxShadow: "0 30px 70px rgba(0,0,0,0.55)", opacity: fadeIn(frame, 2, 6) }}>
          <div style={{ padding: "26px 30px", fontSize: 34, lineHeight: 1.35 }}>Hey @maya.creates! 👋 Here's the Immich setup guide you asked for 👇</div>
          <div style={{ borderTop: "1px solid #3a3a3a", padding: "26px 30px", textAlign: "center", color: "#0095F6", fontWeight: 800, fontSize: 36, transform: `scale(${tap})` }}>📘 Open the setup guide</div>
        </div>
        <Cursor x={interpolate(t, [31.0, 32.6], [820, 560], { ...clamp, easing: Easing.inOut(Easing.cubic) })} y={interpolate(t, [31.0, 32.6], [760, 520], { ...clamp, easing: Easing.inOut(Easing.cubic) })} />
        <Row y={700}><Tag at={L(33.0, a)} size={40}>👆 clicks: ???</Tag></Row>
      </>}
      {dash && <>
        <Browser x={50} y={70} w={980} h={640} url="openreply.dev" at={L(34.1, a)}>
          <Img src={staticFile("b/r22/c_logs.png")} style={{ position: "absolute", width: 980 * (1 + 0.95 * z), left: -z * 980 * 0.86, top: -z * 60 }} />
        </Browser>
        {t >= 35.9 && <div style={{ position: "absolute", right: 70, top: 330, ...glass, borderRadius: 26, padding: "18px 28px", fontFamily: INTER, color: TXT, textAlign: "right", opacity: fadeIn(frame, L(35.9, a), 5) }}><div style={{ fontSize: 64, fontWeight: 900, color: "#7CF5C8" }}>{clicks} clicks</div><div style={{ fontSize: 30, fontWeight: 700, color: DIM }}>9.4% CTR · per campaign</div></div>}
        <Row y={760} gap={16}><Tag at={L(34.82, a)} color={CY}>🔗 tracked links</Tag><Tag at={L(36.76, a)}>📊 campaigns</Tag><Tag at={L(37.84, a)} size={30}>one dashboard</Tag></Row>
      </>}
    </>
  );
};
const Safe: React.FC = () => { // "it uses Instagram's official API, not a sketchy bot asking for your password"
  const a = 38.6; const frame = useCurrentFrame(); const t = useAbs(a);
  const cross = interpolate(t, [42.0, 42.35], [0, 1], clamp);
  const dots = "•".repeat(Math.max(0, Math.min(10, Math.floor((t - 41.9) * 14))));
  return (
    <>
      <div style={{ position: "absolute", left: 60, top: 90, width: 450, height: 560, borderRadius: 34, ...glass, padding: 34, fontFamily: INTER, color: TXT, opacity: fadeIn(frame, L(38.9, a), 6) }}>
        <div style={{ fontSize: 96 }}>✅</div>
        <div style={{ fontSize: 46, fontWeight: 900, lineHeight: 1.1, marginTop: 14 }}>Instagram's<br /><Grad>official API</Grad></div>
        <div style={{ fontSize: 28, fontWeight: 600, color: DIM, marginTop: 22, lineHeight: 1.4 }}>Meta private replies<br />no scraping<br />no browser bots</div>
      </div>
      {t >= 41.1 && <div style={{ position: "absolute", left: 560, top: 90, width: 460, height: 560, borderRadius: 34, background: "#1A0F14", border: "2px solid rgba(255,107,107,0.5)", padding: 34, fontFamily: INTER, color: TXT, opacity: fadeIn(frame, L(41.1, a), 6) }}>
        <div style={{ fontSize: 96 }}>🤖</div>
        <div style={{ fontSize: 44, fontWeight: 900, lineHeight: 1.1, marginTop: 14 }}>sketchy bot</div>
        <div style={{ marginTop: 26, fontSize: 24, color: DIM, fontWeight: 700 }}>Instagram password</div>
        <div style={{ marginTop: 10, height: 70, borderRadius: 14, background: "#2A2A2E", border: "1.5px solid #444", display: "flex", alignItems: "center", padding: "0 20px", fontSize: 40, letterSpacing: 4 }}>{dots}<span style={{ opacity: frame % 20 < 10 ? 1 : 0 }}>|</span></div>
        {cross > 0 && <svg style={{ position: "absolute", left: 20, top: 20 }} width={420} height={520}><line x1={20} y1={20} x2={20 + 380 * cross} y2={20 + 480 * cross} stroke="#FF6B6B" strokeWidth={20} strokeLinecap="round" /><line x1={400} y1={20} x2={400 - 380 * cross} y2={20 + 480 * cross} stroke="#FF6B6B" strokeWidth={20} strokeLinecap="round" /></svg>}
      </div>}
      <Row y={710}><Tag at={L(42.6, a)} size={36} color="#7CF5C8">🔒 never asks for your password</Tag></Row>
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
  const a = 47.0;
  return (
    <>
      <Title at={2} y={90} size={96}>AI with Kalyan</Title>
      <Row y={260}><div style={{ position: "relative" }}><FollowBtn tap={L(47.3, a)} /></div></Row>
      <Title at={L(48.6, a)} y={470} size={60}><Grad>genuinely useful<br />open-source tools</Grad></Title>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 14, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Phone clip="p_spin" x={40} y={-10} at={0} />
        <Row y={880}><Tag at={2} color="#FFD76A">⛏ GITHUB GOLDMINE</Tag></Row>
        <Title at={6} y={980} size={120}><Grad>OpenReply</Grad></Title>
        <Row y={1160}><Tag at={10} size={44}>💬 comment REPLY</Tag></Row>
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
const AI: AiClip[] = [ // Higgsfield photoreal clips (seedance 2.5, 720p, 4 s): 28 + 28 = 56 credits
  { a: 12.1, b: 15.0, src: "b/r22/ai_tired.mp4", from: 0.6, tag: "😩 300 DMs… by hand?" },
  { a: 26.0, b: 27.1, src: "b/r22/ai_send.mp4", from: 1.4, tag: "📩 sent automatically" },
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
  { a: 0, b: 3.2, kind: "split", C: Hook },
  { a: 3.2, b: 8.54, kind: "split", C: Covers },
  { a: 8.54, b: 12.1, kind: "full", C: Flood },
  { a: 12.1, b: 15.0, kind: "face" },
  { a: 15.0, b: 17.56, kind: "full", C: Repo },
  { a: 17.56, b: 26.0, kind: "split", C: Immich },
  { a: 26.0, b: 27.1, kind: "face" },
  { a: 27.1, b: 28.6, kind: "split", C: Reply },
  { a: 28.6, b: 30.7, kind: "face", C: Useful },
  { a: 30.7, b: 38.6, kind: "split", C: Clicks },
  { a: 38.6, b: 43.5, kind: "split", C: Safe },
  { a: 43.5, b: 47.0, kind: "face" },
  { a: 47.0, b: D.duration, kind: "split", C: Follow },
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
  const k = 1; void prev;
  const z = 1;
  const off = f(s.a);
  return (
    <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
      {s.kind === "split" ? <SplitShot offset={off}>{s.C && <s.C />}</SplitShot> : s.kind === "full" ? (s.C ? <s.C /> : null) : s.C ? <s.C /> : null}
    </AbsoluteFill>
  );
};

/* captions: bold white word chunks over the chest (face/split), a black pill on full graphics */
const chunks = chunkWords(D.words, 3, 16);
const KEY = /^(OpenReply|Open|Reply|REPLY|PHOTO|GitHub|DMs?|300|Immich|API|password|dashboard|campaigns|links|keyword|bot)/;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 43.55 && t < 47.0) || t >= D.duration) return null;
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

export const Reel22: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    [0.05, "swish", 0.07], [0.6, "pop", 0.08], [1.9, "ding", 0.06], [3.3, "pop", 0.08], [3.6, "pop", 0.08], [3.9, "pop", 0.08], [6.5, "ding", 0.08], [7.7, "swish", 0.06],
    [8.54, "whoosh", 0.07], [9.2, "click", 0.05], [9.6, "click", 0.05], [10.0, "click", 0.05], [10.3, "click", 0.05], [10.6, "click", 0.05], [11.06, "pop", 0.09],
    [12.1, "whoosh", 0.06], [15.0, "swish", 0.07], [15.4, "8bit_coin", 0.06], [16.78, "ding", 0.08], [17.56, "swish", 0.06], [18.1, "pop", 0.08],
    [21.7, "pop", 0.1], [23.66, "ding", 0.1], [25.06, "swish", 0.07], [25.5, "pop", 0.09], [26.0, "whoosh", 0.05], [27.1, "swish", 0.06], [27.3, "pop", 0.08],
    [29.0, "pop", 0.1], [30.7, "swish", 0.06], [32.85, "click", 0.12], [33.0, "glitch", 0.06], [34.1, "swish", 0.07], [34.82, "ding", 0.08], [35.9, "8bit_coin", 0.06], [36.76, "pop", 0.07],
    [38.6, "swish", 0.06], [38.9, "ding", 0.08], [41.1, "glitch", 0.07], [42.0, "impact", 0.07], [42.6, "ding", 0.08], [47.3, "pop", 0.12], [D.duration + 1.2, "8bit_levelup", 0.08],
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
      <Music src="r/r22_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};