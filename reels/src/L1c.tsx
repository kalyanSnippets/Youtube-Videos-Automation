import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/l1b_words.json";
import cues from "../public/r/l1b_cues.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { ICONS } from "./l1icons";

/* L1c "What Are AI Agents?" — Dark cinematic long-form (16:9). Same 7-min cut as L1b (l1b_aroll.mp4).
   Near-black documentary look: grain, vignette, drifting light, big letter-spaced titles, numbered chapter cards,
   glowing diagrams, real pages on floating perspective screens. Face only on a few windows (graded, letterboxed).
   Optional AI clips (L1c_ai_01..08, made by the creator in Muse) play full screen when HAVE_CLIPS is true. */

const D = data as unknown as ReelData;
const C = cues as Record<string, number>;
const c = (k: string, d = 0) => (C[k] ?? 1e5) + d;
const OUTRO = 4.5;
const END = D.duration + OUTRO;
export const L1C_FRAMES = Math.ceil(END * FPS);
const HAVE_CLIPS = false;

const BG = "#07080B", INK = "#F4F1EA", MUTED = "#8A8F98", DIM = "#3A3F48", AMBER = "#F5A524", BLUE = "#4DA3FF", RED = "#FF4D4D", GREEN = "#34D399";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const io = Easing.inOut(Easing.cubic);
const out = Easing.out(Easing.cubic);
const useT = () => useCurrentFrame() / FPS;
const lin = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const ease = (t: number, a: number, d = 0.6, e = out) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: e });
const glow = (col: string, r = 24) => `0 0 ${r}px ${col}, 0 0 ${r * 2.5}px ${col}55`;

/* ---------- windows ---------- */
const FACE: [number, number][] = [
  [0, c("logos", -0.1)], [c("hey", -0.1), c("everywhere", -0.1)], [c("isagent", -0.1), c("anthropic", -0.1)],
  [c("didnt", -0.6), c("shakey", -0.1)], [c("s6", -0.1), c("since", -0.1)], [c("comments", -0.15), D.duration],
];
const faceK = (t: number) => Math.max(0, ...FACE.map(([a, b]) => Math.min(lin(t, a - 0.01, a + 0.35), 1 - lin(t, b - 0.35, b))));
const CHAPTERS: [string, string, string][] = [
  ["s1", "01", "Talks vs does"], ["s2", "02", "The four parts"], ["s3", "03", "The loop"], ["s4", "04", "Workflow vs agent"],
  ["s5", "05", "A short history"], ["since", "06", "Always on"], ["promised", "07", "Open source"], ["kinds", "08", "Stay safe"],
];
const CH_LEN = 1.9;

/* ---------- atoms ---------- */
const T: React.FC<{ size?: number; w?: number; c?: string; mono?: boolean; sp?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ size = 40, w = 800, c: col = INK, mono, sp, children, style }) => (
  <div style={{ fontFamily: mono ? MONO : INTER, fontWeight: w, fontSize: size, color: col, lineHeight: 1.08, letterSpacing: sp ?? (mono ? 2 : -0.5), ...style }}>{children}</div>
);
/* title that rises in with a soft blur */
const Rise: React.FC<{ at: number; until?: number; x?: number; y: number; w?: number; center?: boolean; children: React.ReactNode }> = ({ at, until = 1e9, x = 0, y, w = 1920, center, children }) => {
  const t = useT(); if (t < at || t > until + 0.5) return null; const k = ease(t, at, 0.7); const o = 1 - lin(t, until, until + 0.4);
  return <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: center ? "center" : "left", opacity: k * o, transform: `translateY(${(1 - k) * 34}px)`, filter: `blur(${(1 - k) * 8}px)` }}>{children}</div>;
};
/* letter-spaced reveal, letter by letter */
const Spell: React.FC<{ text: string; at: number; size: number; c?: string; sp?: number; per?: number; w?: number }> = ({ text, at, size, c: col = INK, sp = 10, per = 0.035, w = 900 }) => {
  const t = useT();
  return <span style={{ fontFamily: INTER, fontWeight: w, fontSize: size, letterSpacing: sp, color: col, whiteSpace: "pre" }}>
    {text.split("").map((ch, i) => { const k = ease(t, at + i * per, 0.45); return <span key={i} style={{ opacity: k, display: "inline-block", transform: `translateY(${(1 - k) * 18}px)`, filter: `blur(${(1 - k) * 6}px)` }}>{ch === " " ? "\u00A0" : ch}</span>; })}
  </span>;
};
const Line: React.FC<{ x: number; y: number; w: number; at: number; c?: string }> = ({ x, y, w, at, c: col = AMBER }) => {
  const t = useT(); return <div style={{ position: "absolute", left: x, top: y, height: 3, width: w * ease(t, at, 0.8, io), background: col, boxShadow: glow(col, 8) }} />;
};
const Typed: React.FC<{ text: string; a: number; b: number }> = ({ text, a, b }) => {
  const t = useT(); const n = Math.round(text.length * lin(t, a, b)); const caret = t < b + 0.8 && Math.floor(t * 2.5) % 2 === 0;
  return <>{text.slice(0, n)}<span style={{ opacity: caret ? 1 : 0, color: AMBER }}>▍</span></>;
};
const Logo: React.FC<{ n: string; size: number; c?: string }> = ({ n, size, c: col = INK }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} style={{ filter: `drop-shadow(0 0 18px ${col}88)` }}><path d={ICONS[n]} fill={col} /></svg>
);
const Glass: React.FC<{ x: number; y: number; w: number; h?: number; at: number; until?: number; pad?: number; edge?: string; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, w, h, at, until = 1e9, pad = 28, edge = "#ffffff1f", children, style }) => {
  const t = useT(); if (t < at || t > until + 0.5) return null; const k = ease(t, at, 0.6); const o = 1 - lin(t, until, until + 0.4);
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, padding: pad, boxSizing: "border-box", borderRadius: 22, background: "linear-gradient(160deg, #15181F 0%, #0C0E13 100%)", border: `1px solid ${edge}`, boxShadow: "0 30px 80px #000a", opacity: k * o, transform: `translateY(${(1 - k) * 30}px) scale(${0.97 + 0.03 * k})`, ...style }}>{children}</div>;
};
/* a real page recording on a floating, dimly lit perspective screen */
const Screen: React.FC<{ src: string; url: string; x: number; y: number; w: number; at: number; until: number; len: number; ratio?: number; rot?: number }> = ({ src, url, x, y, w, at, until, len, ratio = 648 / 1110, rot = -12 }) => {
  const t = useT(); if (t < at - 0.1 || t > until + 0.6) return null;
  const h = w * ratio; const win = Math.max(0.5, until - at); const rate = Math.min(1.6, Math.max(0.5, len / win));
  const k = ease(t, at, 0.9); const o = 1 - lin(t, until, until + 0.5); const drift = lin(t, at, until);
  return <div style={{ position: "absolute", left: x, top: y, width: w, perspective: 1800, opacity: k * o }}>
    <div style={{ transform: `rotateY(${rot + 5 * drift}deg) rotateX(4deg) translateZ(${-60 + 60 * k}px)`, transformStyle: "preserve-3d", borderRadius: 16, overflow: "hidden", border: "1px solid #ffffff22", boxShadow: `0 40px 120px #000, 0 0 60px ${BLUE}22` }}>
      <div style={{ height: 34, display: "flex", alignItems: "center", gap: 7, padding: "0 14px", background: "#14161C" }}>
        {[0, 1, 2].map((i) => <div key={i} style={{ width: 11, height: 11, borderRadius: 9, background: "#3A3F48" }} />)}
        <div style={{ marginLeft: 10, fontFamily: MONO, fontSize: 15, color: MUTED }}>{url}</div>
      </div>
      <div style={{ width: w, height: h, position: "relative", background: "#111" }}>
        <Sequence from={f(at)} durationInFrames={f(win + 0.6)} layout="none">
          <OffthreadVideo src={staticFile(`b/l1b/${src}.mp4`)} muted playbackRate={rate} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "brightness(0.82) contrast(1.05) saturate(0.85)" }} />
        </Sequence>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, transparent 55%, #07080Bcc 100%), linear-gradient(90deg, #07080B55, transparent 30%)" }} />
      </div>
    </div>
  </div>;
};
const Note: React.FC<{ x: number; y: number; at: number; children: React.ReactNode }> = ({ x, y, at, children }) => {
  const t = useT(); if (t < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, opacity: 0.85 * lin(t, at, at + 0.4), fontFamily: INTER, fontWeight: 600, fontSize: 19, color: MUTED }}>{children}</div>;
};
const Item: React.FC<{ x: number; y: number; at: number; until?: number; c?: string; size?: number; children: React.ReactNode }> = ({ x, y, at, until = 1e9, c: col = AMBER, size = 40, children }) => {
  const t = useT(); if (t < at || t > until + 0.4) return null; const k = ease(t, at, 0.5); const o = 1 - lin(t, until, until + 0.35);
  return <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "center", gap: 20, opacity: k * o, transform: `translateX(${(1 - k) * -30}px)` }}>
    <div style={{ width: 12, height: 12, borderRadius: 9, background: col, boxShadow: glow(col, 10) }} />
    <T size={size} w={700}>{children}</T>
  </div>;
};

