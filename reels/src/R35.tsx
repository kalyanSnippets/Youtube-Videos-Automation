import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r35_words.json";
import face from "../public/r/r35_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 35: 3 new Claude features (usernames, Home Screen widgets, dictation / Quick write). Cream Pop-out with a
   3-step chapter pill; real visuals = Claude Help Center + changelog captures (21 Dec 2026), real app logos, Mixkit stock.
   Plan notes from the Help Center: profiles and widgets need Pro/Max/Ultra; Quick write works on Free. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r35_aroll.mp4";
const MATTE = "r/r35_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R35_FRAMES = Math.ceil(END * FPS);
const CREAM = "#F1EDE5", INK = "#16181D", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
const SERIF = "'Playfair Display', serif";
const B = (n: string) => staticFile(`b/r35/${n}`);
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

/* ---------- chapter pill: the 3 features, current one lit ---------- */
const CH: [string, number, number][] = [["Usernames", 14.7, 42.9], ["Widgets", 42.9, 61.15], ["Dictation", 61.15, 92.3]];
const ChapterBar: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t < 14.7 || t >= 92.3) return null;
  const k = interpolate(t, [14.7, 15.0], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 22, display: "flex", justifyContent: "center", opacity: k, zIndex: 20 }}>
      <div style={{ display: "flex", gap: 8, padding: 8, borderRadius: 999, background: "rgba(22,24,29,0.92)", boxShadow: "0 10px 26px rgba(0,0,0,0.25)" }}>
        {CH.map(([n, a, b], i) => { const on = t >= a && t < b, done = t >= b; const fill = on ? interpolate(t, [a, b], [0, 1], clamp) : done ? 1 : 0; return (
          <div key={n} style={{ position: "relative", overflow: "hidden", borderRadius: 999, padding: "8px 20px", background: on ? "#2A2D35" : "transparent", fontFamily: INTER, fontWeight: 800, fontSize: 26, color: on ? "#fff" : done ? MINT : "#8C919C", transform: `scale(${on ? 1.04 : 1})` }}>
            {on && <div style={{ position: "absolute", left: 0, bottom: 0, height: 5, width: `${fill * 100}%`, background: OR }} />}
            {done ? "✓" : `${i + 1}`} {n}
          </div>); })}
      </div>
    </div>
  );
};
const PlanChip: React.FC<{ at: number; free?: boolean }> = ({ at, free }) => (
  <div style={{ position: "absolute", right: 60, top: 236, zIndex: 3 }}><Pill at={at} bg={free ? MINT : "#fff"} color={free ? "#fff" : INK} size={26}>{free ? "✓ Free plan too" : "Pro · Max · Ultra plans"}</Pill></div>
);
const SUP = "support.claude.com";

