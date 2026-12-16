import React, { createContext, useContext } from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INTER, MONO } from "./lib";
import WORDS from "../public/r/r29b_words.json";
import FACE from "../public/r/r29b_face.json";

/* Reel 29 v2: ChatGPT Skydive, "tech news explainer" style.
   Calm newsroom look: you full screen with lower thirds; OpenAI demos in a framed player with you in a round bubble;
   numbered fact boards with sources; sentence subtitles. Natural speed (1.0x). 1080x1920 @30. */

const FPS = 30;
type Wd = { w: string; s: number; e: number };
const WS = (WORDS as { words: Wd[] }).words;
const DUR = (WORDS as { duration: number }).duration;
export const R29B_FRAMES = Math.round((DUR + 1.0) * FPS);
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

/* ---------- cues (s) ---------- */
const T = {
  big: q("big", 1.6), computers: q("computers", 4.7), telling: q("telling", 7.0), but: q("but", 8.5), now2: q("now", 8.9), code: q("code", 13.2), instr: q("instructions", 14.1),
  opening: q("opening", 15.6), clicking: q("clicking", 16.9), editing: q("editing", 17.7), talking: q("talking", 19.6), they: q("they", 20.4), sky: q("skydive", 22.2), someone: q("someone", 25.0),
  premiere: q("premiere", 25.9), commands: q("commands", 29.1), cutting: q("cutting", 29.6), timeline: q("timeline", 31.2), moved: q("moved", 32.6), illus: q("illustrator", 33.0),
  imagine: q("imagine", 36.3), mouse: q("mouse", 39.0), keyboard: q("keyboard", 39.5), openai: q("openai", 40.3), ten: q("10", 41.9), faster: q("faster", 42.5),
  but2: q("but", 44.9), moments: q("moments", 46.4), there: q("there", 48.3), how: q("how", 49.7), what: q("what", 50.5), who: q("who", 52.0),
  broken: q("broken", 53.4), youtube: q("youtube", 56.4), head: q("head", 57.4), watch: q("watch", 59.6), comment: q("comment", 61.3), sk: q("skydive", 61.6), links: q("links", 63.0), follow: q("follow", 64.8),
};

