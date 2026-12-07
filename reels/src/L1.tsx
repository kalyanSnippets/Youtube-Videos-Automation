import React from "react";
import { AbsoluteFill, Audio, Easing, Freeze, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INTER, MONO } from "./lib";
import words from "../public/r/l1_words.json";
import { B, BG, GOLD, Icon, INK, LINE, MUTED, OR, PANEL, cl } from "./L1kit";
import { CUE_LIST } from "./L1cues";

/* Long-form 1: "What Are AI Agents?" (16:9), v2 "refined Sharbel".
   Calm by design: the speaker stays full-frame most of the time; real footage (page recordings, stock, AI clips)
   carries the visuals; type is plain sentence case in one family; every move is a slow fade or a slow glide;
   no emojis, no 3D, almost no sound effects. Every graphic is keyed to a spoken phrase in the cut's word timings. */
const FPS = 30;
const T = (s: number) => Math.round(s * FPS);
type WW = { text: string; start: number; end: number; type?: string };
const WD = (words as unknown as { words: WW[] }).words.filter((w) => w.type !== "spacing").map((w) => ({ t: w.text.toLowerCase().replace(/[^a-z0-9]/g, ""), s: w.start, e: w.end }));
export const DUR = WD[WD.length - 1].e + 0.6;
const OUTRO = 5;
export const L1_FRAMES = T(DUR + OUTRO);

/* find a phrase at or after `from` seconds; throws so a missing cue fails the render instead of drifting */
const find = (phrase: string, from: number) => {
  const p = phrase.toLowerCase().split(/\s+/).map((x) => x.replace(/[^a-z0-9]/g, "")).filter(Boolean);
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

/* ---------- motion language: one easing, slow fades ---------- */
const EASE = Easing.bezier(0.45, 0, 0.2, 1);
const fade = (f: number, at: number, d = 14) => interpolate(f - at, [0, d], [0, 1], { ...cl, easing: EASE });
/* visible between at and until, with soft in/out */
const vis = (f: number, at: number, until?: number, d = 12) => (f < at ? 0 : Math.min(fade(f, at, d), until === undefined ? 1 : 1 - fade(f, until - d, d)));

/* ---------- layout ---------- */
type Mode = "face" | "pip" | "full";
type Seg = { a: number; mode: Mode; el?: React.ReactNode; tag?: string; len?: number };
const PIP = { x: 1330, y: 150, w: 520, h: 760 };
const FX = 970, FY = 380; // speaker's face in the source frame
const VS = 0.78;
const rectOf = (m: Mode) => (m === "face" ? { x: 0, y: 0, w: 1920, h: 1080, r: 0, s: 1, vx: 0, vy: 0 } : m === "pip" ? { ...PIP, r: 26, s: VS, vx: PIP.w / 2 - FX * VS, vy: PIP.h * 0.36 - FY * VS } : { ...PIP, x: 1960, r: 26, s: VS, vx: PIP.w / 2 - FX * VS, vy: PIP.h * 0.36 - FY * VS });

const segAt = (segs: Seg[], f: number) => { let i = 0; while (i + 1 < segs.length && segs[i + 1].a <= f) i++; return i; };

const Presenter: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const f = useCurrentFrame();
  const i = segAt(segs, f);
  const cur = rectOf(segs[i].mode), prev = rectOf(i > 0 ? segs[i - 1].mode : segs[i].mode);
  // full-screen footage cuts in (a clean cut reads calmer than a box flying off); face <-> pip glides slowly
  const glide = segs[i].mode !== "full" && (i === 0 || segs[i - 1].mode !== "full");
  const p = glide ? interpolate(f, [segs[i].a, segs[i].a + 18], [0, 1], { ...cl, easing: EASE }) : 1;
  const L = (k: keyof typeof cur) => prev[k] + (cur[k] - prev[k]) * p;
  if (segs[i].mode === "full") return null;
  const boxed = segs[i].mode !== "face" || p < 1;
  return (
    <div style={{ position: "absolute", left: L("x"), top: L("y"), width: L("w"), height: L("h"), borderRadius: L("r"), overflow: "hidden", border: boxed ? "2px solid rgba(255,255,255,0.14)" : "none", boxShadow: boxed ? "0 30px 70px rgba(0,0,0,0.55)" : "none", background: "#000" }}>
      <OffthreadVideo src={staticFile("r/l1_cut.mp4")} style={{ position: "absolute", left: L("vx"), top: L("vy"), width: 1920 * L("s"), height: 1080 * L("s") }} />
    </div>
  );
};

/* ---------- building blocks ---------- */
const Canvas: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at 30% 40%, #171a20 0%, ${BG} 70%)` }} />
);

/* a line of text that fades and rises 12px */
const Txt: React.FC<{ at: number; until?: number; x: number; y: number; w?: number; size?: number; weight?: number; color?: string; align?: "left" | "center"; children: React.ReactNode; font?: string }> = ({ at, until, x, y, w = 1180, size = 44, weight = 700, color = INK, align = "left", children, font = INTER }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, opacity: o, transform: `translateY(${(1 - fade(f, at)) * 12}px)`, fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: 1.18, letterSpacing: size > 60 ? -1.5 : -0.4, color }}>{children}</div>;
};
const Hi: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ color: OR }}>{children}</span>;

/* lower caption over the full-frame speaker or footage */
const Lower: React.FC<{ at: number; until?: number; kicker?: string; children: React.ReactNode; center?: boolean }> = ({ at, until, kicker, children, center }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 14);
  if (o <= 0) return null;
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 360, opacity: o, background: "linear-gradient(to top, rgba(0,0,0,0.72), rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", left: center ? 0 : 110, right: center ? 0 : undefined, bottom: 96, textAlign: center ? "center" : "left", opacity: o, transform: `translateY(${(1 - fade(f, at, 16)) * 14}px)` }}>
        {kicker && <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 26, letterSpacing: 2.5, color: OR, textTransform: "uppercase", marginBottom: 10 }}>{kicker}</div>}
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 52, letterSpacing: -0.8, color: "#fff", textShadow: "0 2px 18px rgba(0,0,0,0.5)" }}>{children}</div>
      </div>
    </>
  );
};

