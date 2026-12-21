import React, { createContext, useContext } from "react";
import { AbsoluteFill, Audio, Easing, Freeze, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r10f_words.json";
import shots from "../public/r/r10_shots.json";
import face from "../public/r/r10f_face.json";
import { activeChunk, chunkWords, f, FPS, INTER, MONO, Music, PopIn, ReelData, Sfx } from "./lib";

/* Reel 10: "Persistent Mode" in Codex. Dark Tech Keynote look: near-black stage, hairline grid, one violet accent
   (matches the Persistent slider in the real app). The how-to uses Kalyan's own phone footage of the app.
   Amber is only used for the usage-limit warning. Graphics on top, Kalyan below; captions sit on the seam.
   The how-to is full screen from the moment he reaches for the phone. Logos and the picker clip are OpenAI's own. */
const D = data as ReelData;
const END = D.duration + 0.5;
export const R10_FRAMES = Math.ceil(END * FPS);
const C = { bg: "#090A10", s1: "#12141D", s2: "#1A1D29", line: "rgba(255,255,255,0.09)", v: "#A66BFF", vd: "#6D28D9", amber: "#FFB020", text: "#F4F5FA", mute: "#9AA0B4" };
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
const SEAM = 960;

/* Overlay mode: draws only the graphics on a transparent layer. r10_plate.py lays the footage underneath with the same
   camera maths, which renders many times faster than decoding every video layer in the browser. */
const Overlay = createContext(false);

/* ---------- face-tracked bottom half ---------- */
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
/* average over +-0.4s so the crop glides instead of jittering */
const smooth = (arr: number[], t: number) => {
  let s = 0, n = 0;
  FT.t.forEach((x, i) => { const w = Math.max(0, 0.6 - Math.abs(x - t)); s += arr[i] * w; n += w; });
  return n ? s / n : arr[arr.length - 1];
};
const FaceBox: React.FC<{ offset: number }> = ({ offset }) => {
  const overlay = useContext(Overlay);
  const t = (useCurrentFrame() + offset) / FPS, h = 1920 - SEAM, s = 1;
  const top = Math.min(0, Math.max(h - 1920 * s, h * 0.56 - smooth(FT.cy, t) * s));
  if (overlay) return null;
  return (
    <div style={{ position: "absolute", left: 0, top: SEAM, width: 1080, height: h, overflow: "hidden", background: "#000" }}>
      <OffthreadVideo src={staticFile("r/r10f_aroll.mp4")} muted startFrom={offset} style={{ position: "absolute", left: 0, top, width: 1080, height: 1920 }} />
    </div>
  );
};
const Stage: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 25%, #191C2A, ${C.bg} 72%)` }}>
    <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />
  </AbsoluteFill>
);
const Split: React.FC<{ offset: number; children: React.ReactNode }> = ({ offset, children }) => (
  <AbsoluteFill>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: SEAM, overflow: "hidden" }}><Stage />{children}</div>
    <FaceBox offset={offset} />
    <div style={{ position: "absolute", left: 0, right: 0, top: SEAM - 3, height: 6, background: C.v, boxShadow: `0 0 24px ${C.v}` }} />
  </AbsoluteFill>
);
const T: React.FC<{ s: number; c?: string; w?: number; mono?: boolean; style?: React.CSSProperties; children: React.ReactNode }> = ({ s, c = C.text, w = 900, mono, style, children }) => (
  <div style={{ fontFamily: mono ? MONO : INTER, fontWeight: w, fontSize: s, color: c, letterSpacing: mono ? 0 : -s * 0.035, lineHeight: 1.05, ...style }}>{children}</div>
);
const card: React.CSSProperties = { background: C.s1, border: `1px solid ${C.line}`, borderRadius: 30, boxShadow: "0 30px 70px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)" };

const asset = (n: string) => staticFile(`r/r10_assets/${n}`);
const Logo: React.FC<{ n: "openai" | "codex" | "openai-text"; s: number; w?: number }> = ({ n, s, w = s }) => <Img src={asset(`${n}.svg`)} style={{ height: s, width: w, display: "block" }} />;

