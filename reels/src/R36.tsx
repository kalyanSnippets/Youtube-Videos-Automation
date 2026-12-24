import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r36_words.json";
import face from "../public/r/r36_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 36: NOCA (NVIDIA Open Computer Agent, github.com/NVIDIA/NOCA, Apache-2.0). Cream Pop-out + Feature Demo mix:
   cream canvas, head pop-out card, hard cuts to full-screen beats, NVIDIA's own demo videos from the repo README (labelled),
   drawn diagrams for the sandbox / key router / approvals (labelled illustration). Times = seconds on the 89.5 s cut.
   Fact notes: approvals are on by default; NVIDIA's train run used pre-approved tools, so the reel does not claim it asked before paying. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r36_aroll.mp4";
const MATTE = "r/r36_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R36_FRAMES = Math.ceil(END * FPS);
const CREAM = "#F1EDE5", INK = "#16181D", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
const SERIF = "'Playfair Display', serif";
const B = (n: string) => staticFile(`b/r36/${n}`);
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

/* ---------- NOCA extras ---------- */
const NV = "#76B900";
const DARK = "#15171C";
const Typed: React.FC<{ at: number; text: string; cps?: number; color?: string }> = ({ at, text, cps = 38, color = "#D6D9E0" }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const n = Math.min(text.length, Math.floor(((frame - at) / FPS) * cps));
  return <div style={{ color, whiteSpace: "pre" }}>{text.slice(0, n)}{n < text.length && Math.floor(frame / 8) % 2 ? "▌" : ""}</div>;
};
const Ripple: React.FC<{ x: number; y: number; at: number; c?: string }> = ({ x, y, at, c = OR }) => {
  const frame = useCurrentFrame(); const u = (frame - at) / 14; if (u < 0 || u > 1) return null;
  return <div style={{ position: "absolute", left: x - 40 * u, top: y - 40 * u, width: 80 * u, height: 80 * u, borderRadius: 99, border: `5px solid ${c}`, opacity: 1 - u }} />;
};
/* cursor that glides between [abs time, x, y] keys */
const Cursor: React.FC<{ a: number; keys: [number, number, number][]; from?: number }> = ({ a, keys, from = 0 }) => {
  const frame = useCurrentFrame(); const t = a + frame / FPS; if (frame < from) return null;
  const ts = keys.map((k) => k[0]); const ease = { ...clamp, easing: Easing.inOut(Easing.cubic) };
  const x = keys.length > 1 ? interpolate(t, ts, keys.map((k) => k[1]), ease) : keys[0][1];
  const y = keys.length > 1 ? interpolate(t, ts, keys.map((k) => k[2]), ease) : keys[0][2];
  return <svg width={44} height={56} style={{ position: "absolute", left: x, top: y, filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.35))" }}><path d="M4 4 L4 44 L15 33 L23 52 L31 48 L23 30 L39 30 Z" fill="#fff" stroke={INK} strokeWidth={3} strokeLinejoin="round" /></svg>;
};
const Label: React.FC<{ children: React.ReactNode; x?: number; y?: number }> = ({ children, x = 56, y = 820 }) => (
  <div style={{ position: "absolute", left: x, top: y, fontFamily: INTER, fontWeight: 700, fontSize: 22, color: "#4A4E57", background: "rgba(255,255,255,0.92)", borderRadius: 999, padding: "6px 14px", boxShadow: "0 4px 12px rgba(0,0,0,0.12)" }}>{children}</div>
);
const Win: React.FC<{ x: number; y: number; w: number; h: number; title: string; at?: number; dark?: boolean; children?: React.ReactNode }> = ({ x, y, w, h, title, at = 0, dark, children }) => (
  <Card x={x} y={y} w={w} h={h} at={at} dark={dark}><MacBar title={title} dark={dark} /><div style={{ position: "relative", height: h - 54 }}>{children}</div></Card>
);
const Bars: React.FC<{ n: number; w: number; c?: string }> = ({ n, w, c = "#E4E0D8" }) => (
  <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>{Array.from({ length: n }, (_, i) => <div key={i} style={{ height: 16, width: w * (0.55 + ((i * 37) % 40) / 100), borderRadius: 8, background: c }} />)}</div>
);

