import React from "react";
import { AbsoluteFill, Audio, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INTER } from "./lib";
import words from "../public/r/l1_words.json";
import cutsJson from "../public/r/l1_cuts.json";
import { BG, OR, cl } from "./L1kit";

/* 9:16 Shorts cut from the long-form "What Are AI Agents?" (v5).
   - Face: the graded cut at native 1:1 size in the lower 1080px (source is 1080p, so no upscaling).
   - Card: the finished v5 frame above the face whenever v5 shows a graphic; picture-in-picture moments
     are cropped to their left side so the face is not shown twice.
   - Voice comes from the cut's own audio per segment; captions come from its word timings, with fixes
     for words the transcript got wrong. */
const FPS = 30;
const T = (s: number) => Math.round(s * FPS);
const END = 75; // end card frames
type W = { text: string; start: number; end: number; type?: string };
const WD = (words as unknown as { words: W[] }).words.filter((w) => w.type === "word");
const CUTS = (cutsJson as unknown as number[]);

export type ShortSpec = {
  segs: [number, number][];          // source (cut timeline) seconds
  title: string;                       // shown while the card is hidden
  kicker: string;
  face: [number, number][];            // source windows where v5 shows the face (hide the card)
  pip: [number, number][];             // source windows where v5 is picture-in-picture (crop card)
  fix: Record<string, string>;         // word start time (2 dp) -> displayed text ("" hides it)
  ask: string;                          // comment prompt on the end card
};

const segFrames = (s: ShortSpec) => s.segs.map(([a, b]) => T(b) - T(a));
export const shortFrames = (s: ShortSpec) => segFrames(s).reduce((x, y) => x + y, 0) + END;
const inW = (t: number, ws: [number, number][]) => ws.some(([a, b]) => t >= a && t < b);

