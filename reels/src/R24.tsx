import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r24_words.json";
import face from "../public/r/r24_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 24: "AI-built websites all look the same" (5 GitHub design tools). Cream pop-out house style (see R17).
   Both websites are real pages built for this reel (scratchpad r24/site): a generic "AI landing page" and a made-up
   Sydney cafe built with the Impeccable + Taste Skill guidance, recorded frame by frame with Playwright so the footage
   is perfectly smooth. The feedback loop is real too: Playwright opened the first draft at phone size, took the
   screenshots, and the fixed version is the shipped page.
   Facts checked 6 Dec 2026 on GitHub: pbakaus/impeccable 122.7k stars (Apache-2.0), emilkowalski/skills 63.1k (MIT),
   Leonxlnx/taste-skill 126.1k (MIT), figma/mcp-server-guide 2.5k (Figma's MCP server guide), microsoft/playwright-mcp 40.6k (Apache-2.0).
   Every scene uses ABSOLUTE time (seconds on the 49.69 s cut): at={T(word time)} so graphics land on the word. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r24_aroll.mp4";
const MATTE = "r/r24_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R24_FRAMES = Math.ceil(END * FPS);
const CREAM = "#F1EDE5", INK = "#16181D", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949", PURPLE = "#8B5CF6";
const SERIF = "'Playfair Display', serif";
const T = (s: number) => Math.round(s * FPS); // seconds on the cut -> absolute frame
const backE = Easing.out(Easing.back(1.6));
const outE = Easing.out(Easing.cubic);
const pop = (frame: number, at: number, d = 8) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const lin = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], { ...clamp, easing: outE });
const B = (p: string) => staticFile(`b/r24/${p}`);

