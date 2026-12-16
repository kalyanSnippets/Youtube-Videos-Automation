import React, { createContext, useContext } from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INTER, MONO } from "./lib";
import WORDS from "../public/r/r29_words.json";
import FACE from "../public/r/r29_face.json";

/* Reel 29: ChatGPT Skydive. Same look as the long video (natural grade, dark cinematic, cyan accent),
   official OpenAI clips, the speaker as a cut-out under/over graphics, word captions. 1080x1920 @30. */

const FPS = 30;
const AbsCtx = createContext(0);
const useF = () => useContext(AbsCtx);
type Wd = { w: string; s: number; e: number };
const WS = (WORDS as { duration: number; words: Wd[] }).words;
const DUR = (WORDS as { duration: number }).duration;
export const R29_FRAMES = Math.round((DUR + 0.9) * FPS);
const fr = (s: number) => Math.round(s * FPS);
const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/* time of the word nearest to `near` (seconds) */
const q = (w: string, near: number) => {
  let best = near, d = 1e9;
  for (const x of WS) {
    const k = x.w.replace(/[.,!?]/g, "").toLowerCase();
    if (k === w.toLowerCase() && Math.abs(x.s - near) < d) { d = Math.abs(x.s - near); best = x.s; }
  }
  return best;
};

const D = { bg: "#06070B", cyan: "#6CCFE6", warm: "#FFE14D", red: "#FF5A5F", green: "#3DDC97", ink: "#fff" };
const PANEL_B = 1040; // bottom edge of the top media panel in split shots

/* ---------- cue times (s) ---------- */
const T = {
  big: q("big", 1.5), computers: q("computers", 4.3), telling: q("telling", 6.5), but: q("but", 8.7), actually: q("actually", 9.2),
  code: q("code", 12.0), instr: q("instructions", 12.8), opening: q("opening", 14.2), clicking: q("clicking", 15.4), editing: q("editing", 16.0),
  talking: q("talking", 17.8), sky: q("skydive", 20.2), guys: q("guys", 21.2), someone: q("someone", 23.0), premiere: q("premiere", 23.5),
  commands: q("commands", 26.5), cutting: q("cutting", 27.0), timeline: q("timeline", 28.4), moved: q("moved", 29.3), illus: q("illustrator", 30.0),
  imagine: q("imagine", 33.0), mouse: q("mouse", 35.5), keyboard: q("keyboard", 35.9), openai2: q("openai", 36.7), ten: q("10", 38.1), faster: q("faster", 38.6),
  thing: q("thing", 41.0), moments: q("moments", 42.2), there: q("there", 43.5), how: q("how", 45.2), what: q("what", 45.9), who: q("who", 47.0),
  broken: q("broken", 48.6), youtube: q("youtube", 51.3), head: q("head", 52.0), watch: q("watch", 53.9), comment: q("comment", 55.8), sk2: q("skydive", 56.1),
  links: q("links", 57.2), follow: q("follow", 59.0),
};
const END = DUR;

/* ---------- small helpers ---------- */
const ease = Easing.bezier(0.2, 0.9, 0.25, 1);
const pop = (f: number, at: number, d = 10) => interpolate(f, [fr(at), fr(at) + d], [0, 1], { ...cl, easing: Easing.bezier(0.3, 1.5, 0.5, 1) });
const vis = (f: number, a: number, b = 1e9, fi = 5, fo = 6) => interpolate(f, [fr(a), fr(a) + fi, fr(b) - fo, fr(b)], [0, 1, 1, 0], cl);

const LOGO: Record<string, [string, string?]> = {
  chatgpt: ["chatgpt.svg"], illustrator: ["illustrator.svg"], photoshop: ["photoshop.svg"], premiere: ["premiere.svg"],
  youtube: ["youtube.svg", "#FF0033"], instagram: ["instagram.svg", "#E4405F"], apple: ["apple.svg", "#FFFFFF"],
};
const Logo: React.FC<{ n: string; s?: number; c?: string; style?: React.CSSProperties }> = ({ n, s = 80, c, style }) => {
  const [file, tint] = LOGO[n];
  const url = staticFile(`b/l2/logo/${file}`);
  const col = c ?? tint;
  if (col) return <div style={{ width: s, height: s, flex: "none", background: col, WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center", ...style }} />;
  return <img src={url} style={{ width: s, height: s, objectFit: "contain", flex: "none", ...style }} />;
};
const LogoPop: React.FC<{ at: number; until: number; n: string; x: number; y: number; s?: number; label?: string }> = ({ at, until, n, x, y, s = 130, label }) => {
  const f = useF();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  const p = pop(f, at, 12);
  const r = f - fr(at);
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: o, transform: `translate(-50%,-50%) scale(${0.4 + 0.6 * p}) rotate(${(1 - p) * -18}deg)`, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      <div style={{ position: "relative", width: s * 1.35, height: s * 1.35, borderRadius: s * 0.34, background: "#fff", display: "grid", placeItems: "center", boxShadow: `0 20px 50px rgba(0,0,0,0.5), 0 0 ${40 + 20 * Math.sin(r / 6)}px ${D.cyan}66` }}>
        <Logo n={n} s={s} />
        <div style={{ position: "absolute", inset: -10 - r * 1.6, borderRadius: s * 0.5, border: `4px solid ${D.cyan}`, opacity: interpolate(r, [0, 18], [0.9, 0], cl) }} />
      </div>
      {label && <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 34, color: "#fff", background: "rgba(8,10,16,0.75)", padding: "6px 18px", borderRadius: 999 }}>{label}</div>}
    </div>
  );
};
const Tag: React.FC<{ at: number; until: number; children: React.ReactNode; top?: number }> = ({ at, until, children, top = 70 }) => {
  const f = useF();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: 40, top, opacity: o * 0.92, fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 1, color: "#0b0d12", background: D.cyan, padding: "6px 14px", borderRadius: 8 }}>{children}</div>;
};