/* infinity track with a dot that never stops: the visual for Persistent Mode */
const inf = (a: number, w: number): [number, number] => { const d = 1 + Math.sin(a) ** 2; return [(w * Math.cos(a)) / d, (w * 1.1 * Math.sin(a) * Math.cos(a)) / d]; };
const Infinity8: React.FC<{ w: number; draw?: number; speed?: number }> = ({ w, draw = 1, speed = 0.085 }) => {
  const frame = useCurrentFrame();
  const N = 160, pts = Array.from({ length: Math.floor(N * draw) + 1 }, (_, i) => inf((i / N) * Math.PI * 2, w));
  const p = "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L");
  return (
    <svg width={w * 2.4} height={w * 1.1} viewBox={`${-w * 1.2} ${-w * 0.55} ${w * 2.4} ${w * 1.1}`} style={{ overflow: "visible", display: "block" }}>
      <path d={p} fill="none" stroke={C.v} strokeWidth={w * 0.15} opacity={0.18} strokeLinecap="round" strokeLinejoin="round" />
      <path d={p} fill="none" stroke={C.v} strokeWidth={w * 0.075} strokeLinecap="round" strokeLinejoin="round" />
      {draw >= 1 && Array.from({ length: 9 }).map((_, i) => { const [x, y] = inf((frame - i * 0.9) * speed, w); return <circle key={i} cx={x} cy={y} r={w * 0.062 * (1 - i / 11)} fill="#fff" opacity={1 - i / 9} />; })}
    </svg>
  );
};

/* ---------- real app footage, full screen ---------- */
type Shot = { a: number; b: number; from: number; rate: number; cam: number[][]; tap?: number[] };
const SHOTS = shots.shots as Shot[];
const FOCUS = 880; // screen height where the camera target sits
const camAt = (s: Shot, t: number) => {
  const ts = s.cam.map((c) => c[0]);
  const k = (i: number) => interpolate(t, ts, s.cam.map((c) => c[i]), { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const z = k(3), cl = (v: number, lo: number) => Math.min(0, Math.max(lo, v));
  return { z, l: cl(540 - k(1) * z, 1080 - 1080 * z), t: cl(FOCUS - k(2) * z, 1920 - 1920 * z) };
};
const Demo: React.FC<{ s: Shot }> = ({ s }) => {
  const overlay = useContext(Overlay), c = camAt(s, useCurrentFrame() / FPS);
  if (overlay) return null;
  const v = <OffthreadVideo src={staticFile("r/r10_demo.mp4")} muted startFrom={f(s.from)} playbackRate={s.rate || 1} style={{ position: "absolute", left: c.l, top: c.t, width: 1080 * c.z, height: 1920 * c.z }} />;
  return <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>{s.rate ? v : <Freeze frame={0}>{v}</Freeze>}</AbsoluteFill>;
};
/* ring on the exact spot he clicks */
const Tap: React.FC<{ s: Shot }> = ({ s }) => {
  const fr = useCurrentFrame(), c = camAt(s, fr / FPS);
  if (!s.tap) return null;
  const [at, x, y] = s.tap, k = fr - f(at);
  if (k < -9 || k > 16) return null;
  const inn = interpolate(k, [-9, 0], [0, 1], clamp), out = interpolate(k, [0, 16], [0, 1], { ...clamp, easing: ease });
  const ring = (r: number, o: number, w: number) => <div style={{ position: "absolute", left: x * c.z + c.l - r, top: y * c.z + c.t - r, width: 2 * r, height: 2 * r, borderRadius: r, border: `${w}px solid #fff`, boxShadow: `0 0 30px ${C.v}, inset 0 0 24px ${C.v}`, opacity: o }} />;
  return <>{ring(95 - 45 * inn, k < 0 ? inn : 1 - out, 6)}{k >= 0 && ring(50 + 110 * out, 1 - out, 7)}</>;
};
/* box drawn around real text on the held frame: centre x, y, w, h in source px, tilted like the screen */
const Mark: React.FC<{ s: Shot; at: number; x: number; y: number; w: number; h: number; color: string }> = ({ s, at, x, y, w, h, color }) => {
  const fr = useCurrentFrame(), c = camAt(s, fr / FPS), p = interpolate(fr, [f(at), f(at) + 11], [0, 1], { ...clamp, easing: ease });
  if (!p) return null;
  return <div style={{ position: "absolute", left: (x - w / 2) * c.z + c.l, top: (y - h / 2) * c.z + c.t, width: w * c.z, height: h * c.z, transform: "rotate(-4.8deg)" }}><div style={{ width: `${p * 100}%`, height: "100%", border: `6px solid ${color}`, borderRadius: 22, boxShadow: `0 0 0 4000px rgba(6,6,12,${0.5 * p}), 0 0 40px ${color}` }} /></div>;
};
const Shade: React.FC = () => <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 560, background: "linear-gradient(rgba(9,10,16,0.94) 35%, transparent)" }} />;
const Step: React.FC<{ n: number; children: React.ReactNode; still?: boolean }> = ({ n, children, still }) => {
  const x = interpolate(useCurrentFrame(), [0, 8], [still ? 0 : -900, 0], { ...clamp, easing: ease });
  return (
    <>
      <Shade />
      <div style={{ position: "absolute", left: 60, top: 230, display: "flex", alignItems: "center", gap: 24, transform: `translateX(${x}px)` }}>
        <div style={{ width: 104, height: 104, borderRadius: 28, background: C.v, display: "flex", alignItems: "center", justifyContent: "center" }}><T s={68} c="#0B0613">{n}</T></div>
        <T s={70} style={{ textShadow: "0 4px 20px #000" }}>{children}</T>
      </div>
      <div style={{ position: "absolute", left: 60, top: 364, display: "flex", gap: 12 }}>{[1, 2, 3, 4, 5].map((i) => <div key={i} style={{ width: 182, height: 9, borderRadius: 5, background: i <= n ? C.v : "rgba(255,255,255,0.22)" }} />)}</div>
    </>
  );
};
const FollowAlong: React.FC = () => useCurrentFrame() < f(1.52)
  ? <><Shade /><PopIn delay={2} style={{ position: "absolute", left: 60, top: 220, display: "flex", alignItems: "center", gap: 32 }}><Logo n="codex" s={150} /><div><T s={88}>Open Codex</T><T s={48} w={700} c={C.v} style={{ marginTop: 10 }}>5 quick steps</T></div></PopIn></>
  : <Sequence from={f(1.52)}><Step n={1}>Codex app → Settings</Step></Sequence>;