/* ---------- beats ---------- */
const Hook: React.FC = () => { // full face: "NVIDIA just open-sourced its own version of Skydive, OpenAI's computer agent"
  const frame = useCurrentFrame(); const k = pop(frame, f(2.2), 10);
  return (
    <>
      <Row y={150}><Pill at={f(0.9)} bg="#fff" color={INK}><span style={{ color: NV, fontWeight: 900 }}>■ NVIDIA</span> just open-sourced</Pill></Row>
      <Serif at={f(2.2)} y={225} size={80} color="#fff">its own computer agent</Serif>
      {frame >= f(2.9) && <div style={{ position: "absolute", left: 120, top: 325, width: 300, height: 96, borderRadius: 28, background: DARK, transform: `scale(${0.85 + 0.15 * k}) rotate(-3deg)`, display: "flex", alignItems: "center", justifyContent: "center", gap: 18, boxShadow: "0 20px 50px rgba(0,0,0,0.45)", fontFamily: INTER, fontWeight: 900, fontSize: 44, color: GOLD }}>🔒 ? ? ?</div>}
      <div style={{ position: "absolute", left: 450, top: 336 }}><Pill at={f(3.9)} bg={OR}>like OpenAI's Skydive</Pill></div>
    </>
  );
};
const Reveal: React.FC = () => { // full cream: "this one never sees your screen. It's called NOCA, NVIDIA Open Computer Agent"
  const frame = useCurrentFrame(); const a = 5.7; const T = (x: number) => L(x, a);
  const flip = interpolate(frame, [T(8.5), T(8.85)], [0, 180], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const slash = interpolate(frame, [T(7.4), T(7.8)], [0, 1], clamp);
  const ACR: [string, string, number][] = [["N", "VIDIA", 9.86], ["O", "pen", 10.26], ["C", "omputer", 10.62], ["A", "gent", 10.98]];
  return (
    <Stage><div style={{ position: "absolute", inset: 0, transform: "translateY(170px)" }}>
      <Serif at={T(6.0)} y={110} size={92}>the best part?</Serif>
      <div style={{ position: "absolute", left: 160, top: 260, width: 760, height: 380, perspective: 1600 }}>
        <div style={{ position: "relative", width: "100%", height: "100%", transformStyle: "preserve-3d", transform: `rotateY(${flip}deg)` }}>
          <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", borderRadius: 36, background: "#fff", boxShadow: "0 24px 50px rgba(40,30,20,0.16)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <div style={{ position: "relative", fontSize: 170, lineHeight: 1 }}>👁️
              <div style={{ position: "absolute", left: -20, top: 86, width: 230 * slash, height: 16, borderRadius: 9, background: RED, transform: "rotate(-35deg)", transformOrigin: "0 50%", marginTop: 40 }} />
            </div>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 46, color: INK, opacity: fadeIn(frame, T(7.18)) }}>never sees <span style={{ color: RED }}>your</span> screen</div>
          </div>
          <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateY(180deg)", borderRadius: 36, background: DARK, boxShadow: "0 24px 50px rgba(40,30,20,0.25)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 210, color: "#fff", letterSpacing: -4, lineHeight: 1 }}>NOCA</div>
            <div style={{ width: 360, height: 12, borderRadius: 6, background: NV, marginTop: 10 }} />
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 230, top: 700, display: "flex", flexDirection: "column", gap: 14 }}>
        {ACR.map(([l, rest, at], i) => { const k = pop(frame, T(at), 8); return frame < T(at) ? null : (
          <div key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 66, color: INK, opacity: k, transform: `translateX(${(1 - k) * -30}px)` }}><span style={{ color: NV }}>{l}</span><span style={{ color: "#4A4E57", fontWeight: 700 }}>{rest}</span></div>); })}
      </div>
      <Row y={1080}><Pill at={T(9.4)} bg={INK} color="#fff" size={30}>github.com/NVIDIA/NOCA · Apache-2.0</Pill></Row>
      <Burst x={540} y={450} at={T(8.85)} items={["✨", "⭐"]} />
      <Mascot x={760} y={1190} prop="star" at={T(9.0)} px={9} />
    </div></Stage>
  );
};
const Sky: React.FC = () => { // split: "how OpenAI Skydive works: lives on your Mac, watches your screen live, clicks inside your apps..."
  const frame = useCurrentFrame(); const a = 11.45; const T = (x: number) => L(x, a);
  const lens = interpolate(frame, [T(15.9), T(17.0), T(19.4), T(20.8), T(22.2)], [120, 640, 200, 700, 420], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const live = frame >= T(15.9);
  return (
    <>
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={T(11.7)} bg="#fff" color={INK}>first: how OpenAI's Skydive works</Pill></div>
      <Serif at={T(14.9)} y={112} size={72}>it lives on <span style={{ color: OR }}>your</span> Mac</Serif>
      <Card x={40} y={210} w={1000} h={590} at={2} style={{ background: "linear-gradient(135deg,#7FA7D9,#C8A6D8)" }}>
        <div style={{ height: 40, background: "rgba(255,255,255,0.55)", display: "flex", alignItems: "center", padding: "0 20px", fontFamily: INTER, fontWeight: 800, fontSize: 20, color: INK, gap: 26 }}> Finder File Edit View</div>
        <Win x={40} y={80} w={430} h={300} title="Mail · Inbox"><Bars n={6} w={360} /></Win>
        <Win x={520} y={120} w={440} h={320} title="Documents"><div style={{ display: "flex", flexWrap: "wrap", gap: 22, padding: 22 }}>{["📄", "📊", "📁", "🧾", "📄", "📁"].map((e, i) => <div key={i} style={{ fontSize: 56 }}>{e}</div>)}</div></Win>
        <Win x={110} y={410} w={380} h={150} title="Bank · Payments"><Bars n={2} w={300} /></Win>
        {live && <div style={{ position: "absolute", left: lens, top: 150 + Math.sin(frame / 9) * 90, width: 170, height: 170, borderRadius: 99, border: `7px solid ${RED}`, background: "rgba(229,72,77,0.12)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 64 }}>👁️</div>}
        {live && <div style={{ position: "absolute", right: 20, top: 54, background: RED, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 26, padding: "6px 16px", borderRadius: 99, opacity: Math.floor(frame / 12) % 2 ? 1 : 0.7 }}>● LIVE</div>}
        <Cursor a={a} from={T(17.1)} keys={[[17.1, 700, 450], [17.45, 640, 230], [17.9, 640, 230], [18.2, 250, 200]]} />
        <Ripple x={660} y={240} at={T(17.48)} /><Ripple x={270} y={210} at={T(18.3)} />
      </Card>
      <div style={{ position: "absolute", left: 50, top: 822 }}><Pill at={T(19.4)} bg={INK} color="#fff" size={30}>📧 your emails</Pill></div>
      <div style={{ position: "absolute", right: 50, top: 822 }}><Pill at={T(19.94)} bg={INK} color="#fff" size={30}>📁 your files</Pill></div>
      <div style={{ position: "absolute", left: 50, top: 900 }}><Pill at={T(20.76)} bg={RED} size={28}>whatever is open</Pill></div>
      <Label x={790} y={905}>illustration</Label>
    </>
  );
};
const Trust: React.FC = () => <Serif at={L(22.4, 22.2)} y={230} size={104} color="#fff">a lot of trust 😬</Serif>;
const Flip: React.FC = () => { // full cream: "NOCA flips that: agent locked inside a sandbox, separate machine, clicks, types, opens the browser there"
  const frame = useCurrentFrame(); const a = 23.5; const T = (x: number) => L(x, a);
  const wall = interpolate(frame, [T(24.3), T(24.8)], [0, 1], clamp);
  const lock = pop(frame, T(26.54), 10);
  const typed = "Shanghai → Beijing";
  return (
    <Stage><div style={{ position: "absolute", inset: 0, transform: "translateY(170px)" }}>
      <Serif at={T(23.8)} y={100} size={110}><span style={{ color: NV }}>NOCA</span> flips it</Serif>
      <Card x={50} y={330} w={380} h={330} at={T(24.0)}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 10 }}>
          <div style={{ fontSize: 150 }}>💻</div>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 38, color: INK }}>your laptop</div>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 26, color: MINT, opacity: fadeIn(frame, T(30.1)) }}>untouched ✓</div>
        </div>
      </Card>
      <div style={{ position: "absolute", left: 452, top: 300, width: 12, height: 640 * wall, borderRadius: 6, background: `repeating-linear-gradient(180deg, ${INK} 0 22px, transparent 22px 36px)` }} />
      <div style={{ position: "absolute", left: 485, top: 270, width: 555, height: 720, borderRadius: 34, border: `6px dashed ${NV}`, background: "rgba(118,185,0,0.07)", opacity: fadeIn(frame, T(26.2)) }}>
        <div style={{ position: "absolute", left: 22, top: -30, background: NV, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 30, padding: "8px 20px", borderRadius: 99 }}>sandbox</div>
        {frame >= T(26.54) && <div style={{ position: "absolute", right: -26, top: -40, fontSize: 80, transform: `scale(${0.4 + 0.6 * lock}) rotate(${(1 - lock) * 30}deg)` }}>🔒</div>}
        <Win x={28} y={60} w={499} h={420} title="separate machine · VM" dark at={T(29.4)}>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg,#3B2A5A,#8E3A59)" }} />
          {frame >= T(31.8) && <div style={{ position: "absolute", left: 26, top: 30, width: 440, height: 64, borderRadius: 12, background: "#fff", fontFamily: MONO, fontSize: 28, display: "flex", alignItems: "center", padding: "0 16px" }}><Typed at={T(31.8)} text={typed} cps={22} color={INK} /></div>}
          {frame >= T(32.96) && <Card x={26} y={112} w={440} h={220} at={T(32.96)}><div style={{ height: 34, background: "#E8EAF0", display: "flex", alignItems: "center", padding: "0 14px", fontFamily: INTER, fontWeight: 700, fontSize: 18, color: "#6B6F78" }}>🌐 browser</div><Bars n={4} w={380} c="#D8E4FF" /></Card>}
          <Cursor a={a} from={T(30.6)} keys={[[30.6, 380, 300], [30.9, 200, 160], [31.6, 120, 50], [32.7, 300, 170]]} />
          <Ripple x={210} y={170} at={T(30.92)} c={GOLD} /><Ripple x={130} y={60} at={T(31.72)} c={GOLD} /><Ripple x={310} y={180} at={T(32.96)} c={GOLD} />
        </Win>
        <Mascot x={190} y={540} at={T(26.32)} px={10} />
      </div>
      <Row y={1040} gap={14}><Pill at={T(30.9)} bg="#fff" color={INK} size={30}>🖱 clicks there</Pill><Pill at={T(31.8)} bg="#fff" color={INK} size={30}>⌨️ types there</Pill><Pill at={T(32.96)} bg="#fff" color={INK} size={30}>🌐 browses there</Pill></Row>
      <Row y={1140}><Pill at={T(33.3)} bg="#fff" color="#6B6F78" size={22}>illustration</Pill></Row>
    </div></Stage>
  );
};
const Keys: React.FC = () => { // split: "API keys never enter the sandbox, a router outside holds them; every action recorded; anything that changes the machine waits for approval"
  const frame = useCurrentFrame(); const a = 34.2; const T = (x: number) => L(x, a);
  const kx = interpolate(frame, [T(35.5), T(36.1), T(36.5), T(37.7), T(38.3)], [430, 560, 470, 470, 200], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const ky = interpolate(frame, [T(37.7), T(38.3)], [340, 300], clamp);
  const blocked = frame >= T(36.1) && frame < T(37.4);
  const LOG = ["● REC  click (412, 230)", "● REC  type \"Beijing\"", "● REC  open browser"];
  const press = frame >= T(43.9);
  return (
    <>
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={T(35.3)} bg={INK} color={GOLD}>🔑 your API keys</Pill></div>
      <Card x={600} y={200} w={420} h={290} at={2} style={{ border: `5px dashed ${NV}`, background: "#F6FBEE" }}>
        <div style={{ padding: 22, fontFamily: INTER, fontWeight: 900, fontSize: 34, color: NV }}>sandbox 🔒</div>
        <div style={{ position: "absolute", left: 150, top: 140 }}><Grid rows={BOT} px={9} /></div>
      </Card>
      <Card x={60} y={200} w={440} h={290} at={T(37.5)}>
        <div style={{ padding: 22, fontFamily: INTER, fontWeight: 900, fontSize: 34, color: INK }}>router · <span style={{ color: OR }}>outside</span></div>
        <div style={{ padding: "0 22px", fontFamily: INTER, fontWeight: 700, fontSize: 24, color: "#6B6F78" }}>holds the keys, calls the model</div>
      </Card>
      {frame >= T(35.4) && <div style={{ position: "absolute", left: kx, top: ky, fontSize: 90, transform: `rotate(${blocked ? -15 : 0}deg)` }}>🔑</div>}
      {blocked && <div style={{ position: "absolute", left: 560, top: 280, fontFamily: INTER, fontWeight: 900, fontSize: 110, color: RED }}>✕</div>}
      {frame >= T(38.6) && <svg style={{ position: "absolute", left: 500, top: 330 }} width={100} height={40}><line x1={0} y1={20} x2={100} y2={20} stroke={INK} strokeWidth={5} strokeDasharray="10 8" strokeDashoffset={-frame * 2} /></svg>}
      <Win x={60} y={510} w={470} h={275} title="action log" dark at={T(40.1)}>
        <div style={{ padding: "18px 22px", fontFamily: MONO, fontSize: 26, lineHeight: 1.75 }}>{LOG.map((l, i) => <Typed key={i} at={T(40.4 + i * 0.5)} text={l} cps={40} color={i % 2 ? "#D6D9E0" : "#FF8A8D"} />)}</div>
      </Win>
      <Card x={560} y={510} w={460} h={275} at={T(41.8)}>
        <div style={{ padding: "22px 26px", fontFamily: INTER, fontWeight: 900, fontSize: 32, color: INK }}>⏸ Approve this action?</div>
        <div style={{ padding: "0 26px", fontFamily: MONO, fontSize: 22, color: "#6B6F78" }}>change files on the VM</div>
        <div style={{ display: "flex", gap: 16, padding: "22px 26px" }}>
          <div style={{ padding: "12px 26px", borderRadius: 14, background: press ? MINT : "#E9F6F0", color: press ? "#fff" : MINT, fontFamily: INTER, fontWeight: 900, fontSize: 28, transform: `scale(${interpolate(frame, [T(43.8), T(43.9), T(44.1)], [1, 0.9, 1], clamp)})` }}>{press ? "Approved ✓" : "Approve"}</div>
          <div style={{ padding: "12px 26px", borderRadius: 14, background: "#FCEBEC", color: RED, fontFamily: INTER, fontWeight: 900, fontSize: 28 }}>Deny</div>
        </div>
      </Card>
      <Cursor a={a} from={T(42.6)} keys={[[42.6, 900, 820], [43.85, 640, 700]]} />
      <Ripple x={650} y={710} at={T(43.9)} c={MINT} />
      <Serif at={T(40.1)} y={112} size={64}>every action <span style={{ color: RED }}>recorded</span></Serif>
      <div style={{ position: "absolute", right: 50, top: 800 }}><Pill at={T(43.3)} bg={MINT} size={26}>approvals on by default</Pill></div>
      <Label x={50} y={800}>illustration · from NOCA docs</Label>
    </>
  );
};
const Actually: React.FC = () => <Serif at={L(44.8, 44.6)} y={230} size={96} color="#fff">what can it do? 👀</Serif>;
const Demo: React.FC<{ a: number; src: string; title: React.ReactNode; tAt: number; chip?: string; cAt?: number; win: string }> = ({ a, src, title, tAt, chip, cAt = 0, win }) => {
  const frame = useCurrentFrame(); const z = interpolate(frame, [0, 120], [1.0, 1.08], clamp);
  return (
    <Stage>
      <Serif at={Math.max(0, L(tAt, a))} y={190} size={92}>{title}</Serif>
      <Card x={30} y={350} w={1020} h={54 + 820} at={0}>
        <MacBar title={win} dark />
        <div style={{ width: 1020, height: 820, overflow: "hidden" }}><OffthreadVideo src={B(src)} muted style={{ width: 1020, height: 820, objectFit: "cover", transform: `scale(${z})`, transformOrigin: "50% 40%" }} /></div>
      </Card>
      <Row y={1260}><Pill at={0} bg={NV} size={28}>▶ NVIDIA's demo video · sped up</Pill></Row>
      {chip && <Row y={1350}><Pill at={L(cAt, a)} bg={INK} color={GOLD} size={34}>{chip}</Pill></Row>}
    </Stage>
  );
};
const Train: React.FC = () => <Demo a={46.1} src="train.mp4" title={<>books a <span style={{ color: OR }}>train trip</span> 🚆</>} tAt={47.28} chip="👥 for two people" cAt={48.2} win="NVIDIA demo · train booking" />;
const Cad: React.FC = () => <Demo a={48.85} src="cad.mp4" title={<>rebuilds a <span style={{ color: OR }}>3D part</span></>} tAt={48.98} chip="🎥 just from a video" cAt={50.14} win="NVIDIA demo · SolveSpace" />;
const Kicad: React.FC = () => <Demo a={51.15} src="kicad.mp4" title={<>fixes a <span style={{ color: OR }}>circuit board</span></>} tAt={51.62} chip="🔌 in KiCad" cAt={52.0} win="NVIDIA demo · KiCad" />;
const Crazy: React.FC = () => <Serif at={L(53.3, 53.15)} y={230} size={110} color="#fff">that's crazy 🤯</Serif>;
const Eight: React.FC = () => {
  const frame = useCurrentFrame(); const a = 54.0;
  const n = frame < L(56.12, a) ? 1 : Math.min(8, 1 + Math.floor((frame - L(56.12, a)) / 3));
  return (
    <>
      <Demo a={a} src="eight.mp4" title={<><span style={{ color: NV }}>{n}</span> agents · <span style={{ color: NV }}>{n}</span> desktops</>} tAt={55.0} chip="⌨️ all from one terminal" cAt={59.2} win="NVIDIA demo · 8 tasks in parallel" />
      <Row y={1440}><Pill at={L(58.0, a)} bg="#fff" color={INK} size={30}>8 different jobs</Pill></Row>
    </>
  );
};
const Clone: React.FC = () => { // split: "clone the repo, put your task in a file and run a small loop. That's it."
  const a = 60.4; const T = (x: number) => L(x, a);
  return (
    <>
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={T(60.5)} bg={INK} color={GOLD}>⚙️ how you run it</Pill></div>
      <Serif at={T(64.0)} y={112} size={76}>that's <span style={{ color: OR }}>it</span>.</Serif>
      <Win x={40} y={210} w={1000} h={580} title="terminal · zsh" dark at={2}>
        <div style={{ padding: "26px 30px", fontFamily: MONO, fontSize: 29, lineHeight: 1.65 }}>
          <Typed at={T(60.85)} text="$ git clone https://github.com/NVIDIA/NOCA.git" cps={60} color="#9FE870" />
          <Typed at={T(62.6)} text="$ cat prompts.tsv" cps={40} color="#9FE870" />
          <Typed at={T(62.9)} text={"  train-booking   Book two seats..."} cps={70} />
          <Typed at={T(63.1)} text={"  kicad-fix       Re-integrate the chip..."} cps={70} />
          <Typed at={T(63.75)} text="$ while read id q; do" cps={60} color="#9FE870" />
          <Typed at={T(64.0)} text={"    noca task start ... &"} cps={60} color="#9FE870" />
          <Typed at={T(64.25)} text="  done < prompts.tsv" cps={60} color="#9FE870" />
        </div>
      </Win>
      <Label x={50} y={812}>simplified from NVIDIA's demo</Label>
    </>
  );
};
const Catch: React.FC = () => (
  <>
    <Row y={150}><Pill at={L(65.6, 64.8)} bg="#fff" color={INK}>⚠️ but there's a catch</Pill></Row>
    <Serif at={L(66.5, 64.8)} y={262} size={100} color="#fff">research toolkit 🧪</Serif>
    <Row y={400}><Pill at={L(67.36, 64.8)} bg={RED} size={38}>✕ not a ready-made app</Pill></Row>
  </>
);
const Model: React.FC = () => { // split: "no model inside. Bring your own, like Claude or OpenAI, so it's not plug and play yet"
  const frame = useCurrentFrame(); const a = 68.3; const T = (x: number) => L(x, a);
  const fill = frame >= T(71.5);
  return (
    <>
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={T(68.5)} bg={INK} color={GOLD}>🧠 no model inside</Pill></div>
      <Serif at={T(70.6)} y={112} size={76}>bring <span style={{ color: OR }}>your own</span></Serif>
      <Card x={290} y={220} w={500} h={300} at={T(68.9)} style={{ border: `6px dashed ${fill ? MINT : "#C9C3B8"}`, background: fill ? "#F1FBF6" : "#FBFAF7" }}>
        <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 18, fontFamily: INTER, fontWeight: 900, fontSize: 44, color: fill ? INK : "#B5AFA4" }}>
          {fill ? <><Img src={B("claude.svg")} style={{ width: 90, height: 90 }} /> model ✓</> : "model: ____"}
        </div>
      </Card>
      <div style={{ position: "absolute", left: 60, top: 560 }}><Pill at={T(71.42)} bg="#fff" color={INK} size={40}><Img src={B("claude.svg")} style={{ width: 46, height: 46 }} /> Claude</Pill></div>
      <div style={{ position: "absolute", right: 60, top: 560 }}><Pill at={T(72.24)} bg={INK} color="#fff" size={40}>⬡ OpenAI</Pill></div>
      <Win x={60} y={660} w={960} h={130} title="add a provider" dark at={T(72.6)}>
        <div style={{ padding: "12px 24px", fontFamily: MONO, fontSize: 24 }}><Typed at={T(72.7)} text="$ noca router provider create --type anthropic ..." cps={70} color="#9FE870" /></div>
      </Win>
      <div style={{ position: "absolute", left: 50, top: 820 }}><Pill at={T(73.3)} bg={RED} size={28}>not plug &amp; play (yet)</Pill></div>
    </>
  );
};
const Like: React.FC = () => <Serif at={L(74.9, 74.4)} y={230} size={96} color="#fff">here's why I like it ❤️</Serif>;
const Destroy: React.FC = () => { // full cream: "makes a mess on a machine you can delete. One command, noca vm destroy, machine gone, laptop safe"
  const frame = useCurrentFrame(); const a = 76.1; const T = (x: number) => L(x, a);
  const gone = interpolate(frame, [T(81.6), T(82.2)], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const shake = frame >= T(77.26) && frame < T(81.6) ? Math.sin(frame * 1.7) * 4 : 0;
  const safe = pop(frame, T(82.9), 10);
  const ERR = [[60, 60, -6], [300, 140, 5], [140, 250, -3], [420, 40, 8]];
  return (
    <Stage><div style={{ position: "absolute", inset: 0, transform: "translateY(170px)" }}>
      <Serif at={T(76.2)} y={100} size={96}>make a <span style={{ color: RED }}>mess</span>?</Serif>
      {gone < 1 && <div style={{ position: "absolute", left: 140 + shake, top: 250, width: 800, height: 480, opacity: 1 - gone, transform: `scale(${1 - 0.5 * gone}) rotate(${gone * 8}deg)`, filter: `blur(${gone * 6}px)` }}>
        <Win x={0} y={0} w={800} h={480} title="sandbox VM · deletable" dark at={T(76.2)}>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg,#3B2A5A,#8E3A59)" }} />
          {ERR.map(([x, y, r], i) => frame >= T(77.26 + i * 0.25) && <div key={i} style={{ position: "absolute", left: x, top: y, width: 300, borderRadius: 14, background: "#fff", padding: "14px 18px", fontFamily: INTER, fontWeight: 800, fontSize: 24, color: RED, transform: `rotate(${r}deg) scale(${pop(frame, T(77.26 + i * 0.25), 6)})`, boxShadow: "0 10px 24px rgba(0,0,0,0.35)" }}>⚠️ Error · file deleted</div>)}
        </Win>
      </div>}
      <Burst x={540} y={490} at={T(81.9)} items={["💥", "✨"]} n={12} dist={260} />
      {frame >= T(82.9) && <Card x={290} y={300} w={500} h={360} at={T(82.9)} style={{ boxShadow: `0 0 0 ${10 * safe}px rgba(22,169,116,0.25), 0 24px 50px rgba(40,30,20,0.16)` }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 8 }}><div style={{ fontSize: 150 }}>💻</div><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: MINT }}>your laptop · safe ✓</div></div>
      </Card>}
      <Win x={140} y={790} w={800} h={150} title="terminal" dark at={T(79.3)}>
        <div style={{ padding: "18px 26px", fontFamily: MONO, fontSize: 40 }}><Typed at={T(79.7)} text="$ noca vm destroy" cps={14} color="#9FE870" /></div>
      </Win>
      <Row y={1000}><Pill at={T(79.44)} bg={INK} color={GOLD} size={32}>one command</Pill></Row>
      {frame >= T(81.9) && <Row y={1090}><Pill at={T(81.9)} bg={RED} size={32}>machine gone 🗑</Pill></Row>}
      <Mascot x={800} y={1200} prop="star" at={T(83.6)} px={9} />
    </div></Stage>
  );
};
const CTA: React.FC = () => {
  const frame = useCurrentFrame(); const a = 84.6; const T = (x: number) => L(x, a);
  const q = pop(frame, T(85.3), 9); const qo = interpolate(frame, [T(86.7), T(86.9)], [1, 0], clamp);
  const tap = T(87.4); const fp = pop(frame, T(86.9), 8); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  const p = pop(frame, T(88.1), 9);
  return (
    <>
      {frame >= T(85.3) && frame < T(86.9) && <div style={{ position: "absolute", left: 90, right: 90, top: 1240, transform: `scale(${0.7 + 0.3 * q})`, opacity: q * qo, background: "#fff", borderRadius: 34, padding: "26px 34px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)", fontFamily: INTER, fontWeight: 900, fontSize: 52, color: INK, textAlign: "center" }}>would you trust an agent like this? 🤔</div>}
      {frame >= T(86.9) && frame < T(88.0) && <div style={{ position: "absolute", left: "50%", top: 1300, transform: `translate(-50%,0) scale(${(0.7 + 0.3 * fp) * press})`, opacity: fp, display: "flex", alignItems: "center", gap: 20, background: "#fff", borderRadius: 999, padding: "16px 20px 16px 30px", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>@ai_with_kalyan</span>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: "#fff", background: on ? MINT : OR, borderRadius: 999, padding: "10px 26px" }}>{on ? "Following ✓" : "Follow"}</span>
      </div>}
      {frame >= T(86.9) && frame < tap + 14 && <div style={{ position: "absolute", left: interpolate(frame, [T(86.9), tap], [900, 760], clamp), top: interpolate(frame, [T(86.9), tap], [1480, 1340], clamp), fontSize: 70 }}>👆</div>}
      {frame >= T(88.1) && <div style={{ position: "absolute", left: 90, right: 90, top: 1240, transform: `scale(${0.7 + 0.3 * p})`, opacity: p, background: "#fff", borderRadius: 34, padding: "28px 34px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#6B7280" }}>Add a comment…</div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, marginTop: 8 }}>💬 <span style={{ color: OR }}>NOCA</span></div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#374151", marginTop: 8 }}>for the link + full guide</div>
      </div>}
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={520}><Pill at={2} bg={INK} color={GOLD}>⛏ GITHUB GOLDMINE</Pill></Row>
        <Serif at={6} y={640} size={170}>NOCA</Serif>
        <Row y={880}><Pill at={12} bg={OR}>💬 comment NOCA</Pill></Row>
        <Row y={980}><Pill at={18} bg="#fff" color={INK} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
        <Mascot x={470} y={1120} prop="pick" at={14} px={11} />
      </div>
    </Stage>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 5.7, kind: "face", C: Hook },
  { a: 5.7, b: 11.45, kind: "full", C: Reveal },
  { a: 11.45, b: 22.2, kind: "split", C: Sky },
  { a: 22.2, b: 23.5, kind: "face", C: Trust },
  { a: 23.5, b: 34.2, kind: "full", C: Flip },
  { a: 34.2, b: 44.6, kind: "split", C: Keys },
  { a: 44.6, b: 46.1, kind: "face", C: Actually },
  { a: 46.1, b: 48.85, kind: "full", C: Train },
  { a: 48.85, b: 51.15, kind: "full", C: Cad },
  { a: 51.15, b: 53.15, kind: "full", C: Kicad },
  { a: 53.15, b: 54.0, kind: "face", C: Crazy },
  { a: 54.0, b: 60.4, kind: "full", C: Eight },
  { a: 60.4, b: 64.8, kind: "split", C: Clone },
  { a: 64.8, b: 68.3, kind: "face", C: Catch },
  { a: 68.3, b: 74.4, kind: "split", C: Model },
  { a: 74.4, b: 76.1, kind: "face", C: Like },
  { a: 76.1, b: 84.6, kind: "full", C: Destroy },
  { a: 84.6, b: D.duration, kind: "face", C: CTA },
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
const KEY = /^(NOCA|NVIDIA|Skydive|sandbox|router|approval|8|Claude|OpenAI|destroy|safe|recorded|keys)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= 84.7) return null;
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

