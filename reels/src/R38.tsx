import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r38_words.json";
import face from "../public/r/r38_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 38: "3 automatic ways to earn with Meta Muse". Style: ref-blue-glass (variant B, chapters).
   Split layout, glow word screens at each chapter start, chapter chip on every graphic, app squircles joined by dashed lines,
   big buttons with named cursors (YOU, BUYER, PLATFORM, CLAUDE), rising graph, thumbnail fan, final network diagram.
   Only the Claude mark is a real logo; other apps are plain CSS tiles with their names. Example content is our own.
   Times = seconds on the 73.3 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r38_aroll.mp4";
const OUTRO = 2.4;
const END = D.duration + OUTRO;
export const R38_FRAMES = Math.ceil(END * FPS);

const BLUE = "#2F5BFF", DEEP = "#1638C9", NAVY = "#0B1E7A", INK = "#0E1430", MUTED = "#5B6787", LIME = "#D7FF3A", LAV = "#CFC8FF";
const ORANGE = "#E8663D", GREEN = "#1FBF6A", RED = "#F0444F", LI = "#0A66C2";
const SERIF = "'Instrument Serif', serif";
const B = (n: string) => staticFile(`b/r38/${n}`);
const backE = Easing.out(Easing.back(1.6));
const ease = Easing.inOut(Easing.cubic);
const pop = (frame: number, at: number, d = 8) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const fade = (frame: number, at: number, d = 6) => interpolate(frame - at, [0, d], [0, 1], clamp);
const typed = (frame: number, at: number, text: string, cps = 34) => text.slice(0, Math.max(0, Math.floor(((frame - at) / FPS) * cps)));

