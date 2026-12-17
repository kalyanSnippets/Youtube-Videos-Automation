import React, { createContext, useContext } from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INTER, MONO } from "./lib";
import WORDS from "../public/r/r30_words.json";
import FACE from "../public/r/r30_face.json";

/* Reel 30: Freefall (open-source Skydive), same look as Reel 29 v4.
   Based on Reel 29 v2: ChatGPT Skydive, "tech news explainer" style.
   Calm newsroom look: you full screen with lower thirds; OpenAI demos in a framed player with you in a round bubble;
   numbered fact boards with sources; sentence subtitles. Natural speed (1.0x). 1080x1920 @30. */

const FPS = 30;
type Wd = { w: string; s: number; e: number };
const WS = (WORDS as { words: Wd[] }).words;
const DUR = (WORDS as { duration: number }).duration;
export const R30_FRAMES = Math.round((DUR + 2.4) * FPS);
const fr = (s: number) => Math.round(s * FPS);
const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const Abs = createContext(0);
const useF = () => useContext(Abs);
const q = (w: string, near: number) => {
  let best = near, d = 1e9;
  for (const x of WS) {
    const k = x.w.replace(/[.,!?]/g, "").toLowerCase();
    if (k === w.toLowerCase() && Math.abs(x.s - near) < d) { d = Math.abs(x.s - near); best = x.s; }
  }
  return best;
};

/* palette: newsroom navy + white cards + one blue accent */
const C = { bg: "#0A0F1C", navy: "#101a2e", card: "#FFFFFF", ink: "#0E1116", mute: "#5B6474", blue: "#2563EB", sky: "#7DB4FF", yel: "#FFD43B", red: "#E5484D", green: "#12B886", line: "#E6E9EF" };
const ease = Easing.bezier(0.25, 0.8, 0.25, 1);
const inn = (f: number, at: number, d = 14) => interpolate(f, [fr(at), fr(at) + d], [0, 1], { ...cl, easing: ease });
const vis = (f: number, a: number, b = 1e9, fi = 10, fo = 10) => interpolate(f, [fr(a), fr(a) + fi, fr(b) - fo, fr(b)], [0, 1, 1, 0], cl);

/* ---------- logos ---------- */
const LOGO: Record<string, [string, string?]> = { chatgpt: ["chatgpt.svg"], illustrator: ["illustrator.svg"], premiere: ["premiere.svg"], youtube: ["youtube.svg", "#FF0033"], instagram: ["instagram.svg", "#E4405F"], apple: ["apple.svg", "#0E1116"], claude: ["claude.svg", "#D97757"], gemini: ["googlegemini.svg", "#8E75F2"], ollama: ["ollama.svg", "#0E1116"], openrouter: ["openrouter.svg", "#6566F1"], github: ["github.svg", "#0E1116"], anthropic: ["anthropic.svg", "#0E1116"] };
const Logo: React.FC<{ n: string; s?: number; c?: string; style?: React.CSSProperties }> = ({ n, s = 60, c, style }) => {
  const [file, tint] = LOGO[n];
  const url = staticFile(`b/l2/logo/${file}`);
  const col = c ?? tint;
  if (col) return <div style={{ width: s, height: s, flex: "none", background: col, WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center", ...style }} />;
  return <img src={url} style={{ width: s, height: s, objectFit: "contain", flex: "none", ...style }} />;
};

/* ---------- the speaker ---------- */
const faceAt = (t: number) => {
  const F = FACE as { t: number[]; cx: number[]; cy: number[]; h: number[] };
  const i = Math.max(0, Math.min(F.t.length - 2, Math.floor(t / 0.2)));
  const k = Math.max(0, Math.min(1, (t - F.t[i]) / 0.2));
  const g = (a: number[]) => a[i] + (a[i + 1] - a[i]) * k;
  return { cx: g(F.cx), cy: g(F.cy), h: g(F.h) };
};
const ARollVid: React.FC<{ style?: React.CSSProperties }> = ({ style }) => {
  const off = useF() - useCurrentFrame();
  return <OffthreadVideo muted startFrom={off} src={staticFile("r/r30_aroll.mp4")} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, ...style }} />;
};
const FaceShot: React.FC<{ z?: [number, number]; len: number }> = ({ z = [1.0, 1.04], len }) => {
  const r = useCurrentFrame();
  const t = useF() / FPS;
  const k = interpolate(r, [0, fr(len)], z, cl);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ transform: `scale(${k})`, transformOrigin: `${faceAt(t).cx / 10.8}% 38%` }}><ARollVid /></AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.25) 0%, transparent 14%, transparent 58%, rgba(0,0,0,0.45) 100%)" }} />
    </AbsoluteFill>
  );
};
/* ---------- newsroom furniture ---------- */
const NewsBug: React.FC = () => {
  const f = useF();
  const p = inn(f, 0.3, 16);
  return (
    <div style={{ position: "absolute", left: 40, top: 70, display: "flex", alignItems: "stretch", opacity: p * vis(f, 0, DUR + 0.2), transform: `translateX(${(1 - p) * -40}px)`, fontFamily: INTER, boxShadow: "0 8px 30px rgba(0,0,0,0.35)", borderRadius: 10, overflow: "hidden" }}>
      <div style={{ background: C.red, color: "#fff", fontWeight: 900, fontSize: 26, letterSpacing: 2, padding: "10px 16px" }}>AI NEWS</div>
      <div style={{ background: "#fff", color: C.ink, fontWeight: 800, fontSize: 26, padding: "10px 18px", display: "flex", alignItems: "center", gap: 10 }}><Logo n="github" s={30} />Freefall · open-source Skydive</div>
    </div>
  );
};
const LowerThird: React.FC<{ at: number; until: number; kicker: string; title: React.ReactNode; y?: number; strikeAt?: number }> = ({ at, until, kicker, title, y = 1160, strikeAt }) => {
  const f = useF();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  const p = inn(f, at, 16);
  const p2 = inn(f, at + 0.15, 16);
  const st = strikeAt ? inn(f, strikeAt, 10) : 0;
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: y, opacity: o, fontFamily: INTER }}>
      <div style={{ display: "inline-block", background: C.blue, color: "#fff", fontWeight: 900, fontSize: 26, letterSpacing: 2.5, padding: "8px 16px", borderRadius: "10px 10px 0 0", transform: `translateX(${(1 - p) * -60}px)`, opacity: p }}>{kicker}</div>
      <div style={{ background: "#fff", color: C.ink, fontWeight: 800, fontSize: 50, lineHeight: 1.15, letterSpacing: -0.5, padding: "18px 26px", borderRadius: "0 14px 14px 14px", boxShadow: "0 16px 40px rgba(0,0,0,0.35)", clipPath: `inset(0 ${(1 - p2) * 100}% 0 0)`, position: "relative" }}>
        {title}
        {strikeAt !== undefined && <div style={{ position: "absolute", left: 22, top: "50%", height: 6, width: `${st * 88}%`, background: C.red, borderRadius: 4 }} />}
      </div>
    </div>
  );
};