/* ---------- media: official clips ---------- */
const Media: React.FC<{ src: string; from: number; fit?: "cover" | "card"; focus?: number; zoom?: [number, number]; dur: number; rate?: number; h?: number }> = ({ src, from, fit = "cover", focus = 0.5, zoom = [1, 1.08], dur, rate = 1, h = 1920 }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, fr(dur)], zoom, cl);
  const v = (style: React.CSSProperties, blur = false) => (
    <OffthreadVideo muted src={staticFile(src)} startFrom={fr(from)} playbackRate={rate} style={{ position: "absolute", ...style, ...(blur ? { filter: "blur(40px) brightness(0.45) saturate(1.1)" } : {}) }} />
  );
  if (fit === "cover") {
    return (
      <AbsoluteFill style={{ overflow: "hidden", height: h }}>
        <div style={{ position: "absolute", inset: 0, transform: `scale(${z})`, transformOrigin: `${focus * 100}% 50%` }}>
          {v({ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${focus * 100}% 50%` })}
        </div>
      </AbsoluteFill>
    );
  }
  const w = 1080 * 1.06, hh = (w * 9) / 16;
  return (
    <AbsoluteFill style={{ overflow: "hidden", height: h }}>
      {v({ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.2)" }, true)}
      <div style={{ position: "absolute", left: (1080 - w) / 2, top: (h - hh) / 2, width: w, height: hh, transform: `scale(${z})`, borderRadius: 18, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }}>
        {v({ width: "100%", height: "100%", objectFit: "cover" })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- the speaker ---------- */
const faceAt = (t: number) => {
  const F = FACE as { t: number[]; cx: number[]; cy: number[]; h: number[] };
  const i = Math.max(0, Math.min(F.t.length - 2, Math.floor(t / 0.2)));
  const k = Math.max(0, Math.min(1, (t - F.t[i]) / 0.2));
  const g = (a: number[]) => a[i] + (a[i + 1] - a[i]) * k;
  return { cx: g(F.cx), cy: g(F.cy), h: g(F.h) };
};
/* split placement: head top at y=900, face centred, face height ~400 */
const splitXf = (t: number) => {
  const { cx, cy, h } = faceAt(t);
  const s = Math.max(1.0, Math.min(1.08, 410 / h));
  const top = cy - 0.82 * h;
  return { s, tx: 540 - cx * s, ty: 905 - top * s };
};
const ARoll: React.FC<{ mode: "face" | "split"; zoom?: number; behind?: React.ReactNode; panel?: React.ReactNode }> = ({ mode, zoom = 1, behind, panel }) => {
  const f = useF();
  const off = f - useCurrentFrame();
  const t = f / FPS;
  const vid = (src: string, style: React.CSSProperties = {}) =>
    src.endsWith(".webm")
      ? <OffthreadVideo muted transparent startFrom={off} src={staticFile(src)} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, ...style }} />
      : <OffthreadVideo muted startFrom={off} src={staticFile(src)} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, ...style }} />;
  if (mode === "face") {
    const xf = { transform: `scale(${zoom})`, transformOrigin: `${faceAt(t).cx / 10.8}% 40%` };
    return (
      <AbsoluteFill style={{ background: D.bg }}>
        <AbsoluteFill style={xf}>{vid("r/r29_aroll.mp4")}</AbsoluteFill>
        {behind && <AbsoluteFill>{behind}</AbsoluteFill>}
        {behind && <AbsoluteFill style={xf}>{vid("r/r29_matte.webm")}</AbsoluteFill>}
      </AbsoluteFill>
    );
  }
  const { s, tx, ty } = splitXf(t);
  const xf: React.CSSProperties = { transform: `translate(${tx}px, ${ty}px) scale(${s})`, transformOrigin: "0 0" };
  return (
    <AbsoluteFill style={{ background: D.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(700px 500px at 50% 1500px, ${D.cyan}22, transparent 70%)` }} />
      <AbsoluteFill style={xf}>{vid("r/r29_aroll.mp4", { filter: "brightness(0.97)" })}</AbsoluteFill>
      <AbsoluteFill style={{ height: PANEL_B, overflow: "hidden", borderBottomLeftRadius: 44, borderBottomRightRadius: 44, boxShadow: "0 20px 60px rgba(0,0,0,0.7)" }}>
        {panel}
      </AbsoluteFill>
      {/* head pops over the panel edge */}
      <AbsoluteFill style={{ clipPath: `inset(${PANEL_B - 260}px 0 ${1920 - PANEL_B - 2}px 0)` }}>
        <AbsoluteFill style={xf}>{vid("r/r29_matte.webm")}</AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* big keyword behind the head (face shots) */
const Behind: React.FC<{ lines: { t: string; at: number; c?: string; strike?: boolean }[]; until: number; y: number; size: number }> = ({ lines, until, y, size }) => {
  const f = useF();
  return (
    <AbsoluteFill>
      {lines.map((l, i) => {
        const o = vis(f, l.at, until);
        if (o <= 0) return null;
        const p = interpolate(f, [fr(l.at), fr(l.at) + 8], [0, 1], { ...cl, easing: ease });
        const st = interpolate(f, [fr(l.at) + 8, fr(l.at) + 16], [0, 1], cl);
        return (
          <div key={i} style={{ position: "absolute", left: 0, right: 0, top: y + i * size * 0.92, textAlign: "center", opacity: o, transform: `translateY(${(1 - p) * 60}px) scale(${1.25 - 0.25 * p})`, filter: `blur(${(1 - p) * 10}px)` }}>
            <span style={{ position: "relative", fontFamily: INTER, fontWeight: 900, fontSize: size, letterSpacing: -size * 0.04, color: l.c ?? "#fff", lineHeight: 1, textShadow: "0 10px 40px rgba(0,0,0,0.45)", whiteSpace: "nowrap" }}>
              {l.t}
              {l.strike && <div style={{ position: "absolute", left: -10, top: "52%", height: size * 0.1, width: `${st * 104}%`, background: D.red, borderRadius: 8, transform: "rotate(-3deg)" }} />}
            </span>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------- panel graphics (top half in split shots) ---------- */
const PanelBg: React.FC = () => {
  const f = useF();
  return (
    <AbsoluteFill style={{ background: "#0a0d14" }}>
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.08) 1.5px, transparent 1.5px)", backgroundSize: "36px 36px", backgroundPosition: `0 ${f * 0.4}px` }} />
      <AbsoluteFill style={{ background: `radial-gradient(800px 500px at 50% 35%, ${D.cyan}1f, transparent 70%)` }} />
    </AbsoluteFill>
  );
};
/* until now: you tell ChatGPT what you want */
const ChatPanel: React.FC<{ at: number }> = ({ at }) => {
  const f = useF();
  const msg = "Write me an email to my landlord about the broken heater";
  const n = Math.floor(interpolate(f, [fr(at) + 6, fr(at) + 40], [0, msg.length], cl));
  const reply = interpolate(f, [fr(at) + 46, fr(at) + 56], [0, 1], cl);
  const p = pop(f, at, 12);
  return (
    <AbsoluteFill>
      <PanelBg />
      <div style={{ position: "absolute", left: 90, right: 90, top: 210, height: 640, borderRadius: 32, background: "#212121", boxShadow: "0 30px 80px rgba(0,0,0,0.6)", transform: `perspective(1600px) rotateX(${(1 - p) * 18}deg) scale(${0.9 + 0.1 * p})`, opacity: p, overflow: "hidden", fontFamily: INTER }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "26px 32px", borderBottom: "1px solid #333" }}>
          <Logo n="chatgpt" s={52} style={{ borderRadius: 12 }} /><span style={{ color: "#fff", fontSize: 34, fontWeight: 700 }}>ChatGPT</span>
        </div>
        <div style={{ position: "absolute", right: 32, top: 130, maxWidth: 640, background: "#303030", color: "#fff", fontSize: 36, lineHeight: 1.3, padding: "20px 26px", borderRadius: 26 }}>{msg.slice(0, n)}<span style={{ opacity: n < msg.length ? 1 : 0 }}>|</span></div>
        <div style={{ position: "absolute", left: 32, top: 330, right: 120, opacity: reply, transform: `translateY(${(1 - reply) * 20}px)` }}>
          {[0.95, 0.8, 0.88, 0.55].map((w, i) => <div key={i} style={{ height: 22, width: `${w * 100}%`, background: "#3a3a3a", borderRadius: 11, marginBottom: 20 }} />)}
          <div style={{ color: "#9a9a9a", fontSize: 28, marginTop: 6 }}>…and then <b style={{ color: "#fff" }}>you</b> copy, paste and click.</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
/* not code, not instructions */
const NotPanel: React.FC = () => {
  const f = useF();
  const items: [string, number, string][] = [["Generating code", T.code, "</>"], ["Giving instructions", T.instr, "1. 2. 3."]];
  return (
    <AbsoluteFill>
      <PanelBg />
      {items.map(([t, at, ic], i) => {
        const p = pop(f, at - 0.35, 10);
        const st = interpolate(f, [fr(at) + 4, fr(at) + 12], [0, 1], cl);
        return (
          <div key={i} style={{ position: "absolute", left: 110, right: 110, top: 270 + i * 270, height: 200, borderRadius: 30, background: "#141a25", border: "2px solid #2a3343", display: "flex", alignItems: "center", gap: 34, padding: "0 44px", opacity: p, transform: `translateX(${(1 - p) * (i ? 120 : -120)}px)`, fontFamily: INTER }}>
            <div style={{ width: 110, height: 110, borderRadius: 24, background: "#0b0f17", display: "grid", placeItems: "center", fontFamily: MONO, fontWeight: 700, fontSize: 34, color: D.cyan }}>{ic}</div>
            <div style={{ position: "relative", fontWeight: 800, fontSize: 56, color: "#fff", opacity: 1 - 0.45 * st }}>
              {t}
              <div style={{ position: "absolute", left: -8, top: "52%", height: 9, width: `${st * 106}%`, background: D.red, borderRadius: 6 }} />
            </div>
            <div style={{ marginLeft: "auto", width: 70, height: 70, borderRadius: 35, background: D.red, display: "grid", placeItems: "center", color: "#fff", fontWeight: 900, fontSize: 44, transform: `scale(${pop(f, at + 0.2, 8)})` }}>✕</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
/* opening apps, clicking buttons, editing videos */
const DoPanel: React.FC = () => {
  const f = useF();
  const items: [string, number, React.ReactNode][] = [
    ["Opening applications", T.opening, <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{["#ff6b6b", "#ffd166", "#06d6a0", "#4dabf7"].map((c) => <div key={c} style={{ width: 30, height: 30, borderRadius: 8, background: c }} />)}</div>],
    ["Clicking buttons", T.clicking, <svg width={64} height={76} viewBox="0 0 24 30"><path d="M2 2l18 14-8 1.5 4.5 9-3.5 1.6-4.4-9L2 24z" fill="#fff" stroke="#111" strokeWidth="1.2" strokeLinejoin="round" /></svg>],
    ["Editing videos", T.editing, <div style={{ display: "flex", gap: 5 }}>{[40, 24, 52, 32].map((w, i) => <div key={i} style={{ width: w * 0.5, height: 50, borderRadius: 5, background: i % 2 ? "#9999FF" : D.cyan }} />)}</div>],
  ];
  return (
    <AbsoluteFill>
      <PanelBg />
      <div style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center", fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 4, color: D.cyan, opacity: vis(f, T.opening - 0.4) }}>CHATGPT ON YOUR COMPUTER</div>
      {items.map(([t, at, ic], i) => {
        const p = pop(f, at - 0.1, 10);
        const tick = pop(f, at + 0.15, 8);
        return (
          <div key={i} style={{ position: "absolute", left: 100, right: 100, top: 220 + i * 230, height: 190, borderRadius: 30, background: "#141a25", border: `2px solid ${tick > 0.5 ? D.green + "88" : "#2a3343"}`, display: "flex", alignItems: "center", gap: 34, padding: "0 40px", opacity: p, transform: `scale(${0.85 + 0.15 * p})`, fontFamily: INTER }}>
            <div style={{ width: 110, height: 110, borderRadius: 24, background: "#0b0f17", display: "grid", placeItems: "center" }}>{ic}</div>
            <div style={{ fontWeight: 800, fontSize: 54, color: "#fff" }}>{t}</div>
            <div style={{ marginLeft: "auto", width: 70, height: 70, borderRadius: 35, background: D.green, display: "grid", placeItems: "center", color: "#06110c", fontWeight: 900, fontSize: 42, transform: `scale(${tick})` }}>✓</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
/* Skydive-style voice pill with live bars */
const VoicePill: React.FC<{ at: number; until: number; y: number }> = ({ at, until, y }) => {
  const f = useF();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  const p = pop(f, at, 10);
  return (
    <div style={{ position: "absolute", left: 540, top: y, transform: `translate(-50%,0) scale(${0.7 + 0.3 * p})`, opacity: o, display: "flex", alignItems: "center", gap: 22, padding: "22px 34px", borderRadius: 999, background: "rgba(255,255,255,0.92)", boxShadow: `0 20px 60px rgba(0,0,0,0.35), 0 0 40px ${D.cyan}66`, fontFamily: INTER }}>
      <div style={{ width: 40, height: 40, borderRadius: 20, background: `radial-gradient(circle at 35% 35%, #9ee7ff, #2b7bff)` }} />
      <span style={{ fontSize: 40, fontWeight: 700, color: "#111" }}>Listening</span>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        {Array.from({ length: 9 }).map((_, i) => <div key={i} style={{ width: 8, borderRadius: 4, background: "#111", height: 12 + 34 * Math.abs(Math.sin(f / 3.2 + i * 0.9)) * (0.5 + 0.5 * Math.sin(i)) }} />)}
      </div>
    </div>
  );
};
/* the 10x moment over OpenAI's own speed race */
const TenX: React.FC = () => {
  const f = useF();
  const o = vis(f, T.ten - 0.1, T.thing - 0.1);
  if (o <= 0) return null;
  const p = pop(f, T.ten - 0.1, 9);
  const n = Math.round(interpolate(f, [fr(T.ten - 0.1), fr(T.ten) + 10], [1, 10], cl));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 250, textAlign: "center", opacity: o, transform: `scale(${1.6 - 0.6 * p})`, fontFamily: INTER }}>
      <div style={{ fontWeight: 900, fontSize: 300, letterSpacing: -14, lineHeight: 0.9, color: "#fff", textShadow: `0 0 60px ${D.cyan}aa, 0 10px 40px rgba(0,0,0,0.6)` }}>{n}×</div>
      <div style={{ fontWeight: 900, fontSize: 84, color: D.warm, letterSpacing: -2, opacity: vis(f, T.faster - 0.05) }}>FASTER</div>
      <div style={{ fontWeight: 600, fontSize: 30, color: "#cfd6e3", marginTop: 10, opacity: vis(f, T.faster + 0.2) }}>than OpenAI's previous computer use</div>
    </div>
  );
};
/* "just a few moments": a mosaic of launch shots */
const MOS: [string, number][] = [["b/l2/film.mp4", 33], ["b/l2/film.mp4", 56], ["b/l2/ps.mp4", 9], ["b/l2/film.mp4", 96]];
const MomentsPanel: React.FC = () => {
  const f = useF();
  const at = T.thing;
  const toList = interpolate(f, [fr(T.there) - 6, fr(T.there) + 6], [0, 1], cl);
  const rows: [string, number, string][] = [["How it works", T.how, "⚙"], ["What it can do", T.what, "✦"], ["Who can get access", T.who, "🔑"]];
  return (
    <AbsoluteFill>
      <PanelBg />
      {MOS.map(([src, from], i) => {
        const p = pop(f, at + 0.25 + i * 0.28, 10);
        const x = 60 + (i % 2) * 500, y = 150 + Math.floor(i / 2) * 400;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: 460, height: 360, borderRadius: 22, overflow: "hidden", opacity: p * (1 - toList), transform: `scale(${(0.7 + 0.3 * p) * (1 - 0.2 * toList)}) rotate(${(i % 2 ? 2 : -2) * (1 - p)}deg)`, boxShadow: "0 20px 50px rgba(0,0,0,0.6)" }}>
            <OffthreadVideo muted src={staticFile(src)} startFrom={fr(from)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: 940, textAlign: "center", fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: "#9fb0c8", opacity: (1 - toList) * vis(f, T.moments) }}>JUST A FEW MOMENTS FROM THE LAUNCH</div>
      {rows.map(([t, a, ic], i) => {
        const p = pop(f, a - 0.15, 10);
        return (
          <div key={i} style={{ position: "absolute", left: 110, right: 110, top: 230 + i * 230, height: 180, borderRadius: 30, background: "#141a25", border: `2px solid ${D.cyan}55`, display: "flex", alignItems: "center", gap: 30, padding: "0 40px", opacity: p * toList, transform: `translateX(${(1 - p) * 140}px)`, fontFamily: INTER }}>
            <div style={{ width: 100, height: 100, borderRadius: 24, background: `${D.cyan}22`, display: "grid", placeItems: "center", fontSize: 54, color: D.cyan }}>{ic}</div>
            <div style={{ fontWeight: 800, fontSize: 56, color: "#fff" }}>{t}</div>
            <div style={{ marginLeft: "auto", fontFamily: MONO, fontWeight: 700, fontSize: 30, color: D.cyan }}>0{i + 1}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
/* the full video on YouTube */
const YTPanel: React.FC = () => {
  const f = useF();
  const at = T.broken;
  const p = pop(f, at, 14);
  const click = fr(T.watch) + 4;
  const cx = interpolate(f, [click - 26, click], [920, 540], { ...cl, easing: ease });
  const cy = interpolate(f, [click - 26, click], [930, 470], { ...cl, easing: ease });
  const press = interpolate(f, [click, click + 3, click + 8], [1, 0.86, 1], cl);
  const prog = interpolate(f, [click + 4, fr(T.comment)], [0, 0.12], cl);
  return (
    <AbsoluteFill>
      <PanelBg />
      <div style={{ position: "absolute", left: 60, right: 60, top: 150, opacity: p, transform: `perspective(1800px) rotateX(${(1 - p) * 22}deg) scale(${0.88 + 0.12 * p})`, fontFamily: INTER }}>
        <div style={{ position: "relative", width: 960, height: 540, borderRadius: 26, overflow: "hidden", boxShadow: `0 30px 90px rgba(0,0,0,0.7), 0 0 60px ${D.cyan}33`, transform: `scale(${press})` }}>
          <Img src={staticFile("img/l2_cover.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", right: 16, bottom: 16, background: "rgba(0,0,0,0.85)", color: "#fff", fontWeight: 700, fontSize: 26, padding: "4px 10px", borderRadius: 8 }}>8:10</div>
          <div style={{ position: "absolute", left: "50%", top: "50%", transform: `translate(-50%,-50%) scale(${f < click ? 1 : 1.15})`, width: 150, height: 104, borderRadius: 30, background: "#FF0033", display: "grid", placeItems: "center", opacity: f < click + 10 ? 1 : 0.0, transition: "none" }}>
            <div style={{ width: 0, height: 0, borderTop: "26px solid transparent", borderBottom: "26px solid transparent", borderLeft: "44px solid #fff", marginLeft: 8 }} />
          </div>
          <div style={{ position: "absolute", left: 0, bottom: 0, height: 8, width: `${prog * 100}%`, background: "#FF0033" }} />
        </div>
        <div style={{ display: "flex", gap: 22, marginTop: 30, alignItems: "flex-start" }}>
          <div style={{ width: 84, height: 84, borderRadius: 42, overflow: "hidden", flex: "none", border: "3px solid #fff" }}><Img src={staticFile("img/portrait_l2.png")} style={{ width: "100%", height: "180%", objectFit: "cover", objectPosition: "50% 0%" }} /></div>
          <div>
            <div style={{ color: "#fff", fontWeight: 800, fontSize: 40, lineHeight: 1.15 }}>ChatGPT Can Now Use Your Mac (OpenAI Skydive Explained)</div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#aab3c2", fontSize: 30, marginTop: 8 }}><Logo n="youtube" s={36} /> AI with Kalyan · Full breakdown</div>
          </div>
        </div>
      </div>
      <svg width={70} height={86} viewBox="0 0 24 30" style={{ position: "absolute", left: cx, top: cy, opacity: vis(f, T.watch - 1.0, T.comment), filter: `drop-shadow(0 0 16px ${D.cyan})` }}><path d="M2 2l18 14-8 1.5 4.5 9-3.5 1.6-4.4-9L2 24z" fill="#fff" stroke="#111" strokeWidth="1.2" strokeLinejoin="round" /></svg>
    </AbsoluteFill>
  );
};
/* comment SKYDIVE */
const CommentPanel: React.FC = () => {
  const f = useF();
  const at = T.comment;
  const p = pop(f, at - 0.1, 12);
  const word = "SKYDIVE";
  const n = Math.floor(interpolate(f, [fr(T.sk2), fr(T.sk2) + 14], [0, word.length], cl));
  const sent = pop(f, T.sk2 + 0.75, 8);
  const guide = pop(f, T.links, 12);
  return (
    <AbsoluteFill>
      <PanelBg />
      <div style={{ position: "absolute", left: 70, right: 70, top: 200, borderRadius: 30, background: "#fff", padding: "30px 34px", opacity: p, transform: `translateY(${(1 - p) * 80}px)`, fontFamily: INTER, boxShadow: `0 30px 80px rgba(0,0,0,0.6), 0 0 50px ${D.cyan}44` }}>
        <div style={{ fontWeight: 800, fontSize: 34, color: "#111", marginBottom: 20 }}>Comments</div>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 70, height: 70, borderRadius: 35, background: "linear-gradient(135deg,#6CCFE6,#8B7CFF)", flex: "none" }} />
          <div style={{ flex: 1, borderBottom: "3px solid #111", fontSize: 56, fontWeight: 900, color: "#111", letterSpacing: 2, paddingBottom: 6, minHeight: 74 }}>{word.slice(0, n)}<span style={{ opacity: Math.floor(f / 8) % 2 && n < word.length ? 1 : 0 }}>|</span></div>
          <div style={{ width: 84, height: 84, borderRadius: 42, background: sent > 0.5 ? D.green : "#2b7bff", display: "grid", placeItems: "center", color: "#fff", fontSize: 40, fontWeight: 900, transform: `scale(${1 + 0.15 * Math.sin(sent * Math.PI)})` }}>{sent > 0.5 ? "✓" : "➤"}</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 120, right: 120, top: 560, borderRadius: 26, background: "#141a25", border: `2px solid ${D.cyan}66`, padding: "26px 30px", display: "flex", alignItems: "center", gap: 26, opacity: guide, transform: `scale(${0.8 + 0.2 * guide})`, fontFamily: INTER }}>
        <div style={{ width: 96, height: 120, borderRadius: 12, background: "#fff", display: "grid", placeItems: "center", fontWeight: 900, color: "#d33", fontSize: 30, flex: "none" }}>PDF</div>
        <div>
          <div style={{ color: "#fff", fontWeight: 800, fontSize: 44 }}>Official links + setup guide</div>
          <div style={{ color: D.cyan, fontWeight: 700, fontSize: 32, marginTop: 6 }}>sent to your DMs · aiwithkalyan.com</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
/* follow card (face shot, top) */
const Follow: React.FC = () => {
  const f = useF();
  const at = T.follow;
  const p = pop(f, at - 0.1, 12);
  const tap = fr(at) + 14;
  const done = f >= tap + 3;
  const s = interpolate(f, [tap, tap + 3, tap + 8], [1, 0.88, 1], cl);
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 150, opacity: p, transform: `translateY(${(1 - p) * -60}px)`, borderRadius: 34, background: "rgba(12,15,22,0.88)", border: "2px solid rgba(255,255,255,0.15)", padding: "28px 32px", display: "flex", alignItems: "center", gap: 24, fontFamily: INTER, boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }}>
      <div style={{ width: 110, height: 110, borderRadius: 55, padding: 5, background: "linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)", flex: "none" }}>
        <div style={{ width: "100%", height: "100%", borderRadius: "50%", overflow: "hidden", border: "4px solid #0c0f16" }}><Img src={staticFile("img/portrait_l2.png")} style={{ width: "100%", height: "180%", objectFit: "cover", objectPosition: "50% 0%" }} /></div>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ color: "#fff", fontWeight: 800, fontSize: 40 }}>ai_with_kalyan</div>
        <div style={{ color: "#aab3c2", fontWeight: 600, fontSize: 28 }}>Latest AI updates, explained</div>
      </div>
      <div style={{ transform: `scale(${s})`, background: done ? "#2a2f3a" : "#0095f6", color: "#fff", fontWeight: 800, fontSize: 36, padding: "18px 30px", borderRadius: 16 }}>{done ? "Following" : "Follow"}</div>
    </div>
  );
};

/* ---------- captions ---------- */
type Chunk = { words: Wd[]; s: number; e: number };
const CHUNKS: Chunk[] = (() => {
  const out: Chunk[] = [];
  let cur: Wd[] = [];
  const push = () => { if (cur.length) out.push({ words: cur, s: cur[0].s, e: cur[cur.length - 1].e }); cur = []; };
  WS.forEach((w, i) => {
    const prev = WS[i - 1];
    if (cur.length && prev && w.s - prev.e > 0.4) push();
    const len = cur.reduce((a, b) => a + b.w.length + 1, 0) + w.w.length;
    if (cur.length >= 3 || (cur.length && len > 17)) push();
    cur.push(w);
    if (/[.?!,]$/.test(w.w)) push();
  });
  push();
  return out.map((c, i) => ({ ...c, e: Math.min(out[i + 1]?.s ?? c.e + 0.4, c.e + 0.3) }));
})();
const KEY = new Set(["big", "computers", "chatgpt", "actually", "opening", "clicking", "editing", "talking", "skydive", "premiere", "illustrator", "mouse", "keyboard", "10", "faster", "youtube", "comment", "follow"]);
const Captions: React.FC<{ hide: [number, number][]; yOf: (t: number) => number }> = ({ hide, yOf }) => {
  const f = useF();
  const t = f / FPS;
  if (hide.some(([a, b]) => t >= a && t < b)) return null;
  const c = CHUNKS.find((x) => t >= x.s && t < x.e);
  if (!c) return null;
  const k = interpolate(f, [fr(c.s), fr(c.s) + 4], [0.85, 1], cl);
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: yOf(t), display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "0 18px", transform: `scale(${k})` }}>
      {c.words.map((w, i) => {
        const on = t >= w.s;
        const key = KEY.has(w.w.replace(/[.,!?]/g, "").toLowerCase());
        const cur = t >= w.s && t < w.e + 0.05;
        return (
          <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 74, letterSpacing: -1.5, textTransform: "uppercase", color: key && on ? D.warm : "#fff", opacity: on ? 1 : 0.55, padding: "0 8px", borderRadius: 12, background: cur ? `${D.cyan}` : "transparent", WebkitTextStroke: "0px", textShadow: cur ? "none" : "0 4px 18px rgba(0,0,0,0.85), 0 0 3px rgba(0,0,0,0.9)", ...(cur ? { color: "#06070B" } : {}) }}>{w.w.replace(/[,]$/, "")}</span>
        );
      })}
    </div>
  );
};

/* ---------- shot list ---------- */
type Shot = { a: number; b: number; el: React.ReactNode; cap: number };
const SHOTS: Shot[] = [
  { a: 0, b: 3.3, cap: 1380, el: <ARoll mode="face" zoom={1.04} behind={<Behind y={150} size={140} until={3.3} lines={[{ t: "SOMETHING", at: T.big - 0.35 }, { t: "BIG", at: T.big, c: D.warm }]} />} /> },
  { a: 3.3, b: 6.3, cap: 1500, el: <Media src="b/l2/film.mp4" from={4.55} rate={0.75} dur={3} focus={0.5} zoom={[1.05, 1.18]} /> },
  { a: 6.3, b: T.but - 0.05, cap: 1740, el: <ARoll mode="split" panel={<ChatPanel at={6.3} />} /> },
  { a: T.but - 0.05, b: 11.05, cap: 1500, el: <Media src="b/l2/film.mp4" from={49.6} dur={2.4} fit="card" zoom={[1.0, 1.08]} /> },
  { a: 11.05, b: T.opening - 0.35, cap: 1740, el: <ARoll mode="split" panel={<NotPanel />} /> },
  { a: T.opening - 0.35, b: T.talking - 0.6, cap: 1740, el: <ARoll mode="split" panel={<DoPanel />} /> },
  { a: T.talking - 0.6, b: 19.0, cap: 1380, el: <ARoll mode="face" zoom={1.1} /> },
  { a: 19.0, b: T.sky - 0.05, cap: 1500, el: <Media src="b/l2/ai_dive.mp4" from={1.2} dur={1.3} rate={0.8} zoom={[1.15, 1.3]} /> },
  { a: T.sky - 0.05, b: 22.95, cap: 1500, el: <Media src="b/l2/film.mp4" from={38.7} dur={2.8} fit="card" zoom={[1.0, 1.06]} /> },
  { a: 22.95, b: 24.55, cap: 1740, el: <ARoll mode="split" panel={<Media src="b/l2/sd.mp4" from={23.6} dur={1.6} focus={0.62} zoom={[1.1, 1.2]} h={PANEL_B} />} /> },
  { a: 24.55, b: 26.85, cap: 1740, el: <ARoll mode="split" panel={<Media src="b/l2/sd.mp4" from={40.2} dur={2.3} focus={0.45} zoom={[1.15, 1.3]} h={PANEL_B} />} /> },
  { a: 26.85, b: T.moved - 0.3, cap: 1740, el: <ARoll mode="split" panel={<Media src="b/l2/sd.mp4" from={64.2} dur={2.2} focus={0.45} zoom={[1.15, 1.28]} h={PANEL_B} />} /> },
  { a: T.moved - 0.3, b: T.imagine - 0.1, cap: 1740, el: <ARoll mode="split" panel={<Media src="b/r29/illus.mp4" from={0} dur={4.2} focus={0.32} zoom={[1.0, 1.08]} h={PANEL_B} />} /> },
  { a: T.imagine - 0.1, b: T.openai2 - 0.2, cap: 1380, el: <ARoll mode="face" zoom={1.06} behind={<Behind y={250} size={140} until={T.openai2 - 0.2} lines={[{ t: "NO MOUSE", at: T.mouse - 0.1, strike: true }, { t: "NO KEYBOARD", at: T.keyboard - 0.05, strike: true }]} />} /> },
  { a: T.openai2 - 0.2, b: T.thing - 0.1, cap: 1740, el: <Media src="b/l2/race.mp4" from={2} dur={4.4} fit="card" zoom={[1.0, 1.05]} /> },
  { a: T.thing - 0.1, b: T.broken - 0.1, cap: 1740, el: <ARoll mode="split" panel={<MomentsPanel />} /> },
  { a: T.broken - 0.1, b: T.comment - 0.1, cap: 1740, el: <ARoll mode="split" panel={<YTPanel />} /> },
  { a: T.comment - 0.1, b: T.follow - 0.15, cap: 1740, el: <ARoll mode="split" panel={<CommentPanel />} /> },
  { a: T.follow - 0.15, b: 99, cap: 1380, el: <ARoll mode="face" zoom={1.0} /> },
];
const capY = (t: number) => (SHOTS.find((s) => t >= s.a && t < s.b)?.cap ?? 1450);

/* ---------- sound ---------- */
const SFX: [string, number, number][] = [
  ["impact.wav", T.big, 0.3], ["whoosh.wav", 3.25, 0.22], ["typing.wav", 6.5, 0.14], ["whoosh.wav", T.but - 0.1, 0.2],
  ["swish.wav", T.code + 0.15, 0.18], ["swish.wav", T.instr + 0.15, 0.18], ["ding.wav", T.opening + 0.15, 0.12], ["click.wav", T.clicking + 0.15, 0.3], ["ding.wav", T.editing + 0.15, 0.12],
  ["pop.wav", T.talking - 0.5, 0.2], ["riser.wav", 18.2, 0.22], ["whoosh.wav", 18.95, 0.28], ["impact.wav", T.sky, 0.5],
  ["whoosh.wav", 22.9, 0.22], ["pop.wav", T.premiere, 0.2], ["whoosh.wav", T.moved - 0.35, 0.2], ["pop.wav", T.illus, 0.2],
  ["glitch.wav", T.mouse - 0.1, 0.16], ["glitch.wav", T.keyboard - 0.05, 0.16], ["whoosh.wav", T.openai2 - 0.25, 0.22], ["impact.wav", T.ten, 0.4],
  ["whoosh.wav", T.thing - 0.15, 0.2], ["pop.wav", T.how - 0.1, 0.16], ["pop.wav", T.what - 0.1, 0.16], ["pop.wav", T.who - 0.1, 0.16],
  ["whoosh.wav", T.broken - 0.15, 0.2], ["click.wav", T.watch + 0.13, 0.35], ["typing.wav", T.sk2, 0.18], ["notify.wav", T.sk2 + 0.75, 0.22],
  ["pop.wav", T.links, 0.18], ["click.wav", T.follow + 0.47, 0.35], ["ding.wav", T.follow + 0.55, 0.15],
];

export const Reel29: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const endFade = interpolate(f, [fr(END) - 4, fr(END) + 22], [1, 0], cl);
  return (
    <AbsCtx.Provider value={f}>
    <AbsoluteFill style={{ background: D.bg }}>
      {SHOTS.map((s, i) => (
        <Sequence key={i} from={fr(s.a)} durationInFrames={Math.max(1, Math.min(fr(s.b), R29_FRAMES) - fr(s.a))}>
          {s.el}
        </Sequence>
      ))}
      {/* overlays that sit above the shots */}
      <LogoPop at={0.15} until={T.big - 0.4} n="chatgpt" x={540} y={190} s={96} label="OpenAI · just announced" />
      <VoicePill at={T.talking - 0.5} until={19.0} y={210} />
      <Tag at={3.35} until={6.25}>FOOTAGE: OPENAI</Tag>
      <Tag at={T.sky} until={22.9}>FOOTAGE: OPENAI</Tag>
      <Tag at={19.05} until={T.sky - 0.1}>AI-GENERATED</Tag>
      <Tag at={22.95} until={T.moved - 0.35}>OPENAI LAUNCH STREAM</Tag>
      <LogoPop at={T.premiere} until={T.premiere + 1.6} n="premiere" x={880} y={880} s={90} />
      <LogoPop at={T.illus} until={T.illus + 1.8} n="illustrator" x={880} y={880} s={90} />
      <Tag at={T.openai2 - 0.15} until={T.thing - 0.15}>SOURCE: OPENAI, “MEET SKYDIVE”</Tag>
      {f >= fr(T.openai2 - 0.2) && f < fr(T.thing - 0.1) && <TenX />}
      {f >= fr(T.follow - 0.15) && <Follow />}
      <Captions hide={[[T.sky - 0.05, T.sky + 0.9], [T.ten - 0.1, T.faster + 0.6], [T.comment - 0.1, T.follow - 0.15]]} yOf={capY} />
      {/* fade to black at the end */}
      <AbsoluteFill style={{ background: "#000", opacity: 1 - endFade, pointerEvents: "none" }} />
      {/* sound */}
      <Audio src={staticFile("r/r29_aroll.mp4")} />
      <Audio src={staticFile("r/l2_bed.wav")} volume={(x) => interpolate(x, [0, 10, fr(T.sky) - 5, fr(T.sky), fr(T.sky) + 30, fr(END) - 20, fr(END) + 25], [0, 0.05, 0.05, 0.12, 0.055, 0.055, 0], cl)} />
      {SFX.map(([n, at, v], i) => (
        <Sequence key={i} from={Math.max(0, fr(at))} durationInFrames={60}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>
      ))}
      {t < 0 && null}
    </AbsoluteFill>
    </AbsCtx.Provider>
  );
};