/* ---------- speaker placement (same as R17) ---------- */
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
const Stage: React.FC<{ children?: React.ReactNode; bg?: string }> = ({ children, bg = CREAM }) => (
  <AbsoluteFill style={{ background: bg }}>
    <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(22,24,29,0.09) 1.6px, transparent 1.6px)", backgroundSize: "36px 36px", backgroundPosition: "18px 18px" }} />
    {children}
  </AbsoluteFill>
);
const Pop: React.FC<{ at: number; x: number; y: number; w?: number; h?: number; children?: React.ReactNode; rot?: number; from?: "up" | "left" | "right" | "scale"; style?: React.CSSProperties; until?: number }> = ({ at, x, y, w, h, children, rot = 0, from = "scale", style, until }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const k = pop(frame, at, 9); const o = until ? interpolate(frame, [until, until + 6], [1, 0], clamp) : 1; if (o <= 0) return null;
  const dx = from === "left" ? (1 - k) * -260 : from === "right" ? (1 - k) * 260 : 0, dy = from === "up" ? (1 - k) * 140 : 0;
  const sc = from === "scale" ? 0.6 + 0.4 * k : 1;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: `translate(${dx}px,${dy}px) scale(${sc}) rotate(${rot}deg)`, opacity: Math.min(1, k * 1.6) * o, ...style }}>{children}</div>;
};
const Serif: React.FC<{ at: number; y: number; size?: number; color?: string; children: React.ReactNode; until?: number }> = ({ at, y, size = 120, color = INK, children, until }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 9);
  const o = until ? interpolate(frame, [until, until + 6], [1, 0], clamp) : 1;
  return <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: size, lineHeight: 1.0, letterSpacing: -2, color, opacity: Math.min(1, k * 1.4) * o, transform: `translateY(${(1 - k) * 30}px) scale(${0.9 + 0.1 * k})`, textShadow: color === "#fff" ? "0 6px 24px rgba(0,0,0,0.45)" : undefined }}>{children}</div>;
};
const Pill: React.FC<{ at: number; bg?: string; color?: string; children: React.ReactNode; size?: number }> = ({ at, bg = INK, color = "#fff", children, size = 34 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at);
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 24px", borderRadius: 999, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, whiteSpace: "nowrap", boxShadow: "0 10px 24px rgba(40,30,20,0.18)", transform: `scale(${0.8 + 0.2 * k})`, opacity: Math.min(1, k * 1.5) }}>{children}</div>;
};
const Row: React.FC<{ y: number; children: React.ReactNode; gap?: number }> = ({ y, children, gap = 16 }) => <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", gap }}>{children}</div>;
const MacBar: React.FC<{ title: string; dark?: boolean; h?: number }> = ({ title, dark, h = 50 }) => (
  <div style={{ height: h, display: "flex", alignItems: "center", gap: 10, padding: "0 20px", background: dark ? "#1E2027" : "#ECE8E1", borderBottom: `1px solid ${dark ? "#2A2D35" : "#DCD6CC"}` }}>
    {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 15, height: 15, borderRadius: 99, background: c }} />)}
    <div style={{ marginLeft: 14, flex: 1, height: 30, borderRadius: 8, background: dark ? "#2A2D35" : "#fff", display: "flex", alignItems: "center", padding: "0 14px", fontFamily: INTER, fontWeight: 600, fontSize: 19, color: dark ? "#8C919C" : "#5B5F68" }}>{title}</div>
  </div>
);
/* a video that starts on an absolute second (OffthreadVideo inside an absolute-time scene would otherwise start at 0) */
const Clip: React.FC<{ at: number; src: string; style?: React.CSSProperties }> = ({ at, src, style }) => (
  <Sequence from={T(at)} layout="none"><OffthreadVideo src={B(src)} muted style={style} /></Sequence>
);
/* hand-drawn red circle / arrow, drawn on over 8 frames */
const Scribble: React.FC<{ at: number; kind?: "circle" | "arrow" | "strike"; x: number; y: number; w: number; h: number; rot?: number; color?: string }> = ({ at, kind = "circle", x, y, w, h, rot = 0, color = RED }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = lin(frame, at, at + 8);
  const d = kind === "circle"
    ? `M ${w * 0.5} 6 C ${w * 0.97} 2, ${w - 2} ${h * 0.8}, ${w * 0.55} ${h - 4} C ${w * 0.08} ${h}, 2 ${h * 0.3}, ${w * 0.35} 8 C ${w * 0.5} 2, ${w * 0.62} 6, ${w * 0.7} 14`
    : kind === "strike" ? `M 0 ${h * 0.6} C ${w * 0.3} ${h * 0.4}, ${w * 0.7} ${h * 0.55}, ${w} ${h * 0.35}`
    : `M 10 10 C ${w * 0.3} ${h * 0.1}, ${w * 0.75} ${h * 0.35}, ${w - 20} ${h - 30} M ${w - 20} ${h - 30} L ${w - 70} ${h - 46} M ${w - 20} ${h - 30} L ${w - 36} ${h - 86}`;
  return <svg style={{ position: "absolute", left: x, top: y, transform: `rotate(${rot}deg)`, overflow: "visible" }} width={w} height={h}><path d={d} fill="none" stroke={color} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} style={{ filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.3))" }} /></svg>;
};
/* phone: CSS body with a 390x844 screen (scaled), slight 3D tilt */
const PW = 390, PH = 844;
const Phone: React.FC<{ x: number; y: number; s: number; children: React.ReactNode; tilt?: number }> = ({ x, y, s, children, tilt = 0 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: (PW + 28) * s, height: (PH + 28) * s, perspective: 2400 }}>
    <div style={{ width: "100%", height: "100%", borderRadius: 64 * s, background: "#111", padding: 14 * s, boxShadow: "0 50px 90px rgba(40,30,20,0.35), 0 0 0 3px #2B2B2E inset", transform: `rotateY(${tilt}deg)` }}>
      <div style={{ position: "relative", width: PW * s, height: PH * s, borderRadius: 50 * s, overflow: "hidden", background: "#fff" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: PW, height: PH, transform: `scale(${s})`, transformOrigin: "0 0" }}>{children}</div>
        <div style={{ position: "absolute", left: "50%", top: 10 * s, width: 110 * s, height: 30 * s, marginLeft: -55 * s, borderRadius: 99, background: "#000" }} />
      </div>
    </div>
  </div>
);
const Shot: React.FC<{ src: string; style?: React.CSSProperties }> = ({ src, style }) => <Img src={B(src)} style={{ position: "absolute", left: 0, top: 0, width: PW, height: PH, ...style }} />;
/* real GitHub page (cropped header) in a browser frame + a live star counter */
const GH: React.FC<{ at: number; x: number; y: number; w: number; name: string; repo: string; stars: number; until?: number; from?: "left" | "right" | "up" | "scale" }> = ({ at, x, y, w, name, repo, stars, until, from = "right" }) => {
  const frame = useCurrentFrame(); const h = w * 820 / 2560;
  const n = interpolate(frame, [at + 4, at + 22], [0, stars], { ...clamp, easing: outE });
  return (
    <Pop at={at} x={x} y={y} from={from} until={until}>
      <div style={{ width: w, borderRadius: 22, overflow: "hidden", background: "#fff", boxShadow: "0 24px 50px rgba(40,30,20,0.18), 0 4px 10px rgba(40,30,20,0.08)" }}>
        <MacBar title={`github.com/${repo}`} />
        <Img src={B(`gh_${name}_c.jpg`)} style={{ width: w, height: h, display: "block" }} />
      </div>
      <div style={{ position: "absolute", right: -14, top: -22, padding: "10px 20px", borderRadius: 999, background: GOLD, color: INK, fontFamily: INTER, fontWeight: 900, fontSize: 34, boxShadow: "0 10px 24px rgba(40,30,20,0.25)", fontVariantNumeric: "tabular-nums" }}>⭐ {n >= 1000 ? `${(n / 1000).toFixed(1)}k` : Math.round(n)}</div>
    </Pop>
  );
};

/* ---------- scenes (absolute time) ---------- */
// 0–1.9 face: "I can usually spot an AI-built website…"
const Open: React.FC = () => <Row y={230}><Pill at={T(1.2)} bg={INK} color={GOLD} size={44}>🕵️ AI-built website?</Pill></Row>;

