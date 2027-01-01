import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r39_words.json";
import face from "../public/r/r39_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 39b (v3): one demo site, "Atelier Marbre", built twice from the same brief: a plain-AI version and a premium version
   (three.js + a CC0 Poly Haven marble bust scan). Skill 3 shows real free animation libraries, captured 26 Dec 2026.
   Reel 39: "One prompt, two websites: 3 skills that make Claude's sites look premium". Style: ref-dark-showcase.
   Pure black graphics y 0-1150, speaker below with a 120 px fade, lowercase captions on the black, numbered skill list,
   section titles, real browser windows. The two websites are our own demo pages (an "AI slop" page and the "Atelier Nord"
   gallery), recorded with Playwright; the statue is the Fluent 3D Moai emoji (MIT). Times = seconds on the 84.7 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r39_aroll.mp4";
const OUTRO = 2.6;
const END = D.duration + OUTRO;
export const R39B_FRAMES = Math.ceil(END * FPS);
const B = (n: string) => staticFile(`b/r39b/${n}`);
const GREY = "#9A9A9A", DIM = "#777", LINE = "#2A2A2A", PANEL = "#141414", ORANGE = "#D97757";
const SERIF = "'Instrument Serif', serif";
const ease = Easing.inOut(Easing.cubic);
const out = Easing.out(Easing.cubic);
const rise = (frame: number, at: number, d = 18) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: out });
const fade = (frame: number, at: number, d = 8) => interpolate(frame - at, [0, d], [0, 1], clamp);
const typed = (frame: number, at: number, text: string, cps = 30) => text.slice(0, Math.max(0, Math.floor(((frame - at) / FPS) * cps)));
type BP = { a: number };
const T0 = (a: number) => (x: number) => f(x - a);

