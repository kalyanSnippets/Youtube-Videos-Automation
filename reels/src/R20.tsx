import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r20_words.json";
import face from "../public/r/r20_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 20: Kimi Agent Swarm (AI with Kalyan). Style: dark tech keynote -- near-black stage with a hairline grid, one electric-violet
   accent, giant scrambling numbers, light sweeps, snap-to-grid motion; speaker in a minimal dark card with the head popping out.
   v2: real things only -- live GitHub repo pages, Chrome, Excel, VS Code, the real kimi.com page; photoreal AI clips. Facts re-checked 3 Dec 2026 on kimi.com/en/help/agent/agent-swarm: up to 300 sub-agents, 4,000+ tool calls, currently powered by Kimi K3.
   Times = seconds on the 45.2 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
const BASE = "r/r20fx_aroll.mp4";
const MATTE = "r/r20_matte.webm";
const OUTRO = 3.5;
const END = D.duration + OUTRO;
export const R20_FRAMES = Math.ceil(END * FPS);
const VIO = "#A78BFA"; const CREAM = "#07060B", INK = "#0B0814", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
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
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 30%, #1A1430 0%, #07060B 72%)" }}>
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(167,139,250,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(167,139,250,0.07) 1px, transparent 1px)", backgroundSize: "90px 90px", backgroundPosition: `0 ${frame * 0.3}px` }} />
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
/* ---------- beats: dark tech keynote, one violet accent (top area is 0..~990 in split shots) ---------- */
const useAbs = (a: number) => useCurrentFrame() / FPS + a;
const rnd = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
const PANEL = "rgba(20,16,32,0.92)", LINE = "rgba(167,139,250,0.28)", DIM = "#8A84A3", TXT = "#EDEAF7";
const Panel: React.FC<{ x: number; y: number; w: number; h: number; at?: number; glow?: boolean; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, w, h, at = 0, glow, children, style }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 8); if (frame < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 26, background: PANEL, border: `1.5px solid ${glow ? VIO : LINE}`, boxShadow: glow ? `0 0 60px ${VIO}55` : "0 30px 60px rgba(0,0,0,0.45)", opacity: Math.min(1, k * 1.5), transform: `scale(${0.94 + 0.06 * k})`, overflow: "hidden", ...style }}>{children}</div>;
};
const Label: React.FC<{ at: number; y: number; children: React.ReactNode; size?: number; color?: string }> = ({ at, y, children, size = 30, color = DIM }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  return <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: 4, textTransform: "uppercase", color, opacity: fadeIn(frame, at, 8) }}>{children}</div>;
};
/* light sweep across a big title */
const Sweep: React.FC<{ at: number; y: number; h: number }> = ({ at, y, h }) => {
  const frame = useCurrentFrame(); const u = (frame - at) / 18; if (u < 0 || u > 1) return null;
  return <div style={{ position: "absolute", top: y, height: h, left: -300 + u * 1700, width: 220, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.10), transparent)", transform: "skewX(-20deg)" }} />;
};