/* ---------- scenes ---------- */
const Hook: React.FC = () => {
  const t = useT(); const L = [["openai", "OpenAI", INK], ["meta", "Meta", "#4D8CFF"], ["anthropic", "Anthropic", "#E08A65"]] as const;
  const notes = [["Claude", "Your morning brief is ready", c("keeps", 0.4)], ["Meta AI", "Ready to book. Approve?", c("keeps", 1.1)], ["ChatGPT", "I finished the research", c("msg")]] as const;
  return <>
    <div style={{ position: "absolute", left: 150, top: 230, display: "flex", gap: 70 }}>
      {L.map(([n, name, col], i) => { const k = ease(t, c("logos", i * 0.35), 0.7); return <div key={n} style={{ opacity: k, transform: `translateY(${(1 - k) * 30}px)`, textAlign: "center" }}>
        <Logo n={n} size={110} c={col} /><T size={24} w={600} c={MUTED} mono style={{ marginTop: 18 }}>{name.toUpperCase()}</T></div>; })}
    </div>
    <Rise at={c("keeps")} x={150} y={520} w={900}><T size={64} w={900}>An AI that keeps working<br /><span style={{ color: AMBER }}>after you close the app.</span></T></Rise>
    <Rise at={c("msg")} x={150} y={720} w={900}><T size={40} w={600} c={MUTED}>…and it messages you first.</T></Rise>
    <div style={{ position: "absolute", left: 1220, top: 150, width: 440, height: 780, borderRadius: 56, background: "#0B0C10", border: "2px solid #2A2E36", boxShadow: `0 40px 120px #000, 0 0 80px ${AMBER}18`, opacity: ease(t, c("logos", 0.8), 0.8), padding: 26, boxSizing: "border-box" }}>
      <T size={92} w={200} c="#E9E6DF" style={{ textAlign: "center", marginTop: 50 }}>2:14</T>
      <T size={20} w={500} c={MUTED} style={{ textAlign: "center", marginBottom: 40 }}>app closed · phone locked</T>
      {notes.map(([a, b, at], i) => { const k = ease(t, at, 0.5); return t >= at ? <div key={i} style={{ marginBottom: 16, padding: "16px 20px", borderRadius: 20, background: "#1C1F26", border: `1px solid ${AMBER}44`, boxShadow: `0 0 30px ${AMBER}22`, opacity: k, transform: `translateY(${(1 - k) * -24}px)` }}>
        <T size={19} w={800} c={AMBER} mono sp={1}>{a.toUpperCase()} · NOW</T><T size={24} w={600} c="#E9E6DF" style={{ marginTop: 6 }}>{b}</T>
      </div> : null; })}
    </div>
  </>;
};
const TitleCard: React.FC = () => {
  const t = useT(); const a = c("everywhere");
  return <>
    <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center" }}>
      <T size={24} w={700} c={AMBER} mono sp={8} style={{ opacity: lin(t, a, a + 0.5) }}>AI WITH KALYAN · A BEGINNER'S GUIDE</T>
      <div style={{ marginTop: 28 }}><Spell text="WHAT ARE AI AGENTS?" at={a + 0.2} size={120} sp={6} /></div>
    </div>
    <Line x={660} y={560} w={600} at={a + 0.6} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 620, display: "flex", justifyContent: "center", gap: 60 }}>
      {[["step", "step by step"], ["nocode", "no coding"], ["scary", "nothing scary"]].map(([k, s]) => { const p = ease(t, c(k), 0.5); return <div key={k} style={{ opacity: p, transform: `translateY(${(1 - p) * 20}px)`, display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 10, height: 10, borderRadius: 9, background: GREEN, boxShadow: glow(GREEN, 8) }} /><T size={34} w={600} c="#D9D5CC">{s}</T></div>; })}
    </div>
  </>;
};
const Chat: React.FC = () => {
  const t = useT(); const split = t >= c("talks", -0.2);
  return <>
    <Glass x={180} y={200} w={760} h={440} at={c("type", -0.3)} until={c("talks", -0.2)}>
      <T size={20} w={700} c={MUTED} mono>CHATBOT</T>
      <div style={{ marginTop: 30, marginLeft: 180, padding: "20px 26px", borderRadius: 22, background: BLUE, color: "#fff", fontFamily: INTER, fontWeight: 700, fontSize: 32, boxShadow: glow(BLUE, 16) }}><Typed text="What's the best laptop for me?" a={c("type")} b={c("type", 1.2)} /></div>
      {t >= c("answer") && <div style={{ marginTop: 22, marginRight: 160, padding: "20px 26px", borderRadius: 22, background: "#22262E", fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#E9E6DF", opacity: ease(t, c("answer")) }}>Here are 3 good options…</div>}
    </Glass>
    <Rise at={c("chatbot1")} until={c("talks", -0.2)} x={1040} y={360} w={700}><T size={58} w={900}>…and that's it.</T><T size={30} w={600} c={MUTED} style={{ marginTop: 14 }}>It answers. Then it waits.</T></Rise>
    {split && <>
      <div style={{ position: "absolute", left: 960, top: 180, width: 2, height: 620, background: `linear-gradient(${DIM}, transparent)`, opacity: lin(t, c("talks"), c("talks", 0.6)) }} />
      <Rise at={c("talks", -0.1)} until={c("think", -0.2)} x={0} y={380} w={960} center><T size={30} w={700} c={MUTED} mono sp={6}>CHATBOT</T><T size={110} w={900} c="#C8C4BB" style={{ marginTop: 10 }}>talks</T></Rise>
      <Rise at={c("does", -0.1)} until={c("think", -0.2)} x={960} y={380} w={960} center><T size={30} w={700} c={AMBER} mono sp={6}>AGENT</T><T size={110} w={900} c={AMBER} style={{ marginTop: 10, textShadow: glow(AMBER, 30) }}>does</T></Rise>
    </>}
  </>;
};
const P0 = "M 300 860 L 300 520 L 860 520";
const P1 = "M 860 520 L 860 330 L 1380 330 L 1380 520 L 1700 520";
const Road: React.FC = () => {
  const t = useT(); const k0 = ease(t, c("driver", 0.2), Math.max(0.6, c("closed") - c("driver") - 0.2), io); const k1 = ease(t, c("another", -0.3), 1.6, io);
  const show = t >= c("driver", -0.3);
  return <>
    <Glass x={140} y={180} w={560} h={420} at={c("lost", -0.2)} until={c("driver", -0.3)}>
      <T size={20} w={700} c={MUTED} mono>YOU'RE LOST · YOU CALL A FRIEND</T>
      {[["turn left", c("turn")], ["turn right", c("turn", 0.5)], ["…now left again?", c("turn", 1.0)]].map(([s, a], i) => t >= (a as number) ? <div key={i} style={{ marginTop: 22, padding: "14px 22px", borderRadius: 18, background: "#22262E", width: "fit-content", fontFamily: INTER, fontWeight: 700, fontSize: 32, color: "#E9E6DF", opacity: ease(t, a as number, 0.4) }}>☎ {s}</div> : null)}
    </Glass>
    <Rise at={c("chatbot2")} until={c("driver", -0.3)} x={820} y={360} w={900}><T size={64} w={900} c="#C8C4BB">That's a chatbot.</T><T size={32} w={600} c={MUTED} style={{ marginTop: 14 }}>It tells you. You still do every turn.</T></Rise>
    {show && <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: lin(t, c("driver", -0.3), c("driver", 0.3)) }}>
      <defs><filter id="gl"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      {Array.from({ length: 12 }).map((_, i) => <line key={"v" + i} x1={140 + i * 145} y1={140} x2={140 + i * 145} y2={960} stroke="#1A1D24" strokeWidth={i % 3 === 1 ? 10 : 4} />)}
      {Array.from({ length: 7 }).map((_, i) => <line key={"h" + i} x1={100} y1={140 + i * 130} x2={1820} y2={140 + i * 130} stroke="#1A1D24" strokeWidth={i % 2 ? 10 : 4} />)}
      <path d={P0} fill="none" stroke={AMBER} strokeWidth={10} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k0} filter="url(#gl)" />
      {t >= c("closed") && <g opacity={lin(t, c("closed"), c("closed", 0.3))}><rect x={890} y={480} width={22} height={80} rx={6} fill={RED} filter="url(#gl)" /><text x={901} y={600} textAnchor="middle" fill={RED} fontFamily="Inter" fontWeight={800} fontSize={24} letterSpacing={3}>ROAD CLOSED</text></g>}
      {t >= c("another", -0.3) && <path d={P1} fill="none" stroke={GREEN} strokeWidth={10} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k1} filter="url(#gl)" />}
    </svg>}
    <Rise at={c("driver")} until={c("isagent", -0.2)} x={140} y={150} w={1200}><T size={30} w={700} c={AMBER} mono sp={6}>NOW IMAGINE A DRIVER PICKS YOU UP</T></Rise>
    <Rise at={c("another")} until={c("isagent", -0.2)} x={1100} y={640} w={700}><T size={56} w={900} c={GREEN} style={{ textShadow: glow(GREEN, 20) }}>It just takes<br />another road.</T></Rise>
  </>;
};
const Definition: React.FC = () => {
  const t = useT();
  return <>
    <Screen src="anthropic" url="anthropic.com/engineering/building-effective-agents" x={110} y={210} w={820} at={c("anthropic")} until={c("s2", -0.1)} len={7.9} rot={14} />
    <Rise at={c("anthropic", 0.3)} x={1040} y={210} w={760}><T size={22} w={700} c={AMBER} mono sp={5}>ANTHROPIC · HOW IT DEFINES AN AGENT</T></Rise>
    <Rise at={c("directs", -1.0)} x={1040} y={290} w={760}><T size={52} w={800}>"A system where the AI <span style={{ color: AMBER }}>directs its own steps</span> and its own tools."</T><T size={20} w={600} c={MUTED} style={{ marginTop: 18 }}>Paraphrased from "Building effective agents", Dec 2024</T></Rise>
    <Line x={1040} y={640} w={620} at={c("goal", -0.2)} />
    <Rise at={c("goal")} x={1040} y={680} w={800}><T size={46} w={900}>You give the goal.</T><T size={46} w={900} c={AMBER} style={{ marginTop: 8, opacity: lin(t, c("goal", 1.2), c("goal", 1.6)) }}>The AI figures out how.</T></Rise>
  </>;
};
const PARTS: { k: string; name: string; sub: string; r: number; col: string; lx: number; ly: number }[] = [
  { k: "brain", name: "BRAIN", sub: "the AI model · Claude, GPT", r: 0, col: AMBER, lx: 960, ly: 880 },
  { k: "hands", name: "TOOLS", sub: "its hands", r: 190, col: BLUE, lx: 1240, ly: 330 },
  { k: "memory", name: "MEMORY", sub: "the job · what it tried · you", r: 260, col: GREEN, lx: 360, ly: 330 },
  { k: "loop", name: "LOOP", sub: "the secret sauce", r: 330, col: "#C08BFF", lx: 1300, ly: 820 },
];
const Parts: React.FC = () => {
  const t = useT(); const cx = 960, cy = 500; const orb = ease(t, c("brain", -0.2), 0.9);
  return <>
    <Rise at={c("four")} until={c("brain", -0.1)} y={120} center><T size={30} w={700} c={MUTED} mono sp={6}>EVERY AGENT IS MADE OF</T><T size={140} w={900} c={AMBER} style={{ textShadow: glow(AMBER, 30) }}>4 parts</T></Rise>
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <defs><radialGradient id="orb"><stop offset="0%" stopColor="#FFE3A3" /><stop offset="45%" stopColor={AMBER} /><stop offset="100%" stopColor={AMBER} stopOpacity={0} /></radialGradient>
        <filter id="g2"><feGaussianBlur stdDeviation="5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      <circle cx={cx} cy={cy} r={130 * orb * (1 + 0.04 * Math.sin(t * 3))} fill="url(#orb)" opacity={orb} />
      {PARTS.slice(1).map((p, i) => { const k = ease(t, c(p.k), 0.9, io); const spin = (t - c(p.k)) * (20 + i * 12) * (i % 2 ? -1 : 1);
        return t >= c(p.k) ? <g key={p.k} filter="url(#g2)" transform={`rotate(${spin} ${cx} ${cy})`}>
          <circle cx={cx} cy={cy} r={p.r} fill="none" stroke={p.col} strokeWidth={3} pathLength={1} strokeDasharray={`${k} 1`} opacity={0.9} />
          <circle cx={cx + p.r} cy={cy} r={9} fill={p.col} opacity={k} />
        </g> : null; })}
    </svg>
    {PARTS.map((p) => <Rise key={p.k} at={c(p.k, 0.2)} until={c("recap4", -0.3)} x={p.lx - 200} y={p.ly} w={400} center><T size={40} w={900} c={p.col} sp={6}>{p.name}</T><T size={22} w={600} c={MUTED} style={{ marginTop: 6 }}>{p.sub}</T></Rise>)}
    {["search the web", "read a file", "open a browser", "run a command", "send an email"].map((s, i) => <Item key={s} x={1480} y={420 + i * 64} at={c("hands", 0.6 + i * 0.5)} until={c("memory", 0.2)} c={BLUE} size={28}>{s}</Item>)}
    {["PLAN", "ACT", "CHECK", "REPEAT"].map((s, i) => { const a = (i / 4) * Math.PI * 2 - Math.PI / 2; return <Rise key={s} at={c("plan", i * 0.45)} until={c("recap4", -0.3)} x={cx + Math.cos(a) * 330 - 100} y={cy + Math.sin(a) * 330 - 22} w={200} center><T size={26} w={800} c="#C08BFF" mono sp={3} style={{ background: BG, padding: "4px 0" }}>{s}</T></Rise>; })}
    <Rise at={c("recap4")} until={c("s3", -0.2)} y={860} center><Spell text="BRAIN · TOOLS · MEMORY · LOOP" at={c("recap4")} size={56} sp={8} c={INK} per={0.03} /></Rise>
    <Rise at={c("remember", 1.0)} until={c("s3", -0.2)} y={950} center><T size={28} w={700} c={AMBER} mono sp={6}>REMEMBER THESE FOUR</T></Rise>
  </>;
};
const LOG: [string, string, boolean | null][] = [
  ["searches", "search news · open 3 pages", true], ["broken", "page 2 · link broken (404)", false], ["different", "try a different source", true],
  ["saves", "save notes → notes.md", true], ["reads", "read notes back", true], ["official", "one tool has no official link", null], ["finds", "find the official link", true], ["brief", "write the brief", true],
];
const Loop: React.FC = () => {
  const t = useT(); const cx = 470, cy = 560, r = 230; const run = t >= c("task", 1);
  const ph = run ? ((t - c("task", 1)) * 0.5) % 1 : 0; const a = ph * Math.PI * 2 - Math.PI / 2; const red = t >= c("broken") && t < c("different");
  return <>
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <defs><filter id="g3"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1D2129" strokeWidth={14} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={red ? RED : AMBER} strokeWidth={4} opacity={ease(t, c("s3"), 1)} filter="url(#g3)" />
      {run && <circle cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={16} fill={red ? RED : "#FFE3A3"} filter="url(#g3)" />}
      {["PLAN", "ACT", "CHECK", "REPEAT"].map((s, i) => { const b = (i / 4) * Math.PI * 2 - Math.PI / 2; const near = run && Math.abs(((ph - i / 4 + 1.5) % 1) - 0.5) < 0.08;
        return <text key={s} x={cx + Math.cos(b) * (r + 62)} y={cy + Math.sin(b) * (r + 62) + 10} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={800} fontSize={26} letterSpacing={3} fill={near ? AMBER : MUTED}>{s}</text>; })}
      <text x={cx} y={cy + 14} textAnchor="middle" fontFamily="Inter" fontWeight={900} fontSize={40} fill={INK} opacity={ease(t, c("s3"), 1)}>THE LOOP</text>
    </svg>
    <Glass x={900} y={170} w={880} h={720} at={c("illus", -0.3)} pad={0} style={{ overflow: "hidden" }}>
      <div style={{ height: 46, display: "flex", alignItems: "center", gap: 8, padding: "0 20px", background: "#101217", borderBottom: "1px solid #ffffff14" }}>
        {[0, 1, 2].map((i) => <div key={i} style={{ width: 12, height: 12, borderRadius: 9, background: "#3A3F48" }} />)}
        <T size={18} w={700} c={MUTED} mono style={{ marginLeft: 14 }}>agent · task</T>
        <T size={18} w={700} c={t < c("brief", 0.6) ? AMBER : GREEN} mono style={{ marginLeft: "auto" }}>{t < c("brief", 0.6) ? "● working" : "● done"}</T>
      </div>
      <div style={{ padding: "26px 30px" }}>
        <T size={18} w={700} c={MUTED} mono>GOAL</T>
        <T size={30} w={700} style={{ marginTop: 8, minHeight: 74 }}><Typed text="Find this week's new AI tools and write me a short brief" a={c("task", 0.5)} b={c("task", 2.6)} /></T>
        {LOG.map(([k, s, ok], i) => t >= c(k) ? <div key={i} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 12, opacity: ease(t, c(k), 0.4), transform: `translateX(${(1 - ease(t, c(k), 0.4)) * -20}px)` }}>
          <T size={22} w={800} c={ok === false ? RED : ok === null ? AMBER : GREEN} mono>{ok === false ? "✕" : ok === null ? "!" : "✓"}</T>
          <T size={24} w={600} c={ok === false ? RED : "#D9D5CC"} mono sp={0}>{s}</T>
        </div> : null)}
      </div>
    </Glass>
    <Note x={904} y={902} at={c("illus")}>Illustration, not a recording</Note>
    <Rise at={c("crash")} until={c("different", -0.1)} x={130} y={150} w={700}><T size={30} w={700} c={RED} mono sp={4}>A NORMAL PROGRAM: CRASH</T></Rise>
    <Rise at={c("nobody")} until={c("s4", -0.2)} x={110} y={140} w={760}><T size={48} w={900}>Nobody told it <span style={{ color: AMBER }}>those steps.</span></T></Rise>
  </>;
};
const Workflow: React.FC = () => {
  const t = useT(); const steps = ["Email arrives", "Save attachment", "Send a message"]; const flow = ((t - c("email")) * 0.5) % 1;
  const agent = t >= c("agentdiff", -0.2); const kb = ease(t, c("agentdiff"), 1.6, io);
  return <>
    <Rise at={c("fixed", -0.3)} x={160} y={150} w={900}><T size={28} w={700} c={BLUE} mono sp={6}>WORKFLOW</T><T size={40} w={700} c="#D9D5CC" style={{ marginTop: 8 }}>A fixed path. You decide every step in advance.</T></Rise>
    <div style={{ position: "absolute", left: 160, top: 300, display: "flex", alignItems: "center", gap: 0, opacity: ease(t, c("email", -0.2)) }}>
      {steps.map((s, i) => <React.Fragment key={s}>
        <div style={{ padding: "20px 28px", borderRadius: 16, border: `2px solid ${t >= c("email", i * 0.6) ? BLUE : DIM}`, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK, background: t >= c("email") && Math.floor(flow * 3) === i ? `${BLUE}22` : "#0E1015", boxShadow: t >= c("email", i * 0.6) ? glow(BLUE, 10) : "none" }}>{s}</div>
        {i < 2 && <div style={{ width: 90, height: 3, background: DIM }} />}
      </React.Fragment>)}
    </div>
    <div style={{ position: "absolute", left: 160, top: 420, display: "flex", gap: 40 }}>
      {[["same", "same steps every time"], ["cheap", "cheap"], ["cheap", "predictable"]].map(([k, s], i) => { const p = ease(t, c(k, i === 2 ? 0.8 : 0)); return <T key={s} size={28} w={600} c={MUTED} style={{ opacity: p }}>· {s}</T>; })}
    </div>
    {agent && <>
      <Rise at={c("agentdiff", -0.2)} x={160} y={560} w={900}><T size={28} w={700} c={AMBER} mono sp={6}>AGENT</T><T size={40} w={700} c="#D9D5CC" style={{ marginTop: 8 }}>The AI decides the steps while it works.</T></Rise>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><filter id="g4"><feGaussianBlur stdDeviation="5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
        {["M 180 820 C 400 820 420 720 640 720", "M 180 820 C 400 820 420 900 640 900", "M 640 720 C 820 720 840 660 1040 660", "M 640 720 C 820 720 840 790 1040 790", "M 640 900 C 820 900 840 960 1040 960"].map((d, i) =>
          <path key={i} d={d} fill="none" stroke={DIM} strokeWidth={4} />)}
        {["M 180 820 C 400 820 420 720 640 720", "M 640 720 C 820 720 840 790 1040 790"].map((d, i) =>
          <path key={"a" + i} d={d} fill="none" stroke={AMBER} strokeWidth={5} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - Math.min(1, Math.max(0, kb * 2 - i))} filter="url(#g4)" />)}
        {[[180, 820], [640, 720], [640, 900], [1040, 660], [1040, 790], [1040, 960]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={10} fill={i === 0 || i === 1 || i === 4 ? AMBER : DIM} />)}
      </svg>
    </>}
  </>;
};
const Test: React.FC = () => {
  const t = useT(); const who = t >= c("aidid") ? 1 : t >= c("youdid") ? 0 : -1;
  return <>
    <Rise at={c("test")} y={150} center><T size={26} w={700} c={MUTED} mono sp={6}>THE SIMPLE TEST</T></Rise>
    <div style={{ position: "absolute", left: 0, right: 0, top: 210, textAlign: "center" }}><Spell text="WHO DECIDES THE STEPS?" at={c("who", -0.2)} size={96} sp={4} /></div>
    {[["YOU", "it's a workflow", 0, BLUE], ["THE AI", "it's an agent", 1, AMBER]].map(([a, b, i, col]) => { const on = who === i; const k = ease(t, c(i ? "aidid" : "youdid", -0.2));
      return <div key={a as string} style={{ position: "absolute", left: i ? 1000 : 400, top: 430, width: 520, padding: "34px 40px", borderRadius: 24, border: `2px solid ${on ? col : DIM}`, background: on ? `${col}14` : "#0C0E13", boxShadow: on ? glow(col as string, 18) : "none", opacity: k, transform: `scale(${on ? 1.03 : 1})` }}>
        <T size={52} w={900} c={on ? (col as string) : INK} sp={3}>{a}</T><T size={32} w={600} c="#C8C4BB" style={{ marginTop: 10 }}>→ {b}</T></div>; })}
    <Rise at={c("advice")} x={400} y={720} w={1120}><T size={22} w={700} c={AMBER} mono sp={5}>ANTHROPIC'S OWN ADVICE</T><T size={44} w={800} style={{ marginTop: 10 }}>Start with a simple workflow. Use an agent only where the job needs flexibility.</T></Rise>
    {t >= c("cost") && <div style={{ position: "absolute", left: 400, top: 920, width: 1120 }}>
      <T size={20} w={700} c={RED} mono sp={4}>AGENTS COST MORE · MISTAKES PILE UP STEP TO STEP</T>
      <div style={{ marginTop: 12, height: 8, borderRadius: 9, background: "#1A1D24" }}><div style={{ width: `${100 * ease(t, c("cost"), 1.6, io)}%`, height: "100%", borderRadius: 9, background: `linear-gradient(90deg, ${AMBER}, ${RED})`, boxShadow: glow(RED, 10) }} /></div>
    </div>}
  </>;
};
const ERAS = [
  { k: "shakey", year: "1966–72", title: "Shakey the robot", sub: "SRI · could look around, plan and move", src: "shakey", url: "SRI International", len: 7.3, ratio: 680 / 630, w: 470, credit: "Photo: SRI International, CC BY-SA 3.0, via Wikimedia Commons" },
  { k: "react", year: "Oct 2022", title: "ReAct", sub: "a language model that mixes thinking with acting", src: "react", url: "arxiv.org/abs/2210.03629", len: 6, ratio: 479 / 810, w: 820 },
  { k: "cu", year: "Oct 2024", title: "Claude uses a computer", sub: "looks at the screen, clicks and types", src: "cu", url: "anthropic.com/news", len: 5, ratio: 479 / 810, w: 820 },
  { k: "operator", year: "2025", title: "Operator & Codex", sub: "OpenAI · its own browser, and coding", src: "operator", url: "openai.com", len: 5, ratio: 479 / 810, w: 820 },
];
const History: React.FC = () => {
  const t = useT(); const cur = ERAS.reduce((a, e, i) => (t >= c(e.k, -0.2) ? i : a), -1);
  return <>
    <Rise at={c("began")} until={c("shakey", -0.4)} y={380} center><T size={30} w={700} c={MUTED} mono sp={6}>MOST PEOPLE THINK</T><T size={96} w={900} style={{ marginTop: 14 }}>Agents began in <span style={{ color: AMBER }}>2023</span>.</T></Rise>
    {cur >= 0 && <>
      <div style={{ position: "absolute", left: 0, top: 900, width: 1920, height: 110, background: "#0C0E13", borderTop: "1px solid #ffffff12", borderBottom: "1px solid #ffffff12" }}>
        {Array.from({ length: 40 }).map((_, i) => <div key={i} style={{ position: "absolute", left: 20 + i * 48 - ((t * 30) % 48), top: 8, width: 22, height: 12, borderRadius: 3, background: "#1A1D24" }} />)}
        {Array.from({ length: 40 }).map((_, i) => <div key={"b" + i} style={{ position: "absolute", left: 20 + i * 48 - ((t * 30) % 48), bottom: 8, width: 22, height: 12, borderRadius: 3, background: "#1A1D24" }} />)}
        {ERAS.map((e, i) => <div key={e.k} style={{ position: "absolute", left: 220 + i * 420, top: 36, display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 14, height: 14, borderRadius: 9, background: i <= cur ? AMBER : DIM, boxShadow: i === cur ? glow(AMBER, 10) : "none" }} />
          <T size={28} w={800} c={i <= cur ? INK : MUTED} mono sp={1}>{e.year}</T></div>)}
      </div>
    </>}
    {ERAS.map((e, i) => { const until = i < ERAS.length - 1 ? c(ERAS[i + 1].k, -0.2) : c("old", -0.2);
      return <React.Fragment key={e.k}>
        <Screen src={e.src} url={e.url} x={i === 0 ? 1180 : 960} y={i === 0 ? 120 : 200} w={e.w} at={c(e.k, -0.2)} until={until} len={e.len} ratio={e.ratio} />
        <Rise at={c(e.k)} until={until} x={150} y={250} w={760}>
          <T size={150} w={900} c={AMBER} sp={-4} style={{ textShadow: glow(AMBER, 30) }}>{e.year}</T>
          <T size={54} w={800} style={{ marginTop: 10 }}>{e.title}</T><T size={30} w={600} c={MUTED} style={{ marginTop: 12 }}>{e.sub}</T>
          {e.credit && <T size={17} w={600} c={MUTED} style={{ marginTop: 22 }}>{e.credit}</T>}
        </Rise>
      </React.Fragment>; })}
    <Rise at={c("old")} until={c("s6", -0.2)} y={330} center><T size={96} w={900}>The idea is <span style={{ color: AMBER }}>old.</span></T><T size={40} w={600} c="#C8C4BB" style={{ marginTop: 22 }}>What changed: better models, and better places for them to work.</T></Rise>
  </>;
};
const Always: React.FC = () => {
  const t = useT();
  return <>
    <Rise at={c("since", 0.4)} x={160} y={170} w={1600}><T size={26} w={700} c={MUTED} mono sp={6}>SINCE SEPTEMBER 2026 · THREE OF THE BIGGEST AI COMPANIES</T></Rise>
    <div style={{ position: "absolute", left: 160, top: 250 }}><Spell text="ALWAYS ON." at={c("alwayson")} size={150} sp={6} c={AMBER} /></div>
    <Item x={170} y={480} at={c("alwayson", 0.9)} size={44}>They don't wait for you to type.</Item>
    <Item x={170} y={560} at={c("bg")} c={BLUE} size={44}>They work in the background.</Item>
    <Item x={170} y={640} at={c("bg", 1.0)} c={GREEN} size={44}>They message you first.</Item>
    <Rise at={c("fourth")} x={160} y={800} w={1500}><T size={34} w={600} c={MUTED}>Three of them, and a fourth you can run yourself.</T></Rise>
  </>;
};
const VIRAL = [
  { k: "dots", until: "muse", src: "dots", url: "openai.com/index/introducing-dots", len: 12, who: "ChatGPT Dots", by: "OPENAI", logo: "openai", date: "Announced 29 Sep 2026", facts: [["always-on agents inside ChatGPT", "dots"], ["each has its own cloud computer + browser", "cloudpc"], ["now on ChatGPT Plus", "plus"]] },
  { k: "muse", until: "duet", src: "muse", url: "about.fb.com/news", len: 11.5, who: "Muse", by: "META", logo: "meta", date: "Launched 8 Sep 2026", facts: [["browsing · shopping · forms · email · travel", "muse"], ["runs in its own secure virtual machine", "vm"], ["asks before anything serious", "signoff"]] },
  { k: "duet", until: "promised", src: "duet", url: "claude.com/product/claude-duet", len: 14, who: "Claude Duet", by: "ANTHROPIC", logo: "anthropic", date: "Research preview · 21 Oct 2026", facts: [["sends you a morning brief", "morning"], ["checks with you before it acts", "morning"], ["waitlist · paid Claude plans", "waitlist"]] },
];
const Viral: React.FC = () => {
  const t = useT();
  return <>
    <Rise at={c("viral")} until={c("dots", -0.2)} y={420} center><T size={96} w={900}>Meet the viral ones.</T></Rise>
    {VIRAL.map((v) => { const a = c(v.k, -0.1), b = c(v.until, -0.2); if (t < a - 0.2 || t > b + 0.6) return null;
      return <React.Fragment key={v.k}>
        <Screen src={v.src} url={v.url} x={1000} y={210} w={800} at={a} until={b} len={v.len} />
        <Rise at={a} until={b} x={150} y={170} w={800}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}><Logo n={v.logo} size={40} c={MUTED} /><T size={26} w={700} c={MUTED} mono sp={6}>{v.by}</T></div>
          <T size={96} w={900} style={{ marginTop: 16 }}>{v.who}</T><T size={30} w={700} c={AMBER} mono sp={2} style={{ marginTop: 10 }}>{v.date}</T>
        </Rise>
        {v.facts.map(([s, k], i) => <Item key={s} x={160} y={540 + i * 80} at={Math.max(a + 0.5, c(k, 0.3 + i * 0.4))} until={b} size={34} c={i === 2 && v.k === "muse" ? GREEN : AMBER}>{s}</Item>)}
        {v.k === "muse" && <Note x={190} y={800} at={c("muse", 4)}>Availability depends on country</Note>}
      </React.Fragment>; })}
  </>;
};
const Open: React.FC = () => {
  const t = useT(); const bars = ease(t, c("board", -0.4), 1.4, io);
  return <>
    <Rise at={c("promised", 0.3)} until={c("hermes", -0.2)} y={330} center><T size={30} w={700} c={MUTED} mono sp={6}>THOSE THREE RUN ON A COMPANY'S CLOUD</T><T size={96} w={900} style={{ marginTop: 18 }}>These run on <span style={{ color: GREEN }}>yours.</span></T><T size={36} w={600} c="#C8C4BB" style={{ marginTop: 18 }}>Open-source agents you can run yourself.</T></Rise>
    <Screen src="hermes" url="hermes-agent.nousresearch.com" x={1000} y={210} w={800} at={c("hermes", -0.1)} until={c("may", -0.2)} len={10.6} />
    <Rise at={c("hermes")} until={c("may", -0.2)} x={150} y={190} w={820}><T size={26} w={700} c={MUTED} mono sp={6}>NOUS RESEARCH · FEB 2026</T><T size={88} w={900} style={{ marginTop: 12 }}>Hermes Agent</T></Rise>
    <Item x={160} y={470} at={c("hermes", 2.0)} until={c("may", -0.2)} c={GREEN} size={34}>open source</Item>
    <Item x={160} y={550} at={c("remembers")} until={c("may", -0.2)} c={GREEN} size={34}>remembers things across sessions</Item>
    <Item x={160} y={630} at={c("skills")} until={c("may", -0.2)} c={GREEN} size={34}>builds reusable skills from experience</Item>
    <Glass x={260} y={250} w={1400} h={500} at={c("may", -0.1)} until={c("openclaw", -0.2)} pad={50}>
      <T size={22} w={700} c={MUTED} mono sp={4}>BY MAY 2026 · ONE POPULAR USAGE LEADERBOARD</T>
      {[["Hermes Agent", 1, GREEN], ["OpenClaw", 0.86, "#6B7280"]].map(([n, v, col], i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 30, marginTop: 50 }}>
        <T size={40} w={800} style={{ width: 330 }}>{n}</T>
        <div style={{ flex: 1, height: 50, borderRadius: 10, background: "#1A1D24", overflow: "hidden" }}><div style={{ width: `${(v as number) * 100 * bars}%`, height: "100%", borderRadius: 10, background: col as string, boxShadow: i ? "none" : glow(GREEN, 14) }} /></div>
      </div>)}
      <T size={18} w={600} c={MUTED} style={{ marginTop: 44 }}>OpenRouter daily token ranking, 10 May 2026, as reported by The Batch. Bars show the order only.</T>
    </Glass>
    <Screen src="openclaw" url="github.com/openclaw/openclaw" x={1000} y={210} w={800} at={c("openclaw", -0.1)} until={c("kinds", -0.2)} len={7} />
    <Rise at={c("openclaw")} until={c("kinds", -0.2)} x={150} y={190} w={820}><T size={26} w={700} c={MUTED} mono sp={6}>STARTED THE PERSONAL-AGENT WAVE</T><T size={88} w={900} style={{ marginTop: 12 }}>OpenClaw</T></Rise>
    <Item x={160} y={470} at={c("openclaw", 2.0)} until={c("kinds", -0.2)} c={BLUE} size={34}>talk to it in WhatsApp and Telegram</Item>
    <Item x={160} y={550} at={c("security")} until={c("kinds", -0.2)} c={RED} size={34}>had security problems early on</Item>
    <Note x={190} y={610} at={c("security")}>Source: The Batch (DeepLearning.AI)</Note>
    <Rise at={c("nextvid", 0.6)} until={c("kinds", -0.2)} x={150} y={720} w={800}><T size={26} w={700} c={AMBER} mono sp={5}>NEXT VIDEO · WE SET UP HERMES</T></Rise>
  </>;
};
const Safe: React.FC = () => {
  const t = useT(); const nodes = [[760, 420], [1160, 420], [1160, 720], [760, 720]]; const p = ((t - c("teams")) * 0.6) % 4; const seg = Math.floor(p), u = p - seg;
  const A = nodes[seg] ?? nodes[0], B = nodes[(seg + 1) % 4]; const warn = t >= c("mistakes", -0.1); const sm = t >= c("small", -0.2);
  return <>
    {!warn && <>
      <Rise at={c("kinds", 0.3)} x={150} y={170} w={1600}><T size={26} w={700} c={MUTED} mono sp={6}>A FEW MORE KINDS · CODING · RESEARCH · BROWSER</T></Rise>
      <Rise at={c("teams", -0.2)} x={150} y={240} w={700}><T size={88} w={900}>Agent teams.</T><T size={34} w={600} c="#C8C4BB" style={{ marginTop: 16 }}>Each has a name and a job, and they hand work to each other.</T></Rise>
      {t >= c("teams") && <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: lin(t, c("teams"), c("teams", 0.6)) }}>
        <rect x={760} y={420} width={400} height={300} fill="none" stroke={DIM} strokeWidth={3} transform="translate(300 0)" />
        {nodes.map(([x, y], i) => <g key={i} transform="translate(300 0)"><circle cx={x} cy={y} r={46} fill="#0E1015" stroke={[AMBER, BLUE, GREEN, "#C08BFF"][i]} strokeWidth={4} /><text x={x} y={y + 9} textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={800} fontSize={24} fill={INK}>{["A1", "A2", "A3", "A4"][i]}</text></g>)}
        <circle cx={A[0] + (B[0] - A[0]) * u + 300} cy={A[1] + (B[1] - A[1]) * u} r={14} fill="#FFE3A3" style={{ filter: `drop-shadow(0 0 12px ${AMBER})` }} />
      </svg>}
    </>}
    {warn && !sm && <>
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 50% 45%, ${RED}${Math.round(20 + 14 * Math.sin(t * 4)).toString(16)} 0%, transparent 55%)` }} />
      <Rise at={c("mistakes", -0.1)} y={210} center><T size={26} w={700} c={RED} mono sp={6}>ONE THING TO REMEMBER</T><T size={110} w={900} style={{ marginTop: 16 }}>Agents make <span style={{ color: RED, textShadow: glow(RED, 24) }}>mistakes.</span></T></Rise>
      <Item x={520} y={520} at={c("access")} c={RED} size={40}>some get full access to your computer</Item>
      <Item x={520} y={600} at={c("nocheck")} c={RED} size={40}>they can run commands without asking</Item>
      <Item x={520} y={700} at={c("pause")} c={GREEN} size={40}>Muse and Duet pause before serious actions</Item>
      <Rise at={c("pause", 1.5)} x={560} y={780} w={900}><T size={30} w={600} c={MUTED}>That's a good habit to look for.</T></Rise>
    </>}
    {sm && <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 360, textAlign: "center" }}><Spell text="START SMALL." at={c("small", -0.1)} size={120} sp={6} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 520, textAlign: "center" }}><Spell text="CHECK THE RESULT." at={c("check", -0.1)} size={120} sp={6} c={AMBER} /></div>
    </>}
  </>;
};
const Recap: React.FC = () => {
  const t = useT(); const W = [["BRAIN", AMBER], ["TOOLS", BLUE], ["MEMORY", GREEN], ["LOOP", "#C08BFF"]];
  return <>
    <Rise at={c("recap")} y={290} center><T size={30} w={700} c={MUTED} mono sp={6}>SO NOW YOU KNOW</T></Rise>
    <div style={{ position: "absolute", left: 0, right: 0, top: 400, display: "flex", justifyContent: "center", gap: 70 }}>
      {W.map(([w, col], i) => { const k = ease(t, c("recap", 0.4 + i * 0.35), 0.6); return <T key={w} size={110} w={900} c={col} sp={4} style={{ opacity: k, transform: `translateY(${(1 - k) * 30}px)`, textShadow: glow(col, 26) }}>{w}</T>; })}
    </div>
    <Rise at={c("recap", 2.4)} y={600} center><T size={40} w={600} c="#C8C4BB">how the loop works, and how it's different from a workflow.</T></Rise>
  </>;
};

/* ---------- scene list ---------- */
const SCENES: [number, number, React.FC][] = [
  [c("logos", -0.1), c("what", -0.1), Hook],
  [c("everywhere", -0.1), c("s1", -0.1), TitleCard],
  [c("s1", -0.1), c("lost", -0.2), Chat],
  [c("lost", -0.2), c("isagent", -0.1), Road],
  [c("anthropic", -0.1), c("s2", -0.1), Definition],
  [c("s2", -0.1), c("s3", -0.1), Parts],
  [c("s3", -0.1), c("s4", -0.1), Loop],
  [c("s4", -0.1), c("test", -0.2), Workflow],
  [c("test", -0.2), c("s5", -0.1), Test],
  [c("s5", -0.1), c("s6", -0.1), History],
  [c("since", -0.1), c("viral", -0.2), Always],
  [c("viral", -0.2), c("promised", -0.1), Viral],
  [c("promised", -0.1), c("kinds", -0.1), Open],
  [c("kinds", -0.1), c("recap", -0.1), Safe],
  [c("recap", -0.1), c("comments", -0.1), Recap],
];
const Scenes: React.FC = () => {
  const t = useT();
  return <>{SCENES.map(([a, b, S], i) => {
    if (t < a - 0.05 || t > b + 0.5) return null;
    const o = Math.min(lin(t, a, a + 0.45), 1 - lin(t, b, b + 0.45)); const push = 1 + 0.035 * lin(t, a, b + 0.5);
    return <AbsoluteFill key={i} style={{ opacity: o, transform: `scale(${push})` }}><S /></AbsoluteFill>;
  })}</>;
};

/* ---------- AI clips (Muse, by the creator) ---------- */
const CLIPS: [number, number, number][] = [
  [1, c("keeps", -0.2), c("what", -0.1)], [2, c("talks", -0.2), c("think", -0.2)], [3, c("closed", -0.4), c("isagent", -0.1)],
  [4, c("recap4", -0.2), c("s3", -0.2)], [5, c("broken", -0.2), c("saves")], [6, c("alwayson", -0.2), c("fourth", -0.2)],
  [7, c("fourth", -0.2), c("viral", -0.2)], [8, c("pause", -0.2), c("small", -0.2)],
];
const AIClips: React.FC = () => {
  const t = useT(); if (!HAVE_CLIPS) return null;
  return <>{CLIPS.map(([n, a, b]) => { const e = Math.min(b, a + 6.5); if (t < a || t > e + 0.4) return null; const o = Math.min(lin(t, a, a + 0.4), 1 - lin(t, e - 0.3, e + 0.2));
    return <AbsoluteFill key={n} style={{ opacity: o }}>
      <Sequence from={f(a)} durationInFrames={f(e - a + 0.5)} layout="none"><OffthreadVideo src={staticFile(`b/l1c/ai_${String(n).padStart(2, "0")}.mp4`)} muted playbackRate={Math.min(1.3, Math.max(0.8, 7 / (e - a)))} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></Sequence>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #07080B66, transparent 25%, transparent 70%, #07080Bcc)" }} />
      <div style={{ position: "absolute", right: 40, top: 36, fontFamily: INTER, fontWeight: 600, fontSize: 18, color: "#ffffffaa" }}>AI-generated scene</div>
    </AbsoluteFill>; })}</>;
};

/* ---------- chapter cards ---------- */
const Chapter: React.FC = () => {
  const t = useT(); const ch = CHAPTERS.find(([k]) => t >= c(k, -0.15) && t < c(k, CH_LEN)); if (!ch) return null;
  const a = c(ch[0], -0.15); const o = Math.min(lin(t, a, a + 0.25), 1 - lin(t, a + CH_LEN - 0.4, a + CH_LEN));
  return <AbsoluteFill style={{ background: "#050608ee", opacity: o, alignItems: "center", justifyContent: "center" }}>
    <div style={{ textAlign: "center" }}>
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 220, lineHeight: 1, color: "transparent", WebkitTextStroke: `3px ${AMBER}`, opacity: ease(t, a, 0.6), filter: `drop-shadow(0 0 30px ${AMBER}55)` }}>{ch[1]}</div>
      <div style={{ marginTop: 18 }}><Spell text={ch[2].toUpperCase()} at={a + 0.2} size={64} sp={14} per={0.03} /></div>
      <div style={{ margin: "30px auto 0", height: 3, width: 420 * ease(t, a + 0.3, 0.8, io), background: AMBER, boxShadow: glow(AMBER, 8) }} />
    </div>
  </AbsoluteFill>;
};

/* ---------- face ---------- */
const BAR = 120;
const Face: React.FC = () => {
  const t = useT(); const k = faceK(t); if (k <= 0 || t >= D.duration) return null;
  const win = FACE.find(([a, b]) => t >= a - 0.4 && t < b + 0.4) ?? FACE[0]; const push = 1.02 + 0.04 * lin(t, win[0], win[1]);
  return <AbsoluteFill style={{ opacity: k }}>
    <AbsoluteFill style={{ transform: `scale(${push})` }}><OffthreadVideo src={staticFile("r/l1b_aroll.mp4")} muted style={{ width: "100%", height: "100%", filter: "contrast(1.1) saturate(0.78) brightness(0.92) sepia(0.08)" }} /></AbsoluteFill>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 45%, #000000aa 100%)" }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: BAR, background: "#000" }} />
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: BAR, background: "#000" }} />
  </AbsoluteFill>;
};
const CTA: React.FC = () => {
  const t = useT(); if (t < c("comments") || t >= D.duration) return null; const sub = c("subscribe"); const on = t >= sub + 0.35;
  return <>
    <Glass x={110} y={190} w={660} at={c("comments", 0.2)} until={c("nextv", -0.2)} pad={34} edge={`${AMBER}55`}>
      <T size={20} w={700} c={AMBER} mono sp={4}>TELL ME IN THE COMMENTS</T>
      <T size={40} w={800} style={{ marginTop: 12 }}>Which would you try first?</T>
      <div style={{ display: "flex", gap: 12, marginTop: 20, flexWrap: "wrap" }}>{["Dots", "Muse", "Duet", "Hermes"].map((s) => <div key={s} style={{ padding: "8px 20px", borderRadius: 99, border: `1px solid ${AMBER}88`, color: AMBER, fontFamily: INTER, fontWeight: 700, fontSize: 26 }}>{s}</div>)}</div>
      <T size={28} w={600} c="#C8C4BB" style={{ marginTop: 20 }}>…and one boring job you'd hand to an agent?</T>
    </Glass>
    <Glass x={110} y={190} w={620} at={c("nextv")} until={c("bye", -0.2)} pad={28} style={{ display: "flex", alignItems: "center", gap: 22 }}>
      <div style={{ width: 80, height: 80, borderRadius: 99, background: AMBER, color: BG, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 28 }}>AI</div>
      <div style={{ flex: 1 }}><T size={32} w={800}>AI with Kalyan</T><T size={20} w={600} c={MUTED} style={{ marginTop: 4 }}>Next: build your own agent, on screen</T></div>
      <div style={{ transform: `scale(${interpolate(t, [sub + 0.25, sub + 0.35, sub + 0.5], [1, 0.92, 1], clamp)})`, padding: "14px 22px", borderRadius: 12, background: on ? "#22262E" : RED, color: INK, fontFamily: INTER, fontWeight: 800, fontSize: 24 }}>{on ? "Subscribed ✓" : "Subscribe"}</div>
    </Glass>
  </>;
};

/* ---------- captions: sentence lines, key words in amber ---------- */
const KEY = /^(agents?|ai|chatbot|talks|does|brain|tools|memory|loop|workflow|goal|steps?|mistakes|always|dots|muse|duet|hermes|openclaw|claude|anthropic|openai|meta|shakey|react|operator|codex|small|check|result|subscribe|four|open|source)$/i;
const lines = chunkWords(D.words, 8, 46);
const Captions: React.FC = () => {
  const t = useT(); if (t >= D.duration || (t >= c("comments", -0.2))) return null;
  const ch = activeChunk(lines, t); if (!ch) return null; const face = faceK(t) > 0.5; const k = lin(t, ch.s - 0.05, ch.s + 0.15);
  return <div style={{ position: "absolute", left: 0, right: 0, top: face ? 1080 - BAR + 30 : 985, display: "flex", justifyContent: "center", opacity: k }}>
    <div style={{ maxWidth: 1500, textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 40, letterSpacing: -0.3, textShadow: "0 2px 14px #000, 0 0 2px #000" }}>
      {ch.words.map((w, i) => { const on = t >= w.s - 0.03; const key = KEY.test(w.w.replace(/[^A-Za-z]/g, ""));
        return <span key={i} style={{ color: key ? AMBER : INK, opacity: on ? 1 : 0.42, fontWeight: key ? 800 : 600 }}>{w.w}{i < ch.words.length - 1 ? " " : ""}</span>; })}
    </div>
  </div>;
};

/* ---------- atmosphere ---------- */
const Atmos: React.FC = () => {
  const t = useT(); const fr = useCurrentFrame();
  const gx = ((fr * 7919) % 640) - 320, gy = ((fr * 104729) % 360) - 180;
  return <>
    <AbsoluteFill style={{ background: `radial-gradient(circle at ${30 + 10 * Math.sin(t * 0.07)}% ${30 + 8 * Math.cos(t * 0.05)}%, #F5A52414 0%, transparent 45%), radial-gradient(circle at ${75 + 8 * Math.cos(t * 0.06)}% ${70 + 6 * Math.sin(t * 0.08)}%, #4DA3FF12 0%, transparent 50%)` }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 50%, #000000cc 100%)", pointerEvents: "none" }} />
    <Img src={staticFile("b/l1c/grain.png")} style={{ position: "absolute", left: -320 + gx, top: -180 + gy, width: 2560, height: 1440, opacity: 0.07, mixBlendMode: "overlay" }} />
  </>;
};
const Outro: React.FC = () => {
  const t = useT(); const a = D.duration; if (t < a) return null; const o = Math.min(lin(t, a, a + 0.4), 1 - lin(t, END - 0.8, END));
  return <AbsoluteFill style={{ background: BG, opacity: o }}>
    <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center" }}>
      <T size={26} w={700} c={AMBER} mono sp={8} style={{ opacity: lin(t, a + 0.2, a + 0.6) }}>AI WITH KALYAN</T>
      <div style={{ marginTop: 26 }}><Spell text="WHAT ARE AI AGENTS?" at={a + 0.3} size={110} sp={6} /></div>
      <T size={34} w={600} c="#C8C4BB" style={{ marginTop: 40, opacity: lin(t, a + 1.2, a + 1.6) }}>Full setup guide · aiwithkalyan.com</T>
    </div>
  </AbsoluteFill>;
};

