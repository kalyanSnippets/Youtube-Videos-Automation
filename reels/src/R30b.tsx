import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r30_words.json";
import face from "../public/r/r30_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 30 v2: Freefall (open-source Skydive) in the Cream Pop-out house style (reference build R17).
   Real screens: github.com/walidboulanouar/freefall and its official site, captured 17 Dec 2026 (22.1k stars, MIT).
   Times = seconds on the 87.27 s cut, plus a 2.8 s end card. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r30b_aroll.mp4";
const MATTE = "r/r30b_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R30B_FRAMES = Math.ceil(END * FPS);
const CREAM = "#F1EDE5", INK = "#16181D", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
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
const SC = 0.98;
const placement = (t: number) => {
  const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  const top = CARD.y - 170 - hairTop * SC; // the top of the head rises ~170 px above the card edge
  return { left: (1080 - 1080 * SC) / 2, top };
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
const Serif: React.FC<{ at: number; x?: number; y: number; size?: number; color?: string; children: React.ReactNode; center?: boolean; rot?: number }> = ({ at, x = 0, y, size = 120, color = INK, children, center = true, rot = 0 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 9);
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: center ? 0 : x, right: center ? 0 : undefined, top: y, textAlign: center ? "center" : "left", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: size, lineHeight: 1.0, letterSpacing: -2, color, opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 30}px) scale(${0.9 + 0.1 * k}) rotate(${rot}deg)` }}>{children}</div>;
};
const Pill: React.FC<{ at: number; bg?: string; color?: string; children: React.ReactNode; size?: number }> = ({ at, bg = INK, color = "#fff", children, size = 34 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at);
  if (frame < at) return null;
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 24px", borderRadius: 999, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: "0 10px 24px rgba(40,30,20,0.15)", transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5) }}>{children}</div>;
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


/* ---------- cues ---------- */
const WS = D.words;
const q = (w: string, near: number) => {
  let best = near, d = 1e9;
  for (const x of WS) { const k = x.w.replace(/[.,!?]/g, "").toLowerCase(); if (k === w.toLowerCase() && Math.abs(x.s - near) < d) { d = Math.abs(x.s - near); best = x.s; } }
  return best;
};
const T = {
  launched: q("launched", 2.8), skydive: q("skydive", 3.1), somebody: q("somebody", 4.8), open1: q("open", 6.9), here: q("here", 9.8), talk: q("talk", 13.2), work: q("work", 14.9), touch: q("touch", 16.8), jarvis: q("jarvis", 18.1),
  catch: q("catch", 20.7), small: q("small", 22.0), chatgpt: q("chatgpt", 24.5), d200: q("$200", 26.5), more: q("more", 28.4), pay: q("pay", 31.5),
  developer: q("developer", 34.5), reverse: q("reverse", 35.6), freefall: q("freefall", 38.3), open: q("open", 40.3), stuck: q("stuck", 43.0), chatgpt2: q("chatgpt", 43.6),
  claude: q("claude", 45.4), gemini: q("gemini", 46.0), grok: q("grok", 46.6), any: q("any", 47.9), setup: q("setup", 52.1), difficult: q("difficult", 52.8), not: q("not", 54.4),
  install: q("install", 56.3), agent: q("agent", 58.2), paste: q("paste", 59.3), screen: q("screen", 61.6), access: q("accessibility", 62.7), mic: q("microphone", 63.4), thats: q("that's", 64.3),
  jarvis2: q("jarvis", 65.2), way: q("way", 67.1), only: q("only", 68.8), laya: q("laya", 71.2), vega: q("vegaflow", 73.4), same: q("same", 75.7), free: q("free", 76.9), mac: q("mac", 77.7),
  set: q("set", 78.7), pdf: q("pdf", 82.2), emoji: q("emoji", 84.3), comments: q("comments", 84.9), dms: q("dms", 87.1),
};

const LOGO: Record<string, [string, string?]> = { chatgpt: ["chatgpt.svg"], claude: ["claude.svg", "#D97757"], gemini: ["googlegemini.svg", "#8E75F2"], ollama: ["ollama.svg", INK], openrouter: ["openrouter.svg", "#6566F1"], github: ["github.svg", INK], apple: ["apple.svg", INK], instagram: ["instagram.svg", "#E4405F"] };
const Logo: React.FC<{ n: string; s?: number; c?: string }> = ({ n, s = 60, c }) => {
  const [file, tint] = LOGO[n]; const url = staticFile(`b/l2/logo/${file}`); const col = c ?? tint;
  if (col) return <div style={{ width: s, height: s, flex: "none", background: col, WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center" }} />;
  return <img src={url} style={{ width: s, height: s, objectFit: "contain", flex: "none" }} />;
};
/* a real page screenshot (1280x900 css) inside a light Mac window, slow push-in, optional highlight */
const Shot2: React.FC<{ img: string; w: number; h: number; z?: [number, number]; o?: string; hl?: { at: number; box: [number, number, number, number] }; len: number }> = ({ img, w, h, z = [1, 1.08], o = "50% 0%", hl, len }) => {
  const frame = useCurrentFrame(); const k = interpolate(frame, [0, f(len)], z, clamp); const sc = w / 1280;
  const hk = hl ? interpolate(frame, [hl.at, hl.at + 10], [0, 1], { ...clamp, easing: backE }) : 0;
  return (
    <div style={{ position: "relative", width: w, height: h, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: 900 * sc, transform: `scale(${k})`, transformOrigin: o }}>
        <Img src={staticFile(img)} style={{ width: w, height: 900 * sc }} />
        {hl && hk > 0 && <div style={{ position: "absolute", left: hl.box[0] * sc - 8, top: hl.box[1] * sc - 6, width: hl.box[2] * sc + 16, height: hl.box[3] * sc + 12, border: `5px solid ${GOLD}`, borderRadius: 12, opacity: Math.min(1, hk), transform: `scale(${1.15 - 0.15 * hk})` }} />}
      </div>
    </div>
  );
};
const Strike: React.FC<{ at: number; w: number }> = ({ at, w }) => { const frame = useCurrentFrame(); const k = interpolate(frame, [at, at + 8], [0, 1], clamp); return <div style={{ position: "absolute", left: 0, top: "52%", height: 10, width: w * k, background: RED, borderRadius: 6 }} />; };

/* ---------- beats ---------- */
const Start: React.FC = () => (
  <>
    <Row y={150}><Pill at={2} bg={INK} color={GOLD}>🔓 OPEN-SOURCE FIND</Pill></Row>
    <Serif at={L(T.launched - 0.2, 0)} y={270} size={104} color="#fff">OpenAI <span style={{ color: GOLD }}>Skydive</span></Serif>
  </>
);
const Predict: React.FC = () => {
  const a = 4.3; const frame = useCurrentFrame();
  return (
    <>
      <Serif at={L(T.somebody, a)} y={100} size={86}>somebody will make</Serif>
      <Serif at={L(T.open1 - 0.1, a)} y={215} size={110} color={OR}>an open-source one</Serif>
      <Card x={560} y={420} w={420} h={250} at={L(T.open1 + 0.4, a)}>
        <div style={{ padding: "28px 30px", fontFamily: MONO, fontSize: 26, color: "#555B66" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}><Logo n="github" s={40} /> new repo</div>
          <div style={{ marginTop: 22, fontFamily: INTER, fontWeight: 900, fontSize: 44, color: INK }}>🔓 open source</div>
        </div>
      </Card>
      <Mascot x={150} y={430} prop="glass" at={L(5.0, a)} />
      <div style={{ position: "absolute", left: 330, top: 380, fontSize: 70, opacity: fadeIn(frame, L(5.6, a)), transform: `translateY(${Math.sin(frame / 6) * 8}px)` }}>❓</div>
    </>
  );
};
const RepoReveal: React.FC = () => {
  const frame = useCurrentFrame(); const a = 8.3;
  const st = (Math.round(interpolate(frame, [L(T.here - 0.9, a), L(T.here - 0.2, a)], [0, 22.1], { ...clamp, easing: Easing.out(Easing.cubic) }) * 10) / 10).toFixed(1);
  return (
    <Stage>
      <Serif at={2} y={130} size={130}>it's <span style={{ color: OR }}>already here</span></Serif>
      <Card x={60} y={330} w={960} h={714} at={3}>
        <MacBar title="github.com/walidboulanouar/freefall" dark={false} />
        <Shot2 img="b/r30/gh_top.png" w={960} h={660} z={[1, 1.12]} o="95% 15%" len={2.1} hl={{ at: L(T.here - 0.5, a), box: [1138, 188, 110, 28] }} />
      </Card>
      <Row y={1100}><Pill at={L(T.here - 0.9, a)} bg={INK} color={GOLD} size={44}>⭐ {st}K stars</Pill></Row>
      <Burst x={540} y={1140} at={L(T.here - 0.2, a)} items={["⭐", "✨"]} n={10} dist={230} />
      <Mascot x={800} y={1250} prop="star" at={L(T.here - 0.6, a)} px={8} />
    </Stage>
  );
};
const Recap: React.FC = () => {
  const frame = useCurrentFrame(); const a = 10.4;
  const useB = frame >= f(3.6);
  return (
    <>
      <Row y={60}><Pill at={2} bg={INK} color="#fff" size={28}>▶ OpenAI · Meet Skydive</Pill></Row>
      <Card x={70} y={150} w={940} h={529} at={2}>
        <OffthreadVideo key={useB ? "b" : "a"} src={staticFile(useB ? "b/r29/filmB.mp4" : "b/r29/filmA.mp4")} muted startFrom={0} playbackRate={useB ? 0.86 : 0.78} style={{ width: 940, height: 529, objectFit: "cover" }} />
      </Card>
      <Serif at={L(T.talk - 0.1, a)} y={710} size={84} x={60} center={false}>you just <span style={{ color: OR }}>talk</span> 🎙️</Serif>
      <div style={{ position: "absolute", right: 60, top: 720 }}>{frame < L(T.touch - 0.1, a) ? <Pill at={L(T.work - 0.2, a)} bg={MINT}>✓ it does the work</Pill> : <Pill at={L(T.touch - 0.1, a)} bg="#fff" color={INK}>🙅 no mouse · no keyboard</Pill>}</div>
    </>
  );
};
const Jarvis: React.FC = () => {
  const a = 17.4;
  return (
    <>
      <Serif at={L(17.5, a)} y={150} size={90}>it's literally</Serif>
      <Serif at={L(T.jarvis - 0.05, a)} y={290} size={230} color={OR}>JARVIS</Serif>
      <Burst x={540} y={420} at={L(T.jarvis + 0.1, a)} items={["✨", "⚡"]} n={10} dist={300} />
      <Mascot x={120} y={620} prop="star" at={L(T.jarvis + 0.3, a)} px={9} />
      <div style={{ position: "absolute", right: 70, top: 680 }}><Pill at={L(T.jarvis + 0.4, a)} bg="#fff" color={INK}>🤖 an AI that uses your computer</Pill></div>
    </>
  );
};
const Catch: React.FC = () => {
  const a = 19.45;
  return (
    <>
      <Serif at={L(20.2, a)} y={190} size={100} color="#fff">one small catch…</Serif>
      <Serif at={L(T.small - 0.1, a)} y={320} size={84} color={GOLD}>(not so small 😬)</Serif>
    </>
  );
};
const Price: React.FC = () => {
  const frame = useCurrentFrame(); const a = 22.45;
  const bar = (y: number, at: number, w: number, lab: string, name: string, c: string) => {
    const k = interpolate(frame, [L(at, a), L(at, a) + 16], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
    return frame < L(at, a) ? null : (
      <div style={{ position: "absolute", left: 60, top: y }}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: "#6B6F78", marginBottom: 10 }}>{name}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}><div style={{ height: 70, width: w * k, borderRadius: 16, background: c, boxShadow: "0 12px 26px rgba(40,30,20,0.15)" }} /><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 60, color: INK, opacity: k }}>{lab}</div></div>
      </div>
    );
  };
  const st = pop(frame, L(T.pay - 0.2, a), 10);
  return (
    <>
      <Serif at={L(T.chatgpt - 0.2, a)} y={70} size={70}>you need <span style={{ color: OR }}>ChatGPT Pro</span></Serif>
      {bar(200, T.d200 - 0.5, 320, "$100/mo", "ChatGPT Pro", "#B9B2A6")}
      {bar(360, T.d200, 640, "$200/mo", "ChatGPT Pro · higher tier", RED)}
      <div style={{ position: "absolute", left: 60, top: 540 }}><Pill at={L(T.more, a)} bg="#fff" color={INK} size={30}>💼 or a Business Premium seat</Pill></div>
      <div style={{ position: "absolute", left: 60, top: 630, fontFamily: MONO, fontSize: 22, color: "#8A8478", opacity: fadeIn(frame, L(T.more + 0.3, a)) }}>source: OpenAI Help · Freefall site</div>
      {st > 0 && <div style={{ position: "absolute", right: 50, top: 530, transform: `rotate(-6deg) scale(${0.6 + 0.4 * st})`, opacity: Math.min(1, st * 1.4), border: `7px solid ${RED}`, color: RED, background: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 52, padding: "8px 24px", borderRadius: 16, letterSpacing: 2 }}>NOT PAYING THAT</div>}
      <Burst x={820} y={580} at={L(T.pay, a)} items={["💸", "😤"]} n={8} dist={170} />
      <Mascot x={830} y={720} at={L(T.pay + 0.2, a)} px={8} />
    </>
  );
};
const Dev: React.FC = () => {
  const a = 32.5;
  return (
    <>
      <Serif at={L(32.6, a)} y={90} size={84}>so <span style={{ color: OR }}>one developer</span></Serif>
      <Card x={160} y={240} w={760} h={240} at={L(T.developer - 0.3, a)}>
        <div style={{ display: "flex", alignItems: "center", gap: 28, padding: "40px 40px" }}>
          <div style={{ width: 150, height: 150, borderRadius: 99, background: "#F1EDE5", display: "grid", placeItems: "center", flex: "none" }}><Logo n="github" s={110} /></div>
          <div><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 52, color: INK }}>@walidboulanouar</div><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, color: "#6B6F78", marginTop: 6 }}>on GitHub</div></div>
        </div>
      </Card>
      <Serif at={L(T.reverse - 0.1, a)} y={540} size={92} color={OR}>reverse-engineered it 🔧</Serif>
      <Mascot x={70} y={680} prop="key" at={L(T.reverse + 0.4, a)} px={8} />
    </>
  );
};
const Reveal: React.FC = () => {
  const a = 36.4;
  return (
    <Stage>
      <Serif at={L(T.freefall - 0.1, a)} y={140} size={180}>Free<span style={{ color: OR }}>fall</span></Serif>
      <Card x={60} y={390} w={960} h={654} at={3}>
        <MacBar title="walidboulanouar.github.io/freefall" dark={false} />
        <Shot2 img="b/r30/site_hero.png" w={960} h={600} z={[1, 1.07]} o="50% 20%" len={4.8} />
      </Card>
      <Row y={1100} gap={18}><Pill at={L(T.open - 0.5, a)} bg={INK} color={GOLD}>🔓 open source</Pill><Pill at={L(T.open - 0.1, a)} bg="#fff" color={INK}>MIT</Pill><Pill at={L(T.open + 0.3, a)} bg={MINT}>💸 $0</Pill></Row>
      <Mascot x={470} y={1230} prop="key" at={L(T.open + 0.5, a)} px={9} />
    </Stage>
  );
};
const Models: React.FC = () => {
  const frame = useCurrentFrame(); const a = 41.2;
  const tiles: [string | null, string, string, number][] = [["chatgpt", "ChatGPT", "OpenAI", T.chatgpt2 - 0.1], ["claude", "Claude", "Anthropic", T.claude - 0.1], ["gemini", "Gemini", "Google", T.gemini - 0.1], ["openrouter", "Grok", "via OpenRouter", T.grok - 0.1], ["ollama", "Open source", "Ollama · LM Studio", T.any - 0.1], [null, "Any model", "you choose", T.any + 0.5]];
  return (
    <>
      <Serif at={L(41.3, a)} y={60} size={76}>not stuck with <span style={{ color: OR }}>ChatGPT</span></Serif>
      {tiles.map(([lg, t, sub, at], i) => { const k = pop(frame, L(at, a)); if (frame < L(at, a)) return null; const x = 60 + (i % 3) * 330, y = 200 + Math.floor(i / 3) * 280; return (
        <div key={i} style={{ position: "absolute", left: x, top: y, width: 300, height: 250, borderRadius: 28, background: i === 5 ? OR : "#fff", boxShadow: "0 24px 50px rgba(40,30,20,0.16)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5) }}>
          {lg ? <Logo n={lg} s={84} /> : <div style={{ fontSize: 80, color: "#fff", fontWeight: 900, lineHeight: 1 }}>∞</div>}
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 38, color: i === 5 ? "#fff" : INK }}>{t}</div>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 22, color: i === 5 ? "#FFE3D6" : "#6B6F78" }}>{sub}</div>
        </div>); })}
      <div style={{ position: "absolute", left: 60, top: 770, fontFamily: MONO, fontSize: 22, color: "#8A8478", opacity: fadeIn(frame, L(T.any + 0.6, a)) }}>source: Freefall README</div>
    </>
  );
};
const Hard: React.FC = () => {
  const frame = useCurrentFrame(); const a = 49.4;
  return (
    <>
      <Serif at={L(T.setup - 0.2, a)} y={120} size={90}>“the setup must be</Serif>
      <div style={{ position: "absolute", left: 0, right: 0, top: 240, display: "flex", justifyContent: "center" }}>
        <div style={{ position: "relative" }}><Serif at={L(T.difficult - 0.1, a)} y={0} size={120} color={RED}>difficult”</Serif><div style={{ position: "relative", width: 560, height: 130 }}><Strike at={L(T.not - 0.1, a)} w={560} /></div></div>
      </div>
      <Serif at={L(T.not, a)} y={430} size={130} color={MINT}>it's not ✨</Serif>
      <Mascot x={80} y={600} prop="broom" at={L(T.not + 0.1, a)} px={9} />
      <div style={{ position: "absolute", left: 330, top: 640, fontSize: 64, opacity: fadeIn(frame, L(51.0, a)), transform: `rotate(${Math.sin(frame / 4) * 8}deg)` }}>😰</div>
    </>
  );
};
const Setup: React.FC = () => {
  const frame = useCurrentFrame(); const a = 54.5;
  const cmd = "curl -fsSL https://walidboulanouar.github.io/freefall/install.sh | sh";
  const perm = frame >= L(T.screen - 0.5, a);
  const tog: [string, number][] = [["Screen Recording", T.screen], ["Accessibility", T.access], ["Microphone", T.mic]];
  return (
    <>
      <Row y={50}><Pill at={2} bg={INK} color={GOLD}>⚙️ SETUP · 3 STEPS</Pill></Row>
      {!perm && <>
        <Card x={60} y={150} w={960} h={330} dark at={3}>
          <MacBar title="Terminal · step 1" />
          <div style={{ padding: "26px 30px", fontFamily: MONO, fontSize: 32, color: "#D6D9E0", lineHeight: 1.45, wordBreak: "break-all" }}><span style={{ color: MINT }}>$ </span><Typewriter text={cmd} delay={L(T.install - 0.3, a)} cps={45} caret caretColor={GOLD} /></div>
        </Card>
        <div style={{ position: "absolute", left: 60, top: 520 }}><Pill at={L(T.agent - 0.4, a)} bg="#fff" color={INK}>🤖 or give it to your AI agent</Pill></div>
        <div style={{ position: "absolute", left: 60, top: 620 }}><Pill at={L(T.paste - 0.2, a)} bg={INK} color="#fff">⌨️ or paste it in Terminal</Pill></div>
        <Mascot x={800} y={560} prop="key" at={L(T.agent, a)} px={8} />
      </>}
      {perm && <>
        <Card x={60} y={150} w={960} h={520} at={L(T.screen - 0.5, a)}>
          <MacBar title="System Settings · Privacy & Security" dark={false} />
          <div style={{ padding: "16px 36px" }}>
            {tog.map(([t, at], i) => { const on = interpolate(frame, [L(at, a), L(at, a) + 6], [0, 1], clamp); return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 22, padding: "26px 0", borderBottom: i < 2 ? "2px solid #EEEAE2" : undefined }}>
                <div style={{ width: 66, height: 66, borderRadius: 16, background: "#F1EDE5", display: "grid", placeItems: "center", fontSize: 36 }}>{["🖥️", "♿", "🎙️"][i]}</div>
                <div style={{ flex: 1, fontFamily: INTER, fontWeight: 800, fontSize: 40, color: INK }}>{t}</div>
                <div style={{ width: 110, height: 62, borderRadius: 31, background: on > 0.5 ? MINT : "#D5D1C8", position: "relative" }}><div style={{ position: "absolute", top: 5, left: 5 + 48 * on, width: 52, height: 52, borderRadius: 26, background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.25)" }} /></div>
              </div>); })}
          </div>
        </Card>
        <Serif at={L(T.thats - 0.05, a)} y={710} size={96} color={MINT}>that's it ✓</Serif>
      </>}
    </>
  );
};
const Ready: React.FC = () => {
  const a = 64.8;
  return (
    <>
      <Serif at={L(64.85, a)} y={80} size={84}>your own <span style={{ color: OR }}>JARVIS</span> ✓</Serif>
      <Serif at={L(T.way - 0.3, a)} y={300} size={110} color={OR}>oh, and…</Serif>
      <Serif at={L(T.only - 0.3, a)} y={450} size={80}>it's not the only one 👀</Serif>
      <Mascot x={110} y={620} prop="glass" at={L(T.only, a)} px={9} />
    </>
  );
};
const Vega: React.FC = () => {
  const a = 69.55;
  return (
    <>
      <Row y={50}><Pill at={2} bg={INK} color={GOLD}>➕ ANOTHER ONE</Pill></Row>
      <Card x={110} y={160} w={860} h={210} at={L(T.laya - 0.7, a)}>
        <div style={{ display: "flex", alignItems: "center", gap: 26, padding: "36px 36px" }}>
          <div style={{ width: 130, height: 130, borderRadius: 99, background: OR, color: "#fff", display: "grid", placeItems: "center", fontFamily: INTER, fontWeight: 900, fontSize: 52, flex: "none" }}>NM</div>
          <div><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 50, color: INK }}>Nandakishor M</div><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, color: "#6B6F78", marginTop: 4 }}>creator of the Laya model</div></div>
        </div>
      </Card>
      <Serif at={L(T.vega - 0.1, a)} y={420} size={150} color={OR}>Vegaflow</Serif>
      <Row y={600} gap={18}><Pill at={L(T.same - 0.3, a)} bg="#fff" color={INK}>🎙️ same idea</Pill><Pill at={L(T.free - 0.1, a)} bg={MINT}>✓ free</Pill><Pill at={L(T.mac - 0.1, a)} bg={INK}>🍎 on your Mac</Pill></Row>
    </>
  );
};
const Guide: React.FC = () => {
  const frame = useCurrentFrame(); const a = 77.85;
  const items: [string, number][] = [["Install Freefall", T.set + 0.2], ["Pick your model", T.set + 1.1], ["Give the 3 permissions", T.set + 2.0], ["Just talk", T.set + 2.9]];
  return (
    <>
      <Serif at={L(78.0, a)} y={60} size={84}>set it up in <span style={{ color: OR }}>minutes</span></Serif>
      <Card x={80} y={190} w={920} h={480} at={L(78.2, a)}>
        <div style={{ display: "flex", gap: 34, padding: "40px 40px" }}>
          <div style={{ width: 200, height: 260, borderRadius: 16, background: RED, color: "#fff", display: "grid", placeItems: "center", fontFamily: INTER, fontWeight: 900, fontSize: 54, flex: "none", boxShadow: "0 16px 30px rgba(40,30,20,0.2)" }}>PDF</div>
          <div style={{ flex: 1 }}>{items.map(([t, at], i) => { const k = interpolate(frame, [L(at, a), L(at, a) + 6], [0, 1], clamp); return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 26, opacity: 0.35 + 0.65 * k }}>
              <div style={{ width: 50, height: 50, borderRadius: 12, border: `4px solid ${k > 0.5 ? MINT : "#C9C2B5"}`, background: k > 0.5 ? MINT : "transparent", color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 32 }}>{k > 0.5 ? "✓" : ""}</div>
              <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 38, color: INK }}>{t}</div>
            </div>); })}</div>
        </div>
      </Card>
      <div style={{ position: "absolute", left: 80, top: 710 }}><Pill at={L(T.pdf - 0.1, a)} bg={INK} color={GOLD}>📘 free PDF · aiwithkalyan.com</Pill></div>
    </>
  );
};
const Comment: React.FC = () => { // full face with an Instagram comment box
  const frame = useCurrentFrame(); const a = 82.95;
  const word = "FREEFALL"; const n = Math.floor(interpolate(frame, [L(T.emoji - 0.2, a), L(T.emoji - 0.2, a) + 18], [0, word.length], clamp));
  const sent = frame >= L(T.comments, a) + 10; const dm = pop(frame, L(T.dms - 0.9, a), 10);
  return (
    <>
      {dm <= 0 && <Card x={70} y={140} w={940} h={300} at={L(T.emoji - 0.7, a)}>
        <div style={{ padding: "28px 34px" }}>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: "#6B6F78" }}>💬 Add a comment…</div>
          <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 18 }}>
            <div style={{ width: 70, height: 70, borderRadius: 99, background: `linear-gradient(135deg, ${GOLD}, ${OR})`, flex: "none" }} />
            <div style={{ flex: 1, borderBottom: `4px solid ${INK}`, fontFamily: INTER, fontWeight: 900, fontSize: 66, letterSpacing: 2, color: INK, minHeight: 80 }}>{word.slice(0, n)}<span style={{ opacity: n < word.length && Math.floor(frame / 8) % 2 ? 1 : 0 }}>|</span></div>
            <div style={{ width: 84, height: 84, borderRadius: 99, background: sent ? MINT : OR, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 40 }}>{sent ? "✓" : "➤"}</div>
          </div>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 26, color: "#6B6F78", marginTop: 14 }}>(or drop any emoji 🔥)</div>
        </div>
      </Card>}
      {dm > 0 && <div style={{ position: "absolute", left: 70, right: 70, top: 180, opacity: Math.min(1, dm * 1.4), transform: `translateY(${(1 - dm) * -30}px)`, background: "#fff", borderRadius: 26, padding: "22px 28px", display: "flex", alignItems: "center", gap: 20, boxShadow: "0 24px 50px rgba(0,0,0,0.3)" }}>
        <Logo n="instagram" s={60} />
        <div><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 32, color: INK }}>ai_with_kalyan sent you a message</div><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#6B6F78" }}>📎 Freefall setup guide.pdf</div></div>
      </div>}
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 14, f(OUTRO)], [1, 0], clamp);
  const tap = 34; const on = frame >= tap; const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={420}><Pill at={2} bg={INK} color={GOLD}>🔓 OPEN-SOURCE FIND</Pill></Row>
        <Serif at={6} y={540} size={170}>Free<span style={{ color: OR }}>fall</span></Serif>
        <Row y={780}><Pill at={10} bg={OR}>💬 comment FREEFALL</Pill></Row>
        <Row y={880}><Pill at={14} bg="#fff" color={INK} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
        <Row y={990}><div style={{ transform: `scale(${press})` }}><Pill at={18} bg={on ? "#fff" : INK} color={on ? INK : "#fff"}>{on ? "✓ following @ai_with_kalyan" : "➕ follow @ai_with_kalyan"}</Pill></div></Row>
        <div style={{ position: "absolute", left: interpolate(frame, [18, tap], [820, 640], clamp), top: interpolate(frame, [18, tap], [1150, 1020], clamp), fontSize: 64, opacity: frame > 18 && frame < tap + 16 ? 1 : 0 }}>👆</div>
        <Burst x={540} y={1020} at={tap} items={["💛", "✨"]} n={10} dist={170} />
        <Mascot x={470} y={1190} prop="star" at={12} px={11} />
      </div>
    </Stage>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 4.3, kind: "face", C: Start },
  { a: 4.3, b: 8.3, kind: "split", C: Predict },
  { a: 8.3, b: 10.4, kind: "full", C: RepoReveal },
  { a: 10.4, b: 17.4, kind: "split", C: Recap },
  { a: 17.4, b: 19.45, kind: "split", C: Jarvis },
  { a: 19.45, b: 22.45, kind: "face", C: Catch },
  { a: 22.45, b: 32.5, kind: "split", C: Price },
  { a: 32.5, b: 36.4, kind: "split", C: Dev },
  { a: 36.4, b: 41.2, kind: "full", C: Reveal },
  { a: 41.2, b: 49.4, kind: "split", C: Models },
  { a: 49.4, b: 54.5, kind: "split", C: Hard },
  { a: 54.5, b: 64.8, kind: "split", C: Setup },
  { a: 64.8, b: 69.55, kind: "split", C: Ready },
  { a: 69.55, b: 77.85, kind: "split", C: Vega },
  { a: 77.85, b: 82.95, kind: "split", C: Guide },
  { a: 82.95, b: D.duration, kind: "face", C: Comment },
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
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", boxShadow: "0 30px 60px rgba(40,30,20,0.22)", background: "#000" }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
      </div>
      {/* the pop-out: the cut-out person, only above the card edge */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 2, overflow: "hidden", filter: "drop-shadow(0 10px 14px rgba(40,30,20,0.25))" }}>
        <OffthreadVideo src={staticFile(MATTE)} transparent muted startFrom={offset} style={{ position: "absolute", left: p.left, top: p.top, width: vw, height: vh }} />
      </div>
    </Stage>
  );
};
const Shot: React.FC<{ s: Seg; prev?: Seg }> = ({ s, prev }) => {
  const frame = useCurrentFrame(); const { durationInFrames: dur } = useVideoConfig(); void dur;
  const k = prev && prev.kind === s.kind ? 1 : interpolate(frame, [0, 5], [0, 1], clamp);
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
const KEY = /^(Skydive|Freefall|JARVIS|Jarvis|ChatGPT|\$200|Claude|Gemini|Grok|free|PDF|Vegaflow|open)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t >= T.emoji - 0.7 || (t >= 0.6 && t < 4.2 && false)) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t); const inCut = false;
  const top = inCut ? 1500 : s.kind === "split" ? 1640 : s.kind === "face" ? 1450 : 1700;
  return (
    <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px", ...(s.kind === "full" && !inCut ? { background: INK, borderRadius: 999, padding: "10px 30px" } : {}) }}>
        {c.words.map((w, i) => {
          const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 68, letterSpacing: -1.5, color: KEY.test(word) ? GOLD : "#fff", opacity: on ? 1 : 0.55, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block", textShadow: s.kind === "full" && !inCut ? undefined : "0 4px 14px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.8)" }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel30b: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    ...SEGS.slice(1).map((s): [number, string, number] => [s.a, s.kind === "full" ? "swish" : "click", 0.07]),
    [0.1, "pop", 0.12], [T.launched, "pop", 0.1], [T.open1 + 0.4, "pop", 0.1], [T.here - 0.9, "8bit_coin", 0.07], [T.here - 0.2, "ding", 0.1],
    [T.work - 0.2, "pop", 0.1], [T.touch - 0.1, "pop", 0.1], [T.jarvis, "impact", 0.08], [T.small - 0.1, "pop", 0.1],
    [T.d200 - 0.5, "pop", 0.1], [T.d200, "pop", 0.12], [T.more, "pop", 0.08], [T.pay - 0.2, "impact", 0.09],
    [T.developer - 0.3, "pop", 0.1], [T.reverse - 0.1, "pop", 0.1], [T.freefall - 0.1, "8bit_levelup", 0.06], [T.open - 0.5, "pop", 0.1], [T.open + 0.3, "8bit_coin", 0.07],
    [T.chatgpt2 - 0.1, "pop", 0.1], [T.claude - 0.1, "pop", 0.1], [T.gemini - 0.1, "pop", 0.1], [T.grok - 0.1, "pop", 0.1], [T.any - 0.1, "pop", 0.1], [T.any + 0.5, "pop", 0.1],
    [T.not - 0.1, "swish", 0.07], [T.install - 0.3, "typing", 0.12], [T.agent - 0.4, "pop", 0.1], [T.paste - 0.2, "pop", 0.1], [T.screen, "click", 0.14], [T.access, "click", 0.14], [T.mic, "click", 0.14], [T.thats, "ding", 0.1],
    [T.way - 0.3, "pop", 0.1], [T.only - 0.3, "pop", 0.1], [T.laya - 0.7, "pop", 0.1], [T.vega - 0.1, "pop", 0.12], [T.free - 0.1, "pop", 0.1], [T.mac - 0.1, "pop", 0.1],
    [T.set + 0.2, "ding", 0.06], [T.set + 1.1, "ding", 0.06], [T.set + 2.0, "ding", 0.06], [T.set + 2.9, "ding", 0.06],
    [T.emoji - 0.2, "typing", 0.12], [T.comments + 0.33, "notify", 0.1], [T.dms - 0.9, "notify", 0.12], [D.duration + 0.05, "8bit_levelup", 0.07], [D.duration + 1.13, "click", 0.2],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf * punch})`, transformOrigin: "50% 38%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((s, i) => (s.kind === "face" && !s.C ? null : (
        <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
          {s.kind === "face" ? s.C && <s.C /> : <Shot s={s} prev={SEGS[i - 1]} />}
        </Sequence>
      )))}
      <Captions />
      <Audio src={staticFile("r/r30_aroll.mp4")} />
      <Music src="r/r30_bed.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