/* small source / honesty label */
const Note: React.FC<{ at: number; x?: number; y?: number; children: React.ReactNode; until?: number }> = ({ at, x = 60, y = 1024, children, until }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  return o > 0 ? <div style={{ position: "absolute", left: x, top: y, opacity: o * 0.85, fontFamily: INTER, fontWeight: 500, fontSize: 20, color: "#c9ccd2", letterSpacing: 0.3 }}>{children}</div> : null;
};

/* a clip that plays from `at`, slowed to fill `span` frames if needed (never below 0.5x), then holds its last frame */
const Clip: React.FC<{ src: string; at: number; frames: number; fps?: number; span?: number; style?: React.CSSProperties; startFrom?: number }> = ({ src, at, frames, fps = 30, span, style, startFrom = 0 }) => {
  const f = useCurrentFrame();
  const len = Math.floor(((frames - startFrom) / fps) * 30); // length in comp frames at 1x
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

/* full-screen footage with a slow push-in */
const Footage: React.FC<{ src: string; at: number; frames: number; fps?: number; span?: number; ai?: boolean; children?: React.ReactNode; startFrom?: number }> = ({ src, at, frames, fps, span, ai, children, startFrom }) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [at, at + (span ?? 150)], [1.0, 1.06], cl);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}><Clip src={src} at={at} frames={frames} fps={fps} span={span} startFrom={startFrom} /></AbsoluteFill>
      {ai && <Note at={at + 6} x={1660} y={40}>AI-generated scene</Note>}
      {children}
    </AbsoluteFill>
  );
};

/* a real page recording in a plain browser frame */
const Page: React.FC<{ src: string; at: number; frames?: number; span?: number; url: string; x?: number; y?: number; w?: number }> = ({ src, at, frames = 240, span, url, x = 70, y = 200, w = 1120 }) => {
  const f = useCurrentFrame();
  const o = fade(f, at, 16);
  const h = Math.round((w * 9) / 16);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, transform: `translateY(${(1 - o) * 16}px)`, borderRadius: 16, overflow: "hidden", border: `1px solid ${LINE}`, boxShadow: "0 30px 70px rgba(0,0,0,0.5)", background: "#fff" }}>
      <div style={{ height: 40, background: "#1b1d22", display: "flex", alignItems: "center", gap: 8, padding: "0 16px" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.85 }} />)}
        <div style={{ marginLeft: 18, flex: 1, height: 24, borderRadius: 7, background: "#2a2d34", fontFamily: INTER, fontWeight: 500, fontSize: 15, color: "#b9bdc6", display: "flex", alignItems: "center", paddingLeft: 12 }}>{url}</div>
      </div>
      <div style={{ position: "relative", width: w, height: h, overflow: "hidden" }}>
        <Clip src={src} at={at} frames={frames} span={span} style={{ objectFit: "cover", objectPosition: "top" }} />
      </div>
    </div>
  );
};

/* kicker + title above a pip panel */
const Head: React.FC<{ at: number; kicker: string; title: React.ReactNode; until?: number }> = ({ at, kicker, title, until }) => (
  <>
    <Txt at={at} until={until} x={70} y={70} size={24} weight={700} color={OR}><span style={{ letterSpacing: 2.5, textTransform: "uppercase" }}>{kicker}</span></Txt>
    <Txt at={at + 4} until={until} x={70} y={104} size={64} weight={800}>{title}</Txt>
  </>
);

/* one feature line below a page, swapping on cues */
const Feature: React.FC<{ items: [number, React.ReactNode][]; y?: number; x?: number; end?: number }> = ({ items, y = 900, x = 70, end }) => (
  <>{items.map(([at, t], i) => <Txt key={i} at={at} until={i + 1 < items.length ? items[i + 1][0] : end} x={x} y={y} size={40} weight={600} color={INK}>{t}</Txt>)}</>
);

/* numbered list row with a thin rule */
const Row: React.FC<{ at: number; n?: string; title: React.ReactNode; sub?: React.ReactNode; dimAfter?: number; w?: number }> = ({ at, n, title, sub, dimAfter, w = 1120 }) => {
  const f = useCurrentFrame();
  const o = f < at ? 0.22 : 0.22 + 0.78 * fade(f, at, 14);
  const d = dimAfter !== undefined && f >= dimAfter ? 0.45 : 1;
  const lit = f >= at && !(dimAfter !== undefined && f >= dimAfter);
  return (
    <div style={{ width: w, display: "flex", alignItems: "baseline", gap: 28, padding: "22px 0", borderTop: `1px solid ${LINE}`, opacity: o * d }}>
      {n && <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 28, color: lit ? OR : MUTED, width: 50 }}>{n}</div>}
      <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 46, letterSpacing: -0.8, color: INK, flexShrink: 0 }}>{title}</div>
      {sub && <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 30, color: MUTED }}>{sub}</div>}
    </div>
  );
};
const List: React.FC<{ x?: number; y: number; children: React.ReactNode }> = ({ x = 70, y, children }) => <div style={{ position: "absolute", left: x, top: y, display: "flex", flexDirection: "column" }}>{children}</div>;

/* chapter card: plain, held, no fly-ins */
const Chapter: React.FC<{ at: number; n: number; title: string }> = ({ at, n, title }) => {
  const f = useCurrentFrame();
  const a = fade(f, at, 16), b = fade(f, at + 6, 18);
  return (
    <AbsoluteFill>
      <Canvas />
      <div style={{ position: "absolute", left: 200, top: 420, opacity: a, fontFamily: INTER, fontWeight: 700, fontSize: 30, letterSpacing: 3, color: OR, textTransform: "uppercase" }}>Step {n}</div>
      <div style={{ position: "absolute", left: 200, top: 470, height: 2, width: 140 * a, background: OR }} />
      <div style={{ position: "absolute", left: 200, top: 500, opacity: b, transform: `translateY(${(1 - b) * 14}px)`, fontFamily: INTER, fontWeight: 800, fontSize: 104, letterSpacing: -3, color: INK }}>{title}</div>
    </AbsoluteFill>
  );
};

