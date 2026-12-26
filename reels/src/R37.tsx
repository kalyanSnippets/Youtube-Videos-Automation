import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r37_words.json";
import face from "../public/r/r37_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 37: "Claude just killed LinkedIn" - 11 Claude skills that make a LinkedIn system. Style: ref-blue-glass (variant A).
   Split layout (graphics y 0-960, face 960-1920), five full-face glow word screens, glass UI cards rebuilt in code,
   file tree with Figma selection box + CLAUDE cursor, step chips, whip transitions. All example text is our own;
   no real person's profile is shown. Times = seconds on the 78.4 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r37_aroll.mp4";
const OUTRO = 2.4;
const END = D.duration + OUTRO;
export const R37_FRAMES = Math.ceil(END * FPS);

const BLUE = "#2F5BFF", DEEP = "#1638C9", NAVY = "#0B1E7A", INK = "#0E1430", MUTED = "#5B6787", LIME = "#D7FF3A", LAV = "#CFC8FF";
const ORANGE = "#E8663D", GREEN = "#1FBF6A", RED = "#F0444F", LI = "#0A66C2";
const SERIF = "'Instrument Serif', serif";
const B = (n: string) => staticFile(`b/r37/${n}`);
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

const Hook: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const strike = interpolate(frame, [T(0.85), T(1.15)], [0, 100], { ...clamp, easing: ease });
  const push = interpolate(frame, [0, f(3.5)], [1, 1.05], clamp);
  return (
    <Ground>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${push})` }}>
        <Logo src={B("claude.svg")} x={330} y={110} s={170} at={0} />
        <Logo src={B("linkedin.svg")} x={580} y={110} s={170} at={T(0.6)} />
        <Title at={0} y={330} a="Claude just" b="killed" size={96} />
        <div style={{ position: "absolute", left: "50%", top: 520, transform: `translateX(-50%) scale(${0.6 + 0.4 * pop(frame, T(0.75), 8)})`, opacity: frame < T(0.75) ? 0 : 1 }}>
          <div style={{ position: "relative", background: BLUE, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 120, letterSpacing: -3, padding: "4px 40px 12px" }}>
            LinkedIn
            <div style={{ position: "absolute", left: 20, top: "52%", height: 14, width: `calc(${strike}% - 40px)`, background: RED, borderRadius: 7, transform: "rotate(-4deg)" }} />
          </div>
        </div>
        <Chip at={T(1.35)} y={745} center>😅 okay, sounds dramatic</Chip>
      </div>
      {frame >= T(2.7) && <div style={{ position: "absolute", inset: 0, background: "rgba(247,249,255,0.0)" }}><Chip at={T(2.7)} y={745} center bg={INK} color="#fff">👂 but hear me out</Chip></div>}
    </Ground>
  );
};
const Connect: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const draw = interpolate(frame, [T(3.85), T(4.5)], [0, 1], { ...clamp, easing: ease });
  const on = frame >= T(4.7);
  const folders = FOLDERS.map((x) => x[0]);
  return (
    <Ground>
      <Logo src={B("claude.svg")} x={150} y={110} s={180} at={0} />
      <Logo src={B("linkedin.svg")} x={750} y={110} s={180} at={T(4.4)} />
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={1080} height={960}>
        <line x1={340} y1={200} x2={340 + 400 * draw} y2={200} stroke={BLUE} strokeWidth={6} strokeDasharray="16 14" strokeDashoffset={-frame * 2} />
      </svg>
      {draw > 0.2 && <div style={{ position: "absolute", left: 340 + 400 * ((frame / 20) % 1) - 10, top: 190, width: 20, height: 20, borderRadius: "50%", background: "#fff", border: `5px solid ${BLUE}`, opacity: draw }} />}
      <Glass x={330} y={330} w={420} h={96} at={T(4.6)} pad={0} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 30px" }}>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>{on ? "Connected" : "Connect"}</span>
        <div style={{ width: 96, height: 56, borderRadius: 28, background: on ? GREEN : "#CBD3E6", position: "relative" }}>
          <div style={{ position: "absolute", top: 4, left: on ? 44 : 4, width: 48, height: 48, borderRadius: "50%", background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.2)" }} />
        </div>
      </Glass>
      <Title at={T(5.75)} y={470} a="your whole" b="system" size={66} />
      <div style={{ position: "absolute", left: 90, right: 90, top: 640, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 16 }}>
        {folders.map((n, i) => {
          const p = pop(frame, T(6.3 + i * 0.25), 8);
          return <div key={n} style={{ display: "flex", alignItems: "center", gap: 10, background: "#fff", borderRadius: 18, padding: "12px 20px", boxShadow: "0 12px 30px rgba(30,77,255,0.18)", fontFamily: INTER, fontWeight: 700, fontSize: 32, color: INK, transform: `scale(${p})`, opacity: p }}><Folder />{n}</div>;
        })}
      </div>
    </Ground>
  );
};
const SkillFile: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <div style={{ width: 150 * s, height: 186 * s, position: "relative" }}>
    <div style={{ position: "absolute", left: 10 * s, top: 12 * s, width: 140 * s, height: 174 * s, borderRadius: 18 * s, background: DEEP }} />
    <div style={{ position: "absolute", left: 0, top: 0, width: 140 * s, height: 174 * s, borderRadius: 18 * s, background: "linear-gradient(160deg,#FFFFFF 0%,#E4ECFF 100%)", border: `${3 * s}px solid ${BLUE}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 * s }}>
      <Img src={B("claude.svg")} style={{ width: 60 * s, height: 60 * s }} />
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 26 * s, color: BLUE, letterSpacing: 2 * s }}>SKILL</div>
    </div>
  </div>
);
const Skills: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const spread = interpolate(frame, [T(10.6), T(11.3)], [0, 1], { ...clamp, easing: ease });
  const n = Math.round(interpolate(frame, [T(10.6), T(11.4)], [1, 11], clamp));
  const one = pop(frame, T(9.65), 9);
  const pos = Array.from({ length: 11 }, (_, i) => { const r = i < 6 ? 0 : 1; const c = r === 0 ? i : i - 6; const cols = r === 0 ? 6 : 5; return [540 + (c - (cols - 1) / 2) * 168 - 75, 220 + r * 250]; });
  return (
    <Ground>
      <Title at={T(9.2)} y={60} a={spread > 0.5 ? `${n}` : "not one"} b={spread > 0.5 ? "skills" : "skill"} size={78} />
      {pos.map(([x, y], i) => {
        const cx = interpolate(spread, [0, 1], [465, x]); const cy = interpolate(spread, [0, 1], [320, y]);
        const vis = i === 0 ? one : spread;
        const sc = i === 0 ? interpolate(spread, [0, 1], [1.6, 1.0]) : 1.0;
        return <div key={i} style={{ position: "absolute", left: cx, top: cy, transform: `scale(${sc * (i === 0 ? one : 1)}) rotate(${i === 0 ? 0 : (i % 2 ? 4 : -4) * spread}deg)`, opacity: vis }}><SkillFile s={1} /></div>;
      })}
      <Chip at={T(12.15)} y={770} center bg={BLUE} color="#fff">1 skill = 1 job</Chip>
    </Ground>
  );
};
const Writer: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const hooks = ["I almost quit posting last year.", "Nobody tells you this about LinkedIn.", "3 things I wish I knew at 25."];
  const step = frame >= T(17.85) ? 2 : frame >= T(16.75) ? 1 : 0;
  return (
    <Ground>
      <Glass x={110} y={60} w={860} h={580} at={0} tilt={7} pad={40}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 76, height: 76, borderRadius: "50%", background: `linear-gradient(135deg, ${BLUE}, ${LAV})` }} />
          <div><div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 34, color: INK }}>Create a post</div><div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 26, color: MUTED }}>Post to Anyone</div></div>
        </div>
        <div style={{ marginTop: 30, fontFamily: INTER, fontWeight: 600, fontSize: 38, color: INK, minHeight: 60 }}>{typed(frame, T(16.0), "Here's what changed when I stopped posting like a robot…", 40)}</div>
        <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 14, opacity: fade(frame, T(16.8), 6) }}>
          {hooks.map((h, i) => (
            <div key={i} style={{ fontFamily: INTER, fontWeight: 700, fontSize: 32, color: INK, opacity: fade(frame, T(16.8 + i * 0.22), 5) }}>
              {i === 0 ? <Hl at={T(17.4)}>🪝 {h}</Hl> : <span style={{ color: MUTED }}>🪝 {h}</span>}
            </div>
          ))}
        </div>
        <div style={{ position: "absolute", right: 40, bottom: 36, display: "flex", alignItems: "center", gap: 14, opacity: fade(frame, T(17.9), 6) }}>
          <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK }}>Humanize</span>
          <div style={{ width: 90, height: 52, borderRadius: 26, background: frame >= T(18.2) ? GREEN : "#CBD3E6", position: "relative" }}><div style={{ position: "absolute", top: 4, left: frame >= T(18.2) ? 42 : 4, width: 44, height: 44, borderRadius: "50%", background: "#fff" }} /></div>
        </div>
      </Glass>
      <NCursor keys={[[T(17.95), 980, 900], [T(18.2), 900, 650]]} clickAt={[T(18.2)]} />
      {step === 0 && <Step n="01" a="Post" b="writer" at={T(16.05)} />}
      {step === 1 && <Step n="02" a="Hook" b="generator" at={T(16.75)} />}
      {step === 2 && <Step n="03" a="Human" b="izer" at={T(17.85)} />}
    </Ground>
  );
};
const Human: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const strike = interpolate(frame, [T(23.0), T(23.4)], [0, 100], { ...clamp, easing: ease });
  return (
    <Ground>
      <Title at={0} y={50} a="the" b="important one" size={64} />
      <Glass x={70} y={200} w={600} h={300} at={T(18.9)} tilt={-6} pad={32} style={{ background: "rgba(255,255,255,0.65)" }}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, color: MUTED }}>🤖 AI version</div>
        <div style={{ marginTop: 14, fontFamily: INTER, fontWeight: 500, fontSize: 30, color: MUTED, lineHeight: 1.3, position: "relative" }}>
          In today's fast-paced digital landscape, leveraging synergies is key to unlocking growth.
          <div style={{ position: "absolute", left: 0, top: "45%", width: `${strike}%`, height: 8, background: RED, borderRadius: 4 }} />
        </div>
      </Glass>
      <Glass x={410} y={470} w={600} h={300} at={T(21.1)} tilt={6} pad={32}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, color: BLUE }}>🙂 Your version</div>
        <div style={{ marginTop: 14, fontFamily: INTER, fontWeight: 700, fontSize: 32, color: INK, lineHeight: 1.3 }}>
          I almost quit posting last year. <Hl at={T(21.8)}>Here's what changed.</Hl>
        </div>
      </Glass>
      <Chip at={T(22.0)} x={600} y={800} bg={GREEN} color="#fff" size={32}>✓ sounds like you</Chip>
      <Chip at={T(23.0)} x={90} y={540} bg={RED} color="#fff" size={32}>✗ not like an AI</Chip>
    </Ground>
  );
};
const Profile: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const strike = interpolate(frame, [T(27.1), T(27.45)], [0, 100], { ...clamp, easing: ease });
  return (
    <Ground>
      <Glass x={90} y={40} w={900} h={700} at={0} tilt={6} pad={0} style={{ overflow: "hidden" }}>
        <div style={{ height: 170, background: `linear-gradient(120deg, ${BLUE}, ${LAV})` }} />
        <div style={{ position: "absolute", left: 50, top: 90, width: 160, height: 160, borderRadius: "50%", background: `linear-gradient(135deg,#FFD7B5,#F3A57A)`, border: "8px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 56, color: "#fff" }}>YN</div>
        <div style={{ padding: "100px 50px 0" }}>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 46, color: INK }}>Your Name</div>
          <div style={{ marginTop: 10, fontFamily: INTER, fontWeight: 500, fontSize: 32, color: MUTED, position: "relative", display: "inline-block" }}>
            Marketing professional | Open to work
            <div style={{ position: "absolute", left: 0, top: "50%", width: `${strike}%`, height: 6, background: RED, borderRadius: 3 }} />
          </div>
          <div style={{ marginTop: 12, fontFamily: INTER, fontWeight: 800, fontSize: 32, color: BLUE, minHeight: 42 }}>{typed(frame, T(27.55), "I help founders grow on LinkedIn with AI", 36)}</div>
          <div style={{ marginTop: 26, opacity: fade(frame, T(28.6), 6) }}>
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: INK }}>About</div>
            <div style={{ marginTop: 10, fontFamily: INTER, fontWeight: 500, fontSize: 28, color: INK, lineHeight: 1.35 }}>
              8 years helping teams turn ideas into <Hl at={T(30.6)}>authority</Hl> - one honest post at a time.
            </div>
          </div>
        </div>
      </Glass>
      <NCursor keys={[[T(26.4), 980, 120], [T(27.0), 760, 380]]} clickAt={[T(27.05)]} />
      <Step n="04" a="Profile" b="optimizer" at={T(26.15)} y={770} />
      <Chip at={T(30.75)} x={760} y={620} bg={LIME} color={INK} size={34}>authority ↑</Chip>
    </Ground>
  );
};
const Planner: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"]; const topics = ["Story", "Tip", "Poll", "Case study", "Lesson"]; const times = ["9:00", "12:30", "8:15", "9:00", "17:00"];
  const step = frame >= T(38.35) ? 2 : frame >= T(37.15) ? 1 : 0;
  return (
    <Ground>
      <Glass x={70} y={60} w={940} h={470} at={0} tilt={5} pad={30}>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 36, color: INK }}>This week</div>
        <div style={{ display: "flex", gap: 14, marginTop: 20 }}>
          {days.map((d, i) => (
            <div key={d} style={{ flex: 1, height: 330, borderRadius: 18, background: "#F1F5FF", padding: 12, boxSizing: "border-box" }}>
              <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 26, color: MUTED }}>{d}</div>
              <div style={{ marginTop: 14, background: i % 2 ? LAV : "#fff", borderRadius: 12, padding: "10px 8px", fontFamily: INTER, fontWeight: 800, fontSize: 22, color: INK, transform: `scale(${pop(frame, T(36.35 + i * 0.12), 7)})` }}>{topics[i]}</div>
              {frame >= T(37.3 + i * 0.1) && <div style={{ marginTop: 12, fontFamily: MONO, fontWeight: 700, fontSize: 24, color: BLUE, opacity: fade(frame, T(37.3 + i * 0.1), 5) }}>⏰ {times[i]}</div>}
              {frame >= T(38.5 + i * 0.1) && <div style={{ marginTop: 14, display: "flex", gap: 4 }}>{[0, 1, 2].map((k) => <div key={k} style={{ width: 26, height: 26, borderRadius: "50%", background: ["#F3A57A", "#8FB3FF", "#7ED9A8"][(i + k) % 3], border: "2px solid #fff", transform: `scale(${pop(frame, T(38.5 + i * 0.1 + k * 0.05), 6)})` }} />)}</div>}
            </div>
          ))}
        </div>
      </Glass>
      <div style={{ position: "absolute", left: 0, right: 0, top: 590, display: "flex", justifyContent: "center", gap: 20 }}>
        {[["what", 39.65], ["when", 40.35], ["who", 41.25]].map(([w, t]) => {
          const p = pop(frame, T(t as number), 8);
          return <div key={w as string} style={{ transform: `scale(${p})`, opacity: p, background: "#fff", borderRadius: 999, padding: "14px 30px", boxShadow: "0 16px 36px rgba(30,77,255,0.22)", fontFamily: INTER, fontWeight: 800, fontSize: 38, color: INK }}>{w as string} <span style={{ fontFamily: SERIF, fontStyle: "italic", color: BLUE, fontSize: 46 }}>to post</span></div>;
        })}
      </div>
      {step === 0 && <Step n="05" a="Content" b="planner" at={T(36.25)} y={720} />}
      {step === 1 && <Step n="06" a="Post" b="scheduler" at={T(37.15)} y={720} />}
      {step === 2 && <Step n="07" a="Engagement" b="finder" at={T(38.35)} y={720} />}
    </Ground>
  );
};
const Fav: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const p = pop(frame, T(44.4), 10);
  return (
    <Ground dark>
      <div style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", transform: `scale(${0.7 + 0.3 * p})`, opacity: p }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 60, color: LAV }}>04 / 05</div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 96, color: "#fff", letterSpacing: -2, marginTop: 20 }}>my</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 190, color: "#fff", lineHeight: 0.9 }}>favorite</div>
      </div>
      {Array.from({ length: 10 }).map((_, i) => {
        const ang = (i / 10) * Math.PI * 2; const d = interpolate(frame - T(45.3), [0, 16], [0, 330], { ...clamp, easing: Easing.out(Easing.cubic) });
        return frame >= T(45.3) ? <div key={i} style={{ position: "absolute", left: 520 + Math.cos(ang) * d, top: 460 + Math.sin(ang) * d * 0.7, fontSize: 46, opacity: 1 - (frame - T(45.3)) / 24 }}>⭐</div> : null;
      })}
    </Ground>
  );
};
const Comments: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const approved = frame >= T(52.15); const posted = frame >= T(53.6);
  const step = frame >= T(48.65) ? 1 : 0;
  return (
    <Ground>
      <Glass x={80} y={50} w={920} h={560} at={0} tilt={5} pad={34}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#8FB3FF" }} />
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK }}>A founder you follow <span style={{ color: MUTED, fontWeight: 500 }}>· 2h</span></div>
        </div>
        <div style={{ marginTop: 14, fontFamily: INTER, fontWeight: 500, fontSize: 30, color: INK }}>What's one tool that changed how you work this year?</div>
        <div style={{ marginTop: 22, borderRadius: 20, background: "#F1F5FF", padding: 22, position: "relative" }}>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, color: BLUE }}>{step ? "↳ Reply draft" : "Comment draft"} <span style={{ background: LAV, color: INK, borderRadius: 8, padding: "2px 10px", marginLeft: 8, fontSize: 22 }}>DRAFT</span></div>
          <div style={{ marginTop: 10, fontFamily: INTER, fontWeight: 600, fontSize: 30, color: INK, minHeight: 80, lineHeight: 1.3 }}>
            {step ? typed(frame, T(48.8), "Thanks Priya! The planner saves me hours every Monday.", 40) : typed(frame, T(47.6), "Claude, honestly. It drafts, I decide.", 40)}
          </div>
          {frame >= T(50.5) && <div style={{ position: "absolute", right: 20, top: 16, fontSize: 44, transform: `scale(${pop(frame, T(50.5), 8)})` }}>👀</div>}
        </div>
        <div style={{ marginTop: 26, display: "flex", gap: 20 }}>
          <div style={{ flex: 1, textAlign: "center", borderRadius: 999, padding: "18px 0", fontFamily: INTER, fontWeight: 800, fontSize: 34, background: approved ? GREEN : "#fff", color: approved ? "#fff" : INK, border: `3px solid ${approved ? GREEN : "#CBD3E6"}` }}>{approved ? "Approved ✓" : "Approve"}</div>
          <div style={{ flex: 1, textAlign: "center", borderRadius: 999, padding: "18px 0", fontFamily: INTER, fontWeight: 800, fontSize: 34, background: posted ? GREEN : BLUE, color: "#fff" }}>{posted ? "Posted ✓" : "Post"}</div>
        </div>
      </Glass>
      <NCursor label="YOU" c={BLUE} keys={[[T(51.6), 980, 900], [T(52.1), 320, 520], [T(53.2), 330, 525], [T(53.55), 760, 520]]} clickAt={[T(52.15), T(53.6)]} />
      {step === 0 && <Step n="08" a="Comment" b="writer" at={T(47.55)} y={700} />}
      {step === 1 && <Step n="09" a="Reply" b="assistant" at={T(48.65)} y={700} />}
    </Ground>
  );
};
const Toggles: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const Row: React.FC<{ label: string; off: number; y: number }> = ({ label, off, y }) => {
    const on = frame < T(off);
    return (
      <div style={{ position: "absolute", left: 50, right: 50, top: y, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 42, color: INK }}>{label}</span>
        <div style={{ width: 120, height: 70, borderRadius: 35, background: on ? GREEN : "#CBD3E6", position: "relative" }}><div style={{ position: "absolute", top: 5, left: on ? 55 : 5, width: 60, height: 60, borderRadius: "50%", background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.2)" }} /></div>
      </div>
    );
  };
  return (
    <Ground>
      <Glass x={150} y={90} w={780} h={340} at={0} tilt={6} pad={0}>
        <Row label="Auto-comment" off={54.55} y={60} />
        <div style={{ position: "absolute", left: 50, right: 50, top: 168, height: 2, background: "#E1E7F5" }} />
        <Row label="Auto-reply" off={55.45} y={210} />
      </Glass>
      <NCursor label="YOU" c={BLUE} keys={[[T(54.1), 980, 900], [T(54.5), 830, 185], [T(55.2), 835, 200], [T(55.4), 830, 335]]} clickAt={[T(54.55), T(55.45)]} />
      {frame >= T(56.75) && (() => {
        const p = pop(frame, T(56.75), 10);
        return <div style={{ position: "absolute", left: "50%", top: 500, transform: `translateX(-50%) scale(${p})`, display: "flex", alignItems: "center", gap: 24, background: "#fff", borderRadius: 32, padding: "26px 44px", boxShadow: "0 24px 60px rgba(31,191,106,0.35)", border: `4px solid ${GREEN}` }}>
          <span style={{ fontSize: 90 }}>🛡️</span>
          <div><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 52, color: INK }}>no risk</div><div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 54, color: GREEN }}>to your account</div></div>
        </div>;
      })()}
    </Ground>
  );
};
const Quality: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const scan = interpolate(frame, [T(59.9), T(62.4)], [0, 1], clamp);
  const bar = interpolate(frame, [T(62.1), T(63.5)], [0, 100], { ...clamp, easing: ease });
  const live = frame >= T(63.55); const lp = pop(frame, T(63.55), 10);
  const step = frame >= T(60.45) ? 1 : 0;
  return (
    <Ground>
      <Glass x={110} y={50} w={860} h={560} at={0} tilt={6} pad={36} style={{ overflow: "hidden" }}>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 34, color: INK }}>Post review</div>
        {[0.95, 0.8, 0.9, 0.6, 0.85].map((w, i) => <Line key={i} w={760 * w} mt={20} h={20} c={scan * 5 > i ? "#BFD0FF" : "#E1E7F5"} />)}
        <div style={{ position: "absolute", left: 0, right: 0, top: 90 + scan * 300, height: 6, background: BLUE, boxShadow: `0 0 30px ${BLUE}`, opacity: scan > 0 && scan < 1 ? 1 : 0 }} />
        <div style={{ marginTop: 30, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: MUTED }}>Quality check</div>
        <div style={{ marginTop: 12, height: 30, borderRadius: 15, background: "#E1E7F5", overflow: "hidden" }}><div style={{ width: `${bar}%`, height: "100%", background: `linear-gradient(90deg, ${BLUE}, ${GREEN})` }} /></div>
      </Glass>
      {live && <div style={{ position: "absolute", left: "50%", top: 300, transform: `translateX(-50%) rotate(-8deg) scale(${2.2 - 1.2 * lp})`, opacity: Math.min(1, lp * 2), background: LIME, color: INK, fontFamily: INTER, fontWeight: 900, fontSize: 110, padding: "6px 50px", borderRadius: 26, boxShadow: `0 0 0 14px rgba(215,255,58,0.35), 0 0 80px ${LIME}` }}>● LIVE</div>}
      {step === 0 && <Step n="10" a="Post" b="reviewer" at={T(59.0)} y={700} />}
      {step === 1 && <Step n="11" a="AI" b="checker" at={T(60.45)} y={700} />}
    </Ground>
  );
};
const Checks: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const items: [string, string, number][] = [["Strong", "hook", 64.6], ["Clear", "idea", 65.45], ["Sounds", "human", 66.75]];
  return (
    <Ground>
      <Title at={0} y={70} a="ready to" b="go live" size={70} />
      {items.map(([x, y, t], i) => {
        const p = pop(frame, T(t), 9);
        return (
          <div key={i} style={{ position: "absolute", left: 170 + (i % 2) * 60, top: 260 + i * 190, transform: `scale(${0.6 + 0.4 * p}) rotate(${i % 2 ? 2 : -2}deg)`, opacity: frame < T(t) ? 0 : p, display: "flex", alignItems: "center", gap: 26,
            background: "#fff", borderRadius: 30, padding: "22px 40px", boxShadow: "0 22px 50px rgba(30,77,255,0.22)", width: 620 }}>
            <div style={{ width: 74, height: 74, borderRadius: "50%", background: GREEN, color: "#fff", fontSize: 48, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>✓</div>
            <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 56, color: INK }}>{x}</span>
            <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 70, color: BLUE }}>{y}</span>
          </div>
        );
      })}
    </Ground>
  );
};
const Resume: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const x = interpolate(frame, [T(68.95), T(69.3)], [0, 1], { ...clamp, easing: ease });
  return (
    <Ground>
      <Glass x={300} y={70} w={480} h={620} at={0} tilt={-5} pad={36}>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK }}>RESUME</div>
        <Line w={300} mt={24} h={18} c="#BFD0FF" />
        {[0.9, 0.7, 0.85, 0.6, 0.9, 0.75, 0.5, 0.8].map((w, i) => <Line key={i} w={400 * w} mt={22} />)}
      </Glass>
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={1080} height={960}>
        <line x1={300} y1={90} x2={300 + 480 * x} y2={90 + 600 * x} stroke={RED} strokeWidth={22} strokeLinecap="round" />
        <line x1={780} y1={90} x2={780 - 480 * x} y2={90 + 600 * x} stroke={RED} strokeWidth={22} strokeLinecap="round" opacity={x > 0 ? 1 : 0} />
      </svg>
      <Title at={T(68.4)} y={740} a="LinkedIn ≠" b="resume" size={76} />
    </Ground>
  );
};
const Setup: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const n = Math.round(interpolate(frame, [T(72.0), T(72.8)], [0, 11], clamp));
  return (
    <Ground>
      <Glass x={110} y={140} w={860} h={520} at={0} tilt={6} pad={44}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Img src={B("claude.svg")} style={{ width: 70, height: 70 }} /><span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 44, color: INK }}>×</span><Img src={B("linkedin.svg")} style={{ width: 70, height: 70, borderRadius: 14 }} />
        </div>
        <div style={{ marginTop: 26, fontFamily: INTER, fontWeight: 900, fontSize: 54, color: INK }}>LinkedIn system <span style={{ fontFamily: SERIF, fontStyle: "italic", color: BLUE, fontWeight: 400, fontSize: 66 }}>guide</span></div>
        <div style={{ marginTop: 6, fontFamily: INTER, fontWeight: 600, fontSize: 30, color: MUTED }}>Complete setup, step by step · aiwithkalyan.com</div>
        <div style={{ marginTop: 30, display: "flex", gap: 10 }}>{Array.from({ length: 11 }).map((_, i) => <div key={i} style={{ width: 54, height: 66, borderRadius: 8, border: `3px solid ${BLUE}`, background: i < n ? "#E4ECFF" : "#fff", opacity: i < n ? 1 : 0.25 }} />)}</div>
        <div style={{ marginTop: 18, fontFamily: MONO, fontWeight: 700, fontSize: 32, color: BLUE }}>{n} / 11 skills</div>
      </Glass>
    </Ground>
  );
};
const Guide: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  return (
    <Ground>
      <Chip at={0} y={110} center bg={LIME} color={INK} size={60}>💬 LINKEDIN</Chip>
      <Glass x={170} y={300} w={740} h={300} at={T(74.7)} tilt={5} pad={36}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: MUTED }}>Message from @ai_with_kalyan</div>
        <div style={{ marginTop: 16, background: BLUE, color: "#fff", borderRadius: 26, padding: "20px 28px", fontFamily: INTER, fontWeight: 700, fontSize: 34, display: "inline-block" }}>📩 Here's your full setup guide!</div>
        <div style={{ marginTop: 14, fontFamily: INTER, fontWeight: 700, fontSize: 26, color: GREEN, opacity: fade(frame, T(75.1), 5) }}>Delivered ✓</div>
      </Glass>
    </Ground>
  );
};
const Follow: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const on = frame >= T(76.55);
  return (
    <Ground>
      <Glass x={140} y={220} w={800} h={260} at={0} tilt={5} pad={36} style={{ display: "flex", alignItems: "center", gap: 28 }}>
        <div style={{ width: 150, height: 150, borderRadius: "50%", background: `linear-gradient(135deg, ${BLUE}, ${LAV})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontStyle: "italic", fontSize: 80, color: "#fff" }}>K</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 44, color: INK }}>AI with Kalyan</div>
          <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: MUTED }}>@ai_with_kalyan</div>
          <div style={{ marginTop: 16, display: "inline-block", borderRadius: 999, padding: "12px 40px", fontFamily: INTER, fontWeight: 800, fontSize: 32, background: on ? GREEN : BLUE, color: "#fff" }}>{on ? "Following ✓" : "Follow"}</div>
        </div>
      </Glass>
      <NCursor label="YOU" c={BLUE} keys={[[T(75.9), 980, 900], [T(76.5), 520, 420]]} clickAt={[T(76.55)]} />
      <Title at={T(77.0)} y={600} a="more AI" b="updates" size={72} />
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
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 52, opacity: fade(frame, 0, 6) }}>Share</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 240, lineHeight: 0.95, transform: `scale(${0.7 + 0.3 * pop(frame, 2, 10)})` }}>this</div>
      </div>
      <Chip at={10} y={1000} center bg={LIME} color={INK} size={50}>💬 comment LINKEDIN</Chip>
      <Chip at={16} y={1130} center bg="#fff" color={BLUE} size={36}>📘 full setup guide · aiwithkalyan.com</Chip>
    </AbsoluteFill>
  );
};

/* ---------- timeline ---------- */
type Seg = { a: number; b: number; face?: { k: string; w: string; size?: number }; C?: React.FC<BP> };
const TREE = (active: number) => (() => <Tree active={active} at={0} />) as React.FC<BP>;
const SEGS: Seg[] = [
  { a: 0, b: 3.55, C: Hook },
  { a: 3.55, b: 8.05, C: Connect },
  { a: 8.05, b: 9.15, face: { k: "Save", w: "this reel" } },
  { a: 9.15, b: 13.85, C: Skills },
  { a: 13.85, b: 15.65, C: TREE(0) },
  { a: 15.65, b: 18.55, C: Writer },
  { a: 18.55, b: 24.1, C: Human },
  { a: 24.1, b: 26.05, C: TREE(1) },
  { a: 26.05, b: 31.45, C: Profile },
  { a: 31.45, b: 33.55, face: { k: "that's what people", w: "notice" } },
  { a: 33.55, b: 36.2, C: TREE(2) },
  { a: 36.2, b: 42.1, C: Planner },
  { a: 42.1, b: 43.65, face: { k: "everything gets", w: "Mapped" } },
  { a: 43.65, b: 45.6, C: Fav },
  { a: 45.6, b: 47.5, C: TREE(3) },
  { a: 47.5, b: 54.0, C: Comments },
  { a: 54.0, b: 58.45, C: Toggles },
  { a: 58.45, b: 64.2, C: Quality },
  { a: 64.2, b: 67.6, C: Checks },
  { a: 67.6, b: 69.85, C: Resume },
  { a: 69.85, b: 71.65, face: { k: "it's your", w: "authority asset", size: 150 } },
  { a: 71.65, b: 72.95, C: Setup },
  { a: 72.95, b: 74.6, face: { k: "Comment", w: "LinkedIn" } },
  { a: 74.6, b: 75.55, C: Guide },
  { a: 75.55, b: D.duration, C: Follow },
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
    <div style={{ position: "absolute", top: 960 - 44, left: 40, right: 40, display: "flex", justifyContent: "center", zIndex: 30 }}>
      <div style={{ display: "flex", gap: 6, background: "#fff", padding: "8px 12px", boxShadow: "0 10px 30px rgba(11,30,122,0.30)" }}>
        {c.words.map((w, i) => {
          const now = t >= w.s - 0.03 && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?!]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 800, fontSize: 48, letterSpacing: -0.5, padding: "2px 10px", background: now ? BLUE : "transparent", color: now ? "#fff" : INK }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel37: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const s = segAt(t);
  const faceStart = s?.face ? f(s.a) : -999;
  const zf = s?.face ? interpolate(frame - faceStart, [0, 10], [1.07, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const sfx: [number, string, number][] = [
    [0.05, "pop", 0.06], [0.75, "pop", 0.06], [0.9, "swish", 0.05], [1.35, "pop", 0.05], [2.7, "pop", 0.05],
    [3.55, "whoosh", 0.035], [3.9, "signal", 0.03], [4.7, "click", 0.07], [6.3, "pop", 0.04], [6.8, "pop", 0.04], [7.3, "pop", 0.04],
    [8.05, "whoosh", 0.035], [9.15, "whoosh", 0.035], [9.65, "pop", 0.06], [10.6, "8bit_coin", 0.04], [12.15, "pop", 0.05],
    [13.85, "whoosh", 0.035], [14.4, "click", 0.07], [15.65, "whoosh", 0.035], [16.05, "pop", 0.05], [16.1, "typing", 0.04], [16.75, "pop", 0.05], [17.85, "pop", 0.05], [18.2, "click", 0.07],
    [18.55, "whoosh", 0.035], [18.9, "pop", 0.04], [21.1, "pop", 0.05], [22.0, "ding", 0.05], [23.0, "glitch", 0.035],
    [24.1, "whoosh", 0.035], [24.65, "click", 0.07], [26.05, "whoosh", 0.035], [27.05, "click", 0.07], [27.55, "typing", 0.04], [30.75, "pop", 0.05],
    [31.45, "swish", 0.04], [33.55, "whoosh", 0.035], [34.1, "click", 0.07], [36.2, "whoosh", 0.035], [36.35, "pop", 0.04], [37.3, "blip", 0.04], [38.5, "pop", 0.04], [39.65, "pop", 0.05], [40.35, "pop", 0.05], [41.25, "pop", 0.05],
    [42.1, "swish", 0.04], [43.65, "whoosh", 0.035], [44.4, "pop", 0.06], [45.3, "ding", 0.05], [45.6, "whoosh", 0.035], [46.15, "click", 0.07],
    [47.5, "whoosh", 0.035], [47.6, "typing", 0.04], [48.8, "typing", 0.04], [50.5, "pop", 0.05], [52.15, "click", 0.07], [53.6, "click", 0.07], [53.65, "ding", 0.06],
    [54.0, "whoosh", 0.035], [54.55, "click", 0.07], [55.45, "click", 0.07], [56.75, "impact", 0.05],
    [58.45, "whoosh", 0.035], [59.9, "signal", 0.03], [62.1, "riser", 0.03], [63.55, "impact", 0.06], [63.6, "ding", 0.06],
    [64.2, "whoosh", 0.035], [64.6, "pop", 0.05], [65.45, "pop", 0.05], [66.75, "pop", 0.05],
    [67.6, "whoosh", 0.035], [68.95, "glitch", 0.04], [69.85, "swish", 0.04], [71.65, "whoosh", 0.035], [72.0, "blip", 0.04], [72.95, "swish", 0.04],
    [74.6, "pop", 0.06], [75.1, "notify", 0.05], [75.55, "whoosh", 0.035], [76.55, "click", 0.08], [D.duration + 0.05, "8bit_levelup", 0.06],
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
      <Music src="r/r37_music.mp3" total={END} base={0.06} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([tt, n, v], i) => <Sfx key={i} at={tt} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