/* ---------- subtitles: calm sentence chunks ---------- */
type Chunk = { words: Wd[]; s: number; e: number };
const CHUNKS: Chunk[] = (() => {
  const out: Chunk[] = [];
  let cur: Wd[] = [];
  const push = () => { if (cur.length) out.push({ words: cur, s: cur[0].s, e: cur[cur.length - 1].e }); cur = []; };
  WS.forEach((w, i) => {
    const prev = WS[i - 1];
    if (cur.length && prev && w.s - prev.e > 0.45) push();
    const len = cur.reduce((a, b) => a + b.w.length + 1, 0) + w.w.length;
    if (cur.length >= 6 || (cur.length && len > 30)) push();
    cur.push(w);
    if (/[.?!]$/.test(w.w)) push();
  });
  push();
  return out.map((c, i) => ({ ...c, e: Math.min(out[i + 1]?.s ?? c.e + 0.5, c.e + 0.4) }));
})();
const KEYW = new Set(["skydive", "chatgpt", "freefall", "jarvis", "$200", "open", "source", "claude", "gemini", "grok", "terminal", "free", "pdf", "vegaflow", "emoji", "dms", "laptop"]);
const Subs: React.FC<{ yOf: (t: number) => number; hide: [number, number][] }> = ({ yOf, hide }) => {
  const f = useF();
  const t = f / FPS;
  if (hide.some(([a, b]) => t >= a && t < b)) return null;
  const c = CHUNKS.find((x) => t >= x.s && t < x.e);
  if (!c) return null;
  const o = interpolate(f, [fr(c.s), fr(c.s) + 3], [0, 1], cl);
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: yOf(t), display: "flex", justifyContent: "center", opacity: o }}>
      <div style={{ background: "rgba(8,11,20,0.78)", borderRadius: 14, padding: "12px 22px", maxWidth: 940, textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 48, lineHeight: 1.25, color: "#fff" }}>
        {c.words.map((w, i) => {
          const k = KEYW.has(w.w.replace(/[.,!?']/g, "").toLowerCase().replace(/s$/, "") ) || KEYW.has(w.w.replace(/[.,!?']/g, "").toLowerCase());
          return <span key={i} style={{ color: t >= w.s && k ? C.yel : t >= w.s ? "#fff" : "rgba(255,255,255,0.6)" }}>{w.w}{i < c.words.length - 1 ? " " : ""}</span>;
        })}
      </div>
    </div>
  );
};