/* ---------- pieces ---------- */
const Win: React.FC<{ x: number; y: number; w: number; h: number; at?: number; url?: string; children?: React.ReactNode; credit?: string; style?: React.CSSProperties; zoom?: [number, number][]; origin?: string; glow?: string }> = ({ x, y, w, h, at = 0, url = "", children, credit, style, zoom, origin = "50% 30%", glow }) => {
  const frame = useCurrentFrame(); const p = rise(frame, at);
  const z = zoom && zoom.length > 1 ? interpolate(frame, zoom.map((k) => k[0]), zoom.map((k) => k[1]), { ...clamp, easing: ease }) : 1;
  return (
    <div style={{ position: "absolute", left: x, top: y + (1 - p) * 80, width: w, height: h, opacity: frame < at ? 0 : p, borderRadius: 14, overflow: "hidden", border: `1px solid ${LINE}`, background: "#0b0b0b", boxShadow: `0 40px 90px rgba(0,0,0,0.7)${glow ? `, 0 0 120px ${glow}` : ""}`, ...style }}>
      <div style={{ height: 44, background: "#1a1a1a", display: "flex", alignItems: "center", gap: 9, padding: "0 16px" }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <span key={c} style={{ width: 13, height: 13, borderRadius: "50%", background: c }} />)}
        <span style={{ marginLeft: 16, flex: 1, height: 26, borderRadius: 8, background: "#0f0f0f", color: "#8a8a8a", fontFamily: INTER, fontSize: 16, display: "flex", alignItems: "center", paddingLeft: 12 }}>{url}</span>
      </div>
      <div style={{ position: "absolute", left: 0, top: 44, right: 0, bottom: 0, overflow: "hidden" }}><div style={{ position: "absolute", inset: 0, transform: `scale(${z})`, transformOrigin: origin }}>{children}</div></div>
      {credit && <div style={{ position: "absolute", right: 12, bottom: 8, fontFamily: INTER, fontSize: 18, color: "#666", background: "rgba(0,0,0,0.5)", padding: "2px 8px", borderRadius: 6 }}>{credit}</div>}
    </div>
  );
};
const Rec: React.FC<{ src: string; from?: number; fit?: "cover" | "contain"; rate?: number; pos?: string }> = ({ src, from = 0, fit = "cover", rate = 1, pos = "50% 0%" }) => (
  <OffthreadVideo src={B(src)} muted startFrom={Math.round(from * FPS)} playbackRate={rate} style={{ width: "100%", height: "100%", objectFit: fit, objectPosition: pos }} />
);
const Still: React.FC<{ src: string }> = ({ src }) => <Img src={B(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 0%" }} />;
/* credit chip under a window: green = real site, purple = our illustration */
const Tag: React.FC<{ at: number; x: number; y: number; text: string; real?: boolean }> = ({ at, x, y, text, real = true }) => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", left: x, top: y, opacity: fade(frame, at + 4), fontFamily: INTER, fontWeight: 600, fontSize: 24, color: "#cfcfcf", background: "rgba(20,20,20,0.85)", border: `1px solid ${LINE}`, borderRadius: 999, padding: "6px 16px", display: "flex", alignItems: "center", gap: 10, whiteSpace: "nowrap" }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: real ? "#28C840" : "#a855f7" }} />{text}</div>;
};
const CAP = "captured 26 Dec 2026";
const Small: React.FC<{ at: number; y: number; children: React.ReactNode; size?: number }> = ({ at, y, children, size = 30 }) => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: INTER, fontWeight: 500, fontSize: size, color: GREY, opacity: fade(frame, at) }}>{children}</div>;
};
const Big: React.FC<{ at: number; y: number; children: React.ReactNode; size?: number; serif?: boolean; color?: string }> = ({ at, y, children, size = 130, serif, color = "#fff" }) => {
  const frame = useCurrentFrame(); const p = rise(frame, at, 14);
  return <div style={{ position: "absolute", left: 0, right: 0, top: y + (1 - p) * 30, textAlign: "center", fontFamily: serif ? SERIF : INTER, fontStyle: serif ? "italic" : "normal", fontWeight: serif ? 400 : 800, fontSize: size, letterSpacing: serif ? 0 : -3, color, opacity: frame < at ? 0 : p, filter: `blur(${(1 - p) * 8}px)`, lineHeight: 1 }}>{children}</div>;
};
const Prompt: React.FC<{ at: number; y: number; text: string; tAt?: number; press?: number; w?: number }> = ({ at, y, text, tAt, press = 9999, w = 860 }) => {
  const frame = useCurrentFrame(); const p = rise(frame, at, 14);
  const sc = frame >= press && frame < press + 5 ? 0.86 : 1;
  return (
    <div style={{ position: "absolute", left: (1080 - w) / 2, top: y + (1 - p) * 40, width: w, height: 104, opacity: frame < at ? 0 : p, borderRadius: 22, background: "#1A1A1A", border: `1px solid ${LINE}`, display: "flex", alignItems: "center", gap: 18, padding: "0 18px 0 24px" }}>
      <Img src={B("claude.svg")} style={{ width: 46, height: 46 }} />
      <span style={{ flex: 1, fontFamily: INTER, fontWeight: 500, fontSize: 34, color: "#EDEDED", whiteSpace: "nowrap", overflow: "hidden" }}>{typed(frame, tAt ?? at + 6, text, 32)}<span style={{ opacity: Math.floor(frame / 8) % 2 ? 0 : 1, color: ORANGE }}>|</span></span>
      <span style={{ width: 66, height: 66, borderRadius: "50%", background: frame >= press ? ORANGE : "#EDEDED", color: frame >= press ? "#fff" : "#000", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34, fontWeight: 900, transform: `scale(${sc})` }}>↑</span>
    </div>
  );
};
const List: React.FC<{ at: number[]; y?: number; hi?: number }> = ({ at, y = 230, hi = -1 }) => {
  const frame = useCurrentFrame();
  const rows: [string, string][] = [["1", "Designer"], ["2", "Animator"], ["3", "Library"]];
  return (
    <>{rows.map(([n, l], i) => {
      const p = rise(frame, at[i], 14);
      return (
        <div key={n} style={{ position: "absolute", left: 150, right: 150, top: y + i * 170 + (1 - p) * 30, opacity: frame < at[i] ? 0 : p * (hi >= 0 && hi !== i ? 0.35 : 1), display: "flex", alignItems: "center", gap: 34 }}>
          <span style={{ fontFamily: INTER, fontWeight: 400, fontSize: 80, color: DIM, width: 60 }}>{n}</span>
          <span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 84, color: "#fff", letterSpacing: -2, flex: 1 }}>{l}</span>
          <div style={{ width: 150, height: 96, borderRadius: 12, border: `1px solid ${LINE}`, overflow: "hidden", background: PANEL }}>
            {i === 0 && <div style={{ padding: 10, fontFamily: SERIF, fontSize: 44, color: "#F2EDE4" }}>Aa <span style={{ display: "inline-block", width: 18, height: 18, borderRadius: "50%", background: "#B4532A" }} /></div>}
            {i === 1 && <div style={{ display: "flex", gap: 6, padding: 16, alignItems: "flex-end", height: "100%", boxSizing: "border-box" }}>{[0, 1, 2, 3].map((k) => <span key={k} style={{ width: 22, height: 20 + 40 * Math.abs(Math.sin((frame + k * 8) / 12)), background: "#5E6B4E", borderRadius: 4 }} />)}</div>}
            {i === 2 && <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6, padding: 12 }}>{Array.from({ length: 6 }).map((_, k) => <span key={k} style={{ height: 30, borderRadius: 5, background: k === 2 ? ORANGE : "#2a2a2a" }} />)}</div>}
          </div>
        </div>
      );
    })}</>
  );
};
const Cursor: React.FC<{ keys: [number, number, number][]; clickAt?: number[] }> = ({ keys, clickAt = [] }) => {
  const frame = useCurrentFrame();
  if (frame < keys[0][0]) return null;
  const ts = keys.map((k) => k[0]); const two = ts.length > 1;
  const x = two ? interpolate(frame, ts, keys.map((k) => k[1]), { ...clamp, easing: ease }) : keys[0][1];
  const y = two ? interpolate(frame, ts, keys.map((k) => k[2]), { ...clamp, easing: ease }) : keys[0][2];
  const press = clickAt.some((t) => frame >= t && frame < t + 5) ? 0.85 : 1;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `scale(${press})`, transformOrigin: "0 0", zIndex: 20 }}>
      <svg width="44" height="50" viewBox="0 0 24 28"><path d="M2 2 L2 22 L8 17 L12 26 L15.5 24.5 L11.5 15.8 L19 15.5 Z" fill="#fff" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" /></svg>
    </div>
  );
};
/* AI-slop wall: stills of our own illustration page */
const SlopWall: React.FC<{ at: number; dim?: number }> = ({ at, dim = 1 }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: -160, top: 40, width: 1400, height: 1050, perspective: 1500, opacity: dim }}>
      <div style={{ position: "absolute", inset: 0, transform: `rotateX(32deg) rotateZ(-18deg) translateY(${-frame * 0.6}px)`, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 26, padding: 40 }}>
        {Array.from({ length: 16 }).map((_, i) => {
          const p = rise(frame, at + i * 1.5, 12);
          return <div key={i} style={{ height: 250, borderRadius: 16, overflow: "hidden", border: "1px solid #4c1d95", boxShadow: "0 0 40px #7c3aed55", opacity: p, transform: `translateY(${(1 - p) * 60}px)` }}><Img src={B(`g_slop_${(i * 5) % 6}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>;
        })}
      </div>
    </div>
  );
};

/* ---------- beats (times = seconds on the 83.0 s cut) ---------- */
const URL_ = "ateliermarbre.art";
const Hook: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const tilt = (s: number) => interpolate(frame, [T(1.6), T(2.4)], [s * 18, s * 8], { ...clamp, easing: out });
  return (
    <>
      <Prompt at={0} y={60} text="Build a website for a marble museum" tAt={2} press={T(0.95)} />
      <Small at={T(1.0)} y={200}>one prompt</Small>
      <div style={{ position: "absolute", inset: 0, perspective: 1600 }}>
        <Win x={30} y={300} w={500} h={360} at={T(1.6)} url={URL_} style={{ transform: `rotateY(${tilt(1)}deg)` }}><Rec src="mslop.mp4" from={0.1} /></Win>
        <Win x={550} y={300} w={500} h={360} at={T(1.8)} url={URL_} glow="rgba(193,154,91,0.25)" style={{ transform: `rotateY(${tilt(-1)}deg)` }}><Rec src="premium.mp4" from={2.6} /></Win>
      </div>
      <Tag at={T(1.6)} x={70} y={690} text="plain AI" real={false} />
      <Tag at={T(1.8)} x={590} y={690} text="AI + 3 skills" />
      <Small at={T(1.8)} y={790}>two websites · same museum</Small>
    </>
  );
};
const Ugly: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const wall = frame >= T(3.85);
  return (
    <>
      {!wall && <><Win x={40} y={100} w={1000} h={680} at={0} url={URL_} zoom={[[0, 1], [T(3.0), 1], [T(3.8), 1.45]]} origin="50% 22%" glow="rgba(124,58,237,0.35)"><Rec src="mslop.mp4" from={0.05} rate={0.5} /></Win>
        <Tag at={0} x={60} y={810} text="plain AI · our demo" real={false} /></>}
      {wall && <><SlopWall at={T(3.85)} dim={0.35} /><Big at={T(3.9)} y={380} size={170} color="rgba(255,255,255,0.92)">AI slop</Big></>}
    </>
  );
};
const Premium: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  return (
    <>
      <Win x={40} y={90} w={1000} h={680} at={0} url={URL_} zoom={[[0, 1], [f(4.25), 1.1]]} origin="60% 35%" glow="rgba(193,154,91,0.28)"><Rec src="premium.mp4" from={0} /></Win>
      <Tag at={0} x={60} y={800} text="AI + 3 skills · our demo · real 3D marble scan" />
      {frame >= T(6.5) && frame < T(7.6) && <div style={{ position: "absolute", left: 300, top: 330, width: 480, height: 170, borderRadius: 30, background: "rgba(0,0,0,0.72)", opacity: fade(frame, T(6.5), 6) }}><Big at={T(6.55)} y={20} size={120} serif>₹ lakhs?</Big></div>}
      <Small at={T(8.0)} y={880} size={40}>a proper premium website</Small>
    </>
  );
};
const ListBeat: React.FC<BP & { at: number[]; title?: string; tAt?: number }> = ({ at, title, tAt = 0 }) => (
  <>
    {title && <Small at={tAt} y={110} size={34}>{title}</Small>}
    <List at={at} y={260} />
  </>
);
const Same: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const slop = frame >= T(18.6);
  return (
    <>
      <SlopWall at={0} dim={slop ? 0.3 : 1} />
      {frame >= T(16.2) && !slop && <div style={{ position: "absolute", left: 0, right: 0, top: 860, display: "flex", justifyContent: "center", gap: 18, opacity: fade(frame, T(16.2)) }}>
        {["#7c3aed", "#6366f1", "#a855f7", "#4c1d95"].map((c, i) => <span key={c} style={{ width: 80, height: 80, borderRadius: "50%", background: c, border: "4px solid #000", transform: `scale(${0.6 + 0.4 * rise(frame, T(16.2) + i * 3, 10)})` }} />)}
      </div>}
      {slop && <Big at={T(18.6)} y={380} size={170} color="rgba(255,255,255,0.92)">AI slop</Big>}
    </>
  );
};
const NotTool: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const skills = frame >= T(23.3);
  const Tile: React.FC<{ at: number; x: number; label: string; children: React.ReactNode }> = ({ at, x, label, children }) => {
    const p = rise(frame, at, 12);
    return (
      <div style={{ position: "absolute", left: x, top: 200 + (1 - p) * 40, width: 300, height: 300, borderRadius: 40, background: PANEL, border: `1px solid ${LINE}`, opacity: (frame < at ? 0 : p) * (skills ? 0.3 : 1), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
        {children}<span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 40, color: "#fff" }}>{label}</span>
        <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: "#28C840" }}>fine ✓</span>
      </div>
    );
  };
  return (
    <>
      <Small at={0} y={100} size={34}>the problem is not…</Small>
      <Tile at={T(21.6)} x={390} label="Claude"><Img src={B("claude.svg")} style={{ width: 100, height: 100 }} /></Tile>
      {skills && <Big at={T(23.4)} y={600} size={110} serif>the right skills</Big>}
    </>
  );
};
const Tree: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const slots: [string, number][] = [["Designer", 29.5], ["Animator", 29.75], ["Library", 30.0]];
  const xs = [220, 540, 860];
  const draw = interpolate(frame, [T(27.0), T(28.0)], [0, 1], { ...clamp, easing: ease });
  return (
    <>
      <Small at={0} y={90} size={34}>for every website you build</Small>
      <div style={{ position: "absolute", left: 470, top: 170, width: 140, height: 140, borderRadius: 36, background: PANEL, border: `1px solid ${LINE}`, display: "flex", alignItems: "center", justifyContent: "center", opacity: fade(frame, 0) }}><Img src={B("claude.svg")} style={{ width: 80, height: 80 }} /></div>
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={1080} height={1150}>
        {xs.map((x, i) => <path key={i} d={`M540 310 L540 390 L${x} 390 L${x} ${390 + 90 * draw}`} fill="none" stroke="#555" strokeWidth={3} strokeDasharray="10 9" opacity={draw} />)}
      </svg>
      {xs.map((x, i) => {
        const on = frame >= T(slots[i][1]); const p = rise(frame, T(slots[i][1]), 10);
        return (
          <div key={i} style={{ position: "absolute", left: x - 120, top: 490, width: 240, height: 240, borderRadius: 26, border: on ? `2px solid ${ORANGE}` : "2px dashed #555", background: on ? PANEL : "transparent", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, opacity: draw }}>
            {on ? <><span style={{ fontFamily: INTER, fontWeight: 400, fontSize: 40, color: DIM }}>{i + 1}</span><span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 38, color: "#fff", transform: `scale(${0.8 + 0.2 * p})` }}>{slots[i][0]}</span></> : <span style={{ fontSize: 50, color: "#555" }}>+</span>}
          </div>
        );
      })}
      <Small at={T(31.0)} y={800}>results straight away</Small>
    </>
  );
};
/* section title over a dim, blurred real site */
const Section: React.FC<BP & { n: number; word: string; prompt?: string; pAt?: number; bg?: string; bgFrom?: number }> = ({ a, n, word, prompt, pAt, bg, bgFrom = 0 }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const ghost = interpolate(frame, [0, 10], [0, 1], clamp);
  return (
    <>
      {bg && <div style={{ position: "absolute", left: -40, top: -40, width: 1160, height: 1230, opacity: 0.28 * ghost, filter: "blur(10px)", transform: `scale(${1 + frame * 0.0012})` }}><Rec src={bg} from={bgFrom} /></div>}
      <div style={{ position: "absolute", left: 0, right: 0, top: 240, textAlign: "center", fontFamily: INTER, fontWeight: 500, fontSize: 34, color: "#bbb", opacity: ghost }}>Skill {n}</div>
      <Big at={2} y={300} size={160}>{word}</Big>
      {prompt && pAt && <Prompt at={T(pAt)} y={560} text={prompt} />}
    </>
  );
};
/* ---------- skills 1-3: one visual idea per spoken phrase ---------- */
const MW = { x: 40, y: 120, w: 1000, h: 600 }; // main window frame, same everywhere
const Chip: React.FC<{ at: number; x: number; y: number; children: React.ReactNode; hot?: boolean }> = ({ at, x, y, children, hot }) => {
  const frame = useCurrentFrame(); const p = rise(frame, at, 12);
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * p})`, opacity: p, fontFamily: INTER, fontWeight: 600, fontSize: 30, color: hot ? "#14110E" : "#EAE2D4", background: hot ? "#C19A5B" : "rgba(30,26,22,0.92)", border: `1px solid ${hot ? "#C19A5B" : "#3a332b"}`, borderRadius: 999, padding: "12px 26px", whiteSpace: "nowrap", boxShadow: "0 12px 30px rgba(0,0,0,0.5)" }}>{children}</div>;
};
/* Claude tile that "becomes" a role: chips fly in around it */
const Becomes: React.FC<{ n: number; name: string; role: string; nameAt: number; roleAt: number; chips: [string, number][]; emoji: string }> = ({ n, name, role, nameAt, roleAt, chips, emoji }) => {
  const frame = useCurrentFrame();
  const p = rise(frame, roleAt, 16);
  const pos = [[250, 600], [830, 600], [230, 820], [850, 820], [540, 930]];
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", opacity: fade(frame, 0) }}>
        <span style={{ fontFamily: MONO, fontSize: 28, color: "#C19A5B", border: "1px solid #5a4a33", borderRadius: 999, padding: "8px 22px" }}>SKILL {n}</span>
      </div>
      <Big at={nameAt} y={150} size={128}>{name}</Big>
      <div style={{ position: "absolute", left: 540 - 120, top: 590, width: 240, height: 240, borderRadius: 56, background: "linear-gradient(160deg,#221d18,#15120f)", border: "1px solid #3a332b", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 ${60 + 60 * p}px rgba(193,154,91,${0.15 + 0.25 * p})`, opacity: fade(frame, 4) }}>
        <Img src={B("claude.svg")} style={{ width: 120, height: 120, opacity: 1 - 0.75 * p }} />
        <span style={{ position: "absolute", fontSize: 120, opacity: p, transform: `scale(${0.6 + 0.4 * p})` }}>{emoji}</span>
      </div>
      {chips.map(([c, at], i) => <Chip key={c} at={at} x={pos[i][0]} y={pos[i][1] - 160}>{c}</Chip>)}
      <div style={{ position: "absolute", left: 0, right: 0, top: 880, textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 52, color: "#fff", opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>
        Claude → <span style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 400, color: "#C19A5B", fontSize: 64 }}>{role}</span>
      </div>
    </>
  );
};
const Skill1Intro: React.FC<BP> = ({ a }) => { const T = T0(a); return <Becomes n={1} name="Claude Design" role="a designer" nameAt={T(33.4)} roleAt={T(35.3)} emoji="🎨" chips={[["typography", T(34.2)], ["colour", T(34.45)], ["layout", T(34.7)], ["spacing", T(34.95)]]} />; };
const Skill2Intro: React.FC<BP> = ({ a }) => { const T = T0(a); return <Becomes n={2} name="Animator" role="an animator" nameAt={T(51.5)} roleAt={T(53.5)} emoji="🎬" chips={[["scroll effects", T(52.4)], ["easing", T(52.65)], ["parallax", T(52.9)], ["3D motion", T(53.15)]]} />; };
const Skill3Intro: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const tiles = ["Blur text", "Marquee", "Split text", "Parallax", "Tilt card", "Counter", "Magnet", "Fade up", "Shiny text"];
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", opacity: fade(frame, 0) }}><span style={{ fontFamily: MONO, fontSize: 28, color: "#C19A5B", border: "1px solid #5a4a33", borderRadius: 999, padding: "8px 22px" }}>SKILL 3</span></div>
      <Big at={T(65.3)} y={150} size={128}>Library</Big>
      <div style={{ position: "absolute", left: 120, top: 360, width: 840, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
        {tiles.map((t, i) => {
          const at = T(66.2) + i * 2; const p = rise(frame, at, 10); const k = (frame - at) / 30;
          return (
            <div key={t} style={{ height: 150, borderRadius: 22, background: PANEL, border: `1px solid ${LINE}`, opacity: frame < at ? 0 : p, transform: `translateY(${(1 - p) * 30}px)`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, overflow: "hidden" }}>
              <div style={{ height: 50, display: "flex", alignItems: "center" }}>
                {i % 3 === 0 && <span style={{ fontFamily: SERIF, fontSize: 44, color: "#fff", filter: `blur(${Math.max(0, 6 - ((k * 6) % 9))}px)` }}>Aa</span>}
                {i % 3 === 1 && <span style={{ width: 80, height: 14, borderRadius: 7, background: "#C19A5B", transform: `translateX(${Math.sin(k * 3) * 30}px)` }} />}
                {i % 3 === 2 && <span style={{ width: 46, height: 46, borderRadius: 10, background: "#EAE2D4", transform: `perspective(200px) rotateY(${Math.sin(k * 2.5) * 40}deg)` }} />}
              </div>
              <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 26, color: "#ddd" }}>{t}</span>
            </div>
          );
        })}
      </div>
      <Small at={T(66.9)} y={900} size={40}>ready-made animations</Small>
    </>
  );
};
/* 35.9-40.6: same prompt -> it picks fonts, colours, for your brand */
const Fonts: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const site = interpolate(frame, [T(37.5), T(38.1)], [0, 1], { ...clamp, easing: ease });
  const brand = frame >= T(40.0);
  const cols: [string, string][] = [["#14110E", "ink"], ["#EAE2D4", "marble"], ["#C19A5B", "bronze"], ["#9C9284", "stone"]];
  return (
    <>
      <Prompt at={0} y={40} text="Build a website for a marble museum" tAt={4} press={T(36.9)} w={900} />
      <Small at={T(36.0)} y={170} size={30}>same request · same prompt</Small>
      {site < 1 && <div style={{ position: "absolute", left: MW.x + 150, top: 250, width: 700, height: 430, opacity: 1 - site, filter: "grayscale(1) brightness(0.5)" }}>
        <Win x={0} y={0} w={700} h={430} at={T(36.2)} url={URL_}><Rec src="mslop.mp4" from={0.1} /></Win>
        <div style={{ position: "absolute", left: 0, right: 0, top: 190, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 40, color: "#fff" }}>without the skill</div>
      </div>}
      {frame >= T(37.5) && <div style={{ position: "absolute", inset: 0, opacity: site, transform: `scale(${0.94 + 0.06 * site})` }}>
        <Win x={MW.x} y={230} w={MW.w} h={560} at={T(37.5)} url={URL_} zoom={[[T(38.5), 1], [T(38.9), 1.45], [T(39.2), 1.45], [T(39.6), 1]]} origin="0% 100%" glow="rgba(193,154,91,0.22)"><Still src="mstatic.jpg" /></Win>
      </div>}
      {frame >= T(38.6) && !brand && <div style={{ position: "absolute", left: 610, top: 260, width: 400, padding: "18px 24px", borderRadius: 20, background: "rgba(10,9,8,0.9)", border: "1px solid #3a332b", opacity: fade(frame, T(38.6), 6), transform: `translateY(${(1 - rise(frame, T(38.6), 10)) * 20}px)` }}>
        <div style={{ fontFamily: MONO, fontSize: 18, color: "#C19A5B", letterSpacing: 2 }}>FONTS</div>
        <div style={{ fontFamily: SERIF, fontSize: 56, color: "#EAE2D4", lineHeight: 1.1 }}>Instrument Serif</div>
        <div style={{ fontFamily: INTER, fontSize: 28, color: "#9C9284" }}>Inter · for body text</div>
      </div>}
      <div style={{ position: "absolute", left: 0, right: 0, top: 830, display: "flex", justifyContent: "center", gap: 30 }}>
        {cols.map(([c, l], i) => {
          const at = T(39.3 + i * 0.1); const p = rise(frame, at, 10);
          return <div key={c} style={{ textAlign: "center", opacity: frame < at ? 0 : p, transform: `translateY(${(1 - p) * -60}px) scale(${0.6 + 0.4 * p})` }}><div style={{ width: 100, height: 100, borderRadius: "50%", background: c, border: "2px solid #4a4038", boxShadow: "0 10px 30px rgba(0,0,0,0.6)" }} /><div style={{ fontFamily: MONO, fontSize: 20, color: GREY, marginTop: 8 }}>{l}</div></div>;
        })}
      </div>
      {brand && <div style={{ position: "absolute", left: 610, top: 250, width: 410, padding: 24, borderRadius: 22, background: "#EAE2D4", color: "#14110E", opacity: fade(frame, T(40.0), 6), transform: `scale(${0.85 + 0.15 * rise(frame, T(40.0), 10)})`, boxShadow: "0 30px 60px rgba(0,0,0,0.6)" }}>
        <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: 2, color: "#8a6d3e" }}>BRAND KIT</div>
        <div style={{ fontFamily: SERIF, fontSize: 54, lineHeight: 1.05, marginTop: 6 }}>Atelier Marbre</div>
        <div style={{ display: "flex", gap: 10, marginTop: 14 }}>{cols.map(([c]) => <span key={c} style={{ width: 44, height: 44, borderRadius: 10, background: c, border: "1px solid #bbb" }} />)}</div>
      </div>}
    </>
  );
};
/* 40.6-45.75: the best part -> before the output, it checks its own work on desktop and phone */
const Check: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const scan = interpolate(frame, [T(41.5), T(43.0)], [0, 1], clamp);
  const phoneP = rise(frame, T(45.2), 14);
  const deskW = interpolate(phoneP, [0, 1], [1000, 670]); const deskY = interpolate(phoneP, [0, 1], [140, 205]);
  const items: [string, number][] = [["fonts load", 43.3], ["text is readable", 43.6], ["nothing overlaps", 43.9]];
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 40, textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 44, color: "#fff", opacity: fade(frame, T(40.8)) * (1 - fade(frame, T(42.2), 8)) }}>the best part 👇</div>
      <Win x={40} y={deskY} w={deskW} h={deskW * 0.625} at={0} url={URL_}><Still src="mstatic.jpg" />
        {frame < T(43.2) && frame >= T(41.5) && <div style={{ position: "absolute", left: 0, right: 0, top: `${scan * 100}%`, height: 6, background: "#C19A5B", boxShadow: "0 0 30px 10px rgba(193,154,91,0.6)" }} />}
      </Win>
      {frame >= T(41.5) && frame < T(43.2) && <div style={{ position: "absolute", left: 0, right: 0, top: 790, textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 36, color: "#C19A5B" }}>{["◐", "◓", "◑", "◒"][Math.floor(frame / 4) % 4]} reviewing before you see it…</div>}
      {frame >= T(43.2) && frame < T(44.4) && <div style={{ position: "absolute", left: 250, top: 770 }}>{items.map(([t, at]) => <div key={t} style={{ fontFamily: INTER, fontWeight: 600, fontSize: 34, color: "#eee", opacity: fade(frame, T(at), 5), marginBottom: 8 }}><span style={{ color: "#28C840" }}>✓</span> {t}</div>)}</div>}
      {frame >= T(44.9) && <div style={{ position: "absolute", left: 735, top: 150, width: 310, height: 515, borderRadius: 40, background: "#111", border: "9px solid #2a2a2a", overflow: "hidden", opacity: phoneP, transform: `translateX(${(1 - phoneP) * 200}px)`, boxShadow: "0 30px 80px rgba(0,0,0,0.8)" }}><Rec src="premium_m.mp4" from={6} /></div>}
      <div style={{ position: "absolute", left: 0, right: 0, top: 880, display: "flex", justifyContent: "center", gap: 70, fontFamily: INTER, fontWeight: 700, fontSize: 50, color: "#fff" }}>
        <span style={{ opacity: fade(frame, T(44.45)) }}><span style={{ color: "#28C840" }}>✓</span> Desktop</span>
        <span style={{ opacity: fade(frame, T(45.35)) }}><span style={{ color: "#28C840" }}>✓</span> Phone</span>
      </div>
    </>
  );
};
/* 45.75-49.8: just a beautiful site -> no wow factor yet */
const NoWow: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const flat = interpolate(frame, [T(48.4), T(49.0)], [0, 1], clamp);
  const need = interpolate(frame, [T(48.7), T(49.3)], [0, 0.08], { ...clamp, easing: out });
    return (
    <>
      <Win x={MW.x} y={MW.y} w={MW.w} h={MW.h} at={0} url={URL_} zoom={[[0, 1.04], [f(4), 1]]} style={{ filter: `saturate(${1 - 0.7 * flat}) brightness(${1 - 0.35 * flat})` }}><Still src="mstatic.jpg" /></Win>
      <Chip at={T(47.3)} x={540} y={170} hot>beautiful ✨</Chip>
      {frame >= T(48.4) && (() => { const th = Math.PI * (1 - need); return <div style={{ position: "absolute", left: 540 - 200, top: 740, width: 400, padding: "14px 0 10px", borderRadius: 24, background: "rgba(20,17,14,0.95)", border: "1px solid #3a332b", opacity: fade(frame, T(48.4), 6), textAlign: "center" }}>
        <svg width={300} height={120} viewBox="0 0 340 190"><path d="M30 170 A140 140 0 0 1 310 170" fill="none" stroke="#333" strokeWidth={24} strokeLinecap="round" /><path d="M30 170 A140 140 0 0 1 310 170" fill="none" stroke="#C19A5B" strokeWidth={24} strokeLinecap="round" strokeDasharray={`${440 * need} 440`} />
          <line x1={170} y1={170} x2={170 + 115 * Math.cos(th)} y2={170 - 115 * Math.sin(th)} stroke="#fff" strokeWidth={7} strokeLinecap="round" /><circle cx={170} cy={170} r={12} fill="#fff" /></svg>
        <div style={{ fontFamily: MONO, fontSize: 22, color: "#fff", letterSpacing: 3 }}>WOW METER · 😐 LOW</div>
      </div>; })()}
      <Small at={T(47.0)} y={760} size={28}>{frame < T(48.4) ? "skill 1 only · nothing moves" : ""}</Small>
    </>
  );
};
/* 54.0-60.5: as you scroll -> words appear -> photos at different speeds -> statue turns to you */
const Scroll: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const part = frame >= T(58.8) ? 3 : frame >= T(56.9) ? 2 : frame >= T(55.5) ? 1 : 0;
  const starts = [0, T(55.5), T(56.9), T(58.8)];
  const src: [number, number, string, [number, number][]][] = [
    [5.0, 1.0, "50% 40%", [[0, 1], [f(1.5), 1]]],
    [0.25, 0.8, "10% 90%", [[T(55.5), 1.2], [T(56.9), 1.28]]],
    [8.85, 0.5, "50% 60%", [[T(56.9), 1.0], [T(58.8), 1.05]]],
    [1.7, 1.15, "66% 40%", [[T(58.8), 1.3], [T(60.5), 1.45]]],
  ];
  const [from, rate, origin, zoom] = src[part]; const start = starts[part];
  const label = ["as you scroll…", "words appear one by one", "photos move at different speeds", "the statue turns towards you"][part];
  const wheel = (frame % 30) / 30;
  return (
    <>
      <Win key={part} x={MW.x} y={MW.y} w={MW.w} h={MW.h} at={part === 0 ? 0 : start - 2} url={URL_} zoom={zoom} origin={origin} glow="rgba(193,154,91,0.22)">
        <Sequence from={start} layout="none"><Rec src="premium.mp4" from={from} rate={rate} /></Sequence>
      </Win>
      {part === 0 && <div style={{ position: "absolute", left: 540 - 34, top: 360, width: 68, height: 110, borderRadius: 34, border: "4px solid #fff", opacity: fade(frame, 4) }}><div style={{ position: "absolute", left: 28, top: 18 + 30 * wheel, width: 8, height: 18, borderRadius: 4, background: "#fff", opacity: 1 - wheel }} /></div>}
      {part === 2 && <div style={{ position: "absolute", left: MW.x, width: MW.w, top: 740, display: "flex", justifyContent: "center", gap: 50 }}>
        {[["slow", 0.4], ["medium", 0.8], ["fast", 1.4]].map(([l, s]) => <div key={l as string} style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: MONO, fontSize: 24, color: "#ccc" }}><div style={{ width: 22, height: 60, borderRadius: 6, border: "1px solid #555", overflow: "hidden", position: "relative" }}><div style={{ position: "absolute", left: 3, width: 14, height: 14, borderRadius: 3, background: "#C19A5B", top: `${((frame - start) * (s as number) * 2) % 60 - 10}px` }} /></div>{l}</div>)}
      </div>}
      {part === 3 && <svg style={{ position: "absolute", left: 560, top: 180 }} width={420} height={200} viewBox="0 0 420 200"><path d="M40 150 Q210 20 380 150" fill="none" stroke="#C19A5B" strokeWidth={5} strokeDasharray="12 10" strokeDashoffset={-frame * 2} opacity={fade(frame, start, 8)} /><path d="M370 128 L384 152 L358 156 Z" fill="#C19A5B" opacity={fade(frame, start, 8)} /></svg>}
      <div key={`l${part}`} style={{ position: "absolute", left: 0, right: 0, top: part === 2 ? 830 : 790, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 52, color: "#fff", opacity: fade(frame, start, 6), transform: `translateY(${(1 - rise(frame, start, 10)) * 16}px)` }}>{label}</div>
    </>
  );
};
const Time: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const no = frame >= T(63.8);
  return (
    <>
      <Small at={0} y={180} size={38}>“Kalyan, won't this take a lot of time?”</Small>
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", fontSize: 220, opacity: no ? 0.2 : fade(frame, T(61.6)), transform: `rotate(${no ? 0 : Math.sin(frame / 6) * 12}deg)` }}>⏳</div>
      {no && <Big at={T(63.8)} y={420} size={170} serif>actually, no.</Big>}
    </>
  );
};
const Library: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const open = interpolate(frame, [T(68.4), T(69.0)], [0, 1], { ...clamp, easing: ease });
  const shrink = interpolate(frame, [T(70.0), T(70.6)], [0, 1], { ...clamp, easing: ease });
  const done = frame >= T(71.6);
  const side = (dx: number, rot: number, src: string, url: string, at: number) => (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - open, transform: `translateX(${dx * (1 + open)}px)` }}>
      <Win x={290} y={200} w={500} h={340} at={at} url={url} style={{ transform: `perspective(1400px) rotateY(${rot}deg) scale(0.92)` }}><Rec src={src} from={1} /></Win>
    </div>
  );
  return (
    <>
      <Small at={0} y={60} size={34}>free libraries of ready-made animations</Small>
      {side(-300, 25, "magicui.mp4", "magicui.design", 3)}
      {side(300, -25, "aceternity.mp4", "ui.aceternity.com", 6)}
      <div style={{ position: "absolute", inset: 0, transform: `translateY(${-shrink * 120}px) scale(${1 - 0.45 * shrink})`, transformOrigin: "50% 30%" }}>
        <Win x={interpolate(open, [0, 1], [240, 40])} y={interpolate(open, [0, 1], [180, 130])} w={interpolate(open, [0, 1], [600, 1000])} h={interpolate(open, [0, 1], [400, 640])} at={0} url={open > 0.5 ? "reactbits.dev/text-animations/blur-text" : "reactbits.dev"} glow="rgba(130,80,255,0.25)">
          {open < 0.5 ? <Rec src="reactbits.mp4" from={0.5} /> : <Sequence from={T(68.7)} layout="none"><Rec src="rb_blur.mp4" from={0} /></Sequence>}
        </Win>
      </div>
      <Tag at={0} x={60} y={interpolate(open, [0, 1], [600, 790])} text={`real sites · reactbits.dev · magicui.design · aceternity · ${CAP}`} />
      <Cursor keys={[[T(67.6), 900, 1000], [T(68.3), 560, 420]]} clickAt={[T(68.35)]} />
      {frame >= T(70.2) && <div style={{ position: "absolute", left: 140, right: 140, top: 640, height: 110, borderRadius: 24, background: "#1A1A1A", border: `1px solid ${LINE}`, display: "flex", alignItems: "center", gap: 20, padding: "0 28px", opacity: fade(frame, T(70.2)), transform: `translateY(${(1 - rise(frame, T(70.2))) * 40}px)` }}>
        <Img src={B("claude.svg")} style={{ width: 48, height: 48 }} />
        <span style={{ flex: 1, fontFamily: INTER, fontWeight: 600, fontSize: 32, color: "#eee" }}>{done ? "Added Blur Text to your website" : typed(frame, T(70.4), "Adding Blur Text to your website…", 40)}</span>
        <span style={{ fontSize: 40, color: done ? "#28C840" : GREY }}>{done ? "✓" : ["◐", "◓", "◑", "◒"][Math.floor(frame / 4) % 4]}</span>
      </div>}
      <Small at={T(72.0)} y={880} size={40}>no building from scratch</Small>
    </>
  );
};
const CTA: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const sent = frame >= T(78.9);
  return (
    <>
      <Big at={T(77.4)} y={180} size={84}>Comment “SKILLS”</Big>
      <div style={{ position: "absolute", left: 140, right: 140, top: 340, height: 110, borderRadius: 55, background: "#1A1A1A", border: `1px solid ${LINE}`, display: "flex", alignItems: "center", padding: "0 18px 0 34px", opacity: fade(frame, T(77.5)) }}>
        <span style={{ flex: 1, fontFamily: INTER, fontWeight: 700, fontSize: 44, color: "#fff" }}>{typed(frame, T(77.8), "SKILLS", 12)}</span>
        <span style={{ width: 74, height: 74, borderRadius: "50%", background: sent ? ORANGE : "#EDEDED", color: sent ? "#fff" : "#000", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, fontWeight: 900, transform: `scale(${frame >= T(78.9) && frame < T(78.9) + 5 ? 0.85 : 1})` }}>↑</span>
      </div>
      <div style={{ position: "absolute", left: 140, right: 140, top: 520, borderRadius: 22, background: PANEL, border: `1px solid ${LINE}`, padding: 30, opacity: fade(frame, T(79.2)), transform: `translateY(${(1 - rise(frame, T(79.2))) * 40}px)` }}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 44, color: "#fff" }}>3 skills + setup guide</div>
        <div style={{ marginTop: 8, fontFamily: INTER, fontWeight: 500, fontSize: 28, color: GREY }}>sent to your DMs · aiwithkalyan.com</div>
        <div style={{ marginTop: 20, display: "flex", gap: 14 }}>{["Designer", "Animator", "Library"].map((x) => <span key={x} style={{ fontFamily: INTER, fontWeight: 600, fontSize: 26, color: "#fff", border: `1px solid ${LINE}`, borderRadius: 999, padding: "8px 20px" }}>{x}</span>)}</div>
      </div>
    </>
  );
};
const Follow: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const on = frame >= T(81.4);
  return (
    <>
      <div style={{ position: "absolute", left: 160, right: 160, top: 330, borderRadius: 26, background: PANEL, border: `1px solid ${LINE}`, padding: 34, display: "flex", alignItems: "center", gap: 28, opacity: fade(frame, 0) }}>
        <div style={{ width: 130, height: 130, borderRadius: "50%", background: "#222", border: `2px solid ${ORANGE}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontStyle: "italic", fontSize: 70, color: "#fff" }}>K</div>
        <div>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 42, color: "#fff" }}>AI with Kalyan</div>
          <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 28, color: GREY }}>@ai_with_kalyan</div>
          <div style={{ marginTop: 14, display: "inline-block", borderRadius: 999, padding: "10px 34px", fontFamily: INTER, fontWeight: 700, fontSize: 30, background: on ? "#28C840" : "#EDEDED", color: on ? "#fff" : "#000" }}>{on ? "Following ✓" : "Follow"}</div>
        </div>
      </div>
      <Cursor keys={[[T(80.8), 900, 900], [T(81.35), 520, 520]]} clickAt={[T(81.4)]} />
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const o = interpolate(frame, [f(OUTRO) - 12, f(OUTRO)], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: "#000", opacity: o }}>
      <List at={[0, 4, 8]} y={420} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1000, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 64, color: "#fff", opacity: fade(frame, 12) }}>Comment “SKILLS”</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1100, textAlign: "center", fontFamily: INTER, fontWeight: 500, fontSize: 34, color: GREY, opacity: fade(frame, 18) }}>full setup guide · aiwithkalyan.com</div>
    </AbsoluteFill>
  );
};