const SEGOE = "'Segoe UI', Inter, sans-serif";
const enter = (frame: number, at: number) => { const k = pop(frame, at, 9); return { opacity: Math.min(1, k * 1.5), transform: `translateY(${(1 - Math.min(1, k)) * 30}px) scale(${0.96 + 0.04 * k})` }; };
/* the 20 real open-source repos (live GitHub screenshots, 3 Dec 2026) */
const REPOS: [string, string, string][] = [
  ["Ollama", "ollama/ollama", "Run LLMs on your PC"], ["Jan", "janhq/jan", "Offline ChatGPT-style app"], ["GPT4All", "nomic-ai/gpt4all", "Local LLM chat app"],
  ["ComfyUI", "Comfy-Org/ComfyUI", "Node-based image generation"], ["Open WebUI", "open-webui/open-webui", "Self-hosted AI chat UI"], ["llama.cpp", "ggml-org/llama.cpp", "LLM inference in C/C++"],
  ["LocalAI", "mudler/LocalAI", "Local OpenAI-compatible API"], ["SD WebUI", "AUTOMATIC1111/stable-diffusion-webui", "Stable Diffusion web UI"], ["AnythingLLM", "Mintplex-Labs/anything-llm", "Chat with your documents"],
  ["textgen", "oobabooga/textgen", "Web UI for local LLMs"], ["Continue", "continuedev/continue", ""], ["Aider", "Aider-AI/aider", ""], ["OpenHands", "OpenHands/OpenHands", ""],
  ["Fooocus", "lllyasviel/Fooocus", ""], ["InvokeAI", "invoke-ai/InvokeAI", ""], ["Tabby", "TabbyML/tabby", ""], ["KoboldCpp", "LostRuins/koboldcpp", ""],
  ["whisper.cpp", "ggml-org/whisper.cpp", ""], ["MLC LLM", "mlc-ai/mlc-llm", ""], ["LobeHub", "lobehub/lobehub", ""],
];
const shot = (i: number) => staticFile(`b/r20/r${String(i % 20).padStart(2, "0")}.png`);
const GhFav = () => <svg width={16} height={16} viewBox="0 0 16 16"><path fill="#E8EAED" d="M8 0a8 8 0 0 0-2.5 15.6c.4 0 .5-.2.5-.4v-1.5c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.3.7.1-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.6 7.6 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.3.6.8.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 0z" /></svg>;
/* Chrome (dark) */
const Chrome: React.FC<{ x: number; y: number; w: number; h: number; url: React.ReactNode; tabs?: string[]; active?: number; at?: number; children?: React.ReactNode; glow?: boolean }> = ({ x, y, w, h, url, tabs = ["New Tab"], active = 0, at = 0, children, glow }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const tw = Math.min(210, (w - 150) / tabs.length);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 12, overflow: "hidden", background: "#202124", border: "1px solid #3C4043", boxShadow: glow ? `0 0 70px ${VIO}66, 0 30px 70px rgba(0,0,0,0.6)` : "0 30px 70px rgba(0,0,0,0.6)", ...enter(frame, at) }}>
      <div style={{ height: 44, display: "flex", alignItems: "flex-end", padding: "0 8px", fontFamily: SEGOE, fontSize: 15, color: "#E8EAED" }}>
        {tabs.map((t, i) => (
          <div key={i} style={{ width: tw, height: 36, flexShrink: 0, display: "flex", alignItems: "center", gap: 6, padding: tw > 40 ? "0 10px" : "0 0 0 6px", borderRadius: "9px 9px 0 0", background: i === active ? "#35363A" : "transparent", borderRight: i !== active && i + 1 !== active ? "1px solid #4A4C50" : undefined, overflow: "hidden", whiteSpace: "nowrap" }}>
            <GhFav />{tw > 70 && <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{t}</span>}
          </div>
        ))}
        <div style={{ padding: "0 10px 8px", fontSize: 22, color: "#9AA0A6" }}>+</div>
        <div style={{ marginLeft: "auto", paddingBottom: 8, color: "#9AA0A6", letterSpacing: 16, whiteSpace: "nowrap" }}>—☐✕</div>
      </div>
      <div style={{ height: 48, display: "flex", alignItems: "center", gap: 14, padding: "0 14px", background: "#35363A", fontFamily: SEGOE, color: "#9AA0A6", fontSize: 20 }}>
        <span>←</span><span>→</span><span>↻</span>
        <div style={{ flex: 1, height: 34, borderRadius: 17, background: "#202124", display: "flex", alignItems: "center", padding: "0 16px", gap: 10, fontSize: 18, color: "#E8EAED", whiteSpace: "nowrap", overflow: "hidden" }}><span style={{ fontSize: 14 }}>🔒</span>{url}</div>
        <span>⋮</span>
      </div>
      <div style={{ position: "relative", height: h - 92, overflow: "hidden", background: "#0D1117" }}>{children}</div>
    </div>
  );
};
const Page2: React.FC<{ i: number; w: number; h: number; scroll?: number }> = ({ i, w, h, scroll = 0 }) => <Img src={shot(i)} style={{ position: "absolute", left: 0, top: -scroll, width: w, height: (w * 800) / 1280 }} />;

