import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/l1b_words.json";
import cues from "../public/r/l1b_cues.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { ICONS } from "./l1icons";

/* L1b "What Are AI Agents?" — Canvas Board long-form (16:9). A new cut of the raw take (IMG_2024.MOV), ~7:10.
   One light dot-grid board with ten numbered stations; a camera glides between them; Kalyan is a cut-out at the
   bottom right; word-pill captions; paper cut-out AI scenes (made by the creator in Muse) inside the stations;
   real page recordings in browser cards. Times come from l1b_cues.json (word starts on the new cut). */

const D = data as unknown as ReelData;
const C = cues as Record<string, number>;
const c = (k: string, d = 0) => (C[k] ?? 1e5) + d;
const OUTRO = 4;
const END = D.duration + OUTRO;
export const L1B_FRAMES = Math.ceil(END * FPS);
const HAVE_CLIPS = false;
const SHOW_SLOTS = false;

/* ---------- palette ---------- */
const BG = "#F8F9FD", INK = "#111827", MUTED = "#6B7280", LINE = "#E4E7EF", DOT = "#D5DAE6";
const BLUE = "#2F6BFF", GREEN = "#10B981", ORANGE = "#FF5C38", RED = "#EF4444", GOLD = "#F5B83D", PAPER = "#FBF3E4";
const SHADOW = "0 18px 40px rgba(17,24,39,0.08), 0 2px 6px rgba(17,24,39,0.05)";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const backE = Easing.out(Easing.back(1.5));
const io = Easing.inOut(Easing.cubic);
const useT = () => useCurrentFrame() / FPS;
const prog = (t: number, a: number, d = 0.3, e: (x: number) => number = backE) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: e });
const lin = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const vis = (t: number, a: number, b = 1e9) => t >= a && t < b;

/* ---------- full-screen face windows ---------- */
const FACE: [number, number][] = [[0, c("logos", -0.1)], [c("what", -0.1), c("everywhere", -0.1)], [c("comments", -0.15), D.duration]];
const inFace = (t: number) => FACE.some(([a, b]) => t >= a && t < b);
const faceK = (t: number) => Math.max(0, ...FACE.map(([a, b]) => Math.min(lin(t, a - 0.01, a + 0.25), 1 - lin(t, b - 0.25, b))));

/* ---------- the map ---------- */
type St = { id: number; name: string; x: number; y: number; t: number };
const ST: St[] = [
  { id: 1, name: "The hook", x: 800, y: 600, t: c("logos", -0.2) },
  { id: 2, name: "Talks vs does", x: 2300, y: 600, t: c("s1", -0.2) },
  { id: 3, name: "The definition", x: 3800, y: 600, t: c("anthropic", -0.2) },
  { id: 4, name: "Four parts", x: 5300, y: 600, t: c("s2", -0.2) },
  { id: 5, name: "The loop, live", x: 5300, y: 1700, t: c("s3", -0.2) },
  { id: 6, name: "Workflow vs agent", x: 3800, y: 1700, t: c("s4", -0.2) },
  { id: 7, name: "Where it came from", x: 2300, y: 1700, t: c("s5", -0.2) },
  { id: 8, name: "Always-on agents", x: 800, y: 1700, t: c("s6", -0.2) },
  { id: 9, name: "Run it yourself", x: 800, y: 2800, t: c("promised", -0.2) },
  { id: 10, name: "More kinds + safety", x: 2300, y: 2800, t: c("kinds", -0.2) },
];
const ZW = 1160, ZH = 800;
const CX = 790, CY = 548, SC = 1.1;
const WHOLE: [number, number, number] = [3050, 1700, 0.255];
const RECAP = c("recap", -0.2);
const KEYS: [number, number, number, number, number][] = [
  [0, 0, 800, 600, SC * 1.08],
  [ST[0].t, 1.0, 800, 600, SC],
  ...ST.slice(1).map((s) => [s.t - 0.15, 0.75, s.x, s.y, SC] as [number, number, number, number, number]),
  [RECAP, 1.6, WHOLE[0], WHOLE[1], WHOLE[2]],
];
const cam = (t: number) => {
  let i = 0; for (let k = 0; k < KEYS.length; k++) if (KEYS[k][0] <= t) i = k;
  const k = KEYS[i], p = KEYS[Math.max(0, i - 1)];
  const u = k[1] ? io(Math.min(1, Math.max(0, (t - k[0]) / k[1]))) : 1;
  const travel = Math.hypot(k[2] - p[2], k[3] - p[3]) > 300 && i < KEYS.length - 1 ? Math.sin(Math.PI * u) * 0.16 : 0;
  const hold = Math.max(0, t - k[0] - k[1]);
  const drift = i === KEYS.length - 1 ? 1 : 1 + 0.025 * Math.min(1, hold / 12);
  return { x: p[2] + (k[2] - p[2]) * u, y: p[3] + (k[3] - p[3]) * u, s: (p[4] + (k[4] - p[4]) * u) * (1 - travel) * drift };
};
const stationAt = (t: number) => { let s = ST[0]; for (const x of ST) if (x.t <= t) s = x; return s; };

