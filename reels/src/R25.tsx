import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r25_words.json";
import face from "../public/r/r25_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 25: "Sellbird" (formerly Harvey), an open-source AI sales workflow on GitHub. Cream pop-out house style (see R24).
   The dashboard is the REAL Sellbird app run locally (pip install from github.com/ethanplusai/sellbird) with clearly made-up
   demo data: a fictional studio "Pixel & Pine" and five fictional Sydney businesses on .example domains (seed script in
   demo/r25-sellbird). The Approve click is a real click in the app: it only schedules; no mailbox is connected, nothing sends.
   Facts checked 6 Dec 2026 on GitHub: ethanplusai/sellbird 8.6k stars, AGPL-3.0, "Sellbird (formerly Harvey)".
   Every scene uses ABSOLUTE time (seconds on the 52.3 s cut): at={T(word time)} so graphics land on the word. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r25_aroll.mp4";
const MATTE = "r/r25_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R25_FRAMES = Math.ceil(END * FPS);
const CREAM = "#F1EDE5", INK = "#16181D", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949", BLUE = "#3B82F6";
const SERIF = "'Playfair Display', serif";
const T = (s: number) => Math.round(s * FPS);
const backE = Easing.out(Easing.back(1.6));
const outE = Easing.out(Easing.cubic);
const ioE = Easing.inOut(Easing.cubic);
const pop = (frame: number, at: number, d = 8) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const lin = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], { ...clamp, easing: outE });
const B = (p: string) => staticFile(p.includes("/") ? `b/${p}` : `b/r25/${p}`);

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