/* ---------- demo player: framed 16:9 clip over its own blur ---------- */
const Player: React.FC<{ src: string; from: number; rate?: number; len: number; label: string; z?: [number, number]; children?: React.ReactNode }> = ({ src, from, rate = 1, len, label, z = [1.0, 1.06], children }) => {
  const r = useCurrentFrame();
  const k = interpolate(r, [0, fr(len)], z, cl);
  const p = interpolate(r, [0, 12], [0, 1], { ...cl, easing: ease });
  const W = 1000, H = 562;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <OffthreadVideo muted src={staticFile(src)} startFrom={fr(from)} playbackRate={rate} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(46px) brightness(0.35) saturate(1.1)", transform: "scale(1.2)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,15,28,0.2), rgba(10,15,28,0.75) 60%, rgba(10,15,28,0.95))" }} />
      <div style={{ position: "absolute", left: 40, top: 170, width: W, height: H, borderRadius: 22, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.6)", border: "2px solid rgba(255,255,255,0.12)", opacity: p, transform: `translateY(${(1 - p) * 30}px)` }}>
        <div style={{ width: "100%", height: "100%", transform: `scale(${k})` }}>
          <OffthreadVideo muted src={staticFile(src)} startFrom={fr(from)} playbackRate={rate} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 40, top: 170 + H + 14, fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: 1.5, color: "#9fb0c8", opacity: p }}>▶ {label}</div>
      {children}
    </AbsoluteFill>
  );
};
/* plain info board (no clip) */
const Board: React.FC<{ title: string; kicker: string; children?: React.ReactNode }> = ({ title, kicker, children }) => {
  const r = useCurrentFrame();
  const p = interpolate(r, [0, 14], [0, 1], { ...cl, easing: ease });
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 700px at 70% 20%, ${C.blue}33, transparent 70%), radial-gradient(700px 600px at 10% 90%, ${C.sky}14, transparent 70%)` }} />
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />
      <div style={{ position: "absolute", left: 60, top: 190, right: 60, opacity: p, transform: `translateY(${(1 - p) * 20}px)`, fontFamily: INTER }}>
        <div style={{ color: C.sky, fontFamily: MONO, fontWeight: 700, fontSize: 28, letterSpacing: 3 }}>{kicker}</div>
        <div style={{ color: "#fff", fontWeight: 900, fontSize: 68, letterSpacing: -1.5, lineHeight: 1.05, marginTop: 10 }}>{title}</div>
      </div>
      {children}
    </AbsoluteFill>
  );
};
const Card: React.FC<{ at: number; top: number; children: React.ReactNode; left?: number; right?: number; dark?: boolean; style?: React.CSSProperties }> = ({ at, top, children, left = 60, right = 60, dark, style }) => {
  const f = useF();
  const p = inn(f, at, 14);
  if (p <= 0) return null;
  return (
    <div style={{ position: "absolute", left, right, top, opacity: p, transform: `translateY(${(1 - p) * 26}px)`, background: dark ? "#141d31" : C.card, color: dark ? "#fff" : C.ink, borderRadius: 22, padding: "24px 28px", fontFamily: INTER, boxShadow: "0 18px 50px rgba(0,0,0,0.4)", border: dark ? "1.5px solid rgba(255,255,255,0.12)" : "none", ...style }}>{children}</div>
  );
};
const Num: React.FC<{ n: string; c?: string }> = ({ n, c = C.blue }) => <div style={{ width: 56, height: 56, borderRadius: 14, background: c, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 28, flex: "none", fontFamily: MONO }}>{n}</div>;
const Mark: React.FC<{ at: number; ok: boolean }> = ({ at, ok }) => {
  const f = useF();
  const p = interpolate(f, [fr(at), fr(at) + 8], [0, 1], { ...cl, easing: Easing.bezier(0.3, 1.5, 0.5, 1) });
  return <div style={{ width: 54, height: 54, borderRadius: 27, background: ok ? C.green : C.red, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 32, transform: `scale(${p})`, flex: "none", marginLeft: "auto" }}>{ok ? "✓" : "✕"}</div>;
};

/* ---------- cues (s) ---------- */
const T = {
  launched: q("launched", 2.8), somebody: q("somebody", 4.8), here: q("here", 9.8), skydive2: q("skydive", 11.4), talk: q("talk", 13.2), work: q("work", 14.9), touch: q("touch", 16.8), jarvis: q("jarvis", 18.1),
  catch: q("catch", 20.7), chatgpt: q("chatgpt", 24.5), d200: q("$200", 26.5), more: q("more", 28.4), pay: q("pay", 31.5),
  developer: q("developer", 34.5), reverse: q("reverse", 35.6), freefall: q("freefall", 38.3), open: q("open", 40.3), stuck: q("stuck", 43.0), chatgpt2: q("chatgpt", 43.6),
  claude: q("claude", 45.4), gemini: q("gemini", 46.0), grok: q("grok", 46.6), any: q("any", 47.9), setup: q("setup", 52.1), not: q("not", 54.4),
  install: q("install", 56.3), agent: q("agent", 58.2), paste: q("paste", 59.3), terminal: q("terminal", 60.1), screen: q("screen", 61.6), access: q("accessibility", 62.7), mic: q("microphone", 63.4), thats: q("that's", 64.3),
  jarvis2: q("jarvis", 65.2), way: q("way", 67.1), only: q("only", 68.8), laya: q("laya", 71.2), vega: q("vegaflow", 73.4), same: q("same", 75.7), free: q("free", 76.9), mac: q("mac", 77.7),
  setup2: q("set", 78.7), pdf: q("pdf", 82.2), emoji: q("emoji", 84.3), comments: q("comments", 84.9), dms: q("dms", 87.1),
};

/* ---------- real screen in a browser frame, slow pan/zoom, optional highlight ---------- */
type Box = [number, number, number, number]; // x, y, w, h in page css px (1280 x 900 shot)
const Screen: React.FC<{ img: string; url: string; len: number; label: string; z?: [number, number]; o?: [number, number]; hl?: { at: number; box: Box }[]; children?: React.ReactNode }> = ({ img, url, len, label, z = [1.0, 1.08], o = [50, 30], hl = [], children }) => {
  const r = useCurrentFrame();
  const f = useF();
  const k = interpolate(r, [0, fr(len)], z, { ...cl, easing: Easing.inOut(Easing.quad) });
  const p = interpolate(r, [0, 12], [0, 1], { ...cl, easing: ease });
  const W = 1000, H = 600, sc = W / 1280;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Img src={staticFile(img)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(46px) brightness(0.3)", transform: "scale(1.2)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,15,28,0.2), rgba(10,15,28,0.8) 55%, rgba(10,15,28,0.96))" }} />
      <div style={{ position: "absolute", left: 40, top: 160, width: W, borderRadius: 20, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.6)", border: "2px solid rgba(255,255,255,0.14)", opacity: p, transform: `translateY(${(1 - p) * 30}px)`, background: "#0d1117" }}>
        <div style={{ height: 50, background: "#1b2230", display: "flex", alignItems: "center", gap: 10, padding: "0 18px" }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
          <div style={{ marginLeft: 16, flex: 1, background: "#0d1117", borderRadius: 8, color: "#aab6c8", fontFamily: MONO, fontSize: 20, padding: "6px 14px" }}>🔒 {url}</div>
        </div>
        <div style={{ position: "relative", width: W, height: H, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 900 * sc, transform: `scale(${k})`, transformOrigin: `${o[0]}% ${o[1]}%` }}>
            <Img src={staticFile(img)} style={{ width: W, height: 900 * sc }} />
            {hl.map((h, i) => { const q2 = inn(f, h.at, 12); if (q2 <= 0) return null; const [x, y, w, hh] = h.box; return (
              <div key={i} style={{ position: "absolute", left: x * sc - 8, top: y * sc - 6, width: w * sc + 16, height: hh * sc + 12, border: `4px solid ${C.yel}`, borderRadius: 12, opacity: q2, transform: `scale(${1.15 - 0.15 * q2})`, boxShadow: `0 0 0 9999px rgba(0,0,0,${0.35 * q2})` }} />); })}
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 40, top: 160 + 50 + H + 14, fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: 1.5, color: "#9fb0c8", opacity: p }}>▶ {label}</div>
      {children}
    </AbsoluteFill>
  );
};
const Kick: React.FC<{ c?: string; children: React.ReactNode }> = ({ c = C.blue, children }) => <div style={{ color: c, fontWeight: 900, fontSize: 24, letterSpacing: 2 }}>{children}</div>;
const Big: React.FC<{ children: React.ReactNode }> = ({ children }) => <div style={{ fontWeight: 800, fontSize: 40, lineHeight: 1.2, marginTop: 6 }}>{children}</div>;

/* ---------- scenes ---------- */
const RepoReveal: React.FC<{ len: number }> = ({ len }) => {
  const f = useF();
  const n = (Math.round(interpolate(f, [fr(T.here - 0.9), fr(T.here - 0.3)], [0, 22.1], cl) * 10) / 10).toFixed(1);
  return (
    <Screen img="b/r30/gh_top.png" url="github.com/walidboulanouar/freefall" len={len} label="GITHUB · THE REAL REPO" z={[1.0, 1.15]} o={[96, 16]} hl={[{ at: T.here - 0.3, box: [1138, 188, 110, 28] }]}>
      <Card at={T.here - 0.5} top={900} style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <div style={{ fontSize: 64 }}>⭐</div>
        <div><Kick>ALREADY HERE · FREEFALL</Kick><div style={{ fontWeight: 900, fontSize: 64, letterSpacing: -1 }}>{n}K <span style={{ fontSize: 36, color: C.mute, fontWeight: 700 }}>GitHub stars</span></div></div>
      </Card>
    </Screen>
  );
};
const SkydiveRecap: React.FC<{ len: number }> = ({ len }) => (
  <AbsoluteFill>
    <Sequence durationInFrames={fr(3.6)}><PlayerLite src="b/r29/filmA.mp4" rate={0.78} /></Sequence>
    <Sequence from={fr(3.6)}><PlayerLite src="b/r29/filmB.mp4" rate={0.86} /></Sequence>
    <div style={{ position: "absolute", left: 40, top: 160 + 562 + 14, fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: 1.5, color: "#9fb0c8" }}>▶ OPENAI · MEET SKYDIVE</div>
    <Card at={T.skydive2 + 0.3} top={830} dark><Kick c={C.sky}>SKYDIVE, IN ONE LINE</Kick><Big>You <span style={{ color: C.yel }}>talk</span> to your laptop. It does the work.</Big></Card>
    <Card at={T.touch - 0.1} top={1090} style={{ display: "flex", alignItems: "center", gap: 18 }}><div style={{ fontSize: 46 }}>🙌</div><Big>No mouse. No keyboard.</Big></Card>
  </AbsoluteFill>
);
const PlayerLite: React.FC<{ src: string; rate: number }> = ({ src, rate }) => {
  const r = useCurrentFrame();
  const p = interpolate(r, [0, 10], [0, 1], { ...cl, easing: ease });
  const k = interpolate(r, [0, 110], [1, 1.05], cl);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <OffthreadVideo muted src={staticFile(src)} playbackRate={rate} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(46px) brightness(0.32)", transform: "scale(1.2)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,15,28,0.2), rgba(10,15,28,0.8) 55%, rgba(10,15,28,0.96))" }} />
      <div style={{ position: "absolute", left: 40, top: 160, width: 1000, height: 562, borderRadius: 22, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.6)", border: "2px solid rgba(255,255,255,0.12)", opacity: p }}>
        <OffthreadVideo muted src={staticFile(src)} playbackRate={rate} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${k})` }} />
      </div>
    </AbsoluteFill>
  );
};
const PriceScene: React.FC<{ len: number }> = ({ len }) => {
  const f = useF();
  const bars: [string, number, string, number, string][] = [["ChatGPT Pro", 100, "$100/mo", T.d200 - 0.3, "#5b6b85"], ["ChatGPT Pro (higher tier)", 200, "$200/mo", T.d200, C.red]];
  const st = interpolate(f, [fr(T.pay - 0.3), fr(T.pay) + 8], [0, 1], { ...cl, easing: Easing.bezier(0.3, 1.6, 0.5, 1) });
  return (
    <Screen img="b/r30/site_why.png" url="walidboulanouar.github.io/freefall" len={len} label="FREEFALL SITE · WHY FREEFALL" z={[1.0, 1.1]} o={[40, 15]} hl={[{ at: T.chatgpt - 0.2, box: [270, 112, 740, 86] }]}>
      <Card at={T.chatgpt - 0.3} top={860} dark>
        <Kick c={C.red}>THE CATCH · SKYDIVE NEEDS CHATGPT PRO</Kick>
        {bars.map(([t, v, lab, at, c], i) => { const p = inn(f, at, 20); return (
          <div key={i} style={{ marginTop: 18, opacity: Math.min(1, p * 2) }}>
            <div style={{ color: "#cfd8e6", fontWeight: 700, fontSize: 28, marginBottom: 8 }}>{t}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}><div style={{ height: 46, borderRadius: 10, width: Math.max(12, (v / 200) * 640 * p), background: c }} /><div style={{ color: "#fff", fontWeight: 900, fontSize: 42 }}>{lab}</div></div>
          </div>); })}
        <div style={{ color: "#8090a8", fontFamily: MONO, fontSize: 20, marginTop: 16, opacity: inn(f, T.more) }}>or a Business Premium seat · Source: OpenAI Help, Freefall site</div>
      </Card>
      <div style={{ position: "absolute", right: 80, top: 1240, transform: `rotate(-6deg) scale(${st})`, opacity: st > 0 ? 1 : 0, border: `6px solid ${C.red}`, color: C.red, background: "rgba(10,15,28,0.85)", fontFamily: INTER, fontWeight: 900, fontSize: 46, padding: "8px 22px", borderRadius: 14, letterSpacing: 2 }}>NOT PAYING THAT</div>
    </Screen>
  );
};
const DevScene: React.FC<{ len: number }> = ({ len }) => (
  <Screen img="b/r30/gh_readme.png" url="github.com/walidboulanouar/freefall" len={len} label="GITHUB · FREEFALL README" z={[1.0, 1.12]} o={[40, 20]} hl={[{ at: T.freefall, box: [230, 185, 520, 30] }]}>
    <Card at={T.developer - 0.2} top={870} style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <Logo n="github" s={70} />
      <div><Kick>ONE DEVELOPER</Kick><div style={{ fontWeight: 900, fontSize: 44 }}>@walidboulanouar</div><div style={{ color: C.mute, fontWeight: 700, fontSize: 30 }}>rebuilt Skydive from scratch</div></div>
    </Card>
    <Card at={T.freefall - 0.1} top={1110} dark style={{ border: `2px solid ${C.green}` }}>
      <Kick c={C.green}>FREEFALL</Kick>
      <div style={{ display: "flex", gap: 14, marginTop: 12, flexWrap: "wrap" }}>
        {([["Open source", T.freefall + 0.4], ["MIT licence", T.open - 0.3], ["$0", T.open + 0.3]] as [string, number][]).map(([t, at], i) => { const p = inn(useF(), at, 10); return <div key={i} style={{ opacity: p, transform: `scale(${0.8 + 0.2 * p})`, background: i === 2 ? C.green : "rgba(255,255,255,0.1)", color: "#fff", fontWeight: 900, fontSize: 38, padding: "10px 22px", borderRadius: 999 }}>{t}</div>; })}
      </div>
    </Card>
  </Screen>
);
const ModelsScene: React.FC = () => {
  const f = useF();
  const tiles: [string | null, string, string, number][] = [["chatgpt", "ChatGPT", "OpenAI", T.chatgpt2 - 0.1], ["claude", "Claude", "Anthropic", T.claude - 0.1], ["gemini", "Gemini", "Google", T.gemini - 0.1], ["openrouter", "Grok", "via OpenRouter", T.grok - 0.1], ["ollama", "Open source", "Ollama / LM Studio", T.any - 0.1], [null, "Any model", "your choice", T.any + 0.5]];
  return (
    <Board kicker="NOT STUCK WITH CHATGPT" title="Works with any model">
      <div style={{ position: "absolute", left: 60, right: 60, top: 420, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 26 }}>
        {tiles.map(([lg, t, sub, at], i) => { const p = inn(f, at, 12); return (
          <div key={i} style={{ height: 230, background: i === 5 ? C.blue : "#fff", borderRadius: 24, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, opacity: p, transform: `scale(${0.85 + 0.15 * p})`, boxShadow: "0 18px 50px rgba(0,0,0,0.4)", fontFamily: INTER }}>
            {lg ? <Logo n={lg} s={84} /> : <div style={{ fontSize: 76, color: "#fff", fontWeight: 900 }}>∞</div>}
            <div style={{ fontWeight: 900, fontSize: 40, color: i === 5 ? "#fff" : C.ink }}>{t}</div>
            <div style={{ fontWeight: 600, fontSize: 24, color: i === 5 ? "#dbe6ff" : C.mute }}>{sub}</div>
          </div>); })}
      </div>
      <div style={{ position: "absolute", left: 60, top: 1220, fontFamily: MONO, fontSize: 21, color: "#9fb0c8", opacity: inn(f, T.any + 0.6) }}>Source: Freefall README</div>
    </Board>
  );
};
const SetupScene: React.FC = () => {
  const f = useF();
  const cmd = "curl -fsSL https://walidboulanouar.github.io/freefall/install.sh | sh";
  const n = Math.floor(interpolate(f, [fr(T.install - 0.2), fr(T.install) + 30], [0, cmd.length], cl));
  const tog: [string, number][] = [["Screen Recording", T.screen], ["Accessibility", T.access], ["Microphone", T.mic]];
  const done = inn(f, T.thats, 10);
  return (
    <Board kicker="THE SETUP" title="Easier than you think">
      <Card at={T.install - 0.4} top={400} dark style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ height: 44, background: "#1b2230", display: "flex", alignItems: "center", gap: 10, padding: "0 16px" }}>{["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}<div style={{ marginLeft: 10, color: "#9fb0c8", fontFamily: MONO, fontSize: 20 }}>1 · one line in Terminal</div></div>
        <div style={{ padding: "20px 24px", fontFamily: MONO, fontSize: 31, lineHeight: 1.35, color: "#e6edf3", minHeight: 130, wordBreak: "break-all" }}><span style={{ color: C.green }}>$ </span>{cmd.slice(0, n)}<span style={{ opacity: Math.floor(f / 8) % 2 ? 1 : 0 }}>▌</span></div>
      </Card>
      <Card at={T.agent - 0.4} top={680} style={{ display: "flex", alignItems: "center", gap: 18, padding: "18px 24px" }}>
        <Num n="2" /><div style={{ fontWeight: 800, fontSize: 34, flex: 1 }}>…or hand it to your AI agent</div><Logo n="claude" s={50} />
      </Card>
      <Card at={T.screen - 0.5} top={830} style={{ padding: "18px 24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}><Num n="3" /><div style={{ fontWeight: 800, fontSize: 34 }}>Allow 3 Mac permissions</div></div>
        {tog.map(([t, at], i) => { const on = inn(f, at, 8); return (
          <div key={i} style={{ display: "flex", alignItems: "center", marginTop: 14, paddingTop: 12, borderTop: `1.5px solid ${C.line}` }}>
            <div style={{ fontWeight: 700, fontSize: 32, flex: 1 }}>{t}</div>
            <div style={{ width: 92, height: 52, borderRadius: 26, background: on > 0.5 ? C.green : "#D5D9E0", position: "relative" }}><div style={{ position: "absolute", top: 4, left: 4 + 40 * on, width: 44, height: 44, borderRadius: 22, background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.25)" }} /></div>
          </div>); })}
      </Card>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1215, display: "flex", justifyContent: "center", opacity: done, transform: `scale(${0.8 + 0.2 * done})` }}>
        <div style={{ background: C.green, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 44, padding: "12px 30px", borderRadius: 16 }}>✓ That's it. Just talk.</div>
      </div>
    </Board>
  );
};
const VegaScene: React.FC = () => {
  const f = useF();
  return (
    <Board kicker="OH, AND ANOTHER ONE" title="Vegaflow">
      <Card at={T.laya - 0.6} top={420} style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <div style={{ width: 96, height: 96, borderRadius: 48, background: `linear-gradient(135deg, ${C.sky}, ${C.blue})`, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 40, flex: "none" }}>NM</div>
        <div><Kick>MADE BY</Kick><div style={{ fontWeight: 900, fontSize: 44 }}>Nandakishor M</div><div style={{ color: C.mute, fontWeight: 700, fontSize: 30 }}>creator of the Laya model</div></div>
      </Card>
      <Card at={T.vega - 0.2} top={680} dark style={{ border: `2px solid ${C.blue}` }}>
        <Kick c={C.sky}>VEGAFLOW</Kick><Big>Talk to your Mac and it does the task</Big>
      </Card>
      <div style={{ position: "absolute", left: 60, right: 60, top: 920, display: "flex", gap: 18, fontFamily: INTER }}>
        {([["✓ Free", T.free - 0.1], ["Mac", T.mac - 0.1]] as [string, number][]).map(([t, at], i) => { const p = inn(f, at, 10); return <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, opacity: p, transform: `scale(${0.8 + 0.2 * p})`, background: i ? "#fff" : C.green, color: i ? C.ink : "#fff", fontWeight: 900, fontSize: 40, padding: "12px 26px", borderRadius: 999 }}>{i ? <Logo n="apple" s={40} /> : null}{t}</div>; })}
      </div>
    </Board>
  );
};
const GuideScene: React.FC = () => {
  const f = useF();
  const items: [string, number][] = [["Install Freefall", T.setup2 + 0.2], ["Pick your model", T.setup2 + 1.1], ["Give the 3 permissions", T.setup2 + 2.0], ["Just talk", T.setup2 + 2.9]];
  return (
    <Board kicker="WANT TO SET IT UP?" title="Free setup guide">
      <Card at={T.setup2 - 0.3} top={410} style={{ display: "flex", gap: 26 }}>
        <div style={{ width: 150, height: 196, borderRadius: 12, background: C.red, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 40, flex: "none", boxShadow: "0 12px 30px rgba(0,0,0,0.25)" }}>PDF</div>
        <div style={{ flex: 1 }}>
          {items.map(([t, at], i) => { const p = inn(f, at, 10); return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14, opacity: 0.35 + 0.65 * p }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, border: `3px solid ${p > 0.5 ? C.green : "#c3c9d4"}`, background: p > 0.5 ? C.green : "transparent", color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 26 }}>{p > 0.5 ? "✓" : ""}</div>
              <div style={{ fontWeight: 800, fontSize: 34 }}>{t}</div>
            </div>); })}
        </div>
      </Card>
      <div style={{ position: "absolute", left: 60, top: 700, fontFamily: INTER, fontWeight: 700, fontSize: 34, color: C.sky, opacity: inn(f, T.pdf) }}>📘 aiwithkalyan.com</div>
    </Board>
  );
};
const CommentScene: React.FC = () => {
  const f = useF();
  const word = "FREEFALL";
  const n = Math.floor(interpolate(f, [fr(T.emoji - 0.2), fr(T.emoji) + 18], [0, word.length], cl));
  const sent = f >= fr(T.comments) + 12;
  const dm = inn(f, T.dms - 0.9, 14);
  return (
    <Board kicker="GET THE FREE PDF" title="Comment FREEFALL">
      <Card at={T.emoji - 0.6} top={420}>
        <div style={{ fontWeight: 800, fontSize: 30, color: C.mute, marginBottom: 16 }}>Add a comment…</div>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 66, height: 66, borderRadius: 33, background: `linear-gradient(135deg, ${C.sky}, ${C.blue})`, flex: "none" }} />
          <div style={{ flex: 1, borderBottom: `3px solid ${C.ink}`, fontSize: 56, fontWeight: 900, letterSpacing: 2, paddingBottom: 4, minHeight: 72 }}>{word.slice(0, n)}<span style={{ opacity: n < word.length && Math.floor(f / 8) % 2 ? 1 : 0 }}>|</span></div>
          <div style={{ width: 78, height: 78, borderRadius: 39, background: sent ? C.green : C.blue, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 36 }}>{sent ? "✓" : "➤"}</div>
        </div>
        <div style={{ color: C.mute, fontWeight: 700, fontSize: 26, marginTop: 14 }}>(or any emoji 🔥)</div>
      </Card>
      <div style={{ position: "absolute", left: 60, right: 60, top: 760, opacity: dm, transform: `translateY(${(1 - dm) * -30}px)`, background: "rgba(255,255,255,0.96)", borderRadius: 24, padding: "20px 24px", display: "flex", alignItems: "center", gap: 18, fontFamily: INTER, boxShadow: "0 18px 50px rgba(0,0,0,0.45)" }}>
        <Logo n="instagram" s={56} />
        <div><div style={{ fontWeight: 900, fontSize: 30, color: C.ink }}>ai_with_kalyan sent you a message</div><div style={{ fontWeight: 600, fontSize: 28, color: C.mute }}>📎 Freefall setup guide.pdf</div></div>
      </div>
    </Board>
  );
};
const FollowCard: React.FC = () => {
  const f = useF();
  const at = T.dms - 0.2;
  const o = vis(f, at, DUR + 2.4, 12, 10);
  if (o <= 0) return null;
  const p = inn(f, at, 16);
  const tap = fr(at) + 24;
  const done = f >= tap + 3;
  const s = interpolate(f, [tap, tap + 3, tap + 8], [1, 0.9, 1], cl);
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: 1100, opacity: o, transform: `translateY(${(1 - p) * 40}px)`, background: "#fff", borderRadius: 22, padding: "22px 26px", display: "flex", alignItems: "center", gap: 20, fontFamily: INTER, boxShadow: "0 16px 40px rgba(0,0,0,0.35)" }}>
      <Logo n="instagram" s={64} />
      <div style={{ flex: 1 }}><div style={{ fontWeight: 900, fontSize: 40, color: C.ink }}>@ai_with_kalyan</div><div style={{ fontWeight: 600, fontSize: 28, color: C.mute }}>Follow for more free AI tools</div></div>
      <div style={{ transform: `scale(${s})`, background: done ? "#E9ECF2" : "#0095f6", color: done ? C.ink : "#fff", fontWeight: 800, fontSize: 34, padding: "16px 26px", borderRadius: 14 }}>{done ? "Following" : "Follow"}</div>
    </div>
  );
};