/* ---------- small parts ---------- */
const Txt: React.FC<{ size?: number; w?: number; c?: string; mono?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ size = 32, w = 700, c: col = INK, mono, children, style }) => (
  <div style={{ fontFamily: mono ? MONO : INTER, fontWeight: w, fontSize: size, color: col, lineHeight: 1.15, letterSpacing: mono ? 0 : -0.5, ...style }}>{children}</div>
);
const Card: React.FC<{ x: number; y: number; w: number; h?: number; at: number; until?: number; children?: React.ReactNode; pad?: number; style?: React.CSSProperties }> = ({ x, y, w, h, at, until = 1e9, children, pad = 0, style }) => {
  const t = useT(); if (t < at || t >= until + 0.3) return null; const k = prog(t, at, 0.32); const o = 1 - lin(t, until, until + 0.3);
  return <div style={{ position: "absolute", left: x, top: y + 40 * (1 - k), width: w, height: h, padding: pad, boxSizing: "border-box", borderRadius: 24, background: "#fff", border: `1px solid ${LINE}`, boxShadow: SHADOW, opacity: Math.min(1, k * 1.6) * o, transform: `scale(${0.88 + 0.12 * k})`, ...style }}>{children}</div>;
};
const Chip: React.FC<{ x: number; y: number; at: number; until?: number; c?: string; solid?: boolean; size?: number; rot?: number; icon?: string; children: React.ReactNode }> = ({ x, y, at, until = 1e9, c: col = BLUE, solid, size = 30, rot = 0, icon, children }) => {
  const t = useT(); if (t < at || t >= until + 0.25) return null; const k = prog(t, at, 0.28, Easing.out(Easing.back(2.2))); const o = 1 - lin(t, until, until + 0.25);
  return <div style={{ position: "absolute", left: x, top: y, display: "inline-flex", alignItems: "center", gap: 12, padding: `${size * 0.32}px ${size * 0.7}px`, borderRadius: 999, whiteSpace: "nowrap", background: solid ? col : "#fff", border: `2px solid ${col}`, color: solid ? "#fff" : col, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: SHADOW, opacity: o, transform: `scale(${k}) rotate(${rot}deg)`, transformOrigin: "0% 50%" }}>
    {icon && <span style={{ fontFamily: MONO, fontWeight: 800 }}>{icon}</span>}{children}
  </div>;
};
const Stamp: React.FC<{ x: number; y: number; at: number; c: string; rot?: number; size?: number; children: React.ReactNode }> = ({ x, y, at, c: col, rot = -8, size = 64, children }) => {
  const t = useT(); if (t < at) return null; const k = interpolate(t, [at, at + 0.18], [2.4, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return <div style={{ position: "absolute", left: x, top: y, padding: "10px 26px", border: `6px solid ${col}`, borderRadius: 16, color: col, fontFamily: INTER, fontWeight: 900, fontSize: size, letterSpacing: 1, textTransform: "uppercase", background: "rgba(255,255,255,0.88)", transform: `rotate(${rot}deg) scale(${k})`, opacity: lin(t, at, at + 0.08), whiteSpace: "nowrap" }}>{children}</div>;
};
const Logo: React.FC<{ n: string; size: number; c?: string }> = ({ n, size, c: col = INK }) => (
  <svg viewBox="0 0 24 24" width={size} height={size}><path d={ICONS[n]} fill={col} /></svg>
);
const LogoTile: React.FC<{ n: string; size: number; at: number; x: number; y: number; label: string; c?: string }> = ({ n, size, at, x, y, label, c: col = INK }) => {
  const t = useT(); if (t < at) return null; const k = prog(t, at, 0.32, Easing.out(Easing.back(2)));
  return <div style={{ position: "absolute", left: x, top: y, width: size, textAlign: "center", transform: `scale(${k})` }}>
    <div style={{ width: size, height: size, borderRadius: size * 0.24, background: "#fff", border: `1px solid ${LINE}`, boxShadow: SHADOW, display: "flex", alignItems: "center", justifyContent: "center" }}><Logo n={n} size={size * 0.56} c={col} /></div>
    <Txt size={26} w={800} style={{ marginTop: 12 }}>{label}</Txt>
  </div>;
};
const Typed: React.FC<{ text: string; a: number; b: number }> = ({ text, a, b }) => {
  const t = useT(); const n = Math.round(text.length * lin(t, a, b)); const caret = t < b + 0.6 && Math.floor(t * 2.5) % 2 === 0;
  return <>{text.slice(0, n)}<span style={{ opacity: caret ? 1 : 0, color: BLUE }}>|</span></>;
};
const Count: React.FC<{ a: number; b: number; from: number; to: number }> = ({ a, b, from, to }) => {
  const t = useT(); return <>{Math.round(from + (to - from) * lin(t, a, b))}</>;
};
const Tick: React.FC<{ ok?: boolean; size?: number }> = ({ ok = true, size = 34 }) => (
  <div style={{ width: size, height: size, borderRadius: 99, background: ok ? GREEN : RED, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: size * 0.6, flex: "none" }}>{ok ? "✓" : "✕"}</div>
);
/* a browser card that plays one of our page recordings */
const Page: React.FC<{ src: string; url: string; x: number; y: number; w: number; at: number; until: number; len: number; ratio?: number }> = ({ src, url, x, y, w, at, until, len, ratio = 648 / 1110 }) => {
  const h = w * ratio; const win = Math.max(0.5, until - at); const rate = Math.min(1.6, Math.max(0.5, len / win));
  return <Card x={x} y={y} w={w} at={at} until={until} style={{ overflow: "hidden" }}>
    <div style={{ height: 40, display: "flex", alignItems: "center", gap: 8, padding: "0 16px", borderBottom: `1px solid ${LINE}`, background: "#F3F4F8" }}>
      {["#FF5F57", "#FEBC2E", "#28C840"].map((cc) => <div key={cc} style={{ width: 13, height: 13, borderRadius: 99, background: cc }} />)}
      <div style={{ marginLeft: 12, padding: "4px 14px", borderRadius: 8, background: "#fff", border: `1px solid ${LINE}`, fontFamily: MONO, fontSize: 17, color: MUTED }}>{url}</div>
    </div>
    <div style={{ width: w, height: h, overflow: "hidden", background: "#fff" }}>
      <Sequence from={f(at)} durationInFrames={f(win + 0.4)} layout="none">
        <OffthreadVideo src={staticFile(`b/l1b/${src}.mp4`)} muted playbackRate={rate} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </Sequence>
    </div>
  </Card>;
};
/* a paper cut-out scene (AI-generated in Muse by the creator) */
const Paper: React.FC<{ n: number; x: number; y: number; w: number; at: number; until?: number; tag: string }> = ({ n, x, y, w, at, until, tag }) => {
  if (!HAVE_CLIPS && !SHOW_SLOTS) return null;
  const end = until ?? at + 7; const h = w * 9 / 16;
  return <Card x={x} y={y} w={w} h={h + 58} at={at} until={end} style={{ overflow: "hidden", background: PAPER }}>
    <div style={{ width: w, height: h, overflow: "hidden", borderBottom: `1px solid ${LINE}`, position: "relative" }}>
      {HAVE_CLIPS ? <Sequence from={f(at)} durationInFrames={f(end - at + 0.4)} layout="none">
        <OffthreadVideo src={staticFile(`b/l1b/ai_${String(n).padStart(2, "0")}.mp4`)} muted playbackRate={Math.min(1.4, Math.max(0.7, 7 / (end - at)))} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </Sequence> : <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "repeating-linear-gradient(45deg,#F6E7CC,#F6E7CC 18px,#FBF3E4 18px,#FBF3E4 36px)" }}><Txt size={34} w={800} c="#B98A22">paper scene {n}</Txt></div>}
      <div style={{ position: "absolute", right: 12, top: 12, padding: "5px 12px", borderRadius: 99, background: "rgba(17,24,39,0.55)", fontFamily: INTER, fontWeight: 600, fontSize: 16, color: "#fff" }}>AI-generated scene</div>
    </div>
    <div style={{ height: 58, display: "flex", alignItems: "center", padding: "0 22px", gap: 12 }}><div style={{ width: 12, height: 12, borderRadius: 99, background: ORANGE }} /><Txt size={26} w={800}>{tag}</Txt></div>
  </Card>;
};
const Src: React.FC<{ x: number; y: number; at: number; children: React.ReactNode }> = ({ x, y, at, children }) => {
  const t = useT(); if (t < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, opacity: lin(t, at, at + 0.3), fontFamily: INTER, fontWeight: 600, fontSize: 18, color: MUTED }}>{children}</div>;
};