// 1.9–7.15 split: the generic AI page, each cliché circled on its word
const Slop: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  // camera inside the browser: wide -> cards -> button
  const z = interpolate(t, [1.9, 4.6, 4.95, 5.85, 6.2, 7.15], [1, 1, 1.45, 1.45, 1.8, 1.9], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const cx = interpolate(t, [4.6, 4.95, 5.85, 6.2], [720, 400, 400, 720], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const cy = interpolate(t, [4.6, 4.95, 5.85, 6.2], [450, 560, 560, 630], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const W = 1000, H = W * 900 / 1440, s = W / 1440;
  const sw = interpolate(frame, [T(2.54), T(3.3)], [0, 1], clamp); const swOn = frame >= T(2.5) && frame < T(3.75);
  return (
    <>
      <Pop at={T(1.9)} x={40} y={60} from="up">
        <div style={{ width: W, borderRadius: 22, overflow: "hidden", boxShadow: "0 30px 60px rgba(40,30,20,0.25)", background: "#000" }}>
          <MacBar title="nexora.ai" />
          <div style={{ position: "relative", width: W, height: H, overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: 1440, height: 900, transformOrigin: "0 0", transform: `scale(${s}) translate(720px, 450px) scale(${z}) translate(${-cx}px, ${-cy}px)` }}>
              <Clip at={1.9} src="slop.mp4" style={{ width: 1440, height: 900 }} />
            </div>
            {frame >= T(3.52) && frame < T(4.6) && <AbsoluteFill style={{ boxShadow: `inset 0 0 0 ${10 * lin(frame, T(3.52), T(3.62))}px ${RED}` }} />}
          </div>
        </div>
      </Pop>
      {/* clichés circled on the word */}
      {frame < T(5.85) && <Scribble at={T(4.98)} x={170} y={405} w={340} h={200} rot={-4} />}
      <Scribble at={T(6.24)} x={350} y={350} w={380} h={160} rot={2} />
      {/* 3-second stopwatch slam */}
      {swOn && <div style={{ position: "absolute", left: 700, top: 20, width: 300, height: 300, transform: `scale(${0.7 + 0.3 * pop(frame, T(2.5), 7)}) rotate(${(1 - pop(frame, T(2.5), 7)) * -20}deg)`, opacity: interpolate(frame, [T(3.6), T(3.75)], [1, 0], clamp) }}>
        <svg width={300} height={300} style={{ position: "absolute", filter: "drop-shadow(0 14px 24px rgba(0,0,0,0.3))" }}>
          <circle cx={150} cy={160} r={128} fill="#fff" stroke={INK} strokeWidth={14} />
          <rect x={130} y={6} width={40} height={26} rx={6} fill={INK} />
          <circle cx={150} cy={160} r={104} fill="none" stroke={OR} strokeWidth={22} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - sw} transform="rotate(-90 150 160)" />
        </svg>
        <div style={{ position: "absolute", left: 0, right: 0, top: 104, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 104, color: INK }}>3s</div>
      </div>}
      <Row y={760} gap={10}>
        <Pill at={T(3.52)} bg={PURPLE} size={28}>✗ purple gradient</Pill>
        <Pill at={T(4.68)} bg={INK} size={28}>✗ floating cards</Pill>
        <Pill at={T(5.96)} bg={RED} size={28}>✗ “Get Started”</Pill>
      </Row>
    </>
  );
};

// 8.8–10.28 full: a wall of identical sites
const Wall: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(8.8);
  const cols = 4, rows = 7, tw = 270, th = 270 * 900 / 1440;
  const order = (i: number) => { const r = Math.floor(i / cols), c = i % cols; return Math.abs(r - 3) + Math.abs(c - 1.5); };
  const zoom = interpolate(frame, [a, T(10.28)], [1.0, 1.12], clamp);
  return (
    <Stage bg="#0B0820">
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        {Array.from({ length: cols * rows }, (_, i) => {
          const at = a + Math.round(order(i) * 2.2); const k = pop(frame, at, 6); if (frame < at) return null;
          return <Img key={i} src={B("slop_still.png")} style={{ position: "absolute", left: (i % cols) * tw, top: 40 + Math.floor(i / cols) * (th + 12), width: tw - 10, height: th, borderRadius: 10, opacity: k, transform: `scale(${0.5 + 0.5 * k})` }} />;
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(11,8,32,0.2) 20%, rgba(11,8,32,0.75) 80%)" }} />
      <Pop at={T(9.4)} x={90} y={700} w={900} from="scale">
        <div style={{ padding: "34px 40px", borderRadius: 34, background: CREAM, textAlign: "center", boxShadow: "0 30px 70px rgba(0,0,0,0.5)", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 96, lineHeight: 1, color: INK }}>where's the <span style={{ color: OR }}>personality?</span></div>
      </Pop>
    </Stage>
  );
};

// 10.28–12.75 split: the prompt Claude gets, typed in sync
const PROMPT = "build a website for a tiny coffee shop in Sydney — warm colours, a proper menu, and a Find us button that works on your phone";
const Prompt: React.FC = () => {
  const frame = useCurrentFrame(); const n = Math.floor(interpolate(frame, [T(11.0), T(12.65)], [0, PROMPT.length], clamp));
  return (
    <>
      <Pop at={T(10.3)} x={60} y={90} from="up">
        <div style={{ width: 960, borderRadius: 24, overflow: "hidden", background: "#15171C", boxShadow: "0 30px 60px rgba(40,30,20,0.3)" }}>
          <MacBar title="claude — ~/wattle-and-crumb" dark />
          <div style={{ padding: "28px 34px 34px", fontFamily: MONO, fontSize: 36, lineHeight: 1.45, color: "#E8E6E1", minHeight: 400 }}>
            <span style={{ color: OR }}>✻ </span><span style={{ color: "#8C919C" }}>Welcome to Claude Code</span><br /><br />
            <span style={{ color: MINT }}>&gt; </span>{PROMPT.slice(0, n)}<span style={{ opacity: Math.floor(frame / 8) % 2 ? 1 : 0, color: GOLD }}>▍</span>
          </div>
        </div>
      </Pop>
      <Row y={640}><Pill at={T(11.5)} bg={OR} size={38}>☕ instead: a real brief</Pill></Row>
    </>
  );
};

// 12.75–19.3 full: the reveal. Purple wipes to the warm cafe site on a phone, every promise lands on its word
const SW = [["#F5EBDC", "cream"], ["#C2502A", "clay"], ["#E4A72E", "wattle"], ["#2A1810", "espresso"]];
const Reveal: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(12.75);
  const wipe = interpolate(frame, [a, a + 12], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const ps = 1.3, px = 540 - (PW + 28) * ps / 2;
  const rise = interpolate(frame, [a + 2, a + 16], [500, 0], { ...clamp, easing: backE });
  const tap = T(17.78); const tk = interpolate(frame, [tap, tap + 14], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Stage bg="#F6E7D3">
        <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, rgba(228,167,46,0.35), transparent 60%)" }} />
        <div style={{ position: "absolute", left: 0, top: rise }}>
          <Phone x={px} y={250} s={ps} tilt={interpolate(frame, [a, T(19.3)], [-8, 6], clamp)}>
            <Clip at={12.78} src="cafe.mp4" style={{ width: PW, height: PH }} />
            {frame >= tap - 2 && tk < 1 && <div style={{ position: "absolute", left: 195 - 40 * (1 + tk), top: 700 - 40 * (1 + tk), width: 80 * (1 + tk), height: 80 * (1 + tk), borderRadius: 999, border: `6px solid ${INK}`, opacity: 1 - tk }} />}
            {frame >= tap - 6 && frame < tap + 8 && <div style={{ position: "absolute", left: 172, top: 676, width: 48, height: 48, borderRadius: 99, background: "rgba(22,24,29,0.35)" }} />}
          </Phone>
        </div>
        <Row y={110}><Pill at={a + 10} bg={INK} color={GOLD} size={36}>☕ Wattle &amp; Crumb · a made-up café</Pill></Row>
        <Pop at={T(14.56)} x={850} y={300} from="right"><Pill at={T(14.56)} bg="#fff" color={INK} size={34}>📍 Sydney</Pill></Pop>
        {SW.map(([c, n], i) => (
          <Pop key={n} at={T(15.3) + i * 3} x={36} y={400 + i * 150} from="left">
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 110, height: 110, borderRadius: 28, background: c, boxShadow: "0 12px 26px rgba(40,30,20,0.25)", border: "4px solid #fff" }} />
              <div style={{ position: "absolute", left: 0, top: 116, width: 110, textAlign: "center", fontFamily: MONO, fontWeight: 700, fontSize: 18, color: INK }}>{n}</div>
            </div>
          </Pop>
        ))}
        <Pop at={T(15.3)} x={30} y={300} from="left"><Pill at={T(15.3)} bg={OR} size={34}>🎨 warm colours</Pill></Pop>
        <Pop at={T(16.46)} x={770} y={560} from="right"><Pill at={T(16.46)} bg={INK} size={34}>📜 proper menu</Pill></Pop>
        <Pop at={T(17.16)} x={850} y={860} from="right"><Pill at={T(17.16)} bg={GOLD} color={INK} size={34}>📍 Find us</Pill></Pop>
        <Row y={1420}><Pill at={T(18.42)} bg={MINT} size={40}>✅ works on your phone</Pill></Row>
      </Stage>
      {/* the purple page being wiped away */}
      {wipe < 1 && <AbsoluteFill style={{ clipPath: `circle(${(1 - wipe) * 140}% at 50% 50%)` }}><Img src={B("slop_still.png")} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>}
    </AbsoluteFill>
  );
};

