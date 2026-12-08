import React from "react";
import { AbsoluteFill, Audio, Easing, Freeze, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INTER, MONO } from "./lib";
import words from "../public/r/l1_words.json";
import cutsJson from "../public/r/l1_cuts.json";
import { B, BG, GOLD, Icon, INK, LINE, MUTED, OR, PANEL, cl } from "./L1kit";
import { CUE_LIST } from "./L1cues";

/* Long-form 1: "What Are AI Agents?" (16:9), v3.
   - The voice is its own audio track (never tied to the speaker layer), so it can never drop out.
   - Speaker on screen about half the time; stories, diagrams and history go full screen.
   - Kinetic words are timed to each spoken word; app screens are recreated and animate as he speaks.
   - Every graphic is keyed to a spoken phrase found in the cut's word timings. */
const FPS = 30;
const T = (s: number) => Math.round(s * FPS);
type WW = { text: string; start: number; end: number; type?: string };
const RAW = (words as unknown as { words: WW[] }).words.filter((w) => w.type !== "spacing");
const NUM: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" };
const norm = (x: string) => { const t = x.toLowerCase().replace(/[^a-z0-9]/g, ""); return NUM[t] ?? t; };
const WD = RAW.map((w) => ({ t: norm(w.text), s: w.start, e: w.end, raw: w.text })).filter((w) => w.t);
export const DUR = WD[WD.length - 1].e + 0.5;
const OUTRO = 9;
export const L1_FRAMES = T(DUR + OUTRO);

const find = (phrase: string, from: number) => {
  const p = phrase.toLowerCase().split(/\s+/).map(norm).filter(Boolean);
  for (let i = 0; i < WD.length; i++) {
    if (WD[i].s < from - 0.01) continue;
    if (p.every((x, j) => WD[i + j] && WD[i + j].t === x)) return WD[i].s;
  }
  throw new Error(`cue not found after ${from.toFixed(2)}s: "${phrase}"`);
};
const cues = <K extends string>(list: readonly (readonly [K, string])[]) => {
  const out = {} as Record<K, number>;
  let t = 0;
  for (const [k, ph] of list) { t = find(ph, t); out[k] = t; }
  return out;
};
const C = cues(CUE_LIST);
type K = keyof typeof C;
const F = (k: K) => T(C[k]);
/* frame of the n-th word after a cue (n = 0 is the cue word itself) */
const W = (k: K, n: number) => { const i = WD.findIndex((w) => w.s >= C[k] - 0.01); return T(WD[Math.min(WD.length - 1, i + n)].s); };

/* ---------- motion language ---------- */
const EASE = Easing.bezier(0.3, 0, 0.1, 1);
const SPRING = Easing.bezier(0.2, 1.4, 0.4, 1);
const fade = (f: number, at: number, d = 10) => interpolate(f - at, [0, d], [0, 1], { ...cl, easing: EASE });
const pop = (f: number, at: number, d = 10) => interpolate(f - at, [0, d], [0, 1], { ...cl, easing: SPRING });
const vis = (f: number, at: number, until?: number, d = 8) => (f < at ? 0 : Math.min(fade(f, at, d), until === undefined ? 1 : 1 - fade(f, until - d, d)));

/* ---------- layout ---------- */
type Mode = "face" | "pip" | "full";
type Seg = { a: number; mode: Mode; el?: React.ReactNode; tag?: string; len?: number; zoom?: number };
const PIP = { x: 1330, y: 150, w: 520, h: 760 };
const FX = 970, FY = 380; // speaker's face in the source frame
const VS = 0.78;
const rectOf = (m: Mode, z = 1) => (m === "face" ? { x: 0, y: 0, w: 1920, h: 1080, r: 0, s: z, vx: FX - FX * z, vy: FY - FY * z } : { ...PIP, x: m === "pip" ? PIP.x : 1960, r: 26, s: VS, vx: PIP.w / 2 - FX * VS, vy: PIP.h * 0.36 - FY * VS });
const CUTS: number[] = (cutsJson as unknown as number[]).map((t) => Math.round(t * 30));
const PUNCH = 1.07;
const segAt = (segs: Seg[], f: number) => { let i = 0; while (i + 1 < segs.length && segs[i + 1].a <= f) i++; return i; };

const Presenter: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const f = useCurrentFrame();
  const i = segAt(segs, f);
  const s = segs[i], ps = i > 0 ? segs[i - 1] : s;
  if (s.mode === "full") return null;
  const cur = rectOf(s.mode, s.zoom ?? 1), prev = ps.mode === "full" ? cur : rectOf(ps.mode, ps.zoom ?? 1);
  const p = interpolate(f, [s.a, s.a + 12], [0, 1], { ...cl, easing: EASE });
  const L0 = (k: keyof typeof cur) => prev[k] + (cur[k] - prev[k]) * p;
  /* punch-in on every jump cut: alternate framing so a cut reads as a camera change, face point fixed */
  let k = 0;
  while (k < CUTS.length && CUTS[k] <= f) k++;
  const zf = k % 2 ? PUNCH : 1;
  const L = (key: keyof typeof cur) => key === "s" ? L0("s") * zf : key === "vx" ? L0("vx") - FX * L0("s") * (zf - 1) : key === "vy" ? L0("vy") - FY * L0("s") * (zf - 1) : L0(key);
  const boxed = s.mode !== "face" || p < 1;
  return (
    <div style={{ position: "absolute", left: L("x"), top: L("y"), width: L("w"), height: L("h"), borderRadius: L("r"), overflow: "hidden", border: boxed ? "2px solid rgba(255,255,255,0.16)" : "none", boxShadow: boxed ? "0 30px 70px rgba(0,0,0,0.55)" : "none", background: "#000" }}>
      <OffthreadVideo muted src={staticFile("r/l1_cut.mp4")} style={{ position: "absolute", left: L("vx"), top: L("vy"), width: 1920 * L("s"), height: 1080 * L("s") }} />
    </div>
  );
};

/* ---------- building blocks ---------- */
const Canvas: React.FC<{ tint?: string }> = ({ tint = "#171a20" }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: `radial-gradient(1100px 760px at ${30 + Math.sin(f / 90) * 6}% ${40 + Math.cos(f / 110) * 6}%, ${tint} 0%, ${BG} 70%)` }} />
      <AbsoluteFill style={{ opacity: 0.35, backgroundImage: `linear-gradient(${LINE}55 1px, transparent 1px), linear-gradient(90deg, ${LINE}55 1px, transparent 1px)`, backgroundSize: "60px 60px", maskImage: "radial-gradient(900px 600px at 40% 45%, black, transparent)" }} />
    </AbsoluteFill>
  );
};
const Sh: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ textShadow: "0 6px 40px rgba(0,0,0,0.75), 0 2px 8px rgba(0,0,0,0.5)" }}>{children}</span>;
const Hi: React.FC<{ children: React.ReactNode; c?: string }> = ({ children, c = OR }) => <span style={{ color: c }}>{children}</span>;

const Txt: React.FC<{ at: number; until?: number; x: number; y: number; w?: number; size?: number; weight?: number; color?: string; align?: "left" | "center"; children: React.ReactNode; font?: string }> = ({ at, until, x, y, w = 1180, size = 44, weight = 700, color = INK, align = "left", children, font = INTER }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, opacity: o, transform: `translateY(${(1 - fade(f, at)) * 16}px)`, fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: 1.15, letterSpacing: size > 60 ? -1.5 : -0.4, color }}>{children}</div>;
};

