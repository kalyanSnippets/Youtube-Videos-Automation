import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r34_words.json";
import face from "../public/r/r34_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 34: Rattle (Anthropic's verified programming language). Cream Pop-out house style with real visuals:
   real captures of github.com/anthropics/rattle (README, recorded 21 Dec 2026: 27.7k stars, Apache-2.0,
   research preview), claude.com/product/claude-code, typesafe.ai (Jev), plus free Mixkit stock.
   Overlays stay light: labels, highlight boxes on the real README text, zooms. Times = seconds on the 102.8 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r34_aroll.mp4";
const MATTE = "r/r34_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R34_FRAMES = Math.ceil(END * FPS);
const CREAM = "#F1EDE5", INK = "#16181D", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
const SERIF = "'Playfair Display', serif";
const B = (n: string) => staticFile(`b/r34/${n}`);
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

/* ---------- beats ---------- */
const Start: React.FC = () => ( // full face: "Anthropic just launched a new programming language called Rattle"
  <>
    <Row y={150}><Pill at={2} bg="#fff" color={INK}><Img src={B("claude.svg")} style={{ width: 40, height: 40 }} /> Anthropic just launched</Pill></Row>
    <Serif at={L(1.9, 0)} y={260} size={92} color="#fff">a new programming language</Serif>
    <Serif at={L(3.82, 0)} y={480} size={190} color={GOLD}>Rattle</Serif>
  </>
);
const Models: React.FC = () => { // "top AI models... Claude is right up there"
  const a = 4.44;
  return (
    <>
      <Screen a={a} src="cc.png" url="claude.com/product/claude-code" keys={[[4.44, 1.0, 960, 600], [7.0, 1.0, 960, 600], [8.6, 1.55, 560, 420]]} boxes={[{ at: 8.8, x: 85, y: 290, w: 560, h: 110, c: OR }]} />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(5.2, a)} bg={INK} color={GOLD}>🏆 top AI models right now</Pill></div>
      <Serif at={L(8.8, a)} y={112} size={76} color={OR}>Claude</Serif>
      <Credit y={905}>claude.com</Credit>
    </>
  );
};
const Eighty: React.FC = () => { // full cream: "80% of their own code is written by Claude Code" (as said by Anthropic)
  const frame = useCurrentFrame(); const a = 10.36;
  const n = Math.round(interpolate(frame, [L(11.6, a), L(12.6, a)], [0, 80], { ...clamp, easing: Easing.out(Easing.cubic) }));
  const fill = n / 100;
  return (
    <Stage>
      <Row y={230}><Pill at={2} bg="#fff" color={INK}><Img src={B("claude.svg")} style={{ width: 38, height: 38 }} /> inside Anthropic</Pill></Row>
      <Serif at={L(11.6, a)} y={350} size={300} color={OR}>{n}%</Serif>
      <Serif at={L(13.0, a)} y={690} size={74}>of their own code</Serif>
      <Card x={140} y={820} w={800} h={70} at={L(13.0, a)} style={{ borderRadius: 999 }}>
        <div style={{ width: `${fill * 100}%`, height: "100%", background: OR, borderRadius: 999 }} />
      </Card>
      <Serif at={L(14.3, a)} y={930} size={84}>written by <span style={{ color: OR }}>Claude Code</span></Serif>
      <Row y={1090}><Pill at={L(15.0, a)} bg={INK} color="#fff" size={28}>🎙 as said by Anthropic</Pill></Row>
      <Burst x={540} y={500} at={L(12.6, a)} items={["✨", "💻"]} />
      <Mascot x={110} y={1240} prop="star" at={L(15.8, a)} px={9} />
    </Stage>
  );
};
const Speed: React.FC = () => { // "Claude Code writes thousands of lines of code in seconds"
  const a = 16.92;
  return (
    <>
      <Screen a={a} src="cc.png" url="claude.com/product/claude-code" keys={[[16.92, 1.6, 1270, 600], [21.3, 1.8, 1300, 680]]} boxes={[{ at: 18.6, x: 1190, y: 752, w: 560, h: 50, c: MINT, label: "agent at work" }]} />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(17.6, a)} bg={INK} color={GOLD}>⚡ thousands of lines · in seconds</Pill></div>
      <Serif at={L(20.4, a)} y={112} size={76} color={OR}>seconds.</Serif>
      <Credit y={905}>claude.com · Claude Code product page</Credit>
    </>
  );
};
const Check: React.FC = () => { // "is it actually correct? who is going to check all of it?"
  const a = 21.38;
  return (
    <>
      <Clip src="mk_29961.mp4" from={2} pos="50% 35%" />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(21.6, a)} bg="#fff" color={INK}>🤔 the big question</Pill></div>
      <div style={{ position: "absolute", right: 60, top: 236 }}><Pill at={L(22.8, a)} bg={RED}>is it correct?</Pill></div>
      <Serif at={L(24.32, a)} y={112} size={76}>who checks it all?</Serif>
      <Credit y={905}>stock · Mixkit</Credit>
    </>
  );
};
const Lines: React.FC = () => { // "humans can't keep up... reading 10,000 lines practically impossible"
  const frame = useCurrentFrame(); const a = 26.38;
  const n = Math.round(interpolate(frame, [L(28.4, a), L(30.4, a)], [0, 10000], { ...clamp, easing: Easing.out(Easing.cubic) }));
  return (
    <>
      <Clip src="mk_24063.mp4" from={3} pos="50% 40%" />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(26.6, a)} bg="#fff" color={INK}>🧍 humans can't keep up</Pill></div>
      {frame >= L(28.4, a) && <div style={{ position: "absolute", right: 70, top: 236 }}><Pill at={L(28.4, a)} bg={INK} color={GOLD}>📄 {n.toLocaleString()} lines</Pill></div>}
      <Serif at={L(31.2, a)} y={112} size={76} color={RED}>practically impossible</Serif>
      <Credit y={905}>stock · Mixkit</Credit>
    </>
  );
};
const Reveal: React.FC = () => { // full cream: the real repo
  const frame = useCurrentFrame(); const a = 32.68;
  const stars = interpolate(frame, [L(33.2, a), L(34.2, a)], [0, 27.7], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <Stage>
      <Serif at={L(33.0, a)} y={110} size={170} color={INK}>Rattle</Serif>
      <Card x={40} y={330} w={1000} h={680} at={2}>
        <MacBar title="github.com/anthropics/rattle" dark={false} />
        <OffthreadVideo src={B("gh.mp4")} muted style={{ width: 1000, height: 625, objectFit: "cover", objectPosition: "50% 0%" }} />
      </Card>
      <Row y={1050}><Pill at={L(33.2, a)} bg={INK} color={GOLD}>⭐ {stars.toFixed(1)}K stars</Pill><Pill at={L(33.7, a)} bg="#fff" color={INK}>Apache-2.0</Pill></Row>
      <Row y={1150}><Pill at={L(34.62, a)} bg={OR}>🦀 Rust-like language</Pill></Row>
      <Row y={1250}><Pill at={L(37.4, a)} bg={MINT}>✅ proves your code is correct</Pill></Row>
      <Row y={1350}><Pill at={L(38.2, a)} bg="#fff" color="#6B6F78" size={24}>research preview · checked 21 Dec 2026</Pill></Row>
    </Stage>
  );
};
const Contracts: React.FC = () => { // "you define rules... true before the function runs... true after"
  const a = 39.82;
  return (
    <>
      <Screen a={a} src="gh_overview.png" url="rattle · README · Overview" keys={[[39.82, 1.0, 960, 600], [41.2, 1.0, 960, 600], [42.6, 1.45, 620, 440]]} boxes={[
        { at: 45.74, x: 150, y: 384, w: 470, h: 34, c: OR, label: "true BEFORE it runs" },
        { at: 48.66, x: 150, y: 414, w: 590, h: 34, c: MINT, label: "true AFTER", below: true },
      ]} />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(40.98, a)} bg={INK} color={GOLD}>📝 code + rules you expect</Pill></div>
      <Serif at={L(45.74, a)} y={112} size={76}><span style={{ color: OR }}>requires</span> · <span style={{ color: MINT }}>ensures</span></Serif>
      <Credit y={905}>Source: Rattle README (real example)</Credit>
    </>
  );
};
const CODE: { at: number; text: React.ReactNode }[] = [
  { at: 50.6, text: <><span style={{ color: "#C792EA" }}>fn</span> <span style={{ color: "#82AAFF" }}>add</span>(a: u32, b: u32) -&gt; u32</> },
  { at: 53.6, text: <>  <span style={{ color: OR }}>requires</span> {"{ a + b <= u32::MAX }"}</> },
  { at: 56.58, text: <>  <span style={{ color: MINT }}>ensures</span>  {"{ result == a + b }"}</> },
  { at: 57.4, text: <>{"{ a + b }"}</> },
];
const AddEx: React.FC = () => { // "for example a simple add function..."
  const frame = useCurrentFrame(); const a = 50.24;
  return (
    <>
      <Card x={60} y={120} w={960} h={470} dark at={2}>
        <MacBar title="add.rt · example" />
        <div style={{ padding: "34px 36px", fontFamily: MONO, fontSize: 36, lineHeight: 1.7, color: "#D6D9E0", whiteSpace: "pre" }}>
          {CODE.map((l, i) => { const k = fadeIn(frame, L(l.at, a), 8); return <div key={i} style={{ opacity: k, transform: `translateX(${(1 - k) * 20}px)` }}>{l.text}</div>; })}
        </div>
      </Card>
      <div style={{ position: "absolute", right: 60, top: 40 }}><Pill at={L(50.3, a)} bg={INK} color={GOLD}>➕ for example</Pill></div>
      <div style={{ position: "absolute", left: 60, top: 612 }}><Pill at={L(54.5, a)} bg={OR} size={28}>the sum must fit the number type</Pill></div>
      <div style={{ position: "absolute", right: 60, top: 612 }}><Pill at={L(57.1, a)} bg={MINT} size={28}>result = A + B</Pill></div>
      <div style={{ position: "absolute", left: 96, top: 540, fontFamily: INTER, fontWeight: 700, fontSize: 21, color: "#C9CDD5" }}>illustration in Rattle's requires / ensures style</div>
    </>
  );
};
const Proves: React.FC = () => { // "the compiler and its proof system check... proves correct... machine code"
  const frame = useCurrentFrame(); const a = 59.04;
  const st = pop(frame, L(63.82, a), 10);
  return (
    <>
      <Screen a={a} src="gh_overview.png" url="rattle · README · Overview" keys={[[59.04, 1.4, 700, 560], [62.0, 1.4, 700, 600], [65.8, 1.4, 700, 660]]} boxes={[
        { at: 60.6, x: 96, y: 610, w: 1240, h: 32, c: OR, label: "contracts → proof obligations" },
        { at: 65.9, x: 96, y: 640, w: 1260, h: 62, c: MINT, label: "→ x86 Linux executable", below: true },
      ]} />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(59.2, a)} bg={INK} color={GOLD}>🔍 compiler + proof system</Pill></div>
      {frame >= L(63.82, a) && <div style={{ position: "absolute", right: 70, top: 250, transform: `rotate(-8deg) scale(${2.2 - 1.2 * st})`, opacity: Math.min(1, st * 1.5), border: `8px solid ${MINT}`, color: MINT, background: "rgba(255,255,255,0.92)", borderRadius: 18, padding: "10px 26px", fontFamily: INTER, fontWeight: 900, fontSize: 64 }}>✓ PROVED</div>}
      <Serif at={L(68.2, a)} y={112} size={74}>nothing left to <span style={{ color: OR }}>guess</span></Serif>
      <Credit y={905}>Source: Rattle README</Credit>
    </>
  );
};
const Jev: React.FC = () => { // "a tool called Jev from TypeSafe AI..."
  const a = 69.52;
  return (
    <>
      <Screen a={a} src="typesafe.png" url="typesafe.ai" keys={[[69.52, 1.0, 960, 600], [74.4, 1.15, 960, 640]]} />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(71.66, a)} bg="#fff" color={INK}>Jev · TypeSafe AI</Pill></div>
      <Serif at={L(73.0, a)} y={112} size={74}>same thing? 🤔</Serif>
      <Credit y={905}>typesafe.ai</Credit>
    </>
  );
};
const Different: React.FC = () => <Serif at={L(75.3, 74.48)} y={230} size={104} color="#fff">totally different jobs</Serif>;
const Versus: React.FC = () => { // full cream: Jev vs Rattle
  const a = 76.98; const frame = useCurrentFrame();
  const side = (x: number, at: number, img: string, title: string, what: string, line: string, c: string) => (
    <Card x={x} y={340} w={470} h={720} at={at}>
      <div style={{ height: 290, overflow: "hidden", borderBottom: "1px solid #E4E0D8" }}><Img src={B(img)} style={{ width: 470 * 1.25, height: 293 * 1.25, objectFit: "cover", marginLeft: -40 }} /></div>
      <div style={{ padding: "26px 28px" }}>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 74, color: INK }}>{title}</div>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: c, marginTop: 6 }}>{what}</div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#4A4E57", marginTop: 16, lineHeight: 1.35 }}>{line}</div>
      </div>
    </Card>
  );
  return (
    <Stage>
      <Serif at={2} y={150} size={110}>two different jobs</Serif>
      {side(50, L(77.0, a), "typesafe.png", "Jev", "an AI model", "gives typed answers + probabilities", "#6B6F78")}
      {side(560, L(80.56, a), "gh_top.png", "Rattle", "a programming language", "proves your code is right", OR)}
      <div style={{ position: "absolute", left: 490, top: 640, width: 100, height: 100, borderRadius: 99, background: INK, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 38, display: "flex", alignItems: "center", justifyContent: "center", opacity: fadeIn(frame, L(80.4, a)) }}>vs</div>
      <Row y={1110}><Pill at={L(81.4, a)} bg="#fff" color="#6B6F78" size={24}>Jev: typesafe.ai · Rattle: github.com/anthropics/rattle</Pill></Row>
      <Mascot x={470} y={1220} prop="glass" at={L(78.0, a)} px={9} />
    </Stage>
  );
};
const Why: React.FC = () => { // "that's exactly why Anthropic built it... faced this problem themselves"
  const a = 82.92;
  return (
    <>
      <Screen a={a} src="gh_why.png" url="rattle · README" keys={[[82.92, 1.0, 960, 600], [84.2, 1.35, 700, 560], [91.5, 1.45, 700, 590]]} boxes={[{ at: 84.9, x: 96, y: 582, w: 1240, h: 58, c: OR, label: "“…when LLMs write most code”" }]} />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(83.2, a)} bg="#fff" color={INK}><Img src={B("claude.svg")} style={{ width: 36, height: 36 }} /> why Anthropic built it</Pill></div>
      <Serif at={L(87.0, a)} y={112} size={70}>their <span style={{ color: OR }}>own</span> problem</Serif>
      <Credit y={905}>Source: Rattle README</Credit>
    </>
  );
};
const Story: React.FC = () => <Serif at={L(91.8, 91.54)} y={230} size={104} color="#fff">the whole story 📖</Serif>;
const Repo: React.FC = () => {
  const a = 93.22;
  return (
    <>
      <Screen a={a} src="gh_top.png" url="github.com/anthropics/rattle" keys={[[93.22, 1.0, 960, 600], [95.7, 1.06, 960, 580]]} boxes={[{ at: 93.6, x: 1700, y: 280, w: 180, h: 44, c: GOLD }]} />
      <div style={{ position: "absolute", left: 60, top: 30 }}><Pill at={L(93.5, a)} bg={INK} color={GOLD}>🔗 github.com/anthropics/rattle</Pill></div>
      <Serif at={L(94.92, a)} y={112} size={76} color={OR}>go check it out</Serif>
    </>
  );
};
const CommentBox: React.FC = () => {
  const frame = useCurrentFrame(); const a = 95.72;
  const p = pop(frame, L(98.4, a), 9); const o = interpolate(frame, [L(101.7, a), L(102.0, a)], [1, 0], clamp);
  const tap = L(96.9, a); const fp = pop(frame, L(96.0, a), 8); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      {frame >= L(96.0, a) && frame < L(98.3, a) && <div style={{ position: "absolute", left: "50%", top: 1300, transform: `translate(-50%,0) scale(${(0.7 + 0.3 * fp) * press})`, opacity: fp, display: "flex", alignItems: "center", gap: 20, background: "#fff", borderRadius: 999, padding: "16px 20px 16px 30px", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>@ai_with_kalyan</span>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: "#fff", background: on ? MINT : OR, borderRadius: 999, padding: "10px 26px" }}>{on ? "Following ✓" : "Follow"}</span>
      </div>}
      {frame >= L(96.0, a) && frame < tap + 14 && <div style={{ position: "absolute", left: interpolate(frame, [L(96.0, a), tap], [900, 760], clamp), top: interpolate(frame, [L(96.0, a), tap], [1480, 1340], clamp), fontSize: 70 }}>👆</div>}
      {frame >= L(98.4, a) && <div style={{ position: "absolute", left: 90, right: 90, top: 1240, transform: `scale(${0.7 + 0.3 * p})`, opacity: p * o, background: "#fff", borderRadius: 34, padding: "28px 34px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#6B7280" }}>Add a comment…</div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, marginTop: 8 }}>💬 <span style={{ color: OR }}>RATTLE</span></div>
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
        <Serif at={6} y={640} size={170}>Rattle</Serif>
        <Row y={880}><Pill at={12} bg={OR}>💬 comment RATTLE</Pill></Row>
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
  { a: 0, b: 4.44, kind: "face", C: Start },
  { a: 4.44, b: 10.36, kind: "split", C: Models },
  { a: 10.36, b: 16.92, kind: "full", C: Eighty },
  { a: 16.92, b: 21.38, kind: "split", C: Speed },
  { a: 21.38, b: 26.38, kind: "split", C: Check },
  { a: 26.38, b: 32.68, kind: "split", C: Lines },
  { a: 32.68, b: 39.82, kind: "full", C: Reveal },
  { a: 39.82, b: 50.24, kind: "split", C: Contracts },
  { a: 50.24, b: 59.04, kind: "split", C: AddEx },
  { a: 59.04, b: 69.52, kind: "split", C: Proves },
  { a: 69.52, b: 74.48, kind: "split", C: Jev },
  { a: 74.48, b: 76.98, kind: "face", C: Different },
  { a: 76.98, b: 82.92, kind: "full", C: Versus },
  { a: 82.92, b: 91.54, kind: "split", C: Why },
  { a: 91.54, b: 93.22, kind: "face", C: Story },
  { a: 93.22, b: 95.72, kind: "split", C: Repo },
  { a: 95.72, b: D.duration, kind: "face", C: CommentBox },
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
const KEY = /^(Rattle|Claude|Anthropic|80%|correct|Jev|RATTLE|10,000|prove|proves|Rust)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= 95.9) return null;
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