/* ---------- links + zones ---------- */
const Links: React.FC = () => {
  const t = useT();
  return <svg width={6400} height={3600} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
    {ST.slice(1).map((B, i) => {
      const A = ST[i]; const on = B.t; const live = t >= on - 0.2; const k = lin(t, on - 0.2, on + 0.5); const len = Math.hypot(B.x - A.x, B.y - A.y);
      return <g key={i}>
        <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={DOT} strokeWidth={9} strokeDasharray="4 24" strokeLinecap="round" />
        {live && <line x1={A.x} y1={A.y} x2={A.x + (B.x - A.x) * k} y2={A.y + (B.y - A.y) * k} stroke={BLUE} strokeWidth={9} strokeLinecap="round" opacity={0.85} />}
        {live && [0, 1, 2, 3, 4].map((j) => { const p = ((t - on) * 300 / len + j / 5) % 1; return p >= 0 ? <circle key={j} cx={A.x + (B.x - A.x) * p} cy={A.y + (B.y - A.y) * p} r={14} fill="#fff" stroke={BLUE} strokeWidth={6} /> : null; })}
      </g>;
    })}
  </svg>;
};
const Zone: React.FC<{ s: St; children?: React.ReactNode }> = ({ s, children }) => {
  const t = useT(); const live = t >= s.t - 0.3;
  return <div style={{ position: "absolute", left: s.x - ZW / 2, top: s.y - ZH / 2, width: ZW, height: ZH }}>
    <div style={{ position: "absolute", inset: 0, borderRadius: 40, background: "rgba(255,255,255,0.6)", border: `3px ${live ? "solid" : "dashed"} ${live ? "#DCE3F5" : DOT}` }} />
    <div style={{ position: "absolute", left: 30, top: -28, padding: "8px 20px", borderRadius: 999, background: live ? INK : "#fff", border: `2px solid ${live ? INK : DOT}`, fontFamily: MONO, fontWeight: 700, fontSize: 26, color: live ? "#fff" : MUTED }}>{String(s.id).padStart(2, "0")} · {s.name}</div>
    {t > s.t - 1.5 && t < (ST[s.id]?.t ?? RECAP) + 1.5 ? children : t >= RECAP ? children : null}
  </div>;
};