/* ---------- shared pieces ---------- */
const Ground: React.FC<{ dark?: boolean; children?: React.ReactNode }> = ({ dark, children }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden",
    background: dark ? `linear-gradient(160deg, ${DEEP} 0%, ${NAVY} 100%)` : "linear-gradient(170deg, #F7F9FF 0%, #E4ECFF 100%)" }}>
    <div style={{ position: "absolute", right: -260, top: -300, width: 900, height: 900, borderRadius: "50%",
      background: dark ? "radial-gradient(circle, rgba(91,140,255,0.55) 0%, rgba(91,140,255,0) 65%)" : "radial-gradient(circle, rgba(91,140,255,0.35) 0%, rgba(91,140,255,0) 65%)" }} />
    <div style={{ position: "absolute", left: -300, bottom: -380, width: 800, height: 800, borderRadius: "50%",
      background: dark ? "radial-gradient(circle, rgba(207,200,255,0.25) 0%, rgba(207,200,255,0) 65%)" : "radial-gradient(circle, rgba(207,200,255,0.55) 0%, rgba(207,200,255,0) 65%)" }} />
    {children}
  </div>
);
const Glass: React.FC<{ x: number; y: number; w: number; h?: number; at?: number; tilt?: number; children?: React.ReactNode; style?: React.CSSProperties; pad?: number }> = ({ x, y, w, h, at = 0, tilt = 0, children, style, pad = 32 }) => {
  const frame = useCurrentFrame(); const p = pop(frame, at, 9);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, padding: pad, boxSizing: "border-box", borderRadius: 30,
      background: "rgba(255,255,255,0.82)", border: "2px solid rgba(255,255,255,0.95)", boxShadow: "0 30px 70px rgba(30,77,255,0.20), inset 0 1px 0 #fff",
      opacity: frame < at ? 0 : Math.min(1, p * 1.5), transform: `perspective(1600px) rotateX(${tilt * 0.8}deg) rotateY(${-tilt}deg) translateY(${(1 - p) * 40}px)`, ...style }}>
      {children}
    </div>
  );
};
const Logo: React.FC<{ src: string; x: number; y: number; s?: number; at?: number; bg?: string }> = ({ src, x, y, s = 150, at = 0, bg = "#fff" }) => {
  const frame = useCurrentFrame(); const p = pop(frame, at, 9);
  const bob = Math.sin((frame + x) / 18) * 5;
  return (
    <div style={{ position: "absolute", left: x, top: y + bob, width: s, height: s, borderRadius: s * 0.26, background: bg, boxShadow: "0 22px 50px rgba(30,77,255,0.25)",
      display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${p})`, opacity: frame < at ? 0 : 1 }}>
      <Img src={src} style={{ width: s * 0.62, height: s * 0.62 }} />
    </div>
  );
};
const Sel: React.FC<{ x: number; y: number; w: number; h: number; at: number; c?: string }> = ({ x, y, w, h, at, c = BLUE }) => {
  const frame = useCurrentFrame(); const p = interpolate(frame - at, [0, 7], [0, 1], { ...clamp, easing: ease });
  if (frame < at) return null;
  const hd = (l: number, t: number) => <div style={{ position: "absolute", left: l - 9, top: t - 9, width: 18, height: 18, background: "#fff", border: `3px solid ${c}` }} />;
  return (
    <div style={{ position: "absolute", left: x + (w * (1 - p)) / 2, top: y + (h * (1 - p)) / 2, width: w * p, height: h * p, border: `3px solid ${c}`, background: "rgba(47,91,255,0.07)" }}>
      {p > 0.95 && <>{hd(0, 0)}{hd(w, 0)}{hd(0, h)}{hd(w, h)}</>}
    </div>
  );
};
const NCursor: React.FC<{ keys: [number, number, number][]; label?: string; c?: string; clickAt?: number[] }> = ({ keys, label = "CLAUDE", c = ORANGE, clickAt = [] }) => {
  const frame = useCurrentFrame();
  if (frame < keys[0][0]) return null;
  const ts = keys.map((k) => k[0]);
  const x = interpolate(frame, ts.length > 1 ? ts : [ts[0], ts[0] + 1], keys.length > 1 ? keys.map((k) => k[1]) : [keys[0][1], keys[0][1]], { ...clamp, easing: ease });
  const y = interpolate(frame, ts.length > 1 ? ts : [ts[0], ts[0] + 1], keys.length > 1 ? keys.map((k) => k[2]) : [keys[0][2], keys[0][2]], { ...clamp, easing: ease });
  const press = clickAt.some((t) => frame >= t && frame < t + 5) ? 0.85 : 1;
  const ap = pop(frame, keys[0][0], 8);
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `scale(${ap * press})`, transformOrigin: "0 0", zIndex: 20 }}>
      <svg width="46" height="52" viewBox="0 0 24 28"><path d="M2 2 L2 22 L8 17 L12 26 L15.5 24.5 L11.5 15.8 L19 15.5 Z" fill={c} stroke="#fff" strokeWidth="2" strokeLinejoin="round" /></svg>
      <div style={{ position: "absolute", left: 34, top: 40, background: c, color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 24, letterSpacing: 1, padding: "6px 14px", borderRadius: 10, whiteSpace: "nowrap" }}>{label}</div>
      {clickAt.map((t, i) => frame >= t && frame < t + 12 ? <div key={i} style={{ position: "absolute", left: -30 + 4, top: -30 + 4, width: 60, height: 60, borderRadius: "50%", border: `4px solid ${c}`, opacity: 1 - (frame - t) / 12, transform: `scale(${0.4 + (frame - t) / 10})` }} /> : null)}
    </div>
  );
};
const Step: React.FC<{ n: string; a: string; b: string; at: number; y?: number }> = ({ n, a, b, at, y = 760 }) => {
  const frame = useCurrentFrame(); const p = pop(frame, at, 8);
  if (frame < at) return null;
  return (
    <div style={{ position: "absolute", left: "50%", top: y, transform: `translateX(-50%) scale(${0.6 + 0.4 * p})`, opacity: p, display: "flex", alignItems: "baseline", gap: 14,
      background: BLUE, color: "#fff", padding: "14px 30px 16px", border: "3px solid #fff", outline: `3px solid ${BLUE}`, whiteSpace: "nowrap", boxShadow: "0 18px 40px rgba(47,91,255,0.35)" }}>
      <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, opacity: 0.8 }}>{n}</span>
      <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 46 }}>{a}</span>
      <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 58 }}>{b}</span>
    </div>
  );
};
const Title: React.FC<{ at: number; y: number; a: string; b?: string; size?: number; dark?: boolean }> = ({ at, y, a, b, size = 84, dark }) => {
  const frame = useCurrentFrame(); const p = interpolate(frame - at, [0, 8], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", opacity: frame < at ? 0 : p, transform: `translateY(${(1 - p) * 30}px)`, color: dark ? "#fff" : INK, whiteSpace: "nowrap" }}>
      <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: size, letterSpacing: -2 }}>{a} </span>
      {b && <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: size * 1.25, color: dark ? LAV : BLUE }}>{b}</span>}
    </div>
  );
};
const Chip: React.FC<{ at: number; x?: number; y: number; bg?: string; color?: string; children: React.ReactNode; size?: number; center?: boolean }> = ({ at, x = 0, y, bg = "#fff", color = INK, children, size = 36, center }) => {
  const frame = useCurrentFrame(); const p = pop(frame, at, 8);
  if (frame < at) return null;
  return (
    <div style={{ position: "absolute", left: center ? "50%" : x, top: y, transform: `${center ? "translateX(-50%) " : ""}scale(${0.6 + 0.4 * p})`, opacity: p, background: bg, color,
      fontFamily: INTER, fontWeight: 800, fontSize: size, padding: "14px 28px", borderRadius: 999, boxShadow: "0 16px 36px rgba(30,77,255,0.22)", whiteSpace: "nowrap" }}>{children}</div>
  );
};
const Hl: React.FC<{ at: number; c?: string; children: React.ReactNode }> = ({ at, c = LIME, children }) => {
  const frame = useCurrentFrame(); const p = interpolate(frame - at, [0, 9], [0, 100], { ...clamp, easing: ease });
  return <span style={{ backgroundImage: `linear-gradient(${c}, ${c})`, backgroundRepeat: "no-repeat", backgroundSize: `${p}% 100%`, padding: "0 6px", borderRadius: 6 }}>{children}</span>;
};
const Line: React.FC<{ w: number; c?: string; h?: number; mt?: number }> = ({ w, c = "#DCE3F5", h = 16, mt = 14 }) => <div style={{ width: w, height: h, borderRadius: 8, background: c, marginTop: mt }} />;

/* file tree, reused for each system */
const FOLDERS: [string, string[]][] = [
  ["writing", ["post-writer", "hook-generator", "humanizer"]],
  ["profile", ["profile-optimizer"]],
  ["planning", ["content-planner", "post-scheduler", "engagement-finder"]],
  ["conversation", ["comment-writer", "reply-assistant"]],
  ["quality", ["post-reviewer", "ai-checker"]],
];
const Folder: React.FC<{ c?: string }> = ({ c = BLUE }) => (
  <svg width="44" height="36" viewBox="0 0 24 20"><path d="M1 3a2 2 0 0 1 2-2h6l2 2.5h10a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2Z" fill={c} /></svg>
);
const Tree: React.FC<{ active: number; at: number; n?: string; a?: string; b?: string; stepAt?: number }> = ({ active, at, n, a, b, stepAt = 999 }) => {
  const frame = useCurrentFrame();
  const rowH = 74; let y = 0; const rows: React.ReactNode[] = []; let selY = 0, selH = 0;
  FOLDERS.forEach(([name, files], i) => {
    const open = i === active; const top = y;
    rows.push(
      <div key={name} style={{ position: "absolute", left: 0, top: y, display: "flex", alignItems: "center", gap: 18, fontFamily: INTER, fontWeight: 700, fontSize: 38, color: open ? INK : MUTED, opacity: fade(frame, at + i * 2, 6) }}>
        <span style={{ fontFamily: MONO, fontSize: 26, color: MUTED }}>{open ? "▾" : "▸"}</span><Folder c={open ? BLUE : "#9FB2E8"} />{name}
      </div>);
    y += rowH;
    if (open) {
      files.forEach((fl, j) => {
        rows.push(
          <div key={fl} style={{ position: "absolute", left: 90, top: y, display: "flex", alignItems: "center", gap: 14, fontFamily: MONO, fontWeight: 500, fontSize: 32, color: INK, opacity: fade(frame, at + 8 + j * 4, 6) }}>
            <span style={{ display: "inline-block", width: 30, height: 36, borderRadius: 5, background: "#fff", border: `2px solid ${BLUE}` }} />{fl}.md
          </div>);
        y += 62;
      });
      selY = top - 10; selH = y - top + 6;
    }
  });
  return (
    <Ground>
      <Title at={at} y={60} a="linkedin" b="system" size={70} />
      <Glass x={110} y={220} w={860} h={590} at={at} tilt={6} pad={44}>
        <div style={{ position: "relative" }}>
          {rows}
          <div style={{ position: "absolute", left: -20, top: 0, width: 800 }}><Sel x={0} y={selY} w={780} h={selH} at={at + 6} /></div>
        </div>
      </Glass>
      <NCursor keys={[[at + 6, 980, 900], [at + 16, 820, 260 + selY + 30]]} clickAt={[at + 17]} />
      {n && a && b && <Step n={n} a={a} b={b} at={stepAt} />}
    </Ground>
  );
};

/* ---------- beats ---------- */
type BP = { a: number };
const T0 = (a: number) => (x: number) => f(x - a);
const YT = "#FF0033", FB = "#1877F2", WALLET = "#12B76A";

/* app squircle (CSS only, no brand logos except Claude) */
const App: React.FC<{ x: number; y: number; s?: number; at?: number; bg: string; label?: string; children: React.ReactNode }> = ({ x, y, s = 150, at = 0, bg, label, children }) => {
  const frame = useCurrentFrame(); const p = pop(frame, at, 9); const bob = Math.sin((frame + x) / 18) * 4;
  return (
    <div style={{ position: "absolute", left: x, top: y + bob, width: s, transform: `scale(${p})`, opacity: frame < at ? 0 : 1, textAlign: "center" }}>
      <div style={{ width: s, height: s, borderRadius: s * 0.27, background: bg, boxShadow: "0 22px 50px rgba(30,77,255,0.25)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: s * 0.42 }}>{children}</div>
      {label && <div style={{ marginTop: 10, fontFamily: INTER, fontWeight: 800, fontSize: 28, color: INK, whiteSpace: "nowrap" }}>{label}</div>}
    </div>
  );
};
const MuseTile: React.FC<{ s?: number }> = ({ s = 150 }) => <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: s * 0.36, fontWeight: 400 }}>Muse</span>;
const Play: React.FC<{ s?: number }> = ({ s = 150 }) => <div style={{ width: 0, height: 0, borderTop: `${s * 0.16}px solid transparent`, borderBottom: `${s * 0.16}px solid transparent`, borderLeft: `${s * 0.26}px solid #fff`, marginLeft: s * 0.06 }} />;
const Dash: React.FC<{ x1: number; y1: number; x2: number; y2: number; at: number; c?: string }> = ({ x1, y1, x2, y2, at, c = BLUE }) => {
  const frame = useCurrentFrame(); const d = interpolate(frame - at, [0, 10], [0, 1], { ...clamp, easing: ease });
  if (frame < at) return null;
  return (
    <svg style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }} width={1080} height={960}>
      <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * d} y2={y1 + (y2 - y1) * d} stroke={c} strokeWidth={5} strokeDasharray="14 12" strokeDashoffset={-frame * 2} strokeLinecap="round" />
      {d >= 1 && <circle cx={x1 + (x2 - x1) * ((frame / 24) % 1)} cy={y1 + (y2 - y1) * ((frame / 24) % 1)} r={9} fill="#fff" stroke={c} strokeWidth={4} />}
    </svg>
  );
};
const Chapter: React.FC<{ n: string; name: string; icon: string }> = ({ n, name, icon }) => (
  <div style={{ position: "absolute", left: "50%", top: 790, transform: "translateX(-50%)", display: "flex", alignItems: "center", gap: 12, background: "#fff", color: BLUE,
    fontFamily: INTER, fontWeight: 800, fontSize: 32, padding: "12px 26px", borderRadius: 999, boxShadow: "0 12px 30px rgba(30,77,255,0.22)", whiteSpace: "nowrap" }}>
    <span>{icon}</span><span style={{ fontFamily: MONO }}>{n}</span><span style={{ opacity: 0.4 }}>/</span><span>{name}</span>
  </div>
);
const BigBtn: React.FC<{ x: number; y: number; w?: number; label: string; done?: string; doneAt: number; at?: number; c?: string }> = ({ x, y, w = 420, label, done, doneAt, at = 0, c = BLUE }) => {
  const frame = useCurrentFrame(); const p = pop(frame, at, 8); const on = frame >= doneAt;
  const press = frame >= doneAt - 2 && frame < doneAt + 4 ? 0.92 : 1;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: "center", padding: "26px 0", borderRadius: 999, background: on ? GREEN : c, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 48,
      transform: `scale(${p * press})`, opacity: frame < at ? 0 : 1, boxShadow: `0 20px 50px ${on ? "rgba(31,191,106,0.45)" : "rgba(47,91,255,0.4)"}` }}>{on && done ? done : label}</div>
  );
};
const Thumb: React.FC<{ emoji: string; label: string; bg: string; w?: number; h?: number }> = ({ emoji, label, bg, w = 220, h = 360 }) => (
  <div style={{ width: w, height: h, borderRadius: 26, background: bg, boxShadow: "0 22px 50px rgba(11,30,122,0.28)", border: "5px solid #fff", position: "relative", overflow: "hidden" }}>
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: w * 0.42 }}>{emoji}</div>
    <div style={{ position: "absolute", left: 12, right: 12, bottom: 14, background: "rgba(0,0,0,0.45)", color: "#fff", borderRadius: 12, padding: "6px 10px", fontFamily: INTER, fontWeight: 800, fontSize: w * 0.1, textAlign: "center" }}>{label}</div>
  </div>
);