/* ---------- shot list ---------- */
type Kind = "face" | "demo" | "board";
type Shot = { a: number; b: number; k: Kind; el: (len: number) => React.ReactNode };
const SHOTS: Shot[] = [
  { a: 0, b: 8.3, k: "face", el: (l) => <FaceShot len={l} /> },
  { a: 8.3, b: 10.4, k: "demo", el: (l) => <RepoReveal len={l} /> },
  { a: 10.4, b: 17.4, k: "demo", el: (l) => <SkydiveRecap len={l} /> },
  { a: 17.4, b: 22.45, k: "face", el: (l) => <FaceShot len={l} z={[1.04, 1.08]} /> },
  { a: 22.45, b: 32.5, k: "demo", el: (l) => <PriceScene len={l} /> },
  { a: 32.5, b: 41.2, k: "demo", el: (l) => <DevScene len={l} /> },
  { a: 41.2, b: 49.4, k: "board", el: () => <ModelsScene /> },
  { a: 49.4, b: 54.5, k: "face", el: (l) => <FaceShot len={l} /> },
  { a: 54.5, b: 64.8, k: "board", el: () => <SetupScene /> },
  { a: 64.8, b: 69.55, k: "face", el: (l) => <FaceShot len={l} z={[1.04, 1.08]} /> },
  { a: 69.55, b: 77.85, k: "board", el: () => <VegaScene /> },
  { a: 77.85, b: 82.95, k: "board", el: () => <GuideScene /> },
  { a: 82.95, b: 99, k: "board", el: () => <CommentScene /> },
];
const kindAt = (t: number) => SHOTS.find((s) => t >= s.a && t < s.b)?.k ?? "face";
const subY = (t: number) => (kindAt(t) === "face" ? 1560 : 1420);