/* ---------- stations (local coords 0..1160 x 0..800) ---------- */
const S1: React.FC = () => {
  const t = useT(); const n = [c("keeps"), c("keeps", 0.7), c("msg")];
  const NOTE = [["Claude", "Your morning brief is ready"], ["Meta AI", "Ready to book. Approve?"], ["ChatGPT", "I finished the research"]];
  return <>
    <LogoTile n="openai" size={130} at={c("logos")} x={60} y={70} label="OpenAI" />
    <LogoTile n="meta" size={130} at={c("logos", 0.35)} x={230} y={70} label="Meta" c="#0866FF" />
    <LogoTile n="anthropic" size={130} at={c("logos", 0.7)} x={400} y={70} label="Anthropic" c="#D97757" />
    <Card x={640} y={50} w={440} h={560} at={c("logos", 0.9)} pad={22} style={{ background: "#16181D", border: "none" }}>
      <Txt size={64} w={300} c="#fff" style={{ textAlign: "center", marginTop: 14 }}>2:14</Txt>
      <Txt size={20} w={600} c="#9096A0" style={{ textAlign: "center", marginBottom: 20 }}>App closed · phone locked</Txt>
      {NOTE.map(([a, b], i) => t >= n[i] ? <div key={i} style={{ margin: "0 0 14px", padding: "14px 18px", borderRadius: 18, background: "rgba(255,255,255,0.92)", transform: `translateY(${(1 - prog(t, n[i], 0.3)) * -30}px)`, opacity: prog(t, n[i], 0.3) }}>
        <Txt size={20} w={800}>{a} <span style={{ color: MUTED, fontWeight: 600 }}>· now</span></Txt><Txt size={22} w={600} c="#374151">{b}</Txt>
      </div> : null)}
    </Card>
    <Chip x={60} y={330} at={c("keeps")} c={ORANGE} solid size={30}>keeps working after you close the app</Chip>
    <Chip x={60} y={410} at={c("msg")} c={BLUE} solid size={30}>…and messages you first</Chip>
    <Paper n={1} x={60} y={490} w={440} at={c("msg", 0.3)} until={c("what")} tag="It messages you first" />
    <Chip x={60} y={250} at={c("everywhere")} c={INK} size={30}>AI agents · everywhere</Chip>
    <Chip x={60} y={520} at={c("step")} c={GREEN} icon="✓" size={30}>step by step</Chip>
    <Chip x={60} y={600} at={c("nocode")} c={GREEN} icon="✓" size={30}>no coding</Chip>
    <Chip x={60} y={680} at={c("scary")} c={GREEN} icon="✓" size={30}>nothing scary</Chip>
  </>;
};
const S2: React.FC = () => {
  const t = useT();
  return <>
    <Card x={50} y={60} w={520} h={300} at={c("type", -0.2)} until={c("think")} pad={26}>
      <Txt size={22} w={700} c={MUTED} mono>chatbot</Txt>
      <div style={{ marginTop: 16, marginLeft: 120, padding: "14px 20px", borderRadius: 18, background: BLUE, color: "#fff", fontFamily: INTER, fontWeight: 700, fontSize: 26 }}><Typed text="What's the best laptop for me?" a={c("type")} b={c("type", 1.2)} /></div>
      {t >= c("answer") && <div style={{ marginTop: 14, marginRight: 90, padding: "14px 20px", borderRadius: 18, background: "#EEF1F6", fontFamily: INTER, fontWeight: 600, fontSize: 24, opacity: prog(t, c("answer"), 0.3) }}>Here are 3 good options…</div>}
    </Card>
    <Stamp x={80} y={380} at={c("chatbot1")} c={MUTED} rot={-6} size={44}>that's it</Stamp>
    <Chip x={600} y={90} at={c("talks")} c={MUTED} size={40}>chatbot → talks</Chip>
    <Chip x={600} y={170} at={c("does")} c={ORANGE} solid size={40}>agent → does</Chip>
    <Paper n={2} x={600} y={260} w={500} at={c("does", 0.2)} until={c("think", 0.1)} tag="Meet Pip, our agent" />
    <Card x={50} y={80} w={500} h={300} at={c("lost")} until={c("driver", -0.2)} pad={26}>
      <Txt size={22} w={700} c={MUTED} mono>you're lost · you call a friend</Txt>
      {[["turn left", c("turn")], ["turn right", c("turn", 0.5)], ["…now left again?", c("turn", 1.0)]].map(([s, a], i) => t >= (a as number) ? <div key={i} style={{ marginTop: 14, padding: "12px 18px", borderRadius: 16, background: "#EEF1F6", fontFamily: INTER, fontWeight: 700, fontSize: 28, width: "fit-content" }}>📞 {s}</div> : null)}
    </Card>
    <Chip x={50} y={420} at={c("chatbot2")} until={c("driver", -0.2)} c={MUTED} size={32}>= a chatbot</Chip>
    <Paper n={3} x={40} y={110} w={640} at={c("driver", -0.1)} until={c("anthropic", 0.2)} tag="A driver picks you up · and reroutes" />
    <Stamp x={300} y={640} at={c("another")} c={GREEN} rot={-7} size={46}>takes another road</Stamp>
    <Chip x={720} y={520} at={c("isagent")} c={ORANGE} solid size={34}>= an agent</Chip>
  </>;
};
const S3: React.FC = () => (
  <>
    <Page src="anthropic" url="anthropic.com/engineering/building-effective-agents" x={40} y={60} w={600} at={c("anthropic")} until={c("s2", 0.3)} len={7.9} />
    <Card x={680} y={70} w={440} at={c("directs", -1.2)} pad={28}>
      <Txt size={20} w={700} c={MUTED} mono>ANTHROPIC · DEC 2024</Txt>
      <Txt size={34} w={800} style={{ marginTop: 12 }}>"…a system where the AI <span style={{ color: BLUE }}>directs its own steps</span> and its own tools."</Txt>
      <Txt size={18} w={600} c={MUTED} style={{ marginTop: 12 }}>Paraphrased from "Building effective agents"</Txt>
    </Card>
    <Stamp x={700} y={470} at={c("goal")} c={ORANGE} rot={-6} size={50}>you give the goal</Stamp>
    <Chip x={700} y={600} at={c("goal", 1.2)} c={BLUE} solid size={30}>the AI figures out how</Chip>
  </>
);
const PARTS: { k: string; name: string; ico: string; sub: string; c: string }[] = [
  { k: "brain", name: "Brain", ico: "◎", sub: "the AI model · Claude, GPT", c: BLUE },
  { k: "alone", name: "Tools", ico: "⚒", sub: "web · files · browser · commands · email", c: ORANGE },
  { k: "memory", name: "Memory", ico: "▤", sub: "the job · what it tried · you", c: GREEN },
  { k: "loop", name: "Loop", ico: "↻", sub: "plan → act → check → repeat", c: GOLD },
];
const S4: React.FC = () => {
  const t = useT(); const spin = (t - c("loop")) * 140;
  return <>
    <Txt size={44} w={900} style={{ position: "absolute", left: 50, top: 50, opacity: lin(t, c("four"), c("four", 0.3)) }}>Every agent = <span style={{ color: ORANGE }}><Count a={c("four")} b={c("four", 0.6)} from={0} to={4} /></span> parts</Txt>
    {PARTS.map((p, i) => <Card key={p.k} x={50 + (i % 2) * 290} y={140 + Math.floor(i / 2) * 230} w={270} h={210} at={c(p.k)} pad={22} style={{ borderTop: `8px solid ${p.c}` }}>
      <div style={{ fontSize: 54, color: p.c, fontFamily: MONO, fontWeight: 800, transform: p.k === "loop" && t > c("loop") ? `rotate(${spin}deg)` : undefined, width: 60, textAlign: "center" }}>{p.ico}</div>
      <Txt size={36} w={900} style={{ marginTop: 6 }}>{p.name}</Txt>
      <Txt size={20} w={600} c={MUTED} style={{ marginTop: 6 }}>{p.sub}</Txt>
    </Card>)}
    {[["search the web", 0], ["read a file", 0.5], ["open a browser", 1.0], ["run a command", 1.5], ["send an email", 2.0]].map(([s, d], i) =>
      <Chip key={i} x={640} y={70 + i * 68} at={c("hands", 0.4 + (d as number))} until={c("memory", 0.3)} c={ORANGE} size={26}>{s}</Chip>)}
    {[["plan", 0], ["act", 0.4], ["check", 0.8], ["repeat", 1.2]].map(([s, d], i) =>
      <Chip key={i} x={660 + (i % 2) * 210} y={80 + Math.floor(i / 2) * 80} at={c("plan", d as number)} until={c("recap4", -0.1)} c={GOLD} solid size={30}>{s}</Chip>)}
    <Paper n={4} x={640} y={80} w={480} at={c("recap4", -0.1)} until={c("s3", 0.2)} tag="Brain · tools · memory · loop" />
    <Stamp x={600} y={470} at={c("remember", 1.0)} c={ORANGE} rot={-6} size={44}>remember these 4</Stamp>
  </>;
};
const LOG: [string, string, boolean | null][] = [
  ["searches", "Search news · open 3 pages", true],
  ["broken", "Page 2 · link broken (404)", false],
  ["different", "Try a different source", true],
  ["saves", "Save notes → notes.md", true],
  ["official", "Read notes · one tool has no official link", null],
  ["finds", "Find the official link", true],
  ["brief", "Write the brief", true],
];
const S5: React.FC = () => {
  const t = useT();
  return <>
    <Card x={40} y={50} w={640} h={700} at={c("task", -0.3)} style={{ overflow: "hidden" }}>
      <div style={{ height: 44, display: "flex", alignItems: "center", gap: 8, padding: "0 18px", background: "#16181D" }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((cc) => <div key={cc} style={{ width: 13, height: 13, borderRadius: 99, background: cc }} />)}
        <Txt size={18} w={700} c="#9096A0" mono style={{ marginLeft: 12 }}>agent · task</Txt>
        <Txt size={18} w={700} c={t < c("brief", 0.6) ? GOLD : GREEN} mono style={{ marginLeft: "auto" }}>{t < c("brief", 0.6) ? "● working" : "● done"}</Txt>
      </div>
      <div style={{ padding: 24 }}>
        <Txt size={18} w={700} c={MUTED} mono>GOAL</Txt>
        <Txt size={28} w={800} style={{ marginTop: 6, minHeight: 70 }}><Typed text="Find this week's new AI tools and write me a short brief" a={c("task", 0.6)} b={c("task", 2.6)} /></Txt>
        {LOG.map(([k, s, ok], i) => t >= c(k) ? <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 14, padding: "10px 14px", borderRadius: 12, background: ok === false ? "#FDECEC" : "#F5F7FB", opacity: prog(t, c(k), 0.25), transform: `translateX(${(1 - prog(t, c(k), 0.25)) * -30}px)` }}>
          {ok === null ? <div style={{ width: 34, height: 34, borderRadius: 99, background: GOLD, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontFamily: INTER }}>!</div> : <Tick ok={ok} />}
          <Txt size={23} w={700} mono c={ok === false ? RED : INK}>{s}</Txt>
        </div> : null)}
      </div>
    </Card>
    <Txt size={18} w={600} c={MUTED} style={{ position: "absolute", left: 48, top: 762 }}>Illustration, not a recording</Txt>
    <Chip x={720} y={70} at={c("crash")} until={c("different")} c={RED} solid size={28}>a normal program: crash</Chip>
    <Paper n={5} x={710} y={150} w={430} at={c("broken")} until={c("saves", 0.8)} tag="Broken? Try another source" />
    <Stamp x={700} y={180} at={c("nobody")} c={ORANGE} rot={-5} size={32}>nobody told it the steps</Stamp>
  </>;
};
const S6: React.FC = () => {
  const t = useT(); const who = t >= c("aidid") ? 1 : t >= c("youdid") ? 0 : -1;
  const steps = ["Email arrives", "Save attachment", "Send a message"];
  const flow = (t - c("email")) * 0.6;
  return <>
    <Card x={40} y={50} w={620} h={330} at={c("fixed", -0.2)} pad={26}>
      <Txt size={22} w={700} c={MUTED} mono>WORKFLOW · you fix every step in advance</Txt>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 30 }}>
        {steps.map((s, i) => <React.Fragment key={i}>
          <div style={{ padding: "14px 14px", borderRadius: 14, border: `2px solid ${t >= c("email", i * 0.6) ? BLUE : LINE}`, fontFamily: INTER, fontWeight: 800, fontSize: 21, background: t >= c("email") && Math.floor(flow) % 3 === i ? "#EAF0FF" : "#fff" }}>{s}</div>
          {i < 2 && <Txt size={28} w={900} c={MUTED}>→</Txt>}
        </React.Fragment>)}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 30 }}>
        {[["same steps, every time", "same"], ["cheap", "cheap"], ["predictable", "cheap"]].map(([s, k], i) => t >= c(k, i === 2 ? 0.8 : 0) ? <div key={i} style={{ padding: "8px 16px", borderRadius: 99, background: "#EEF1F6", fontFamily: INTER, fontWeight: 800, fontSize: 21 }}>{s}</div> : null)}
      </div>
    </Card>
    <Paper n={6} x={690} y={50} w={440} at={c("same", -0.2)} until={c("test", -0.2)} tag="Workflow vs agent" />
    <Chip x={690} y={410} at={c("agentdiff")} until={c("test", -0.2)} c={ORANGE} solid size={28}>agent: AI decides the steps as it works</Chip>
    <Card x={40} y={410} w={620} h={330} at={c("test")} pad={28}>
      <Txt size={22} w={700} c={MUTED} mono>THE SIMPLE TEST</Txt>
      <Txt size={46} w={900} style={{ marginTop: 10 }}>Who decides the steps?</Txt>
      <div style={{ display: "flex", gap: 18, marginTop: 30 }}>
        {[["You", "workflow", 0], ["The AI", "agent", 1]].map(([a, b, i]) => <div key={a as string} style={{ flex: 1, padding: "18px 20px", borderRadius: 18, border: `3px solid ${who === i ? (i ? ORANGE : BLUE) : LINE}`, background: who === i ? (i ? "#FFF1EC" : "#EEF3FF") : "#fff", transform: `scale(${who === i ? 1.04 : 1})` }}>
          <Txt size={30} w={900}>{a}</Txt><Txt size={24} w={700} c={MUTED}>→ it's {b === "agent" ? "an" : "a"} {b}</Txt>
        </div>)}
      </div>
    </Card>
    <Card x={690} y={410} w={440} h={330} at={c("advice")} pad={26}>
      <Txt size={22} w={700} c={MUTED} mono>ANTHROPIC'S ADVICE</Txt>
      <Txt size={34} w={900} style={{ marginTop: 10 }}>Start simple.</Txt>
      <Txt size={24} w={700} c="#374151" style={{ marginTop: 8 }}>Use an agent only where the job needs flexibility.</Txt>
      {t >= c("cost") && <div style={{ marginTop: 18 }}>
        <Txt size={20} w={700} c={RED} mono>COST + MISTAKES PILE UP</Txt>
        <div style={{ marginTop: 8, height: 16, borderRadius: 99, background: "#F1F2F6", overflow: "hidden" }}><div style={{ width: `${88 * prog(t, c("cost"), 1.2, io)}%`, height: "100%", background: RED, borderRadius: 99 }} /></div>
      </div>}
    </Card>
  </>;
};
const ERAS: { k: string; year: string; title: string; src: string; url: string; len: number; ratio?: number; credit?: string }[] = [
  { k: "shakey", year: "1966–72", title: "Shakey the robot · SRI", src: "shakey", url: "SRI International", len: 7.3, ratio: 680 / 630, credit: "Photo: SRI International, CC BY-SA 3.0, via Wikimedia Commons" },
  { k: "react", year: "Oct 2022", title: "ReAct: reason + act", src: "react", url: "arxiv.org/abs/2210.03629", len: 6, ratio: 479 / 810 },
  { k: "cu", year: "Oct 2024", title: "Claude uses a computer", src: "cu", url: "anthropic.com/news", len: 5, ratio: 479 / 810 },
  { k: "operator", year: "2025", title: "Operator & Codex", src: "operator", url: "openai.com", len: 5, ratio: 479 / 810 },
];
const S7: React.FC = () => {
  const t = useT(); const cur = ERAS.reduce((a, e, i) => (t >= c(e.k) ? i : a), -1);
  const yr = cur < 0 ? null : ERAS[cur];
  return <>
    <Txt size={40} w={900} style={{ position: "absolute", left: 50, top: 50, opacity: lin(t, c("began"), c("began", 0.3)) }}>Agents began in 2023? {t >= c("didnt") && <span style={{ color: RED }}>No.</span>}</Txt>
    <svg width={1160} height={120} style={{ position: "absolute", left: 0, top: 640 }}>
      <line x1={60} y1={60} x2={1100} y2={60} stroke={LINE} strokeWidth={8} strokeLinecap="round" />
      <line x1={60} y1={60} x2={60 + 1040 * (cur < 0 ? 0 : (cur + 1) / ERAS.length) * prog(t, c(ERAS[Math.max(0, cur)].k), 0.6, io)} y2={60} stroke={ORANGE} strokeWidth={8} strokeLinecap="round" />
      {ERAS.map((e, i) => <g key={i}><circle cx={60 + 1040 * (i + 1) / ERAS.length} cy={60} r={14} fill={i <= cur ? ORANGE : "#fff"} stroke={i <= cur ? ORANGE : DOT} strokeWidth={5} />
        <text x={60 + 1040 * (i + 1) / ERAS.length} y={104} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize={20} fill={i <= cur ? INK : MUTED}>{e.year}</text></g>)}
    </svg>
    {ERAS.map((e, i) => { const until = i < ERAS.length - 1 ? c(ERAS[i + 1].k, -0.1) : c("s6", 0.3); const w = e.ratio && e.ratio > 1 ? 420 : 620;
      return <React.Fragment key={e.k}>
        <Page src={e.src} url={e.url} x={500} y={i === 0 ? 40 : 110} w={w} at={c(e.k, -0.1)} until={until} len={e.len} ratio={e.ratio} />
        {t >= c(e.k) && t < until && <div style={{ position: "absolute", left: 50, top: 150 }}>
          <Txt size={80} w={900} c={ORANGE} style={{ letterSpacing: -3, opacity: prog(t, c(e.k), 0.3) }}>{e.year}</Txt>
          <Txt size={34} w={800} style={{ marginTop: 6, maxWidth: 420 }}>{e.title}</Txt>
          {e.k === "shakey" && t >= c("move") && <Txt size={24} w={700} c={MUTED} style={{ marginTop: 10, maxWidth: 420 }}>could look around, make a plan and move</Txt>}
          {e.credit && <Txt size={16} w={600} c={MUTED} style={{ marginTop: 18, maxWidth: 420 }}>{e.credit}</Txt>}
        </div>}
      </React.Fragment>; })}
    <Card x={40} y={430} w={440} at={c("old")} pad={24}>
      <Txt size={30} w={900}>The idea is old.</Txt>
      <Txt size={24} w={700} c={BLUE} style={{ marginTop: 6 }}>New: better models + better places to work</Txt>
    </Card>
    {yr && <Src x={50} y={600} at={c(yr.k)}>{""}</Src>}
  </>;
};
const VIRAL: { k: string; until: string; src: string; url: string; len: number; who: string; date: string; facts: [string, string][] }[] = [
  { k: "dots", until: "muse", src: "dots", url: "openai.com/index/introducing-dots", len: 12, who: "ChatGPT Dots · OpenAI", date: "Announced 29 Sep 2026", facts: [["always-on, inside ChatGPT", "dots"], ["own cloud computer + browser", "cloudpc"], ["now on ChatGPT Plus", "plus"]] },
  { k: "muse", until: "duet", src: "muse", url: "about.fb.com/news", len: 11.5, who: "Muse · Meta", date: "Launched 8 Sep 2026", facts: [["browsing · shopping · forms · email · travel", "muse"], ["own secure virtual machine", "vm"], ["asks before anything serious", "signoff"]] },
  { k: "duet", until: "promised", src: "duet", url: "claude.com/product/claude-duet", len: 14, who: "Claude Duet · Anthropic", date: "Research preview · 21 Oct 2026", facts: [["sends you a morning brief", "morning"], ["checks with you before it acts", "morning"], ["waitlist · paid Claude plans", "waitlist"]] },
];
const S8: React.FC = () => {
  const t = useT();
  return <>
    {t < c("viral", 0.2) && <>
      <Txt size={40} w={900} style={{ position: "absolute", left: 50, top: 50, opacity: lin(t, c("since"), c("since", 0.3)) }}>Since September: <span style={{ color: ORANGE }}>3</span> giants, 1 new idea</Txt>
      <Chip x={50} y={140} at={c("alwayson")} c={ORANGE} solid size={30}>always on</Chip>
      <Chip x={50} y={220} at={c("alwayson", 0.9)} c={INK} size={30}>doesn't wait for you to type</Chip>
      <Chip x={50} y={300} at={c("bg")} c={BLUE} solid size={30}>works in the background</Chip>
      <Chip x={50} y={380} at={c("bg", 1.0)} c={GREEN} solid size={30}>messages you first</Chip>
      <Paper n={7} x={560} y={110} w={560} at={c("alwayson", -0.3)} until={c("viral", 0.2)} tag="Works overnight · messages you at sunrise" />
      <Chip x={50} y={500} at={c("fourth")} c={MUTED} size={28}>3 + a 4th you can run yourself</Chip>
    </>}
    {VIRAL.map((v) => { const until = c(v.until, -0.15);
      return t >= c(v.k, -0.5) && t < until + 0.3 ? <React.Fragment key={v.k}>
        <Page src={v.src} url={v.url} x={40} y={150} w={640} at={c(v.k, -0.1)} until={until} len={v.len} />
        <div style={{ position: "absolute", left: 50, top: 50, opacity: lin(t, c(v.k), c(v.k, 0.3)) * (1 - lin(t, until, until + 0.3)) }}>
          <Txt size={42} w={900}>{v.who}</Txt><Txt size={22} w={700} c={ORANGE} mono>{v.date}</Txt>
        </div>
        {v.facts.map(([s, k], i) => <Chip key={i} x={710} y={170 + i * 90} at={c(k, 0.4 + i * 0.3)} until={until} c={i === 2 && v.k === "muse" ? GREEN : BLUE} solid={i === 0} size={24}>{s}</Chip>)}
        {v.k === "muse" && <Chip x={710} y={470} at={c("muse", 4)} until={until} c={MUTED} size={22}>availability depends on country</Chip>}
      </React.Fragment> : null; })}
  </>;
};
const S9: React.FC = () => {
  const t = useT(); const bars = prog(t, c("board"), 1.0, io);
  return <>
    <Txt size={38} w={900} style={{ position: "absolute", left: 50, top: 50, opacity: lin(t, c("promised"), c("promised", 0.3)) * (1 - lin(t, c("hermes"), c("hermes", 0.3))) }}>Not on a company's cloud: <span style={{ color: GREEN }}>open source</span></Txt>
    <Paper n={8} x={600} y={110} w={520} at={c("promised", 0.6)} until={c("hermes", 0.2)} tag="Run it on your own small server" />
    <Page src="hermes" url="hermes-agent.nousresearch.com" x={40} y={150} w={600} at={c("hermes", -0.1)} until={c("may", 0.1)} len={10.6} />
    <div style={{ position: "absolute", left: 50, top: 50, opacity: lin(t, c("hermes"), c("hermes", 0.3)) * (1 - lin(t, c("openclaw"), c("openclaw", 0.3))) }}>
      <Txt size={42} w={900}>Hermes Agent · Nous Research</Txt><Txt size={22} w={700} c={GREEN} mono>Open source · Feb 2026</Txt>
    </div>
    <Chip x={680} y={170} at={c("remembers")} until={c("may")} c={BLUE} size={26}>remembers across sessions</Chip>
    <Chip x={680} y={250} at={c("skills")} until={c("may")} c={BLUE} solid size={26}>builds reusable skills</Chip>
    <Card x={40} y={150} w={1080} h={420} at={c("may", -0.1)} until={c("openclaw", -0.15)} pad={34}>
      <Txt size={22} w={700} c={MUTED} mono>BY MAY 2026 · ONE POPULAR USAGE LEADERBOARD</Txt>
      {[["Hermes Agent", 1, GREEN], ["OpenClaw", 0.86, MUTED]].map(([n, v, col], i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 34 }}>
        <Txt size={32} w={800} style={{ width: 260 }}>{n}</Txt>
        <div style={{ flex: 1, height: 44, borderRadius: 12, background: "#F1F2F6", overflow: "hidden" }}><div style={{ width: `${(v as number) * 100 * bars}%`, height: "100%", background: col as string, borderRadius: 12 }} /></div>
      </div>)}
      <Txt size={18} w={600} c={MUTED} style={{ marginTop: 30 }}>OpenRouter daily token ranking, 10 May 2026, as reported by The Batch. Bars illustrate the order only.</Txt>
    </Card>
    <Page src="openclaw" url="github.com/openclaw/openclaw" x={40} y={150} w={600} at={c("openclaw", -0.1)} until={c("kinds", 0.2)} len={7} />
    <div style={{ position: "absolute", left: 50, top: 50, opacity: lin(t, c("openclaw"), c("openclaw", 0.3)) }}><Txt size={42} w={900}>OpenClaw</Txt><Txt size={22} w={700} c={MUTED} mono>started the personal-agent wave</Txt></div>
    <Chip x={680} y={170} at={c("openclaw", 2.0)} c={BLUE} size={26}>talk to it in WhatsApp · Telegram</Chip>
    <Chip x={680} y={250} at={c("security")} c={RED} solid size={26}>⚠ early security problems</Chip>
    <Src x={680} y={320} at={c("security")}>Source: The Batch (DeepLearning.AI)</Src>
    <Stamp x={690} y={520} at={c("nextvid", 0.8)} c={GREEN} rot={-6} size={40}>next video: Hermes setup</Stamp>
  </>;
};
const S10: React.FC = () => {
  const t = useT();
  return <>
    <Paper n={9} x={40} y={60} w={560} at={c("teams", -0.2)} until={c("mistakes", -0.1)} tag="Agent teams · each has a name and a job" />
    <Chip x={640} y={80} at={c("kinds")} until={c("mistakes", -0.1)} c={INK} size={26}>coding · research · browser</Chip>
    <Chip x={640} y={160} at={c("teams")} until={c("mistakes", -0.1)} c={ORANGE} solid size={28}>agent teams</Chip>
    <Card x={40} y={60} w={560} h={360} at={c("mistakes")} pad={30}>
      <Txt size={22} w={700} c={MUTED} mono>ONE THING TO REMEMBER</Txt>
      <Txt size={44} w={900} style={{ marginTop: 8 }}>Agents make <span style={{ color: RED }}>mistakes</span></Txt>
      {t >= c("access") && <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 22 }}><Tick ok={false} /><Txt size={26} w={700}>some get full computer access</Txt></div>}
      {t >= c("nocheck") && <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14 }}><Tick ok={false} /><Txt size={26} w={700}>run commands without asking</Txt></div>}
      {t >= c("pause") && <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14 }}><Tick /><Txt size={26} w={700}>Muse & Duet pause first</Txt></div>}
    </Card>
    <Paper n={10} x={640} y={60} w={480} at={c("pause", -0.2)} until={RECAP + 0.2} tag="Pause before serious actions" />
    <Stamp x={80} y={520} at={c("small")} c={GREEN} rot={-5} size={42}>start small</Stamp>
    <Stamp x={480} y={600} at={c("check")} c={BLUE} rot={4} size={42}>check the result</Stamp>
  </>;
};
const STN = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10];