/* kinetic words: each word lands on its own spoken time */
const KW: React.FC<{ k: K; n: number; x?: number; y: number; w?: number; size?: number; until?: number; align?: "left" | "center"; hi?: number[]; upper?: boolean; shadow?: boolean; text?: string[] }> = ({ k, n, text, x = 0, y, w = 1920, size = 120, until, align = "center", hi = [], upper = true, shadow }) => {
  const f = useCurrentFrame();
  const i0 = WD.findIndex((q) => q.s >= C[k] - 0.01);
  const ws = WD.slice(i0, i0 + n);
  const out = until === undefined ? 1 : 1 - fade(f, until - 6, 6);
  if (f < T(ws[0].s) || out <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, opacity: out, fontFamily: INTER, fontWeight: 900, fontSize: size, lineHeight: 1.02, letterSpacing: -size / 28, textTransform: upper ? "uppercase" : "none", textShadow: shadow ? "0 6px 40px rgba(0,0,0,0.75)" : "none" }}>
      {ws.map((w, j) => {
        const at = T(w.s) - 1;
        const p = pop(f, at, 8);
        return <span key={j} style={{ display: "inline-block", marginRight: size * 0.25, opacity: f < at ? 0 : Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * size * 0.35}px) scale(${0.85 + 0.15 * p})`, filter: `blur(${Math.max(0, 1 - p) * 6}px)`, color: hi.includes(j) ? OR : "#fff" }}>{text?.[j] ?? w.raw.replace(/[.,?!]$/, "")}</span>;
      })}
    </div>
  );
};

const Lower: React.FC<{ at: number; until?: number; kicker?: string; children: React.ReactNode; center?: boolean }> = ({ at, until, kicker, children, center }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 8);
  if (o <= 0) return null;
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 340, opacity: o, background: "linear-gradient(to top, rgba(0,0,0,0.75), rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", left: center ? 0 : 110, right: center ? 0 : undefined, bottom: 92, textAlign: center ? "center" : "left", opacity: o, transform: `translateY(${(1 - fade(f, at, 10)) * 18}px)` }}>
        {kicker && <div style={{ display: "inline-block", fontFamily: INTER, fontWeight: 800, fontSize: 24, letterSpacing: 2.5, color: BG, background: OR, padding: "4px 12px", borderRadius: 6, textTransform: "uppercase", marginBottom: 12 }}>{kicker}</div>}
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 56, letterSpacing: -1, color: "#fff", textShadow: "0 2px 18px rgba(0,0,0,0.5)" }}>{children}</div>
      </div>
    </>
  );
};

const Note: React.FC<{ at: number; x?: number; y?: number; children: React.ReactNode; until?: number }> = ({ at, x = 60, y = 1024, children, until }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  return o > 0 ? <div style={{ position: "absolute", left: x, top: y, opacity: o * 0.85, fontFamily: INTER, fontWeight: 500, fontSize: 20, color: "#c9ccd2", letterSpacing: 0.3, textShadow: "0 1px 8px rgba(0,0,0,0.7)" }}>{children}</div> : null;
};

/* a clip from `at`, slowed to fill `span` (never below 0.5x), then held on its last frame */
const Clip: React.FC<{ src: string; at: number; frames: number; fps?: number; span?: number; style?: React.CSSProperties; startFrom?: number }> = ({ src, at, frames, fps = 30, span, style, startFrom = 0 }) => {
  const f = useCurrentFrame();
  const len = Math.floor(((frames - startFrom) / fps) * 30);
  const rate = span ? Math.max(0.5, Math.min(1, len / span)) : 1;
  const play = Math.floor(len / rate) - 2;
  const st: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...style };
  if (f < at) return null;
  return f - at < play ? (
    <Sequence from={at} layout="none"><OffthreadVideo src={B(src)} muted playbackRate={rate} startFrom={startFrom} style={st} /></Sequence>
  ) : (
    <Freeze frame={play - 1}><Sequence from={0} layout="none"><OffthreadVideo src={B(src)} muted playbackRate={rate} startFrom={startFrom} style={st} /></Sequence></Freeze>
  );
};
const Footage: React.FC<{ src: string; at: number; frames?: number; fps?: number; span?: number; ai?: boolean; children?: React.ReactNode; startFrom?: number }> = ({ src, at, frames = 121, fps = 24, span, ai, children, startFrom }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [at, at + (span ?? 150)], [1.02, 1.1], cl);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}><Clip src={src} at={at} frames={frames} fps={fps} span={span} startFrom={startFrom} /></AbsoluteFill>
      {ai && <Note at={at + 4} x={1660} y={40}>AI-generated scene</Note>}
      {children}
    </AbsoluteFill>
  );
};

/* real page recording in a browser frame, with a slow push-in */
const Page: React.FC<{ src: string; at: number; frames?: number; span?: number; url: string; x?: number; y?: number; w?: number }> = ({ src, at, frames = 240, span, url, x = 70, y = 200, w = 1120 }) => {
  const f = useCurrentFrame();
  const o = pop(f, at, 14);
  const h = Math.round((w * 9) / 16);
  const z = interpolate(f, [at, at + (span ?? 240)], [1, 1.12], cl);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: Math.min(1, o * 1.4), transform: `translateY(${(1 - o) * 40}px) scale(${0.96 + 0.04 * o})`, borderRadius: 16, overflow: "hidden", border: `1px solid ${LINE}`, boxShadow: "0 30px 70px rgba(0,0,0,0.5)", background: "#fff" }}>
      <div style={{ height: 40, background: "#1b1d22", display: "flex", alignItems: "center", gap: 8, padding: "0 16px" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.85 }} />)}
        <div style={{ marginLeft: 18, flex: 1, height: 24, borderRadius: 7, background: "#2a2d34", fontFamily: INTER, fontWeight: 500, fontSize: 15, color: "#b9bdc6", display: "flex", alignItems: "center", paddingLeft: 12 }}>{url}</div>
      </div>
      <div style={{ position: "relative", width: w, height: h, overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, transform: `scale(${z})`, transformOrigin: "50% 20%" }}>
          <Clip src={src} at={at} frames={frames} span={span} style={{ objectFit: "cover", objectPosition: "top" }} />
        </div>
      </div>
    </div>
  );
};

const Head: React.FC<{ at: number; kicker: string; title: React.ReactNode; until?: number }> = ({ at, kicker, title, until }) => (
  <>
    <Txt at={at} until={until} x={70} y={66} size={24} weight={800} color={OR}><span style={{ letterSpacing: 2.5, textTransform: "uppercase" }}>{kicker}</span></Txt>
    <Txt at={at + 3} until={until} x={70} y={100} size={64} weight={900}>{title}</Txt>
  </>
);

/* feature chip that slides in over the bottom of a page */
const Feature: React.FC<{ items: [number, React.ReactNode][]; y?: number; x?: number; end?: number }> = ({ items, y = 895, x = 70, end }) => {
  const f = useCurrentFrame();
  return (
    <>{items.map(([at, t], i) => {
      const until = i + 1 < items.length ? items[i + 1][0] : end;
      const o = vis(f, at, until, 7);
      if (o <= 0) return null;
      const p = pop(f, at, 12);
      return (
        <div key={i} style={{ position: "absolute", left: x, top: y, opacity: o, transform: `translateX(${(1 - p) * -60}px)`, display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 8, height: 54, borderRadius: 4, background: OR }} />
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 42, letterSpacing: -0.6, color: INK }}>{t}</div>
        </div>
      );
    })}</>
  );
};

const Row: React.FC<{ at: number; n?: string; title: React.ReactNode; sub?: React.ReactNode; dimAfter?: number; w?: number }> = ({ at, n, title, sub, dimAfter, w = 1120 }) => {
  const f = useCurrentFrame();
  const p = pop(f, at, 12);
  const o = f < at ? 0.18 : 0.18 + 0.82 * Math.min(1, p);
  const d = dimAfter !== undefined && f >= dimAfter ? 0.45 : 1;
  const lit = f >= at && !(dimAfter !== undefined && f >= dimAfter);
  return (
    <div style={{ width: w, display: "flex", alignItems: "baseline", gap: 28, padding: "22px 0", borderTop: `1px solid ${LINE}`, opacity: o * d, transform: `translateX(${f < at ? 0 : (1 - p) * 30}px)` }}>
      {n && <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 28, color: lit ? OR : MUTED, width: 50 }}>{n}</div>}
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 48, letterSpacing: -0.8, color: INK, flexShrink: 0 }}>{title}</div>
      {sub && <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 30, color: MUTED }}>{sub}</div>}
    </div>
  );
};
const List: React.FC<{ x?: number; y: number; children: React.ReactNode }> = ({ x = 70, y, children }) => <div style={{ position: "absolute", left: x, top: y, display: "flex", flexDirection: "column" }}>{children}</div>;

/* chapter card: number slams in, title wipes */
const Chapter: React.FC<{ at: number; n: number; title: string }> = ({ at, n, title }) => {
  const f = useCurrentFrame();
  const a = pop(f, at, 12), b = fade(f, at + 5, 12);
  return (
    <AbsoluteFill>
      <Canvas />
      <div style={{ position: "absolute", left: 180, top: 250, fontFamily: INTER, fontWeight: 900, fontSize: 300, letterSpacing: -12, color: "transparent", WebkitTextStroke: `3px ${OR}`, opacity: Math.min(1, a), transform: `translateX(${(1 - a) * -80}px)` }}>0{n}</div>
      <div style={{ position: "absolute", left: 190, top: 590, fontFamily: INTER, fontWeight: 800, fontSize: 28, letterSpacing: 4, color: OR, textTransform: "uppercase", opacity: b }}>Step {n}</div>
      <div style={{ position: "absolute", left: 186, top: 636, fontFamily: INTER, fontWeight: 900, fontSize: 110, letterSpacing: -4, color: INK, clipPath: `inset(0 ${(1 - b) * 100}% 0 0)` }}>{title}</div>
    </AbsoluteFill>
  );
};

const Tag: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const f = useCurrentFrame();
  const i = segAt(segs, f);
  let tag: string | undefined, at = 0;
  for (let j = i; j >= 0; j--) if (segs[j].tag !== undefined) { tag = segs[j].tag; at = segs[j].a; break; }
  if (!tag || segs[i].mode !== "pip") return null;
  const o = fade(f, at + 60, 12);
  const [n, title] = tag.split("|");
  return <div style={{ position: "absolute", left: 1330, top: 96, opacity: o * 0.9, fontFamily: INTER, fontWeight: 600, fontSize: 22, color: "#d8dbe0", letterSpacing: 0.4 }}><span style={{ color: OR, fontFamily: MONO }}>{n}</span>&nbsp;&nbsp;{title}</div>;
};

/* ---------- recreated UI (illustrations) ---------- */
/* phone lock screen with notifications stacking in */
const Notifs: React.FC<{ x: number; y: number; items: [number, string, string, string, string?][]; scale?: number }> = ({ x, y, items, scale = 1 }) => {
  const f = useCurrentFrame();
  const t0 = items[0][0];
  const p = pop(f, t0 - 8, 16);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 420, height: 860, transform: `scale(${scale * (0.9 + 0.1 * p)}) rotate(${(1 - p) * -6}deg)`, opacity: Math.min(1, p * 1.5), borderRadius: 64, background: "#050608", border: "12px solid #23252b", boxShadow: "0 50px 120px rgba(0,0,0,0.7)", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(500px 700px at 30% 10%, #2a2f3d, #08090c 70%)" }} />
      <div style={{ position: "absolute", top: 90, width: "100%", textAlign: "center", fontFamily: INTER, fontWeight: 300, fontSize: 104, color: "#fff" }}>2:14</div>
      <div style={{ position: "absolute", top: 210, width: "100%", textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 22, color: "#b8bcc6" }}>Tuesday</div>
      {items.map(([at, icon, app, msg, color], i) => {
        const q = pop(f, at, 12);
        if (f < at) return null;
        const below = items.filter((it, j) => j > i && f >= it[0]).length;
        return (
          <div key={i} style={{ position: "absolute", left: 18, right: 18, top: 300 + below * 128, transform: `translateY(${(1 - q) * -50}px) scale(${0.92 + 0.08 * q})`, opacity: Math.min(1, q * 1.4), background: "rgba(245,245,247,0.94)", borderRadius: 26, padding: 16, display: "flex", gap: 14 }}>
            <div style={{ width: 52, height: 52, borderRadius: 13, background: "#111", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name={icon} size={30} color={color ?? "#fff"} /></div>
            <div style={{ fontFamily: INTER, color: "#111", minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 19 }}>{app} <span style={{ fontWeight: 500, color: "#777" }}>· now</span></div>
              <div style={{ fontWeight: 500, fontSize: 19, lineHeight: 1.25 }}>{msg}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* generic chatbot window: question types in, answer streams */
const Chat: React.FC<{ q: string; a: string; tq: number; ta: number }> = ({ q, a, tq, ta }) => {
  const f = useCurrentFrame();
  const o = pop(f, tq - 10, 14);
  const nq = Math.floor(interpolate(f, [tq, tq + 30], [0, q.length], cl));
  const sent = f >= tq + 34;
  const na = Math.floor(interpolate(f, [ta, ta + 40], [0, a.length], cl));
  return (
    <div style={{ position: "absolute", left: 360, top: 150, width: 1200, height: 760, opacity: Math.min(1, o * 1.4), transform: `translateY(${(1 - o) * 40}px)`, borderRadius: 22, background: "#16181d", border: `1px solid ${LINE}`, boxShadow: "0 40px 100px rgba(0,0,0,0.6)", overflow: "hidden" }}>
      <div style={{ height: 64, borderBottom: `1px solid ${LINE}`, display: "flex", alignItems: "center", padding: "0 28px", fontFamily: INTER, fontWeight: 700, fontSize: 24, color: MUTED }}>Chatbot</div>
      <div style={{ padding: 36, display: "flex", flexDirection: "column", gap: 26 }}>
        {sent && <div style={{ alignSelf: "flex-end", maxWidth: 760, background: "#2a2d34", color: INK, borderRadius: 24, padding: "18px 26px", fontFamily: INTER, fontWeight: 600, fontSize: 34 }}>{q}</div>}
        {f >= ta && <div style={{ display: "flex", gap: 18, maxWidth: 980 }}><div style={{ width: 44, height: 44, borderRadius: 22, background: OR, flexShrink: 0 }} /><div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 34, lineHeight: 1.4, color: INK }}>{a.slice(0, na)}</div></div>}
      </div>
      <div style={{ position: "absolute", left: 36, right: 36, bottom: 30, height: 76, borderRadius: 38, border: `1px solid ${LINE}`, background: "#0f1013", display: "flex", alignItems: "center", padding: "0 30px", fontFamily: INTER, fontWeight: 500, fontSize: 30, color: sent ? MUTED : INK }}>
        {sent ? "Ask anything" : q.slice(0, nq)}{!sent && <span style={{ width: 3, height: 34, background: INK, marginLeft: 3, opacity: Math.floor(f / 12) % 2 }} />}
      </div>
    </div>
  );
};

/* street map: "you are here" pin, then a phone call */
const LostMap: React.FC<{ at: number; call: number }> = ({ at, call }) => {
  const f = useCurrentFrame();
  const o = fade(f, at, 12);
  const z = interpolate(f, [at, at + 150], [1.15, 1], { ...cl, easing: EASE });
  const streets = [[0, 300, 1920, 300], [0, 620, 1920, 680], [0, 900, 1920, 860], [380, 0, 420, 1080], [860, 0, 820, 1080], [1300, 0, 1360, 1080], [1650, 0, 1600, 1080]];
  const pin = pop(f, at + 6, 14), ring = ((f - at) % 40) / 40;
  return (
    <AbsoluteFill style={{ background: "#101217", opacity: o }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}>
        <svg width={1920} height={1080}>
          {[[420, 300, 440, 320], [860, 680, 440, 180], [1360, 300, 240, 360], [0, 0, 380, 300], [1650, 680, 270, 180]].map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} fill="#151821" />)}
          {streets.map(([a, b, c, d], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} stroke="#2b2f3a" strokeWidth={i < 3 ? 34 : 26} strokeLinecap="round" />)}
          {streets.map(([a, b, c, d], i) => <line key={"c" + i} x1={a} y1={b} x2={c} y2={d} stroke="#3a3f4c" strokeWidth={2} strokeDasharray="18 22" />)}
        </svg>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 860 - 90, top: 650 - 90, width: 180, height: 180, borderRadius: 90, border: `3px solid ${OR}`, opacity: (1 - ring) * pin, transform: `scale(${0.4 + ring})` }} />
      <div style={{ position: "absolute", left: 860 - 26, top: 650 - 26, width: 52, height: 52, borderRadius: 26, background: OR, border: "6px solid #fff", transform: `scale(${pin})`, boxShadow: `0 0 40px ${OR}` }} />
      <div style={{ position: "absolute", left: 900, top: 540, transform: `scale(${pop(f, at + 14, 12)})`, transformOrigin: "0 100%", fontFamily: INTER, fontWeight: 800, fontSize: 30, color: BG, background: "#fff", padding: "8px 16px", borderRadius: 12 }}>You are here?</div>
      {f >= call && (
        <div style={{ position: "absolute", left: 1220, top: 380, width: 460, transform: `scale(${pop(f, call, 14)})`, background: "rgba(22,24,29,0.95)", border: `1px solid ${LINE}`, borderRadius: 28, padding: 28, display: "flex", alignItems: "center", gap: 22, boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }}>
          <div style={{ width: 84, height: 84, borderRadius: 42, background: "#2a2d34", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>F</div>
          <div style={{ fontFamily: INTER }}>
            <div style={{ fontWeight: 800, fontSize: 34, color: INK }}>Friend</div>
            <div style={{ fontWeight: 600, fontSize: 24, color: "#3DD68C" }}>calling… {String(Math.floor((f - call) / 30)).padStart(2, "0")}s</div>
          </div>
          <div style={{ marginLeft: "auto", width: 64, height: 64, borderRadius: 32, background: "#3DD68C", transform: `scale(${1 + Math.sin((f - call) / 4) * 0.06})` }} />
        </div>
      )}
    </AbsoluteFill>
  );
};

/* big direction arrow */
const Arrow: React.FC<{ at: number; until: number; dir: "left" | "right"; label: string }> = ({ at, until, dir, label }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 6);
  if (o <= 0) return null;
  const p = pop(f, at, 12);
  const s = dir === "left" ? -1 : 1;
  return (
    <div style={{ position: "absolute", left: dir === "left" ? 120 : 1320, top: 140, opacity: o, transform: `translateX(${(1 - p) * s * 80}px)`, display: "flex", alignItems: "center", gap: 20, flexDirection: dir === "left" ? "row" : "row-reverse" }}>
      <svg width={150} height={110} style={{ transform: `scaleX(${s})` }}><path d="M10 55 H110 M75 15 L120 55 L75 95" stroke="#fff" strokeWidth={16} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 84, color: "#fff", textTransform: "uppercase", letterSpacing: -3, textShadow: "0 6px 30px rgba(0,0,0,0.7)" }}>{label}</div>
    </div>
  );
};

/* label that pins to footage */
const Pin: React.FC<{ at: number; until?: number; x: number; y: number; children: React.ReactNode; color?: string }> = ({ at, until, x, y, children, color = OR }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 6);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, opacity: o, transform: `scale(${pop(f, at, 12)})`, transformOrigin: "0 50%", fontFamily: INTER, fontWeight: 900, fontSize: 48, color: color === OR ? BG : "#fff", background: color, padding: "10px 22px", borderRadius: 14, textTransform: "uppercase", letterSpacing: -1, boxShadow: "0 10px 40px rgba(0,0,0,0.5)" }}>{children}</div>;
};

/* line icons (no emojis) */
const LI: React.FC<{ n: string; s?: number; c?: string }> = ({ n, s = 56, c = INK }) => {
  const P: Record<string, React.ReactNode> = {
    brain: <><path d="M24 8a8 8 0 0 0-8 8v1a7 7 0 0 0-4 12 7 7 0 0 0 5 11 8 8 0 0 0 7 4z" /><path d="M24 8a8 8 0 0 1 8 8v1a7 7 0 0 1 4 12 7 7 0 0 1-5 11 8 8 0 0 1-7 4z" /><path d="M24 8v36" /></>,
    tools: <><path d="M28 10a8 8 0 0 0 10 10L22 36a4 4 0 0 1-6-6z" /><path d="M10 10l8 8" /></>,
    memory: <><rect x="10" y="8" width="28" height="32" rx="4" /><path d="M16 16h16M16 24h16M16 32h10" /></>,
    loop: <><path d="M36 20a13 13 0 0 0-24-4" /><path d="M12 8v8h8" /><path d="M12 28a13 13 0 0 0 24 4" /><path d="M36 40v-8h-8" /></>,
    search: <><circle cx="21" cy="21" r="11" /><path d="M29 29l10 10" /></>,
    file: <><path d="M14 6h14l8 8v28H14z" /><path d="M28 6v8h8" /></>,
    globe: <><circle cx="24" cy="24" r="16" /><path d="M8 24h32M24 8c6 6 6 26 0 32M24 8c-6 6-6 26 0 32" /></>,
    term: <><rect x="6" y="10" width="36" height="28" rx="4" /><path d="M13 19l6 5-6 5M23 30h10" /></>,
    mail: <><rect x="6" y="12" width="36" height="24" rx="3" /><path d="M6 14l18 12 18-12" /></>,
    code: <><path d="M17 14L7 24l10 10M31 14l10 10-10 10" /></>,
    users: <><circle cx="17" cy="18" r="6" /><circle cx="33" cy="18" r="6" /><path d="M6 38c1-7 6-10 11-10s10 3 11 10M24 38c1-7 5-10 9-10 5 0 9 3 10 10" /></>,
    shield: <><path d="M24 6l15 6v11c0 10-7 17-15 19C16 40 9 33 9 23V12z" /><path d="M17 24l5 5 9-10" /></>,
    server: <><rect x="8" y="8" width="32" height="13" rx="3" /><rect x="8" y="27" width="32" height="13" rx="3" /><path d="M14 14h2M14 33h2" /></>,
    cloud: <><path d="M14 36a8 8 0 0 1 0-16 11 11 0 0 1 21-3 9 9 0 0 1-1 19z" /></>,
  };
  return <svg width={s} height={s} viewBox="0 0 48 48" fill="none" stroke={c} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">{P[n]}</svg>;
};

/* four parts: an agent core with four parts attaching as they're named */
const Parts: React.FC<{ at: [number, number, number, number]; sub?: [number, string, string, number, number][]; all?: boolean }> = ({ at, sub = [], all }) => {
  const f = useCurrentFrame();
  const names = ["Brain", "Tools", "Memory", "Loop"], icons = ["brain", "tools", "memory", "loop"], desc = ["the AI model: thinks and decides", "its hands", "what it knows and tried", "plan, act, check, repeat"];
  const pos = [[150, 330], [150, 690], [790, 330], [790, 690]];
  const cx = 640, cy = 540;
  const active = all ? -1 : at.filter((a) => f >= a).length - 1;
  return (
    <>
      <svg width={1300} height={1080} style={{ position: "absolute" }}>
        {pos.map(([x, y], i) => { const p = fade(f, at[i], 14); const ex = x + 180, ey = y + 60; return <line key={i} x1={cx} y1={cy} x2={cx + (ex - cx) * p} y2={cy + (ey - cy) * p} stroke={i === active || all ? OR : LINE} strokeWidth={3} />; })}
      </svg>
      <div style={{ position: "absolute", left: cx - 95, top: cy - 95, width: 190, height: 190, borderRadius: 95, background: "#14161b", border: `3px solid ${OR}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK, boxShadow: `0 0 ${40 + Math.sin(f / 12) * 12}px ${OR}55`, transform: `scale(${pop(f, at[0] - 12, 14)})` }}>AGENT</div>
      {pos.map(([x, y], i) => {
        if (f < at[i]) return null;
        const p = pop(f, at[i], 14), on = i === active || all;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: 360, transform: `scale(${p})`, background: on ? "#1e1a14" : "#14161b", border: `2px solid ${on ? OR : LINE}`, borderRadius: 22, padding: "20px 24px", display: "flex", gap: 18, alignItems: "center", boxShadow: on ? `0 0 40px ${OR}44` : "none" }}>
            <LI n={icons[i]} s={60} c={on ? OR : INK} />
            <div><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK }}>{names[i]}</div><div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 21, color: MUTED }}>{desc[i]}</div></div>
          </div>
        );
      })}
      {sub.map(([t, icon, label, end, j], i) => {
        const o = vis(f, t, end, 8);
        if (o <= 0) return null;
        return (
          <div key={i} style={{ position: "absolute", left: 20 + j * 250, top: 920, opacity: o, transform: `translateY(${(1 - pop(f, t, 12)) * 30}px)`, display: "flex", alignItems: "center", gap: 10, background: "#16181d", border: `1px solid ${LINE}`, borderRadius: 14, padding: "12px 14px", fontFamily: INTER, fontWeight: 700, fontSize: 23, color: INK }}>
            <LI n={icon} s={30} c={OR} />{label}
          </div>
        );
      })}
    </>
  );
};