const Hook: React.FC = () => { // full: "Up to 300 AI agents working on one task" -- a wall of real repo pages, one per agent
  const frame = useCurrentFrame(); const t = frame / FPS;
  const lock = 0.75; const scr = t < lock;
  const digits = scr ? [0, 1, 2].map((i) => Math.floor(rnd(frame * 3 + i) * 10)).join("") : "300";
  const cols = 6, cw = 180, ch = 113, n = Math.round(interpolate(t, [0.05, 1.6], [6, 102], clamp));
  const toTask = interpolate(t, [2.3, 2.9], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${1 - 0.25 * toTask})`, transformOrigin: "50% 64%", opacity: 1 - 0.5 * toTask }}>
        {Array.from({ length: n }, (_, i) => {
          const c = i % cols, r = Math.floor(i / cols); const k = pop(frame, i * 0.45, 6);
          return <div key={i} style={{ position: "absolute", left: c * cw, top: r * ch, width: cw - 6, height: ch - 6, borderRadius: 6, overflow: "hidden", border: "1px solid #30363D", opacity: 0.55 * Math.min(1, k * 1.5), transform: `scale(${0.8 + 0.2 * k})` }}><Img src={shot(i * 7)} style={{ width: cw - 6, height: ((cw - 6) * 800) / 1280 }} /></div>;
        })}
      </div>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 38%, rgba(7,6,11,0.92) 0%, rgba(7,6,11,0.55) 45%, rgba(7,6,11,0.2) 80%)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 450, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 340, letterSpacing: -16, color: scr ? "#5B5470" : "#fff", textShadow: scr ? undefined : `0 0 80px ${VIO}AA`, transform: `scale(${scr ? 1 : 1 + 0.06 * (1 - pop(frame, f(lock), 8))})` }}>{digits}</div>
      <Sweep at={f(lock)} y={470} h={340} />
      <Label at={f(1.0)} y={860} size={40} color={VIO}>AI agents</Label>
      <Row y={1170}><Pill at={f(2.25)} bg={VIO} color="#0B0814" size={46}>🎯 one task</Pill></Row>
    </Stage>
  );
};
const Ridic: React.FC = () => <Row y={210}><Pill at={L(3.5, 3.1)} bg="rgba(20,16,32,0.9)" color="#fff" size={52}>ridiculous? 🤯</Pill></Row>;

const Tiles: React.FC = () => { // "compare 20 open-source AI tools that run on Windows": Chrome fills with 20 real repo tabs
  const a = 4.75; const frame = useCurrentFrame();
  const shown = Math.max(1, Math.round(interpolate(frame, [L(6.86, a), L(8.0, a)], [1, 20], clamp)));
  const cur = shown - 1;
  return (
    <>
      {frame < L(6.5, a) && <Serif at={L(4.85, a)} y={300} size={92} color="#fff">think about this…</Serif>}
      {frame >= L(6.5, a) && (
        <Chrome x={40} y={60} w={1000} h={680} at={L(6.5, a)} tabs={REPOS.slice(0, shown).map((r) => r[1])} active={cur} url={<>github.com/<b>{REPOS[cur][1]}</b></>}>
          <Page2 i={cur} w={1000} h={588} />
          <div style={{ position: "absolute", right: 16, top: 12, padding: "8px 16px", borderRadius: 999, background: VIO, color: "#0B0814", fontFamily: INTER, fontWeight: 900, fontSize: 30 }}>{shown} / 20</div>
        </Chrome>
      )}
      <Row y={765}><Pill at={L(8.94, a)} bg="rgba(20,16,32,0.92)" color="#fff" size={30}>🪟 runs on Windows · open source</Pill></Row>
    </>
  );
};

/* Microsoft Excel (desktop) */
const XL_COLS: [string, number, number][] = [["Tool", 150, 9.4], ["GitHub link", 290, 9.86], ["What it does", 270, 10.54], ["Runs locally?", 135, 12.16], ["Hardware", 115, 13.32]];
const Excel: React.FC<{ x: number; y: number; w: number; h: number; t: number; at?: number; rows?: number; title?: string }> = ({ x, y, w, h, t, at = 0, rows = 10, title = "ai_tools_windows.xlsx" }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const cell = (r: number, c: number) => {
    const [, , ct] = XL_COLS[c]; const rt = ct + r * 0.07; if (t < rt) return "";
    const R = REPOS[r];
    return [R[0], `github.com/${R[1]}`, R[2], "✓ Yes", "checking…"][c];
  };
  const sel = XL_COLS.filter(([, , ct]) => t >= ct).length - 1;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 10, overflow: "hidden", background: "#fff", boxShadow: "0 30px 70px rgba(0,0,0,0.6)", fontFamily: SEGOE, ...enter(frame, at) }}>
      <div style={{ height: 40, background: "#217346", display: "flex", alignItems: "center", padding: "0 14px", color: "#fff", fontSize: 16 }}><b style={{ marginRight: 14 }}>X</b>AutoSave ● &nbsp;💾 ↶ ↷<span style={{ margin: "0 auto" }}>{title} - Excel</span><span style={{ letterSpacing: 14 }}>—☐✕</span></div>
      <div style={{ height: 34, background: "#F3F3F3", display: "flex", alignItems: "center", gap: 20, padding: "0 16px", fontSize: 15, color: "#333", borderBottom: "1px solid #DADADA" }}>{["File", "Home", "Insert", "Page Layout", "Formulas", "Data", "Review", "View"].map((m, i) => <span key={m} style={{ color: i === 1 ? "#217346" : undefined, fontWeight: i === 1 ? 700 : 400, borderBottom: i === 1 ? "3px solid #217346" : undefined, paddingBottom: 2 }}>{m}</span>)}</div>
      <div style={{ height: 34, display: "flex", alignItems: "center", borderBottom: "1px solid #DADADA", fontSize: 15, color: "#333" }}><div style={{ width: 90, borderRight: "1px solid #DADADA", padding: "0 10px" }}>{String.fromCharCode(65 + Math.max(0, sel))}1</div><span style={{ padding: "0 12px", color: "#777", fontStyle: "italic" }}>fx</span><span>{sel >= 0 ? XL_COLS[sel][0] : ""}</span></div>
      <div style={{ display: "flex", background: "#F3F3F3", borderBottom: "1px solid #DADADA", fontSize: 14, color: "#555" }}>
        <div style={{ width: 40 }} />{XL_COLS.map(([, cw], i) => <div key={i} style={{ width: cw, textAlign: "center", borderLeft: "1px solid #DADADA", padding: "3px 0", background: i === sel ? "#D2E8D6" : undefined }}>{String.fromCharCode(65 + i)}</div>)}
      </div>
      {Array.from({ length: rows + 1 }, (_, r) => (
        <div key={r} style={{ display: "flex", height: 40, borderBottom: "1px solid #E1E1E1", fontSize: 17, color: "#222" }}>
          <div style={{ width: 40, background: "#F3F3F3", color: "#555", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", borderRight: "1px solid #DADADA" }}>{r + 1}</div>
          {XL_COLS.map(([name, cw, ct], c) => {
            const head = r === 0; const v = head ? (t >= ct ? name : "") : cell(r - 1, c);
            const isSel = head && c === sel;
            return <div key={c} style={{ width: cw, borderLeft: "1px solid #E1E1E1", padding: "0 8px", display: "flex", alignItems: "center", whiteSpace: "nowrap", overflow: "hidden", fontWeight: head ? 700 : 400, background: head && v ? "#E2EFDA" : undefined, color: !head && c === 1 ? "#0563C1" : !head && c === 4 ? "#8A8A8A" : !head && c === 3 ? "#1E7B34" : undefined, textDecoration: !head && c === 1 ? "underline" : undefined, fontStyle: !head && c === 4 ? "italic" : undefined, outline: isSel ? "2.5px solid #217346" : undefined, outlineOffset: -2 }}>{v}</div>;
          })}
        </div>
      ))}
    </div>
  );
};
const Sheet: React.FC = () => { // the four columns he asks for, filled with real tools and real links
  const a = 9.4; const t = useAbs(a);
  return (
    <>
      <Excel x={40} y={60} w={1000} h={630} t={t} at={0} />
      <Row y={720}><Pill at={L(14.84, a)} bg={VIO} color="#0B0814">all in one spreadsheet</Pill></Row>
    </>
  );
};

const Tabs: React.FC = () => { // "doing that properly, that's a lot of tabs": the tab strip explodes
  const a = 15.3; const t = useAbs(a);
  const n = Math.round(interpolate(t, [15.4, 16.3], [20, 147], { ...clamp, easing: Easing.in(Easing.cubic) }));
  return (
    <>
      <Chrome x={40} y={60} w={1000} h={680} at={0} tabs={Array.from({ length: n }, (_, i) => REPOS[i % 20][1])} active={n - 1} url={<>github.com/<b>{REPOS[(n - 1) % 20][1]}</b></>}>
        <Page2 i={(n - 1) % 20} w={1000} h={588} />
      </Chrome>
      <Row y={765}><Pill at={0} bg="#E5484D" color="#fff" size={40}>🗂️ {n} tabs open</Pill></Row>
    </>
  );
};

const Page: React.FC = () => { // full: the real Kimi help page in a real browser frame
  const a = 17.7;
  return (
    <Stage>
      <Serif at={L(18.86, a)} y={110} size={100} color="#fff">Agent <span style={{ color: VIO }}>Swarm</span></Serif>
      <Sweep at={L(19.2, a)} y={110} h={110} />
      <Chrome x={110} y={270} w={860} h={1060} at={2} glow tabs={["Agent Swarm | Kimi Help"]} url={<>kimi.com/en/help/agent/<b>agent-swarm</b></>}>
        <div style={{ background: "#fff", width: 860, height: 968 }}><OffthreadVideo src={staticFile("b/r20/kimi_page.mp4")} muted startFrom={f(1.2)} style={{ width: 860, height: 1720, objectFit: "cover", objectPosition: "50% 0%" }} /></div>
      </Chrome>
      <Row y={1370}><Pill at={L(20.5, a)} bg={VIO} color="#0B0814" size={40}>⚡ powered by Kimi K3</Pill></Row>
      <Row y={1470}><Pill at={L(20.9, a)} bg="rgba(20,16,32,0.92)" color={DIM} size={26}>availability depends on your Kimi plan</Pill></Row>
    </Stage>
  );
};

/* a sub-agent working on one real repo page */
const Mini: React.FC<{ i: number; x: number; y: number; w: number; at: number; label?: string; prog?: number }> = ({ i, x, y, w, at, label, prog = 0 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 7);
  const h = (w * 800) / 1280;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, transform: `scale(${0.7 + 0.3 * k})`, opacity: Math.min(1, k * 1.5) }}>
      <div style={{ height: h + 18, borderRadius: 8, overflow: "hidden", border: `1.5px solid ${prog >= 1 ? "#3FB950" : LINE}`, background: "#202124" }}>
        <div style={{ height: 18, background: "#35363A", display: "flex", alignItems: "center", gap: 4, padding: "0 6px" }}>{["#5F6368", "#5F6368", "#5F6368"].map((c, j) => <div key={j} style={{ width: 6, height: 6, borderRadius: 9, background: c }} />)}</div>
        <Img src={shot(i)} style={{ width: w, height: h, display: "block" }} />
      </div>
      <div style={{ marginTop: 5, display: "flex", alignItems: "center", gap: 6, fontFamily: MONO, fontSize: 15, color: TXT }}>
        <span style={{ color: prog >= 1 ? "#3FB950" : VIO }}>{prog >= 1 ? "✓" : "●"}</span>{label ?? `sub-agent #${i + 1}`}
      </div>
      <div style={{ marginTop: 4, height: 5, borderRadius: 3, background: "rgba(255,255,255,0.1)" }}><div style={{ width: `${Math.min(1, prog) * 100}%`, height: "100%", borderRadius: 3, background: prog >= 1 ? "#3FB950" : VIO }} /></div>
    </div>
  );
};
const Swarm: React.FC = () => { // "coordinate up to 300 sub-agents working on different parts in parallel"
  const a = 21.2; const t = useAbs(a); const frame = useCurrentFrame();
  const n = Math.round(interpolate(t, [22.5, 24.0], [0, 300], { ...clamp, easing: Easing.out(Easing.cubic) }));
  return (
    <>
      <Row y={40}><Pill at={0} bg="rgba(20,16,32,0.92)" color="#fff" size={36}>🎯 one big job → sub-agents: <span style={{ color: VIO, display: "inline-block", minWidth: 70 }}>{n}</span></Pill></Row>
      {REPOS.map((_, i) => {
        const c = i % 5, r = Math.floor(i / 5); const at = L(22.5 + i * 0.06, a);
        const prog = interpolate(t, [22.8 + i * 0.06, 24.6 + rnd(i) * 1.2], [0, 1], clamp);
        return <Mini key={i} i={i} x={40 + c * 202} y={140 + r * 156} w={190} at={at} prog={prog} />;
      })}
      {t >= 24.1 && <div style={{ position: "absolute", right: 40, top: 762, fontFamily: MONO, fontSize: 22, color: DIM, opacity: fadeIn(frame, L(24.1, a)) }}>+ 280 more</div>}
    </>
  );
};