/* ---------- timeline ---------- */
type Seg = { a: number; b: number; C: React.FC<BP> };
const SEGS: Seg[] = [
  { a: 0, b: 2.45, C: Hook },
  { a: 2.45, b: 4.85, C: Ugly },
  { a: 4.85, b: 9.1, C: Premium },
  { a: 9.1, b: 12.2, C: (p) => <ListBeat {...p} at={[f(10.75 - 9.1), f(11.15 - 9.1), f(11.55 - 9.1)]} title="the difference" tAt={f(10.1 - 9.1)} /> },
  { a: 12.2, b: 20.35, C: Same },
  { a: 20.35, b: 25.9, C: NotTool },
  { a: 25.9, b: 32.4, C: Tree },
  { a: 32.4, b: 35.9, C: Skill1Intro },
  { a: 35.9, b: 40.6, C: Fonts },
  { a: 40.6, b: 45.75, C: Check },
  { a: 45.75, b: 49.8, C: NoWow },
  { a: 49.8, b: 54.0, C: Skill2Intro },
  { a: 54.0, b: 60.5, C: Scroll },
  { a: 60.5, b: 64.4, C: Time },
  { a: 64.4, b: 67.5, C: Skill3Intro },
  { a: 67.5, b: 72.95, C: Library },
  { a: 72.95, b: 76.3, C: (p) => <ListBeat {...p} at={[0, 4, 8]} title="next time, use these three" tAt={0} /> },
  { a: 76.3, b: 80.2, C: CTA },
  { a: 80.2, b: D.duration, C: Follow },
];
const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b);