/* chapter label in the corner while inside a step */
const Tag: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const f = useCurrentFrame();
  const i = segAt(segs, f);
  let tag: string | undefined, at = 0;
  for (let j = i; j >= 0; j--) if (segs[j].tag !== undefined) { tag = segs[j].tag; at = segs[j].a; break; }
  if (!tag || segs[i].mode === "full") return null;
  const o = fade(f, at + 80, 16);
  const [n, title] = tag.split("|");
  return (
    <div style={{ position: "absolute", left: segs[i].mode === "pip" ? 1330 : 60, top: segs[i].mode === "pip" ? 96 : 48, opacity: o * 0.9, fontFamily: INTER, fontWeight: 600, fontSize: 22, color: "#d8dbe0", textShadow: "0 1px 10px rgba(0,0,0,0.6)", letterSpacing: 0.4 }}>
      <span style={{ color: OR, fontFamily: MONO }}>{n}</span>&nbsp;&nbsp;{title}
    </div>
  );
};

/* flat real logos with names */
const Logos: React.FC<{ at: number[]; y?: number; items: [string, string, string?][] }> = ({ at, y = 380, items }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", gap: 150 }}>
      {items.map(([icon, name, color], i) => {
        const o = fade(f, at[i], 16);
        return (
          <div key={name} style={{ opacity: o, transform: `translateY(${(1 - o) * 14}px)`, display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
            <Icon name={icon} size={150} color={color ?? INK} />
            <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 40, color: INK }}>{name}</div>
          </div>
        );
      })}
    </div>
  );
};

/* plan -> act -> check -> repeat: four words on a thin ring; the highlight steps slowly */
const Loop: React.FC<{ at: number; x: number; y: number; size?: number }> = ({ at, x, y, size = 560 }) => {
  const f = useCurrentFrame();
  const o = fade(f, at, 18);
  const r = size / 2 - 60;
  const active = f < at + 20 ? -1 : Math.floor((f - at - 20) / 36) % 4;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: size, height: size, opacity: o }}>
      <svg width={size} height={size} style={{ position: "absolute" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={LINE} strokeWidth={2} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={OR} strokeWidth={2} strokeDasharray={`${2 * Math.PI * r * fade(f, at, 40)} 9999`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      {["Plan", "Act", "Check", "Repeat"].map((s, i) => {
        const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
        const on = i === active;
        return <div key={s} style={{ position: "absolute", left: size / 2 + Math.cos(a) * r, top: size / 2 + Math.sin(a) * r, transform: "translate(-50%,-50%)", fontFamily: INTER, fontWeight: 700, fontSize: 36, padding: "10px 22px", borderRadius: 12, background: BG, border: `1px solid ${on ? OR : LINE}`, color: on ? OR : INK }}>{s}</div>;
      })}
    </div>
  );
};

/* a terminal-style task log */
const Term: React.FC<{ x: number; y: number; w: number; h: number; title: string; lines: [number, string, string?][] }> = ({ x, y, w, h, title, lines }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 14, overflow: "hidden", background: "#0a0b0e", border: `1px solid ${LINE}`, boxShadow: "0 30px 70px rgba(0,0,0,0.5)" }}>
      <div style={{ height: 40, background: "#16181d", display: "flex", alignItems: "center", gap: 8, padding: "0 16px" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.85 }} />)}
        <div style={{ flex: 1, textAlign: "center", fontFamily: INTER, fontWeight: 500, fontSize: 16, color: MUTED }}>{title}</div>
      </div>
      <div style={{ padding: "26px 30px", display: "flex", flexDirection: "column", gap: 18 }}>
        {lines.map(([at, t, c], i) => f >= at && (
          <div key={i} style={{ opacity: fade(f, at, 10), fontFamily: MONO, fontWeight: 500, fontSize: 28, color: c ?? "#d6d9de", whiteSpace: "pre" }}>{t}</div>
        ))}
        {(() => { const last = lines.filter(([at]) => f >= at).length; return <div style={{ width: 14, height: 30, background: "#d6d9de", opacity: Math.floor(f / 15) % 2 ? 0.8 : 0, marginTop: last ? -6 : 0 }} />; })()}
      </div>
    </div>
  );
};

