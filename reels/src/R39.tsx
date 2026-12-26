import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r39_words.json";
import face from "../public/r/r39_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 39: "One prompt, two websites: 3 skills that make Claude's sites look premium". Style: ref-dark-showcase.
   Pure black graphics y 0-1150, speaker below with a 120 px fade, lowercase captions on the black, numbered skill list,
   section titles, real browser windows. The two websites are our own demo pages (an "AI slop" page and the "Atelier Nord"
   gallery), recorded with Playwright; the statue is the Fluent 3D Moai emoji (MIT). Times = seconds on the 84.7 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r39_aroll.mp4";
const OUTRO = 2.6;
const END = D.duration + OUTRO;
export const R39_FRAMES = Math.ceil(END * FPS);
const B = (n: string) => staticFile(`b/r39/${n}`);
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
const Win: React.FC<{ x: number; y: number; w: number; h: number; at?: number; url?: string; children?: React.ReactNode; credit?: string; style?: React.CSSProperties }> = ({ x, y, w, h, at = 0, url = "", children, credit, style }) => {
  const frame = useCurrentFrame(); const p = rise(frame, at);
  return (
    <div style={{ position: "absolute", left: x, top: y + (1 - p) * 80, width: w, height: h, opacity: frame < at ? 0 : p, borderRadius: 14, overflow: "hidden", border: `1px solid ${LINE}`, background: "#0b0b0b", boxShadow: "0 40px 90px rgba(0,0,0,0.7)", ...style }}>
      <div style={{ height: 44, background: "#1a1a1a", display: "flex", alignItems: "center", gap: 9, padding: "0 16px" }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <span key={c} style={{ width: 13, height: 13, borderRadius: "50%", background: c }} />)}
        <span style={{ marginLeft: 16, flex: 1, height: 26, borderRadius: 8, background: "#0f0f0f", color: "#8a8a8a", fontFamily: INTER, fontSize: 16, display: "flex", alignItems: "center", paddingLeft: 12 }}>{url}</span>
      </div>
      <div style={{ position: "absolute", left: 0, top: 44, right: 0, bottom: 0, overflow: "hidden" }}>{children}</div>
      {credit && <div style={{ position: "absolute", right: 12, bottom: 8, fontFamily: INTER, fontSize: 18, color: "#666", background: "rgba(0,0,0,0.5)", padding: "2px 8px", borderRadius: 6 }}>{credit}</div>}
    </div>
  );
};
const Rec: React.FC<{ src: string; from?: number; fit?: "cover" | "contain" }> = ({ src, from = 0, fit = "cover" }) => (
  <OffthreadVideo src={B(src)} muted startFrom={Math.round(from * FPS)} style={{ width: "100%", height: "100%", objectFit: fit, objectPosition: "50% 0%" }} />
);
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
/* generic "AI slop" card wall */
const SlopWall: React.FC<{ at: number; dim?: number }> = ({ at, dim = 1 }) => {
  const frame = useCurrentFrame();
  const titles = ["Revolutionize", "Unlock Growth", "Seamless AI", "Get Started", "Innovate", "Elevate", "Transform", "Next-Gen", "Supercharge", "Empower", "Cutting-edge", "Boost"];
  return (
    <div style={{ position: "absolute", left: -120, top: 60, width: 1320, height: 1000, perspective: 1400, opacity: dim }}>
      <div style={{ position: "absolute", inset: 0, transform: "rotateX(35deg) rotateZ(-20deg)", display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 28, padding: 40 }}>
        {titles.map((t, i) => {
          const p = rise(frame, at + i * 2, 12);
          return (
            <div key={i} style={{ height: 210, borderRadius: 18, background: "radial-gradient(circle at 50% 0%, #7c3aed, #2e1065 70%)", border: "1px solid #4c1d95", padding: 20, boxSizing: "border-box", opacity: p, transform: `translateY(${(1 - p) * 60}px)` }}>
              <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: "#fff" }}>{t}</div>
              <div style={{ marginTop: 10, height: 10, width: "80%", borderRadius: 5, background: "#a78bfa55" }} />
              <div style={{ marginTop: 8, height: 10, width: "60%", borderRadius: 5, background: "#a78bfa55" }} />
              <div style={{ marginTop: 26, width: 130, height: 38, borderRadius: 19, background: "linear-gradient(90deg,#a855f7,#6366f1)" }} />
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------- beats ---------- */
const Hook: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  return (
    <>
      <Prompt at={0} y={120} text="Build a website for an art gallery" tAt={2} press={T(0.95)} />
      <Small at={T(1.0)} y={260}>one prompt</Small>
      <Win x={50} y={340} w={470} h={330} at={T(1.6)} url="artverse-ai.app"><Rec src="slop.mp4" from={0.5} /></Win>
      <Win x={560} y={340} w={470} h={330} at={T(1.8)} url="ateliernord.art"><Rec src="static.mp4" from={0.5} /></Win>
      <Small at={T(1.8)} y={700}>two websites</Small>
    </>
  );
};
const Ugly: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const wall = frame >= T(3.85);
  return (
    <>
      {!wall && <Win x={60} y={130} w={960} h={640} at={0} url="artverse-ai.app" credit="our demo · AI-made"><Rec src="slop.mp4" from={1} /></Win>}
      {wall && <><SlopWall at={T(3.85)} dim={0.3} /><Big at={T(3.9)} y={380} size={150} color="rgba(255,255,255,0.85)">AI slop</Big></>}
    </>
  );
};
const Premium: React.FC<BP> = ({ a }) => {
  const T = T0(a);
  return (
    <>
      <Win x={40} y={110} w={1000} h={700} at={0} url="ateliernord.art" credit="our demo · built with Claude + skills"><Rec src="anim.mp4" from={0.3} /></Win>
      <Small at={T(7.5)} y={840}>a proper premium website</Small>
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
      {frame >= T(16.2) && !slop && <div style={{ position: "absolute", left: 0, right: 0, top: 820, display: "flex", justifyContent: "center", gap: 18, opacity: fade(frame, T(16.2)) }}>
        {["#7c3aed", "#6366f1", "#a855f7", "#4c1d95"].map((c) => <span key={c} style={{ width: 70, height: 70, borderRadius: "50%", background: c, border: "3px solid #000" }} />)}
      </div>}
      {slop && <Big at={T(18.6)} y={380} size={150} color="rgba(255,255,255,0.85)">AI slop</Big>}
    </>
  );
};
const NotTool: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const skills = frame >= T(23.3);
  const Tile: React.FC<{ at: number; x: number; label: string; children: React.ReactNode }> = ({ at, x, label, children }) => {
    const p = rise(frame, at, 12);
    return (
      <div style={{ position: "absolute", left: x, top: 200 + (1 - p) * 40, width: 300, height: 300, borderRadius: 40, background: PANEL, border: `1px solid ${LINE}`, opacity: (frame < at ? 0 : p) * (skills ? 0.3 : 1), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18 }}>
        {children}<span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 40, color: "#fff" }}>{label}</span>
        <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: "#28C840" }}>fine ✓</span>
      </div>
    );
  };
  return (
    <>
      <Small at={0} y={100} size={34}>the problem is not…</Small>
      <Tile at={T(21.6)} x={170} label="Claude"><Img src={B("claude.svg")} style={{ width: 100, height: 100 }} /></Tile>
      <Tile at={T(22.5)} x={610} label="ChatGPT"><span style={{ fontSize: 90 }}>💬</span></Tile>
      {skills && <Big at={T(23.4)} y={600} size={100} serif>the right skills</Big>}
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
      <div style={{ position: "absolute", left: 470, top: 170, width: 140, height: 140, borderRadius: 36, background: PANEL, border: `1px solid ${LINE}`, display: "flex", alignItems: "center", justifyContent: "center", opacity: fade(frame, 0) }}><Img src={B("claude.svg")} style={{ width: 84, height: 84 }} /></div>
      <svg style={{ position: "absolute", left: 0, top: 0 }} width={1080} height={1150}>
        {xs.map((x, i) => <path key={i} d={`M540 310 L540 390 L${x} 390 L${x} ${390 + 90 * draw}`} fill="none" stroke="#555" strokeWidth={3} strokeDasharray="10 9" opacity={draw} />)}
      </svg>
      {xs.map((x, i) => {
        const on = frame >= T(slots[i][1]); const p = rise(frame, T(slots[i][1]), 10);
        return (
          <div key={i} style={{ position: "absolute", left: x - 120, top: 490, width: 240, height: 240, borderRadius: 26, border: on ? `2px solid ${ORANGE}` : "2px dashed #555", background: on ? PANEL : "transparent", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, opacity: draw }}>
            {on ? <><span style={{ fontFamily: INTER, fontWeight: 400, fontSize: 40, color: DIM }}>{i + 1}</span><span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 38, color: "#fff", transform: `scale(${0.8 + 0.2 * p})` }}>{slots[i][0]}</span></> : <span style={{ fontSize: 70, color: "#555" }}>+</span>}
          </div>
        );
      })}
      <Small at={T(31.0)} y={800}>results straight away</Small>
    </>
  );
};
const Section: React.FC<BP & { n: number; word: string; prompt?: string; pAt?: number }> = ({ a, n, word, prompt, pAt }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const ghost = interpolate(frame, [0, 10], [0, 1], clamp);
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 240, textAlign: "center", fontFamily: INTER, fontWeight: 500, fontSize: 32, color: GREY, opacity: ghost }}>Skill {n}</div>
      <Big at={2} y={300} size={150}>{word}</Big>
      {prompt && pAt && <Prompt at={T(pAt)} y={560} text={prompt} />}
    </>
  );
};
const Fonts: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const cols: [string, string][] = [["#F2EDE4", "paper"], ["#1B1A17", "ink"], ["#B4532A", "rust"], ["#5E6B4E", "olive"]];
  return (
    <>
      <Small at={0} y={90} size={34}>same request · same prompt</Small>
      <div style={{ position: "absolute", left: 120, top: 200, opacity: fade(frame, T(38.6)) }}>
        <div style={{ fontFamily: SERIF, fontSize: 260, color: "#F2EDE4", lineHeight: 1 }}>Aa <span style={{ fontStyle: "italic", color: "#B4532A" }}>Aa</span></div>
        <div style={{ fontFamily: MONO, fontSize: 26, color: GREY, marginTop: 10 }}>Instrument Serif · Inter · JetBrains Mono</div>
      </div>
      <div style={{ position: "absolute", left: 120, top: 620, display: "flex", gap: 34 }}>
        {cols.map(([c, l], i) => {
          const p = rise(frame, T(39.3 + i * 0.12), 10);
          return <div key={c} style={{ textAlign: "center", opacity: frame < T(39.3 + i * 0.12) ? 0 : p, transform: `scale(${0.6 + 0.4 * p})` }}><div style={{ width: 120, height: 120, borderRadius: "50%", background: c, border: "1px solid #333" }} /><div style={{ marginTop: 10, fontFamily: INTER, fontSize: 24, color: GREY }}>{l}</div></div>;
        })}
      </div>
      <Small at={T(39.6)} y={800}>picked for your brand</Small>
    </>
  );
};
const Check: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  return (
    <>
      <Win x={40} y={170} w={720} h={500} at={0} url="ateliernord.art"><Rec src="static.mp4" from={1.5} /></Win>
      <div style={{ position: "absolute", left: 790, top: 140, width: 250, height: 540, borderRadius: 40, background: "#111", border: "10px solid #222", overflow: "hidden", opacity: fade(frame, T(44.0)), transform: `translateY(${(1 - rise(frame, T(44.0))) * 60}px)` }}>
        <OffthreadVideo src={B("mobile.mp4")} muted startFrom={30} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 0%" }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 760, display: "flex", justifyContent: "center", gap: 50, fontFamily: INTER, fontWeight: 600, fontSize: 44, color: "#fff" }}>
        <span style={{ opacity: fade(frame, T(44.5)) }}><span style={{ color: "#28C840" }}>✓</span> Desktop</span>
        <span style={{ opacity: fade(frame, T(45.4)) }}><span style={{ color: "#28C840" }}>✓</span> Phone</span>
      </div>
      <Small at={T(41.4)} y={100} size={30}>checks its own work before you see it</Small>
    </>
  );
};
const NoWow: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  return (
    <>
      <Win x={90} y={130} w={900} h={600} at={0} url="ateliernord.art" style={{ filter: frame >= T(48.4) ? "saturate(0.6)" : undefined }}><Rec src="static.mp4" from={0} /></Win>
      <Small at={T(47.3)} y={770} size={40}>beautiful… but no wow factor yet 😐</Small>
    </>
  );
};
const Scroll: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  /* recording order: statue turns (1.2-3.5 s), photos drift (4.5-6.5 s), words reveal (7.5-9.5 s); the voice says words, photos, statue */
  const part = frame >= T(58.8) ? 2 : frame >= T(57.0) ? 1 : 0;
  const from = [7.3, 4.6, 1.3][part];
  const start = [0, T(57.0), T(58.8)][part];
  const labels = ["words appear one by one", "photos move at different speeds", "the statue turns to you"];
  return (
    <>
      <Win x={40} y={120} w={1000} h={680} at={0} url="ateliernord.art" credit="our demo · Animator skill">
        <Sequence from={start} layout="none"><Rec src="anim.mp4" from={from} /></Sequence>
      </Win>
      <div key={part} style={{ position: "absolute", left: 0, right: 0, top: 830, textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 40, color: "#fff", opacity: fade(frame, start, 6) }}>{labels[part]}</div>
      <div style={{ position: "absolute", right: 70, top: 160, width: 10, height: 600, borderRadius: 5, background: "#222" }}><div style={{ width: 10, height: 120, borderRadius: 5, background: "#888", transform: `translateY(${((frame % 90) / 90) * 480}px)` }} /></div>
    </>
  );
};
const Time: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const no = frame >= T(63.8);
  return (
    <>
      <Small at={0} y={180} size={36}>“Kalyan, won't this take a lot of time?”</Small>
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", fontSize: 220, opacity: no ? 0.2 : fade(frame, T(61.6)), transform: `rotate(${no ? 0 : Math.sin(frame / 6) * 12}deg)` }}>⏳</div>
      {no && <Big at={T(63.8)} y={420} size={160} serif>actually, no.</Big>}
    </>
  );
};
const Library: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const names = ["Fade up", "Marquee", "Word reveal", "Parallax", "3D tilt", "Counter"];
  const picked = frame >= T(68.3); const fly = interpolate(frame, [T(69.6), T(70.4)], [0, 1], { ...clamp, easing: ease });
  const Prev: React.FC<{ i: number }> = ({ i }) => {
    const k = frame / 30;
    if (i === 0) return <div style={{ width: 90, height: 40, borderRadius: 8, background: "#fff", transform: `translateY(${20 - 20 * ((k % 1.2) / 1.2)}px)`, opacity: (k % 1.2) / 1.2 }} />;
    if (i === 1) return <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: "#fff", whiteSpace: "nowrap", transform: `translateX(${60 - ((frame * 3) % 200)}px)` }}>ART · ART · ART</div>;
    if (i === 2) return <div style={{ fontFamily: SERIF, fontSize: 40, color: "#fff" }}>{"Slow art".split(" ").map((w, j) => <span key={j} style={{ opacity: (k * 2) % 3 > j + 1 ? 1 : 0.15, marginRight: 8 }}>{w}</span>)}</div>;
    if (i === 3) return <div style={{ display: "flex", gap: 8 }}>{[0, 1, 2].map((j) => <span key={j} style={{ width: 34, height: 60, background: ["#B4532A", "#5E6B4E", "#2D4A6B"][j], transform: `translateY(${Math.sin(k * 2 + j) * 12 * (j + 1) / 2}px)` }} />)}</div>;
    if (i === 4) return <div style={{ width: 90, height: 70, borderRadius: 10, background: "#fff", transform: `perspective(300px) rotateY(${Math.sin(k * 2) * 30}deg)` }} />;
    return <div style={{ fontFamily: MONO, fontSize: 40, color: "#fff" }}>{Math.floor((k * 37) % 1000)}</div>;
  };
  return (
    <>
      <Small at={0} y={70} size={32}>ready-made animations</Small>
      {names.map((n, i) => {
        const x = 90 + (i % 3) * 310, y = 140 + Math.floor(i / 3) * 280; const sel = i === 2 && picked;
        const fx = sel ? interpolate(fly, [0, 1], [0, 540 - (x + 140)]) : 0; const fy = sel ? interpolate(fly, [0, 1], [0, 690 - y]) : 0;
        const p = rise(frame, i * 3, 12);
        return (
          <div key={n} style={{ position: "absolute", left: x, top: y, width: 280, height: 240, borderRadius: 22, background: PANEL, border: sel ? `2px solid ${ORANGE}` : `1px solid ${LINE}`, opacity: p * (picked && !sel ? 0.4 : 1), transform: `translate(${fx}px, ${fy}px) scale(${sel ? 1 - 0.4 * fly : 1})`, overflow: "hidden", zIndex: sel ? 5 : 1 }}>
            <div style={{ height: 170, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}><Prev i={i} /></div>
            <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: "#fff", textAlign: "center" }}>{n}</div>
          </div>
        );
      })}
      <Cursor keys={[[T(67.7), 900, 900], [T(68.25), 560, 300]]} clickAt={[T(68.3)]} />
      {frame >= T(69.5) && <Win x={260} y={680} w={560} h={250} at={T(69.5)} url="ateliernord.art"><Rec src="anim.mp4" from={7.6} /></Win>}
      <Small at={T(72.0)} y={940} size={32}>no building from scratch</Small>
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
  { a: 32.4, b: 35.9, C: (p) => <Section {...p} n={1} word="Designer" prompt="Build a website for an art gallery" pAt={34.0} /> },
  { a: 35.9, b: 40.6, C: Fonts },
  { a: 40.6, b: 45.75, C: Check },
  { a: 45.75, b: 49.8, C: NoWow },
  { a: 49.8, b: 54.0, C: (p) => <Section {...p} n={2} word="Animator" /> },
  { a: 54.0, b: 60.5, C: Scroll },
  { a: 60.5, b: 64.4, C: Time },
  { a: 64.4, b: 67.5, C: (p) => <Section {...p} n={3} word="Library" /> },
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

const chunks = chunkWords(D.words, 5, 30);
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= 76.3) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const text = c.words.map((w) => w.w).join(" ").replace(/[.!?,]$/, "").toLowerCase().replace(/\bai\b/g, "AI").replace(/\bclaude\b/g, "Claude").replace(/\bchatgpt\b/g, "ChatGPT").replace(/\bkalyan\b/g, "Kalyan");
  return <div style={{ position: "absolute", left: 60, right: 60, top: 1072, textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 44, color: "#fff", zIndex: 30, textShadow: "0 2px 12px rgba(0,0,0,0.8)" }}>{text}</div>;
};

export const Reel39: React.FC = () => {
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