export const Reel34: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const sfx: [number, string, number][] = [
    [0.05, "pop", 0.12], [3.82, "ding", 0.1], [4.44, "swish", 0.06], [8.8, "pop", 0.08],
    [10.36, "swish", 0.06], [11.6, "riser", 0.05], [12.6, "impact", 0.06], [15.0, "pop", 0.07],
    [16.92, "click", 0.08], [18.6, "pop", 0.07], [21.38, "swish", 0.06], [22.8, "pop", 0.08], [26.38, "click", 0.08], [28.4, "8bit_coin", 0.05],
    [32.68, "swish", 0.06], [33.2, "8bit_coin", 0.06], [34.62, "pop", 0.08], [37.4, "ding", 0.1],
    [39.82, "click", 0.08], [45.74, "pop", 0.08], [48.66, "pop", 0.08], [50.24, "click", 0.08], [50.6, "typing", 0.08], [53.6, "typing", 0.07], [56.58, "typing", 0.07],
    [59.04, "swish", 0.06], [60.6, "pop", 0.07], [63.82, "impact", 0.07], [65.9, "ding", 0.09],
    [69.52, "click", 0.08], [74.48, "pop", 0.08], [76.98, "swish", 0.06], [80.56, "pop", 0.08], [82.92, "click", 0.08], [84.9, "pop", 0.07],
    [91.54, "pop", 0.08], [93.22, "swish", 0.06], [96.9, "click", 0.1], [98.4, "pop", 0.1], [D.duration + 0.05, "8bit_levelup", 0.08],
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
      <Music src="r/r34_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