/* timeline: media above, thin rail with years below */
const STOPS: { k: K; year: string; title: string; sub: string; media?: [string, number] | string }[] = [
  { k: "backin", year: "1966–72", title: "Shakey the robot", sub: "SRI: it could look around, make a plan and move", media: "shakey.jpg" },
  { k: "1990s", year: "1990s", title: "“Agent” gets its name", sub: "A system that senses, decides and acts" },
  { k: "oct2022", year: "Oct 2022", title: "ReAct", sub: "A paper: language models that reason and act", media: ["rec/react.mp4", 240] },
  { k: "monthlater", year: "Nov 2022", title: "ChatGPT launches", sub: "OpenAI, 30 November 2022" },
  { k: "2023", year: "2023", title: "AutoGPT goes viral", sub: "An AI looping on a goal", media: ["rec/autogpt.mp4", 210] },
  { k: "oct2024", year: "Oct 2024", title: "Claude uses a computer", sub: "Anthropic: looks at the screen, clicks and types", media: ["rec/computeruse.mp4", 210] },
  { k: "2025", year: "2025", title: "Operator and Codex", sub: "OpenAI: an agent with its own browser, and one for code", media: ["rec/operator.mp4", 210] },
];
const Timeline: React.FC<{ end: number; shakey: boolean }> = ({ end, shakey }) => {
  const f = useCurrentFrame();
  const at = STOPS.map((s) => F(s.k));
  let cur = 0; while (cur + 1 < at.length && at[cur + 1] <= f) cur++;
  const W = 1180, X = 70;
  return (
    <>
      {STOPS.map((s, i) => {
        const a = at[i], u = i + 1 < at.length ? at[i + 1] : end;
        const o = vis(f, a, u + 10, 12);
        if (o <= 0) return null;
        const m = s.media === "shakey.jpg" && !shakey ? undefined : s.media;
        return (
          <div key={s.k} style={{ position: "absolute", left: 0, top: 0, width: 1300, height: 1080, opacity: o }}>
            {m ? (typeof m === "string"
              ? <div style={{ position: "absolute", left: X, top: 70, width: W, height: 560, borderRadius: 16, overflow: "hidden", background: "#000", border: `1px solid ${LINE}` }}>
                  <Img src={B(m)} style={{ position: "absolute", left: "50%", top: 0, height: 560 * 1.08, transform: `translateX(-50%) translateY(${-interpolate(f, [a, u], [0, 40], cl)}px)` }} />
                </div>
              : <Page src={m[0]} frames={m[1]} at={a} span={u - a} url={s.title} y={70} w={W * 0.86} x={X + (W * 0.14) / 2} />)
              : <div style={{ position: "absolute", left: X, top: 230, width: W, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 150, letterSpacing: -5, color: "#22252c" }}>{s.year}</div>}
            <div style={{ position: "absolute", left: X, top: 690, fontFamily: INTER, fontWeight: 800, fontSize: 56, letterSpacing: -1, color: INK }}>{s.title}</div>
            <div style={{ position: "absolute", left: X, top: 762, fontFamily: INTER, fontWeight: 500, fontSize: 32, color: MUTED }}>{s.sub}</div>
          </div>
        );
      })}
      <div style={{ position: "absolute", left: X, top: 890, width: W, height: 2, background: LINE }} />
      <div style={{ position: "absolute", left: X, top: 890, width: (W * cur) / (STOPS.length - 1) + 0, height: 2, background: OR }} />
      {STOPS.map((s, i) => {
        const x = X + (W * i) / (STOPS.length - 1);
        const on = i <= cur && f >= at[0];
        return (
          <React.Fragment key={s.k}>
            <div style={{ position: "absolute", left: x - 7, top: 884, width: 14, height: 14, borderRadius: 7, background: on ? OR : BG, border: `2px solid ${on ? OR : LINE}` }} />
            <div style={{ position: "absolute", left: x - 90, width: 180, top: 914, textAlign: "center", fontFamily: MONO, fontWeight: 500, fontSize: 20, color: i === cur ? INK : MUTED }}>{s.year}</div>
          </React.Fragment>
        );
      })}
    </>
  );
};

/* two-column compare: You -> workflow, The AI -> agent */
const Who: React.FC = () => {
  const f = useCurrentFrame();
  const col = (at: number, a: string, b: string, x: number) => {
    const o = fade(f, at, 16);
    return (
      <div style={{ position: "absolute", left: x, top: 560, width: 560, opacity: o, transform: `translateY(${(1 - o) * 14}px)`, borderTop: `2px solid ${OR}`, paddingTop: 28 }}>
        <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: 36, color: MUTED }}>{a}</div>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 76, letterSpacing: -2, color: INK, marginTop: 8 }}>{b}</div>
      </div>
    );
  };
  return (
    <>
      <Canvas />
      <Txt at={F("whodecides")} x={0} w={1920} align="center" y={260} size={110} weight={800}>Who decides the steps?</Txt>
      {col(F("ifyoudid"), "If you did", "Workflow", 340)}
      {col(F("iftheai"), "If the AI did", "Agent", 1020)}
    </>
  );
};

/* workflow vs agent paths */
const Paths: React.FC = () => {
  const f = useCurrentFrame();
  const box = (x: number, y: number, t: string, at: number, accent?: boolean) => (
    <div style={{ position: "absolute", left: x, top: y, width: 300, height: 84, opacity: fade(f, at, 14), borderRadius: 12, border: `1px solid ${accent ? OR : LINE}`, background: PANEL, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 600, fontSize: 28, color: INK }}>{t}</div>
  );
  const line = (x1: number, y1: number, x2: number, y2: number, at: number, c = LINE) => {
    const p = fade(f, at, 18);
    return <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={c} strokeWidth={2} />;
  };
  const w = F("emailarrives"), g = F("aidecides");
  return (
    <>
      <svg width={1300} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {line(370, 342, 440, 342, w + 6)}{line(740, 342, 810, 342, w + 12)}
        {f >= g && <>{line(370, 752, 440, 682, g + 8, OR)}{line(370, 752, 440, 822, g + 8)}{line(740, 682, 810, 752, g + 20, OR)}{line(740, 822, 810, 752, g + 20)}</>}
      </svg>
      <Txt at={F("workflowcomes")} x={70} y={190} size={28} weight={700} color={MUTED}>Workflow: you fix every step in advance</Txt>
      {box(70, 300, "Email arrives", w)}{box(440, 300, "Save attachment", w + 6)}{box(810, 300, "Send a message", w + 12)}
      <Txt at={F("sametime")} x={70} y={420} size={32} weight={600}>Same steps every time. <Hi>Cheap and predictable.</Hi></Txt>
      {f >= g - 20 && <Txt at={g - 20} x={70} y={600} size={28} weight={700} color={MUTED}>Agent: the AI decides the steps while it works</Txt>}
      {f >= g && <>{box(70, 710, "Goal", g, true)}{box(440, 640, "Try a source", g + 8, true)}{box(440, 780, "Another way", g + 8)}{box(810, 710, "Check, then next", g + 20, true)}</>}
    </>
  );
};

const Left: React.FC<{ children: React.ReactNode }> = ({ children }) => <AbsoluteFill><Canvas />{children}</AbsoluteFill>;