const Warn: React.FC = () => {
  const p = interpolate(useCurrentFrame(), [f(1.9), f(3.4)], [0.18, 0.92], { ...clamp, easing: Easing.inOut(Easing.quad) });
  return (
    <PopIn from="down" style={{ position: "absolute", left: 60, right: 60, top: 230 }}>
      <div style={{ ...card, border: `2px solid ${C.amber}`, padding: "36px 44px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}><T s={70}>Usage limit</T><T s={44} c={C.amber} w={800}>fills up faster</T></div>
        <div style={{ height: 64, borderRadius: 20, background: C.s2, marginTop: 28, overflow: "hidden" }}><div style={{ width: `${p * 100}%`, height: "100%", background: C.amber, borderRadius: 20 }} /></div>
      </div>
    </PopIn>
  );
};
const Done: React.FC = () => <PopIn delay={f(1.45)} from="up" style={{ position: "absolute", left: 0, right: 0, top: 1480, display: "flex", justifyContent: "center" }}><div style={{ ...card, borderRadius: 99, padding: "22px 50px 22px 34px", display: "flex", gap: 24, alignItems: "center" }}><Logo n="codex" s={76} /><T s={58}>Persistent is on</T></div></PopIn>;

/* ---------- panels ---------- */
const TitlePanel: React.FC = () => {
  const frame = useCurrentFrame();
  const z = interpolate(frame, [0, 110], [1, 1.07], clamp);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, transform: `scale(${z})` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 26, marginBottom: 8 }}><Logo n="openai" s={112} /><Logo n="openai-text" s={84} w={301} /></div>
      <T s={168}>GPT-6.3</T>
      <T s={168} c={C.v} style={{ textShadow: `0 0 70px ${C.vd}`, marginTop: -30 }}>Astra</T>
      <PopIn delay={f(3.32)} style={{ height: 80 }}><div style={{ ...card, borderRadius: 99, padding: "16px 36px" }}><T s={42} w={800}>Just dropped</T></div></PopIn>
    </div>
  );
};
const ModePanel: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 105, display: "flex", justifyContent: "center" }}><Infinity8 w={170} draw={interpolate(frame, [4, 22], [0, 1], { ...clamp, easing: ease })} /></div>
      <PopIn delay={f(0.5)} from="up" style={{ position: "absolute", left: 0, right: 0, top: 318, textAlign: "center" }}><T s={112}>Persistent <span style={{ color: C.v }}>Mode</span></T></PopIn>
      {/* OpenAI's own clip of the picker: the infinity button is pressed at 3.28s in the source, on the word "change" */}
      <PopIn delay={f(1.3)} from="up" style={{ position: "absolute", left: 80, top: 474 }}>
        <div style={{ width: 920, height: 416, borderRadius: 34, overflow: "hidden", position: "relative", background: "#fff", boxShadow: `0 30px 80px rgba(0,0,0,0.6), 0 0 0 5px ${C.v}` }}>
          <Sequence from={f(1.3)} layout="none"><OffthreadVideo src={asset("picker.mp4")} muted startFrom={f(2.08)} style={{ position: "absolute", height: 416, width: 1404, right: 0, top: 0, maxWidth: "none" }} /></Sequence>
        </div>
      </PopIn>
    </>
  );
};
/* the same prompt again and again */
const NAG: [number, string][] = [[17.01, "Build the whole app"], [18.09, "keep going"], [18.89, "keep going"], [20.02, "keep going"], [20.63, "keep going"], [22.14, "do another round"], [23.02, "make it better"]];
const NagPanel: React.FC = () => {
  const t = useCurrentFrame() / FPS + 16.79;
  const shown = NAG.filter(([a]) => t >= a);
  const y = NAG.reduce((s, [a]) => s + interpolate(t, [a, a + 0.2], [0, 1], { ...clamp, easing: ease }), 0);
  return (
    <>
      <div style={{ position: "absolute", left: 60, right: 60, top: 240, bottom: 90, overflow: "hidden" }}>
        {shown.map(([, s], i) => (
          <div key={i} style={{ position: "absolute", right: 0, top: 510 - (y - i) * 118, background: i === 0 ? C.s2 : C.v, borderRadius: "34px 34px 8px 34px", padding: "20px 34px", border: `1px solid ${C.line}` }}>
            <T s={50} w={800} c={i === 0 ? C.text : "#0B0613"}>{s}</T>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 120, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Logo n="codex" s={76} /><T s={48} w={800}>Codex</T></div>
        <div style={{ ...card, borderRadius: 99, padding: "14px 30px" }}><T s={40} mono w={800}>{shown.length} prompts</T></div>
      </div>
    </>
  );
};
/* real text from OpenAI's docs page, highlighted as he says "without you babysitting it" */
const DocsCard: React.FC<{ delay: number }> = ({ delay }) => {
  const p = interpolate(useCurrentFrame(), [delay + f(1.5), delay + f(2.2)], [0, 1], { ...clamp, easing: ease });
  return (
    <PopIn delay={delay} from="up" style={{ position: "absolute", left: 50, top: 300 }}>
      <div style={{ width: 980, borderRadius: 30, overflow: "hidden", background: "#000", border: `3px solid ${C.v}`, boxShadow: "0 30px 70px rgba(0,0,0,0.6)" }}>
        <div style={{ position: "relative", height: 262, overflow: "hidden" }}>
          <Img src={asset("docs.png")} style={{ position: "absolute", left: 14, top: 0, width: 1000, maxWidth: "none" }} />
          <div style={{ position: "absolute", left: 24, top: 206, width: 786 * p, height: 45, borderRadius: 9, background: C.v, opacity: 0.45, mixBlendMode: "screen" }} />
        </div>
        <div style={{ background: C.s2, padding: "16px 32px", display: "flex", alignItems: "center", gap: 16 }}><Logo n="openai" s={36} /><T s={30} w={700} c={C.mute} style={{ letterSpacing: 0 }}>OpenAI docs: learn.chatgpt.com</T></div>
      </div>
    </PopIn>
  );
};
const LoopPanel: React.FC = () => {
  const t = useCurrentFrame() / FPS + 26.52;
  const steps = ["Plan", "Build", "Test", "Improve"];
  const on = t < 30.87 ? -1 : Math.floor((t - 30.87) / 0.42) % 4;
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 120, display: "flex", justifyContent: "center" }}>
        {t >= 29.29 ? <PopIn delay={f(29.29 - 26.52)}><div style={{ ...card, padding: "22px 40px", display: "flex", gap: 24, alignItems: "center" }}><T s={34} mono w={700} c={C.mute}>1 prompt</T><T s={54} w={800}>The big picture</T></div></PopIn> : <div style={{ display: "flex", alignItems: "center", gap: 24, marginTop: 4 }}><Logo n="codex" s={96} /><T s={72}>Persistent Mode</T></div>}
      </div>
      {t < 30.87 ? <div style={{ position: "absolute", left: 0, right: 0, top: 300, display: "flex", justifyContent: "center" }}><Infinity8 w={320} /></div> : <DocsCard delay={f(30.87 - 26.52)} />}
      <div style={{ position: "absolute", left: 50, right: 50, top: 720, display: "flex", justifyContent: "space-between" }}>
        {steps.map((s, i) => <div key={s} style={{ width: 230, textAlign: "center", padding: "22px 0", borderRadius: 24, background: on === i ? C.v : C.s1, border: `1px solid ${C.line}`, opacity: t < 30.87 ? 0.35 : 1 }}><T s={42} w={800} c={on === i ? "#0B0613" : C.text}>{s}</T></div>)}
      </div>
    </>
  );
};
const BenchPanel: React.FC = () => {
  const fr = useCurrentFrame();
  const rows: [string, number, string, number][] = [["Max effort", 67.3, "#59607A", f(35.25 - 34.26)], ["Persistent", 78.5, C.v, f(36.7 - 34.26)]];
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 130 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}><Logo n="openai" s={78} /><T s={64}>OpenAI's own test</T></div>
      <T s={36} w={600} c={C.mute} style={{ marginTop: 14, letterSpacing: -0.5 }}>Hard math research problems, GPT-6.3 Astra</T>
      {rows.map(([n, v, c, d]) => {
        const p = interpolate(fr, [d, d + 24], [0, 1], { ...clamp, easing: ease });
        return (
          <div key={n} style={{ marginTop: 50, opacity: interpolate(fr, [d - 1, d + 6], [0, 1], clamp) }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 16 }}><T s={48} w={800}>{n}</T><T s={92} c={c === C.v ? C.v : C.text}>{(v * p).toFixed(1)}%</T></div>
            <div style={{ height: 46, borderRadius: 14, background: C.s2, overflow: "hidden" }}><div style={{ width: `${v * p}%`, height: "100%", background: c, borderRadius: 14 }} /></div>
          </div>
        );
      })}
      <T s={29} w={600} c={C.mute} style={{ marginTop: 44, letterSpacing: 0 }}>Source: OpenAI, internal evaluation, up to 24h per problem</T>
    </div>
  );
};
const CtaPanel: React.FC = () => (
  <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 40 }}><Logo n="codex" s={170} /><Infinity8 w={120} /></div>
    <T s={92} style={{ textAlign: "center" }}>Best for</T>
    <PopIn delay={f(0.95)}><div style={{ ...card, padding: "24px 44px" }}><T s={66} w={800}>Big coding tasks</T></div></PopIn>
    <PopIn delay={f(2.05)}><div style={{ ...card, padding: "24px 44px" }}><T s={66} w={800}>Long projects</T></div></PopIn>
  </div>
);