const smooth = (arr: number[], t: number) => {
  const i = Math.max(0, Math.min(FT.t.length - 1, Math.round((t / (FT.t[FT.t.length - 1] || 1)) * (FT.t.length - 1))));
  let s = 0, n = 0; for (let k = Math.max(0, i - 6); k <= Math.min(arr.length - 1, i + 6); k++) { s += arr[k]; n++; }
  return s / n;
};
const Speaker: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const off = Math.max(250, Math.min(600, smooth(FT.cy, t) - 330));
  return (
    <div style={{ position: "absolute", left: 0, top: 1150, width: 1080, height: 770, overflow: "hidden", background: "#000" }}>
      <OffthreadVideo src={staticFile(BASE)} muted style={{ position: "absolute", left: 0, top: -off, width: 1080, height: 1920, filter: "brightness(0.92) saturate(1.05)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 120, background: "linear-gradient(#000, rgba(0,0,0,0))" }} />
    </div>
  );
};
const Shot: React.FC<{ s: Seg }> = ({ s }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 9], [0, 1], { ...clamp, easing: out });
  const zoom = interpolate(frame, [0, f(s.b - s.a)], [1, 1.04], clamp);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1150, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, opacity: p, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined, transform: `translateY(70px) scale(${zoom})`, transformOrigin: "50% 40%" }}>
        <s.C a={s.a} />
      </div>
    </div>
  );
};