export const Reel36: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const sfx: [number, string, number][] = [
    [0.9, "pop", 0.1], [2.9, "click", 0.08], [3.9, "pop", 0.08],
    [5.7, "swish", 0.06], [7.4, "glitch", 0.05], [8.5, "riser", 0.04], [8.85, "impact", 0.06], [9.86, "blip", 0.05], [10.26, "blip", 0.05], [10.62, "blip", 0.05], [10.98, "blip", 0.05],
    [11.45, "swish", 0.06], [15.9, "signal", 0.04], [17.48, "click", 0.08], [18.3, "click", 0.07], [19.4, "pop", 0.07], [19.94, "pop", 0.07], [20.76, "pop", 0.07],
    [22.2, "pop", 0.07], [23.5, "swish", 0.06], [24.3, "whoosh", 0.04], [26.54, "click", 0.09], [29.4, "pop", 0.07], [30.92, "click", 0.08], [31.8, "typing", 0.07], [32.96, "pop", 0.07],
    [34.2, "swish", 0.06], [35.5, "whoosh", 0.04], [36.1, "8bit_select", 0.05], [37.5, "pop", 0.07], [38.3, "ding", 0.08], [40.1, "typing", 0.07], [41.8, "notify", 0.06], [43.9, "click", 0.09], [44.0, "ding", 0.08],
    [44.6, "pop", 0.07], [46.1, "swish", 0.06], [48.2, "pop", 0.07], [48.85, "swish", 0.05], [50.14, "pop", 0.07], [51.15, "swish", 0.05], [52.0, "pop", 0.07], [53.15, "pop", 0.07],
    [54.0, "swish", 0.06], [56.12, "8bit_coin", 0.05], [58.0, "pop", 0.07], [59.2, "pop", 0.07], [60.4, "click", 0.08], [60.85, "typing", 0.07], [62.6, "typing", 0.06], [63.75, "typing", 0.06], [64.0, "ding", 0.07],
    [64.8, "pop", 0.07], [67.36, "8bit_select", 0.05], [68.3, "swish", 0.06], [71.42, "pop", 0.08], [71.5, "ding", 0.07], [72.24, "pop", 0.08], [72.7, "typing", 0.06], [73.3, "pop", 0.07],
    [74.4, "pop", 0.07], [76.1, "swish", 0.06], [77.26, "glitch", 0.06], [79.7, "typing", 0.08], [81.5, "click", 0.09], [81.9, "impact", 0.07], [82.9, "ding", 0.09],
    [85.3, "pop", 0.09], [87.4, "click", 0.1], [88.1, "pop", 0.1], [D.duration + 0.05, "8bit_levelup", 0.08],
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
      <Captions />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r36_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