const Seg: React.FC<{ s: ShortSpec; a: number; b: number; k: number }> = ({ s, a, b, k }) => {
  const f = useCurrentFrame();
  const t = a + f / FPS;
  const n = T(b) - T(a);
  // alternate framing on every cut (source cuts inside the segment + the segment start) so jumps read as angle changes
  const inner = CUTS.filter((c) => c > a + 0.05 && c <= t).length;
  const zoom = (k + inner) % 2 ? 1.08 : 1;
  const face = inW(t, s.face);
  // fade the card in/out over 6 frames around face windows
  const nearFace = s.face.map(([x, y]) => Math.min(Math.abs(t - x), Math.abs(t - y))).reduce((m, v) => Math.min(m, v), 99);
  const cardO = face ? 0 : interpolate(nearFace, [0, 0.2], [0, 1], cl);
  const pip = inW(t, s.pip);
  const vol = interpolate(f, [0, 2, n - 2, n], [0, 1, 1, 0], cl);
  // face crop: source 1920x1080, face centred near x=1000 -> show x 460..1540 at 1:1
  const fw = 1920 * zoom, fh = 1080 * zoom;
  const left = 540 - 1000 * zoom, top = 1080 - fh + (zoom - 1) * 380;
  // card: full 16:9 frame (1000x562), or the left 1300px of a PIP frame (820x681)
  const cw = pip ? 820 : 1000, ch = pip ? 681 : 562;
  const scale = pip ? 820 / 1300 : 1000 / 1920;
  return (
    <AbsoluteFill>
      <Audio src={staticFile("r/l1_cut.mp4")} startFrom={T(a)} volume={vol} />
      <div style={{ position: "absolute", left: 0, top: 840, width: 1080, height: 1080, overflow: "hidden" }}>
        <OffthreadVideo muted src={staticFile("r/l1_cut.mp4")} startFrom={T(a)} style={{ position: "absolute", left, top, width: fw, height: fh }} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${BG} 0%, rgba(13,14,17,0) 18%, rgba(13,14,17,0) 70%, rgba(13,14,17,0.55) 100%)` }} />
      </div>
      <div style={{ position: "absolute", left: (1080 - cw) / 2, top: 150 + (681 - ch) / 2, width: cw, height: ch, overflow: "hidden", borderRadius: 26, opacity: cardO, boxShadow: "0 20px 60px rgba(0,0,0,0.6)", border: "2px solid rgba(255,255,255,0.08)" }}>
        <OffthreadVideo muted src={staticFile("r/v5.mp4")} startFrom={T(a)} style={{ position: "absolute", left: 0, top: 0, width: 1920 * scale, height: 1080 * scale }} />
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 300, opacity: 1 - cardO, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 104, lineHeight: 1.0, letterSpacing: -3, color: "#fff", textTransform: "uppercase" }}>
        {s.title.split("|").map((l, i) => <div key={i} style={{ color: i === 1 ? OR : "#fff" }}>{l}</div>)}
      </div>
    </AbsoluteFill>
  );
};

const Captions: React.FC<{ s: ShortSpec }> = ({ s }) => {
  const f = useCurrentFrame();
  // map output frame -> source time
  let acc = 0, t = -1;
  for (const [a, b] of s.segs) { const n = T(b) - T(a); if (f < acc + n) { t = a + (f - acc) / FPS; break; } acc += n; }
  if (t < 0) return null;
  const list = s.segs.flatMap(([a, b]) => WD.filter((w) => w.start >= a - 0.02 && w.start < b - 0.02))
    .map((w) => ({ ...w, show: s.fix[w.start.toFixed(2)] ?? w.text })).filter((w) => w.show !== "");
  // group into chunks of up to 3 words, breaking after punctuation
  const chunks: (typeof list)[] = []; let cur: typeof list = [];
  for (const w of list) {
    const len = cur.reduce((n, x) => n + x.show.length + 1, 0) + w.show.length;
    if (cur.length && len > 16) { chunks.push(cur); cur = []; }
    cur.push(w); if (cur.length === 3 || /[.,?!]$/.test(w.show)) { chunks.push(cur); cur = []; }
  }
  if (cur.length) chunks.push(cur);
  const c = chunks.find((ch, i) => t >= ch[0].start - 0.05 && (i === chunks.length - 1 || t < chunks[i + 1][0].start - 0.05));
  if (!c) return null;
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: 1500, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 76, lineHeight: 1.1, letterSpacing: -1.5, textTransform: "uppercase", textShadow: "0 4px 24px rgba(0,0,0,0.9), 0 0 4px rgba(0,0,0,0.9)" }}>
      {c.map((w, i) => { const on = t >= w.start - 0.03; const cur = on && (i === c.length - 1 || t < c[i + 1].start - 0.03); return <span key={i} style={{ color: cur ? OR : on ? "#fff" : "rgba(255,255,255,0.55)", marginRight: 18 }}>{w.show.replace(/[.,]$/, "")}</span>; })}
    </div>
  );
};

const EndCard: React.FC<{ s: ShortSpec }> = ({ s }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 8], [0, 1], cl);
  const y = (d: number) => interpolate(f, [d, d + 10], [30, 0], cl);
  return (
    <AbsoluteFill style={{ background: BG, opacity: o, fontFamily: INTER, color: "#fff", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 80 }}>
      <div style={{ transform: `translateY(${y(0)}px)`, fontSize: 40, fontWeight: 800, letterSpacing: 3, color: OR, textTransform: "uppercase" }}>Full video on YouTube</div>
      <div style={{ transform: `translateY(${y(3)}px)`, fontSize: 92, fontWeight: 900, letterSpacing: -2.5, lineHeight: 1.02, marginTop: 18 }}>What are AI agents?</div>
      <div style={{ transform: `translateY(${y(6)}px)`, fontSize: 44, fontWeight: 700, color: "#c9ccd2", marginTop: 26 }}>AI with Kalyan</div>
      <div style={{ transform: `translateY(${y(12)}px)`, marginTop: 90, fontSize: 52, fontWeight: 800, lineHeight: 1.2 }}>{s.ask}</div>
      <div style={{ transform: `translateY(${y(16)}px)`, marginTop: 70, fontSize: 42, fontWeight: 700, color: "#c9ccd2" }}>Follow <span style={{ color: "#fff" }}>@ai_with_kalyan</span></div>
      <div style={{ transform: `translateY(${y(18)}px)`, marginTop: 14, fontSize: 42, fontWeight: 700, color: OR }}>aiwithkalyan.com</div>
    </AbsoluteFill>
  );
};

export const ShortL1: React.FC<{ s: ShortSpec }> = ({ s }) => {
  const f = useCurrentFrame();
  const total = shortFrames(s);
  const segs = segFrames(s);
  let acc = 0;
  return (
    <AbsoluteFill style={{ background: BG }}>
      {s.segs.map(([a, b], k) => { const from = acc; acc += segs[k]; return <Sequence key={k} from={from} durationInFrames={segs[k]}><Seg s={s} a={a} b={b} k={k} /></Sequence>; })}
      <div style={{ position: "absolute", top: 70, left: 0, right: 0, textAlign: "center" }}>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, letterSpacing: 3, color: BG, background: OR, padding: "8px 18px", borderRadius: 8, textTransform: "uppercase" }}>{s.kicker}</span>
      </div>
      <Captions s={s} />
      <Sequence from={total - END}><EndCard s={s} /></Sequence>
      <Audio src={staticFile("r/music.m4a")} volume={interpolate(f, [0, 15, total - 30, total], [0, 0.07, 0.07, 0], cl)} />
    </AbsoluteFill>
  );
};

export const SHORTS: Record<string, ShortSpec> = {
  chatbot: {
    segs: [[64.62, 92.9]],
    title: "Chatbot|vs agent",
    kicker: "What is an AI agent?",
    face: [],
    pip: [[82.5, 89.4]],
    fix: { "81.56": "Anthropic,", "73.64": "" , "72.84": "turn", "73.30": "left,", "73.94": "right." },
    ask: "Chatbot or agent: which do you use more? Comment below",
  },
  parts: {
    segs: [[96.0, 96.72], [97.84, 99.32], [100.95, 115.47], [116.03, 144.25]],
    title: "Every AI agent|has 4 parts",
    kicker: "How AI agents work",
    face: [[95.9, 100.5]],
    pip: [],
    fix: { "96.28": "agent", "101.82": "is", "133.04": "the", "133.24": "result", "135.02": "and", "135.42": "", "135.86": "", "136.06": "repeats" },
    ask: "Which part surprised you? Comment below",
  },
  viral: {
    segs: [[281.7, 286.3], [290.3, 296.3], [304.45, 313.5], [323.44, 333.65], [336.33, 342.1], [342.2, 345.95], [346.17, 348.8], [348.92, 351.66], [354.62, 359.95], [360.05, 363.24]],
    title: "Agents that|text you first",
    kicker: "The AI agents going viral",
    face: [],
    pip: [[304.5, 334.8], [346.2, 364]],
    fix: { "284.72": "launched", "304.84": "Dots", "323.48": "Second,", "323.82": "Muse", "312.92": "conversations.", "356.52": "keeps", "357.84": "apps,", "354.68": "It" },
    ask: "Which one would you try first? Comment below",
  },
};