// 19.3–23.25 split: "5 GitHub tools"
const DECK: [string, string, number][] = [["impeccable", "pbakaus/impeccable", 122700], ["emil", "emilkowalski/skills", 63100], ["taste", "Leonxlnx/taste-skill", 126100], ["figma", "figma/mcp-server-guide", 2500], ["playwright", "microsoft/playwright-mcp", 40600]];
const Five: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(19.84);
  return (
    <>
      {DECK.map(([n, r], i) => {
        const at = a + i * 4; if (frame < at) return null; const k = pop(frame, at, 8);
        const spread = interpolate(frame, [T(21.2), T(21.8)], [0, 1], { ...clamp, easing: outE });
        const rot = (i - 2) * 6 * spread, dx = (i - 2) * 120 * spread, dy = Math.abs(i - 2) * 26 * spread;
        return <div key={n} style={{ position: "absolute", left: 230 + dx, top: 300 + dy + (1 - k) * 400, width: 700, transform: `rotate(${rot}deg)`, transformOrigin: "50% 120%", opacity: Math.min(1, k * 1.5), borderRadius: 18, overflow: "hidden", background: "#fff", boxShadow: "0 20px 40px rgba(40,30,20,0.22)" }}>
          <MacBar title={`github.com/${r}`} h={42} /><Img src={B(`gh_${n}_c.jpg`)} style={{ width: 700, height: 700 * 820 / 2560, display: "block" }} />
        </div>;
      })}
      <Serif at={T(19.84)} y={70} size={150}><span style={{ color: OR }}>5</span> GitHub tools</Serif>
      <Row y={800}><Pill at={T(22.48)} bg={INK} color={GOLD} size={34}>🎯 closer to that café</Pill></Row>
    </>
  );
};