const Hook: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const th: [string, string, string][] = [["🐱🎤", "cat karaoke", "#FFD9A8"], ["🦖💃", "dino dance", "#C9F0D2"], ["👵🛹", "granny skates", "#D9D2FF"]];
  return (
    <Ground>
      <Title at={0} y={50} a="everyone's making" b="funny videos" size={54} />
      {th.map(([e, l, bg], i) => {
        const p = pop(frame, T(0.9 + i * 0.25), 9);
        return <div key={i} style={{ position: "absolute", left: 160 + i * 270, top: 230 + (i === 1 ? -20 : 20), transform: `rotate(${(i - 1) * 8}deg) scale(${p})`, opacity: p }}><Thumb emoji={e} label={l} bg={bg} /></div>;
      })}
      {["😂", "🤣", "😂"].map((e, i) => frame >= T(1.6 + i * 0.3) ? <div key={i} style={{ position: "absolute", left: 230 + i * 280, top: interpolate(frame - T(1.6 + i * 0.3), [0, 30], [560, 420], clamp), fontSize: 70, opacity: interpolate(frame - T(1.6 + i * 0.3), [0, 30], [1, 0], clamp) }}>{e}</div> : null)}
      <Chip at={T(2.45)} y={700} center bg={INK} color="#fff">with Meta <span style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 400 }}>Muse</span></Chip>
    </Ground>
  );
};
const Earn: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const v = interpolate(frame, [T(4.3), T(5.3)], [0, 1], { ...clamp, easing: ease });
  return (
    <Ground>
      <Title at={0} y={60} a="some are" b="earning" size={84} />
      <App x={140} y={300} s={210} at={T(3.4)} bg={WALLET} label="wallet">₹</App>
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={1080} height={960}>
        <polyline points={[[420, 620], [520, 590], [600, 600], [690, 520], [770, 470], [860, 360], [940, 300]].slice(0, 2 + Math.floor(v * 5)).map((p) => p.join(",")).join(" ")} fill="none" stroke={GREEN} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <Chip at={T(4.6)} x={720} y={200} bg={GREEN} color="#fff">💸 money</Chip>
    </Ground>
  );
};
const Three: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const ways: [string, string, string][] = [["01", "Faceless page", "🎬"], ["02", "Affiliate machine", "🔗"], ["03", "Digital packs", "📦"]];
  return (
    <Ground>
      <Title at={0} y={50} a="3 automatic" b="ways" size={80} />
      {ways.map(([n, l, ic], i) => {
        const p = pop(frame, T(6.15 + i * 0.25), 9);
        return (
          <div key={i} style={{ position: "absolute", left: 140, right: 140, top: 230 + i * 170, transform: `translateX(${(1 - p) * 200}px)`, opacity: p, display: "flex", alignItems: "center", gap: 26, background: "rgba(255,255,255,0.88)", borderRadius: 30, padding: "24px 34px", boxShadow: "0 20px 50px rgba(30,77,255,0.2)" }}>
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 40, color: BLUE }}>{n}</span><span style={{ fontSize: 56 }}>{ic}</span>
            <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 48, color: INK }}>{l}</span>
          </div>
        );
      })}
    </Ground>
  );
};
const Once: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const on = frame >= T(9.9);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <Ground>
      <Glass x={200} y={70} w={680} h={130} at={0} pad={0} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 40px" }}>
        <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 46, color: INK }}>Set up <span style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 400, color: BLUE, fontSize: 58 }}>once</span></span>
        <div style={{ width: 130, height: 76, borderRadius: 38, background: on ? GREEN : "#CBD3E6", position: "relative" }}><div style={{ position: "absolute", top: 6, left: on ? 60 : 6, width: 64, height: 64, borderRadius: "50%", background: "#fff" }} /></div>
      </Glass>
      <NCursor label="YOU" c={BLUE} keys={[[T(9.3), 980, 900], [T(9.85), 790, 150]]} clickAt={[T(9.9)]} />
      <div style={{ position: "absolute", left: 60, right: 60, top: 330, display: "flex", justifyContent: "center", gap: 14 }}>
        {days.map((d, i) => {
          const at = T(10.5 + i * 0.2); const done = frame >= at;
          return (
            <div key={d} style={{ width: 120, height: 150, borderRadius: 22, background: done ? "#fff" : "rgba(255,255,255,0.5)", boxShadow: done ? "0 14px 30px rgba(30,77,255,0.2)" : "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
              <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, color: MUTED }}>{d}</span>
              <span style={{ width: 54, height: 54, borderRadius: "50%", background: done ? GREEN : "#E1E7F5", color: "#fff", fontSize: 34, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${done ? pop(frame, at, 7) : 1})` }}>{done ? "✓" : ""}</span>
            </div>
          );
        })}
      </div>
      <Title at={T(11.0)} y={560} a="works on its" b="own" size={70} />
    </Ground>
  );
};
const Connect: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  return (
    <Ground>
      <Logo src={B("claude.svg")} x={170} y={80} s={180} at={0} />
      <App x={730} y={80} s={180} at={T(16.5)} bg={`linear-gradient(135deg, ${BLUE}, #9B6BFF)`}><MuseTile s={180} /></App>
      <Dash x1={360} y1={170} x2={720} y2={170} at={T(16.6)} />
      <Chip at={T(17.0)} x={410} y={280} bg={INK} color="#fff" size={30}>Claude Code</Chip>
      <Glass x={110} y={400} w={860} h={250} at={T(17.7)} pad={34}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, color: MUTED }}>One prompt</div>
        <div style={{ marginTop: 12, fontFamily: MONO, fontWeight: 500, fontSize: 32, color: INK, lineHeight: 1.35 }}>{typed(frame, T(18.0), "Every morning: find a trend, write a script, make a video in Muse, post it.", 48)}</div>
      </Glass>
      <Chapter n="01" name="Faceless Page" icon="🎬" />
    </Ground>
  );
};
const Pipeline: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const steps: [string, string, number][] = [["🔥", "trending topic", 19.8], ["✍️", "script", 21.0], ["🎬", "video in Muse", 21.7]];
  const cx = [190, 540, 890];
  const k = frame >= T(21.7) ? 2 : frame >= T(21.0) ? 1 : 0;
  return (
    <Ground>
      <Chip at={0} y={40} center bg={INK} color="#fff" size={32}>☀️ every morning</Chip>
      {steps.map(([e, l, t], i) => {
        const p = pop(frame, T(t), 9); const lit = frame >= T(t);
        return (
          <div key={i} style={{ position: "absolute", left: cx[i] - 140, top: 170, width: 280, height: 250, borderRadius: 30, background: lit ? "#fff" : "rgba(255,255,255,0.5)", border: lit ? `4px solid ${BLUE}` : "4px solid transparent",
            boxShadow: lit ? "0 22px 50px rgba(30,77,255,0.25)" : "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, transform: `scale(${lit ? 0.85 + 0.15 * p : 0.9})` }}>
            <span style={{ fontSize: 80 }}>{e}</span><span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: INK, textAlign: "center" }}>{l}</span>
          </div>
        );
      })}
      <NCursor keys={[[T(19.8), cx[0] + 20, 360], [T(21.0), cx[1] + 20, 360], [T(21.7), cx[2] - 40, 360]]} clickAt={[T(19.85), T(21.05), T(21.75)]} />
      <Dash x1={540} y1={440} x2={330} y2={540} at={T(23.0)} />
      <Dash x1={540} y1={440} x2={750} y2={540} at={T(24.2)} />
      <App x={250} y={530} s={150} at={T(23.6)} bg={FB} label="Facebook page">f</App>
      <App x={680} y={530} s={150} at={T(24.3)} bg={YT} label="YouTube Shorts"><Play s={150} /></App>
      {k >= 0 && <Chapter n="01" name="Faceless Page" icon="🎬" />}
    </Ground>
  );
};
const Paid: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const v = interpolate(frame, [T(25.6), T(26.6)], [0, 1], { ...clamp, easing: ease });
  const pts = [[150, 520], [300, 500], [420, 450], [560, 400], [700, 300], [860, 170]];
  const n = 2 + Math.floor(v * (pts.length - 2));
  return (
    <Ground>
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={1080} height={960}>
        <polyline points={pts.slice(0, n).map((p) => p.join(",")).join(" ")} fill="none" stroke={BLUE} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
        {pts.slice(0, n).map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={12} fill="#fff" stroke={BLUE} strokeWidth={5} />)}
      </svg>
      <Chip at={T(25.8)} x={120} y={110} bg="#fff" color={BLUE} size={34}>👁 views ↑</Chip>
      <BigBtn x={560} y={420} w={420} label="Payout" done="Paid ✓" doneAt={T(27.0)} at={T(26.4)} />
      <NCursor label="PLATFORM" c={GREEN} keys={[[T(26.5), 1000, 700], [T(26.95), 820, 470]]} clickAt={[T(27.0)]} />
      <Chip at={T(27.65)} x={100} y={620} bg={INK} color="#fff" size={32}>🙈 no face</Chip>
      <Chip at={T(28.2)} x={390} y={620} bg={INK} color="#fff" size={32}>📷 no camera</Chip>
      <div style={{ position: "absolute", left: 0, right: 0, top: 735, textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 24, color: MUTED, opacity: fade(frame, T(26.8), 6) }}>Payouts depend on each platform's eligibility rules</div>
      <Chapter n="01" name="Faceless Page" icon="🎬" />
    </Ground>
  );
};
const Products: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const items: [string, string][] = [["🎧", "Earbuds"], ["💡", "Desk lamp"], ["🧴", "Bottle"]];
  return (
    <Ground>
      <App x={110} y={60} s={130} at={0} bg="#232F3E" label="Amazon">🛒</App>
      <Title at={T(32.7)} y={90} a="trending" b="products" size={64} />
      {items.map(([e, l], i) => {
        const p = pop(frame, T(32.9 + i * 0.2), 9);
        return (
          <div key={i} style={{ position: "absolute", left: 120 + i * 290, top: 300, width: 250, height: 330, borderRadius: 28, background: "#fff", boxShadow: "0 22px 50px rgba(30,77,255,0.2)", transform: `scale(${p})`, opacity: p,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
            <span style={{ fontSize: 110 }}>{e}</span><span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: INK }}>{l}</span>
            <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, color: GREEN }}>trending ↑</span>
          </div>
        );
      })}
      <Sel x={110} y={290} w={270} h={350} at={T(33.6)} />
      <NCursor keys={[[T(33.3), 1000, 800], [T(33.6), 330, 560]]} clickAt={[T(33.65)]} />
      <Chapter n="02" name="Affiliate Machine" icon="🔗" />
    </Ground>
  );
};
const ToVideo: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const spin = Math.sin((frame - T(36.4)) / 8) * 14;
  const linkP = interpolate(frame, [T(38.5), T(38.9)], [0, 100], { ...clamp, easing: ease });
  return (
    <Ground>
      <div style={{ position: "absolute", left: 110, top: 190, width: 250, height: 300, borderRadius: 24, background: "#fff", boxShadow: "0 22px 50px rgba(30,77,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 130, transform: `scale(${pop(frame, 0, 8)})` }}>🎧</div>
      <div style={{ position: "absolute", left: 120, top: 510, fontFamily: INTER, fontWeight: 800, fontSize: 28, color: MUTED }}>product photo</div>
      <Dash x1={390} y1={340} x2={560} y2={340} at={T(35.5)} />
      <App x={420} y={150} s={110} at={T(36.4)} bg={`linear-gradient(135deg, ${BLUE}, #9B6BFF)`}><MuseTile s={110} /></App>
      <div style={{ position: "absolute", left: 610, top: 60, width: 330, height: 640, borderRadius: 54, background: "#0E1430", padding: 14, boxSizing: "border-box", boxShadow: "0 30px 70px rgba(11,30,122,0.4)", opacity: fade(frame, T(36.2), 6) }}>
        <div style={{ width: "100%", height: "100%", borderRadius: 42, background: `linear-gradient(160deg, #FFE6CC, ${LAV})`, position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", left: "50%", top: 14, width: 100, height: 30, borderRadius: 15, background: "#0E1430", transform: "translateX(-50%)" }} />
          <div style={{ position: "absolute", left: 0, right: 0, top: 180, textAlign: "center", fontSize: 150, transform: `rotate(${spin}deg) scale(${1 + Math.sin(frame / 10) * 0.05})` }}>🎧</div>
          {frame >= T(37.8) && <div style={{ position: "absolute", left: 16, right: 16, bottom: 30, background: "#fff", borderRadius: 16, padding: "12px 14px", fontFamily: INTER, fontWeight: 800, fontSize: 22, color: INK, transform: `scale(${pop(frame, T(37.8), 8)})` }}>
            🔗 <span style={{ backgroundImage: `linear-gradient(${LIME}, ${LIME})`, backgroundRepeat: "no-repeat", backgroundSize: `${linkP}% 100%` }}>your affiliate link</span>
          </div>}
        </div>
      </div>
      <Chapter n="02" name="Affiliate Machine" icon="🔗" />
    </Ground>
  );
};
const Commission: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const coin = interpolate(frame, [T(41.3), T(41.9)], [0, 1], { ...clamp, easing: ease });
  const night = interpolate(frame, [T(42.6), T(43.0)], [0, 1], clamp);
  return (
    <Ground>
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(160deg, ${DEEP}, ${NAVY})`, opacity: night * 0.92 }} />
      <BigBtn x={110} y={240} w={440} label="Buy now" done="Bought ✓" doneAt={T(40.15)} at={0} c={ORANGE} />
      <NCursor label="BUYER" c={ORANGE} keys={[[T(39.75), 640, 800], [T(40.1), 400, 300]]} clickAt={[T(40.15)]} />
      <App x={760} y={210} s={190} at={T(40.9)} bg={WALLET} label={night > 0.5 ? "" : "your account"}>₹</App>
      {coin > 0 && coin < 1 && <div style={{ position: "absolute", left: interpolate(coin, [0, 1], [440, 820]), top: 260 - Math.sin(coin * Math.PI) * 160, fontSize: 70 }}>🪙</div>}
      <Chip at={T(41.95)} x={700} y={470} bg={GREEN} color="#fff" size={34}>+ commission</Chip>
      {night > 0 && <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", opacity: night }}>
        <span style={{ fontSize: 90 }}>🌙</span>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 86, color: "#fff" }}>even while you sleep</div>
      </div>}
      <Chapter n="02" name="Affiliate Machine" icon="🔗" />
    </Ground>
  );
};
const Packs: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const th: [string, string, string, number][] = [["🪔", "Festival greeting", "#FFD9A8", 49.3], ["🎂", "Birthday", "#FFC9DE", 50.8], ["💍", "Wedding status", "#D9D2FF", 51.7]];
  const fan = interpolate(frame, [T(53.4), T(54.2)], [0, 1], { ...clamp, easing: ease });
  const n = Math.round(interpolate(frame, [T(53.4), T(54.4)], [3, 50], clamp));
  return (
    <Ground>
      <Logo src={B("claude.svg")} x={330} y={40} s={110} at={0} />
      <div style={{ position: "absolute", left: 470, top: 70, fontFamily: INTER, fontWeight: 900, fontSize: 50, color: INK }}>×</div>
      <App x={530} y={40} s={110} at={T(48.1)} bg={`linear-gradient(135deg, ${BLUE}, #9B6BFF)`}><MuseTile s={110} /></App>
      {Array.from({ length: 9 }).map((_, i) => fan > 0 ? <div key={`f${i}`} style={{ position: "absolute", left: 430, top: 250, transform: `rotate(${(i - 4) * 9 * fan}deg) translateY(${-20 * fan}px)`, transformOrigin: "50% 120%", opacity: fan * 0.9 }}>
        <Thumb emoji={["🪔", "🎂", "💍"][i % 3]} label="" bg={["#FFD9A8", "#FFC9DE", "#D9D2FF"][i % 3]} w={200} h={330} />
      </div> : null)}
      {fan < 1 && th.map(([e, l, bg, t], i) => {
        const p = pop(frame, T(t), 9);
        return <div key={i} style={{ position: "absolute", left: 140 + i * 280, top: 230 + (i === 1 ? -15 : 15), transform: `rotate(${(i - 1) * 6}deg) scale(${p})`, opacity: frame < T(t) ? 0 : p * (1 - fan) }}><Thumb emoji={e} label={l} bg={bg} w={240} h={380} /></div>;
      })}
      {fan > 0 && <Chip at={T(53.45)} y={640} center bg={LIME} color={INK} size={46}>📦 pack of {n} videos</Chip>}
      <Chapter n="03" name="Digital Packs" icon="📦" />
    </Ground>
  );
};
const Store: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const paid = frame >= T(58.85);
  return (
    <Ground>
      <Glass x={110} y={50} w={860} h={560} at={0} tilt={5} pad={36}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}><span style={{ fontSize: 40 }}>🏪</span><span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, color: MUTED }}>your store page · e.g. Instamojo</span></div>
        <div style={{ display: "flex", gap: 26, marginTop: 24 }}>
          <div style={{ width: 220, height: 260, borderRadius: 22, background: "linear-gradient(135deg,#FFD9A8,#D9D2FF)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 90 }}>📦</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 44, color: INK, lineHeight: 1.1 }}>Festival video pack</div>
            <div style={{ marginTop: 10, fontFamily: INTER, fontWeight: 600, fontSize: 30, color: MUTED }}>50 ready-to-share videos</div>
            <div style={{ marginTop: 14, fontFamily: INTER, fontWeight: 900, fontSize: 40, color: BLUE }}>your price</div>
          </div>
        </div>
      </Glass>
      <BigBtn x={300} y={460} w={480} label="Pay now" done="Paid ✓" doneAt={T(58.85)} at={T(55.5)} />
      <NCursor label="BUYER" c={ORANGE} keys={[[T(58.2), 1000, 800], [T(58.8), 560, 500]]} clickAt={[T(58.85)]} />
      {paid && <Glass x={250} y={640} w={580} h={110} at={T(59.6)} pad={0} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
        <span style={{ fontSize: 46 }}>📩</span><span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 36, color: INK }}>delivered <span style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 400, color: GREEN, fontSize: 46 }}>automatically</span></span>
      </Glass>}
      <Chapter n="03" name="Digital Packs" icon="📦" />
    </Ground>
  );
};
const Scale: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const n = Math.floor(interpolate(frame, [T(63.3), T(64.9)], [1, 24], clamp));
  return (
    <Ground>
      <Glass x={120} y={60} w={380} h={200} at={0} pad={30}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: MUTED }}>your work</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 92, color: BLUE, lineHeight: 1 }}>once</div>
      </Glass>
      <Glass x={580} y={60} w={380} h={200} at={T(63.2)} pad={30}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: MUTED }}>buyers</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 92, color: GREEN, lineHeight: 1 }}>no limit</div>
      </Glass>
      <div style={{ position: "absolute", left: 120, right: 120, top: 330, display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "center" }}>
        {Array.from({ length: n }).map((_, i) => <div key={i} style={{ width: 90, height: 90, borderRadius: "50%", background: ["#F3A57A", "#8FB3FF", "#7ED9A8", "#D9D2FF"][i % 4], border: "4px solid #fff", boxShadow: "0 8px 20px rgba(30,77,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40 }}>🙂</div>)}
      </div>
      <Chapter n="03" name="Digital Packs" icon="📦" />
    </Ground>
  );
};
const Network: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const C = [540, 420];
  const nodes: [number, number, React.ReactNode, string, string][] = [
    [180, 150, <MuseTile s={120} />, `linear-gradient(135deg, ${BLUE}, #9B6BFF)`, "Muse"],
    [900, 150, "f", FB, "Facebook"],
    [180, 640, <Play s={120} />, YT, "Shorts"],
    [900, 640, "🛒", "#232F3E", "Amazon"],
    [540, 750, "₹", WALLET, "wallet"],
  ];
  return (
    <Ground>
      {nodes.map(([x, y], i) => <Dash key={`d${i}`} x1={C[0]} y1={C[1]} x2={x} y2={y} at={T(65.4 + i * 0.2)} />)}
      <Logo src={B("claude.svg")} x={C[0] - 90} y={C[1] - 90} s={180} at={0} />
      {nodes.map(([x, y, ch, bg, l], i) => <App key={i} x={x - 60} y={y - 60} s={120} at={T(65.4 + i * 0.2)} bg={bg} label={l}>{ch}</App>)}
      <Chip at={T(67.3)} y={40} center bg={INK} color="#fff" size={36}>⚙️ the system works for you</Chip>
    </Ground>
  );
};
const Resources: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  return (
    <Ground>
      <Glass x={130} y={160} w={820} h={420} at={0} tilt={6} pad={44}>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 52, color: INK }}>Muse money <span style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 400, color: BLUE, fontSize: 64 }}>guide</span></div>
        <div style={{ marginTop: 8, fontFamily: INTER, fontWeight: 600, fontSize: 28, color: MUTED }}>All 3 setups, step by step · aiwithkalyan.com</div>
        {["🎬 Faceless page", "🔗 Affiliate machine", "📦 Digital packs"].map((x, i) => <div key={i} style={{ marginTop: 18, fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK, opacity: fade(frame, T(68.4 + i * 0.2), 5) }}>{x} <span style={{ color: GREEN }}>✓</span></div>)}
      </Glass>
    </Ground>
  );
};
const Follow: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const on = frame >= T(72.6);
  return (
    <Ground>
      <Glass x={140} y={240} w={800} h={260} at={0} tilt={5} pad={36} style={{ display: "flex", alignItems: "center", gap: 28 }}>
        <div style={{ width: 150, height: 150, borderRadius: "50%", background: `linear-gradient(135deg, ${BLUE}, ${LAV})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontStyle: "italic", fontSize: 80, color: "#fff" }}>K</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 44, color: INK }}>AI with Kalyan</div>
          <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: MUTED }}>@ai_with_kalyan</div>
          <div style={{ marginTop: 16, display: "inline-block", borderRadius: 999, padding: "12px 40px", fontFamily: INTER, fontWeight: 800, fontSize: 32, background: on ? GREEN : BLUE, color: "#fff" }}>{on ? "Following ✓" : "Follow"}</div>
        </div>
      </Glass>
      <NCursor label="YOU" c={BLUE} keys={[[T(71.9), 980, 900], [T(72.55), 520, 440]]} clickAt={[T(72.6)]} />
    </Ground>
  );
};

/* full-face glow word screen */
const Glow: React.FC<{ kicker: string; word: string; a: number; size?: number }> = ({ kicker, word, size = 190 }) => {
  const frame = useCurrentFrame(); const g = fade(frame, 0, 5); const p = interpolate(frame, [2, 11], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1050, opacity: g,
        background: "radial-gradient(120% 75% at 50% 100%, rgba(30,77,255,0.96) 0%, rgba(47,91,255,0.75) 38%, rgba(91,140,255,0.25) 68%, rgba(91,140,255,0) 85%)" }} />
      <div style={{ position: "absolute", left: "50%", bottom: 230, width: 700, height: 260, transform: "translateX(-50%)", borderRadius: "50%", background: "radial-gradient(closest-side, rgba(255,255,255,0.45), rgba(255,255,255,0))", opacity: g }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1290, textAlign: "center", color: "#fff", opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 44, textShadow: "0 4px 20px rgba(11,30,122,0.6)" }}>{kicker}</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: size, lineHeight: 0.95, marginTop: 6, textShadow: "0 0 40px rgba(255,255,255,0.55), 0 6px 30px rgba(11,30,122,0.5)" }}>{word}</div>
      </div>
    </AbsoluteFill>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 12, f(OUTRO)], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(170deg, ${DEEP} 0%, ${NAVY} 100%)`, opacity: out }}>
      <div style={{ position: "absolute", left: "50%", top: 300, width: 1100, height: 1100, transform: "translateX(-50%)", borderRadius: "50%", background: "radial-gradient(circle, rgba(91,140,255,0.5), rgba(91,140,255,0) 65%)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", color: "#fff" }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 52, opacity: fade(frame, 0, 6) }}>Save</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 240, lineHeight: 0.95, transform: `scale(${0.7 + 0.3 * pop(frame, 2, 10)})` }}>this</div>
      </div>
      <Chip at={10} y={1000} center bg={LIME} color={INK} size={50}>💬 comment anything</Chip>
      <Chip at={16} y={1130} center bg="#fff" color={BLUE} size={36}>📘 full setup guide · aiwithkalyan.com</Chip>
    </AbsoluteFill>
  );
};
/* ---------- timeline ---------- */
type Seg = { a: number; b: number; face?: { k: string; w: string; size?: number }; C?: React.FC<BP> };
const SEGS: Seg[] = [
  { a: 0, b: 2.9, C: Hook },
  { a: 2.9, b: 5.45, C: Earn },
  { a: 5.45, b: 8.25, C: Three },
  { a: 8.25, b: 12.05, C: Once },
  { a: 12.05, b: 13.6, face: { k: "Save", w: "this video" } },
  { a: 13.6, b: 16.1, face: { k: "Way 01", w: "Faceless page", size: 160 } },
  { a: 16.1, b: 19.1, C: Connect },
  { a: 19.1, b: 25.3, C: Pipeline },
  { a: 25.3, b: 28.85, C: Paid },
  { a: 28.85, b: 31.4, face: { k: "Way 02", w: "Affiliate machine", size: 140 } },
  { a: 31.4, b: 34.5, C: Products },
  { a: 34.5, b: 39.6, C: ToVideo },
  { a: 39.6, b: 43.6, C: Commission },
  { a: 43.6, b: 46.0, face: { k: "Way 03", w: "Digital packs", size: 160 } },
  { a: 46.0, b: 55.0, C: Packs },
  { a: 55.0, b: 61.0, C: Store },
  { a: 61.0, b: 64.95, C: Scale },
  { a: 64.95, b: 68.25, C: Network },
  { a: 68.25, b: 69.35, C: Resources },
  { a: 69.35, b: 71.7, face: { k: "Comment", w: "anything" } },
  { a: 71.7, b: D.duration, C: Follow },
];
const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b);