const SFX: [string, number, number][] = [
  ...SHOTS.slice(1).map((s): [string, number, number] => ["swish.wav", s.a - 0.05, s.k === "face" ? 0.08 : 0.12]),
  ["pop.wav", 0.4, 0.12], ["pop.wav", 4.6, 0.1], ["impact.wav", T.here - 0.3, 0.2], ["8bit_coin.wav", T.here + 0.3, 0.08],
  ["pop.wav", T.skydive2 + 0.3, 0.1], ["pop.wav", T.touch - 0.1, 0.1], ["pop.wav", 19.6, 0.1],
  ["pop.wav", T.chatgpt - 0.3, 0.12], ["ding.wav", T.d200, 0.1], ["impact.wav", T.pay - 0.2, 0.2],
  ["pop.wav", T.developer - 0.2, 0.12], ["pop.wav", T.freefall - 0.1, 0.12], ["8bit_coin.wav", T.open + 0.4, 0.08],
  ["pop.wav", T.chatgpt2 - 0.1, 0.1], ["pop.wav", T.claude - 0.1, 0.1], ["pop.wav", T.gemini - 0.1, 0.1], ["pop.wav", T.grok - 0.1, 0.1], ["pop.wav", T.any - 0.1, 0.1], ["pop.wav", T.any + 0.5, 0.1],
  ["pop.wav", 49.6, 0.1], ["typing.wav", T.install - 0.2, 0.12], ["pop.wav", T.agent - 0.4, 0.1], ["click.wav", T.screen, 0.14], ["click.wav", T.access, 0.14], ["click.wav", T.mic, 0.14], ["ding.wav", T.thats, 0.12],
  ["pop.wav", 64.9, 0.1], ["pop.wav", 66.3, 0.1], ["pop.wav", T.laya - 0.6, 0.1], ["pop.wav", T.vega - 0.2, 0.12], ["pop.wav", T.free - 0.1, 0.1], ["pop.wav", T.mac - 0.1, 0.1],
  ["pop.wav", T.setup2 - 0.3, 0.1], ["ding.wav", T.setup2 + 0.2, 0.06], ["ding.wav", T.setup2 + 1.1, 0.06], ["ding.wav", T.setup2 + 2.0, 0.06], ["ding.wav", T.setup2 + 2.9, 0.06],
  ["typing.wav", T.emoji - 0.2, 0.14], ["notify.wav", T.dms - 0.9, 0.14], ["click.wav", T.dms + 0.6, 0.25],
];