/* ---------- beats ---------- */
const Start: React.FC = () => { // full face hook
  const a = 0;
  return (
    <>
      <Row y={150}><Pill at={L(1.5, a)} bg="#fff" color={INK}><Img src={B("claude_color.svg")} style={{ width: 40, height: 40 }} /> Claude just launched</Pill></Row>
      <Serif at={L(2.38, a)} y={230} size={130} color="#fff">3 new features</Serif>
      <Row y={390}><Pill at={L(4.4, a)} bg={RED} size={32}>😬 startups should be worried</Pill></Row>
      <Row y={470}><Pill at={L(7.6, a)} bg={MINT} size={32}>⭐ best one works on the FREE plan</Pill></Row>
    </>
  );
};
const Roadmap: React.FC = () => { // full cream: the three features, best saved for last
  const a = 10.4; const frame = useCurrentFrame();
  const card = (i: number, at: number, icon: string, name: string, hl?: boolean) => (
    <Card x={60 + i * 330} y={470} w={300} h={360} at={at} style={hl ? { border: `5px solid ${OR}` } : undefined}>
      <div style={{ textAlign: "center", paddingTop: 34 }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, color: "#8C919C" }}>0{i + 1}</div>
        <div style={{ fontSize: 96, marginTop: 10 }}>{icon}</div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: hl ? OR : INK, marginTop: 10 }}>{name}</div>
      </div>
    </Card>
  );
  return (
    <Stage>
      <Serif at={2} y={200} size={110}>how to set up <span style={{ color: OR }}>each</span></Serif>
      {card(0, L(10.9, a), "🪪", "Usernames")}
      {card(1, L(11.2, a), "📱", "Widgets")}
      {card(2, L(12.6, a), "🎙️", "Dictation", true)}
      {frame >= L(12.9, a) && <div style={{ position: "absolute", left: 760, top: 400 }}><Pill at={L(12.9, a)} bg={OR} size={28}>🏆 saved for last</Pill></div>}
      <Serif at={L(13.86, a)} y={930} size={84}>stay till the end 👀</Serif>
      <Mascot x={470} y={1080} prop="star" at={L(11.6, a)} px={9} />
    </Stage>
  );
};
const UserPage: React.FC = () => { // "first one is Claude usernames... your own public page claude.ai/your username"
  const a = 14.7;
  return (
    <>
      <Screen a={a} src="p_user.png" url={SUP + " · Claude profile"} keys={[[14.7, 1.0, 960, 600], [16.6, 1.35, 1080, 480], [21.4, 1.5, 1000, 500]]} boxes={[
        { at: 16.1, x: 622, y: 442, w: 694, h: 36, c: OR, label: "your public @name" },
        { at: 19.6, x: 831, y: 486, w: 361, h: 36, c: MINT, label: "your own page", below: true },
      ]} />
      <Serif at={L(15.78, a)} y={112} size={76}>Claude <span style={{ color: OR }}>usernames</span></Serif>
      <PlanChip at={L(17.2, a)} />
      <Credit>Source: Claude Help Center</Credit>
    </>
  );
};
const Clone: React.FC = () => { // "showcase everything you built... people can clone anything you made"
  const a = 21.5;
  return (
    <>
      <Screen a={a} src="p_copy.png" url={SUP + " · Claude profile"} keys={[[21.5, 1.0, 960, 600], [25.6, 1.4, 1150, 460]]} boxes={[{ at: 26.94, x: 662, y: 360, w: 1103, h: 81, c: OR, label: "people can make their own copy" }]} />
      <Serif at={L(22.8, a)} y={112} size={76}>show off what you <span style={{ color: OR }}>built</span></Serif>
      <Credit>Source: Claude Help Center</Credit>
    </>
  );
};
const Steps: React.FC = () => { // set-up steps
  const a = 28.3;
  return (
    <>
      <Screen a={a} src="p_steps.png" url={SUP + " · Create your profile"} keys={[[28.3, 1.0, 960, 600], [30.2, 1.35, 1040, 500], [36.5, 1.35, 1040, 560]]} boxes={[
        { at: 30.74, x: 668, y: 373, w: 663, h: 36, c: OR },
        { at: 33.34, x: 668, y: 433, w: 400, h: 36, c: OR },
        { at: 35.26, x: 668, y: 553, w: 560, h: 36, c: OR },
        { at: 36.3, x: 668, y: 613, w: 344, h: 36, c: OR },
        { at: 39.4, x: 668, y: 718, w: 187, h: 36, c: MINT, label: "toggle ON", below: true },
      ]} />
      <Serif at={L(29.44, a)} y={112} size={76}>set it up in <span style={{ color: OR }}>1 minute</span></Serif>
      <div style={{ position: "absolute", right: 60, top: 236, zIndex: 3 }}>
        {([[30.74, "① bottom-left → your name"], [33.34, "② Create Claude profile"], [35.26, "③ username · name · bio · links"], [39.2, "④ Public profile ON"]] as [number, string][]).filter(([t]) => useCurrentFrame() >= L(t, a)).slice(-1).map(([t, s]) => <Pill key={s} at={L(t, a)} bg={INK} color={GOLD} size={28}>{s}</Pill>)}
      </div>
      <Credit>Source: Claude Help Center</Credit>
    </>
  );
};
const FirstCome: React.FC = () => (
  <>
    <Serif at={L(41.0, 40.9)} y={230} size={96} color="#fff">first come,</Serif>
    <Serif at={L(41.9, 40.9)} y={340} size={96} color={GOLD}>first served ⏱</Serif>
  </>
);
const WidgetsTop: React.FC = () => {
  const a = 42.9;
  return (
    <>
      <Screen a={a} src="w_top.png" url={SUP + " · Widgets for iOS"} keys={[[42.9, 1.0, 960, 600], [45.0, 1.3, 1100, 560]]} boxes={[{ at: 45.2, x: 622, y: 300, w: 1200, h: 110, c: OR, label: "ask Claude in a chat → Home Screen" }]} />
      <Serif at={L(44.22, a)} y={112} size={76}>phone <span style={{ color: OR }}>widgets</span> 📱</Serif>
      <PlanChip at={L(45.8, a)} />
      <Credit>Source: Claude Help Center</Credit>
    </>
  );
};
const PROMPT = "build me a widget for my phone home screen that shows today's tasks";
const WidgetPrompt: React.FC = () => { // "open the Claude app and type something like..."
  const frame = useCurrentFrame(); const a = 47.4;
  const n = Math.round(interpolate(frame, [L(50.42, a), L(53.1, a)], [0, PROMPT.length], clamp));
  return (
    <>
      <Clip src="mk_4915.mp4" from={1} pos="50% 50%" />
      {frame >= L(49.0, a) && <div style={{ position: "absolute", left: 90, right: 90, top: 470, zIndex: 3 }}>
        <Card x={0} y={0} w={900} h={200} at={L(49.0, a)}>
          <div style={{ padding: "22px 28px", display: "flex", gap: 18, alignItems: "flex-start" }}>
            <Img src={B("claude_color.svg")} style={{ width: 54, height: 54, flexShrink: 0 }} />
            <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 34, color: INK, lineHeight: 1.3 }}>{PROMPT.slice(0, n)}<span style={{ color: OR, opacity: Math.floor(frame / 8) % 2 ? 1 : 0 }}>|</span></div>
          </div>
        </Card>
      </div>}
      <div style={{ position: "absolute", left: 60, top: 236, zIndex: 3 }}><Pill at={L(53.62, a)} bg={MINT} size={28}>✓ Claude builds it · you check & tweak</Pill></div>
      <Serif at={L(48.5, a)} y={112} size={76}>just <span style={{ color: OR }}>ask</span> for it</Serif>
      <Credit>stock · Mixkit · example prompt</Credit>
    </>
  );
};
const WidgetSteps: React.FC = () => {
  const a = 56.1;
  return (
    <>
      <Screen a={a} src="w_ios.png" url={SUP + " · Add a widget"} keys={[[56.1, 1.0, 960, 600], [57.0, 1.35, 1060, 460]]} boxes={[
        { at: 56.44, x: 668, y: 336, w: 560, h: 36, c: OR, label: "long press → Edit" },
        { at: 59.3, x: 668, y: 456, w: 760, h: 36, c: MINT, label: "find Claude → place it", below: true },
      ]} />
      <Serif at={L(56.3, a)} y={112} size={76}>add it to your <span style={{ color: OR }}>home screen</span></Serif>
      <Credit>Source: Claude Help Center (iPhone steps)</Credit>
    </>
  );
};
const BestLast: React.FC = () => <><Serif at={L(61.3, 61.15)} y={230} size={92} color="#fff">saved the best</Serif><Serif at={L(62.2, 61.15)} y={340} size={92} color={GOLD}>for last 🏆</Serif></>;
const Dictation: React.FC = () => {
  const a = 63.5;
  return (
    <>
      <Screen a={a} src="q_top.png" url={SUP + " · Quick write"} keys={[[63.5, 1.0, 960, 600], [64.6, 1.3, 1200, 420]]} boxes={[
        { at: 65.36, x: 662, y: 453, w: 795, h: 36, c: MINT, label: "works on the FREE plan" , below: true },
        { at: 67.0, x: 622, y: 300, w: 1263, h: 81, c: OR },
      ]} />
      <Serif at={L(63.56, a)} y={112} size={76}>Claude <span style={{ color: OR }}>dictation</span> 🎙️</Serif>
      <PlanChip at={L(65.4, a)} free />
      <Credit>Official name: Quick write · Claude Help Center</Credit>
    </>
  );
};
const KeyCap: React.FC<{ at: number; x: number; y: number; label?: string }> = ({ at, x, y, label = "right ⌘" }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at);
  const down = Math.floor((frame - at) / 18) % 4 !== 3;
  return <div style={{ position: "absolute", left: x, top: y + (down ? 8 : 0), transform: `scale(${0.8 + 0.2 * k})`, opacity: k, padding: "22px 30px", borderRadius: 22, background: "#fff", border: "3px solid #D6D1C7", boxShadow: down ? "0 2px 0 #C9C2B5" : "0 10px 0 #C9C2B5, 0 18px 30px rgba(0,0,0,0.2)", fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK, zIndex: 4 }}>{label}</div>;
};
const DictStock: React.FC = () => { // "hold down a key, speak, and Claude types for you in almost any app"
  const a = 68.0; const frame = useCurrentFrame();
  return (
    <>
      <Clip src="mk_39774.mp4" from={1} pos="50% 50%" />
      <KeyCap at={L(68.2, a)} x={80} y={600} />
      <div style={{ position: "absolute", left: 340, top: 620, zIndex: 4 }}><Pill at={L(69.1, a)} bg={OR}>🎙 speak</Pill></div>
      <div style={{ position: "absolute", left: 600, top: 620, zIndex: 4 }}><Pill at={L(69.72, a)} bg={MINT}>⌨️ Claude types</Pill></div>
      <Serif at={L(68.46, a)} y={112} size={76}>hold · <span style={{ color: OR }}>speak</span> · done</Serif>
      {frame >= 0 && <Credit>stock · Mixkit</Credit>}
    </>
  );
};
const LOGOS: [string, string, number][] = [["gmail.svg", "#EA4335", 72.8], ["slack.svg", "#4A154B", 73.24], ["notion.svg", "#000000", 73.68], ["googledocs.svg", "#4285F4", 74.08]];
const Logos: React.FC = () => { // full cream: "Gmail, Slack, Notion, Google Docs, anything"
  const a = 72.6; const frame = useCurrentFrame();
  return (
    <Stage>
      <Serif at={2} y={230} size={100}>in almost <span style={{ color: OR }}>any app</span></Serif>
      {LOGOS.map(([src, c, t], i) => { const k = pop(frame, L(t, a), 9); if (frame < L(t, a)) return null; const x = 90 + i * 235, y = 500 + Math.sin((frame + i * 20) / 12) * 10; return (
        <div key={src} style={{ position: "absolute", left: x, top: y, width: 200, height: 200, borderRadius: 44, background: "#fff", boxShadow: "0 20px 40px rgba(40,30,20,0.16)", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${0.6 + 0.4 * k})`, opacity: k }}>
          <div style={{ width: 110, height: 110, background: c, WebkitMaskImage: `url(${B(src)})`, maskImage: `url(${B(src)})`, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat" }} />
        </div>); })}
      <Serif at={L(74.76, a)} y={790} size={96} color={OR}>anything ✨</Serif>
      <Mascot x={470} y={960} prop="key" at={L(73.0, a)} px={9} />
    </Stage>
  );
};
const DictSteps: React.FC = () => { // set-up: Settings > Desktop app > Dictate anywhere, permissions, key
  const a = 75.3;
  return (
    <>
      <Screen a={a} src="q_steps.png" url={SUP + " · Set up quick write"} keys={[[75.3, 1.0, 960, 600], [76.4, 1.35, 1100, 470], [84.8, 1.35, 1100, 560], [87.2, 1.35, 1050, 760]]} boxes={[
        { at: 76.98, x: 1003, y: 337, w: 329, h: 36, c: OR, label: "Settings → Desktop app" },
        { at: 79.6, x: 1040, y: 442, w: 253, h: 36, c: OR, label: "turn this on", below: true },
        { at: 81.04, x: 668, y: 552, w: 760, h: 36, c: OR, label: "microphone + accessibility", below: true },
        { at: 87.64, x: 788, y: 922, w: 413, h: 36, c: MINT, label: "e.g. right ⌘ on Mac" },
      ]} />
      <Serif at={L(75.5, a)} y={112} size={76}>turn it <span style={{ color: OR }}>on</span></Serif>
      <PlanChip at={L(76.0, a)} free />
      <Credit>Claude Desktop · Claude Help Center</Credit>
    </>
  );
};
const KeyDemo: React.FC = () => { // "click in any text box, hold the key and just speak" (illustration)
  const frame = useCurrentFrame(); const a = 88.6;
  const TXT = "Hey team, the new report is ready ✅";
  const n = Math.round(interpolate(frame, [L(91.0, a), L(92.1, a)], [0, TXT.length], clamp));
  return (
    <>
      <Card x={60} y={220} w={960} h={330} at={2}>
        <MacBar title="any app · text box" dark={false} />
        <div style={{ padding: "30px 34px", fontFamily: INTER, fontWeight: 600, fontSize: 40, color: INK }}>{TXT.slice(0, n)}<span style={{ color: OR, opacity: Math.floor(frame / 8) % 2 ? 1 : 0 }}>|</span></div>
      </Card>
      <KeyCap at={L(90.1, a)} x={90} y={600} />
      <div style={{ position: "absolute", left: 360, top: 616 }}><Pill at={L(91.1, a)} bg={OR}>🎙 just speak</Pill></div>
      <Serif at={L(88.7, a)} y={112} size={76}>click · hold · <span style={{ color: OR }}>speak</span></Serif>
      <div style={{ position: "absolute", left: 96, top: 500, fontFamily: INTER, fontWeight: 700, fontSize: 21, color: "#8C919C" }}>illustration</div>
    </>
  );
};
const CommentBox: React.FC = () => {
  const frame = useCurrentFrame(); const a = 92.3;
  const p = pop(frame, L(92.5, a), 9); const o = interpolate(frame, [L(95.5, a), L(95.8, a)], [1, 0], clamp);
  const tap = L(96.9, a); const fp = pop(frame, L(95.9, a), 8); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      {frame >= L(92.5, a) && <div style={{ position: "absolute", left: 90, right: 90, top: 1240, transform: `scale(${0.7 + 0.3 * p})`, opacity: p * o, background: "#fff", borderRadius: 34, padding: "28px 34px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#6B7280" }}>Add a comment…</div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, marginTop: 8 }}>💬 <span style={{ color: OR }}>CLAUDE</span></div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#374151", marginTop: 8 }}>+ your favourite: 1, 2 or 3?</div>
      </div>}
      {frame >= L(95.9, a) && <div style={{ position: "absolute", left: "50%", top: 1300, transform: `translate(-50%,0) scale(${(0.7 + 0.3 * fp) * press})`, opacity: fp, display: "flex", alignItems: "center", gap: 20, background: "#fff", borderRadius: 999, padding: "16px 20px 16px 30px", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>@ai_with_kalyan</span>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: "#fff", background: on ? MINT : OR, borderRadius: 999, padding: "10px 26px" }}>{on ? "Following ✓" : "Follow"}</span>
      </div>}
      {frame >= L(95.9, a) && frame < tap + 14 && <div style={{ position: "absolute", left: interpolate(frame, [L(95.9, a), tap], [900, 760], clamp), top: interpolate(frame, [L(95.9, a), tap], [1480, 1340], clamp), fontSize: 70 }}>👆</div>}
      <Row y={200}><Pill at={L(93.2, a)} bg="#fff" color={INK}>which one did you like most? 🤔</Pill></Row>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={500}><Pill at={2} bg="#fff" color={INK}><Img src={B("claude_color.svg")} style={{ width: 40, height: 40 }} /> 3 new Claude features</Pill></Row>
        <Serif at={6} y={640} size={92}>usernames · widgets</Serif>
        <Serif at={9} y={760} size={120} color={OR}>dictation</Serif>
        <Row y={940}><Pill at={12} bg={OR}>💬 comment CLAUDE</Pill></Row>
        <Row y={1040}><Pill at={18} bg="#fff" color={INK} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
        <Mascot x={470} y={1170} prop="star" at={14} px={11} />
      </div>
    </Stage>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 10.4, kind: "face", C: Start },
  { a: 10.4, b: 14.7, kind: "full", C: Roadmap },
  { a: 14.7, b: 21.5, kind: "split", C: UserPage },
  { a: 21.5, b: 28.3, kind: "split", C: Clone },
  { a: 28.3, b: 40.9, kind: "split", C: Steps },
  { a: 40.9, b: 42.9, kind: "face", C: FirstCome },
  { a: 42.9, b: 47.4, kind: "split", C: WidgetsTop },
  { a: 47.4, b: 56.1, kind: "split", C: WidgetPrompt },
  { a: 56.1, b: 61.15, kind: "split", C: WidgetSteps },
  { a: 61.15, b: 63.5, kind: "face", C: BestLast },
  { a: 63.5, b: 68.0, kind: "split", C: Dictation },
  { a: 68.0, b: 72.6, kind: "split", C: DictStock },
  { a: 72.6, b: 75.3, kind: "full", C: Logos },
  { a: 75.3, b: 88.6, kind: "split", C: DictSteps },
  { a: 88.6, b: 92.3, kind: "split", C: KeyDemo },
  { a: 92.3, b: D.duration, kind: "face", C: CommentBox },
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
const KEY = /^(Claude|claude\.ai|usernames?|widgets?|dictation|free|CLAUDE|Gmail|Slack|Notion|Google|Docs)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= 92.4) return null;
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

export const Reel35: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const sfx: [number, string, number][] = [
    [0.05, "pop", 0.12], [1.5, "pop", 0.08], [2.38, "ding", 0.1], [4.4, "pop", 0.08], [7.6, "pop", 0.08],
    [10.4, "swish", 0.06], [10.9, "pop", 0.07], [11.2, "pop", 0.07], [12.6, "pop", 0.08], [12.9, "ding", 0.08],
    [14.7, "swish", 0.06], [16.1, "pop", 0.07], [19.6, "ding", 0.08], [21.5, "click", 0.08], [26.94, "pop", 0.08],
    [28.3, "click", 0.08], [30.74, "click", 0.08], [33.34, "click", 0.08], [35.26, "typing", 0.07], [39.4, "ding", 0.09],
    [40.9, "pop", 0.08], [42.9, "swish", 0.06], [45.2, "pop", 0.07], [47.4, "click", 0.08], [50.42, "typing", 0.08], [53.62, "ding", 0.08],
    [56.1, "click", 0.08], [56.44, "pop", 0.07], [59.3, "pop", 0.07], [61.15, "pop", 0.08], [63.5, "swish", 0.06], [65.36, "ding", 0.1],
    [68.0, "click", 0.08], [69.1, "pop", 0.07], [69.72, "pop", 0.07], [72.6, "swish", 0.06], [72.8, "pop", 0.08], [73.24, "pop", 0.08], [73.68, "pop", 0.08], [74.08, "pop", 0.08],
    [75.3, "click", 0.08], [76.98, "click", 0.08], [79.6, "click", 0.08], [81.04, "pop", 0.07], [87.64, "ding", 0.08], [88.6, "click", 0.08], [91.0, "typing", 0.07],
    [92.5, "pop", 0.1], [96.9, "click", 0.1], [D.duration + 0.05, "8bit_levelup", 0.08],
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
      <ChapterBar />
      <Captions />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r35_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