/* ---------- world + camera ---------- */
const World: React.FC = () => {
  const t = useT(); const k = cam(t);
  return <AbsoluteFill style={{ background: BG, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${CX - k.x * k.s}px, ${CY - k.y * k.s}px) scale(${k.s})` }}>
      <div style={{ position: "absolute", left: -4000, top: -4000, width: 14400, height: 11600, backgroundImage: `radial-gradient(${DOT} 3px, transparent 3.5px)`, backgroundSize: "44px 44px" }} />
      <Links />
      {ST.map((s, i) => { const Cm = STN[i]; return <Zone key={s.id} s={s}><Cm /></Zone>; })}
    </div>
  </AbsoluteFill>;
};
const Steps: React.FC = () => {
  const t = useT(); const s = stationAt(t); const since = t - s.t; const k = prog(t, s.t, 0.3);
  if (t >= RECAP || t < ST[0].t) return null;
  return <div style={{ position: "absolute", right: 40, top: 30, display: "flex", alignItems: "center", gap: 14, padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,0.94)", border: `1px solid ${LINE}`, boxShadow: SHADOW }}>
    <Txt size={24} w={800} c={BLUE} mono>{String(s.id).padStart(2, "0")} / 10</Txt>
    <div style={{ width: 2, height: 24, background: LINE }} />
    <Txt size={24} w={700} style={{ opacity: since < 0.3 ? k : 1 }}>{s.name}</Txt>
    <div style={{ display: "flex", gap: 5, marginLeft: 6 }}>{ST.map((x) => <div key={x.id} style={{ width: 16, height: 6, borderRadius: 9, background: x.id <= s.id ? BLUE : LINE }} />)}</div>
  </div>;
};
const RecapStamp: React.FC = () => {
  const t = useT(); if (t < RECAP + 1.2 || inFace(t)) return null;
  return <div style={{ position: "absolute", left: 0, right: 0, top: 380, display: "flex", justifyContent: "center" }}>
    <div style={{ position: "relative" }}><Stamp x={-560} y={0} at={RECAP + 1.3} c={ORANGE} rot={-4} size={74}>brain · tools · memory · loop</Stamp></div>
  </div>;
};

/* ---------- Kalyan as a cut-out, bottom right ---------- */
const CUT_W = 1180;
const CutOut: React.FC = () => {
  const h = CUT_W * 9 / 16; const fade = "linear-gradient(90deg, transparent 0%, #000 14%, #000 88%, transparent 100%)";
  return <div style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 0 3px #fff) drop-shadow(0 0 2px #fff) drop-shadow(0 20px 30px rgba(17,24,39,0.22))" }}>
    <div style={{ position: "absolute", left: 1660 - CUT_W / 2, top: 1080 - h + 40, width: CUT_W, height: h, WebkitMaskImage: fade, maskImage: fade }}>
      <OffthreadVideo src={staticFile("r/l1b_matte.webm")} transparent muted style={{ width: "100%", height: "100%" }} />
    </div>
  </div>;
};

/* ---------- captions ---------- */
const chunks = chunkWords(D.words, 4, 26);
const Captions: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  if (t >= D.duration || (inFace(t) && t >= c("comments", -0.2))) return null;
  const ch = activeChunk(chunks, t); if (!ch) return null;
  const k = interpolate(frame, [f(ch.s) - 1, f(ch.s) + 4], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  const face = inFace(t);
  return <div style={{ position: "absolute", top: face ? 900 : 968, left: face ? 0 : 40, width: face ? 1920 : 1500, display: "flex", justifyContent: "center" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "8px 10px", borderRadius: 20, background: "#fff", border: `1px solid ${LINE}`, boxShadow: "0 14px 30px rgba(17,24,39,0.16)", transform: `scale(${0.85 + 0.15 * k})` }}>
      {ch.words.map((w, i) => {
        const on = t >= w.s - 0.03, now = on && (i === ch.words.length - 1 || t < ch.words[i + 1].s - 0.03);
        return <span key={i} style={{ padding: "3px 12px", borderRadius: 12, background: now ? BLUE : "transparent", fontFamily: INTER, fontWeight: 900, fontSize: 44, letterSpacing: -1, color: now ? "#fff" : INK, opacity: on ? 1 : 0.25 }}>{w.w.replace(/[,.?!]$/, "")}</span>;
      })}
    </div>
  </div>;
};

/* ---------- full-face overlays: comment card + subscribe ---------- */
const FaceOverlay: React.FC = () => {
  const t = useT(); if (t < c("comments") || t >= D.duration) return null;
  const sub = c("subscribe"); const press = interpolate(t, [sub + 0.25, sub + 0.35, sub + 0.5], [1, 0.92, 1], clamp); const on = t >= sub + 0.35;
  return <>
    <Card x={80} y={80} w={620} at={c("comments", 0.2)} until={c("nextv", -0.2)} pad={28}>
      <Txt size={22} w={700} c={MUTED} mono>💬 TELL ME IN THE COMMENTS</Txt>
      <Txt size={36} w={900} style={{ marginTop: 10 }}>Which would you try first?</Txt>
      <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>{["Dots", "Muse", "Duet", "Hermes"].map((s) => <div key={s} style={{ padding: "8px 18px", borderRadius: 99, background: "#EEF3FF", color: BLUE, fontFamily: INTER, fontWeight: 800, fontSize: 26 }}>{s}</div>)}</div>
      <Txt size={26} w={700} c="#374151" style={{ marginTop: 18 }}>…and one boring job you'd hand to an agent?</Txt>
    </Card>
    <Card x={80} y={80} w={560} at={c("nextv")} until={c("bye", -0.2)} pad={24} style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <div style={{ width: 84, height: 84, borderRadius: 99, background: INK, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 30 }}>AI</div>
      <div style={{ flex: 1 }}><Txt size={32} w={900}>AI with Kalyan</Txt><Txt size={20} w={600} c={MUTED}>Next: build your own agent, on screen</Txt></div>
      <div style={{ transform: `scale(${press})`, padding: "14px 24px", borderRadius: 12, background: on ? "#EEF1F6" : RED, color: on ? INK : "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 26 }}>{on ? "Subscribed" : "Subscribe"}</div>
    </Card>
    {t >= c("bell") && t < c("bye", -0.2) && <Chip x={500} y={210} at={c("bell")} c={GOLD} solid size={28}>🔔 bell on</Chip>}
  </>;
};
const Outro: React.FC = () => {
  const t = useT(); const a = D.duration; if (t < a) return null;
  const out = interpolate(t, [END - 0.6, END], [1, 0], clamp);
  return <AbsoluteFill style={{ background: BG, opacity: out * lin(t, a, a + 0.25) }}>
    <AbsoluteFill style={{ backgroundImage: `radial-gradient(${DOT} 2.5px, transparent 3px)`, backgroundSize: "40px 40px" }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 300, display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
      <Txt size={30} w={800} c={BLUE} mono style={{ opacity: lin(t, a + 0.1, a + 0.4) }}>AI WITH KALYAN</Txt>
      <Txt size={110} w={900} style={{ letterSpacing: -4, opacity: lin(t, a + 0.2, a + 0.5) }}>What are AI agents?</Txt>
      <Txt size={40} w={800} c={ORANGE} style={{ opacity: lin(t, a + 0.5, a + 0.8) }}>brain · tools · memory · loop</Txt>
    </div>
    <Chip x={560} y={720} at={a + 0.8} c={BLUE} size={34}>Full setup guide · aiwithkalyan.com</Chip>
  </AbsoluteFill>;
};

/* ---------- main ---------- */
export const L1b: React.FC = () => {
  const t = useT(); const fk = faceK(t);
  const moves: [number, string, number][] = KEYS.slice(2).map(([a]) => [a, "swish", 0.05]);
  const pops: [number, string, number][] = [
    "logos", "keeps", "msg", "step", "nocode", "scary", "talks", "does", "isagent", "goal", "brain", "alone", "memory", "loop", "searches", "different", "saves", "finds",
    "fixed", "test", "youdid", "aidid", "advice", "shakey", "react", "cu", "operator", "old", "alwayson", "bg", "dots", "muse", "duet", "hermes", "openclaw", "teams", "mistakes", "pause",
  ].map((k) => [c(k), "pop", 0.045]);
  const sfx: [number, string, number][] = [
    ...moves, ...pops,
    [c("broken"), "glitch", 0.05], [c("brief", 0.6), "ding", 0.06], [c("another"), "impact", 0.05], [c("goal"), "impact", 0.05], [c("remember", 1.0), "impact", 0.05],
    [c("nobody"), "impact", 0.05], [c("security"), "blip", 0.05], [c("small"), "impact", 0.05], [c("check"), "impact", 0.05], [RECAP + 1.3, "impact", 0.06],
    [c("task", 0.6), "typing", 0.05], [c("type"), "typing", 0.05], [c("subscribe", 0.3), "click", 0.08], [D.duration + 0.05, "swish", 0.05],
  ];
  return <AbsoluteFill style={{ background: BG }}>
    {fk < 1 && <>
      <World />
      <Steps />
      <RecapStamp />
      {t < D.duration && <CutOut />}
    </>}
    {fk > 0 && t < D.duration && <AbsoluteFill style={{ opacity: fk }}><OffthreadVideo src={staticFile("r/l1b_aroll.mp4")} muted style={{ width: "100%", height: "100%" }} /></AbsoluteFill>}
    <FaceOverlay />
    <Captions />
    <Outro />
    <Audio src={staticFile("r/l1b_aroll.mp4")} />
    <Music src="r/l1b_music.wav" total={END} base={0.05} boosts={[[D.duration, END, 0.12], [0, 0.3, 0.05]]} />
    {sfx.map(([s, n, v], i) => <Sfx key={i} at={s} name={n} vol={v} />)}
  </AbsoluteFill>;
};