/* VS Code (Dark Modern), slimmed: an agents.yaml written by hand */
const Manual: React.FC = () => { // "you don't have to sit there creating every single worker yourself"
  const a = 26.1; const frame = useCurrentFrame(); const t = useAbs(a);
  const roles = ["find the GitHub link", "summarise what it does", "check if it runs locally", "find hardware needs"];
  const lines: React.ReactNode[] = [<><span style={{ color: "#569CD6" }}>agents</span>:</>];
  for (let i = 0; i < 40; i++) {
    lines.push(<>  - <span style={{ color: "#569CD6" }}>name</span>: <span style={{ color: "#CE9178" }}>worker_{i + 1}</span></>);
    lines.push(<>    <span style={{ color: "#569CD6" }}>role</span>: <span style={{ color: "#CE9178" }}>"{roles[i % 4]} for {REPOS[Math.floor(i / 2) % 20][0]}"</span></>);
    lines.push(<>    <span style={{ color: "#569CD6" }}>prompt</span>: <span style={{ color: "#6A9955" }}># TODO</span></>);
  }
  const shown = Math.round(interpolate(t, [26.2, 28.4], [4, lines.length], { ...clamp, easing: Easing.in(Easing.quad) }));
  const scroll = Math.max(0, shown - 13) * 36;
  const cross = interpolate(t, [28.45, 28.75], [0, 1], clamp);
  const worker = Math.ceil((shown - 1) / 3);
  return (
    <>
      <div style={{ position: "absolute", left: 40, top: 60, width: 1000, height: 640, borderRadius: 12, overflow: "hidden", background: "#1F1F1F", border: "1px solid #3C3C3C", boxShadow: "0 30px 70px rgba(0,0,0,0.6)", fontFamily: MONO, fontSize: 21, fontVariantLigatures: "none" }}>
        <div style={{ height: 40, background: "#181818", borderBottom: "1px solid #2B2B2B", display: "flex", alignItems: "center", padding: "0 14px", fontFamily: SEGOE, fontSize: 17, color: "#9D9D9D" }}><span style={{ color: "#3794FF", fontWeight: 900, marginRight: 16 }}>⟨⟩</span>File&nbsp;&nbsp;Edit&nbsp;&nbsp;Selection&nbsp;&nbsp;View<span style={{ margin: "0 auto", padding: "4px 60px", background: "#2A2A2A", border: "1px solid #3C3C3C", borderRadius: 6 }}>🔍 research-team</span><span style={{ letterSpacing: 18 }}>—☐✕</span></div>
        <div style={{ height: 40, display: "flex", background: "#181818", fontFamily: SEGOE, fontSize: 17 }}><div style={{ padding: "0 18px", display: "flex", alignItems: "center", gap: 8, color: "#fff", background: "#1F1F1F", borderTop: "2px solid #0078D4" }}><span style={{ color: "#CB171E", fontWeight: 900, fontSize: 13 }}>!</span>agents.yaml ●</div></div>
        <div style={{ position: "relative", height: 530, overflow: "hidden" }}>
          <div style={{ position: "absolute", top: 8 - scroll, left: 0, right: 0 }}>
            {lines.slice(0, shown).map((c, i) => <div key={i} style={{ display: "flex", height: 36, alignItems: "center", whiteSpace: "pre", color: "#D4D4D4" }}><div style={{ width: 64, textAlign: "right", paddingRight: 18, color: "#6E7681" }}>{i + 1}</div>{c}</div>)}
          </div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 30, background: "#181818", borderTop: "1px solid #2B2B2B", display: "flex", alignItems: "center", fontFamily: SEGOE, fontSize: 16, color: "#9D9D9D" }}><div style={{ background: "#0078D4", color: "#fff", height: "100%", display: "flex", alignItems: "center", padding: "0 12px" }}>⟩⟨</div><span style={{ marginLeft: 14 }}>Ln {shown}, Col 1</span><span style={{ marginLeft: "auto", marginRight: 14 }}>YAML</span></div>
      </div>
      <div style={{ position: "absolute", right: 60, top: 120, padding: "10px 18px", borderRadius: 12, background: "rgba(20,16,32,0.92)", border: `1.5px solid ${LINE}`, fontFamily: MONO, fontSize: 28, color: "#fff" }}>workers: <span style={{ color: "#E5484D" }}>{Math.max(1, worker)}</span> / 300</div>
      {cross > 0 && <svg style={{ position: "absolute", left: 40, top: 60 }} width={1000} height={640}><line x1={80} y1={60} x2={80 + 840 * cross} y2={60 + 520 * cross} stroke="#E5484D" strokeWidth={22} strokeLinecap="round" /><line x1={920} y1={60} x2={920 - 840 * cross} y2={60 + 520 * cross} stroke="#E5484D" strokeWidth={22} strokeLinecap="round" /></svg>}
      <Row y={730}><Pill at={L(28.5, a)} bg="rgba(20,16,32,0.92)" color="#fff">no manual setup needed</Pill></Row>
    </>
  );
};