/* ---------- logos ---------- */
const LOGO: Record<string, [string, string?]> = { chatgpt: ["chatgpt.svg"], illustrator: ["illustrator.svg"], premiere: ["premiere.svg"], youtube: ["youtube.svg", "#FF0033"], instagram: ["instagram.svg", "#E4405F"], apple: ["apple.svg", "#0E1116"] };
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
  return <OffthreadVideo muted startFrom={off} src={staticFile("r/r29b_aroll.mp4")} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, ...style }} />;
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
/* round presenter bubble */
const Bubble: React.FC<{ at: number; until: number }> = ({ at, until }) => {
  const f = useF();
  const o = vis(f, at, until, 12, 8);
  if (o <= 0) return null;
  const D = 330;
  const { cx, cy, h } = faceAt(f / FPS);
  const k = (D * 0.52) / h;
  const p = inn(f, at, 14);
  const pulse = 0.5 + 0.5 * Math.sin(f / 9);
  return (
    <div style={{ position: "absolute", left: 44, top: 1530, width: D, height: D, opacity: o, transform: `scale(${0.8 + 0.2 * p})`, transformOrigin: "0% 100%" }}>
      <div style={{ position: "absolute", inset: -8, borderRadius: "50%", border: `3px solid ${C.sky}`, opacity: 0.35 + 0.35 * pulse }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden", border: "6px solid #fff", boxShadow: "0 18px 50px rgba(0,0,0,0.55)", background: "#222" }}>
        <div style={{ position: "absolute", left: D / 2 - cx * k, top: D * 0.5 - (cy - 0.05 * h) * k, width: 1080 * k, height: 1920 * k }}>
          <div style={{ width: 1080, height: 1920, transform: `scale(${k})`, transformOrigin: "0 0", position: "relative" }}><ARollVid /></div>
        </div>
      </div>
      <div style={{ position: "absolute", left: D * 0.62, top: D - 40, display: "flex", alignItems: "center", gap: 8, background: "#fff", color: C.ink, fontFamily: INTER, fontWeight: 800, fontSize: 24, padding: "6px 14px", borderRadius: 999, whiteSpace: "nowrap", boxShadow: "0 6px 20px rgba(0,0,0,0.35)" }}>
        <span style={{ width: 10, height: 10, borderRadius: 5, background: C.red, opacity: 0.5 + 0.5 * pulse }} />Kalyan
      </div>
    </div>
  );
};

/* ---------- newsroom furniture ---------- */
const NewsBug: React.FC = () => {
  const f = useF();
  const p = inn(f, 0.3, 16);
  return (
    <div style={{ position: "absolute", left: 40, top: 70, display: "flex", alignItems: "stretch", opacity: p * vis(f, 0, DUR + 0.2), transform: `translateX(${(1 - p) * -40}px)`, fontFamily: INTER, boxShadow: "0 8px 30px rgba(0,0,0,0.35)", borderRadius: 10, overflow: "hidden" }}>
      <div style={{ background: C.red, color: "#fff", fontWeight: 900, fontSize: 26, letterSpacing: 2, padding: "10px 16px" }}>AI NEWS</div>
      <div style={{ background: "#fff", color: C.ink, fontWeight: 800, fontSize: 26, padding: "10px 18px", display: "flex", alignItems: "center", gap: 10 }}><Logo n="chatgpt" s={30} style={{ borderRadius: 6 }} />OpenAI Skydive</div>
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
const KEYW = new Set(["skydive", "chatgpt", "computer", "computers", "premiere", "illustrator", "mouse", "keyboard", "10", "faster", "youtube", "comment", "follow", "voice"]);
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

/* ---------- scenes ---------- */
const BeforeNow: React.FC = () => (
  <Board kicker="WHAT CHANGES" title="From answers to actions">
    <Card at={T.telling - 0.1} top={420}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, color: C.mute, fontWeight: 800, fontSize: 26, letterSpacing: 2 }}>UNTIL NOW</div>
      <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 14, fontWeight: 700, fontSize: 40 }}>
        <span>You ask</span><span style={{ color: C.mute }}>→</span><span>ChatGPT answers</span><span style={{ color: C.mute }}>→</span><span style={{ color: C.red }}>you do the clicks</span>
      </div>
    </Card>
    <Card at={T.now2} top={680} style={{ border: `3px solid ${C.blue}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, color: C.blue, fontWeight: 900, fontSize: 26, letterSpacing: 2 }}>NOW, WITH SKYDIVE</div>
      <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 14, fontWeight: 800, fontSize: 40 }}>
        <span>You ask</span><span style={{ color: C.mute }}>→</span><span style={{ color: C.blue }}>ChatGPT does it on your computer</span>
      </div>
    </Card>
  </Board>
);
const CanDo: React.FC = () => {
  const rows: [string, number, string][] = [["Opens your apps", T.opening, "1"], ["Clicks the buttons", T.clicking, "2"], ["Edits videos & designs", T.editing, "3"]];
  return (
    <Board kicker="IT CAN ACTUALLY" title="Use your computer for you">
      {rows.map(([t, at, n], i) => (
        <Card key={i} at={at - 0.15} top={420 + i * 150} style={{ display: "flex", alignItems: "center", gap: 22, padding: "20px 26px" }}>
          <Num n={n} /><div style={{ fontWeight: 800, fontSize: 44 }}>{t}</div><Mark at={at + 0.2} ok />
        </Card>
      ))}
      <Card at={T.talking - 0.2} top={890} dark style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ fontSize: 46 }}>🎙️</div>
        <div><div style={{ fontWeight: 800, fontSize: 38 }}>Just by talking (or typing)</div><div style={{ color: "#9fb0c8", fontWeight: 600, fontSize: 28, marginTop: 4 }}>and you can interrupt it mid-task</div></div>
      </Card>
    </Board>
  );
};
const CMDS: [string, number][] = [["“Open Premiere.”", 0], ["“Cut there.”", 0], ["“Let's zoom in on Danny a little bit.”", 0], ["“Raise Steve's audio by 2.”", 0], ["“Export.”", 0]];
const CMD_AT = [25.5, 26.9, 28.3, 29.7, 31.0];
const PremiereInfo: React.FC = () => {
  const f = useF();
  return (
    <>
      <div style={{ position: "absolute", left: 40, top: 790, display: "flex", alignItems: "center", gap: 14, fontFamily: INTER, opacity: inn(f, T.someone + 0.2) }}>
        <Logo n="premiere" s={54} /><div style={{ color: "#fff", fontWeight: 900, fontSize: 40 }}>Real voice commands</div><div style={{ color: "#9fb0c8", fontWeight: 600, fontSize: 26 }}>· OpenAI launch stream</div>
      </div>
      {CMDS.map(([t], i) => {
        const at = CMD_AT[i];
        const p = inn(f, at, 12);
        const cur = f >= fr(at) && (i === CMDS.length - 1 || f < fr(CMD_AT[i + 1]));
        if (p <= 0) return null;
        return (
          <div key={i} style={{ position: "absolute", left: 40, right: 40, top: 870 + i * 96, opacity: p * (cur ? 1 : 0.55), transform: `translateX(${(1 - p) * 40}px)`, display: "flex", alignItems: "center", gap: 16, fontFamily: INTER }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: cur ? C.yel : "#5b6b85", flex: "none" }} />
            <div style={{ background: cur ? "#fff" : "rgba(255,255,255,0.1)", color: cur ? C.ink : "#fff", fontWeight: 700, fontSize: 34, padding: "12px 20px", borderRadius: 14 }}>{t}</div>
          </div>
        );
      })}
    </>
  );
};
const IllusInfo: React.FC = () => (
  <>
    <Card at={T.illus - 0.1} top={800} style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <Logo n="illustrator" s={64} />
      <div><div style={{ color: C.mute, fontWeight: 800, fontSize: 24, letterSpacing: 2 }}>THEY ASKED</div><div style={{ fontWeight: 800, fontSize: 38, lineHeight: 1.2 }}>“Draw a clock like the one you see in a school.”</div></div>
    </Card>
    <Card at={T.illus + 1.6} top={1010} dark>
      <div style={{ color: C.sky, fontWeight: 800, fontSize: 24, letterSpacing: 2 }}>THEN</div>
      <div style={{ fontWeight: 800, fontSize: 38, lineHeight: 1.2 }}>“Show me ideas to make this look like a Swiss railway clock.”</div>
    </Card>
  </>
);
const SpeedInfo: React.FC = () => {
  const f = useF();
  const n = Math.round(interpolate(f, [fr(T.ten - 0.2), fr(T.ten) + 12], [1, 10], cl));
  const stats: [string, string, number][] = [["~17×", "faster (default mode)", T.faster + 0.4], ["~26×", "faster (fastest mode)", T.faster + 1.2], ["300+", "clicks a minute (fastest mode)", T.faster + 2.0]];
  return (
    <>
      <div style={{ position: "absolute", left: 40, top: 790, fontFamily: INTER, opacity: inn(f, T.ten - 0.2) }}>
        <span style={{ color: "#fff", fontWeight: 900, fontSize: 96, letterSpacing: -3 }}>{n}×+</span>
        <span style={{ color: C.yel, fontWeight: 900, fontSize: 52, marginLeft: 16 }}>faster</span>
      </div>
      {stats.map(([big, small, at], i) => (
        <Card key={i} at={at} top={930 + i * 118} style={{ display: "flex", alignItems: "baseline", gap: 20, padding: "16px 26px" }}>
          <div style={{ fontWeight: 900, fontSize: 52, color: C.blue, width: 170 }}>{big}</div><div style={{ fontWeight: 700, fontSize: 34 }}>{small}</div>
        </Card>
      ))}
      <div style={{ position: "absolute", left: 40, top: 1300, fontFamily: MONO, fontSize: 21, color: "#9fb0c8", opacity: inn(f, T.faster + 2.2) }}>vs OpenAI's previous computer-use model · Source: OpenAI</div>
    </>
  );
};
const Access: React.FC = () => {
  const rows: [string, number][] = [["How it works", T.how], ["What it can do", T.what], ["Who can get access", T.who]];
  return (
    <Board kicker="IN THE FULL VIDEO" title="There's a lot more">
      {rows.map(([t, at], i) => (
        <Card key={i} at={at - 0.15} top={400 + i * 128} style={{ display: "flex", alignItems: "center", gap: 20, padding: "16px 24px" }}>
          <Num n={`0${i + 1}`} c={i === 2 ? C.blue : "#9aa6ba"} /><div style={{ fontWeight: 800, fontSize: 42 }}>{t}</div>
        </Card>
      ))}
      <Card at={T.who + 0.35} top={810} dark style={{ border: `2px solid ${C.blue}` }}>
        <div style={{ color: C.sky, fontWeight: 900, fontSize: 24, letterSpacing: 2 }}>QUICK ANSWER · WHO CAN USE IT</div>
        {[["", "Mac only for now (Windows coming)"], ["", "ChatGPT Pro, from $100 a month"], ["", "Not yet in Europe, the UK or Switzerland"]].map(([, t], i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, fontWeight: 700, fontSize: 34, marginTop: 14 }}>
            {i === 0 ? <Logo n="apple" s={34} c="#fff" /> : <span style={{ width: 34, textAlign: "center", color: C.sky, fontWeight: 900 }}>{i === 1 ? "$" : "!"}</span>}{t}
          </div>
        ))}
        <div style={{ color: "#8090a8", fontFamily: MONO, fontSize: 20, marginTop: 14 }}>Source: OpenAI</div>
      </Card>
    </Board>
  );
};
const YouTubeCard: React.FC = () => {
  const f = useF();
  const p = inn(f, T.broken - 0.1, 16);
  const bio = inn(f, T.head, 12);
  return (
    <Board kicker="FULL BREAKDOWN ON YOUTUBE" title="Watch the whole story">
      <div style={{ position: "absolute", left: 60, right: 60, top: 400, opacity: p, transform: `translateY(${(1 - p) * 30}px)`, fontFamily: INTER }}>
        <div style={{ position: "relative", width: 960, height: 540, borderRadius: 22, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }}>
          <Img src={staticFile("img/yt_skydive.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", right: 14, bottom: 14, background: "rgba(0,0,0,0.85)", color: "#fff", fontWeight: 700, fontSize: 24, padding: "4px 10px", borderRadius: 8 }}>8:10</div>
        </div>
        <div style={{ display: "flex", gap: 18, marginTop: 24, alignItems: "flex-start" }}>
          <Logo n="youtube" s={58} style={{ marginTop: 4 }} />
          <div>
            <div style={{ color: "#fff", fontWeight: 800, fontSize: 38, lineHeight: 1.2 }}>OpenAI Skydive: 17x Faster AI That Uses Your Computer</div>
            <div style={{ color: "#9fb0c8", fontWeight: 600, fontSize: 28, marginTop: 6 }}>AI with Kalyan · YouTube</div>
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 1210, opacity: bio, transform: `scale(${0.9 + 0.1 * bio})`, display: "flex", justifyContent: "center" }}>
        <div style={{ background: C.yel, color: C.ink, fontFamily: INTER, fontWeight: 900, fontSize: 44, padding: "16px 30px", borderRadius: 16 }}>🔗 Full video: link in bio</div>
      </div>
    </Board>
  );
};
const CommentScene: React.FC = () => {
  const f = useF();
  const word = "SKYDIVE";
  const n = Math.floor(interpolate(f, [fr(T.sk), fr(T.sk) + 16], [0, word.length], cl));
  const sent = f >= fr(T.sk) + 26;
  return (
    <Board kicker="WANT THE LINKS?" title="Comment SKYDIVE">
      <Card at={T.comment - 0.1} top={430}>
        <div style={{ fontWeight: 800, fontSize: 30, color: C.mute, marginBottom: 16 }}>Add a comment…</div>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 66, height: 66, borderRadius: 33, background: `linear-gradient(135deg, ${C.sky}, ${C.blue})`, flex: "none" }} />
          <div style={{ flex: 1, borderBottom: `3px solid ${C.ink}`, fontSize: 56, fontWeight: 900, letterSpacing: 2, paddingBottom: 4, minHeight: 72 }}>{word.slice(0, n)}<span style={{ opacity: n < word.length && Math.floor(f / 8) % 2 ? 1 : 0 }}>|</span></div>
          <div style={{ width: 78, height: 78, borderRadius: 39, background: sent ? C.green : C.blue, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 36 }}>{sent ? "✓" : "➤"}</div>
        </div>
      </Card>
      <Card at={T.links - 0.1} top={720} dark style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <div style={{ width: 84, height: 104, borderRadius: 10, background: "#fff", color: C.red, display: "grid", placeItems: "center", fontWeight: 900, fontSize: 26, flex: "none" }}>PDF</div>
        <div><div style={{ fontWeight: 800, fontSize: 38 }}>Official links + setup guide</div><div style={{ color: C.sky, fontWeight: 700, fontSize: 28, marginTop: 4 }}>aiwithkalyan.com</div></div>
      </Card>
    </Board>
  );
};
const FollowCard: React.FC = () => {
  const f = useF();
  const at = T.follow - 0.1;
  const o = vis(f, at, DUR + 0.6, 12, 12);
  if (o <= 0) return null;
  const p = inn(f, at, 16);
  const tap = fr(T.follow) + 20;
  const done = f >= tap + 3;
  const s = interpolate(f, [tap, tap + 3, tap + 8], [1, 0.9, 1], cl);
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: 1160, opacity: o, transform: `translateY(${(1 - p) * 40}px)`, background: "#fff", borderRadius: 22, padding: "22px 26px", display: "flex", alignItems: "center", gap: 20, fontFamily: INTER, boxShadow: "0 16px 40px rgba(0,0,0,0.35)" }}>
      <Logo n="instagram" s={64} />
      <div style={{ flex: 1 }}><div style={{ fontWeight: 900, fontSize: 40, color: C.ink }}>@ai_with_kalyan</div><div style={{ fontWeight: 600, fontSize: 28, color: C.mute }}>The latest AI updates, explained</div></div>
      <div style={{ transform: `scale(${s})`, background: done ? "#E9ECF2" : "#0095f6", color: done ? C.ink : "#fff", fontWeight: 800, fontSize: 34, padding: "16px 26px", borderRadius: 14 }}>{done ? "Following" : "Follow"}</div>
    </div>
  );
};

/* ---------- shot list ---------- */
type Kind = "face" | "demo" | "board";
type Shot = { a: number; b: number; k: Kind; el: (len: number) => React.ReactNode };
const SHOTS: Shot[] = [
  { a: 0, b: 3.75, k: "face", el: (l) => <FaceShot len={l} /> },
  { a: 3.75, b: 6.95, k: "demo", el: (l) => <Player src="b/l2/film.mp4" from={4.5} rate={0.72} len={l} label="OPENAI · MEET SKYDIVE">
      <Card at={4.1} top={800} dark><div style={{ color: "#7DB4FF", fontWeight: 900, fontSize: 24, letterSpacing: 2 }}>WHAT'S NEW</div><div style={{ fontWeight: 800, fontSize: 40, lineHeight: 1.2, marginTop: 6 }}>You talk. ChatGPT sees your screen and works your computer.</div></Card>
    </Player> },
  { a: 6.95, b: 12.0, k: "board", el: () => <BeforeNow /> },
  { a: 12.0, b: 15.45, k: "face", el: (l) => <FaceShot len={l} z={[1.04, 1.08]} /> },
  { a: 15.45, b: 20.3, k: "board", el: () => <CanDo /> },
  { a: 20.3, b: 24.95, k: "demo", el: (l) => <Player src="b/l2/film.mp4" from={38.2} len={l} label="OPENAI · MEET SKYDIVE">
      <Card at={T.sky + 0.1} top={800}><div style={{ color: C.blue, fontWeight: 900, fontSize: 24, letterSpacing: 2 }}>SKYDIVE</div><div style={{ fontWeight: 800, fontSize: 40, lineHeight: 1.2, marginTop: 6 }}>A new mode inside the ChatGPT desktop app on Mac</div></Card>
    </Player> },
  { a: 24.95, b: 26.6, k: "demo", el: (l) => <Player src="b/l2/sd.mp4" from={23.4} len={l} label="OPENAI LAUNCH STREAM" z={[1.05, 1.12]}><PremiereInfo /></Player> },
  { a: 26.6, b: 29.4, k: "demo", el: (l) => <Player src="b/l2/sd.mp4" from={40.0} len={l} label="OPENAI LAUNCH STREAM" z={[1.0, 1.08]}><PremiereInfo /></Player> },
  { a: 29.4, b: 32.45, k: "demo", el: (l) => <Player src="b/l2/sd.mp4" from={64.0} len={l} label="OPENAI LAUNCH STREAM" z={[1.0, 1.06]}><PremiereInfo /></Player> },
  { a: 32.45, b: 35.95, k: "demo", el: (l) => <Player src="b/r29/illus.mp4" from={0} rate={1.2} len={l} label="RECREATION OF OPENAI'S LIVE DEMO"><IllusInfo /></Player> },
  { a: 35.95, b: 40.15, k: "face", el: (l) => <FaceShot len={l} /> },
  { a: 40.15, b: 44.75, k: "demo", el: (l) => <Player src="b/l2/race.mp4" from={2} len={l} label="OPENAI · SPEED TEST"><SpeedInfo /></Player> },
  { a: 44.75, b: 48.2, k: "face", el: (l) => <FaceShot len={l} z={[1.04, 1.08]} /> },
  { a: 48.2, b: 55.8, k: "board", el: () => <Access /> },
  { a: 55.8, b: 61.15, k: "board", el: () => <YouTubeCard /> },
  { a: 61.15, b: 64.6, k: "board", el: () => <CommentScene /> },
  { a: 64.6, b: 99, k: "face", el: (l) => <FaceShot len={l} /> },
];
const kindAt = (t: number) => SHOTS.find((s) => t >= s.a && t < s.b)?.k ?? "face";
const subY = (t: number) => (kindAt(t) === "face" ? 1560 : 1360);

const SFX: [string, number, number][] = [
  ...SHOTS.slice(1).map((s): [string, number, number] => ["swish.wav", s.a - 0.05, s.k === "face" ? 0.08 : 0.12]),
  ["pop.wav", 0.4, 0.12], ["pop.wav", T.telling - 0.1, 0.12], ["pop.wav", T.now2, 0.14],
  ["ding.wav", T.opening + 0.05, 0.08], ["ding.wav", T.clicking + 0.05, 0.08], ["ding.wav", T.editing + 0.05, 0.08], ["pop.wav", T.talking - 0.2, 0.1],
  ["impact.wav", T.sky, 0.22], ...CMD_AT.map((a): [string, number, number] => ["click.wav", a, 0.14]), ["pop.wav", T.illus, 0.1], ["pop.wav", T.illus + 1.6, 0.1],
  ["impact.wav", T.ten, 0.2], ["pop.wav", T.faster + 0.4, 0.1], ["pop.wav", T.faster + 1.2, 0.1], ["pop.wav", T.faster + 2.0, 0.1],
  ["pop.wav", T.how - 0.15, 0.1], ["pop.wav", T.what - 0.15, 0.1], ["pop.wav", T.who - 0.15, 0.1], ["notify.wav", T.who + 0.35, 0.1],
  ["pop.wav", T.head, 0.14], ["typing.wav", T.sk, 0.14], ["notify.wav", T.sk + 0.85, 0.14], ["click.wav", T.follow + 0.67, 0.25],
];

export const Reel29b: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const fade = interpolate(f, [fr(DUR) - 2, fr(DUR) + 26], [0, 1], cl);
  const k = kindAt(t);
  return (
    <Abs.Provider value={f}>
      <AbsoluteFill style={{ background: C.bg }}>
        {SHOTS.map((s, i) => {
          const a = fr(s.a), b = Math.min(fr(s.b), R29B_FRAMES);
          return <Sequence key={i} from={a} durationInFrames={Math.max(1, b - a)}>{s.el(s.b - s.a)}</Sequence>;
        })}
        {k !== "face" && SHOTS.filter((s) => s.k !== "face").map((s, i) => <Bubble key={i} at={s.a} until={s.b} />)}
        <NewsBug />
        <LowerThird at={0.4} until={3.6} kicker="OPENAI · JUST ANNOUNCED" title={<>ChatGPT can now <span style={{ color: C.blue }}>use your computer</span></>} />
        <LowerThird at={12.1} until={15.35} kicker="NOT JUST" title="Writing code or giving instructions" strikeAt={T.instr + 0.3} />
        <LowerThird at={T.mouse - 0.2} until={40.05} kicker="JUST YOUR VOICE" title={<>No mouse. <span style={{ color: C.blue }}>No keyboard.</span></>} />
        <LowerThird at={44.85} until={48.1} kicker="BUT HERE'S THE THING" title="That's just a few moments of the launch" />
        <FollowCard />
        <Subs yOf={subY} hide={[[0.4, 3.6], [T.sky, T.sky + 1.0], [T.ten - 0.2, T.faster + 0.4], [T.comment - 0.1, 64.6], [T.follow - 0.1, 99]]} />
        <AbsoluteFill style={{ background: "#000", opacity: fade, pointerEvents: "none" }} />
        <Audio src={staticFile("r/r29b_aroll.mp4")} />
        <Audio src={staticFile("r/l2_bed.wav")} volume={(x) => interpolate(x, [0, 15, fr(DUR) - 20, fr(DUR) + 28], [0, 0.04, 0.04, 0], cl)} />
        {SFX.map(([n, at, v], i) => <Sequence key={i} from={Math.max(0, fr(at))} durationInFrames={60}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>)}
      </AbsoluteFill>
    </Abs.Provider>
  );
};