/* the loop with a token travelling round it */
const LoopRun: React.FC<{ at: number; x: number; y: number; size?: number }> = ({ at, x, y, size = 640 }) => {
  const f = useCurrentFrame();
  const o = pop(f, at, 16);
  const r = size / 2 - 70;
  const ph = Math.max(0, f - at - 10) / 90; // one lap per 3 s
  const ang = ph * Math.PI * 2 - Math.PI / 2;
  const active = Math.floor(((ph % 1) + 1e-6) * 4) % 4;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: size, height: size, opacity: Math.min(1, o), transform: `scale(${0.85 + 0.15 * o})` }}>
      <svg width={size} height={size} style={{ position: "absolute" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={LINE} strokeWidth={4} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={OR} strokeWidth={4} strokeDasharray={`${2 * Math.PI * r * fade(f, at, 30)} 9999`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        {f > at + 10 && <circle cx={size / 2 + Math.cos(ang) * r} cy={size / 2 + Math.sin(ang) * r} r={14} fill={GOLD} style={{ filter: `drop-shadow(0 0 12px ${GOLD})` }} />}
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: size / 2 - 40, textAlign: "center", fontFamily: MONO, fontWeight: 700, fontSize: 30, color: MUTED }}>until done</div>
      {["Plan", "Act", "Check", "Repeat"].map((s, i) => {
        const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
        const on = i === active && f > at + 10;
        return <div key={s} style={{ position: "absolute", left: size / 2 + Math.cos(a) * r, top: size / 2 + Math.sin(a) * r, transform: `translate(-50%,-50%) scale(${on ? 1.12 : 1})`, fontFamily: INTER, fontWeight: 900, fontSize: 40, padding: "12px 26px", borderRadius: 14, background: on ? OR : "#14161b", border: `2px solid ${on ? OR : LINE}`, color: on ? BG : INK }}>{s}</div>;
      })}
    </div>
  );
};