/* speaker in the bottom half, framed from the face track */
const smooth = (arr: number[], t: number) => {
  const i = Math.max(0, Math.min(FT.t.length - 1, Math.round((t / (FT.t[FT.t.length - 1] || 1)) * (FT.t.length - 1))));
  let s = 0, n = 0; for (let k = Math.max(0, i - 6); k <= Math.min(arr.length - 1, i + 6); k++) { s += arr[k]; n++; }
  return s / n;
};
const Speaker: React.FC<{ offset: number }> = ({ offset }) => {
  const frame = useCurrentFrame(); const t = (frame + offset) / FPS;
  const cy = smooth(FT.cy, t); const off = Math.max(120, Math.min(420, cy - 360));
  return (
    <div style={{ position: "absolute", left: 0, top: 960, width: 1080, height: 960, overflow: "hidden", background: "#000" }}>
      <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: 0, top: -off, width: 1080, height: 1920 }} />
    </div>
  );
};
const Shot: React.FC<{ s: Seg }> = ({ s }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 6], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const blur = (1 - p) * 24;
  const push = interpolate(frame, [0, f(s.b - s.a)], [1, 1.04], clamp);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden", background: "#EEF3FF" }}>
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${(1 - p) * 600}px) scale(${push})`, filter: blur > 0.5 ? `blur(${blur}px)` : undefined, transformOrigin: "50% 45%" }}>
        {s.C && <s.C a={s.a} />}
      </div>
    </div>
  );
};

const chunks = chunkWords(D.words, 3, 18);
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const s = segAt(t); if (!s || s.face) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  return (
    <div style={{ position: "absolute", top: 960 - 40, left: 40, right: 40, display: "flex", justifyContent: "center", zIndex: 30 }}>
      <div style={{ display: "flex", gap: 12, background: "rgba(40,44,58,0.72)", padding: "10px 22px", borderRadius: 10 }}>
        {c.words.map((w, i) => {
          const on = t >= w.s - 0.03;
          const word = w.w.replace(/[,.?!]$/, "").toUpperCase();
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 800, fontSize: 44, letterSpacing: 0.5, color: on ? "#fff" : "rgba(255,255,255,0.45)" }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel38: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const s = segAt(t);
  const faceStart = s?.face ? f(s.a) : -999;
  const zf = s?.face ? interpolate(frame - faceStart, [0, 10], [1.07, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const sfx: [number, string, number][] = [
    [0.05, "pop", 0.05], [0.9, "pop", 0.05], [1.15, "pop", 0.05], [1.4, "pop", 0.05], [2.45, "pop", 0.05],
    [2.9, "whoosh", 0.035], [3.4, "pop", 0.05], [4.3, "8bit_coin", 0.04], [4.6, "pop", 0.05],
    [5.45, "whoosh", 0.035], [6.15, "pop", 0.05], [6.4, "pop", 0.05], [6.65, "pop", 0.05],
    [8.25, "whoosh", 0.035], [9.9, "click", 0.07], [10.5, "blip", 0.03], [10.9, "blip", 0.03], [11.3, "blip", 0.03], [11.7, "ding", 0.04],
    [12.05, "swish", 0.04], [13.6, "swish", 0.04], [16.1, "whoosh", 0.035], [16.6, "signal", 0.03], [18.0, "typing", 0.04],
    [19.1, "whoosh", 0.035], [19.85, "click", 0.07], [21.05, "click", 0.07], [21.75, "click", 0.07], [23.6, "pop", 0.05], [24.3, "pop", 0.05],
    [25.3, "whoosh", 0.035], [25.6, "riser", 0.025], [27.0, "click", 0.07], [27.05, "ding", 0.06], [27.65, "pop", 0.04], [28.2, "pop", 0.04],
    [28.85, "swish", 0.04], [31.4, "whoosh", 0.035], [32.9, "pop", 0.04], [33.1, "pop", 0.04], [33.3, "pop", 0.04], [33.65, "click", 0.07],
    [34.5, "whoosh", 0.035], [36.4, "pop", 0.05], [37.8, "pop", 0.05],
    [39.6, "whoosh", 0.035], [40.15, "click", 0.07], [41.3, "8bit_coin", 0.05], [41.95, "ding", 0.05], [42.6, "swish", 0.03],
    [43.6, "swish", 0.04], [46.0, "whoosh", 0.035], [48.1, "pop", 0.05], [49.3, "pop", 0.05], [50.8, "pop", 0.05], [51.7, "pop", 0.05], [53.4, "whoosh", 0.03], [53.45, "8bit_coin", 0.04],
    [55.0, "whoosh", 0.035], [55.5, "pop", 0.05], [58.85, "click", 0.07], [58.9, "ding", 0.06], [59.6, "notify", 0.05],
    [61.0, "whoosh", 0.035], [63.2, "pop", 0.05], [63.4, "blip", 0.03], [64.0, "blip", 0.03], [64.6, "blip", 0.03],
    [64.95, "whoosh", 0.035], [65.4, "pop", 0.04], [65.8, "pop", 0.04], [66.2, "pop", 0.04], [67.3, "ding", 0.05],
    [68.25, "whoosh", 0.035], [69.35, "swish", 0.04], [71.7, "whoosh", 0.035], [72.6, "click", 0.08], [D.duration + 0.05, "8bit_levelup", 0.06],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf})`, transformOrigin: "50% 32%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((sg, i) => (
        <Sequence key={i} from={f(sg.a)} durationInFrames={Math.max(1, f(sg.b) - f(sg.a))}>
          {sg.face ? <Glow kicker={sg.face.k} word={sg.face.w} a={sg.a} size={sg.face.size} /> : <><Speaker offset={f(sg.a)} /><Shot s={sg} /></>}
        </Sequence>
      ))}
      <Captions />
      <Sequence from={f(D.duration)} durationInFrames={f(OUTRO) + 2}><Outro /></Sequence>
      <Audio src={staticFile(BASE)} />
      <Music src="r/r38_music.mp3" total={END} base={0.06} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([tt, n, v], i) => <Sfx key={i} at={tt} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