const chunks = chunkWords(D.words.filter((w) => !(w.s >= 21.9 && w.s < 23.2)), 5, 30);
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= 76.3) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const text = c.words.map((w) => w.w).join(" ").replace(/[.!?,]$/, "").toLowerCase().replace(/\bai\b/g, "AI").replace(/\bclaude\b/g, "Claude").replace(/\bchatgpt\b/g, "ChatGPT").replace(/\bkalyan\b/g, "Kalyan");
  return <div style={{ position: "absolute", left: 60, right: 60, top: 1072, textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 44, color: "#fff", zIndex: 30, textShadow: "0 2px 12px rgba(0,0,0,0.8)" }}>{text}</div>;
};

export const Reel39b: React.FC = () => {
  const sfx: [number, string, number][] = [
    [0.95, "click", 0.06], [1.6, "whoosh", 0.03], [2.45, "whoosh", 0.03], [3.85, "glitch", 0.035], [4.85, "whoosh", 0.03],
    [9.1, "whoosh", 0.03], [12.2, "whoosh", 0.03], [18.6, "glitch", 0.035], [20.35, "whoosh", 0.03], [23.3, "swish", 0.03],
    [25.9, "whoosh", 0.03], [29.5, "pop", 0.04], [29.75, "pop", 0.04], [30.0, "pop", 0.04], [32.4, "whoosh", 0.03],
    [35.9, "whoosh", 0.03], [40.6, "whoosh", 0.03], [44.5, "ding", 0.035], [45.4, "ding", 0.035], [45.75, "whoosh", 0.03],
    [49.8, "whoosh", 0.03], [54.0, "whoosh", 0.03], [60.5, "whoosh", 0.03], [63.8, "swish", 0.03], [64.4, "whoosh", 0.03],
    [67.5, "whoosh", 0.03], [68.3, "click", 0.06], [69.6, "whoosh", 0.03], [72.95, "whoosh", 0.03], [76.3, "whoosh", 0.03], [78.9, "click", 0.06], [79.2, "notify", 0.04],
    [80.2, "whoosh", 0.03], [81.4, "click", 0.06],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Speaker />
      {SEGS.map((sg, i) => (
        <Sequence key={i} from={f(sg.a)} durationInFrames={Math.max(1, f(sg.b) - f(sg.a))} layout="none"><Shot s={sg} /></Sequence>
      ))}
      <Captions />
      <Sequence from={f(D.duration)} durationInFrames={f(OUTRO) + 2}><Outro /></Sequence>
      <Audio src={staticFile(BASE)} />
      <Music src="r/r39_music.mp3" total={END} base={0.06} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([tt, n, v], i) => <Sfx key={i} at={tt} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