const PROMPT = "Compare 20 open-source AI tools that run on Windows: GitHub link, what it does, runs locally?, hardware. Put it all in one spreadsheet.";
const Goal: React.FC = () => { // "you just describe the goal… divide the research and bring the results together"
  const a = 29.1; const frame = useCurrentFrame(); const t = useAbs(a);
  const S = 0.78; // kimi.com home screenshot (1920x1200) scale
  const sent = t >= 31.4;
  const up = interpolate(t, [31.4, 31.9], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const merge = interpolate(t, [32.8, 33.3], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1000, transform: `translateY(${-up * 40}px) scale(${1 - up * 0.42})`, transformOrigin: "50% 0%" }}>
        <Chrome x={40} y={60} w={1000} h={560} at={0} glow={!sent} tabs={["Kimi"]} url={<>kimi.com</>}>
          <Img src={staticFile("b/r20/kimi_home.png")} style={{ position: "absolute", left: -381, top: -234, width: 1920 * S, height: 1200 * S }} />
          <div style={{ position: "absolute", left: 62, top: 140, width: 870, minHeight: 44, background: "#1F1F1F", fontFamily: INTER, fontSize: 21, lineHeight: 1.35, color: "#fff" }}>
            {t >= 29.6 && <Typewriter text={PROMPT} delay={L(29.6, a)} cps={72} caret={!sent} caretColor="#fff" />}
          </div>
          {sent && t < 31.6 && <div style={{ position: "absolute", left: 857, top: 196, width: 40, height: 40, borderRadius: 99, background: "#fff", opacity: 0.6 }} />}
        </Chrome>
      </div>
      {t >= 31.5 && t < 33.3 && REPOS.slice(0, 10).map((r, i) => {
        const c = i % 5, row = Math.floor(i / 5);
        const x = 40 + c * 202, y = 380 + row * 175;
        return <div key={i} style={{ position: "absolute", left: 0, top: 0, transform: `translate(${(540 - x - 95) * merge}px, ${(560 - y) * merge}px) scale(${1 - merge * 0.7})`, opacity: 1 - merge }}><Mini i={i} x={x} y={y} w={190} at={L(31.5 + i * 0.05, a)} label={r[0]} prog={interpolate(t, [31.8, 32.7 + rnd(i) * 0.4], [0, 1], clamp)} /></div>;
      })}
      {t >= 33.1 && <div style={{ position: "absolute", left: 0, top: 0, transform: "scale(0.62)", transformOrigin: "540px 300px" }}><Excel x={40} y={300} w={1000} h={630} t={99} at={L(33.1, a)} /></div>}
      <Row y={740}><Pill at={L(33.1, a)} bg={VIO} color="#0B0814">results merged into one sheet</Pill></Row>
    </>
  );
};
const CheckSrc: React.FC = () => <Row y={210}><Pill at={L(35.9, 34.3)} bg="rgba(20,16,32,0.92)" color="#fff" size={50}>🔗 check the source links</Pill></Row>;