// 23.25–27.5 split: Impeccable + Emil Kowalski's skills -> layout, details, motion
const Chip: React.FC<{ at: number; children: React.ReactNode; bg?: string; wiggle?: boolean }> = ({ at, children, bg = "#fff", wiggle }) => {
  const frame = useCurrentFrame(); const w = wiggle && frame > at ? Math.sin((frame - at) / 2.2) * 6 * Math.max(0, 1 - (frame - at) / 24) : 0;
  return <div style={{ transform: `rotate(${w}deg)` }}><Pill at={at} bg={bg} color={bg === "#fff" ? INK : "#fff"} size={36}>{children}</Pill></div>;
};
const Duo: React.FC = () => (
  <>
    <GH at={T(23.32)} x={70} y={40} w={940} name="impeccable" repo="pbakaus/impeccable" stars={122700} from="left" />
    <GH at={T(24.1)} x={70} y={410} w={940} name="emil" repo="emilkowalski/skills" stars={63100} from="right" />
    <Row y={780} gap={14}>
      <Chip at={T(26.18)} bg={INK}>📐 layout</Chip>
      <Chip at={T(26.4)} bg={OR}>🔍 details</Chip>
      <Chip at={T(27.02)} bg={MINT} wiggle>✨ motion</Chip>
    </Row>
  </>
);
// 27.5–29.7 split: Taste Skill -> visual direction
const Taste: React.FC = () => (
  <>
    <GH at={T(27.58)} x={70} y={70} w={940} name="taste" repo="Leonxlnx/taste-skill" stars={126100} from="up" />
    <Serif at={T(28.64)} y={500} size={120}>visual <span style={{ color: OR }}>direction</span></Serif>
  </>
);
// 29.7–35.4 split: Figma MCP + Playwright MCP -> designs + inspect the page in a browser (scanning lens)
const Mcp: React.FC = () => {
  const frame = useCurrentFrame(); const sweep = interpolate(frame, [T(33.9), T(35.3)], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const inspect = frame >= T(33.8);
  return (
    <>
      <GH at={T(29.78)} x={70} y={40} w={940} name="figma" repo="figma/mcp-server-guide" stars={2500} from="left" until={T(33.8)} />
      <GH at={T(30.96)} x={70} y={410} w={940} name="playwright" repo="microsoft/playwright-mcp" stars={40600} from="right" until={T(33.8)} />
      <Row y={780}><Chip at={T(33.0)} bg={INK}>🎨 work from designs</Chip></Row>
      {inspect && <Pop at={T(33.84)} x={150} y={40} from="scale">
        <div style={{ width: 780, borderRadius: 22, overflow: "hidden", background: "#fff", boxShadow: "0 30px 60px rgba(40,30,20,0.25)" }}>
          <MacBar title="playwright · wattle-and-crumb · 390×844" />
          <div style={{ position: "relative", height: 640, overflow: "hidden", background: "#F5EBDC" }}>
            <Img src={B("loop_v2_top.jpg")} style={{ width: 780, display: "block" }} />
            <div style={{ position: "absolute", left: 40 + sweep * 520, top: 60 + Math.sin(sweep * 6) * 160 + 160, width: 180, height: 180, borderRadius: 999, border: `8px solid ${INK}`, background: "rgba(255,255,255,0.18)", boxShadow: "0 0 0 2000px rgba(22,24,29,0.12)" }} />
          </div>
        </div>
      </Pop>}
    </>
  );
};
// 35.4–37.0 face
const Best: React.FC = () => <Serif at={T(35.5)} y={230} size={100} color="#fff">the best bit 💡</Serif>;
// 37.0–38.65 split: don't just say "make it beautiful"
const Beautiful: React.FC = () => {
  const frame = useCurrentFrame(); const s = "make it beautiful ✨"; const n = Math.floor(interpolate(frame, [T(37.6), T(38.15)], [0, s.length], clamp));
  return (
    <>
      <Pop at={T(37.0)} x={90} y={220} from="up">
        <div style={{ width: 900, borderRadius: 24, overflow: "hidden", background: "#15171C", boxShadow: "0 30px 60px rgba(40,30,20,0.3)" }}>
          <MacBar title="claude" dark />
          <div style={{ padding: "40px 40px 46px", fontFamily: MONO, fontSize: 54, color: "#E8E6E1" }}><span style={{ color: MINT }}>&gt; </span>{s.slice(0, n)}</div>
        </div>
      </Pop>
      <Scribble at={T(38.2)} kind="strike" x={170} y={330} w={720} h={60} />
      <Row y={560}><Pill at={T(38.25)} bg={RED} size={40}>✗ too vague</Pill></Row>
    </>
  );
};
// 38.65–43.9 full: the real loop. open on mobile -> screenshot -> what's awkward -> fix
const Loop: React.FC = () => {
  const frame = useCurrentFrame(); const ps = 1.36, px = 540 - (PW + 28) * ps / 2, py = 300;
  const rise = interpolate(frame, [T(38.65), T(38.95)], [600, 0], { ...clamp, easing: backE });
  const flash = interpolate(frame, [T(40.0), T(40.0) + 2, T(40.0) + 10], [0, 1, 0], clamp);
  const fixed = lin(frame, T(41.94), T(42.3));
  const ring = interpolate(frame, [T(42.58), T(43.9)], [0, 1], clamp);
  const box = (at: number, x: number, y: number, w: number, h: number, label: string, ly: number) => frame >= at && fixed < 1 ? (
    <div style={{ opacity: 1 - fixed }}>
      <div style={{ position: "absolute", left: px + (14 + x) * ps, top: py + (14 + y) * ps, width: w * ps, height: h * ps, border: `6px solid ${RED}`, borderRadius: 12, transform: `scale(${0.9 + 0.1 * pop(frame, at, 6)})`, boxShadow: "0 0 0 3px #fff" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: ly }}><Row y={0}><Pill at={at} bg={RED} size={32}>{label}</Pill></Row></div>
    </div>) : null;
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: rise }}>
        <Phone x={px} y={py} s={ps}>
          <Shot src="loop_v1_top.jpg" />
          <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 ${(1 - fixed) * 100}% 0 0)` }}><Shot src="loop_v2_top.jpg" /></div>
        </Phone>
      </div>
      <Row y={140}><Pill at={T(38.92)} bg={INK} color={GOLD} size={36}>📱 open it on mobile</Pill></Row>
      {box(T(41.42), 0, 0, 390, 86, "crowded menu bar", 1520)}
      {box(T(41.62), 6, 345, 384, 190, "headline cut off", 1600)}
      {/* screenshot: flash, then a polaroid of the draft flies to the corner */}
      {frame >= T(40.0) && frame < T(41.94) && <Pop at={T(40.1)} x={770} y={600} rot={8} from="scale">
        <div style={{ width: 250, padding: "14px 14px 44px", background: "#fff", borderRadius: 10, boxShadow: "0 20px 40px rgba(40,30,20,0.3)" }}>
          <Img src={B("loop_v1_find.jpg")} style={{ width: 222, display: "block" }} />
          <div style={{ fontFamily: MONO, fontSize: 18, marginTop: 8, color: INK }}>screenshot.png</div>
          {frame >= T(41.8) && <div style={{ position: "absolute", left: 18, top: 14 + 222 * 1417 / 844 * 0.5 - 2, width: 70, height: 26, border: `4px solid ${RED}`, borderRadius: 6 }} />}
        </div>
      </Pop>}
      {frame >= T(41.8) && fixed < 1 && <Pop at={T(41.8)} x={720} y={1080} from="right"><Pill at={T(41.8)} bg={RED} size={30}>tiny Find us button</Pill></Pop>}
      <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
      {frame >= T(41.94) && <Row y={1520}><Pill at={T(42.0)} bg={MINT} size={40}>✅ fixed</Pill></Row>}
      {/* the loop ring */}
      {frame >= T(42.58) && <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <circle cx={540} cy={py + (PH + 28) * ps / 2} r={560} fill="none" stroke={OR} strokeWidth={14} strokeDasharray="40 26" strokeDashoffset={-frame * 3} opacity={Math.min(1, ring * 5)} />
      </svg>}
      {frame >= T(42.58) && ["📱 open", "📸 screenshot", "🧐 critique", "🔧 fix"].map((l, i) => {
        const ang = -Math.PI / 2 + (i / 4) * Math.PI * 2 + ring * 0.8; const cx = 540 + Math.cos(ang) * 440, cy = py + (PH + 28) * ps / 2 + Math.sin(ang) * 560;
        return <div key={l} style={{ position: "absolute", left: cx - 140, top: cy - 30, width: 280, display: "flex", justifyContent: "center" }}><Pill at={T(42.58) + i * 3} bg={INK} size={30}>{l}</Pill></div>;
      })}
      <Serif at={T(43.02)} y={40} size={92}>a real <span style={{ color: OR }}>feedback loop</span></Serif>
    </Stage>
  );
};
// 43.9–47.0 face: comment WEBSITE
const Cta: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(44.18); if (frame < a - 4) return null;
  const k = pop(frame, a - 4, 9); const word = "WEBSITE"; const n = Math.floor(interpolate(frame, [a + 4, a + 16], [0, word.length], clamp));
  const sent = frame >= a + 22;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 1180, transform: `translateY(${(1 - k) * 80}px) scale(${0.9 + 0.1 * k})`, opacity: Math.min(1, k * 1.5) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "26px 30px", borderRadius: 34, background: "#fff", boxShadow: "0 30px 60px rgba(0,0,0,0.35)" }}>
        <div style={{ width: 84, height: 84, borderRadius: 99, background: `linear-gradient(135deg, ${GOLD}, ${OR})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44 }}>💬</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: "#8A8F98" }}>Add a comment…</div>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, letterSpacing: 1 }}>{word.slice(0, n)}<span style={{ opacity: !sent && Math.floor(frame / 8) % 2 ? 1 : 0, color: OR }}>|</span></div>
        </div>
        <div style={{ padding: "18px 30px", borderRadius: 99, background: sent ? MINT : "#3B82F6", color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 34 }}>{sent ? "Sent ✓" : "Post"}</div>
      </div>
      {sent && <Row y={190}><Pill at={a + 22} bg={INK} color={GOLD} size={34}>📩 the 5 tools + the workflow</Pill></Row>}
    </div>
  );
};
// 47.0–49.69 split: follow
const Follow: React.FC = () => {
  const frame = useCurrentFrame(); const tap = T(47.2); const on = frame >= tap + 4;
  return (
    <>
      <Pop at={T(47.0)} x={140} y={160} from="up">
        <div style={{ width: 800, padding: "34px 40px", borderRadius: 34, background: "#fff", boxShadow: "0 24px 50px rgba(40,30,20,0.18)", display: "flex", alignItems: "center", gap: 26 }}>
          <div style={{ width: 120, height: 120, borderRadius: 99, background: `linear-gradient(135deg, ${OR}, ${GOLD})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 56, color: "#fff" }}>K</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK }}>AI with Kalyan</div>
            <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: "#8A8F98" }}>@ai_with_kalyan</div>
          </div>
          <div style={{ padding: "20px 34px", borderRadius: 16, background: on ? "#EFEDE8" : "#3B82F6", color: on ? INK : "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 32, transform: `scale(${frame >= tap && frame < tap + 5 ? 0.92 : 1})` }}>{on ? "Following" : "Follow"}</div>
        </div>
        {frame >= tap - 6 && frame < tap + 12 && <div style={{ position: "absolute", left: 640, top: 70 + interpolate(frame, [tap - 6, tap], [80, 0], clamp), fontSize: 90 }}>👆</div>}
      </Pop>
      <Serif at={T(48.52)} y={470} size={104}>practical <span style={{ color: OR }}>AI</span> finds</Serif>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={470}><Pill at={2} bg={INK} color={GOLD}>⛏ GITHUB GOLDMINE</Pill></Row>
        <Serif at={6} y={590} size={150}>Better AI <span style={{ color: OR }}>websites</span></Serif>
        <Row y={940}><Pill at={12} bg={OR}>💬 comment WEBSITE</Pill></Row>
        <Row y={1040}><Pill at={18} bg="#fff" color={INK} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
      </div>
    </Stage>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 1.9, kind: "face", C: Open },
  { a: 1.9, b: 7.15, kind: "split", C: Slop },
  { a: 7.15, b: 8.8, kind: "face" },
  { a: 8.8, b: 10.28, kind: "full", C: Wall },
  { a: 10.28, b: 12.75, kind: "split", C: Prompt },
  { a: 12.75, b: 19.3, kind: "full", C: Reveal },
  { a: 19.3, b: 23.25, kind: "split", C: Five },
  { a: 23.25, b: 27.5, kind: "split", C: Duo },
  { a: 27.5, b: 29.7, kind: "split", C: Taste },
  { a: 29.7, b: 35.4, kind: "split", C: Mcp },
  { a: 35.4, b: 37.0, kind: "face", C: Best },
  { a: 37.0, b: 38.65, kind: "split", C: Beautiful },
  { a: 38.65, b: 43.9, kind: "full", C: Loop },
  { a: 43.9, b: 47.0, kind: "face", C: Cta },
  { a: 47.0, b: D.duration, kind: "split", C: Follow },
  { a: D.duration, b: END, kind: "full", C: Outro },
];
const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b) ?? SEGS[SEGS.length - 1];
/* scenes inside the cut run on absolute time; the outro counts from its own start */
const Abs: React.FC<{ s: Seg }> = ({ s }) => (s.C ? (s.a < D.duration ? <Sequence from={-f(s.a)} layout="none"><s.C /></Sequence> : <s.C />) : null);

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
    </Stage>
  );
};
const ShotSeg: React.FC<{ s: Seg; prev?: Seg }> = ({ s, prev }) => {
  const frame = useCurrentFrame();
  const same = prev && prev.kind === s.kind;
  const k = same ? 1 : interpolate(frame, [0, 4], [0, 1], clamp);
  const z = same ? 1 : interpolate(frame, [0, 8], [1.05, 1], { ...clamp, easing: outE });
  const off = f(s.a);
  return (
    <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
      {s.kind === "split" ? <SplitShot offset={off}><Abs s={s} /></SplitShot> : <Abs s={s} />}
    </AbsoluteFill>
  );
};

/* captions: 3-word chunks, white over the chest, black pill on full screens; hidden during the comment box and end card */
const chunks = chunkWords(D.words, 3, 16);
const KEY = /^(Claude|AI|AI-built|WEBSITE|GitHub|5|3|Impeccable|Emil|Kowalski|Taste|Skill|Figma|Playwright|MCP|personality|Sydney|mobile|screenshot|awkward|loop)/;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 44.1 && t < 47.0) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t);
  const top = s.kind === "split" ? 1640 : s.kind === "face" ? 1450 : 1730;
  const pill = s.kind === "full";
  return (
    <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px", ...(pill ? { background: INK, borderRadius: 999, padding: "10px 30px" } : {}) }}>
        {c.words.map((w, i) => {
          const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?!]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 68, letterSpacing: -1.5, color: KEY.test(word) ? GOLD : "#fff", opacity: on ? 1 : 0.55, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block", textShadow: pill ? undefined : "0 4px 14px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.8)" }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

/* sound: every entrance gets a sound on its word; a riser builds into the café reveal */
const SFX: [number, string, number][] = [
  [0.02, "pop", 0.16], [1.2, "blip", 0.14], [1.9, "whoosh", 0.12], [2.5, "impact", 0.13], [2.6, "heartbeat", 0.1], [3.3, "ding", 0.14],
  [3.52, "pop", 0.16], [4.68, "pop", 0.16], [4.7, "swish", 0.1], [5.96, "pop", 0.16], [6.0, "swish", 0.1], [7.15, "swish", 0.1],
  [8.8, "glitch", 0.12], ...Array.from({ length: 8 }, (_, i) => [8.84 + i * 0.07, "blip", 0.07] as [number, string, number]), [9.4, "impact", 0.13],
  [10.28, "whoosh", 0.1], [11.0, "typing", 0.16], [11.5, "pop", 0.12], [11.6, "riser", 0.16], [12.75, "impact", 0.18], [12.78, "whoosh", 0.14],
  [13.1, "pop", 0.12], [14.56, "pop", 0.14], [15.3, "pop", 0.14], [15.4, "blip", 0.1], [15.5, "blip", 0.1], [15.6, "blip", 0.1],
  [15.95, "swish", 0.1], [16.46, "pop", 0.14], [17.16, "pop", 0.14], [17.78, "click", 0.2], [17.95, "swish", 0.1], [18.42, "ding", 0.16],
  [19.3, "whoosh", 0.1], [19.84, "impact", 0.12], ...Array.from({ length: 5 }, (_, i) => [19.84 + i * 0.133, "pop", 0.11] as [number, string, number]),
  [21.2, "swish", 0.1], [22.48, "pop", 0.12], [23.25, "swish", 0.1], [23.32, "whoosh", 0.1], [23.5, "8bit_coin", 0.09], [24.1, "whoosh", 0.1],
  [24.3, "8bit_coin", 0.09], [26.18, "pop", 0.14], [26.4, "pop", 0.14], [27.02, "pop", 0.14], [27.5, "swish", 0.1], [27.58, "whoosh", 0.1],
  [27.75, "8bit_coin", 0.09], [28.64, "ding", 0.14], [29.78, "whoosh", 0.1], [29.95, "8bit_coin", 0.09], [30.96, "whoosh", 0.1], [31.15, "8bit_coin", 0.09],
  [33.0, "pop", 0.14], [33.84, "swish", 0.1], [33.95, "signal", 0.08], [35.4, "pop", 0.12], [35.5, "ding", 0.12], [37.0, "swish", 0.1],
  [37.6, "typing", 0.14], [38.2, "glitch", 0.12], [38.25, "pop", 0.12], [38.65, "whoosh", 0.12], [38.92, "pop", 0.12], [40.0, "shutter", 0.22],
  [41.42, "pop", 0.14], [41.62, "pop", 0.14], [41.8, "pop", 0.12], [41.94, "swish", 0.12], [42.0, "ding", 0.16], [42.58, "riser", 0.08],
  [42.6, "pop", 0.1], [42.7, "pop", 0.1], [42.8, "pop", 0.1], [42.9, "pop", 0.1], [43.02, "impact", 0.1], [43.9, "swish", 0.1],
  [44.14, "pop", 0.14], [44.3, "typing", 0.12], [44.9, "notify", 0.16], [47.0, "whoosh", 0.1], [47.2, "click", 0.2], [47.35, "8bit_select", 0.1],
  [48.52, "pop", 0.12], [D.duration + 0.05, "swish", 0.1], [D.duration + 0.4, "8bit_levelup", 0.1],
];

export const Reel24: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: outE }) : 1;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf})`, transformOrigin: "50% 38%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((s, i) => (s.kind === "face" && !s.C ? null : (
        <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
          {s.kind === "face" ? <Abs s={s} /> : <ShotSeg s={s} prev={SEGS[i - 1]} />}
        </Sequence>
      )))}
      <Captions />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r24_music.wav" total={END} base={0.075} boosts={[[12.7, 19.3, 0.12], [D.duration, END, 0.14]]} />
      {SFX.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