/* ---------- the edit ---------- */
const AI = 151; // AI clips: 5.04 s in 30 fps frames
const SEGS = (shakey: boolean): Seg[] => [
  // HOOK
  { a: 0, mode: "face" },
  { a: F("openai"), mode: "full", el: (
    <Footage src="ai/hook.mp4" fps={24} frames={121} at={F("openai")} span={F("keeps") - F("openai")} ai>
      <Lower at={F("openai") + 2} center>OpenAI, Meta and Anthropic</Lower>
    </Footage>) },
  { a: F("keeps"), mode: "full", el: (
    <Footage src="ai/desk.mp4" fps={24} frames={121} at={F("keeps")} span={F("what") - F("keeps")} ai>
      <Lower at={F("keeps")} until={F("messages")} center>An AI that keeps working after you close the app</Lower>
      <Lower at={F("messages")} center>…and messages you first</Lower>
    </Footage>) },
  { a: F("what"), mode: "face" },
  { a: F("hey"), mode: "face", el: <Lower at={F("hey") + 6} until={F("agentic") - 4} kicker="AI with Kalyan">AI, explained simply</Lower> },
  { a: F("agentic"), mode: "face", el: <Lower at={F("agentic")} until={F("inthisvideo") - 4}>“Agentic” this, “agentic” that…</Lower> },
  { a: F("inthisvideo"), mode: "face", el: <Lower at={F("friend")} until={F("fourthings") - 4}>Explained the way I'd tell a friend</Lower> },
  { a: F("fourthings"), mode: "pip", el: (
    <Left>
      <Head at={F("fourthings")} kicker="In this video" title="By the end, you'll know" />
      <List y={290}>
        <Row at={F("whatai")} n="01" title="What an AI agent is" />
        <Row at={F("fourparts")} n="02" title="The four parts of every agent" />
        <Row at={F("workflow")} n="03" title="Workflow vs agent" />
        <Row at={F("viral")} n="04" title="The agents going viral now" />
      </List>
    </Left>) },

  // STEP 1
  { a: F("step1"), mode: "full", el: <Chapter at={F("step1")} n={1} title="What is an AI agent?" />, len: 80, tag: "01|What is an AI agent?" },
  { a: F("youknow"), mode: "full", el: (
    <Footage src="stock/typing.mp4" fps={25} frames={200} at={F("youknow")} span={F("chatbottalks") - F("youknow")}>
      <Lower at={F("typeaq")} until={F("thatsachatbot")} center>You type a question. It gives an answer.</Lower>
      <Lower at={F("thatsachatbot")} center>That's a <Hi>chatbot</Hi></Lower>
    </Footage>) },
  { a: F("chatbottalks"), mode: "full", el: (
    <Left>
      <Txt at={F("chatbottalks")} x={0} w={1920} align="center" y={380} size={120} weight={800}>A chatbot talks.</Txt>
      <Txt at={F("agentdoes")} x={0} w={1920} align="center" y={540} size={120} weight={800}><Hi>An agent does.</Hi></Txt>
    </Left>) },
  { a: F("lost"), mode: "full", el: (
    <Footage src="stock/lost_call.mp4" fps={25} frames={200} at={F("lost")} span={F("driver") - F("lost")}>
      <Lower at={F("turnleft")} until={F("thatsachatbot2")} center>A friend on the phone: “turn left… turn right…”</Lower>
      <Lower at={F("thatsachatbot2")} center>That's a <Hi>chatbot</Hi></Lower>
    </Footage>) },
  { a: F("driver"), mode: "full", el: (
    <Footage src="ai/road.mp4" fps={24} frames={121} at={F("driver")} span={F("anthropic1") - F("driver")} ai>
      <Lower at={F("driver")} until={F("roadclosed")} center>A driver picks you up</Lower>
      <Lower at={F("roadclosed")} until={F("thatsanagent")} center>Road closed? It takes another road.</Lower>
      <Lower at={F("thatsanagent")} center>That's an <Hi>agent</Hi></Lower>
    </Footage>) },
  { a: F("anthropic1"), mode: "pip", el: (
    <Left>
      <Head at={F("anthropic1")} kicker="Anthropic · Building effective agents · Dec 2024" title="How Anthropic defines it" />
      <Page src="rec/building.mp4" at={F("anthropic1")} span={F("yougivethegoal") - F("anthropic1")} url="anthropic.com/engineering/building-effective-agents" />
      <Txt at={F("describes")} x={70} y={900} w={1180} size={34} weight={600} color={INK}>“…systems where LLMs <Hi>dynamically direct their own processes and tool usage</Hi>”</Txt>
    </Left>) },
  { a: F("yougivethegoal"), mode: "face", el: <><Lower at={F("yougivethegoal")} until={F("figuresout")}>You give the goal</Lower><Lower at={F("figuresout")} until={F("step2") - 4}>The AI works out <Hi>how to get there</Hi></Lower></> },

  // STEP 2
  { a: F("step2"), mode: "full", el: <Chapter at={F("step2")} n={2} title="The four parts of an agent" />, len: 80, tag: "02|The four parts" },
  { a: F("brain"), mode: "pip", el: (
    <Left>
      <Head at={F("brain")} kicker="Every agent is made of" title="Four parts" />
      <List y={290}>
        <Row at={F("brain")} n="01" title="Brain" sub="the AI model: thinks and decides" dimAfter={F("tools")} />
        <Row at={F("tools")} n="02" title="Tools" sub="its hands" dimAfter={F("memory")} />
        <Row at={F("memory")} n="03" title="Memory" sub="what it knows and tried" dimAfter={F("loop")} />
        <Row at={F("loop")} n="04" title="The loop" sub="plan, act, check, repeat" />
      </List>
      <Feature y={800} end={F("memory")} items={[[F("searching"), "Search the web"], [F("readingafile"), "Read a file"], [F("openingabrowser"), "Open a browser"], [F("runningacommand"), "Run a command"], [F("sending"), "Send an email"]]} />
      <Feature y={800} end={F("loop")} items={[[F("whatthejob"), "What the job is"], [F("alreadytried"), "What it already tried"], [F("aboutyou"), "Things about you"]]} />
    </Left>) },
  { a: F("makesaplan"), mode: "pip", el: (
    <Left>
      <Head at={F("makesaplan")} kicker="Part 4 · the secret sauce" title="The loop" />
      <Loop at={F("makesaplan")} x={360} y={260} size={620} />
    </Left>) },
  { a: F("recap4"), mode: "pip", el: (
    <Left>
      <Head at={F("recap4")} kicker="Remember these four" title="Brain, tools, memory, loop" />
      <List y={290}>
        {["Brain", "Tools", "Memory", "The loop"].map((t, i) => <Row key={t} at={F("recap4") + i * 8} n={`0${i + 1}`} title={t} />)}
      </List>
    </Left>) },

  // STEP 3
  { a: F("step3"), mode: "full", el: <Chapter at={F("step3")} n={3} title="The loop in action" />, len: 80, tag: "03|The loop in action" },
  { a: F("illustration"), mode: "pip", el: (
    <Left>
      <Head at={F("illustration")} kicker="Illustration, not a recording" title="One task, step by step" />
      <Term x={70} y={230} w={1180} h={700} title="agent" lines={[
        [F("findthenew"), "> goal: find this week's new AI tools,", GOLD],
        [F("findthenew") + 10, "        write me a short brief", GOLD],
        [F("searchesthenews"), "search news ............ 3 pages opened"],
        [F("broken"), "open page 2 ............ link broken (404)", "#ff8a8a"],
        [F("checksthe"), "check result ........... try another source", "#8fe3b0"],
        [F("savessome"), "save notes ............. notes.md"],
        [F("readsthenotes"), "read notes ............. 1 tool has no official link", GOLD],
        [F("goesandfind"), "find official link ..... done", "#8fe3b0"],
        [F("writesthebrief"), "write brief ............ done", "#8fe3b0"],
      ]} />
    </Left>) },
  { a: F("nobodytold"), mode: "face", el: <><Lower at={F("nobodytold")} until={F("chose")}>Nobody told it those steps</Lower><Lower at={F("chose")} until={F("step4") - 4}>It <Hi>chose them itself</Hi></Lower></> },

  // STEP 4
  { a: F("step4"), mode: "full", el: <Chapter at={F("step4")} n={4} title="Workflow vs agent" />, len: 80, tag: "04|Workflow vs agent" },
  { a: F("ifthis"), mode: "face", el: <Lower at={F("ifthis")} until={F("workflowcomes") - 2}>“If this, then that”</Lower> },
  { a: F("workflowcomes"), mode: "pip", el: (
    <Left>
      <Head at={F("workflowcomes")} kicker="The difference" title="Workflow vs agent" />
      <Paths />
    </Left>) },
  { a: F("whodecides"), mode: "full", el: <Who /> },
  { a: F("ownadvice"), mode: "pip", el: (
    <Left>
      <Head at={F("ownadvice")} kicker="Anthropic · Building effective agents · Dec 2024" title="Start simple" />
      <Page src="rec/building.mp4" at={F("ownadvice")} span={F("goodtoknow") - F("ownadvice")} url="anthropic.com/engineering/building-effective-agents" />
      <Txt at={F("ownadvice") + 10} until={F("costmore")} x={70} y={900} w={1180} size={32} weight={600}>“…finding <Hi>the simplest solution possible</Hi>, and only increasing complexity when needed.”</Txt>
      <Txt at={F("costmore")} x={70} y={900} w={1180} size={32} weight={600}>“…higher costs, and the potential for <Hi>compounding errors</Hi>.”</Txt>
    </Left>) },
  { a: F("goodtoknow"), mode: "face" },

  // STEP 5
  { a: F("step5"), mode: "full", el: <Chapter at={F("step5")} n={5} title="Where agents came from" />, len: 80, tag: "05|Where agents came from" },
  { a: F("mostpeople"), mode: "face", el: <><Lower at={F("mostpeople")} until={F("theydidnt")}>Most people think agents began in 2023</Lower><Lower at={F("theydidnt")} until={F("backin") - 2}>They didn't</Lower></> },
  { a: F("backin"), mode: "pip", el: <Left><Timeline end={F("ideaisold")} shakey={shakey} />{shakey && <Note at={F("backin")} until={F("1990s")} x={70} y={640}>Photo: SRI International, CC BY-SA 3.0</Note>}</Left> },
  { a: F("ideaisold"), mode: "face", el: <><Lower at={F("ideaisold")} until={F("whatchanged")}>The idea is old</Lower><Lower at={F("whatchanged")} until={F("nowwereach") - 4}>What changed: <Hi>better models</Hi>, and better places to work</Lower></> },

  // MIDDLE HOOK
  { a: F("nowwereach"), mode: "face", tag: "" },
  { a: F("sinceseptember"), mode: "full", el: (
    <Left>
      <Txt at={F("sinceseptember")} x={0} w={1920} align="center" y={200} size={34} weight={600} color={MUTED}>Since September 2026</Txt>
      <Logos at={[F("sinceseptember") + 4, F("sinceseptember") + 12, F("sinceseptember") + 20]} items={[["openai", "OpenAI"], ["meta", "Meta"], ["anthropic", "Anthropic", "#D97757"]]} />
      <Txt at={F("alwayson")} x={0} w={1920} align="center" y={720} size={72} weight={800}>The same new idea: <Hi>always-on agents</Hi></Txt>
    </Left>) },
  { a: F("dontwait"), mode: "full", el: (
    <Footage src="ai/desk.mp4" fps={24} frames={121} at={F("dontwait")} span={F("fourthone") - F("dontwait")} ai>
      <Lower at={F("dontwait")} until={F("background")} center>They don't wait for you to type</Lower>
      <Lower at={F("background")} until={F("messageyoufirst")} center>They work in the background</Lower>
      <Lower at={F("messageyoufirst")} center>And they message you first</Lower>
    </Footage>) },
  { a: F("fourthone"), mode: "full", len: AI, el: (
    <Footage src="ai/server.mp4" fps={24} frames={121} at={F("fourthone")} ai>
      <Lower at={F("fourthone") + 4} center>Plus one you can run on your own small server</Lower>
    </Footage>) },
  { a: F("staytill"), mode: "face" },

  // STEP 6
  { a: F("step6"), mode: "full", el: <Chapter at={F("step6")} n={6} title="Meet the viral ones" />, len: 80, tag: "06|The viral agents" },
  { a: F("dots"), mode: "pip", el: (
    <Left>
      <Head at={F("dots")} kicker="OpenAI · announced 29 Sep 2026" title={<span style={{ display: "inline-flex", alignItems: "center", gap: 22 }}><Icon name="openai" size={58} />ChatGPT Dots</span>} />
      <Page src="rec/dots.mp4" at={F("dots")} span={F("connects") - F("dots")} url="openai.com/index/introducing-dots" />
      <Feature end={F("connects")} items={[[F("alwayson2"), "Always-on agents inside ChatGPT"], [F("progress"), "Keep making progress between conversations"], [F("cloudcomputer"), <>Each has its <Hi>own cloud computer and browser</Hi></>]]} />
    </Left>) },
  { a: F("connects"), mode: "pip", el: (
    <Left>
      <Head at={F("connects")} kicker="OpenAI · 2 Dec 2026" title="Now on ChatGPT Plus" />
      <Page src="rec/dots_plus.mp4" at={F("connects")} span={F("muse") - F("connects")} url="openai.com/index/bringing-dots-to-more-people-in-chatgpt" />
      <Feature items={[[F("connects"), <>Connects to apps like <Hi>Slack, Google Drive and Gmail</Hi></>], [F("plus"), "Now rolling out to ChatGPT Plus"]]} />
    </Left>) },
  { a: F("muse"), mode: "pip", el: (
    <Left>
      <Head at={F("muse")} kicker="Meta · launched 8 Sep 2026" title={<span style={{ display: "inline-flex", alignItems: "center", gap: 22 }}><Icon name="meta" size={58} />Muse</span>} />
      <Page src="rec/muse.mp4" at={F("muse")} span={F("secure") - F("muse")} url="about.fb.com/news/2026/09/introducing-muse-personal-ai-agent" />
      <Feature end={F("secure")} items={[[F("metalaunched"), "A personal agent that does the work"], [F("browsing"), "Browsing, shopping, filling forms"], [F("emails"), "Sending emails, booking travel"]]} />
    </Left>) },
  { a: F("secure"), mode: "full", el: (
    <Footage src="ai/approve.mp4" fps={24} frames={121} at={F("secure")} span={F("duet") - F("secure")} ai>
      <Lower at={F("secure")} until={F("signoff")} center>Runs on its own secure virtual machine</Lower>
      <Lower at={F("signoff")} until={F("country")} center>Asks for your <Hi>sign-off</Hi> before anything serious</Lower>
      <Lower at={F("country")} center>Availability depends on your country</Lower>
    </Footage>) },
  { a: F("duet"), mode: "pip", el: (
    <Left>
      <Head at={F("duet")} kicker="Anthropic · research preview 21 Oct 2026" title={<span style={{ display: "inline-flex", alignItems: "center", gap: 22 }}><Icon name="claude" size={58} color="#D97757" />Claude Duet</span>} />
      <Page src="rec/duet.mp4" at={F("duet")} span={F("promised") - F("duet")} url="claude.com/product/claude-duet" />
      <Feature end={F("promised")} items={[[F("researchpreview"), "A separate app: Claude as a proactive agent"], [F("morningbrief"), "Sends you a morning brief, watches your connected apps"], [F("checkswithyou"), <>Checks with you <Hi>before it acts</Hi></>], [F("waitlist"), "Waitlist, for paid Claude plans"]]} />
    </Left>) },
  { a: F("promised"), mode: "full", el: (
    <Footage src="stock/servers.mp4" fps={25} frames={200} at={F("promised")} span={F("runyourself") - F("promised")}>
      <Lower at={F("companiescloud")} until={F("opensource")} center>These three run on the companies' clouds</Lower>
      <Lower at={F("opensource")} center>Open-source agents: <Hi>you run them yourself</Hi></Lower>
    </Footage>) },
  { a: F("runyourself"), mode: "full", el: (
    <Footage src="ai/server.mp4" fps={24} frames={121} at={F("runyourself")} span={F("hermes") - F("runyourself")} ai />) },
  { a: F("hermes"), mode: "pip", el: (
    <Left>
      <Head at={F("hermes")} kicker="Nous Research · Feb 2026 · open source" title="Hermes Agent" />
      <Page src="rec/hermes.mp4" at={F("hermes")} span={F("passed") - F("hermes")} url="hermes-agent.nousresearch.com" />
      <Feature end={F("passed")} items={[[F("remembers"), "Remembers things across sessions"], [F("skills"), "Creates reusable skills"], [F("getsbetter"), <>So it <Hi>gets better the more you use it</Hi></>]]} />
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
      <Feature end={F("nextvideo1")} items={[[F("openclaw"), "Started this personal-agent wave"], [F("whatsapp"), "You talk to it through WhatsApp and Telegram"], [F("security"), <>Had <Hi>security problems</Hi> early on</>]]} />
      <Note at={F("security")} x={70} y={960}>Source: The Batch (DeepLearning.AI)</Note>
    </Left>) },
  { a: F("nextvideo1"), mode: "face", el: <Lower at={F("nextvideo1") + 4} until={F("besides") - 4} kicker="Next video">Setting up Hermes, step by step</Lower> },

  // KINDS + CHOOSE + SAFETY
  { a: F("besides"), mode: "pip", tag: "06|More kinds of agents", el: (
    <Left>
      <Head at={F("besides")} kicker="A few more kinds" title="Agents by job" />
      <List y={290}>
        <Row at={F("coding")} title="Coding" sub="Claude Code, Codex" />
        <Row at={F("research")} title="Research" sub="Deep research in ChatGPT" />
        <Row at={F("browseragents")} title="Browser" sub="ChatGPT agent, Claude computer use" />
        <Row at={F("teams")} title="Agent teams" sub="each agent has a name and a job" />
      </List>
    </Left>) },
  { a: F("howdoyouchoose"), mode: "pip", el: (
    <Left>
      <Head at={F("howdoyouchoose")} kicker="How to choose" title="Start from the job, not the tool" />
      <List y={290}>
        <Row at={F("buildingsomething")} title="Building something?" sub="a coding agent" />
        <Row at={F("needanswers")} title="Need answers?" sub="a research agent" />
        <Row at={F("repeats")} title="Repeats every day?" sub="an always-on agent" />
      </List>
    </Left>) },
  { a: F("onething"), mode: "pip", el: (
    <Left>
      <Head at={F("onething")} kicker="One thing to remember" title="Agents can make mistakes" />
      <List y={290}>
        <Row at={F("fullaccess")} title="Some get full computer access" sub="commands, files, no asking" />
        <Row at={F("pause")} title="Muse and Duet pause first" sub="a good habit to look for" />
        <Row at={F("startsmall")} title={<Hi>Start small. Check the result.</Hi>} />
      </List>
    </Left>) },

  // CTA
  { a: F("nowyouknow"), mode: "face", tag: "", el: <Lower at={F("nowyouknow")} until={F("tellme") - 4}>What an agent is · how the loop works · workflow vs agent</Lower> },
  { a: F("tellme"), mode: "pip", el: (
    <Left>
      <Head at={F("tellme")} kicker="Tell me in the comments" title="Which would you try first?" />
      <div style={{ position: "absolute", left: 70, top: 300, display: "flex", gap: 20 }}>
        {["Dots", "Muse", "Duet", "Hermes"].map((n, i) => {
          const at = F("dotsmuse") + i * 6;
          return <Txt key={n} at={at} x={i * 280} y={0} w={260} size={48} weight={700}><div style={{ border: `1px solid ${LINE}`, borderRadius: 14, padding: "22px 0", textAlign: "center", background: PANEL }}>{n}</div></Txt>;
        })}
      </div>
      <Txt at={F("boringjob")} x={70} y={520} size={48} weight={700}>And one boring job you'd hand <Hi>to an agent</Hi></Txt>
    </Left>) },
  { a: F("nextvideo2"), mode: "face", el: <><Lower at={F("nextvideo2")} until={F("subscribe")} kicker="Next video">Set up an agent with me, on screen</Lower><Lower at={F("subscribe")} until={F("ifthishelped") - 2}>Subscribe to <Hi>AI with Kalyan</Hi></Lower></> },
  { a: F("ifthishelped"), mode: "face", el: <Lower at={F("like")} until={T(DUR) - 4}>Like, and share it with that one friend</Lower> },
  { a: T(DUR), mode: "full", el: (
    <Left>
      <Txt at={T(DUR)} x={0} w={1920} align="center" y={330} size={100} weight={800}>AI with Kalyan</Txt>
      <Txt at={T(DUR) + 10} x={0} w={1920} align="center" y={480} size={54} weight={600} color={OR}>aiwithkalyan.com</Txt>
      <Txt at={T(DUR) + 20} x={0} w={1920} align="center" y={600} size={36} weight={500} color={MUTED}>Follow for part two, and tell me in the comments which agent you'd try</Txt>
    </Left>) },
];

/* insert a return to the speaker after any segment with a fixed length */
const withReturns = (segs: Seg[]) => {
  const out: Seg[] = [];
  segs.forEach((s, i) => {
    out.push(s);
    const next = segs[i + 1];
    if (s.len && next && next.a > s.a + s.len) out.push({ a: s.a + s.len, mode: "face" });
  });
  return out;
};

export const Long1: React.FC<{ shakey?: boolean }> = ({ shakey = true }) => {
  const segs = withReturns(SEGS(shakey));
  // one sound family, used only at chapter changes
  const sfx: [string, number, number][] = (["step1", "step2", "step3", "step4", "step5", "step6"] as K[]).map((k) => ["swish.wav", F(k) - 2, 0.12]);
  return (
    <AbsoluteFill style={{ background: BG }}>
      {segs.map((s, i) => {
        const end = i + 1 < segs.length ? segs[i + 1].a : L1_FRAMES;
        if (!s.el || s.mode === "face" || end <= s.a) return null;
        return (
          <Sequence key={"bg" + i} from={s.a} durationInFrames={end - s.a}>
            <Sequence from={-s.a}>{s.el}</Sequence>
          </Sequence>
        );
      })}
      <Presenter segs={segs} />
      {segs.map((s, i) => {
        const end = i + 1 < segs.length ? segs[i + 1].a : L1_FRAMES;
        if (!s.el || s.mode !== "face" || end <= s.a) return null;
        return (
          <Sequence key={"fg" + i} from={s.a} durationInFrames={end - s.a}>
            <Sequence from={-s.a}>{s.el}</Sequence>
          </Sequence>
        );
      })}
      <Tag segs={segs} />
      <Audio src={staticFile("r/l1_music.wav")} volume={(f) => interpolate(f, [0, 30, L1_FRAMES - 90, L1_FRAMES], [0, 0.07, 0.07, 0], cl)} />
      {sfx.map(([file, at, v], i) => (
        <Sequence key={"s" + i} from={Math.max(0, at)} durationInFrames={45}><Audio src={staticFile(`sfx/${file}`)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