export const Reel30: React.FC = () => {
  const f = useCurrentFrame();
  const fade = interpolate(f, [fr(DUR + 1.4), fr(DUR + 2.4)], [0, 1], cl);
  return (
    <Abs.Provider value={f}>
      <AbsoluteFill style={{ background: C.bg }}>
        {SHOTS.map((s, i) => {
          const a = fr(s.a), b = Math.min(fr(s.b), R30_FRAMES);
          return <Sequence key={i} from={a} durationInFrames={Math.max(1, b - a)}>{s.el(s.b - s.a)}</Sequence>;
        })}
        <NewsBug />
        <LowerThird at={0.4} until={4.4} kicker="OPENAI · SKYDIVE" title={<>OpenAI's AI that <span style={{ color: C.blue }}>uses your computer</span></>} />
        <LowerThird at={4.6} until={8.2} kicker="MY PREDICTION" title="Someone will make an open-source version" />
        <LowerThird at={T.jarvis - 0.4} until={19.45} kicker="BASICALLY" title={<>Your own <span style={{ color: C.blue }}>JARVIS</span></>} />
        <LowerThird at={19.6} until={22.35} kicker="BUT" title={<>There's one <span style={{ color: C.red }}>(not so) small catch</span></>} />
        <LowerThird at={49.6} until={54.4} kicker="BUT THE SETUP…" title="Must be difficult, right?" strikeAt={T.not} />
        <LowerThird at={64.9} until={66.2} kicker="DONE" title={<>Your own <span style={{ color: C.blue }}>JARVIS</span> is ready ✓</>} />
        <LowerThird at={66.3} until={69.45} kicker="OH, AND BY THE WAY" title="Freefall isn't the only one" />
        <FollowCard />
        <Subs yOf={subY} hide={[[0.4, 8.2], [T.jarvis - 0.4, 22.35], [49.6, 54.4], [64.9, 69.45], [T.emoji - 0.6, 99]]} />
        <AbsoluteFill style={{ background: "#000", opacity: fade, pointerEvents: "none" }} />
        <Audio src={staticFile("r/r30_aroll.mp4")} />
        <Audio src={staticFile("r/r30_bed.wav")} volume={(x) => interpolate(x, [0, 15, fr(DUR + 1.2), fr(DUR + 2.4)], [0, 0.04, 0.04, 0], cl)} />
        {SFX.map(([n, at, v], i) => <Sequence key={i} from={Math.max(0, fr(at))} durationInFrames={60}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>)}
      </AbsoluteFill>
    </Abs.Provider>
  );
};