/* agent task app: steps appear with spinner -> tick / cross */
const TaskApp: React.FC<{ goalAt: number; steps: [number, string, "ok" | "fail" | "warn"][]; done: number }> = ({ goalAt, steps, done }) => {
  const f = useCurrentFrame();
  const o = pop(f, goalAt - 8, 14);
  return (
    <div style={{ position: "absolute", left: 300, top: 110, width: 1320, height: 860, opacity: Math.min(1, o * 1.4), transform: `translateY(${(1 - o) * 30}px)`, borderRadius: 22, background: "#121418", border: `1px solid ${LINE}`, boxShadow: "0 40px 100px rgba(0,0,0,0.6)", overflow: "hidden" }}>
      <div style={{ height: 62, background: "#181a20", borderBottom: `1px solid ${LINE}`, display: "flex", alignItems: "center", gap: 10, padding: "0 22px" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}
        <div style={{ marginLeft: 16, fontFamily: INTER, fontWeight: 700, fontSize: 22, color: MUTED }}>Agent · task</div>
        <div style={{ marginLeft: "auto", fontFamily: INTER, fontWeight: 700, fontSize: 20, color: f >= done ? "#3DD68C" : GOLD }}>{f >= done ? "● Done" : "● Working"}</div>
      </div>
      <div style={{ padding: "26px 36px" }}>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 22, color: MUTED }}>GOAL</div>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK, marginTop: 6 }}>Find this week's new AI tools and write me a short brief</div>
        <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 14 }}>
          {steps.map(([at, label, kind], i) => {
            if (f < at) return null;
            const settled = f >= at + 18;
            const p = pop(f, at, 10);
            const col = !settled ? GOLD : kind === "ok" ? "#3DD68C" : kind === "fail" ? "#FF5A5F" : GOLD;
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, opacity: Math.min(1, p * 1.5), transform: `translateX(${(1 - p) * 30}px)`, background: settled && kind === "fail" ? "#2a1416" : "#181a20", border: `1px solid ${settled && kind === "fail" ? "#5a2a2d" : LINE}`, borderRadius: 14, padding: "14px 20px" }}>
                <div style={{ width: 34, height: 34, borderRadius: 17, border: `3px solid ${col}`, borderTopColor: settled ? col : "transparent", transform: settled ? "none" : `rotate(${f * 18}deg)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 20, color: col }}>{settled ? (kind === "ok" ? "✓" : kind === "fail" ? "✕" : "!") : ""}</div>
                <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 27, color: settled && kind === "fail" ? "#ff9b9e" : INK, textDecoration: settled && kind === "fail" ? "line-through" : "none" }}>{label}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* workflow vs agent: a token runs the fixed path; the agent's token reroutes */
const Paths: React.FC = () => {
  const f = useCurrentFrame();
  const w = F("emailarrives"), g = F("aidecides");
  const box = (x: number, y: number, t: string, at: number, accent?: boolean, bad?: boolean) => (
    <div style={{ position: "absolute", left: x, top: y, width: 300, height: 90, transform: `scale(${pop(f, at, 12)})`, borderRadius: 14, border: `2px solid ${bad ? "#FF5A5F" : accent ? OR : LINE}`, background: bad ? "#2a1416" : PANEL, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 700, fontSize: 28, color: INK }}>{t}</div>
  );
  const tok = (pts: [number, number][], at: number, dur: number, c: string) => {
    if (f < at) return null;
    const p = Math.min(0.999, ((f - at) / dur) % 1.6);
    if (p > 1) return null;
    const segs = pts.length - 1, k = Math.min(segs - 1, Math.floor(p * segs)), u = p * segs - k;
    const [x1, y1] = pts[k], [x2, y2] = pts[k + 1];
    return <div style={{ position: "absolute", left: x1 + (x2 - x1) * u - 12, top: y1 + (y2 - y1) * u - 12, width: 24, height: 24, borderRadius: 12, background: c, boxShadow: `0 0 18px ${c}` }} />;
  };
  return (
    <>
      <svg width={1300} height={1080} style={{ position: "absolute" }}>
        {f >= w && <><line x1={370} y1={345} x2={440} y2={345} stroke={LINE} strokeWidth={3} /><line x1={740} y1={345} x2={810} y2={345} stroke={LINE} strokeWidth={3} /></>}
        {f >= g && <><path d="M370 755 C405 755 405 685 440 685" stroke={LINE} strokeWidth={3} fill="none" /><path d="M370 755 C405 755 405 825 440 825" stroke={OR} strokeWidth={3} fill="none" /><path d="M740 825 C775 825 775 755 810 755" stroke={OR} strokeWidth={3} fill="none" /><path d="M740 685 C775 685 775 755 810 755" stroke={LINE} strokeWidth={3} fill="none" /></>}
      </svg>
      <Txt at={F("workflowcomes")} x={70} y={200} size={30} weight={800} color={MUTED}>WORKFLOW · you fix every step in advance</Txt>
      {box(70, 300, "Email arrives", w)}{box(440, 300, "Save attachment", w + 5)}{box(810, 300, "Send a message", w + 10)}
      {tok([[220, 345], [590, 345], [960, 345]], w + 20, 60, "#9aa0aa")}
      <Txt at={F("sametime")} x={70} y={430} size={34} weight={700}>Same steps every time. <Hi>Cheap and predictable.</Hi></Txt>
      {f >= g - 16 && <Txt at={g - 16} x={70} y={600} size={30} weight={800} color={OR}>AGENT · the AI decides the steps while it works</Txt>}
      {f >= g && <>{box(70, 710, "Goal", g, true)}{box(440, 640, "Source A", g + 8, false, f >= g + 40)}{box(440, 780, "Source B", g + 8, true)}{box(810, 710, "Check · next", g + 16, true)}</>}
      {tok([[220, 755], [590, 685]], g + 18, 22, OR)}
      {f >= g + 44 && tok([[220, 755], [590, 825], [960, 755]], g + 44, 50, OR)}
    </>
  );
};

/* timeline: media above, rail below */
const STOPS: { k: K; year: string; title: string; sub: string; media?: [string, number] | string }[] = [
  { k: "backin", year: "1966–72", title: "Shakey the robot", sub: "SRI: it could look around, make a plan and move", media: "shakey.jpg" },
  { k: "1990s", year: "1990s", title: "“Agent” gets its name", sub: "A system that senses, decides and acts" },
  { k: "oct2022", year: "Oct 2022", title: "ReAct", sub: "A paper: language models that reason and act", media: ["rec/react.mp4", 240] },
  { k: "monthlater", year: "Nov 2022", title: "ChatGPT launches", sub: "OpenAI, 30 November 2022" },
  { k: "2023", year: "2023", title: "AutoGPT goes viral", sub: "An AI looping on a goal", media: ["rec/autogpt.mp4", 210] },
  { k: "oct2024", year: "Oct 2024", title: "Claude uses a computer", sub: "Anthropic: looks at the screen, clicks and types", media: ["rec/computeruse.mp4", 210] },
  { k: "2025", year: "2025", title: "Operator and Codex", sub: "OpenAI: an agent with its own browser, and one for code", media: ["rec/operator.mp4", 210] },
];
const Timeline: React.FC<{ end: number }> = ({ end }) => {
  const f = useCurrentFrame();
  const at = STOPS.map((s) => F(s.k));
  let cur = 0; while (cur + 1 < at.length && at[cur + 1] <= f) cur++;
  const Wd = 1640, X = 140;
  return (
    <>
      <Canvas />
      {STOPS.map((s, i) => {
        const a = at[i], u = i + 1 < at.length ? at[i + 1] : end;
        const o = vis(f, a, u + 8, 8);
        if (o <= 0) return null;
        const m = s.media;
        const big = pop(f, a, 14);
        return (
          <div key={s.k} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: o }}>
            <div style={{ position: "absolute", left: X, top: 90, fontFamily: INTER, fontWeight: 900, fontSize: 150, letterSpacing: -6, color: OR, transform: `translateY(${(1 - big) * 40}px)`, opacity: Math.min(1, big) }}>{s.year}</div>
            <div style={{ position: "absolute", left: X, top: 270, width: 760, fontFamily: INTER, fontWeight: 900, fontSize: 64, letterSpacing: -2, color: INK }}>{s.title}</div>
            <div style={{ position: "absolute", left: X, top: 350, width: 720, fontFamily: INTER, fontWeight: 500, fontSize: 34, color: MUTED, lineHeight: 1.3 }}>{s.sub}</div>
            {m && (typeof m === "string"
              ? <div style={{ position: "absolute", left: 1000, top: 90, width: 640, height: 690, borderRadius: 18, overflow: "hidden", background: "#000", border: `1px solid ${LINE}`, transform: `scale(${0.95 + 0.05 * Math.min(1, big)})` }}>
                  <Img src={B(m)} style={{ position: "absolute", left: "50%", top: 0, width: 640, transform: `translateX(-50%) translateY(${-interpolate(f, [a, u], [0, 260], cl)}px)` }} />
                  <Note at={a} x={16} y={650}>Photo: SRI International, CC BY-SA 3.0</Note>
                </div>
              : <Page src={m[0]} frames={m[1]} at={a} span={u - a} url={s.title} y={120} x={960} w={820} />)}
          </div>
        );
      })}
      <div style={{ position: "absolute", left: X, top: 900, width: Wd, height: 3, background: LINE }} />
      <div style={{ position: "absolute", left: X, top: 900, width: interpolate(f, [at[Math.max(0, cur)], at[Math.max(0, cur)] + 12], [Wd * Math.max(0, cur - 1) / (STOPS.length - 1), Wd * cur / (STOPS.length - 1)], { ...cl, easing: EASE }), height: 3, background: OR }} />
      {STOPS.map((s, i) => {
        const x = X + (Wd * i) / (STOPS.length - 1);
        const on = i <= cur && f >= at[0];
        return (
          <React.Fragment key={s.k}>
            <div style={{ position: "absolute", left: x - 9, top: 892, width: 18, height: 18, borderRadius: 9, background: on ? OR : BG, border: `3px solid ${on ? OR : LINE}`, transform: `scale(${i === cur ? 1.3 : 1})` }} />
            <div style={{ position: "absolute", left: x - 90, width: 180, top: 926, textAlign: "center", fontFamily: MONO, fontWeight: 600, fontSize: 22, color: i === cur ? INK : MUTED }}>{s.year}</div>
          </React.Fragment>
        );
      })}
    </>
  );
};

/* logos slamming in, one per company name */
const Logos: React.FC<{ at: number[]; y?: number; items: [string, string, string?][]; size?: number; w?: number; gap?: number }> = ({ at, y = 380, items, size = 170, w = 1920, gap = 170 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, width: w, top: y, display: "flex", justifyContent: "center", gap }}>
      {items.map(([icon, name, color], i) => {
        const p = pop(f, at[i], 12);
        return (
          <div key={name} style={{ opacity: f < at[i] ? 0 : Math.min(1, p * 1.6), transform: `scale(${0.6 + 0.4 * p})`, display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
            <Icon name={icon} size={size} color={color ?? INK} />
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 42, color: INK }}>{name}</div>
          </div>
        );
      })}
    </div>
  );
};

/* approval sheet with a cursor tapping Approve */
const Approve: React.FC<{ at: number; tap: number }> = ({ at, tap }) => {
  const f = useCurrentFrame();
  const o = pop(f, at, 14);
  const cx = interpolate(f, [tap - 24, tap - 2], [1500, 1020], { ...cl, easing: EASE }), cy = interpolate(f, [tap - 24, tap - 2], [980, 690], { ...cl, easing: EASE });
  const pressed = f >= tap && f < tap + 6;
  const ok = f >= tap + 6;
  return (
    <>
      <div style={{ position: "absolute", left: 560, top: 230, width: 800, opacity: Math.min(1, o * 1.4), transform: `translateY(${(1 - o) * 50}px)`, background: "#16181d", border: `1px solid ${LINE}`, borderRadius: 30, padding: 40, boxShadow: "0 50px 120px rgba(0,0,0,0.7)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}><Icon name="meta" size={44} /><div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK }}>Muse needs your OK</div></div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 34, color: INK, marginTop: 26, lineHeight: 1.35 }}>Book the hotel and pay <b>$214</b> with your saved card?</div>
        <div style={{ display: "flex", gap: 18, marginTop: 34 }}>
          <div style={{ flex: 1, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 32, padding: "20px 0", borderRadius: 16, background: ok ? "#3DD68C" : OR, color: BG, transform: `scale(${pressed ? 0.95 : 1})` }}>{ok ? "Approved ✓" : "Approve"}</div>
          <div style={{ flex: 1, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 32, padding: "20px 0", borderRadius: 16, background: "#2a2d34", color: INK }}>Not now</div>
        </div>
      </div>
      {f >= tap - 24 && f < tap + 40 && <Cursor x={cx} y={cy} down={pressed} />}
    </>
  );
};
const Cursor: React.FC<{ x: number; y: number; down?: boolean }> = ({ x, y, down }) => (
  <svg width={60} height={60} viewBox="0 0 24 24" style={{ position: "absolute", left: x, top: y, transform: `scale(${down ? 0.85 : 1})`, filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.6))" }}><path d="M5 3l14 8-6 2-3 6z" fill="#fff" stroke="#111" strokeWidth={1.2} strokeLinejoin="round" /></svg>
);

/* ---------- CTA ---------- */
const Subscribe: React.FC<{ at: number; click: number; x?: number; y?: number }> = ({ at, click, x = 560, y = 620 }) => {
  const f = useCurrentFrame();
  const p = pop(f, at, 14);
  const done = f >= click + 4;
  const cx = interpolate(f, [click - 22, click], [x + 900, x + 260], { ...cl, easing: EASE }), cy = interpolate(f, [click - 22, click], [y + 300, y + 50], { ...cl, easing: EASE });
  const bell = f >= click + 14 ? Math.sin((f - click - 14) / 2) * 18 * Math.max(0, 1 - (f - click - 14) / 30) : 0;
  return (
    <>
      <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "center", gap: 26, transform: `scale(${p})`, transformOrigin: "0 50%" }}>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 52, padding: "22px 46px", borderRadius: 999, background: done ? "#2a2d34" : "#FF0033", color: "#fff", transform: `scale(${f >= click && f < click + 5 ? 0.93 : 1})` }}>{done ? "Subscribed" : "Subscribe"}</div>
        <svg width={86} height={86} viewBox="0 0 48 48" style={{ transform: `rotate(${bell}deg)`, opacity: f >= click + 10 ? 1 : 0.35 }}><path d="M24 6a12 12 0 0 0-12 12v9l-4 6h32l-4-6v-9A12 12 0 0 0 24 6zM19 38a5 5 0 0 0 10 0" fill={f >= click + 12 ? "#fff" : "none"} stroke="#fff" strokeWidth={3} strokeLinejoin="round" /></svg>
      </div>
      {f >= click - 22 && f < click + 30 && <Cursor x={cx} y={cy} down={f >= click && f < click + 5} />}
    </>
  );
};
const CommentBox: React.FC<{ at: number; text: string; x?: number; y?: number; w?: number }> = ({ at, text, x = 70, y = 300, w = 1180 }) => {
  const f = useCurrentFrame();
  const p = pop(f, at, 14);
  const n = Math.floor(interpolate(f, [at + 10, at + 10 + text.length * 1.6], [0, text.length], cl));
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, transform: `scale(${0.9 + 0.1 * p})`, opacity: Math.min(1, p * 1.4), transformOrigin: "0 0", display: "flex", gap: 22 }}>
      <div style={{ width: 72, height: 72, borderRadius: 36, background: OR, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 32, color: BG }}>You</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, color: INK, borderBottom: `2px solid ${f < at + 10 + text.length * 1.6 ? "#fff" : LINE}`, padding: "10px 0 16px", minHeight: 40 }}>{text.slice(0, n)}<span style={{ opacity: Math.floor(f / 12) % 2 }}>|</span></div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 16, marginTop: 16 }}>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 24, color: MUTED, padding: "10px 18px" }}>Cancel</div>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, color: BG, background: n >= text.length ? "#3ea6ff" : "#3a3d44", padding: "10px 22px", borderRadius: 999 }}>Comment</div>
        </div>
      </div>
    </div>
  );
};
const EndScreen: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const a = pop(f, at, 16), b = pop(f, at + 8, 16), c = fade(f, at + 18, 12);
  return (
    <AbsoluteFill>
      <Canvas tint="#1f1810" />
      <div style={{ position: "absolute", left: 120, top: 110, fontFamily: INTER, fontWeight: 900, fontSize: 96, letterSpacing: -4, color: INK, transform: `translateY(${(1 - a) * 30}px)`, opacity: Math.min(1, a) }}>Watch next</div>
      <div style={{ position: "absolute", left: 120, top: 270, width: 960, height: 540, borderRadius: 24, overflow: "hidden", border: `3px solid ${OR}`, transform: `scale(${0.9 + 0.1 * b})`, opacity: Math.min(1, b), background: "#0b0c0f", boxShadow: `0 0 80px ${OR}33` }}>
        <Clip src="ai/server.mp4" at={at} frames={121} fps={24} span={T(OUTRO)} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 34, background: "linear-gradient(to top, rgba(0,0,0,0.85), transparent)" }}>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 22, letterSpacing: 2.5, color: OR }}>NEXT VIDEO</div>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 52, color: "#fff", letterSpacing: -1.5 }}>Set up your own AI agent, step by step</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 1200, top: 300, width: 600, opacity: c }}>
        <div style={{ width: 300, height: 300, borderRadius: 150, border: `3px solid ${LINE}`, background: "#16181d", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", transform: `scale(${pop(f, at + 14, 16)})` }}>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK }}>AI with</div>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 52, color: OR }}>Kalyan</div>
        </div>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 40, color: INK, marginTop: 40 }}>aiwithkalyan.com</div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: MUTED, marginTop: 12 }}>Free guides and setup resources</div>
      </div>
      <Subscribe at={at + 24} click={at + 56} x={1200} y={880} />
    </AbsoluteFill>
  );
};

const Left: React.FC<{ children: React.ReactNode }> = ({ children }) => <AbsoluteFill><Canvas />{children}</AbsoluteFill>;
const Full: React.FC<{ children: React.ReactNode; tint?: string }> = ({ children, tint }) => <AbsoluteFill><Canvas tint={tint} />{children}</AbsoluteFill>;

/* ---------- the edit ---------- */
const SEGS = (): Seg[] => [
  // COLD OPEN: he stays on screen; the phone and words sit beside his face
  { a: 0, mode: "face", zoom: 1.06, el: (
    <>
      <Txt at={0} until={F("openai") - 2} x={90} y={170} w={760} size={74} weight={900}><Sh>Something strange <Hi>just happened.</Hi></Sh></Txt>
      <Notifs x={1420} y={100} scale={0.9} items={[[F("openai"), "openai", "ChatGPT", "Your dot finished the research"], [F("meta"), "meta", "Meta AI", "Muse: ready to book. Approve?"], [F("anthropic"), "claude", "Claude", "Duet: your morning brief is ready", "#D97757"]]} />
      <Logos at={[F("openai"), F("meta"), F("anthropic")]} y={250} size={84} w={760} gap={56} items={[["openai", "OpenAI"], ["meta", "Meta"], ["anthropic", "Anthropic", "#D97757"]]} />
    </>) },
  { a: F("keeps"), mode: "face", zoom: 1.12, el: (
    <>
      <KW k="keeps" n={2} x={90} y={160} w={900} align="left" size={118} until={F("messages")} shadow hi={[1]} />
      <Txt at={W("keeps", 2)} until={F("messages")} x={96} y={430} w={820} size={46} weight={700}><Sh>even after you close the app</Sh></Txt>
      <KW k="messages" n={3} x={90} y={160} w={900} align="left" size={118} shadow hi={[2]} until={F("what") - 1} />
    </>) },
  { a: F("what"), mode: "face", zoom: 1.18, el: <KW k="what" n={2} x={80} y={140} w={760} align="left" size={108} shadow hi={[1]} until={F("hey") - 2} /> },
  { a: F("hey"), mode: "face", el: <Lower at={F("hey") + 4} until={F("agentic") - 4} kicker="AI with Kalyan">AI, explained simply</Lower> },
  { a: F("agentic"), mode: "face", zoom: 1.08, el: (
    <>
      {["AGENTIC THIS", "AGENTIC THAT", "AUTOMATED", "RUNS ON ITS OWN"].map((w2, i) => (
        <Txt key={i} at={[F("agentic"), W("agentic", 2), W("agentic", 9), W("agentic", 12)][i]} until={F("butyouactually") - 2} x={[70, 130, 70, 130][i]} y={[150, 290, 440, 580][i]} w={760} size={[84, 84, 72, 64][i]} weight={900} color={i % 2 ? OR : INK}><Sh>{w2}</Sh></Txt>
      ))}
    </>) },
  { a: F("butyouactually"), mode: "face", el: <Lower at={F("butyouactually") + 4} until={F("inthisvideo") - 3}>But <Hi>how</Hi> is it actually done?</Lower> },
  { a: F("inthisvideo"), mode: "face", zoom: 1.08, el: <Lower at={F("friend")} until={F("fourthings") - 3}>Explained like I'd tell <Hi>a friend</Hi></Lower> },
  { a: F("fourthings"), mode: "pip", el: (
    <Left>
      <Head at={F("fourthings")} kicker="In this video" title="By the end, you'll know" />
      <List y={290}>
        <Row at={F("whatai")} n="01" title="What an AI agent is" />
        <Row at={F("fourparts")} n="02" title="The four parts of every agent" />
        <Row at={F("workflow")} n="03" title="Workflow vs agent" />
        <Row at={F("viral")} n="04" title="The agents going viral now" />
      </List>
      <Txt at={F("surprised")} x={70} y={820} size={40} weight={800} color={GOLD}>The last one surprised me most</Txt>
    </Left>) },

  // STEP 1
  { a: F("step1"), mode: "full", el: <Chapter at={F("step1")} n={1} title="What is an AI agent?" />, len: 60, tag: "01|What is an AI agent?" },
  { a: F("youknow"), mode: "full", el: (
    <Full>
      <Logos at={[F("youknow") + 6, F("youknow") + 14]} y={60} size={70} items={[["openai", "ChatGPT"], ["claude", "Claude", "#D97757"]]} />
      <Chat q="What's a good laptop under $1,000?" a="Here are three good options for under $1,000…" tq={F("typeaq")} ta={F("answer")} />
      <Pin at={F("thatsachatbot")} x={1380} y={860}>= Chatbot</Pin>
    </Full>) },
  { a: F("chatbottalks"), mode: "full", el: (
    <Full>
      <KW k="chatbottalks" n={3} y={330} size={150} />
      <KW k="agentdoes" n={4} y={530} size={150} hi={[2, 3]} />
    </Full>) },
  { a: F("lost"), mode: "full", el: <LostMap at={F("lost")} call={W("lost", 6)} /> },
  { a: F("turnleft") - 20, mode: "full", el: (
    <Footage src="ai/friend.mp4" at={F("turnleft") - 20} span={F("driver") - F("turnleft") + 20} ai>
      <Arrow at={F("turnleft")} until={F("turnright")} dir="left" label="Turn left" />
      <Arrow at={F("turnright")} until={F("thatsachatbot2")} dir="right" label="Turn right" />
      <Pin at={F("thatsachatbot2")} x={120} y={860}>= Chatbot</Pin>
      <Txt at={F("thatsachatbot2")} x={120} y={950} size={30} weight={600} color="#e6e6e6">It tells you what to do. You still do the work.</Txt>
    </Footage>) },
  { a: F("driver"), mode: "full", el: (
    <Footage src="ai/pickup.mp4" at={F("driver")} span={F("roadclosed") - F("driver")} ai>
      <Pin at={F("driver") + 4} x={120} y={860}>A driver picks you up</Pin>
    </Footage>) },
  { a: F("roadclosed"), mode: "full", el: (
    <Footage src="ai/road.mp4" at={F("roadclosed")} span={F("anthropic1") - F("roadclosed")} ai>
      <Pin at={F("roadclosed")} until={F("anotherroad")} x={120} y={860} color="#FF5A5F">Road closed</Pin>
      <Pin at={F("anotherroad")} until={F("thatsanagent")} x={120} y={860} color="#2f9e63">Takes another road</Pin>
      <Pin at={F("thatsanagent")} x={120} y={860}>= Agent</Pin>
      <Txt at={F("thatsanagent")} x={120} y={950} size={30} weight={600} color="#e6e6e6">It does the work, and adapts on the way.</Txt>
    </Footage>) },
  { a: F("anthropic1"), mode: "pip", el: (
    <Left>
      <Head at={F("anthropic1")} kicker="Anthropic · Building effective agents · Dec 2024" title="How Anthropic defines it" />
      <Page src="rec/building.mp4" at={F("anthropic1")} span={F("yougivethegoal") - F("anthropic1")} url="anthropic.com/engineering/building-effective-agents" />
      <Txt at={F("describes")} x={70} y={900} w={1180} size={34} weight={700} color={INK}>“…LLMs <Hi>dynamically direct their own processes and tool usage</Hi>”</Txt>
    </Left>) },
  { a: F("yougivethegoal"), mode: "full", el: (
    <Full>
      <KW k="yougivethegoal" n={4} y={300} size={130} hi={[3]} />
      <KW k="figuresout" n={5} y={500} size={100} hi={[4]} />
    </Full>) },
  { a: F("simple"), mode: "face", zoom: 1.12 },

  // STEP 2
  { a: F("step2"), mode: "full", el: <Chapter at={F("step2")} n={2} title="The four parts of an agent" />, len: 60, tag: "02|The four parts" },
  { a: F("brain") - 30, mode: "full", el: (
    <Full>
      <Txt at={F("brain") - 30} x={0} w={1300} align="center" y={60} size={30} weight={800} color={OR}><span style={{ letterSpacing: 3 }}>EVERY AGENT IS MADE OF</span></Txt>
      <div style={{ position: "absolute", left: 310, top: 0 }}>
        <Parts at={[F("brain"), F("tools"), F("memory"), F("loop")]} sub={[
        [F("searching"), "search", "Search the web", F("memory"), 0], [F("readingafile"), "file", "Read a file", F("memory"), 1], [F("openingabrowser"), "globe", "Open a browser", F("memory"), 2], [F("runningacommand"), "term", "Run a command", F("memory"), 3], [F("sending"), "mail", "Send email", F("memory"), 4],
        [F("whatthejob"), "memory", "What the job is", F("loop"), 0], [F("alreadytried"), "loop", "What it tried", F("loop"), 1], [F("aboutyou"), "users", "Things about you", F("loop"), 2],
      ]} />
      </div>
    </Full>) },
  { a: F("makesaplan"), mode: "full", el: (
    <Full>
      <Txt at={F("makesaplan")} x={120} y={120} w={700} size={30} weight={800} color={OR}><span style={{ letterSpacing: 3 }}>PART 4 · THE SECRET SAUCE</span></Txt>
      <Txt at={F("makesaplan")} x={120} y={170} w={700} size={110} weight={900}>The loop</Txt>
      <Txt at={F("makesaplan") + 8} x={120} y={320} w={640} size={38} weight={600} color={MUTED}>Make a plan, take one step, check the result, decide the next step.</Txt>
      <LoopRun at={F("makesaplan")} x={1000} y={210} size={680} />
    </Full>) },
  { a: F("recap4"), mode: "full", el: (
    <Full>
      <div style={{ position: "absolute", left: 310, top: 0 }}><Parts at={[F("recap4"), F("recap4") + 5, F("recap4") + 10, F("recap4") + 15]} all /></div>
      <KW k="rememberonly" n={4} y={930} size={60} upper={false} />
    </Full>) },

  // STEP 3
  { a: F("step3"), mode: "full", el: <Chapter at={F("step3")} n={3} title="The loop in action" />, len: 60, tag: "03|The loop in action" },
  { a: F("illustration"), mode: "face", el: <Lower at={F("illustration")} until={F("findthenew") - 2} kicker="Illustration">Not a recording, just to show the idea</Lower> },
  { a: F("findthenew"), mode: "full", el: (
    <Full>
      <TaskApp goalAt={F("findthenew")} done={F("writesthebrief") + 20} steps={[
        [F("searchesthenews"), "Search news · open 3 pages", "ok"],
        [F("broken"), "Page 2 · link broken (404)", "fail"],
        [F("checksthe"), "Check result · try a different source", "ok"],
        [F("savessome"), "Save notes → notes.md", "ok"],
        [F("readsthenotes"), "Read notes · 1 tool has no official link", "warn"],
        [F("goesandfind"), "Find the official link", "ok"],
        [F("writesthebrief"), "Write the brief", "ok"],
      ]} />
      <Pin at={F("normalprogram")} until={F("checksthe")} x={1250} y={380} color="#FF5A5F">A normal program crashes</Pin>
      <Note at={F("findthenew")} x={300} y={990}>Illustration, not a recording</Note>
    </Full>) },
  { a: F("nobodytold"), mode: "face", zoom: 1.1, el: <><KW k="nobodytold" n={5} text={["Nobody", "told", "you", "those", "steps"]} x={80} y={110} w={1000} align="left" size={84} shadow until={F("step4") - 3} hi={[3, 4]} /></> },

  // STEP 4
  { a: F("step4"), mode: "full", el: <Chapter at={F("step4")} n={4} title="Workflow vs agent" />, len: 60, tag: "04|Workflow vs agent" },
  { a: F("ifthis"), mode: "face", el: <Lower at={F("ifthis")} until={F("workflowcomes") - 2}>“If this, then that”</Lower> },
  { a: F("workflowcomes"), mode: "full", el: <Full><div style={{ position: "absolute", left: 150, top: -140, transform: "scale(1.3)", transformOrigin: "0 0" }}><Paths /></div>
      <Txt at={F("workflowcomes")} until={F("emailarrives")} x={0} y={440} w={1920} size={150} weight={900} align="center">Workflow<span style={{ color: OR }}>?</span></Txt></Full> },
  { a: F("whodecides"), mode: "full", el: (
    <Full>
      <KW k="whodecides" n={4} y={200} size={130} hi={[3]} />
      <Txt at={F("ifyoudid")} x={300} y={560} w={600} size={44} weight={600} color={MUTED}>If you did</Txt>
      <Txt at={F("ifyoudid") + 4} x={300} y={620} w={600} size={110} weight={900}>Workflow</Txt>
      <Txt at={F("iftheai")} x={1050} y={560} w={600} size={44} weight={600} color={MUTED}>If the AI did</Txt>
      <Txt at={F("iftheai") + 4} x={1050} y={620} w={600} size={110} weight={900} color={OR}>Agent</Txt>
    </Full>) },
  { a: F("ownadvice"), mode: "pip", el: (
    <Left>
      <Head at={F("ownadvice")} kicker="Anthropic · Building effective agents · Dec 2024" title="Start simple" />
      <Page src="rec/building.mp4" at={F("ownadvice")} span={F("goodtoknow") - F("ownadvice")} url="anthropic.com/engineering/building-effective-agents" />
      <Txt at={F("ownadvice") + 8} until={F("costmore")} x={70} y={900} w={1180} size={32} weight={700}>“…the simplest solution possible, and only increasing complexity <Hi>when needed</Hi>.”</Txt>
      <Txt at={F("costmore")} x={70} y={900} w={1180} size={32} weight={700}>“…higher costs, and the potential for <Hi>compounding errors</Hi>.”</Txt>
    </Left>) },
  { a: F("goodtoknow"), mode: "face", zoom: 1.12 },

  // STEP 5
  { a: F("step5"), mode: "full", el: <Chapter at={F("step5")} n={5} title="Where agents came from" />, len: 60, tag: "05|Where agents came from" },
  { a: F("mostpeople"), mode: "face", el: <><Lower at={F("mostpeople")} until={F("theydidnt")}>Most people think agents began in <Hi>2023</Hi></Lower><KW k="theydidnt" n={3} x={100} y={150} w={900} align="left" size={110} shadow until={F("backin") - 2} hi={[2]} /></> },
  { a: F("backin"), mode: "full", el: <Timeline end={F("ideaisold")} /> },
  { a: F("ideaisold"), mode: "face", el: <><Lower at={F("ideaisold")} until={F("whatchanged")}>The idea is old</Lower><Lower at={F("whatchanged")} until={F("nowwereach") - 3}>What changed: <Hi>better models</Hi>, better places to work</Lower></> },

  // MIDDLE HOOK
  { a: F("nowwereach"), mode: "face", tag: "", zoom: 1.1 },
  { a: F("sinceseptember"), mode: "full", el: (
    <Full>
      <Txt at={F("sinceseptember")} x={0} w={1920} align="center" y={190} size={36} weight={700} color={MUTED}>Since September 2026</Txt>
      <Logos at={[F("sinceseptember") + 6, F("sinceseptember") + 14, F("sinceseptember") + 22]} items={[["openai", "OpenAI"], ["meta", "Meta"], ["anthropic", "Anthropic", "#D97757"]]} />
      <KW k="alwayson" n={2} y={730} size={110} hi={[0, 1]} />
    </Full>) },
  { a: F("dontwait"), mode: "full", el: (
    <Footage src="ai/sleep.mp4" at={F("dontwait")} span={F("fourthone") - F("dontwait")} ai>
      <Pin at={F("dontwait")} until={F("background")} x={120} y={860}>Don't wait for you to type</Pin>
      <Pin at={F("background")} until={F("messageyoufirst")} x={120} y={860}>Work in the background</Pin>
      <Pin at={F("messageyoufirst")} x={120} y={860}>Message you first</Pin>
    </Footage>) },
  { a: F("fourthone"), mode: "full", len: 150, el: (
    <Footage src="ai/server.mp4" at={F("fourthone")} ai>
      <KW k="fourthone" n={3} y={300} size={110} shadow hi={[2]} />
      <Txt at={W("fourthone", 3)} x={0} w={1920} align="center" y={460} size={56} weight={700}>…that you can run on your own small server</Txt>
    </Footage>) },
  { a: F("staytill"), mode: "face", zoom: 1.12 },

  // STEP 6
  { a: F("step6"), mode: "full", el: <Chapter at={F("step6")} n={6} title="Meet the viral ones" />, len: 60, tag: "06|The viral agents" },
  { a: F("dots"), mode: "pip", el: (
    <Left>
      <Head at={F("dots")} kicker="OpenAI · announced 29 Sep 2026" title={<span style={{ display: "inline-flex", alignItems: "center", gap: 22 }}><Icon name="openai" size={58} />ChatGPT Dots</span>} />
      <Page src="rec/dots.mp4" at={F("dots")} span={F("connects") - F("dots")} url="openai.com/index/introducing-dots" />
      <Feature end={F("connects")} items={[[F("alwayson2"), "Always-on agents inside ChatGPT"], [F("progress"), "Keep making progress between chats"], [F("cloudcomputer"), <>Its <Hi>own cloud computer and browser</Hi></>]]} />
    </Left>) },
  { a: F("connects"), mode: "pip", el: (
    <Left>
      <Head at={F("connects")} kicker="OpenAI · 2 Dec 2026" title="Now on ChatGPT Plus" />
      <Page src="rec/dots_plus.mp4" at={F("connects")} span={F("muse") - F("connects")} url="openai.com/index/bringing-dots-to-more-people-in-chatgpt" />
      <Feature items={[[F("connects"), <>Connects to <Hi>Slack, Google Drive, Gmail</Hi></>], [F("plus"), "Now on ChatGPT Plus"]]} />
    </Left>) },
  { a: F("muse"), mode: "pip", el: (
    <Left>
      <Head at={F("muse")} kicker="Meta · launched 8 Sep 2026" title={<span style={{ display: "inline-flex", alignItems: "center", gap: 22 }}><Icon name="meta" size={58} />Muse</span>} />
      <Page src="rec/muse.mp4" at={F("muse")} span={F("secure") - F("muse")} url="about.fb.com/news/2026/09/introducing-muse-personal-ai-agent" />
      <Feature end={F("secure")} items={[[F("metalaunched"), "A personal agent that does the work"], [F("browsing"), "Browsing, shopping, filling forms"], [F("emails"), "Sending emails, booking travel"]]} />
    </Left>) },
  { a: F("secure"), mode: "full", el: (
    <Full>
      <Txt at={F("secure")} x={0} w={1920} align="center" y={90} size={44} weight={700} color={MUTED}>Runs on its own <Hi>secure virtual machine</Hi></Txt>
      <Approve at={F("signoff") - 10} tap={F("country") - 12} />
      <Note at={F("signoff")} x={560} y={700}>Illustration</Note>
      <Txt at={F("country")} x={0} w={1920} align="center" y={860} size={46} weight={800} color={GOLD}>Availability depends on your country</Txt>
    </Full>) },
  { a: F("duet"), mode: "pip", el: (
    <Left>
      <Head at={F("duet")} kicker="Anthropic · research preview 21 Oct 2026" title={<span style={{ display: "inline-flex", alignItems: "center", gap: 22 }}><Icon name="claude" size={58} color="#D97757" />Claude Duet</span>} />
      <Page src="rec/duet.mp4" at={F("duet")} span={F("promised") - F("duet")} url="claude.com/product/claude-duet" />
      <Feature end={F("promised")} items={[[F("researchpreview"), "A separate app: a proactive agent"], [F("morningbrief"), "Morning brief, watches your apps"], [F("checkswithyou"), <>Checks with you <Hi>before it acts</Hi></>], [F("waitlist"), "Waitlist, paid Claude plans"]]} />
    </Left>) },
  { a: F("promised"), mode: "face", zoom: 1.1 },
  { a: F("companiescloud"), mode: "full", el: (
    <Full>
      <div style={{ position: "absolute", left: 260, top: 300, display: "flex", gap: 120 }}>
        {([[F("companiescloud"), "cloud", "Their cloud", "Dots · Muse · Duet"], [F("opensource"), "server", "Your own machine", "Open-source agents"]] as const).map(([at, ic, t, s], i) => (
          <Txt key={i} at={at} x={i * 760} y={0} w={640} size={60} weight={900} color={i ? OR : INK}>
            <div style={{ background: "#14161b", border: `2px solid ${i ? OR : LINE}`, borderRadius: 26, padding: 40 }}>
              <LI n={ic} s={110} c={i ? OR : INK} />
              <div style={{ marginTop: 20 }}>{t}</div>
              <div style={{ fontSize: 34, fontWeight: 600, color: MUTED, marginTop: 8 }}>{s}</div>
            </div>
          </Txt>
        ))}
      </div>
      <KW k="runyourself" n={2} y={800} size={80} hi={[1]} text={["run", "yourself"]} />
    </Full>) },
  { a: F("hermes"), mode: "pip", el: (
    <Left>
      <Head at={F("hermes")} kicker="Nous Research · Feb 2026 · open source" title="Hermes Agent" />
      <Page src="rec/hermes.mp4" at={F("hermes")} span={F("passed") - F("hermes")} url="hermes-agent.nousresearch.com" />
      <Feature end={F("passed")} items={[[F("remembers"), "Remembers across sessions"], [F("skills"), "Creates reusable skills"], [F("getsbetter"), <>Gets <Hi>better the more you use it</Hi></>]]} />
    </Left>) },
  { a: F("passed"), mode: "pip", el: (
    <Left>
      <Head at={F("passed")} kicker="By May 2026" title="Passed OpenClaw on one leaderboard" />
      <Page src="rec/hermes_gh.mp4" at={F("passed")} span={F("openclaw") - F("passed")} url="github.com/NousResearch/hermes-agent" />
      <Txt at={F("leaderboard")} x={70} y={905} w={1180} size={26} weight={500} color={MUTED}>OpenRouter daily token ranking, 10 May 2026, reported by The Batch. OpenClaw still led the all-time total.</Txt>
    </Left>) },
  { a: F("openclaw"), mode: "pip", el: (
    <Left>
      <Head at={F("openclaw")} kicker="Open source" title="OpenClaw" />
      <Page src="rec/openclaw_gh.mp4" at={F("openclaw")} span={F("nextvideo1") - F("openclaw")} url="github.com/openclaw/openclaw" />
      <Feature end={F("nextvideo1")} items={[[F("openclaw"), "Started the personal-agent wave"], [F("whatsapp"), "Chat with it on WhatsApp, Telegram"], [F("security"), <>Had <Hi>security problems</Hi> early on</>]]} />
      <Note at={F("security")} x={70} y={965}>Source: The Batch (DeepLearning.AI)</Note>
    </Left>) },
  { a: F("nextvideo1"), mode: "face", el: <Lower at={F("nextvideo1") + 4} until={F("besides") - 3} kicker="Next video">Setting up Hermes, step by step</Lower> },

  // KINDS + CHOOSE + SAFETY
  { a: F("besides"), mode: "full", tag: "06|More kinds of agents", el: (
    <Full>
      <Txt at={F("besides")} x={0} w={1920} align="center" y={90} size={84} weight={900}>A few more kinds</Txt>
      <div style={{ position: "absolute", left: 120, top: 300, display: "grid", gridTemplateColumns: "400px 400px 400px 400px", gap: 30 }}>
        {([["coding", "code", "Coding", "Claude Code, Codex", "Read projects, write files, run tests"], ["research", "search", "Research", "Deep research in ChatGPT", "Search many sources, write reports"], ["browseragents", "globe", "Browser", "ChatGPT agent, Claude computer use", "Click and type on websites"], ["teams", "users", "Agent teams", "Several agents together", "Each has a name and a job"]] as const).map(([k, ic, t, ex, d]) => (
          <div key={k} style={{ position: "relative", height: 460 }}>
            <Txt at={F(k as K)} x={0} y={0} w={400} size={48} weight={900}>
              <div style={{ height: 420, background: "#14161b", border: `2px solid ${OR}`, borderRadius: 24, padding: 30 }}>
                <LI n={ic} s={84} c={OR} />
                <div style={{ marginTop: 24 }}>{t}</div>
                <div style={{ fontSize: 26, fontWeight: 700, color: GOLD, marginTop: 14 }}>{ex}</div>
                <div style={{ fontSize: 26, fontWeight: 500, color: MUTED, marginTop: 10, lineHeight: 1.35 }}>{d}</div>
              </div>
            </Txt>
          </div>
        ))}
      </div>
    </Full>) },
  { a: F("howdoyouchoose"), mode: "pip", el: (
    <Left>
      <Head at={F("howdoyouchoose")} kicker="How to choose" title="Start from the job, not the tool" />
      <List y={300}>
        <Row at={F("buildingsomething")} title="Building something?" sub="→ a coding agent" />
        <Row at={F("needanswers")} title="Need answers?" sub="→ a research agent" />
        <Row at={F("repeats")} title="Repeats every day?" sub="→ an always-on agent" />
      </List>
    </Left>) },
  { a: F("onething"), mode: "full", el: (
    <Full>
      <div style={{ position: "absolute", left: 1220, top: 260, transform: `scale(1)` }}><LI n="shield" s={460} c={OR} /></div>
      <Txt at={F("onething")} x={140} y={150} w={1000} size={30} weight={800} color={OR}><span style={{ letterSpacing: 3 }}>ONE THING TO REMEMBER</span></Txt>
      <KW k="mistakes" n={2} x={140} y={200} w={1100} align="left" size={110} hi={[1]} />
      <List x={140} y={420}>
        <Row at={F("fullaccess")} title="Some get full computer access" sub="commands, files, no asking" w={1000} />
        <Row at={F("pause")} title="Muse and Duet pause first" sub="a good habit" w={1000} />
        <Row at={F("startsmall")} title={<Hi>Start small. Check the result.</Hi>} w={1000} />
      </List>
    </Full>) },

  // CTA
  { a: F("nowyouknow"), mode: "face", tag: "", el: <Lower at={F("nowyouknow")} until={F("tellme") - 3}>What an agent is · the loop · workflow vs agent</Lower> },
  { a: F("tellme"), mode: "pip", el: (
    <Left>
      <Head at={F("tellme")} kicker="Tell me in the comments" title="Which would you try first?" />
      <div style={{ position: "absolute", left: 70, top: 290, display: "flex", gap: 20 }}>
        {(["Dots", "Muse", "Duet", "Hermes"] as const).map((n, i) => {
          const at = F("dotsmuse") + i * 5;
          return <Txt key={n} at={at} x={i * 285} y={0} w={265} size={46} weight={800}><div style={{ border: `2px solid ${OR}`, borderRadius: 16, padding: "20px 0", textAlign: "center", background: "#1e1a14" }}>{n}</div></Txt>;
        })}
      </div>
      <CommentBox at={F("boringjob")} x={70} y={520} w={1180} text="I'd hand my inbox to Hermes…" />
    </Left>) },
  { a: F("nextvideo2"), mode: "full", el: (
    <Full tint="#1f1810">
      <Txt at={F("nextvideo2")} x={0} w={1920} align="center" y={200} size={34} weight={800} color={OR}><span style={{ letterSpacing: 3 }}>NEXT VIDEO</span></Txt>
      <Txt at={F("nextvideo2") + 4} x={0} w={1920} align="center" y={260} size={96} weight={900}>Set up an agent with me, on screen</Txt>
      <Subscribe at={F("subscribe") - 6} click={F("subscribe") + 20} x={720} y={560} />
    </Full>) },
  { a: F("ifthishelped"), mode: "face", el: <Lower at={F("like")} until={T(DUR) - 3}>Like, and <Hi>share it with that one friend</Hi></Lower> },
  { a: T(DUR), mode: "full", el: <EndScreen at={T(DUR)} /> },
];

const withReturns = (segs: Seg[]) => {
  const out: Seg[] = [];
  segs.forEach((s, i) => {
    out.push(s);
    const next = segs[i + 1];
    if (s.len && next && next.a > s.a + s.len) out.push({ a: s.a + s.len, mode: "face" });
  });
  return out;
};

/* one sound family: soft whoosh on chapter cards and the cold open, clicks/typing/notifications only on visible UI events */
const SFX = (): [string, number, number][] => [
  ...(["step1", "step2", "step3", "step4", "step5", "step6"] as K[]).map((k): [string, number, number] => ["whoosh.wav", F(k) - 3, 0.18]),
  ["notify.wav", F("openai"), 0.22], ["notify.wav", F("meta"), 0.2], ["notify.wav", F("anthropic"), 0.2],
  ["typing.wav", F("typeaq"), 0.16], 
  ["click.wav", F("country") - 12, 0.3], ["click.wav", F("subscribe") + 20, 0.35], ["ding.wav", F("subscribe") + 32, 0.16],
  ["typing.wav", F("boringjob") + 10, 0.14], ["click.wav", T(DUR) + 56, 0.3],
];

export const Long1: React.FC = () => {
  const segs = withReturns(SEGS());
  return (
    <AbsoluteFill style={{ background: BG }}>
      {segs.map((s, i) => {
        const end = i + 1 < segs.length ? segs[i + 1].a : L1_FRAMES;
        if (!s.el || s.mode === "face" || end <= s.a) return null;
        return <Sequence key={"bg" + i} from={s.a} durationInFrames={end - s.a}><Sequence from={-s.a}>{s.el}</Sequence></Sequence>;
      })}
      <Presenter segs={segs} />
      {segs.map((s, i) => {
        const end = i + 1 < segs.length ? segs[i + 1].a : L1_FRAMES;
        if (!s.el || s.mode !== "face" || end <= s.a) return null;
        return <Sequence key={"fg" + i} from={s.a} durationInFrames={end - s.a}><Sequence from={-s.a}>{s.el}</Sequence></Sequence>;
      })}
      <Tag segs={segs} />
      {/* the voice: its own track for the whole video, never tied to what is on screen */}
      <Audio src={staticFile("r/l1_cut.mp4")} />
      <Audio src={staticFile("r/l1_music.wav")} volume={(f) => interpolate(f, [0, 20, T(DUR) - 10, T(DUR) + 20, L1_FRAMES - 40, L1_FRAMES], [0.11, 0.07, 0.07, 0.16, 0.16, 0], cl)} />
      {SFX().filter(([, , v]) => v > 0).map(([file, at, v], i) => (
        <Sequence key={"s" + i} from={Math.max(0, at)} durationInFrames={60}><Audio src={staticFile(`sfx/${file}`)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