const TopTag: React.FC<{ children: React.ReactNode; delay?: number }> = ({ children, delay = 0 }) => (
  <PopIn delay={delay} from="down" style={{ position: "absolute", left: 0, right: 0, top: 290, display: "flex", justifyContent: "center" }}>
    <div style={{ ...card, background: "rgba(12,13,20,0.88)", borderRadius: 32, padding: "24px 44px" }}><T s={62}>{children}</T></div>
  </PopIn>
);
/* effects-skill clips (word behind the head, comment box, follow tap) laid over the matching seconds */
const Fx: React.FC<{ n: string }> = ({ n }) => useContext(Overlay) ? null : <OffthreadVideo src={staticFile(`r/r10fx_${n}.mp4`)} muted style={{ width: "100%", height: "100%" }} />;

const app = (i: number, over: React.ReactNode): Seg => ({ a: SHOTS[i].a, b: SHOTS[i].b, over: <><Demo s={SHOTS[i]} />{over}<Tap s={SHOTS[i]} /></> });
type Seg = { a: number; b: number; split?: React.ReactNode; over?: React.ReactNode };
const SEGS: Seg[] = [
  { a: 0, b: 3.84, split: <TitlePanel /> },
  { a: 3.84, b: 8.28, over: <><Fx n="hidden" /><PopIn delay={f(2.05)} from="down" style={{ position: "absolute", left: 0, right: 0, top: 250, display: "flex", justifyContent: "center" }}><div style={{ ...card, background: "rgba(12,13,20,0.9)", borderRadius: 40, padding: "20px 48px 20px 26px", display: "flex", gap: 26, alignItems: "center" }}><Logo n="codex" s={116} /><T s={76}>Codex</T></div></PopIn></> },
  { a: 8.28, b: 11.84, split: <ModePanel /> },
  { a: 16.79, b: 23.68, split: <NagPanel /> },
  { a: 25.1, b: 26.52, over: <Fx n="handsoff" /> },
  { a: 26.52, b: 34.26, split: <LoopPanel /> },
  { a: 34.26, b: 39.61, split: <BenchPanel /> },
  { a: 40.14, b: 43.46, over: <TopTag delay={f(0.65)}>Test it on <span style={{ color: C.v }}>your</span> work first</TopTag> },
  app(0, <FollowAlong />),
  app(1, <Step n={2}>General → scroll down</Step>),
  app(2, <Step n={3}>Find Persistent mode</Step>),
  app(3, <><Mark s={SHOTS[3]} at={0.1} x={405} y={966} w={670} h={112} color={C.v} /><Step n={3} still>Find Persistent mode</Step></>),
  app(4, <Step n={3} still>Turn it on</Step>),
  app(5, <><Mark s={SHOTS[5]} at={0.65} x={559} y={960} w={335} h={48} color={C.amber} /><Warn /></>),
  app(6, <Step n={4}>Open model selector</Step>),
  app(7, <Step n={5}>Pick GPT-6.3 Astra</Step>),
  app(8, <><Step n={5} still>Tap ∞ Persistent</Step><Done /></>),
  { a: 73.55, b: 78.14, split: <CtaPanel /> },
  { a: 78.14, b: 79.89, over: <Fx n="comment" /> },
  { a: 82.08, b: 84.17, over: <Fx n="follow" /> },
];
const isSplit = (t: number) => SEGS.some((s) => s.split && t >= s.a && t < s.b);