/* ---------- shared bits for this reel ---------- */
const Card: React.FC<{ w: number; children: React.ReactNode; dark?: boolean; style?: React.CSSProperties }> = ({ w, children, dark, style }) => (
  <div style={{ width: w, borderRadius: 30, background: dark ? "#15171C" : "#fff", boxShadow: "0 24px 50px rgba(40,30,20,0.2), 0 4px 10px rgba(40,30,20,0.08)", overflow: "hidden", ...style }}>{children}</div>
);
/* the real Sellbird dashboard screenshot (2x, 1000 CSS px wide) shown 1:1 in CSS px inside a browser frame */
const Browser: React.FC<{ x: number; y: number; h: number; src: string; scroll?: number; children?: React.ReactNode; title?: string }> = ({ x, y, h, src, scroll = 0, children, title = "localhost:5555 · Sellbird · demo data" }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 1000, borderRadius: 22, overflow: "hidden", background: "#fff", boxShadow: "0 30px 60px rgba(40,30,20,0.25)" }}>
    <MacBar title={title} />
    <div style={{ position: "relative", height: h, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: -scroll, width: 1000 }}>
        <Img src={B(src)} style={{ width: 1000, display: "block" }} />
        {children}
      </div>
    </div>
  </div>
);
/* a highlight box drawn on in CSS px of the screenshot */
const Hi: React.FC<{ at: number; x: number; y: number; w: number; h: number; color?: string; until?: number }> = ({ at, x, y, w, h, color = OR, until }) => {
  const frame = useCurrentFrame(); if (frame < at || (until && frame >= until)) return null; const k = pop(frame, at, 7);
  return <div style={{ position: "absolute", left: x - 6, top: y - 6, width: w + 12, height: h + 12, borderRadius: 12, border: `5px solid ${color}`, background: `${color}14`, transform: `scale(${1.08 - 0.08 * k})`, opacity: Math.min(1, k * 1.5), boxShadow: "0 0 0 3px #fff" }} />;
};
const Fade: React.FC<{ a: number; b: number; children: React.ReactNode }> = ({ a, b, children }) => {
  const frame = useCurrentFrame(); if (frame < a - 6 || frame >= b + 6) return null;
  const o = interpolate(frame, [a - 6, a, b, b + 6], [0, 1, 1, 0], clamp);
  return <AbsoluteFill style={{ opacity: o, transform: `translateY(${(1 - Math.min(1, interpolate(frame, [a - 6, a], [0, 1], clamp))) * 40}px)` }}>{children}</AbsoluteFill>;
};
const Sparkle: React.FC<{ at: number; x: number; y: number; s?: number }> = ({ at, x, y, s = 1 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = (frame - at) / 18; if (k > 1.6) return null;
  const sc = Math.sin(Math.min(1, k) * Math.PI) * s;
  return <div style={{ position: "absolute", left: x - 40, top: y - 40, width: 80, height: 80, fontSize: 70, textAlign: "center", lineHeight: "80px", transform: `scale(${sc}) rotate(${k * 90}deg)` }}>✨</div>;
};
const DemoTag: React.FC<{ y: number }> = ({ y }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center" }}>
    <div style={{ padding: "8px 18px", borderRadius: 999, background: "rgba(22,24,29,0.75)", color: "#fff", fontFamily: INTER, fontWeight: 700, fontSize: 22 }}>real Sellbird app · demo data: made-up studio &amp; .example businesses</div>
  </div>
);

/* ---------- scenes (absolute time) ---------- */
// 0–2.75 split: the beautiful site on a phone
const PS = 0.98, PX = 540 - (PW + 28) * PS / 2;
const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: interpolate(frame, [0, 10], [300, 0], { ...clamp, easing: backE }) }}>
        <Phone x={PX} y={60} s={PS} tilt={interpolate(frame, [0, T(2.75)], [-8, 6], clamp)}>
          <Clip at={0} src="r24/cafe.mp4" style={{ width: PW, height: PH }} />
        </Phone>
      </div>
      <Sparkle at={T(1.16)} x={250} y={200} s={1.2} /><Sparkle at={T(1.3)} x={840} y={330} /><Sparkle at={T(1.45)} x={210} y={640} s={0.9} /><Sparkle at={T(1.6)} x={880} y={720} s={1.1} />
      <Pop at={T(1.16)} x={40} y={420} from="left"><Pill at={T(1.16)} bg={GOLD} color={INK} size={34}>✨ beautiful</Pill></Pop>
      <Pop at={T(2.02)} x={760} y={520} from="right"><Pill at={T(2.02)} bg={INK} size={34}>🌍 world-class</Pill></Pop>
    </>
  );
};
// 2.75–4.45 split: but nobody is buying
const Flat: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(2.8);
  const drop = interpolate(frame, [T(3.3), T(3.75)], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const pts = Array.from({ length: 12 }, (_, i) => { const x = 60 + i * 72; const up = 330 - Math.min(i, 6) * 26 - (i > 6 ? 156 : 0); const y = up + (i > 5 ? (420 - up) * drop : 0); return `${x},${y}`; }).join(" ");
  return (
    <>
      <Pop at={a} x={90} y={90} from="up">
        <Card w={900}>
          <div style={{ padding: "30px 40px 10px", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: "#6B7079" }}>Websites sold this month</div>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 76, color: frame >= T(3.7) ? RED : INK, fontVariantNumeric: "tabular-nums" }}>{frame >= T(3.7) ? "0" : "…"}</div>
          </div>
          <svg width={900} height={460}>
            {[120, 220, 320, 420].map((y) => <line key={y} x1={50} x2={860} y1={y} y2={y} stroke="#ECE8E1" strokeWidth={2} />)}
            <polyline points={pts} fill="none" stroke={frame >= T(3.7) ? RED : MINT} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - lin(frame, a, a + 12)} />
          </svg>
        </Card>
      </Pop>
      <Row y={730}><Pill at={T(3.44)} bg={RED} size={40}>🛒 nobody's buying</Pill></Row>
    </>
  );
};
// 4.45–6.1 split: empty inbox
const Inbox: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(4.5); const cr = frame >= T(5.3);
  return (
    <>
      <Pop at={a} x={90} y={80} from="up">
        <Card w={900}>
          <MacBar title="Inbox — hello@pixelpine.example" />
          <div style={{ display: "flex", padding: "18px 34px", gap: 26, fontFamily: INTER, fontWeight: 800, fontSize: 26, color: "#6B7079", borderBottom: "1px solid #ECE8E1" }}><span style={{ color: INK }}>Inbox 0</span><span>Clients 0</span><span>Leads 0</span></div>
          <div style={{ height: 420, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <div style={{ fontSize: 120, transform: `rotate(${cr ? Math.sin(frame / 2) * 6 : 0}deg)` }}>{cr ? "🦗" : "📭"}</div>
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 40, color: "#9A9EA6" }}>No new messages</div>
          </div>
        </Card>
      </Pop>
      <Row y={720}><Pill at={T(5.3)} bg={INK} color={GOLD} size={40}>0 clients. at all.</Pill></Row>
    </>
  );
};
// 6.1–8.3 split: you just started a web design studio
const Studio: React.FC = () => {
  const frame = useCurrentFrame(); const sw = Math.sin((frame - T(6.78)) / 4) * 14 * Math.max(0, 1 - (frame - T(6.78)) / 40);
  return (
    <>
      <Pop at={T(6.2)} x={110} y={110} from="up">
        <Card w={860}>
          <div style={{ padding: 40, display: "flex", gap: 30, alignItems: "center" }}>
            <div style={{ width: 160, height: 160, borderRadius: 40, background: "#2F5D50", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 90 }}>🌲</div>
            <div>
              <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 70, color: INK, lineHeight: 1 }}>Pixel &amp; Pine</div>
              <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, color: "#6B7079", marginTop: 10 }}>web design studio · Sydney</div>
            </div>
          </div>
          <div style={{ padding: "0 40px 36px", display: "flex", gap: 14 }}>
            {["🎨 design", "📱 mobile-first", "📅 booking"].map((t, i) => <Pill key={t} at={T(7.28) + i * 3} bg={i === 0 ? OR : i === 1 ? INK : MINT} size={28}>{t}</Pill>)}
          </div>
        </Card>
      </Pop>
      {frame >= T(6.78) && <div style={{ position: "absolute", left: 640, top: 560, transformOrigin: "50% 0", transform: `rotate(${sw}deg) scale(${pop(frame, T(6.78))})` }}>
        <div style={{ width: 2, height: 50, margin: "0 auto", background: INK }} />
        <div style={{ padding: "16px 36px", borderRadius: 16, background: RED, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 46, boxShadow: "0 14px 30px rgba(0,0,0,0.25)" }}>JUST OPENED</div>
      </div>}
      <Pop at={T(7.0)} x={110} y={600} from="left"><Pill at={T(7.0)} bg="#fff" color={INK} size={30}>📅 day 1</Pill></Pop>
    </>
  );
};
// 8.3–10.9 full: a street map of local cafés and salons
const PINS: [number, number, string, number][] = [
  [230, 520, "☕", 9.92], [640, 430, "☕", 9.98], [420, 860, "☕", 10.04], [820, 980, "☕", 10.1], [300, 1220, "☕", 10.16],
  [760, 650, "💇", 10.5], [180, 900, "💇", 10.56], [600, 1180, "💇", 10.62], [880, 1300, "💇", 10.68],
];
const MapScene: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(8.3);
  const z = interpolate(frame, [a, T(10.9)], [1.12, 1.0], { ...clamp, easing: outE });
  return (
    <Stage bg="#EDE6D6">
      <AbsoluteFill style={{ transform: `scale(${z})` }}>
        <svg width={1080} height={1920} style={{ position: "absolute" }}>
          <rect x={560} y={1450} width={600} height={500} fill="#BFD9E6" />
          <rect x={60} y={1010} width={260} height={160} rx={20} fill="#CFE3C0" />
          <rect x={700} y={760} width={220} height={150} rx={20} fill="#CFE3C0" />
          {[300, 560, 760, 1060, 1360].map((y, i) => <line key={`h${i}`} x1={-40} x2={1120} y1={y} y2={y + (i % 2 ? 60 : -40)} stroke="#fff" strokeWidth={i === 2 ? 46 : 30} strokeLinecap="round" />)}
          {[120, 380, 700, 960].map((x, i) => <line key={`v${i}`} x1={x} x2={x + (i % 2 ? 80 : -50)} y1={-40} y2={1960} stroke="#fff" strokeWidth={i === 1 ? 46 : 30} strokeLinecap="round" />)}
        </svg>
        {PINS.map(([x, y, e, t], i) => {
          if (frame < T(t)) return null; const k = pop(frame, T(t), 8);
          return <div key={i} style={{ position: "absolute", left: x - 60, top: y - 140, width: 120, height: 140, transform: `translateY(${(1 - k) * -80}px) scale(${0.5 + 0.5 * k})`, opacity: Math.min(1, k * 2) }}>
            <svg width={120} height={140} style={{ position: "absolute", filter: "drop-shadow(0 10px 12px rgba(0,0,0,0.3))" }}><path d="M60 136 C 40 100, 8 80, 8 52 A 52 52 0 1 1 112 52 C 112 80, 80 100, 60 136 Z" fill={e === "☕" ? OR : "#C2417A"} stroke="#fff" strokeWidth={5} /></svg>
            <div style={{ position: "absolute", left: 0, top: 16, width: 120, textAlign: "center", fontSize: 54 }}>{e}</div>
          </div>;
        })}
      </AbsoluteFill>
      <Row y={90}><Pill at={a + 2} bg={INK} color={GOLD} size={36}>📍 your neighbourhood</Pill></Row>
      <Serif at={T(9.66)} y={200} size={110}>local <span style={{ color: OR }}>cafés</span>{frame >= T(10.5) ? <> &amp; <span style={{ color: "#C2417A" }}>salons</span></> : null}</Serif>
    </Stage>
  );
};
// 10.9–13.05 split: where are the first 10 customers?
const Ten: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      <Serif at={T(11.0)} y={70} size={110}>the first <span style={{ color: OR }}>10</span> customers?</Serif>
      {Array.from({ length: 10 }, (_, i) => {
        const at = T(11.6) + i * 2; if (frame < at) return null; const k = pop(frame, at, 7);
        const x = 105 + (i % 5) * 180, y = 330 + Math.floor(i / 5) * 200;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 150, height: 150, borderRadius: 99, border: `6px dashed ${frame >= T(12.3) ? RED : "#B9B2A6"}`, background: "#fff8", transform: `scale(${0.6 + 0.4 * k})`, opacity: k, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 70, color: "#C9C3B8" }}>?</div>;
      })}
      <Row y={770}><Pill at={T(12.3)} bg={RED} size={44}>0 / 10</Pill></Row>
    </>
  );
};
// 13.05–14.2 face
const Problem: React.FC = () => <Row y={230}><Pill at={T(13.58)} bg={RED} size={46}>😬 a very big problem</Pill></Row>;
// 14.2–16.65 split: the GitHub project
const Repo: React.FC = () => {
  const frame = useCurrentFrame(); const at = T(14.6); const w = 960, h = w * 820 / 2560;
  const n = interpolate(frame, [T(15.26), T(15.26) + 20], [0, 8600], { ...clamp, easing: outE });
  return (
    <>
      <Pop at={at} x={60} y={120} from="up">
        <div style={{ width: w, borderRadius: 22, overflow: "hidden", background: "#fff", boxShadow: "0 24px 50px rgba(40,30,20,0.2)" }}>
          <MacBar title="github.com/ethanplusai/sellbird" />
          <Img src={B("gh_sellbird_c.jpg")} style={{ width: w, height: h, display: "block" }} />
        </div>
        {frame >= T(15.26) && <div style={{ position: "absolute", right: -14, top: -24, padding: "10px 22px", borderRadius: 999, background: GOLD, color: INK, fontFamily: INTER, fontWeight: 900, fontSize: 38, boxShadow: "0 10px 24px rgba(40,30,20,0.25)", fontVariantNumeric: "tabular-nums" }}>⭐ {(n / 1000).toFixed(1)}k</div>}
      </Pop>
      <Scribble at={T(15.9)} x={50} y={150} w={300} h={130} rot={-3} />
      <Row y={560} gap={14}>
        <Pill at={T(15.9)} bg={INK} color={GOLD} size={36}>👀 caught my eye</Pill>
        <Pill at={T(16.2)} bg="#fff" color={INK} size={32}>open source · AGPL-3.0</Pill>
      </Row>
    </>
  );
};
// 16.65–19.1 full: the name
const Name: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(16.7);
  const fly = interpolate(frame, [a, a + 18], [0, 1], { ...clamp, easing: outE });
  const strike = lin(frame, T(18.45), T(18.7));
  return (
    <Stage bg={INK}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, rgba(233,185,73,${0.25 * fly}), transparent 60%)` }} />
      <div style={{ position: "absolute", left: interpolate(fly, [0, 1], [-200, 430]), top: interpolate(fly, [0, 1], [900, 360]) + Math.sin(frame / 4) * 10, fontSize: 200, transform: `rotate(${(1 - fly) * -30}deg) scaleX(-1)` }}>🐦</div>
      <Serif at={T(17.16)} y={640} size={220} color={GOLD}>Sellbird</Serif>
      {frame >= T(18.2) && <Row y={960}>
        <div style={{ position: "relative" }}>
          <Pill at={T(18.2)} bg="#2A2D35" color="#fff" size={44}>formerly <span style={{ color: GOLD }}>Harvey</span></Pill>
          <div style={{ position: "absolute", left: 214, top: 38, width: 160 * strike, height: 6, background: RED, borderRadius: 4 }} />
        </div>
      </Row>}
      <Row y={1100}><Pill at={T(18.6)} bg={OR} size={34}>same project, new name</Pill></Row>
    </Stage>
  );
};
// 19.1–21.75 split: an AI-powered sales workflow, the six real pipeline steps from the README
const STEPS = ["🔎 Find companies", "💡 Learn why they'd buy", "👤 Find who decides", "✅ Check the address", "✍️ Write & send", "💬 Handle replies"];
const Pipeline: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      <Serif at={T(19.6)} y={60} size={96}>AI-powered <span style={{ color: OR }}>sales</span> workflow</Serif>
      {STEPS.map((s, i) => {
        const at = T(19.3) + i * 8; if (frame < at) return null; const k = pop(frame, at, 8);
        const lit = frame >= T(20.78) + i * 2;
        const x = i < 3 ? 70 : 560, y = 290 + (i % 3) * 170;
        return <div key={s} style={{ position: "absolute", left: x, top: y, width: 450, height: 130, borderRadius: 26, background: lit ? INK : "#fff", color: lit ? "#fff" : INK, boxShadow: "0 16px 34px rgba(40,30,20,0.16)", display: "flex", alignItems: "center", gap: 16, padding: "0 24px", transform: `scale(${0.7 + 0.3 * k})`, opacity: k, fontFamily: INTER, fontWeight: 800, fontSize: 31 }}>
          <div style={{ width: 52, height: 52, borderRadius: 99, background: lit ? GOLD : CREAM, color: INK, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 28, flexShrink: 0 }}>{i + 1}</div>{s}
        </div>;
      })}
      <Row y={820}><Pill at={T(21.0)} bg={MINT} size={30}>🔒 nothing goes out until you approve</Pill></Row>
    </>
  );
};
// 21.75–28.8 full: the real dashboard, every step on its word
const YAML: [string, string][] = [
  ["icp:", INK], ["  industries: [Café, Hair salon]", OR], ["  company_size: 1-20 employees", INK], ["  titles: [Owner, Manager]", INK], ["  geography: Sydney, Australia", OR],
];
const Demo: React.FC = () => {
  const frame = useCurrentFrame();
  const obScroll = interpolate(frame, [T(27.4), T(28.5)], [0, 300], { ...clamp, easing: ioE });
  const head = (at: number, b: number, t: React.ReactNode) => frame >= at && frame < b ? <Serif at={at} y={70} size={92}>{t}</Serif> : null;
  return (
    <Stage>
      {head(T(21.8), T(23.9), <>your <span style={{ color: OR }}>ideal customer</span></>)}
      {head(T(23.9), T(25.25), <>find matching <span style={{ color: OR }}>businesses</span></>)}
      {head(T(25.25), T(26.4), <>inspect their <span style={{ color: OR }}>websites</span></>)}
      {head(T(26.4), T(27.4), <>research <span style={{ color: OR }}>contacts</span></>)}
      {head(T(27.4), T(29), <>personalised <span style={{ color: OR }}>emails</span></>)}
      <Fade a={T(21.8)} b={T(23.7)}>
        <div style={{ position: "absolute", left: 60, top: 330 }}>
          <Card w={960} dark>
            <MacBar title="sellbird.yaml" dark />
            <div style={{ padding: "34px 36px 40px", fontFamily: MONO, fontSize: 38, lineHeight: 1.6 }}>
              {YAML.map(([l, c], i) => { const at = T(21.9) + i * 5; if (frame < at) return null; const n = Math.floor(interpolate(frame, [at, at + 8], [0, l.length], clamp));
                return <div key={i} style={{ color: c === INK ? "#E8E6E1" : GOLD, whiteSpace: "pre" }}>{l.slice(0, n)}</div>; })}
            </div>
          </Card>
          <div style={{ marginTop: 26, display: "flex", justifyContent: "center" }}><Pill at={T(22.68)} bg={OR} size={34}>🎯 café &amp; salon owners in Sydney</Pill></div>
        </div>
      </Fade>
      <Fade a={T(23.7)} b={T(26.4)}>
        <Browser x={40} y={260} h={600} src="companies.jpg">
          {[0, 1, 2, 3, 4].map((i) => <Hi key={i} at={T(24.2) + i * 3} x={14} y={250 + i * 66} w={940} h={58} color={MINT} until={T(25.25)} />)}
          <Hi at={T(25.28)} x={14} y={514} w={940} h={58} color={OR} />
        </Browser>
        <Pop at={T(25.28)} x={70} y={900} from="up">
          <Card w={940} style={{ padding: "26px 32px", display: "flex", gap: 20, alignItems: "center" }}>
            <div style={{ fontSize: 70 }}>🔍</div>
            <div style={{ fontFamily: INTER, fontSize: 34, fontWeight: 600, color: INK, lineHeight: 1.3 }}><b>Why Mia:</b> Old Wix site, menu is a PDF.<div style={{ fontSize: 24, color: "#8A8F98", marginTop: 4 }}>Little Fern Café · found by reading their website</div></div>
          </Card>
        </Pop>
      </Fade>
      <Fade a={T(26.4)} b={T(27.4)}>
        <Browser x={40} y={260} h={900} src="people.jpg">
          <Hi at={T(26.66)} x={90} y={460} w={270} h={42} color={MINT} />
          <Hi at={T(26.8)} x={90} y={564} w={270} h={42} color={MINT} />
        </Browser>
        <Pop at={T(26.7)} x={560} y={1200} from="right"><Pill at={T(26.7)} bg={MINT} size={32}>👤 owner · ✅ verified email</Pill></Pop>
      </Fade>
      <Fade a={T(27.4)} b={T(29)}>
        <Browser x={40} y={260} h={1000} src="outbox.jpg" scroll={obScroll}>
          <Hi at={T(27.76)} x={90} y={500} w={850} h={380} color={OR} />
        </Browser>
        <Pop at={T(28.2)} x={600} y={1300} from="right"><Pill at={T(28.2)} bg={INK} color={GOLD} size={32}>✍️ written for Mia</Pill></Pop>
      </Fade>
      <DemoTag y={1640} />
    </Stage>
  );
};
// 28.8–31.3 face
const Twist: React.FC = () => <Row y={230}><Pill at={T(29.58)} bg={INK} color={GOLD} size={46}>🤯 the part I didn't expect</Pill></Row>;
// 31.3–34.8 split: a reply lands
const Reply: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(32.1); const k = pop(frame, a, 10);
  const mark = (at: number, txt: string, c: string) => <span style={{ background: frame >= at ? `${c}33` : "transparent", borderRadius: 8, padding: "0 4px", boxShadow: frame >= at ? `inset 0 -6px 0 ${c}` : undefined }}>{txt}</span>;
  return (
    <>
      <Pop at={T(31.35)} x={90} y={40} from="up">
        <div style={{ width: 900, height: 880, borderRadius: 50, background: "linear-gradient(160deg, #2F5D50, #16181D 70%)", boxShadow: "0 30px 60px rgba(40,30,20,0.3)", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", fontFamily: INTER, fontWeight: 300, fontSize: 150, color: "#fff" }}>9:41</div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 250, textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 32, color: "#ffffffaa" }}>Monday · Pixel &amp; Pine</div>
        </div>
      </Pop>
      {frame >= a && <div style={{ position: "absolute", left: 120, top: 380 + (1 - k) * -200, width: 840, opacity: Math.min(1, k * 1.5) }}>
        <div style={{ borderRadius: 34, background: "rgba(255,255,255,0.96)", padding: "26px 30px", boxShadow: "0 20px 40px rgba(0,0,0,0.35)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: INTER, fontWeight: 700, fontSize: 26, color: "#6B7079" }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: INK, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28 }}>🐦</div>SELLBIRD · now
          </div>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 36, color: INK, marginTop: 14 }}>Josh Kim · Corner Crumb Bakery</div>
          <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 36, color: INK, marginTop: 8, lineHeight: 1.35 }}>Hi Sam, {mark(T(32.82), "sounds interesting.", MINT)} {mark(T(33.76), "What would this cost?", GOLD)}</div>
        </div>
      </div>}
      <Row y={800}><Pill at={T(32.1)} bg={MINT} size={36}>📩 someone replied</Pill></Row>
    </>
  );
};
// 34.8–38.65 full: the conversation inside the dashboard, reply drafted
const Convo: React.FC = () => {
  const frame = useCurrentFrame();
  const z = interpolate(frame, [T(37.4), T(38.0)], [1, 1.22], { ...clamp, easing: ioE });
  return (
    <Stage>
      <Serif at={T(34.9)} y={70} size={92}>into its <span style={{ color: OR }}>dashboard</span></Serif>
      <div style={{ position: "absolute", inset: 0, transformOrigin: "50% 75%", transform: `scale(${z})` }}>
        <Browser x={40} y={260} h={1000} src="replies.jpg">
          <Hi at={T(35.82)} x={56} y={586} w={340} h={58} color={BLUE} />
          <Hi at={T(37.6)} x={340} y={654} w={590} h={330} color={MINT} />
        </Browser>
      </div>
      <Pop at={T(35.82)} x={90} y={1330} from="left"><Pill at={T(35.82)} bg={BLUE} size={32}>💬 Josh's reply</Pill></Pop>
      <Pop at={T(37.6)} x={440} y={1420} from="right"><Pill at={T(37.6)} bg={MINT} size={32}>🐦 reply drafted for you</Pill></Pop>
      <DemoTag y={1640} />
    </Stage>
  );
};
// 38.65–40.9 full: a real Approve click
const BTN = { x: 95, y: 610, w: 95, h: 28 };
const Approve: React.FC = () => {
  const frame = useCurrentFrame(); const click = T(39.04);
  const cx = interpolate(frame, [T(38.7), click - 2], [760, BTN.x + BTN.w / 2], { ...clamp, easing: ioE });
  const cy = interpolate(frame, [T(38.7), click - 2], [860, BTN.y + BTN.h / 2], { ...clamp, easing: ioE });
  const after = frame >= click + 5; const ring = interpolate(frame, [click, click + 14], [0, 1], clamp);
  const z = interpolate(frame, [T(38.65), click, click + 10, T(40.0)], [1.0, 1.5, 1.5, 1.0], { ...clamp, easing: ioE });
  return (
    <Stage>
      <Serif at={T(39.04)} y={70} size={100}>you <span style={{ color: MINT }}>approve</span></Serif>
      <div style={{ position: "absolute", inset: 0, transformOrigin: "20% 55%", transform: `scale(${z})` }}>
        <Browser x={40} y={260} h={900} src={after ? "approve_after.jpg" : frame >= click - 8 ? "approve_hover.jpg" : "approve_before.jpg"}>
          {!after && <>
            {ring > 0 && ring < 1 && <div style={{ position: "absolute", left: cx - 30 * (1 + ring), top: cy - 30 * (1 + ring), width: 60 * (1 + ring), height: 60 * (1 + ring), borderRadius: 99, border: `5px solid ${MINT}`, opacity: 1 - ring }} />}
            <svg width={40} height={52} style={{ position: "absolute", left: cx - 4, top: cy - 2, transform: `scale(${frame >= click && frame < click + 4 ? 0.85 : 1})`, filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.35))" }}><path d="M4 2 L4 40 L14 30 L21 46 L28 43 L21 28 L35 28 Z" fill="#fff" stroke={INK} strokeWidth={3} strokeLinejoin="round" /></svg>
          </>}
        </Browser>
      </div>
      <Row y={1240}><Pill at={click + 5} bg={MINT} size={36}>✅ Approved. It sends on schedule.</Pill></Row>
      <Row y={1340}><Pill at={T(39.78)} bg={INK} color={GOLD} size={34}>🔒 nothing sends without your OK</Pill></Row>
      <DemoTag y={1640} />
    </Stage>
  );
};
// 40.9–43.45 face: honest caveat
const Caveat: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      <Row y={200}><Pill at={T(41.64)} bg="#fff" color={INK} size={42}>🪄 not a magic machine</Pill></Row>
      {frame >= T(42.42) && <Row y={300}><Pill at={T(42.42)} bg={RED} size={42}>no guaranteed customers</Pill></Row>}
    </>
  );
};
// 43.45–46.25 split: repetitive research slides off your plate
const TABS = ["🗺 Google Maps", "🌐 47 websites", "📇 contact pages", "📧 email guesses", "📝 notes.xlsx"];
const Plate: React.FC = () => {
  const frame = useCurrentFrame(); const off = T(45.44);
  return (
    <>
      <Serif at={T(44.64)} y={60} size={96}>repetitive <span style={{ color: OR }}>research</span></Serif>
      <Pop at={T(43.5)} x={140} y={560} from="up">
        <div style={{ width: 800, height: 240, borderRadius: "50%", background: "radial-gradient(ellipse at center, #fff 55%, #E6E0D5 56%, #fff 70%)", boxShadow: "0 30px 50px rgba(40,30,20,0.25)" }} />
      </Pop>
      {TABS.map((t, i) => {
        const at = T(43.6) + i * 5; if (frame < at) return null; const k = pop(frame, at, 7);
        const go = interpolate(frame, [off + i * 2, off + i * 2 + 12], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
        if (go >= 1) return null;
        const y = 600 - i * 74 - (1 - k) * 200;
        return <div key={t} style={{ position: "absolute", left: 240 + (i % 2) * 40 + go * 1000, top: y - go * 160, width: 560, height: 66, borderRadius: 16, background: "#fff", border: "2px solid #DCD6CC", boxShadow: "0 8px 18px rgba(40,30,20,0.14)", display: "flex", alignItems: "center", padding: "0 22px", fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK, transform: `rotate(${(i - 2) * 2 + go * 40}deg)`, opacity: k }}>{t}</div>;
      })}
      <Row y={840}><Pill at={T(45.6)} bg={MINT} size={38}>🍽 off your plate</Pill></Row>
    </>
  );
};
// 46.25–49.15 face: comment SALES
const Cta: React.FC = () => {
  const frame = useCurrentFrame(); const a = T(46.46); if (frame < a - 4) return null;
  const k = pop(frame, a - 4, 9); const word = "SALES"; const n = Math.floor(interpolate(frame, [a + 4, a + 14], [0, word.length], clamp));
  const sent = frame >= a + 20;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 1180, transform: `translateY(${(1 - k) * 80}px) scale(${0.9 + 0.1 * k})`, opacity: Math.min(1, k * 1.5) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "26px 30px", borderRadius: 34, background: "#fff", boxShadow: "0 30px 60px rgba(0,0,0,0.35)" }}>
        <div style={{ width: 84, height: 84, borderRadius: 99, background: `linear-gradient(135deg, ${GOLD}, ${OR})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44 }}>💬</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: "#8A8F98" }}>Add a comment…</div>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, letterSpacing: 1 }}>{word.slice(0, n)}<span style={{ opacity: !sent && Math.floor(frame / 8) % 2 ? 1 : 0, color: OR }}>|</span></div>
        </div>
        <div style={{ padding: "18px 30px", borderRadius: 99, background: sent ? MINT : BLUE, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 34 }}>{sent ? "Sent ✓" : "Post"}</div>
      </div>
      <Row y={190} gap={12}>
        <Pill at={T(47.44)} bg={INK} color={GOLD} size={32}>📦 the repo</Pill>
        <Pill at={T(48.08)} bg={OR} size={32}>+ starter campaign prompt</Pill>
      </Row>
    </div>
  );
};
// 49.15–52.3 split: follow
const Follow: React.FC = () => {
  const frame = useCurrentFrame(); const tap = T(49.4); const on = frame >= tap + 4;
  return (
    <>
      <Pop at={T(49.2)} x={140} y={160} from="up">
        <div style={{ width: 800, padding: "34px 40px", borderRadius: 34, background: "#fff", boxShadow: "0 24px 50px rgba(40,30,20,0.18)", display: "flex", alignItems: "center", gap: 26 }}>
          <div style={{ width: 120, height: 120, borderRadius: 99, background: `linear-gradient(135deg, ${OR}, ${GOLD})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 56, color: "#fff" }}>K</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK }}>AI with Kalyan</div>
            <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: "#8A8F98" }}>@ai_with_kalyan</div>
          </div>
          <div style={{ padding: "20px 34px", borderRadius: 16, background: on ? "#EFEDE8" : BLUE, color: on ? INK : "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 32, transform: `scale(${frame >= tap && frame < tap + 5 ? 0.92 : 1})` }}>{on ? "Following" : "Follow"}</div>
        </div>
        {frame >= tap - 6 && frame < tap + 12 && <div style={{ position: "absolute", left: 640, top: 70 + interpolate(frame, [tap - 6, tap], [80, 0], clamp), fontSize: 90 }}>👆</div>}
      </Pop>
      <Serif at={T(50.86)} y={470} size={104}>useful <span style={{ color: OR }}>GitHub</span> finds</Serif>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={450}><Pill at={2} bg={INK} color={GOLD}>⛏ GITHUB GOLDMINE</Pill></Row>
        <Serif at={6} y={570} size={170}>🐦 <span style={{ color: OR }}>Sellbird</span></Serif>
        <Row y={940}><Pill at={12} bg={OR}>💬 comment SALES</Pill></Row>
        <Row y={1040}><Pill at={18} bg="#fff" color={INK} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
      </div>
    </Stage>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 2.75, kind: "split", C: Hook },
  { a: 2.75, b: 4.45, kind: "split", C: Flat },
  { a: 4.45, b: 6.1, kind: "split", C: Inbox },
  { a: 6.1, b: 8.3, kind: "split", C: Studio },
  { a: 8.3, b: 10.9, kind: "full", C: MapScene },
  { a: 10.9, b: 13.05, kind: "split", C: Ten },
  { a: 13.05, b: 14.2, kind: "face", C: Problem },
  { a: 14.2, b: 16.65, kind: "split", C: Repo },
  { a: 16.65, b: 19.1, kind: "full", C: Name },
  { a: 19.1, b: 21.75, kind: "split", C: Pipeline },
  { a: 21.75, b: 28.8, kind: "full", C: Demo },
  { a: 28.8, b: 31.3, kind: "face", C: Twist },
  { a: 31.3, b: 34.8, kind: "split", C: Reply },
  { a: 34.8, b: 38.65, kind: "full", C: Convo },
  { a: 38.65, b: 40.9, kind: "full", C: Approve },
  { a: 40.9, b: 43.45, kind: "face", C: Caveat },
  { a: 43.45, b: 46.25, kind: "split", C: Plate },
  { a: 46.25, b: 49.15, kind: "face", C: Cta },
  { a: 49.15, b: D.duration, kind: "split", C: Follow },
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
const KEY = /^(Sellbird|Harvey|GitHub|AI|AI-powered|SALES|cafés|salons|10|customers|emails|approve|Kalyan|dashboard|workflow)/;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 46.4 && t < 49.15) || t >= D.duration) return null;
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

/* sound: every entrance gets a sound on its word */
const P = (a: number, n: number, gap: number, name: string, v: number) => Array.from({ length: n }, (_, i) => [a + i * gap, name, v] as [number, string, number]);
const SFX: [number, string, number][] = [
  [0.02, "whoosh", 0.12], [0.3, "pop", 0.12], [1.16, "ding", 0.14], [1.2, "pop", 0.14], [2.02, "pop", 0.14],
  [2.75, "swish", 0.1], [2.8, "pop", 0.12], [3.3, "riser", 0.06], [3.44, "pop", 0.14], [3.7, "impact", 0.16], [3.72, "8bit_gameover", 0.07],
  [4.45, "swish", 0.1], [4.5, "pop", 0.12], [5.3, "glitch", 0.1], [5.32, "pop", 0.14],
  [6.1, "swish", 0.1], [6.2, "whoosh", 0.1], [6.78, "ding", 0.14], [7.0, "pop", 0.12], ...P(7.28, 3, 0.1, "pop", 0.11),
  [8.3, "whoosh", 0.12], [9.66, "impact", 0.1], ...P(9.92, 5, 0.06, "blip", 0.1), ...P(10.5, 4, 0.06, "blip", 0.1),
  [10.9, "swish", 0.1], [11.0, "pop", 0.12], ...P(11.6, 10, 0.067, "pop", 0.07), [12.3, "impact", 0.14],
  [13.05, "swish", 0.08], [13.58, "pop", 0.14], [14.2, "swish", 0.1], [14.6, "whoosh", 0.12], [15.26, "8bit_coin", 0.1], [15.9, "pop", 0.14], [16.2, "pop", 0.12],
  [16.2, "riser", 0.14], [16.7, "whoosh", 0.14], [17.16, "impact", 0.18], [17.2, "8bit_powerup", 0.08], [18.2, "pop", 0.14], [18.45, "swish", 0.1], [18.6, "pop", 0.12],
  [19.1, "whoosh", 0.1], ...P(19.3, 6, 0.267, "pop", 0.1), [19.6, "ding", 0.1], ...P(20.78, 6, 0.067, "blip", 0.08), [21.0, "pop", 0.12],
  [21.75, "whoosh", 0.12], [21.9, "typing", 0.14], [22.68, "pop", 0.14], [23.7, "swish", 0.1], ...P(24.2, 5, 0.1, "blip", 0.09), [25.28, "pop", 0.14], [25.3, "signal", 0.07],
  [26.4, "swish", 0.1], [26.66, "ding", 0.12], [26.7, "pop", 0.12], [27.4, "swish", 0.1], [27.76, "pop", 0.14], [28.2, "pop", 0.12],
  [28.8, "swish", 0.08], [29.58, "pop", 0.14], [31.3, "whoosh", 0.1], [32.1, "notify", 0.2], [32.82, "swish", 0.08], [33.76, "swish", 0.08],
  [34.8, "whoosh", 0.12], [34.9, "pop", 0.12], [35.82, "pop", 0.14], [37.4, "whoosh", 0.08], [37.6, "ding", 0.14],
  [38.65, "swish", 0.1], [38.7, "whoosh", 0.08], [39.04, "click", 0.24], [39.2, "8bit_select", 0.1], [39.22, "ding", 0.16], [39.78, "pop", 0.14],
  [40.9, "swish", 0.08], [41.64, "pop", 0.14], [42.42, "glitch", 0.1], [42.44, "pop", 0.14],
  [43.45, "swish", 0.1], [43.5, "pop", 0.12], ...P(43.6, 5, 0.167, "pop", 0.09), [44.64, "impact", 0.1], ...P(45.44, 5, 0.067, "whoosh", 0.06), [45.6, "ding", 0.14],
  [46.3, "pop", 0.14], [46.6, "typing", 0.12], [47.13, "notify", 0.16], [47.44, "pop", 0.12], [48.08, "pop", 0.12],
  [49.15, "whoosh", 0.1], [49.4, "click", 0.2], [49.55, "8bit_select", 0.1], [50.86, "pop", 0.12], [D.duration + 0.05, "swish", 0.1], [D.duration + 0.4, "8bit_levelup", 0.1],
];

export const Reel25: React.FC = () => {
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
      <Music src="r/r25_music.wav" total={END} base={0.075} boosts={[[16.2, 19.1, 0.12], [D.duration, END, 0.14]]} />
      {SFX.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