/* ---------- main ---------- */
export const L1c: React.FC = () => {
  const fk = faceK(useT());
  const sceneIn: [number, string, number][] = SCENES.slice(1).map(([a]) => [a, "whoosh", 0.03]);
  const chap: [number, string, number][] = CHAPTERS.flatMap(([k]) => [[c(k, -1.4), "riser", 0.03], [c(k, -0.1), "impact", 0.07]] as [number, string, number][]);
  const soft: [number, string, number][] = ["keeps", "msg", "step", "nocode", "scary", "does", "another", "goal", "brain", "hands", "memory", "loop", "searches", "different", "saves", "finds",
    "youdid", "aidid", "shakey", "react", "cu", "operator", "dots", "muse", "duet", "hermes", "openclaw", "pause"].map((k) => [c(k), "blip", 0.035]);
  const sfx: [number, string, number][] = [...sceneIn, ...chap, ...soft,
    [c("everywhere", 0.1), "impact", 0.07], [c("closed"), "glitch", 0.04], [c("broken"), "glitch", 0.045], [c("brief", 0.6), "ding", 0.05], [c("task", 0.5), "typing", 0.04], [c("type"), "typing", 0.04],
    [c("who", -0.2), "impact", 0.06], [c("old"), "impact", 0.05], [c("alwayson"), "impact", 0.06], [c("mistakes", -0.1), "heartbeat", 0.06], [c("small", -0.1), "impact", 0.06], [c("check", -0.1), "impact", 0.06],
    [c("recap", 0.4), "impact", 0.05], [c("subscribe", 0.3), "click", 0.08], [D.duration + 0.3, "impact", 0.06]];
  return <AbsoluteFill style={{ background: BG }}>
    {fk < 1 && <><Atmos /><Scenes /><AIClips /></>}
    <Face />
    <Chapter />
    <CTA />
    <Captions />
    <Outro />
    <Audio src={staticFile("r/l1b_aroll.mp4")} />
    <Music src="r/l1c_music.wav" total={END} base={0.055} boosts={[[D.duration, END, 0.12]]} />
    {sfx.map(([s, n, v], i) => <Sfx key={i} at={s} name={n} vol={v} />)}
  </AbsoluteFill>;
};