/* ---------- captions ---------- */
const chunks = chunkWords(D.words, 3, 17);
const KEY = /^(persistent|mode|codex|astra|hands-off|babysitting|settings|general|usage|limit)$/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const c = activeChunk(chunks, t);
  if (!c) return null;
  const split = isSplit(t);
  return (
    <div style={{ position: "absolute", top: split ? SEAM - 50 : 1340, left: 40, right: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ background: "rgba(9,10,16,0.9)", border: `1px solid ${C.line}`, borderRadius: 28, padding: "14px 34px", display: "flex", gap: 18 }}>
        {c.words.map((w, i) => {
          const s = w.w.replace(/["“”]/g, "").replace(/[,.]$/, "");
          const on = t >= w.s - 0.03;
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 800, fontSize: 66, letterSpacing: -2, lineHeight: 1.1, whiteSpace: "nowrap", color: KEY.test(s) && on ? C.v : "#fff", opacity: on ? 1 : 0.45 }}>{s}</span>;
        })}
      </div>
    </div>
  );
};

/* small sound family: whoosh = scene change, pop = item appears, click = real click in the footage, ding = payoff */
const SFX: [number, string, number][] = [
  [0, "impact", 0.32], [3.32, "pop", 0.25], [8.28, "whoosh", 0.22], [8.77, "impact", 0.3], [5.92, "pop", 0.22], [9.6, "pop", 0.22], [10.78, "click", 0.4], [30.9, "pop", 0.22], [16.79, "whoosh", 0.16],
  ...NAG.map(([a]) => [a, "pop", 0.25] as [number, string, number]),
  [26.52, "whoosh", 0.22], [29.29, "pop", 0.25], [34.26, "whoosh", 0.2], [35.25, "pop", 0.2], [36.7, "pop", 0.25], [40.77, "pop", 0.22],
  [74.42, "pop", 0.22], [75.52, "pop", 0.22], [82.42, "click", 0.4],
  ...SHOTS.filter((s) => s.tap).map((s) => [s.a + s.tap![0], "click", 0.45] as [number, string, number]),
  [SHOTS[0].a, "whoosh", 0.3], [57.45, "pop", 0.22], [63.95, "riser", 0.12], [72.38, "ding", 0.3], [73.55, "whoosh", 0.2],
];
export const Reel10: React.FC<{ overlay?: boolean }> = ({ overlay = false }) => (
  <Overlay.Provider value={overlay}><AbsoluteFill style={{ background: overlay ? undefined : "#000" }}>
    {!overlay && <OffthreadVideo src={staticFile("r/r10f_aroll.mp4")} muted style={{ width: "100%", height: "100%" }} />}
    {SEGS.map((s, i) => (
      <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}>{s.split ? <Split offset={f(s.a)}>{s.split}</Split> : s.over}</Sequence>
    ))}
    <Captions />
    <Audio src={staticFile("r/r10f_aroll.mp4")} />
    <Music src="r/r10_music.wav" total={END} base={0.1} />
    {SFX.map(([at, n, v], i) => <Sfx key={i} at={at} name={n} vol={v} />)}
  </AbsoluteFill></Overlay.Provider>
);