const FollowBtn: React.FC<{ tap: number; size?: number }> = ({ tap, size = 60 }) => {
  const frame = useCurrentFrame(); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      <div style={{ display: "inline-flex", transform: `scale(${press})` }}>
        <div style={{ padding: `${size * 0.35}px ${size * 0.9}px`, borderRadius: 999, background: on ? "#14101F" : VIO, color: on ? VIO : "#0B0814", fontFamily: INTER, fontWeight: 900, fontSize: size, boxShadow: `0 0 34px ${VIO}66`, border: `3px solid ${VIO}` }}>{on ? "✓ Following" : "Follow"}</div>
      </div>
      <div style={{ position: "absolute", right: -40, top: interpolate(frame, [0, tap], [120, 30], clamp), fontSize: size * 1.1, opacity: frame < tap + 20 ? 1 : 0 }}>👆</div>
    </>
  );
};
const Follow: React.FC = () => {
  const a = 41.4;
  return (
    <>
      <Serif at={2} y={90} size={96} color="#fff">AI with Kalyan</Serif>
      <Row y={260}><div style={{ position: "relative" }}><FollowBtn tap={L(41.9, a)} /></div></Row>
      <Serif at={L(42.8, a)} y={480} size={58} color={VIO}>practical ways to use AI agents</Serif>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 14, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={500}><Pill at={2} bg="rgba(20,16,32,0.92)" color={VIO}>⚡ AI WITH KALYAN</Pill></Row>
        <Serif at={6} y={600} size={100} color="#fff">Kimi Agent <span style={{ color: VIO }}>Swarm</span></Serif>
        <Row y={780}><Pill at={10} bg={VIO} color="#0B0814" size={44}>💬 comment KIMI</Pill></Row>
        <Row y={890}><div style={{ position: "relative" }}><FollowBtn tap={f(1.2)} size={52} /></div></Row>
        <Row y={1050}><Pill at={16} bg="rgba(20,16,32,0.92)" color={TXT} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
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
const CUTS: Cut[] = [ // one stock meme moment
  { a: 4.0, b: 4.75, src: "b/r20/mx43832.mp4", from: 0.2, land: true },
];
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
const OPEN_END = 0; // the AI shot now lands on the "tokens wasted" line, not the opening
type AiClip = { a: number; b: number; src: string; from: number; tag?: string };
const AI: AiClip[] = [ // v2 photoreal: 28 + 12 + 12 = 52 credits
  { a: 16.3, b: 17.95, src: "b/r20/ai_tabs2.mp4", from: 2.2, tag: "🗂️ a LOT of tabs" },
  { a: 24.9, b: 26.1, src: "b/r20/ai_wall2.mp4", from: 2.6, tag: "⚡ all working in parallel" },
  { a: 34.3, b: 35.8, src: "b/r20/ai_link2.mp4", from: 0, tag: "🔗 check the sources" },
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
  { a: 0, b: 3.1, kind: "full", C: Hook },
  { a: 3.1, b: 4.75, kind: "face", C: Ridic },
  { a: 4.75, b: 9.4, kind: "split", C: Tiles },
  { a: 9.4, b: 15.3, kind: "split", C: Sheet },
  { a: 15.3, b: 17.7, kind: "split", C: Tabs },
  { a: 17.7, b: 21.2, kind: "full", C: Page },
  { a: 21.2, b: 26.1, kind: "split", C: Swarm },
  { a: 26.1, b: 29.1, kind: "split", C: Manual },
  { a: 29.1, b: 34.3, kind: "split", C: Goal },
  { a: 34.3, b: 37.7, kind: "face", C: CheckSrc },
  { a: 37.7, b: 41.4, kind: "face" },
  { a: 41.4, b: D.duration, kind: "split", C: Follow },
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
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", boxShadow: "0 0 60px rgba(167,139,250,0.25)", border: "1.5px solid rgba(167,139,250,0.5)", background: "#000" }}>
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
  const k = 1;
  const z = prev && prev.kind === s.kind ? 1 : interpolate(frame, [0, 8], [1.04, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const off = f(s.a);
  return (
    <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
      {s.kind === "split" ? <SplitShot offset={off}>{s.C && <s.C />}</SplitShot> : s.kind === "full" ? (s.C ? <s.C /> : null) : s.C ? <s.C /> : null}
    </AbsoluteFill>
  );
};

/* captions: bold white word chunks over the chest (face/split), a black pill on full graphics */
const chunks = chunkWords(D.words, 3, 16);
const KEY = /^(300|Kimi|KIMI|Agent|Swarm|K3|spreadsheet|GitHub|tabs|sub|goal|parallel|source|ridiculous)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 37.75 && t < 41.4) || t >= D.duration) return null;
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

export const Reel20: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    [0.05, "blip", 0.1], [0.75, "impact", 0.08], [1.0, "swish", 0.06], [2.25, "pop", 0.1], [2.5, "whoosh", 0.05], [3.1, "swish", 0.06],
    [3.5, "pop", 0.1], [4.0, "whoosh", 0.06], [4.85, "swish", 0.06], [6.5, "ding", 0.07], [6.9, "click", 0.06], [7.4, "click", 0.06], [8.94, "pop", 0.1],
    [9.86, "click", 0.1], [10.54, "click", 0.1], [12.16, "click", 0.1], [13.32, "click", 0.1], [14.84, "ding", 0.08], [15.4, "typing", 0.1],
    [16.3, "impact", 0.08], [17.7, "swish", 0.07], [19.2, "ding", 0.08], [20.5, "pop", 0.1], [22.4, "uplink", 0.08], [24.6, "blip", 0.08],
    [24.9, "whoosh", 0.06], [26.2, "typing", 0.12],
    [28.45, "glitch", 0.08], [29.6, "typing", 0.12], [31.5, "signal", 0.07], [33.1, "ding", 0.08], [34.3, "whoosh", 0.06], [35.9, "pop", 0.1],
    [41.9, "pop", 0.12], [D.duration + 1.2, "8bit_levelup", 0.08],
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
      <Music src="r/r20_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};