import React from "react";
import { AbsoluteFill, Audio, Easing, Freeze, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INTER, MONO, SERIF } from "./lib";
import wordsJson from "../public/r/l2_words.json";
import cutsJson from "../public/r/l2_cuts.json";

/* Long-form 2: "OpenAI Skydive" (16:9).
   Dark cinematic intro + demos, light Canvas Board explainers, talking head with punch-ins in between.
   The a-roll (frame-accurate cut, 29.97 CFR) is played in three pieces so a 0.9 s beat can sit before the
   "Skydive" reveal and 4.8 s of the real Steve & Danny clip can play with its own sound. Every graphic is
   keyed to a spoken phrase in the cut's word timings. */

export const FPS = 30000 / 1001;
const GAP_AT = 451, GAP = 27; // a-roll frame where "Skydive" starts; silent beat before it
const INS_AT = 12250, INS = 144; // a-roll frame after "export."; real clip length
const SD_IN = 69.55; // "Let's raise Steve's audio by 2." in sd.mp4
const AROLL = 14281;
const TLF = (src: number) => src + (src >= GAP_AT ? GAP : 0) + (src >= INS_AT ? INS : 0);
const T = (s: number) => TLF(Math.round(s * FPS));
const VOICE_END = TLF(AROLL);
const ENDF = Math.round(8 * FPS);
export const L2_FRAMES = VOICE_END + ENDF;
const sec = (n: number) => Math.round(n * FPS);

/* ---------- words and cues ---------- */
type WW = { w: string; s: number; e: number };
const NUM: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", ten: "10" };
const norm = (x: string) => { const t = x.toLowerCase().replace(/[^a-z0-9]/g, ""); return NUM[t] ?? t; };
const WD = (wordsJson as unknown as { words: WW[] }).words.map((w) => ({ t: norm(w.w), s: w.s, e: w.e, raw: w.w })).filter((w) => w.t);
const q = (phrase: string, near: number) => {
  const p = phrase.split(/\s+/).map(norm).filter(Boolean);
  for (let i = 0; i < WD.length; i++) {
    if (WD[i].s < near - 6) continue;
    if (p.every((x, j) => WD[i + j] && WD[i + j].t === x)) return T(WD[i].s);
  }
  throw new Error(`cue not found near ${near}s: "${phrase}"`);
};
/* frame of the n-th word after a cue frame */
const nth = (f: number, n: number) => { const i = WD.findIndex((w) => T(w.s) >= f - 1); return T(WD[Math.min(WD.length - 1, i + n)].s); };
const endOf = (f: number, n: number) => { const i = WD.findIndex((w) => T(w.s) >= f - 1); return T(WD[Math.min(WD.length - 1, i + n)].e); };
const speaking = (f: number) => WD.some((w) => f >= T(w.s) && f <= T(w.e));

const C = {
  imagine: 0, laptop: q("laptop", 1.4), mouse: q("the mouse starts", 3.4), opens: q("it opens", 5.2), types: q("it types", 6.3), clicks: q("it clicks", 7.0),
  draws: q("it even draws", 7.6), nokeyboard: q("no keyboard", 8.6), nomouse: q("no mouse", 9.4), voice: q("just your voice", 10.0), movie: q("thats not a movie", 11.0),
  openai: q("openai just launched", 12.3), called: q("and its called", 14.0), sky: GAP_AT + GAP,
  now: q("so now ai using", 16.0), notnew: q("is not new", 18.0), slow: q("painfully slow", 21.8), shot1: q("it takes a screenshot", 23.0), think: q("think click", 24.3),
  shot2: q("take another screenshot", 25.2), thinks: q("again it thinks", 26.5), finger: q("like watching someone", 27.6), butnow: q("but now openai", 29.8), ten: q("10 times faster", 32.5),
  demo1: q("and in the live demo", 34.0), swiss1: q("proper swiss", 37.6), never: q("never used illustrator", 41.5), realdeal: q("so is this the real deal", 43.5), shiny: q("shiny demo", 46.2), findout: q("lets find out", 47.0),
  agenda: q("so here is what you will get", 48.1), a1: q("whats skydive actually", 51.3), a2: q("the best movements", 52.9), a3: q("why is it so fast", 55.3), a4: q("whether it is safe", 56.9), a5: q("who can use it today", 59.4),
  a6: q("and five prompts", 62.1), stay: q("and stay till the end", 64.8), nothing: q("nothing to do with speed", 68.6),
  ch1: q("so first things first", 72.3), newmode: q("is a new mode", 74.7), button: q("you press one button", 78.3), see: q("see your screen", 80.1), move: q("move the mouse", 81.1), clk: q("click type and open", 82.0),
  talk: q("you can talk to it", 84.5), sw: q("can switch between", 86.8), interrupt: q("you can interrupt it", 90.5), wrong: q("if it is going the wrong way", 91.8), no: q("just say no", 93.4), other: q("the other one", 95.7), changes: q("and it changes direction", 96.7),
  ch2: q("so first they opened", 98.3), g2048: q("2048", 100.1), moves: q("called out a few moves", 101.5), playit: q("play it yourself", 103.9), gofast: q("go as fast", 104.8), own: q("playing on its own", 107.5),
  gmail: q("then they went to gmail", 108.9), andrew: q("draft a new email", 110.9), subject: q("make the subject", 112.6), haiku: q("add a haiku", 114.1), underline: q("then underline every", 115.6), font: q("make each paragraph", 117.8),
  detail: q("and here is the detail", 120.0), send: q("press send", 123.3), stopped: q("it just stopped", 124.0), confirm: q("confirm before sending", 126.6),
  fun: q("then the fun one", 127.8), illus: q("opened illustrator", 129.7), square: q("new square document", 131.7), school: q("you see in a school", 134.7), ideas: q("show me ideas", 137.0), swiss2: q("swiss railway clock", 139.2),
  wrote: q("it wrote ideas", 140.2), built: q("built each one", 142.4), tick: q("ticked them off", 144.4), point: q("thats the real point", 146.0), software: q("need to know the software", 147.7), want: q("what you want", 150.6),
  ch3: q("so how is it this fast", 151.8), three: q("explained three pieces", 153.7), n1: q("number 1 is speed", 155.2), model: q("the model the network", 158.3), n2: q("so number 2 is", 162.3), voicegoes: q("your voice goes straight", 164.8),
  nottext: q("not converted to text", 167.7), n3: q("number 3 is it watches", 169.6), notone: q("not one screenshot", 172.8), looking: q("its looking listening", 174.9),
  numbers: q("and the numbers from", 178.7), x17: q("17 times", 186.7), x26: q("26 times", 190.0), str300: q("in the stream they said the", 192.5), c300: q("300 times a minute", 195.8),
  osworld: q("called os world", 199.8), dropped: q("dropped from around 11", 202.0), two: q("to around 2 minutes", 203.8), accuracy: q("similar accuracy", 205.3), human: q("a typical human", 206.6),
  mid: q("okay so far", 210.0), would: q("would you let an ai", 214.3), mic: q("listen to your mic", 216.4), catch: q("one catch", 218.1), rightafter: q("and right after that", 222.5), noteveryone: q("its not everyone", 226.0),
  ch4: q("on safety openai says", 227.4), checker: q("fast checker", 229.7), risky: q("if something looks risky", 233.9), slower: q("a second slower system", 235.6), goes: q("before the action goes through", 238.3),
  pause: q("before things like sending", 240.0), seconds: q("it pauses for a few", 243.5), mousemove: q("the moment you move", 246.1), control: q("control back", 248.3), stop: q("press the stop button", 250.5), esc: q("escape twice", 252.8),
  catch2: q("the catch is the", 253.9), notsaved: q("not saved", 258.9), flags: q("if a safety check", 259.8), transcript: q("a transcript of what", 263.2), summary: q("a text summary", 265.0), record: q("a record of what", 267.6),
  train: q("they dont train", 271.0), advice: q("my advice is simple", 273.7), banking: q("close your banking", 274.9),
  ch5: q("so who can use it and", 278.3), mac: q("its only on mac", 281.6), windows: q("windows is coming", 282.8), nodate: q("no date yet", 284.2), pro: q("available for chat gpt pro", 285.4), europe: q("except in europe", 287.4),
  business: q("for business premium", 290.5), australia: q("australia india", 294.1), limits: q("normal chat gpt limits", 298.6), p100: q("pro 100 plan", 300.6), h5: q("around five hours", 304.0), p500: q("pro 500 plan", 306.4),
  h25: q("around 25 hours", 309.1), fastest: q("only plan with the fastest", 312.0), plus: q("plus and business standard", 315.2), holidays: q("over the holidays", 319.6), notout: q("details are not out", 321.0),
  start: q("to start update", 322.5), icon: q("new icon in", 327.0), bottomleft: q("bottom left corner", 328.0), clickit: q("click it and skydive", 330.2),
  ch6: q("okay so now you have got", 332.8), fivep: q("five prompts", 335.3), shotpart: q("screenshot this part", 337.1), p1: q("so number 1 is open", 338.2), p2: q("number 2 is open gmail", 344.4), p3: q("and number 3 is", 351.5),
  p4: q("and number four is", 357.8), p5: q("and the number 5 is", 366.1), pattern: q("you see the pattern", 371.6), cleartask: q("clear task", 372.9), sends: q("and for anything that sends", 375.6), stopwait: q("tell it to stop", 378.5),
  ch7: q("now the part i promised", 380.5), ryan: q("skydive ryan shared", 383.2), pain: q("started getting serious", 386.7), impossible: q("close to impossible", 392.9), tools: q("building accessibility tools", 395.7),
  video: q("then they played a video", 397.6), premiere: q("premiere pro only", 402.2), cut: q("cut here zoom", 404.3), zoom: q("zoom in on danny", 405.1), raise: q("raise steves audio", 406.4), exp: q("export", 408.1),
  cantuse: q("for someone who cant", 408.8), notcool: q("not a cool demo", 411.4), workback: q("their work coming back", 412.9),
  ch8: q("so is skydive a game", 414.3), jarvis: q("from what openai showed", 416.5), but: q("but its only for mac", 421.7), costs: q("it costs at least", 423.7), asfast: q("it only has fast", 426.3), notpro: q("if youre not on", 429.3), holiday: q("wait for that holiday", 430.8),
  cta: q("if this saved you", 433.9), like: q("hit like", 437.2), share: q("share it with one", 438.0), comments: q("now tell me in the", 441.3), pick: q("ill pick the best", 445.9),
  agent: q("skydive is just an ai agent", 449.1), whatis: q("what even is an", 451.1), chatbots: q("different from normal chatbots", 453.8), everyapp: q("showing up in every", 456.7), next: q("thats exactly what my next", 459.2),
  breakdown: q("ill break down", 462.4), lost: q("never feel lost", 467.8), subscribe: q("subscribe to ai with", 472.5), bell: q("bell icon", 474.6), seeyou: q("see you in the next", 475.2),
};
type K = keyof typeof C;

/* ---------- motion language ---------- */
const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const EASE = Easing.bezier(0.3, 0, 0.1, 1);
const SPRING = Easing.bezier(0.2, 1.5, 0.4, 1);
const fade = (f: number, at: number, d = 10) => interpolate(f - at, [0, d], [0, 1], { ...cl, easing: EASE });
const pop = (f: number, at: number, d = 10) => interpolate(f - at, [0, d], [0, 1], { ...cl, easing: SPRING });
const vis = (f: number, at: number, until?: number, d = 8) => (f < at ? 0 : Math.min(fade(f, at, d), until === undefined ? 1 : 1 - fade(f, until - d, d)));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/* ---------- palette ---------- */
const D = { bg: "#06070B", panel: "#11131A", line: "#262A36", ink: "#F5F7FB", mut: "#8A93A6", cyan: "#6CCFE6", blue: "#3D8BFF", vio: "#A98BFF", warm: "#FFB36B", red: "#FF5A5F", green: "#38D996" };
const L = { bg: "#F7F8FC", card: "#FFFFFF", ink: "#12151D", mut: "#6B7385", line: "#E3E6EF", blue: "#2F6BFF", red: "#E5484D", green: "#16A974", gold: "#E9A23B", vio: "#7C5CFF" };

/* ---------- icons (line) ---------- */
const ICN: Record<string, React.ReactNode> = {
  eye: <><path d="M4 24s7-12 20-12 20 12 20 12-7 12-20 12S4 24 4 24z" /><circle cx="24" cy="24" r="6" /></>,
  mic: <><rect x="18" y="6" width="12" height="22" rx="6" /><path d="M11 22a13 13 0 0 0 26 0M24 35v7M17 42h14" /></>,
  mouse: <><rect x="14" y="6" width="20" height="36" rx="10" /><path d="M24 6v10" /></>,
  key: <><rect x="4" y="12" width="40" height="24" rx="4" /><path d="M10 19h2M16 19h2M22 19h2M28 19h2M34 19h4M10 25h2M16 25h2M22 25h2M28 25h2M34 25h4M14 31h20" /></>,
  cursor: <><path d="M12 6l24 18-11 2 6 12-5 2-6-12-8 7z" /></>,
  type: <><path d="M10 12h28M24 12v26M18 38h12" /></>,
  app: <><rect x="6" y="6" width="15" height="15" rx="3" /><rect x="27" y="6" width="15" height="15" rx="3" /><rect x="6" y="27" width="15" height="15" rx="3" /><rect x="27" y="27" width="15" height="15" rx="3" /></>,
  screen: <><rect x="4" y="8" width="40" height="26" rx="3" /><path d="M16 42h16M24 34v8" /></>,
  bolt: <><path d="M27 4L10 27h12l-3 17 17-24H24z" /></>,
  net: <><circle cx="24" cy="24" r="17" /><path d="M7 24h34M24 7c7 7 7 27 0 34M24 7c-7 7-7 27 0 34" /></>,
  brain: <><path d="M24 8a8 8 0 0 0-8 8v1a7 7 0 0 0-4 12 7 7 0 0 0 5 11 8 8 0 0 0 7 4z" /><path d="M24 8a8 8 0 0 1 8 8v1a7 7 0 0 1 4 12 7 7 0 0 1-5 11 8 8 0 0 1-7 4z" /><path d="M24 8v36" /></>,
  film: <><rect x="6" y="8" width="36" height="32" rx="3" /><path d="M14 8v32M34 8v32M6 16h8M6 24h8M6 32h8M34 16h8M34 24h8M34 32h8" /></>,
  shield: <><path d="M24 4l16 6v12c0 11-7 18-16 22C15 40 8 33 8 22V10z" /><path d="M17 24l5 5 9-10" /></>,
  search: <><circle cx="21" cy="21" r="11" /><path d="M29 29l10 10" /></>,
  pause: <><circle cx="24" cy="24" r="18" /><path d="M20 16v16M28 16v16" /></>,
  stop: <><rect x="10" y="10" width="28" height="28" rx="5" /></>,
  lock: <><rect x="10" y="20" width="28" height="22" rx="4" /><path d="M16 20v-6a8 8 0 0 1 16 0v6" /></>,
  doc: <><path d="M14 6h14l8 8v28H14z" /><path d="M28 6v8h8M19 24h12M19 31h12" /></>,
  list: <><path d="M18 12h22M18 24h22M18 36h22" /><circle cx="9" cy="12" r="2" /><circle cx="9" cy="24" r="2" /><circle cx="9" cy="36" r="2" /></>,
  bank: <><path d="M6 18L24 8l18 10M10 20v16M19 20v16M29 20v16M38 20v16M6 40h36" /></>,
  apple: <><path d="M30 8c-3 0-5 3-5 5 3 0 5-2 5-5z" /><path d="M24 16c-2-2-6-3-9-1-5 3-5 12-1 19 2 3 4 6 7 5 2-1 2-1 3-1s1 0 3 1c3 1 5-2 7-5 1-2 2-4 2-5-4-2-5-8-1-11-2-2-5-3-8-2-1 0-2 1-3 1z" /></>,
  win: <><path d="M6 10l15-2v15H6zM24 7l18-3v19H24zM6 26h15v15L6 39zM24 26h18v19l-18-3z" /></>,
  gift: <><rect x="6" y="18" width="36" height="24" rx="2" /><path d="M4 12h40v8H4zM24 12v30M24 12c-4-8-14-6-10 0M24 12c4-8 14-6 10 0" /></>,
  check: <><path d="M8 25l10 10 22-22" /></>,
  x: <><path d="M12 12l24 24M36 12L12 36" /></>,
  clock: <><circle cx="24" cy="24" r="18" /><path d="M24 13v11l8 5" /></>,
  heart: <><path d="M24 40S6 29 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 12-18 23-18 23z" /></>,
  folder: <><path d="M4 12h14l4 5h22v23H4z" /></>,
  mail: <><rect x="6" y="12" width="36" height="24" rx="3" /><path d="M6 14l18 12 18-12" /></>,
  image: <><rect x="6" y="8" width="36" height="32" rx="3" /><circle cx="17" cy="19" r="4" /><path d="M6 34l12-11 9 8 6-5 9 8" /></>,
  chart: <><circle cx="24" cy="24" r="17" /><path d="M24 7v17h17" /></>,
  note: <><rect x="10" y="6" width="28" height="36" rx="3" /><path d="M16 16h16M16 24h16M16 32h10" /></>,
  globe: <><circle cx="24" cy="24" r="16" /><path d="M8 24h32M24 8c6 6 6 26 0 32M24 8c-6 6-6 26 0 32" /></>,
  wave: <><path d="M6 24h4M14 16v16M20 10v28M26 18v12M32 12v24M38 20v8M42 24h2" /></>,
  arrow: <><path d="M6 24h34M30 14l10 10-10 10" /></>,
  bell: <><path d="M12 34V22a12 12 0 0 1 24 0v12l4 4H8z" /><path d="M20 42a4 4 0 0 0 8 0" /></>,
  thumb: <><path d="M16 22l8-14c3 0 5 2 4 6l-2 6h12c2 0 4 2 3 5l-4 13c-1 2-2 3-4 3H16zM6 22h10v20H6z" /></>,
  share: <><circle cx="36" cy="10" r="5" /><circle cx="12" cy="24" r="5" /><circle cx="36" cy="38" r="5" /><path d="M16 22l16-9M16 26l16 9" /></>,
  chat: <><path d="M6 10h36v24H20l-8 8v-8H6z" /></>,
  robot: <><rect x="10" y="14" width="28" height="22" rx="5" /><circle cx="19" cy="25" r="3" /><circle cx="29" cy="25" r="3" /><path d="M24 6v8M16 40h16" /></>,
  sparkle: <><path d="M24 4l4 14 14 6-14 6-4 14-4-14-14-6 14-6z" /></>,
  trash: <><path d="M8 12h32M18 12V7h12v5M12 12l2 30h20l2-30M20 19v16M28 19v16" /></>,
  snow: <><path d="M24 4v40M7 14l34 20M41 14L7 34M18 8l6 5 6-5M18 40l6-5 6 5" /></>,
};
const Ic: React.FC<{ n: string; s?: number; c?: string; w?: number }> = ({ n, s = 48, c = "currentColor", w = 3.2 }) => (
  <svg viewBox="0 0 48 48" width={s} height={s} style={{ display: "block", flex: "none" }} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{ICN[n]}</svg>
);

/* ---------- a-roll (three pieces) ---------- */
const CUT = "r/l2_cut.mp4";
const MATTE = "r/l2_matte.webm";
const ARoll: React.FC<{ style: React.CSSProperties; matte?: boolean }> = ({ style, matte }) => {
  const src = staticFile(matte ? MATTE : CUT);
  const V = (p: { startFrom?: number }) => <OffthreadVideo muted transparent={matte} src={src} style={style} {...p} />;
  return (
    <>
      <Sequence from={0} durationInFrames={GAP_AT} layout="none"><V /></Sequence>
      <Sequence from={GAP_AT + GAP} durationInFrames={INS_AT - GAP_AT} layout="none"><V startFrom={GAP_AT} /></Sequence>
      <Sequence from={INS_AT + GAP + INS} durationInFrames={AROLL - INS_AT} layout="none"><V startFrom={INS_AT} /></Sequence>
    </>
  );
};
const Voice: React.FC = () => (
  <>
    <Sequence from={0} durationInFrames={GAP_AT}><Audio src={staticFile(CUT)} /></Sequence>
    <Sequence from={GAP_AT + GAP} durationInFrames={INS_AT - GAP_AT}><Audio startFrom={GAP_AT} src={staticFile(CUT)} /></Sequence>
    <Sequence from={INS_AT + GAP + INS} durationInFrames={AROLL - INS_AT}><Audio startFrom={INS_AT} src={staticFile(CUT)} /></Sequence>
  </>
);

/* ---------- presenter ---------- */
type Mode = "face" | "side" | "full";
type Seg = { a: number; mode: Mode; el?: React.ReactNode; zoom?: number; theme?: "dark" | "light" };
const FX = 980, FY = 360;
const SIDE = { x: 1196, y: 118, w: 660, h: 844 };
const SS = 0.92;
const rectOf = (m: Mode, z = 1) => (m === "side"
  ? { x: SIDE.x, y: SIDE.y, w: SIDE.w, h: SIDE.h, r: 30, s: SS, vx: SIDE.w / 2 - FX * SS, vy: SIDE.h * 0.38 - FY * SS }
  : { x: 0, y: 0, w: 1920, h: 1080, r: 0, s: z, vx: FX - FX * z, vy: FY - FY * z });
const CUTS: number[] = (cutsJson as unknown as number[]).map((c) => TLF(c));
const segAt = (segs: Seg[], f: number) => { let i = 0; while (i + 1 < segs.length && segs[i + 1].a <= f) i++; return i; };
let SEGS_ALL: Seg[] = [];
/* where the presenter's picture is at frame f (shared by the presenter and its cut-out) */
const geom = (segs: Seg[], f: number) => {
  const i = segAt(segs, f);
  const s = segs[i], ps = i > 0 ? segs[i - 1] : s;
  if (s.mode === "full") return null;
  const cur = rectOf(s.mode, s.zoom ?? 1), prev = ps.mode === "full" ? cur : rectOf(ps.mode, ps.zoom ?? 1);
  const p = ps.mode === "full" ? 1 : interpolate(f, [s.a, s.a + 14], [0, 1], { ...cl, easing: EASE });
  const inP = ps.mode === "full" ? fade(f, s.a, 8) : 1;
  const L0 = (k: keyof typeof cur) => prev[k] + (cur[k] - prev[k]) * p;
  /* energetic punch-ins: alternate framing on each jump cut so the cut reads as a camera change */
  let k = 0;
  while (k < CUTS.length && CUTS[k] <= f) k++;
  const zf = s.mode === "face" ? (k % 2 ? 1.1 : 1) : 1;
  const sc = L0("s") * zf;
  const vx = L0("vx") - FX * L0("s") * (zf - 1), vy = L0("vy") - FY * L0("s") * (zf - 1);
  return { s, p, inP, x: L0("x"), y: L0("y"), w: L0("w"), h: L0("h"), r: L0("r"), sc, vx, vy };
};

const Presenter: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const f = useCurrentFrame();
  const g = geom(segs, f);
  if (!g) return null;
  const boxed = g.s.mode === "side" || g.p < 1;
  const light = g.s.theme === "light";
  return (
    <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, overflow: "hidden", opacity: g.inP, transform: `scale(${0.97 + 0.03 * g.inP})`,
      border: boxed ? (light ? "6px solid #fff" : "2px solid rgba(255,255,255,0.18)") : "none", boxShadow: boxed ? (light ? "0 30px 70px rgba(30,40,80,0.22)" : "0 30px 80px rgba(0,0,0,0.6)") : "none", background: "#000" }}>
      <ARoll style={{ position: "absolute", left: g.vx, top: g.vy, width: 1920 * g.sc, height: 1080 * g.sc }} />
    </div>
  );
};
/* the presenter cut out (person only), drawn exactly over the presenter: words placed before it sit behind his head */
const Cutout: React.FC = () => {
  const f = useCurrentFrame();
  const g = geom(SEGS_ALL, f);
  if (!g || g.s.mode !== "face") return null;
  return (
    <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, overflow: "hidden", opacity: g.inP, transform: `scale(${0.97 + 0.03 * g.inP})` }}>
      <ARoll matte style={{ position: "absolute", left: g.vx, top: g.vy, width: 1920 * g.sc, height: 1080 * g.sc }} />
    </div>
  );
};
/* big words that sit behind his head (face segments only; used sparingly) */
const Behind: React.FC<{ at: number; n: number; until?: number; y?: number; size?: number; hi?: number[]; hc?: string; text?: string[] }> = ({ at, n, until, y = 110, size = 230, hi = [], hc = D.cyan, text }) => (
  <><KW at={at} n={n} until={until} y={y} size={size} hi={hi} hc={hc} text={text} /><Cutout /></>
);

/* ---------- backgrounds ---------- */
const Dark: React.FC<{ tint?: string; grid?: boolean }> = ({ tint = "#10203a", grid = true }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: D.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at ${35 + Math.sin(f / 80) * 8}% ${42 + Math.cos(f / 95) * 8}%, ${tint} 0%, ${D.bg} 70%)` }} />
      {grid && <AbsoluteFill style={{ opacity: 0.35, backgroundImage: `linear-gradient(${D.line}66 1px, transparent 1px), linear-gradient(90deg, ${D.line}66 1px, transparent 1px)`, backgroundSize: "64px 64px", backgroundPosition: `0 ${f * 0.3}px`, maskImage: "radial-gradient(1000px 640px at 45% 45%, black, transparent)" }} />}
    </AbsoluteFill>
  );
};
const Board: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: L.bg }}>
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(#C9CEDD 1.6px, transparent 1.6px)", backgroundSize: "34px 34px", backgroundPosition: `${-f * 0.25}px 0px`, opacity: 0.75 }} />
      <AbsoluteFill style={{ background: "radial-gradient(900px 600px at 30% 40%, rgba(47,107,255,0.07), transparent 70%)" }} />
    </AbsoluteFill>
  );
};

/* ---------- text pieces ---------- */
const Pop: React.FC<{ at: number; until?: number; x: number; y: number; w?: number; from?: "up" | "left" | "right" | "scale"; children: React.ReactNode; style?: React.CSSProperties; rot?: number }> = ({ at, until, x, y, w, from = "up", children, style, rot = 0 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  const p = pop(f, at, 12);
  const tr = from === "up" ? `translateY(${(1 - p) * 40}px)` : from === "left" ? `translateX(${(1 - p) * -80}px)` : from === "right" ? `translateX(${(1 - p) * 80}px)` : `scale(${0.6 + 0.4 * p})`;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, transform: `${tr} rotate(${rot}deg)`, ...style }}>{children}</div>;
};
const Hi: React.FC<{ children: React.ReactNode; c?: string }> = ({ children, c = D.cyan }) => <span style={{ color: c }}>{children}</span>;

/* key-word captions: each word lands on its own spoken time */
const KW: React.FC<{ at: number; n: number; y?: number; x?: number; w?: number; size?: number; until?: number; hi?: number[]; text?: string[]; color?: string; hc?: string; align?: "left" | "center" }> = ({ at, n, y = 820, x = 0, w = 1920, size = 92, until, hi = [], text, color = "#fff", hc = D.cyan, align = "center" }) => {
  const f = useCurrentFrame();
  const i0 = WD.findIndex((q2) => T(q2.s) >= at - 1);
  const ws = WD.slice(i0, i0 + n);
  const out = until === undefined ? 1 : 1 - fade(f, until - 6, 6);
  if (f < T(ws[0].s) - 1 || out <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, opacity: out, fontFamily: INTER, fontWeight: 900, fontSize: size, lineHeight: 1.04, letterSpacing: -size / 26, textTransform: "uppercase" }}>
      {ws.map((wd, j) => {
        const a = T(wd.s) - 1;
        const p = pop(f, a, 8);
        return <span key={j} style={{ display: "inline-block", marginRight: size * 0.24, opacity: f < a ? 0 : Math.min(1, p * 1.6), transform: `translateY(${(1 - p) * size * 0.35}px) scale(${0.86 + 0.14 * p})`, color: hi.includes(j) ? hc : color, textShadow: "0 6px 40px rgba(0,0,0,0.75), 0 2px 6px rgba(0,0,0,0.5)" }}>{text?.[j] ?? wd.raw.replace(/[.,?!]$/, "")}</span>;
      })}
    </div>
  );
};
/* a word chip that sits beside the face (left side over the plant, or right over the wall) */
const Side: React.FC<{ at: number; until?: number; side?: "l" | "r"; y?: number; icon?: string; kicker?: string; children: React.ReactNode; color?: string }> = ({ at, until, side = "l", y = 330, icon, kicker, children, color = D.cyan }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  const p = pop(f, at, 12);
  return (
    <div style={{ position: "absolute", top: y, left: side === "l" ? 90 : undefined, right: side === "r" ? 90 : undefined, width: 520, opacity: o, transform: `translateX(${(1 - p) * (side === "l" ? -60 : 60)}px) scale(${0.9 + 0.1 * p})`, transformOrigin: side === "l" ? "0 50%" : "100% 50%" }}>
      <div style={{ background: "rgba(10,12,18,0.78)", backdropFilter: "blur(8px)", border: `2px solid ${color}55`, borderRadius: 26, padding: "26px 30px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}>
        {kicker && <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 22, letterSpacing: 3, color, textTransform: "uppercase", marginBottom: 10 }}>{kicker}</div>}
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontFamily: INTER, fontWeight: 900, fontSize: 50, letterSpacing: -1.4, lineHeight: 1.05, color: "#fff" }}>
          {icon && <div style={{ width: 84, height: 84, borderRadius: 20, background: `${color}22`, display: "grid", placeItems: "center", flex: "none" }}><Ic n={icon} s={54} c={color} /></div>}
          <div>{children}</div>
        </div>
      </div>
    </div>
  );
};
const Src: React.FC<{ at: number; children: React.ReactNode; dark?: boolean; until?: number }> = ({ at, children, dark = true, until }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  return o > 0 ? <div style={{ position: "absolute", left: 56, bottom: 34, opacity: o * 0.9, fontFamily: INTER, fontWeight: 600, fontSize: 21, color: dark ? "#C7CCD6" : L.mut, letterSpacing: 0.2, textShadow: dark ? "0 1px 8px rgba(0,0,0,0.8)" : "none" }}>{children}</div> : null;
};
const Tag: React.FC<{ at: number; children: React.ReactNode; until?: number; x?: number; y?: number }> = ({ at, children, until, x = 56, y = 52 }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  return o > 0 ? <div style={{ position: "absolute", left: x, top: y, opacity: o, fontFamily: INTER, fontWeight: 800, fontSize: 22, letterSpacing: 2.2, textTransform: "uppercase", color: "#0B0D12", background: D.cyan, padding: "7px 14px", borderRadius: 8 }}>{children}</div> : null;
};

/* ---------- real logos (Wikimedia Commons public domain / Simple Icons CC0); mono icons are tinted with a mask ---------- */
const LOGO: Record<string, [string, string?]> = {
  chatgpt: ["chatgpt.svg"], illustrator: ["illustrator.svg"], photoshop: ["photoshop.svg"], premiere: ["premiere.svg"], windows: ["windows.svg"],
  gmail: ["gmail.svg", "#EA4335"], apple: ["apple.svg", "#FFFFFF"], youtube: ["youtube.svg", "#FF0033"], instagram: ["instagram.svg", "#E4405F"], chrome: ["googlechrome.svg", "#4285F4"],
};
const Logo: React.FC<{ n: string; s?: number; c?: string; style?: React.CSSProperties }> = ({ n, s = 80, c, style }) => {
  const [file, tint] = LOGO[n];
  const url = staticFile(`b/l2/logo/${file}`);
  const col = c ?? tint;
  if (col) return <div style={{ width: s, height: s, flex: "none", background: col, WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center", ...style }} />;
  return <img src={url} style={{ width: s, height: s, objectFit: "contain", flex: "none", ...style }} />;
};
/* logo badge that springs in with a small spin and a glow ring */
const LogoPop: React.FC<{ at: number; n: string; x: number; y: number; s?: number; until?: number; label?: React.ReactNode; bg?: string; c?: string }> = ({ at, n, x, y, s = 120, until, label, bg = "#fff", c }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  const p = pop(f, at, 14);
  const ring = f - at;
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: o, display: "flex", alignItems: "center", gap: 22, transform: `scale(${0.4 + 0.6 * p}) rotate(${(1 - p) * -25}deg)`, transformOrigin: `${(s + 40) / 2}px 50%` }}>
      <div style={{ position: "relative", width: s + 40, height: s + 40, borderRadius: (s + 40) * 0.26, background: bg, display: "grid", placeItems: "center", boxShadow: "0 24px 60px rgba(0,0,0,0.35)" }}>
        <Logo n={n} s={s} c={c} />
        {ring >= 0 && ring < 22 && <div style={{ position: "absolute", inset: -10, borderRadius: (s + 60) * 0.28, border: `4px solid ${D.cyan}`, opacity: 1 - ring / 22, transform: `scale(${1 + ring / 30})` }} />}
      </div>
      {label && <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: s * 0.5, letterSpacing: -1.5, color: "#fff", textShadow: "0 4px 24px rgba(0,0,0,0.6)", whiteSpace: "nowrap" }}>{label}</div>}
    </div>
  );
};

/* ---------- 3D stage: an app screen flies in tilted, settles flat, and drifts a touch (used on the 4 real-app screens only) ---------- */
const Fly: React.FC<{ at: number; children: React.ReactNode; from?: "left" | "right" | "below"; bg?: React.ReactNode; tilts?: number[] }> = ({ at, children, from = "right", bg, tilts = [] }) => {
  const f = useCurrentFrame();
  const p = interpolate(f - at, [0, 22], [0, 1], { ...cl, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const ry0 = from === "left" ? 28 : from === "right" ? -28 : 0, rx0 = from === "below" ? 24 : 8;
  /* a small kick on each click so the screen reacts */
  let kick = 0;
  tilts.forEach((t) => { const r = f - t; if (r >= 0 && r < 18) kick += Math.sin((r / 18) * Math.PI) * (1 - r / 18) * 2.6; });
  const drift = Math.sin((f - at) / 70) * 1.2;
  const ry = ry0 * (1 - p) + drift + kick, rx = rx0 * (1 - p) - kick * 0.6;
  const sc = 0.78 + 0.22 * p - 0.03 * (1 - p) + kick * 0.004;
  const tx = (from === "left" ? -420 : from === "right" ? 420 : 0) * (1 - p), ty = (from === "below" ? 380 : 40) * (1 - p);
  return (
    <AbsoluteFill style={{ background: "#05060a" }}>
      {bg ?? <Dark tint="#122a48" />}
      <AbsoluteFill style={{ perspective: 2000, perspectiveOrigin: "50% 45%" }}>
        <AbsoluteFill style={{ transform: `translate(${tx}px, ${ty}px) rotateY(${ry}deg) rotateX(${rx}deg) scale(${sc * 0.94})`, transformOrigin: "50% 50%", borderRadius: 26, overflow: "hidden", boxShadow: "0 60px 140px rgba(0,0,0,0.65)", opacity: Math.min(1, p * 2.5) }}>
          {children}
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- whip: a fast blurred push with light streaks, only on chapter changes ---------- */
const Whip: React.FC<{ at: number; dir?: 1 | -1 }> = ({ at, dir = 1 }) => {
  const f = useCurrentFrame();
  const r = f - at;
  if (r < -6 || r > 8) return null;
  const k = r < 0 ? (r + 6) / 6 : 1 - r / 8; // 0 → 1 → 0
  return (
    <AbsoluteFill style={{ pointerEvents: "none", backdropFilter: `blur(${18 * k}px) brightness(${1 + 0.35 * k})` }}>
      {Array.from({ length: 22 }).map((_, i) => (
        <div key={i} style={{ position: "absolute", top: (i * 97) % 1080, left: ((((i * 211) + dir * (r + 6) * 260) % 2400) + 2400) % 2400 - 420, width: 420 + (i % 5) * 120, height: 3 + (i % 3) * 3, borderRadius: 6, background: i % 4 ? "rgba(255,255,255,0.7)" : D.cyan, opacity: 0.7 * k, filter: "blur(2px)" }} />
      ))}
    </AbsoluteFill>
  );
};

/* ---------- chapter cards: wipe in big, then settle as a small tag ---------- */
const CHAPTERS: [K, string, string][] = [
  ["ch1", "01", "What Skydive is"], ["ch2", "02", "The live demo"], ["ch3", "03", "Why it's so fast"], ["numbers", "04", "The numbers"], ["ch4", "05", "Safety & privacy"],
  ["ch5", "06", "Who can use it & cost"], ["ch6", "07", "5 prompts to try"], ["ch7", "08", "The moment"], ["ch8", "09", "The verdict"],
];
const ChapterCard: React.FC = () => {
  const f = useCurrentFrame();
  let idx = -1;
  CHAPTERS.forEach(([k], i) => { if (C[k] <= f) idx = i; });
  if (idx < 0 || f >= C.cta) return null;
  const [k, n, t] = CHAPTERS[idx];
  const a = C[k];
  const big = f - a < 46;
  if (big) {
    /* zoom-blur slam: the title rushes in from the camera, holds, then shrinks to the corner tag */
    const r = f - a;
    const zin = interpolate(r, [0, 9], [1.9, 1], { ...cl, easing: Easing.bezier(0.1, 0.9, 0.2, 1) });
    const bl = interpolate(r, [0, 9], [22, 0], cl);
    const out = fade(f, a + 38, 8);
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <Whip at={a} dir={idx % 2 ? -1 : 1} />
        <AbsoluteFill style={{ background: `radial-gradient(1100px 520px at 50% 52%, rgba(6,7,11,${0.86 * (1 - out)}), rgba(6,7,11,${0.5 * (1 - out)}) 70%, transparent)` }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 360, textAlign: "center", opacity: (1 - out) * Math.min(1, r / 3), transform: `scale(${zin * (1 - 0.5 * out)}) translate(${out * 700}px, ${-out * 600}px)`, filter: `blur(${bl}px)` }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 64, color: D.cyan, letterSpacing: 6 }}>CHAPTER {n}</div>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 150, color: "#fff", letterSpacing: -6, lineHeight: 1, whiteSpace: "nowrap", textShadow: `0 0 60px ${D.cyan}55` }}>{t}</div>
          <div style={{ margin: "26px auto 0", height: 8, width: 900 * fade(f, a + 4, 24), background: D.cyan, borderRadius: 8 }} />
        </div>
      </AbsoluteFill>
    );
  }
  const o = fade(f, a + 46, 8);
  return <div style={{ position: "absolute", right: 48, top: 40, opacity: o * 0.92, display: "flex", gap: 10, alignItems: "center", fontFamily: INTER, fontWeight: 800, fontSize: 20, letterSpacing: 1.6, textTransform: "uppercase", color: "#fff", background: "rgba(8,10,16,0.72)", border: "1.5px solid rgba(255,255,255,0.18)", padding: "8px 16px", borderRadius: 999 }}><span style={{ color: D.cyan, fontFamily: MONO }}>{n}</span>{t}</div>;
};

/* ---------- macOS pieces ---------- */
const Wallpaper: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#9fd6ef" }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 700px at ${70 + Math.sin(f / 60) * 4}% ${75 + Math.cos(f / 70) * 4}%, #ffb27a 0%, rgba(255,178,122,0) 60%), radial-gradient(800px 700px at ${25 + Math.cos(f / 80) * 5}% 20%, #7fd8ff 0%, rgba(127,216,255,0) 65%), radial-gradient(700px 600px at 55% 45%, #f6c6e0 0%, rgba(246,198,224,0) 60%), linear-gradient(135deg, #8fd3f4, #b8e0f6 50%, #ffd1a8)` }} />
    </AbsoluteFill>
  );
};
const MenuBar: React.FC = () => (
  <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 36, background: "rgba(255,255,255,0.35)", backdropFilter: "blur(20px)", display: "flex", alignItems: "center", gap: 26, padding: "0 22px", fontFamily: INTER, fontWeight: 600, fontSize: 17, color: "#1d1f24" }}>
    <Ic n="apple" s={20} c="#1d1f24" w={3} /><b>Finder</b><span>File</span><span>Edit</span><span>View</span><span>Go</span><span>Window</span>
    <span style={{ marginLeft: "auto" }}>Mon 15 Dec  9:41</span>
  </div>
);
const DOCK_APPS: [string, string][] = [["#3b82f6", "folder"], ["#f59e0b", "note"], ["#ef4444", "mail"], ["#10b981", "chart"], ["#8b5cf6", "image"], ["#0ea5e9", "globe"], ["#111827", "chat"], ["#f97316", "doc"]];
const DOCK_Y = 990, DOCK_X0 = 960 - (DOCK_APPS.length * 92) / 2;
const Dock: React.FC<{ bounce?: number }> = ({ bounce = -999 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: DOCK_X0 - 16, top: DOCK_Y - 14, height: 100, width: DOCK_APPS.length * 92 + 32, background: "rgba(255,255,255,0.32)", border: "1px solid rgba(255,255,255,0.55)", backdropFilter: "blur(24px)", borderRadius: 30, display: "flex", alignItems: "center", gap: 16, padding: "0 16px" }}>
      {DOCK_APPS.map(([c, n], i) => {
        const b = i === 1 ? Math.max(0, Math.sin(Math.min(1, Math.max(0, (f - bounce) / 14)) * Math.PI)) * 26 : 0;
        return <div key={i} style={{ width: 76, height: 76, borderRadius: 18, background: `linear-gradient(160deg, ${c}, ${c}cc)`, display: "grid", placeItems: "center", transform: `translateY(${-b}px)`, boxShadow: "0 6px 16px rgba(0,0,0,0.18)" }}><Ic n={n} s={44} c="#fff" /></div>;
      })}
    </div>
  );
};
/* Skydive-style listening pill: orb + label + live waveform driven by the voice */
const Listen: React.FC<{ x?: number; y?: number; label?: string; scale?: number; dark?: boolean }> = ({ x = 960, y = 92, label = "Listening", scale = 1, dark = true }) => {
  const f = useCurrentFrame();
  const on = speaking(f);
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translateX(-50%) scale(${scale})`, display: "flex", alignItems: "center", gap: 14, padding: "12px 22px 12px 14px", borderRadius: 999, background: dark ? "rgba(16,18,26,0.86)" : "rgba(255,255,255,0.9)", boxShadow: "0 12px 40px rgba(0,0,0,0.25)", fontFamily: INTER, fontWeight: 700, fontSize: 24, color: dark ? "#fff" : "#111" }}>
      <div style={{ width: 40, height: 40, borderRadius: 999, background: `conic-gradient(from ${f * 6}deg, #4aa8ff, #a98bff, #62e6ff, #4aa8ff)`, boxShadow: "0 0 24px #62e6ffaa" }} />
      {label}
      <div style={{ display: "flex", gap: 4, alignItems: "center", height: 30 }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <div key={i} style={{ width: 5, borderRadius: 3, background: D.cyan, height: 6 + (on ? Math.abs(Math.sin(f / 2.3 + i * 1.3)) * 22 : 2) }} />)}
      </div>
    </div>
  );
};
/* ghost cursor following keyframes [frame, x, y, click] */
const Ghost: React.FC<{ keys: [number, number, number, boolean?][]; color?: string }> = ({ keys, color = "#fff" }) => {
  const f = useCurrentFrame();
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1][0] <= f) i++;
  const a = keys[i], b = keys[Math.min(keys.length - 1, i + 1)];
  const p = b[0] === a[0] ? 1 : interpolate(f, [a[0], b[0]], [0, 1], { ...cl, easing: Easing.bezier(0.45, 0, 0.2, 1) });
  const x = lerp(a[1], b[1], p), y = lerp(a[2], b[2], p);
  const clicks = keys.filter((k) => k[3]);
  return (
    <>
      {clicks.map(([cf, cx, cy], j) => { const r = f - cf; return r >= 0 && r < 16 ? <div key={j} style={{ position: "absolute", left: cx - 40, top: cy - 40, width: 80, height: 80, borderRadius: 99, border: `4px solid ${D.cyan}`, opacity: 1 - r / 16, transform: `scale(${0.3 + r / 12})` }} /> : null; })}
      <svg width={46} height={56} viewBox="0 0 24 30" style={{ position: "absolute", left: x, top: y, filter: `drop-shadow(0 0 14px ${D.cyan}) drop-shadow(0 3px 4px rgba(0,0,0,0.35))` }}><path d="M2 2l18 14-8 1.5 4.5 9-3.5 1.6-4.4-9L2 24z" fill={color} stroke="#111" strokeWidth="1.4" strokeLinejoin="round" /></svg>
    </>
  );
};
const Typed: React.FC<{ text: string; a: number; b: number; caret?: boolean; style?: React.CSSProperties }> = ({ text, a, b, caret = true, style }) => {
  const f = useCurrentFrame();
  const n = Math.round(interpolate(f, [a, b], [0, text.length], cl));
  return <span style={style}>{text.slice(0, n)}{caret && f >= a && (n < text.length || Math.floor(f / 15) % 2) ? <span style={{ opacity: 0.8 }}>|</span> : null}</span>;
};
const Win: React.FC<{ x: number; y: number; w: number; h: number; title: string; dark?: boolean; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, w, h, title, dark, children, style }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 18, overflow: "hidden", background: dark ? "#1E1F23" : "#fff", boxShadow: "0 40px 90px rgba(0,0,0,0.35)", border: dark ? "1px solid #333" : "1px solid rgba(0,0,0,0.08)", ...style }}>
    <div style={{ height: 50, display: "flex", alignItems: "center", gap: 10, padding: "0 18px", background: dark ? "#2A2B30" : "#F3F4F7", borderBottom: dark ? "1px solid #3a3b40" : "1px solid #e6e7ec" }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 15, height: 15, borderRadius: 99, background: c }} />)}
      <div style={{ marginLeft: 16, fontFamily: INTER, fontWeight: 700, fontSize: 19, color: dark ? "#ddd" : "#444" }}>{title}</div>
    </div>
    <div style={{ position: "relative", height: h - 50 }}>{children}</div>
  </div>
);

/* ---------- the clock (school clock that becomes a Swiss railway clock) ---------- */
const Clock: React.FC<{ size: number; draw?: number; swiss?: number[]; t?: number }> = ({ size, draw = 1, swiss = [0, 0, 0, 0, 0], t = 0 }) => {
  const [noNum, bars, handsBar, redSec, ring] = swiss;
  const R = 200;
  const dash = (len: number) => ({ strokeDasharray: len, strokeDashoffset: len * (1 - draw) });
  const sec = (t * 6) % 360, min = 50 + t * 0.1, hr = 300 + t * 0.008;
  const hand = (ang: number, len: number, wPointed: number, wBar: number, col: string, back = 0) => {
    const w = lerp(wPointed, wBar, handsBar);
    return <g transform={`rotate(${ang})`}><rect x={-w / 2} y={-len} width={w} height={len + back} rx={lerp(w / 2, 1, handsBar)} fill={col} /></g>;
  };
  return (
    <svg width={size} height={size} viewBox="-230 -230 460 460">
      <circle r={R + 18} fill="#fff" stroke={ring > 0.5 ? "#111" : "#C9A86A"} strokeWidth={lerp(16, 10, ring)} style={dash(2 * Math.PI * (R + 18))} />
      {Array.from({ length: 60 }).map((_, i) => {
        const big = i % 5 === 0;
        const len = big ? lerp(14, 46, bars) : lerp(6, 14, bars);
        const w = big ? lerp(4, 14, bars) : lerp(1.5, 4, bars);
        const o = interpolate(draw, [i / 60 * 0.6, i / 60 * 0.6 + 0.2], [0, 1], cl);
        return <rect key={i} x={-w / 2} y={-R + 4} width={w} height={len} fill="#111" opacity={o} transform={`rotate(${i * 6})`} />;
      })}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = ((i + 1) * 30 - 90) * Math.PI / 180;
        return <text key={i} x={Math.cos(a) * (R - 52)} y={Math.sin(a) * (R - 52) + 13} textAnchor="middle" fontFamily={INTER} fontWeight={700} fontSize={36} fill="#222" opacity={(1 - noNum) * interpolate(draw, [0.5, 0.8], [0, 1], cl)}>{i + 1}</text>;
      })}
      <g opacity={interpolate(draw, [0.75, 1], [0, 1], cl)}>
        {hand(hr, 110, 12, 22, "#111", lerp(0, 30, handsBar))}
        {hand(min, 165, 8, 16, "#111", lerp(0, 34, handsBar))}
        <g transform={`rotate(${sec})`}>
          <rect x={-lerp(1.5, 3.5, redSec) } y={-lerp(175, 130, redSec)} width={lerp(3, 7, redSec)} height={lerp(205, 190, redSec)} fill={redSec > 0.01 ? "#E3262C" : "#C33"} />
          <circle cy={-130} r={lerp(0, 22, redSec)} fill="#E3262C" />
        </g>
        <circle r={lerp(7, 6, redSec)} fill={redSec > 0.5 ? "#E3262C" : "#111"} />
      </g>
    </svg>
  );
};
/* Illustrator-style app frame (recreation) */
const IllustratorApp: React.FC<{ children: React.ReactNode; side?: React.ReactNode; title?: string }> = ({ children, side, title = "Untitled-1 @ 100% (RGB)" }) => (
  <AbsoluteFill style={{ background: "#323232" }}>
    <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 56, background: "#262626", display: "flex", alignItems: "center", padding: "0 24px", gap: 18, fontFamily: INTER, fontSize: 19, color: "#bbb", fontWeight: 600 }}>
      <Logo n="illustrator" s={38} />
      <span>File</span><span>Edit</span><span>Object</span><span>Type</span><span>Select</span><span>Effect</span><span>View</span>
      <div style={{ marginLeft: 40, background: "#1b1b1b", padding: "6px 18px", borderRadius: 6, color: "#ddd" }}>{title}</div>
    </div>
    <div style={{ position: "absolute", left: 0, top: 56, bottom: 0, width: 74, background: "#2a2a2a", display: "flex", flexDirection: "column", alignItems: "center", gap: 22, paddingTop: 24 }}>
      {["cursor", "type", "image", "doc", "search", "sparkle", "x"].map((n) => <Ic key={n} n={n} s={30} c="#aaa" w={3} />)}
    </div>
    {children}
    {side}
  </AbsoluteFill>
);

/* ===================== SCENES ===================== */

/* INTRO (pop-out): he is cut out in front of a live Mac screen; the cursor leaves the screen, loops round his head,
   dives back in and opens Notes behind him; the screen kicks in 3D on each click; then the big words sit behind his head */
const PL = { x: 70, y: 130, s: 0.677 }; // the Mac screen plane (1920x1080 desktop scaled)
const inPl = (x: number, y: number) => [PL.x + x * PL.s, PL.y + y * PL.s] as const;
/* free-placed cut-out of him (used where the presenter is not on screen as a normal shot) */
const FreeCut: React.FC<{ dx?: number; dy?: number; sc?: number; at?: number; glow?: string }> = ({ dx = 430, dy = 0, sc = 1, at = -999, glow = D.cyan }) => {
  const f = useCurrentFrame();
  const p = at < -100 ? 1 : interpolate(f - at, [0, 16], [0, 1], { ...cl, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  return (
    <AbsoluteFill style={{ transform: `translateY(${(1 - p) * 420}px)`, opacity: Math.min(1, p * 1.4), filter: `drop-shadow(0 0 22px ${glow}30) drop-shadow(0 30px 40px rgba(0,0,0,0.55))` }}>
      <ARoll matte style={{ position: "absolute", left: FX - FX * sc + dx, top: FY - FY * sc + dy, width: 1920 * sc, height: 1080 * sc }} />
    </AbsoluteFill>
  );
};
const Arrow: React.FC<{ x: number; y: number; s?: number; rot?: number }> = ({ x, y, s = 1, rot = 0 }) => (
  <svg width={46 * s} height={56 * s} viewBox="0 0 24 30" style={{ position: "absolute", left: x, top: y, transform: `rotate(${rot}deg)`, transformOrigin: "0 0", filter: `drop-shadow(0 0 ${14 * s}px ${D.cyan}) drop-shadow(0 4px 6px rgba(0,0,0,0.4))` }}><path d="M2 2l18 14-8 1.5 4.5 9-3.5 1.6-4.4-9L2 24z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" /></svg>
);
const HEAD = { x: 1410, y: 330, rx: 300, ry: 230 };
/* the flying cursor: out of the screen, one loop round his head, back in to the Notes icon */
const flyCursor = (f: number) => {
  const a = C.mouse, l0 = C.mouse + 12, l1 = C.opens - 16, e = C.opens;
  const [sx, sy] = inPl(1500, 640);
  const [nx, ny] = inPl(DOCK_X0 + 92 + 38, DOCK_Y + 30);
  const ease = Easing.bezier(0.45, 0, 0.2, 1);
  if (f < a || f > e + 8) return null;
  if (f < l0) { const p = interpolate(f, [a, l0], [0, 1], { ...cl, easing: ease }); return { x: lerp(sx, HEAD.x - HEAD.rx * 0.94, p), y: lerp(sy, HEAD.y - HEAD.ry * 0.34, p), s: 1 + 1.2 * p, behind: false }; }
  if (f < l1) {
    const ang = interpolate(f, [l0, l1], [200, 540], { ...cl, easing: Easing.bezier(0.3, 0, 0.7, 1) });
    const r = (ang * Math.PI) / 180;
    const dep = Math.sin(r); // bottom (front) when +1
    return { x: HEAD.x + Math.cos(r) * HEAD.rx, y: HEAD.y + Math.sin(r) * HEAD.ry, s: 2.2 + 0.35 * dep, behind: ang > 255 && ang < 395 };
  }
  const p = interpolate(f, [l1, e], [0, 1], { ...cl, easing: ease });
  return { x: lerp(HEAD.x - HEAD.rx, nx, p), y: lerp(HEAD.y, ny, p), s: 2.2 - 1.2 * p, behind: false };
};
const Desktop: React.FC = () => {
  const f = useCurrentFrame();
  const winOpen = C.opens + 8;
  const wp = pop(f, winOpen, 16);
  const inner: [number, number, number, boolean?][] = [[0, 1500, 640], [C.mouse, 1500, 640], [C.opens, DOCK_X0 + 92 + 38, DOCK_Y + 30], [C.opens + 6, DOCK_X0 + 92 + 38, DOCK_Y + 30, true],
    [C.types - 2, 760, 330], [C.clicks - 4, 1310, 742], [C.clicks + 1, 1310, 742, true], [C.draws, 1180, 560], [C.nokeyboard, 1500, 760]];
  const showInner = f < C.mouse || f >= C.opens + 6;
  return (
    <AbsoluteFill>
      <Wallpaper />
      <MenuBar />
      <Listen y={70} />
      {f >= winOpen && (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transform: `translate(${(1 - wp) * (DOCK_X0 + 130 - 960)}px, ${(1 - wp) * 420}px) scale(${0.1 + 0.9 * wp})`, transformOrigin: "50% 50%", opacity: Math.min(1, wp * 2) }}>
          <Win x={200} y={170} w={1100} h={720} title="Notes — Poster ideas">
            <div style={{ padding: "34px 44px", fontFamily: INTER, fontSize: 44, fontWeight: 700, color: "#1d1f24" }}>
              <Typed text="Draw a clock for the school poster" a={C.types} b={C.clicks - 4} />
            </div>
            <div style={{ position: "absolute", left: 830, top: 560, padding: "14px 26px", borderRadius: 12, background: f >= C.clicks + 1 ? "#1f6feb" : "#2f80ff", color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 26, transform: `scale(${f >= C.clicks + 1 && f < C.clicks + 6 ? 0.93 : 1})` }}>Insert drawing</div>
            <div style={{ position: "absolute", left: 360, top: 150 }}>{f >= C.draws && <Clock size={360} draw={interpolate(f, [C.draws, C.draws + 34], [0, 1], cl)} t={(f - C.draws) / FPS} />}</div>
          </Win>
        </div>
      )}
      <Dock bounce={C.opens + 6} />
      {showInner && <Ghost keys={inner} />}
    </AbsoluteFill>
  );
};
const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const dim = fade(f, C.nokeyboard - 2, 10);
  /* 3D kicks on each click; a slow push-in the whole time */
  let kick = 0;
  [C.opens + 6, C.clicks + 1].forEach((t) => { const r = f - t; if (r >= 0 && r < 20) kick += Math.sin((r / 20) * Math.PI) * (1 - r / 24) * 5; });
  const push = 1 + f * 0.00035;
  const cur = flyCursor(f);
  const strike = (at: number) => interpolate(f, [at + 4, at + 12], [0, 1], cl);
  const words: [string, number, boolean][] = [["NO KEYBOARD", C.nokeyboard, true], ["NO MOUSE", C.nomouse, true], ["JUST VOICE", C.voice, false]];
  return (
    <AbsoluteFill style={{ background: "#05060a" }}>
      <Dark tint="#16304f" />
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: "35% 50%" }}>
        <AbsoluteFill style={{ perspective: 2200, perspectiveOrigin: "40% 50%" }}>
          <div style={{ position: "absolute", left: PL.x, top: PL.y, width: 1920, height: 1080, transform: `scale(${PL.s}) rotateY(${7 + kick}deg) rotateX(${-kick * 0.5}deg)`, transformOrigin: "0 0", borderRadius: 30, overflow: "hidden", boxShadow: `0 0 0 10px #1b1d24, 0 60px 160px rgba(0,0,0,0.7), 0 0 120px ${D.cyan}22`, filter: dim > 0 ? `blur(${10 * dim}px) brightness(${1 - 0.6 * dim})` : undefined }}>
            <Desktop />
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
      {/* the big words sit behind his head */}
      {f >= C.nokeyboard - 2 && (
        <div style={{ position: "absolute", left: 110, top: 110 }}>
          {words.map(([t, at, x], i) => {
            if (f < at) return null;
            const p = pop(f, at, 10);
            return (
              <div key={t} style={{ position: "relative", marginTop: i ? 14 : 0, fontFamily: INTER, fontWeight: 900, fontSize: 200, lineHeight: 1, letterSpacing: -9, whiteSpace: "nowrap", color: x ? "#fff" : D.cyan, opacity: Math.min(1, p * 1.6), transform: `translateX(${(1 - p) * -90}px)`, textShadow: x ? "0 8px 50px rgba(0,0,0,0.6)" : `0 0 70px ${D.cyan}44` }}>
                {t}
                {x && <div style={{ position: "absolute", left: 0, top: 96, height: 16, borderRadius: 8, background: D.red, width: `${strike(at) * 100}%`, boxShadow: `0 0 20px ${D.red}` }} />}
              </div>
            );
          })}
        </div>
      )}
      {cur && cur.behind && <Arrow x={cur.x} y={cur.y} s={cur.s} />}
      <FreeCut />
      {cur && !cur.behind && <Arrow x={cur.x} y={cur.y} s={cur.s} />}
      {cur && f >= C.opens + 6 && f < C.opens + 22 && (() => { const r = f - C.opens - 6; const [nx, ny] = inPl(DOCK_X0 + 92 + 38, DOCK_Y + 30); return <div style={{ position: "absolute", left: nx - 40, top: ny - 40, width: 80, height: 80, borderRadius: 99, border: `4px solid ${D.cyan}`, opacity: 1 - r / 16, transform: `scale(${0.3 + r / 12})` }} />; })()}
    </AbsoluteFill>
  );
};
/* "That's not a movie." freeze, desaturate, letterbox + stamp; then 3 fast real shots; then black + beat */
const NotAMovie: React.FC = () => {
  const f = useCurrentFrame();
  const r = f - C.movie;
  const bars = interpolate(r, [0, 8], [0, 130], { ...cl, easing: EASE });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", inset: 0, filter: `grayscale(${interpolate(r, [0, 8], [0, 1], cl)}) contrast(1.1)`, transform: `scale(${1 + r * 0.0012})` }}>
        <Freeze frame={C.movie}><Intro /></Freeze>
      </div>
      <AbsoluteFill style={{ background: "radial-gradient(transparent 40%, rgba(0,0,0,0.6))" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: bars, background: "#000" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: bars, background: "#000" }} />
      <Pop at={C.movie + 4} x={560} y={400} w={800} from="scale" rot={-6}>
        <div style={{ textAlign: "center", border: `10px solid ${D.red}`, borderRadius: 20, padding: "16px 10px", fontFamily: INTER, fontWeight: 900, fontSize: 120, letterSpacing: -3, color: D.red, background: "rgba(0,0,0,0.25)" }}>NOT A MOVIE</div>
      </Pop>
    </AbsoluteFill>
  );
};
const FILM = "b/l2/film.mp4";
const FilmShot: React.FC<{ from: number; zoom?: [number, number]; dur: number; at: number; dim?: number; style?: React.CSSProperties }> = ({ from, zoom = [1, 1.06], dur, at, dim = 0, style }) => {
  const f = useCurrentFrame();
  const z = interpolate(f - at, [0, dur], zoom, cl);
  return (
    <AbsoluteFill style={{ overflow: "hidden", ...style }}>
      <Sequence from={at} durationInFrames={dur} layout="none">
        <OffthreadVideo muted src={staticFile(FILM)} startFrom={sec(from)} style={{ position: "absolute", width: 1920, height: 1080, transform: `scale(${z})` }} />
      </Sequence>
      {dim > 0 && <AbsoluteFill style={{ background: `rgba(0,0,0,${dim})` }} />}
    </AbsoluteFill>
  );
};
/* "OpenAI just launched it": whip out of the freeze into the AI clip of hands leaving the keyboard */
const AIC = (f: string) => `b/l2/${f}`;
const Launched: React.FC = () => {
  const f = useCurrentFrame();
  const a = C.openai;
  const z = interpolate(f - a, [0, C.called - a], [1.12, 1.0], cl);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={a} durationInFrames={C.called - a + 2} layout="none">
        <OffthreadVideo muted src={staticFile(AIC("ai_hands.mp4"))} startFrom={sec(0.25)} playbackRate={1.25} style={{ filter: "saturate(0.84) contrast(0.95) brightness(0.98)",  position: "absolute", width: 1920, height: 1080, transform: `scale(${z})` }} />
      </Sequence>
      <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(0,0,0,0.75), transparent 60%)" }} />
      <LogoPop at={a + 3} n="chatgpt" x={110} y={380} s={110} bg="#fff" label={<>OpenAI <span style={{ color: D.cyan }}>just launched it</span></>} />
      <Tag at={a + 6} y={52}>AI-generated scene</Tag>
      <Whip at={a} />
    </AbsoluteFill>
  );
};
/* "and it's called…": black, then the AI skydiver dives into a laptop screen (speed ramp: fast, then slow-mo into the ripple) */
const Called: React.FC = () => {
  const f = useCurrentFrame();
  const r = f - C.called;
  const d0 = C.called + 10, d1 = d0 + 20;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={d0} durationInFrames={d1 - d0} layout="none"><OffthreadVideo muted src={staticFile(AIC("ai_dive.mp4"))} startFrom={sec(0.2)} playbackRate={2.2} style={{ filter: "saturate(0.84) contrast(0.95) brightness(0.98)",  position: "absolute", width: 1920, height: 1080 }} /></Sequence>
      <Sequence from={d1} durationInFrames={C.sky - d1 + 2} layout="none"><OffthreadVideo muted src={staticFile(AIC("ai_dive.mp4"))} startFrom={sec(2.4)} playbackRate={1.0} style={{ filter: "saturate(0.84) contrast(0.95) brightness(0.98)",  position: "absolute", width: 1920, height: 1080, transform: `scale(${interpolate(f, [d1, C.sky], [1, 1.35], cl)})` }} /></Sequence>
      <AbsoluteFill style={{ background: `rgba(0,0,0,${interpolate(r, [0, 10, 14], [1, 1, 0.25], cl)})` }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 460, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 92, letterSpacing: -2, color: "#fff", opacity: fade(f, C.called, 6) * (1 - fade(f, d1 + 6, 10)), textShadow: "0 6px 40px rgba(0,0,0,0.8)" }}>
        it's called<span style={{ color: D.cyan }}>{".".repeat(1 + (Math.floor(r / 9) % 3))}</span>
      </div>
      <AbsoluteFill style={{ background: "#dff8ff", opacity: interpolate(f, [C.sky - 6, C.sky], [0, 0.9], cl) }} />
      {f >= d0 && <Tag at={d0} y={52}>AI-generated scene</Tag>}
    </AbsoluteFill>
  );
};
/* flash into OpenAI's own neon SKYDIVE title; then he pops up in front of it (the title stays behind his head) */
const Reveal: React.FC = () => {
  const f = useCurrentFrame();
  const r = f - C.sky;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <FilmShot from={38.8} at={C.sky - 2} dur={C.notnew - C.sky + 8} zoom={[1.18, 1.0]} />
      <AbsoluteFill style={{ background: "#dff8ff", opacity: interpolate(r, [-2, 0, 7], [0, 0.95, 0], cl), mixBlendMode: "screen" }} />
      {f >= C.now - 2 && <><AbsoluteFill style={{ background: `linear-gradient(to top, rgba(0,0,0,${0.5 * fade(f, C.now, 10)}), transparent 55%)` }} /><FreeCut dx={470} dy={60} sc={0.95} at={C.now - 2} /></>}
      <Src at={C.sky + 10}>OpenAI · “Introducing Skydive” launch film</Src>
    </AbsoluteFill>
  );
};

/* old computer use: screenshot → think → click, slowly; then 10× */
const SlowLoop: React.FC = () => {
  const f = useCurrentFrame();
  const steps: [string, string, number][] = [["screen", "Screenshot", C.shot1], ["brain", "Think", C.think], ["cursor", "Click", nth(C.think, 1)], ["screen", "Screenshot", C.shot2], ["brain", "Think", C.thinks]];
  const fast = f >= C.butnow;
  const tf = fast ? Math.floor((f - C.butnow) / 2) % 5 : -1;
  let cur = -1;
  steps.forEach(([, , at], i) => { if (f >= at) cur = i; });
  if (fast) cur = tf;
  const flash = steps.some(([n, , at]) => n === "screen" && f - at >= 0 && f - at < 6) && !fast;
  const secs = fast ? 0 : (f - C.slow) / FPS * 7;
  const tenP = pop(f, C.ten, 12);
  return (
    <AbsoluteFill>
      <Dark tint={fast ? "#0c2b40" : "#1a1420"} />
      <Win x={300} y={110} w={1320} h={600} title="Old computer use · one step at a time" dark>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
          {cur >= 0 && <div style={{ textAlign: "center", color: "#fff", fontFamily: INTER }}>
            <div style={{ display: "inline-grid", placeItems: "center", width: 200, height: 200, borderRadius: 40, background: "rgba(255,255,255,0.06)", transform: fast ? "none" : `rotate(${steps[cur][0] === "brain" ? Math.sin(f / 4) * 6 : 0}deg)` }}><Ic n={steps[cur][0]} s={120} c={fast ? D.cyan : D.warm} w={2.6} /></div>
            <div style={{ marginTop: 20, fontWeight: 900, fontSize: 60, letterSpacing: -2 }}>{steps[cur][1]}{!fast && steps[cur][0] === "brain" ? ".".repeat(1 + Math.floor(f / 8) % 3) : ""}</div>
          </div>}
          {flash && <AbsoluteFill style={{ background: "#fff", opacity: 0.6 }} />}
        </div>
        {!fast && <div style={{ position: "absolute", right: 30, top: 20, fontFamily: MONO, fontSize: 30, color: D.warm }}>⏱ {String(Math.floor(secs / 60)).padStart(2, "0")}:{String(Math.floor(secs % 60)).padStart(2, "0")}</div>}
      </Win>
      <div style={{ position: "absolute", left: 300, top: 760, width: 1320, display: "flex", gap: 14 }}>
        {steps.map(([ic, lab], i) => (
          <div key={i} style={{ flex: 1, display: "flex", alignItems: "center", gap: 12, padding: "18px 20px", borderRadius: 18, background: i === cur ? (fast ? D.cyan : D.warm) : "rgba(255,255,255,0.06)", color: i === cur ? "#0b0d12" : "#c9ced8", fontFamily: INTER, fontWeight: 800, fontSize: 28 }}>
            <Ic n={ic} s={34} c={i === cur ? "#0b0d12" : "#c9ced8"} />{lab}
          </div>
        ))}
      </div>
      {f >= C.finger && !fast && (
        <Pop at={C.finger} x={1440} y={860} w={420} from="right">
          <div style={{ display: "flex", gap: 10, alignItems: "center", fontFamily: INTER, fontWeight: 800, fontSize: 30, color: "#fff" }}>
            {"HELLO".split("").map((ch, i) => { const on = Math.floor((f - C.finger) / 9) % 6 === i; return <div key={i} style={{ width: 58, height: 58, borderRadius: 12, display: "grid", placeItems: "center", background: on ? D.warm : "#22252e", color: on ? "#111" : "#fff", transform: `translateY(${on ? 4 : 0}px)` }}>{ch}</div>; })}
          </div>
        </Pop>
      )}
      {fast && (
        <AbsoluteFill style={{ background: `rgba(6,7,11,${0.55 + 0.4 * tenP})` }}>
          {Array.from({ length: 18 }).map((_, i) => <div key={i} style={{ position: "absolute", left: ((i * 137 + (f - C.butnow) * 90) % 2400) - 300, top: 80 + i * 52, width: 260, height: 4, borderRadius: 4, background: D.cyan, opacity: 0.35 }} />)}
          {f >= C.ten && <div style={{ position: "absolute", left: 0, right: 0, top: 230, textAlign: "center", transform: `scale(${0.5 + 0.5 * tenP})` }}>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 380, letterSpacing: -18, color: D.cyan, lineHeight: 1, textShadow: `0 0 80px ${D.cyan}44` }}>10×</div>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: "#fff", letterSpacing: -2 }}>faster</div>
          </div>}
          <Pop at={C.butnow} x={0} y={110} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 34, letterSpacing: 3, color: "#fff", textTransform: "uppercase" }}>OpenAI says Skydive is more than</div></Pop>
          <Src at={C.ten}>Source: OpenAI, “Meet Skydive” · vs ChatGPT's existing computer use</Src>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/* Illustrator clock — used for the teaser and the full demo */
const IDEAS = ["Clean white face, no numbers", "Thick black bar markers", "Black rectangular hands", "Red second hand with a round tip", "Thin black outer ring"];
const ClockDemo: React.FC<{ mode: "teaser" | "demo" }> = ({ mode }) => {
  const f = useCurrentFrame();
  const teaser = mode === "teaser";
  const a0 = teaser ? C.demo1 : C.illus;
  const board = teaser ? 1 : pop(f, C.square, 14);
  const draw = teaser ? 1 : interpolate(f, [nth(C.square, 4), C.school + 20], [0, 1], cl);
  const tickAt = (i: number) => (teaser ? a0 + 10 + i * 6 : lerp(C.built, C.point - 10, (i + 0.5) / IDEAS.length));
  const swiss = IDEAS.map((_, i) => (teaser ? 1 : interpolate(f, [tickAt(i) - 6, tickAt(i) + 8], [0, 1], cl)));
  const panel = teaser ? 1 : fade(f, C.ideas + 4, 14);
  return (
    <IllustratorApp side={
      <div style={{ position: "absolute", right: 0, top: 56, bottom: 0, width: 560, background: "#2b2b2b", borderLeft: "1px solid #444", transform: `translateX(${(1 - panel) * 560}px)`, padding: "28px 30px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: INTER, fontWeight: 800, fontSize: 24, color: "#fff" }}><div style={{ width: 30, height: 30, borderRadius: 99, background: `conic-gradient(#4aa8ff,#a98bff,#62e6ff,#4aa8ff)` }} />Skydive · ideas</div>
        <div style={{ marginTop: 10, fontFamily: INTER, fontSize: 20, color: "#aaa" }}>Make it look like a Swiss railway clock</div>
        <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 16 }}>
          {IDEAS.map((t, i) => {
            const done = f >= tickAt(i);
            const shown = teaser || f >= C.wrote + i * 5;
            return (
              <div key={i} style={{ display: "flex", gap: 14, alignItems: "center", opacity: shown ? 1 : 0, transform: `translateX(${shown ? 0 : 30}px)`, padding: "14px 16px", borderRadius: 12, background: done ? "rgba(56,217,150,0.12)" : "#333", fontFamily: INTER, fontWeight: 600, fontSize: 23, color: done ? "#c9ffe6" : "#ddd" }}>
                <div style={{ width: 30, height: 30, borderRadius: 8, border: `2px solid ${done ? D.green : "#777"}`, background: done ? D.green : "transparent", display: "grid", placeItems: "center", flex: "none" }}>{done && <Ic n="check" s={22} c="#111" w={5} />}</div>
                <span style={{ textDecoration: done ? "line-through" : "none", textDecorationColor: "#38D99688" }}>{t}</span>
              </div>
            );
          })}
        </div>
      </div>
    }>
      <div style={{ position: "absolute", left: 74 + (1920 - 74 - 560) / 2 - 360, top: 56 + (1024 - 720) / 2, width: 720, height: 720, background: "#fff", boxShadow: "0 20px 60px rgba(0,0,0,0.5)", transform: `scale(${board})`, display: "grid", placeItems: "center" }}>
        {(teaser || f >= nth(C.square, 4)) && <Clock size={640} draw={draw} swiss={swiss} t={(f - a0) / FPS} />}
      </div>
      {!teaser && <LogoPop at={C.illus} until={C.square} n="illustrator" x={110} y={860} s={80} bg="#1b1b1b" label="Adobe Illustrator" />}
      {!teaser && f >= C.illus && f < nth(C.square, 4) && <Listen x={1100} y={92} label="Make a new square document…" />}
      <Ghost keys={teaser ? [[0, 1300, 900]] : [[C.illus, 1200, 900], [nth(C.square, 3), 700, 400, true], [C.school, 760, 560], [C.ideas, 1500, 300], [C.wrote, 1580, 330, true], [C.built, 900, 500], [C.point, 1000, 600]]} />
      <Tag at={a0} y={80} x={110}>Recreation of OpenAI's live demo</Tag>
      {teaser && <Pop at={C.never} x={1100} y={800} from="scale" rot={-4}><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 54, color: "#111", background: D.warm, padding: "14px 26px", borderRadius: 14, letterSpacing: -1 }}>His first time in Illustrator</div></Pop>}
    </IllustratorApp>
  );
};

/* agenda */
const AGENDA: [K, string, string][] = [["a1", "doc", "What Skydive is"], ["a2", "film", "Best moments from the live demo"], ["a3", "bolt", "Why it's so fast"], ["a4", "shield", "Is it safe to let it see your screen?"], ["a5", "globe", "Who can use it & what it costs"], ["a6", "list", "5 prompts to try on day one"]];
const Agenda: React.FC = () => {
  const f = useCurrentFrame();
  const dim = fade(f, C.stay, 12);
  const lockP = pop(f, C.stay + 4, 14);
  const shake = f >= C.nothing && f < C.nothing + 14 ? Math.sin((f - C.nothing) * 2.2) * 8 : 0;
  return (
    <AbsoluteFill>
      <Dark tint="#0d2236" />
      <div style={{ position: "absolute", left: 140, top: 100, fontFamily: INTER, fontWeight: 900, fontSize: 30, letterSpacing: 4, color: D.cyan, opacity: fade(f, C.agenda) }}>IN THE NEXT FEW MINUTES</div>
      <div style={{ position: "absolute", left: 140, top: 170, display: "flex", flexDirection: "column", gap: 18, opacity: 1 - 0.65 * dim }}>
        {AGENDA.map(([k, ic, t], i) => {
          const at = C[k];
          const p = pop(f, at, 12);
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 26, opacity: f < at ? 0.16 * fade(f, C.agenda + 6, 14) : Math.max(0.16, Math.min(1, p * 1.5)), transform: `translateX(${(1 - p) * -24}px)` }}>
              <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 40, color: D.cyan, width: 60 }}>{String(i + 1).padStart(2, "0")}</div>
              <div style={{ width: 84, height: 84, borderRadius: 20, background: "rgba(98,230,255,0.12)", display: "grid", placeItems: "center" }}><Ic n={ic} s={50} c={D.cyan} /></div>
              <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 48, letterSpacing: -1.4, color: "#fff" }}>{t}</div>
            </div>
          );
        })}
      </div>
      {f >= C.stay + 4 && (
        <div style={{ position: "absolute", left: 1230, top: 300, width: 580, height: 470, borderRadius: 36, background: "linear-gradient(160deg, #1b2440, #0e1220)", border: `3px solid ${D.vio}`, boxShadow: `0 0 90px ${D.vio}55`, transform: `scale(${0.6 + 0.4 * lockP}) translateX(${shake}px)`, opacity: Math.min(1, lockP * 1.4), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, textAlign: "center" }}>
          <Ic n="lock" s={130} c={D.vio} w={2.6} />
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 52, color: "#fff", letterSpacing: -1.5, lineHeight: 1.05 }}>One moment that's<br /><span style={{ color: D.vio }}>not about speed</span></div>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 26, color: D.mut, letterSpacing: 2 }}>STAY TILL THE END</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/* ChatGPT desktop app mock (recreation) with the new Skydive button bottom-left */
const ChatApp: React.FC<{ press: number; listenFrom: number }> = ({ press, listenFrom }) => {
  const f = useCurrentFrame();
  const pulse = f < press ? 1 + Math.sin(f / 5) * 0.06 : 1;
  return (
    <AbsoluteFill>
      <Wallpaper />
      <Win x={180} y={80} w={1560} h={880} title="ChatGPT">
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 330, background: "#F7F7F8", borderRight: "1px solid #e5e5e5", padding: "26px 22px", fontFamily: INTER }}>
          {["New chat", "Search chats", "Images", "Projects"].map((t) => <div key={t} style={{ fontSize: 22, fontWeight: 600, color: "#333", padding: "12px 10px" }}>{t}</div>)}
          <div style={{ marginTop: 20, fontSize: 17, color: "#999", fontWeight: 700, padding: "0 10px" }}>Today</div>
          {["Trip plan for June", "Thumbnail ideas", "Email to Andrew"].map((t) => <div key={t} style={{ fontSize: 20, color: "#555", padding: "10px 10px" }}>{t}</div>)}
          <div style={{ position: "absolute", left: 22, right: 22, bottom: 22, display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 52, height: 52, borderRadius: 99, background: "#7c5cff", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 22 }}>K</div>
            <div style={{ fontSize: 21, fontWeight: 600, color: "#333" }}>Kalyan</div>
            <div style={{ marginLeft: "auto", width: 62, height: 62, borderRadius: 18, display: "grid", placeItems: "center", background: f >= press ? "#111" : "#fff", border: `2px solid ${D.blue}`, transform: `scale(${pulse})`, boxShadow: `0 0 ${f < press ? 24 : 0}px ${D.blue}88` }}>
              <div style={{ width: 34, height: 34, borderRadius: 99, background: `conic-gradient(from ${f * 6}deg, #4aa8ff, #a98bff, #62e6ff, #4aa8ff)` }} />
            </div>
          </div>
        </div>
        <div style={{ position: "absolute", left: 330, right: 0, top: 0, bottom: 0, display: "grid", placeItems: "center", fontFamily: INTER, fontSize: 44, fontWeight: 700, color: "#222" }}>
          {f < listenFrom ? "What can I help with?" : null}
        </div>
      </Win>
      {f >= listenFrom && <Listen y={140} scale={1.3} label="Skydive · Listening" />}
    </AbsoluteFill>
  );
};

/* chapter 1: what it is */
const WhatItIs: React.FC = () => {
  const f = useCurrentFrame();
  const caps: [K, string, string][] = [["see", "eye", "See your screen"], ["move", "mouse", "Move the mouse"], ["clk", "cursor", "Click"], ["clk", "type", "Type"], ["clk", "app", "Open apps"]];
  return (
    <AbsoluteFill>
      {f < C.button && <>
        <FilmShot from={0.2} at={C.ch1} dur={C.button - C.ch1 + 4} zoom={[1.0, 1.12]} />
        <Pop at={C.newmode} x={120} y={760} from="left">
          <div style={{ display: "flex", gap: 14, alignItems: "center", background: "rgba(8,10,16,0.82)", padding: "18px 28px", borderRadius: 20, fontFamily: INTER, fontWeight: 900, fontSize: 52, color: "#fff", letterSpacing: -1.5 }}>
            <Logo n="chatgpt" s={58} style={{ background: "#fff", borderRadius: 14, padding: 6 }} />A new mode in the <Hi>ChatGPT desktop app</Hi> on <Logo n="apple" s={50} />
          </div>
        </Pop>
        <Src at={C.ch1}>Footage: OpenAI</Src>
      </>}
      {f >= C.button && f < C.talk && <Fly at={C.button} from="right" tilts={[C.button + 22]}>
        <ChatApp press={C.button + 22} listenFrom={C.button + 26} />
        <Ghost keys={[[C.button, 900, 600], [C.button + 18, 180 + 330 - 22 - 31, 80 + 50 + 830 - 22 - 31], [C.button + 22, 180 + 330 - 22 - 31, 80 + 50 + 830 - 22 - 31, true], [C.see, 1100, 520]]} />
        <div style={{ position: "absolute", left: 560, top: 560, display: "flex", flexWrap: "wrap", gap: 18, width: 1100 }}>
          {caps.map(([k, ic, t], i) => {
            const at = k === "clk" ? C.clk + [0, 0, 0, 8, 22][i] : C[k];
            const p = pop(f, at, 10);
            return f >= at ? <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 24px", borderRadius: 18, background: "#111", color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 36, transform: `scale(${0.7 + 0.3 * p})`, opacity: Math.min(1, p * 1.5), boxShadow: "0 16px 40px rgba(0,0,0,0.3)" }}><Ic n={ic} s={40} c={D.cyan} />{t}</div> : null;
          })}
        </div>
        <Tag at={C.button}>Recreation</Tag>
      </Fly>}
      {f >= C.talk && f < C.interrupt && <TalkOrType />}
    </AbsoluteFill>
  );
};
const TalkOrType: React.FC = () => {
  const f = useCurrentFrame();
  const typing = f >= nth(C.talk, 6) && f < C.sw + 10;
  const sw = f >= C.sw ? Math.floor((f - C.sw) / 14) % 2 === 1 : typing;
  return (
    <AbsoluteFill>
      <Dark tint="#0f2440" />
      <div style={{ position: "absolute", left: 360, top: 360, width: 1200, height: 150, borderRadius: 999, background: "#fff", display: "flex", alignItems: "center", padding: "0 40px", gap: 26, boxShadow: `0 0 100px ${D.cyan}33` }}>
        <div style={{ width: 74, height: 74, borderRadius: 99, background: `conic-gradient(from ${f * 6}deg, #4aa8ff, #a98bff, #62e6ff, #4aa8ff)` }} />
        <div style={{ flex: 1, fontFamily: INTER, fontWeight: 600, fontSize: 44, color: "#222" }}>
          {sw ? <Typed text="…and make it the green one" a={nth(C.talk, 6)} b={nth(C.talk, 6) + 40} /> : <span style={{ display: "flex", gap: 8, alignItems: "center", height: 50 }}>{Array.from({ length: 26 }).map((_, i) => <span key={i} style={{ width: 8, borderRadius: 4, background: D.blue, height: 8 + Math.abs(Math.sin(f / 3 + i)) * (speaking(f) ? 40 : 4) }} />)}</span>}
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {(["mic", "key"] as const).map((n, i) => <div key={n} style={{ width: 82, height: 82, borderRadius: 99, display: "grid", placeItems: "center", background: (i === 1) === sw ? "#111" : "#EEF0F5" }}><Ic n={n} s={46} c={(i === 1) === sw ? "#fff" : "#555"} /></div>)}
        </div>
      </div>
      <KW at={C.talk} n={7} y={600} size={84} hi={[2, 6]} text={["you", "can", "TALK", "to", "it", "or", "TYPE"]} />
      <Pop at={C.sw} x={0} y={740} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 46, color: D.cyan }}>⇄ switch in the middle of a task</div></Pop>
    </AbsoluteFill>
  );
};
const Interrupt: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={C.interrupt} durationInFrames={C.ch2 - C.interrupt + 4} layout="none">
        <OffthreadVideo muted src={staticFile("b/l2/ps.mp4")} startFrom={sec(4.5)} style={{ position: "absolute", width: 1920, height: 1080 }} />
      </Sequence>
      <AbsoluteFill style={{ background: "linear-gradient(to top, rgba(0,0,0,0.55), transparent 40%)" }} />
      <Pop at={C.interrupt} x={60} y={150} from="left"><div style={{ display: "inline-block", fontFamily: INTER, fontWeight: 900, fontSize: 64, color: "#fff", letterSpacing: -2, background: "rgba(8,10,16,0.88)", padding: "14px 30px", borderRadius: 22 }}>You can <span style={{ color: D.red }}>interrupt</span> it</div></Pop>
      <Pop at={C.no} x={120} y={760} from="scale"><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 62, background: "#fff", color: "#111", padding: "18px 32px", borderRadius: "34px 34px 34px 6px" }}>“No, not that one…”</div></Pop>
      <Pop at={C.other} x={900} y={820} from="scale"><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 62, background: D.green, color: "#062016", padding: "18px 32px", borderRadius: "34px 34px 6px 34px" }}>“…the other one.”</div></Pop>
      <Src at={C.interrupt}>Footage: OpenAI · Skydive demo</Src>
      {f < 0 ? null : null}
    </AbsoluteFill>
  );
};

/* 2048 (recreation) */
type Bd = number[][];
const mkRng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const slideRow = (r: number[]) => { const a = r.filter((x) => x); const out: number[] = []; let sc = 0; for (let i = 0; i < a.length; i++) { if (a[i] === a[i + 1]) { out.push(a[i] * 2); sc += a[i] * 2; i++; } else out.push(a[i]); } while (out.length < 4) out.push(0); return { out, sc }; };
const moveB = (b: Bd, d: string) => {
  const g = b.map((r) => [...r]); let sc = 0;
  const get = (i: number) => (d === "L" ? g[i] : d === "R" ? [...g[i]].reverse() : d === "U" ? g.map((r) => r[i]) : g.map((r) => r[i]).reverse());
  const set = (i: number, v: number[]) => { if (d === "L") g[i] = v; else if (d === "R") g[i] = [...v].reverse(); else { const vv = d === "U" ? v : [...v].reverse(); for (let k = 0; k < 4; k++) g[k][i] = vv[k]; } };
  const rows = [0, 1, 2, 3].map((i) => slideRow(get(i)));
  rows.forEach((r, i) => { set(i, r.out); sc += r.sc; });
  return { g, sc, moved: JSON.stringify(g) !== JSON.stringify(b) };
};
const G2048 = (() => {
  const rnd = mkRng(7);
  const add = (b: Bd) => { const e: [number, number][] = []; b.forEach((r, i) => r.forEach((v, j) => { if (!v) e.push([i, j]); })); if (!e.length) return b; const [i, j] = e[Math.floor(rnd() * e.length)]; const g = b.map((r) => [...r]); g[i][j] = rnd() < 0.85 ? 2 : 4; return g; };
  let b: Bd = add(add([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]));
  const states: { b: Bd; score: number; dir: string }[] = [{ b, score: 0, dir: "" }];
  let score = 0;
  const manual = ["L", "D", "L", "U"];
  for (const d of manual) { const m = moveB(b, d); if (m.moved) { score += m.sc; b = add(m.g); } states.push({ b, score, dir: d }); }
  for (let n = 0; n < 160; n++) { for (const d of ["D", "L", "R", "U"]) { const m = moveB(b, d); if (m.moved) { score += m.sc; b = add(m.g); states.push({ b, score, dir: d }); break; } } }
  return states;
})();
const TILE: Record<number, [string, string]> = { 2: ["#EEE4DA", "#776E65"], 4: ["#EDE0C8", "#776E65"], 8: ["#F2B179", "#fff"], 16: ["#F59563", "#fff"], 32: ["#F67C5F", "#fff"], 64: ["#F65E3B", "#fff"], 128: ["#EDCF72", "#fff"], 256: ["#EDCC61", "#fff"], 512: ["#EDC850", "#fff"], 1024: ["#EDC53F", "#fff"], 2048: ["#EDC22E", "#fff"] };
const Game: React.FC = () => {
  const f = useCurrentFrame();
  const man = [0, 1, 2, 3].map((i) => lerp(C.moves, C.playit - 6, i / 4));
  let idx = 0;
  man.forEach((m, i) => { if (f >= m) idx = i + 1; });
  if (f >= C.playit + 10) idx = Math.min(G2048.length - 1, 5 + Math.floor((f - C.playit - 10) / (f >= C.gofast + 6 ? 2 : 5)));
  const st = G2048[idx], prev = G2048[Math.max(0, idx - 1)];
  const lastChange = idx <= 4 ? (idx ? man[idx - 1] : 0) : C.playit + 10 + (idx - 5) * (f >= C.gofast + 6 ? 2 : 5);
  const auto = f >= C.playit + 10;
  const CELL = 170, GAPc = 18;
  const arrows: Record<string, string> = { L: "←", R: "→", U: "↑", D: "↓" };
  return (
    <AbsoluteFill>
      <Dark tint="#2a1d0e" />
      <div style={{ position: "absolute", left: 230, top: 120, fontFamily: INTER }}>
        <div style={{ fontWeight: 900, fontSize: 150, color: "#EDC22E", letterSpacing: -6, lineHeight: 1 }}>2048</div>
        <div style={{ marginTop: 30, display: "flex", gap: 16 }}>
          <div style={{ background: "#BBADA0", borderRadius: 12, padding: "14px 24px", color: "#fff", fontWeight: 800, fontSize: 26, textAlign: "center" }}>SCORE<div style={{ fontSize: 46 }}>{st.score}</div></div>
          <div style={{ background: "#BBADA0", borderRadius: 12, padding: "14px 24px", color: "#fff", fontWeight: 800, fontSize: 26, textAlign: "center" }}>MOVES<div style={{ fontSize: 46 }}>{idx}</div></div>
        </div>
        <div style={{ marginTop: 50, fontWeight: 800, fontSize: 40, color: "#fff", width: 640, lineHeight: 1.2 }}>
          {!auto ? <>You call the moves: <span style={{ color: D.warm, fontSize: 64 }}>{G2048.slice(1, idx + 1).map((s) => arrows[s.dir]).join(" ")}</span></> : <>“Play it yourself.” <span style={{ color: D.cyan }}>{f >= C.gofast ? "Go as fast as you can." : ""}</span></>}
        </div>
      </div>
      <div style={{ position: "absolute", left: 960, top: 130, width: CELL * 4 + GAPc * 5, height: CELL * 4 + GAPc * 5, background: "#BBADA0", borderRadius: 22, boxShadow: auto && f >= C.gofast ? `0 0 90px ${D.cyan}33` : "0 30px 80px rgba(0,0,0,0.5)" }}>
        {st.b.map((r, i) => r.map((v, j) => {
          const fresh = v && prev.b[i][j] !== v;
          const p = fresh ? pop(f, lastChange, 6) : 1;
          const [bg, fg] = TILE[v] ?? ["#3C3A32", "#fff"];
          return <div key={`${i}${j}`} style={{ position: "absolute", left: GAPc + j * (CELL + GAPc), top: GAPc + i * (CELL + GAPc), width: CELL, height: CELL, borderRadius: 12, background: v ? bg : "rgba(238,228,218,0.35)", color: fg, display: "grid", placeItems: "center", fontFamily: INTER, fontWeight: 900, fontSize: v >= 1024 ? 56 : v >= 128 ? 66 : 76, transform: `scale(${v ? 0.6 + 0.4 * p : 1})` }}>{v || ""}</div>;
        }))}
      </div>
      {auto && <Listen x={1340} y={60} label="Playing on its own" />}
      <Tag at={C.ch2 + 46}>Recreation of OpenAI's live demo</Tag>
    </AbsoluteFill>
  );
};

/* Gmail (recreation) */
const Mail: React.FC = () => {
  const f = useCurrentFrame();
  const fontOn = f >= C.font + 6;
  const ul = (i: number) => interpolate(f, [C.underline + 4 + i * 6, C.underline + 12 + i * 6], [0, 1], cl);
  const SkyW: React.FC<{ i: number }> = ({ i }) => <span style={{ backgroundImage: `linear-gradient(${D.blue}, ${D.blue})`, backgroundSize: `${ul(i) * 100}% 4px`, backgroundPosition: "0 100%", backgroundRepeat: "no-repeat", paddingBottom: 2 }}>Skydive</span>;
  const fonts = [INTER, SERIF, MONO];
  const pf = (i: number) => ({ fontFamily: fontOn && f >= C.font + 6 + i * 6 ? fonts[i] : INTER, fontStyle: fontOn && i === 1 && f >= C.font + 12 ? "italic" : "normal" });
  const confirm = f >= C.stopped;
  const hk = C.haiku + 6;
  return (
    <AbsoluteFill>
      <Wallpaper />
      <Win x={260} y={70} w={1400} h={900} title="New message — Gmail">
        <div style={{ fontFamily: INTER, fontSize: 30, color: "#222" }}>
          <div style={{ padding: "18px 34px", borderBottom: "1px solid #eee", display: "flex", gap: 16 }}><span style={{ color: "#888" }}>To</span><Typed text="Andrew" a={C.andrew + 14} b={C.andrew + 30} caret={false} /></div>
          <div style={{ padding: "18px 34px", borderBottom: "1px solid #eee", display: "flex", gap: 16 }}><span style={{ color: "#888" }}>Subject</span>{f >= C.subject + 14 && <SkyW i={0} />}</div>
          <div style={{ padding: "30px 34px", fontSize: 36, lineHeight: 1.5 }}>
            <div style={pf(0)}>{f >= C.andrew + 30 && <Typed text="Hi Andrew, it's been a while!" a={C.andrew + 30} b={C.subject} caret={false} />}</div>
            <div style={{ ...pf(1), marginTop: 26, minHeight: 170 }}>
              {f >= hk && <><Typed text="I speak, it just moves —" a={hk} b={hk + 18} caret={false} /><br />{f >= hk + 18 && <Typed text="the cursor learns to listen." a={hk + 18} b={hk + 36} caret={false} />}<br />{f >= hk + 36 && <><SkyW i={1} /> <Typed text=" takes the wheel." a={hk + 36} b={hk + 50} caret={false} /></>}</>}
            </div>
            <div style={{ ...pf(2), marginTop: 26 }}>{f >= hk + 50 && "Cheers, Ari, Luke & Ryan"}</div>
          </div>
          <div style={{ position: "absolute", left: 34, bottom: 30, padding: "16px 40px", borderRadius: 999, background: f >= C.send + 8 ? "#0b57d0" : "#1a73e8", color: "#fff", fontWeight: 800, fontSize: 28 }}>Send</div>
        </div>
      </Win>
      <Ghost keys={[[C.gmail, 1300, 600], [C.subject, 900, 245], [C.underline, 820, 260], [C.font, 700, 600], [C.send, 380, 900], [C.send + 8, 380, 905, true]]} />
      {f >= C.haiku && f < C.underline && <Pop at={C.haiku} x={1300} y={200} from="right"><div style={{ background: "#111", color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 30, padding: "12px 20px", borderRadius: 12 }}>+ a haiku about the product</div></Pop>}
      {confirm && (
        <AbsoluteFill style={{ background: `rgba(10,12,20,${0.45 * fade(f, C.stopped, 8)})` }}>
          <Pop at={C.stopped} x={560} y={330} w={800} from="scale">
            <div style={{ background: "#fff", borderRadius: 30, padding: "40px 46px", boxShadow: "0 40px 100px rgba(0,0,0,0.5)", fontFamily: INTER }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <div style={{ width: 70, height: 70, borderRadius: 99, display: "grid", placeItems: "center", background: "#FFF3E0" }}><Ic n="pause" s={46} c="#E8890C" /></div>
                <div style={{ fontWeight: 900, fontSize: 46, color: "#111", letterSpacing: -1 }}>Skydive paused</div>
              </div>
              <div style={{ marginTop: 18, fontSize: 32, color: "#444", fontWeight: 600 }}>Send this email to Andrew? It waits for you to confirm.</div>
              <div style={{ marginTop: 30, display: "flex", gap: 16 }}>
                <div style={{ padding: "16px 34px", borderRadius: 999, background: "#1a73e8", color: "#fff", fontWeight: 800, fontSize: 28 }}>Confirm</div>
                <div style={{ padding: "16px 34px", borderRadius: 999, background: "#eee", color: "#333", fontWeight: 800, fontSize: 28 }}>Cancel</div>
              </div>
            </div>
          </Pop>
        </AbsoluteFill>
      )}
      <Tag at={C.gmail}>Recreation of OpenAI's live demo</Tag>
      <LogoPop at={C.gmail + 4} n="gmail" x={1700} y={90} s={80} />
      {f >= C.detail && f < C.stopped && <Pop at={C.detail} x={1180} y={850} from="right"><div style={{ background: D.warm, color: "#111", fontFamily: INTER, fontWeight: 900, fontSize: 40, padding: "12px 24px", borderRadius: 14 }}>The detail I really like 👇</div></Pop>}
    </AbsoluteFill>
  );
};

/* light-board helpers (left area, speaker on the right) */
const LCard: React.FC<{ at: number; x: number; y: number; w: number; h?: number; active?: boolean; children: React.ReactNode; until?: number; accent?: string }> = ({ at, x, y, w, h, active = true, children, until, accent = L.blue }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until);
  if (o <= 0) return null;
  const p = pop(f, at, 12);
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o * (active ? 1 : 0.45), transform: `translateY(${(1 - p) * 30}px) scale(${active ? 1 : 0.97})`, background: L.card, borderRadius: 26, border: `2px solid ${active ? accent : L.line}`, boxShadow: active ? "0 24px 60px rgba(30,40,90,0.14)" : "0 8px 20px rgba(30,40,90,0.06)", padding: "26px 30px", fontFamily: INTER, color: L.ink }}>{children}</div>;
};
const LHead: React.FC<{ at: number; kicker: string; title: React.ReactNode; until?: number }> = ({ at, kicker, title, until }) => (
  <Pop at={at} until={until} x={90} y={80} w={1060}>
    <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, letterSpacing: 3, color: L.blue, textTransform: "uppercase" }}>{kicker}</div>
    <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 68, letterSpacing: -2.4, color: L.ink, lineHeight: 1.02, marginTop: 8 }}>{title}</div>
  </Pop>
);
const Chip: React.FC<{ on: boolean; icon: string; children: React.ReactNode; c?: string }> = ({ on, icon, children, c = L.blue }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 18px", borderRadius: 14, background: on ? c : "#EEF1F7", color: on ? "#fff" : L.mut, fontWeight: 800, fontSize: 28, transition: "none" }}><Ic n={icon} s={30} c={on ? "#fff" : L.mut} />{children}</div>
);

/* data flowing along a line (packets), used to make the "why it's fast" cards move */
const Flow: React.FC<{ at: number; w: number; c?: string; speed?: number; n?: number; label?: string }> = ({ at, w, c = L.blue, speed = 9, n = 9, label }) => {
  const f = useCurrentFrame();
  const o = fade(f, at, 10);
  return (
    <div style={{ position: "relative", width: w, height: 26, marginTop: 14, opacity: o }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 12, height: 3, borderRadius: 3, background: `${c}33` }} />
      {Array.from({ length: n }).map((_, i) => { const x = ((f - at) * speed + (i * w) / n) % w; return <div key={i} style={{ position: "absolute", left: x, top: 6 + (i % 2) * 2, width: 34, height: 12, borderRadius: 6, background: c, opacity: Math.min(1, x / 60, (w - x) / 60) }} />; })}
      {label && <div style={{ position: "absolute", right: 0, top: -30, fontFamily: MONO, fontWeight: 700, fontSize: 20, color: c }}>{label}</div>}
    </div>
  );
};
const WhyFast: React.FC = () => {
  const f = useCurrentFrame();
  const act = f >= C.n3 ? 2 : f >= C.n2 ? 1 : 0;
  const all = f >= C.looking;
  return (
    <AbsoluteFill>
      <Board />
      <LHead at={C.ch3 + 30} kicker="OpenAI explained" title={<>3 pieces that make it <span style={{ color: L.blue }}>fast</span></>} />
      <LCard at={C.n1} x={90} y={236} w={1060} active={act === 0 || all}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Num n={1} /><div style={{ fontWeight: 900, fontSize: 44, letterSpacing: -1.2 }}>Speed has to be everywhere</div></div>
        <div style={{ display: "flex", gap: 14, marginTop: 18 }}>
          <Chip on={f >= C.model} icon="brain">Model</Chip><Chip on={f >= nth(C.model, 2)} icon="net">Network</Chip><Chip on={f >= nth(C.model, 4)} icon="screen">App on your Mac</Chip>
        </div>
        {f >= C.model && <Flow at={C.model} w={990} speed={f >= nth(C.model, 6) ? 22 : 8} label={f >= nth(C.model, 6) ? "all fast" : undefined} />}
      </LCard>
      <LCard at={C.n2} x={90} y={486} w={1060} active={act === 1 || all}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Num n={2} /><div style={{ fontWeight: 900, fontSize: 44, letterSpacing: -1.2 }}>It hears you natively</div></div>
        <div style={{ display: "flex", gap: 14, marginTop: 18, alignItems: "center" }}>
          <Chip on={f >= C.voicegoes} icon="mic">Your voice</Chip><Ic n="arrow" s={44} c={L.blue} />
          <div style={{ position: "relative" }}><Chip on={false} icon="type">Text</Chip>{f >= C.nottext && <div style={{ position: "absolute", left: -6, right: -6, top: "50%", height: 6, background: L.red, borderRadius: 4, transform: `scaleX(${fade(f, C.nottext, 8)})`, transformOrigin: "0 50%" }} />}</div>
          <Ic n="arrow" s={44} c={L.blue} /><Chip on={f >= C.voicegoes + 10} icon="brain">Model</Chip>
        </div>
        {f >= C.voicegoes && <div style={{ display: "flex", alignItems: "center", gap: 3, height: 40, marginTop: 12, opacity: fade(f, C.voicegoes) }}>{Array.from({ length: 70 }).map((_, i) => { const x = i / 70; const head = ((f - C.voicegoes) / 40) % 1.2; const on = x < head; return <div key={i} style={{ width: 11, borderRadius: 4, background: on ? L.blue : "#E4E8F2", height: 6 + Math.abs(Math.sin(i * 0.9 + f / 3)) * (on ? 30 : 6) }} />; })}</div>}
      </LCard>
      <LCard at={C.n3} x={90} y={784} w={1060} active={act === 2 || all}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Num n={3} /><div style={{ fontWeight: 900, fontSize: 44, letterSpacing: -1.2 }}>Watches your screen like <span style={{ color: L.blue }}>live video</span></div></div>
        <div style={{ display: "flex", gap: 8, marginTop: 18, alignItems: "center" }}>
          {Array.from({ length: 12 }).map((_, i) => <div key={i} style={{ width: 52, height: 36, borderRadius: 6, background: f >= C.n3 + i * 2 ? L.blue : "#E4E8F2", opacity: f >= C.notone ? 0.3 + 0.7 * ((Math.floor(f / 2) + i) % 12 === 0 ? 1 : 0.5) : 1 }} />)}
          <div style={{ marginLeft: 16, fontWeight: 700, fontSize: 26, color: L.mut, opacity: fade(f, C.notone) }}>not one screenshot at a time</div>
        </div>
      </LCard>
      {all && (
        <AbsoluteFill style={{ background: `rgba(247,248,252,${0.97 * fade(f, C.looking, 8)})` }}>
          <div style={{ position: "absolute", left: 90, top: 380, width: 1060, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
            {([["eye", "Looking"], ["mic", "Listening"], ["brain", "Thinking"], ["cursor", "Clicking"]] as const).map(([ic, t], i) => {
              const at = nth(C.looking, [1, 2, 4, 6][i]);
              const p = pop(f, at, 10);
              return <div key={t} style={{ display: "flex", alignItems: "center", gap: 20, padding: "26px 30px", borderRadius: 24, background: f >= at ? L.blue : "#fff", color: f >= at ? "#fff" : L.mut, fontFamily: INTER, fontWeight: 900, fontSize: 50, transform: `scale(${0.85 + 0.15 * p})`, boxShadow: "0 20px 50px rgba(47,107,255,0.25)" }}><Ic n={ic} s={60} c={f >= at ? "#fff" : L.mut} />{t}</div>;
            })}
          </div>
          <Pop at={nth(C.looking, 7)} x={90} y={720} w={1060}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 58, color: L.ink, letterSpacing: -2 }}>…all at the <span style={{ color: L.blue }}>same time</span></div></Pop>
        </AbsoluteFill>
      )}
      <Src at={C.three} dark={false}>Source: OpenAI, “Meet Skydive” and launch stream</Src>
    </AbsoluteFill>
  );
};
const Num: React.FC<{ n: number; c?: string }> = ({ n, c = L.blue }) => <div style={{ width: 62, height: 62, borderRadius: 18, background: c, color: "#fff", display: "grid", placeItems: "center", fontFamily: MONO, fontWeight: 700, fontSize: 34, flex: "none" }}>{n}</div>;

/* numbers: OpenAI's real speed race + number cards; then OSWorld bars */
const Numbers: React.FC = () => {
  const f = useCurrentFrame();
  const bars = f >= C.osworld;
  const NumCard: React.FC<{ at: number; big: string; small: string; x: number; y: number; c?: string; until?: number }> = ({ at, big, small, x, y, c = D.cyan, until }) => (
    <Pop at={at} until={until} x={x} y={y} from="scale">
      <div style={{ background: "rgba(6,8,14,0.88)", border: `3px solid ${c}`, borderRadius: 28, padding: "18px 34px", boxShadow: `0 0 60px ${c}44`, fontFamily: INTER, textAlign: "center" }}>
        <div style={{ fontWeight: 900, fontSize: 130, color: c, letterSpacing: -6, lineHeight: 1 }}>{big}</div>
        <div style={{ fontWeight: 800, fontSize: 30, color: "#fff", marginTop: 6 }}>{small}</div>
      </div>
    </Pop>
  );
  const ringP = fade(f, C.c300, 10);
  const minutes = (v: number) => v;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={C.numbers} durationInFrames={C.osworld - C.numbers + 10} layout="none">
        <OffthreadVideo muted src={staticFile("b/l2/race.mp4")} startFrom={sec(1)} style={{ position: "absolute", width: 1920, height: 1080 }} />
      </Sequence>
      <AbsoluteFill style={{ background: `rgba(0,0,0,${f >= C.x17 && f < C.str300 ? 0.45 : 0.1})` }} />
      <Pop at={C.numbers + 40} until={C.x17} x={0} y={470} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 64, color: "#fff", textShadow: "0 4px 30px #000" }}>Old computer use <span style={{ color: D.mut }}>vs</span> <Hi>Skydive</Hi></div></Pop>
      <NumCard at={C.x17} until={C.str300} big="17×" small="faster response · Default mode" x={300} y={380} />
      <NumCard at={C.x26} until={C.str300} big="26×" small="faster response · Fastest mode" x={1080} y={380} c={D.vio} />
      {f >= C.c300 && f < C.osworld && <>
        <div style={{ position: "absolute", left: 1570 - 150, top: 886 - 70, width: 300, height: 140, borderRadius: 999, border: `6px solid ${D.cyan}`, opacity: ringP, transform: `scale(${1.4 - 0.4 * ringP})`, boxShadow: `0 0 40px ${D.cyan}` }} />
        <Pop at={C.c300} x={1220} y={560} from="up"><div style={{ background: D.cyan, color: "#05121a", fontFamily: INTER, fontWeight: 900, fontSize: 54, padding: "14px 28px", borderRadius: 18 }}>300+ clicks a minute</div></Pop>
        <Pop at={C.c300 + 8} x={70} y={560} from="up"><div style={{ background: "rgba(255,90,95,0.9)", color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 40, padding: "12px 24px", borderRadius: 16 }}>old way: ~12 a minute</div></Pop>
      </>}
      {bars && (
        <AbsoluteFill>
          <Dark tint="#0d2236" />
          <div style={{ position: "absolute", left: 130, top: 110, fontFamily: INTER }}>
            <div style={{ fontWeight: 800, fontSize: 28, letterSpacing: 3, color: D.cyan }}>OSWORLD · REAL COMPUTER TASKS</div>
            <div style={{ fontWeight: 900, fontSize: 74, letterSpacing: -2.5, color: "#fff", marginTop: 6 }}>Average time per task</div>
          </div>
          {([["ChatGPT computer use (before)", 11, C.dropped, D.warm], ["Skydive", 2, C.two, D.cyan], ["A typical human", 96, C.human, D.mut]] as const).map(([lab, mins, at, c], i) => {
            const w = interpolate(f, [at, at + 24], [0, Math.min(1660, (mins / 11) * 900)], { ...cl, easing: EASE });
            const over = mins > 20;
            return f >= at ? (
              <div key={lab} style={{ position: "absolute", left: 130, top: 330 + i * 200, fontFamily: INTER }}>
                <div style={{ fontWeight: 800, fontSize: 34, color: "#cfd5e0" }}>{lab}</div>
                <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 22 }}>
                  <div style={{ width: w, height: 70, borderRadius: 14, background: over ? `repeating-linear-gradient(90deg, ${c}, ${c} 40px, ${c}aa 40px, ${c}aa 48px)` : c }} />
                  {!over && <div style={{ fontWeight: 900, fontSize: 60, color: c, opacity: fade(f, at + 16) }}>~{minutes(mins)} min</div>}
                </div>
                {over && <div style={{ position: "absolute", left: 1180, top: 52, fontWeight: 900, fontSize: 64, color: "#fff", opacity: fade(f, at + 18), textShadow: "0 4px 20px #000" }}>~1.6 hours</div>}
              </div>
            ) : null;
          })}
          <Pop at={C.accuracy} x={1160} y={520} from="right"><div style={{ background: "rgba(56,217,150,0.15)", border: `2px solid ${D.green}`, color: D.green, fontFamily: INTER, fontWeight: 900, fontSize: 40, padding: "12px 24px", borderRadius: 16 }}>✓ similar accuracy</div></Pop>
        </AbsoluteFill>
      )}
      <Src at={C.numbers + 10}>{bars ? "Source: OpenAI, “Meet Skydive” · OSWorld benchmark" : "Footage & numbers: OpenAI, “Meet Skydive” · 300+ clicks/min said in the launch stream"}</Src>
    </AbsoluteFill>
  );
};

/* safety + privacy (light board) */
const Safety: React.FC = () => {
  const f = useCurrentFrame();
  const flowOn = f < C.pause;
  const node = (at: number, x: number, y: number, ic: string, t: string, sub: string, c: string = L.blue) => (
    <LCard at={at} x={x} y={y} w={470} accent={c}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}><div style={{ width: 66, height: 66, borderRadius: 18, background: `${c}18`, display: "grid", placeItems: "center" }}><Ic n={ic} s={42} c={c} /></div>
        <div><div style={{ fontWeight: 900, fontSize: 36, letterSpacing: -1 }}>{t}</div><div style={{ fontWeight: 600, fontSize: 24, color: L.mut, marginTop: 2 }}>{sub}</div></div></div>
    </LCard>
  );
  const arrow = (at: number, x: number, y: number, rot = 0) => f >= at ? <div style={{ position: "absolute", left: x, top: y, opacity: fade(f, at), transform: `rotate(${rot}deg)` }}><Ic n="arrow" s={70} c={L.blue} /></div> : null;
  const ring = interpolate(f, [C.seconds, C.seconds + sec(3)], [0, 1], cl);
  return (
    <AbsoluteFill>
      <Board />
      {flowOn && <>
        <LHead at={C.ch4 + 40} kicker="Safety · how it checks itself" title={<>Two checks before <span style={{ color: L.blue }}>risky actions</span></>} />
        {node(C.checker - 10, 90, 300, "cursor", "Skydive acts", "click, type, send…", L.ink)}
        {arrow(C.checker, 580, 330)}
        {node(C.checker, 670, 300, "bolt", "Fast checker", "runs in real time")}
        {arrow(C.risky, 860, 440, 90)}
        <Pop at={C.risky} x={920} y={455}><div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 26, color: L.red }}>looks risky?</div></Pop>
        {node(C.slower, 670, 560, "search", "Slower system", "takes a closer look", L.vio)}
        {arrow(C.goes, 580, 590, 180)}
        {node(C.goes, 90, 560, "check", "Action goes through", "only after the check", L.green)}
        {f >= C.checker && f < C.slower && (() => { const x = 670 + ((f - C.checker) * 14) % 470; return <div style={{ position: "absolute", left: x, top: 300, width: 6, height: 120, borderRadius: 4, background: L.blue, boxShadow: `0 0 24px ${L.blue}`, opacity: 0.8 }} />; })()}
        {(() => {
          const pts: [number, number, number][] = [[C.checker - 10, 325, 300], [C.checker + 6, 905, 300], [C.risky, 905, 300], [C.slower + 6, 905, 560], [C.goes - 4, 905, 560], [C.goes + 8, 325, 560]];
          if (f < pts[0][0]) return null;
          let i = 0; while (i + 1 < pts.length && pts[i + 1][0] <= f) i++;
          const A = pts[i], B = pts[Math.min(pts.length - 1, i + 1)];
          const p = B[0] === A[0] ? 1 : interpolate(f, [A[0], B[0]], [0, 1], { ...cl, easing: EASE });
          const col = f >= C.goes + 8 ? L.green : f >= C.risky ? L.red : L.blue;
          return <div style={{ position: "absolute", left: lerp(A[1], B[1], p) - 12, top: lerp(A[2], B[2], p) - 12, width: 24, height: 24, borderRadius: 99, background: col, boxShadow: `0 0 0 6px ${col}33, 0 0 30px ${col}`, zIndex: 5 }} />;
        })()}
      </>}
      {!flowOn && <>
        <LHead at={C.pause} kicker="Safety · you stay in charge" title={<>It <span style={{ color: L.blue }}>pauses</span>. You take over.</>} />
        <LCard at={C.pause} x={90} y={290} w={520} h={360} accent={L.gold}>
          <div style={{ fontWeight: 800, fontSize: 28, color: L.mut }}>Before it sends or deletes</div>
          <div style={{ display: "flex", alignItems: "center", gap: 26, marginTop: 20 }}>
            <svg width={150} height={150} viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" stroke="#EEE" strokeWidth="10" fill="none" /><circle cx="50" cy="50" r="42" stroke={L.gold} strokeWidth="10" fill="none" strokeDasharray={264} strokeDashoffset={264 * (1 - ring)} transform="rotate(-90 50 50)" strokeLinecap="round" /><text x="50" y="60" textAnchor="middle" fontFamily={INTER} fontWeight={900} fontSize="30" fill={L.ink}>{Math.max(0, 3 - Math.floor(ring * 3))}s</text></svg>
            <div style={{ fontWeight: 900, fontSize: 40, lineHeight: 1.1 }}>pauses a few seconds so you can check</div>
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 18 }}><Chip on={f >= C.pause + 10} icon="mail" c={L.gold}>Send</Chip><Chip on={f >= nth(C.pause, 7)} icon="x" c={L.red}>Delete</Chip></div>
        </LCard>
        <LCard at={C.mousemove} x={640} y={290} w={510} h={170} accent={L.green}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}><Ic n="mouse" s={70} c={L.green} /><div style={{ fontWeight: 900, fontSize: 38, lineHeight: 1.1 }}>Move your mouse → <span style={{ color: L.green }}>control is back</span></div></div>
        </LCard>
        <LCard at={C.stop} x={640} y={480} w={510} h={170} accent={L.red}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ padding: "12px 20px", borderRadius: 14, background: L.red, color: "#fff", fontWeight: 900, fontSize: 30, display: "flex", gap: 10, alignItems: "center" }}><Ic n="stop" s={30} c="#fff" />Stop</div>
            <div style={{ fontWeight: 800, fontSize: 30, color: L.mut }}>or</div>
            {[0, 1].map((i) => <div key={i} style={{ padding: "12px 16px", borderRadius: 12, border: `3px solid ${L.ink}`, borderBottomWidth: f >= C.esc + i * 8 && f < C.esc + i * 8 + 5 ? 3 : 8, fontFamily: MONO, fontWeight: 700, fontSize: 30, opacity: f >= C.esc ? 1 : 0.35 }}>esc</div>)}
          </div>
        </LCard>
      </>}
      <Src at={C.ch4} dark={false}>Source: OpenAI, “Meet Skydive”</Src>
    </AbsoluteFill>
  );
};
const Privacy: React.FC = () => {
  const f = useCurrentFrame();
  const tabs = f >= C.advice;
  const closeP = fade(f, C.banking + 14, 10);
  return (
    <AbsoluteFill>
      <Board />
      {!tabs && <>
        <LHead at={C.catch2} kicker="Privacy · the catch" title={<>What's kept — and <span style={{ color: L.red }}>when</span></>} />
        <LCard at={C.catch2 + 30} x={90} y={290} w={500} h={500} accent={L.green}>
          <div style={{ fontWeight: 900, fontSize: 34, color: L.green, letterSpacing: 1 }}>NOT SAVED</div>
          {([["image", "Screen images", 0], ["film", "Live video", 1], ["mic", "Mic audio", 2]] as const).map(([ic, t, i]) => {
            const d0 = C.notsaved + 22 + i * 7;
            const dp = interpolate(f, [d0, d0 + 14], [0, 1], { ...cl, easing: Easing.bezier(0.5, 0, 0.9, 0.6) });
            return <div key={t} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 26, opacity: fade(f, C.catch2 + 40 + i * 28) * (1 - dp * 0.9), transform: `translate(${dp * (180 - i * 20)}px, ${dp * (300 - i * 90)}px) scale(${1 - dp * 0.6}) rotate(${dp * 25}deg)` }}><Ic n={ic} s={46} c={L.ink} /><span style={{ fontWeight: 800, fontSize: 38 }}>{t}</span></div>;
          })}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 26, display: "flex", flexDirection: "column", alignItems: "center", opacity: fade(f, C.notsaved + 8), transform: `scale(${1 + 0.08 * [0, 1, 2].reduce((m, i) => { const r = f - (C.notsaved + 36 + i * 7); return m + (r >= 0 && r < 8 ? Math.sin((r / 8) * Math.PI) : 0); }, 0)})` }}><Ic n="trash" s={86} c={L.green} w={3} /><div style={{ fontWeight: 800, fontSize: 24, color: L.green, marginTop: 4 }}>not kept</div></div>
        </LCard>
        <LCard at={C.flags} x={630} y={290} w={520} h={500} accent={L.red}>
          <div style={{ fontWeight: 900, fontSize: 30, color: L.red, letterSpacing: 1 }}>IF A SAFETY CHECK FLAGS IT,<br />OPENAI MAY KEEP</div>
          {([["doc", "A transcript of what you said", C.transcript], ["screen", "A text summary of your screen", C.summary], ["list", "A record of what Skydive did", C.record]] as const).map(([ic, t, at]) => (
            <div key={t} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 26, opacity: fade(f, at), transform: `translateX(${(1 - fade(f, at)) * 30}px)` }}><Ic n={ic} s={44} c={L.red} /><span style={{ fontWeight: 800, fontSize: 32, lineHeight: 1.1 }}>{t}</span></div>
          ))}
        </LCard>
        <Pop at={C.train} x={90} y={820} w={1060}><div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: L.ink, background: "#fff", border: `2px solid ${L.line}`, borderRadius: 18, padding: "16px 24px" }}>In the stream: <span style={{ color: L.blue }}>they don't train on the video or audio</span></div></Pop>
      </>}
      {tabs && <>
        <LHead at={C.advice} kicker="My advice" title={<>Close private tabs <span style={{ color: L.blue }}>before</span> you start</>} />
        <div style={{ position: "absolute", left: 90, top: 340, width: 1060, height: 420, borderRadius: 22, background: "#fff", boxShadow: "0 24px 60px rgba(30,40,90,0.14)", overflow: "hidden", fontFamily: INTER }}>
          <div style={{ display: "flex", gap: 8, padding: "16px 16px 0", background: "#EEF0F5" }}>
            {[["bank", "My Bank — Accounts", true], ["mail", "Inbox", false], ["doc", "Project notes", false]].map(([ic, t, bank], i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 20px", borderRadius: "14px 14px 0 0", background: i === 0 ? "#fff" : "#E2E5EC", fontWeight: 700, fontSize: 24, color: "#333", width: bank ? 360 * (1 - closeP) : 280, opacity: bank ? 1 - closeP : 1, overflow: "hidden", whiteSpace: "nowrap" }}>
                <Ic n={ic as string} s={26} c={bank ? L.red : "#666"} />{t}{bank && <span style={{ marginLeft: "auto", width: 30, height: 30, borderRadius: 99, display: "grid", placeItems: "center", background: f >= C.banking + 8 ? L.red : "transparent" }}><Ic n="x" s={20} c={f >= C.banking + 8 ? "#fff" : "#666"} /></span>}
              </div>
            ))}
          </div>
          <div style={{ padding: 40, fontWeight: 900, fontSize: 54, color: closeP > 0.5 ? L.green : L.red, letterSpacing: -1.5 }}>{closeP > 0.5 ? "✓ Nothing private on screen" : "Balance: $ ••••••"}</div>
        </div>
        <Ghost keys={[[C.advice, 700, 700], [C.banking + 6, 90 + 16 + 330, 340 + 34], [C.banking + 8, 90 + 16 + 330, 340 + 34, true]]} />
      </>}
      <Src at={C.catch2} dark={false}>Source: OpenAI, “Meet Skydive” · training note from the launch stream</Src>
    </AbsoluteFill>
  );
};

/* access + price (light board) */
const Access: React.FC = () => {
  const f = useCurrentFrame();
  const stage = f >= C.limits ? 2 : f >= C.pro ? 1 : 0;
  return (
    <AbsoluteFill>
      <Board />
      {stage === 0 && <>
        <LHead at={C.ch5 + 40} kicker="Who can use it" title="Platforms" />
        <LCard at={C.mac} x={90} y={300} w={500} h={300} accent={L.green}>
          <div style={{ transform: `rotate(${(1 - pop(f, C.mac, 16)) * -40}deg) scale(${pop(f, C.mac, 16)})` }}><Logo n="apple" s={90} c={L.ink} /></div><div style={{ fontWeight: 900, fontSize: 56, marginTop: 14 }}>Mac</div><div style={{ fontWeight: 800, fontSize: 30, color: L.green }}>✓ available now</div>
        </LCard>
        <LCard at={C.windows} x={630} y={300} w={500} h={300} accent={L.gold}>
          <div style={{ opacity: 0.45 + 0.25 * Math.sin(f / 8), filter: "grayscale(0.4)", transform: `scale(${pop(f, C.windows, 16)})` }}><Logo n="windows" s={90} /></div><div style={{ fontWeight: 900, fontSize: 56, marginTop: 14 }}>Windows</div><div style={{ fontWeight: 800, fontSize: 30, color: L.gold }}>coming{f >= C.nodate ? " · no date yet" : ""}</div>
        </LCard>
      </>}
      {stage === 1 && <>
        <LHead at={C.pro} kicker="Who can use it" title="Plans & regions" />
        <LCard at={C.pro} x={90} y={290} w={1060} accent={L.blue}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}><div style={{ fontWeight: 900, fontSize: 48 }}>ChatGPT <span style={{ color: L.blue }}>Pro</span></div>
            <div style={{ marginLeft: "auto", display: "flex", gap: 10 }}>{["Europe (EEA)", "UK", "Switzerland"].map((t, i) => <div key={t} style={{ padding: "10px 16px", borderRadius: 12, background: "#FDECEC", color: L.red, fontWeight: 800, fontSize: 24, textDecoration: "line-through", opacity: fade(f, C.europe + i * 6) }}>{t}</div>)}</div></div>
          <div style={{ fontWeight: 700, fontSize: 28, color: L.mut, marginTop: 8 }}>everywhere except these</div>
        </LCard>
        <LCard at={C.business} x={90} y={480} w={1060} accent={L.vio}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}><div style={{ fontWeight: 900, fontSize: 48 }}>Business <span style={{ color: L.vio }}>Premium</span></div><div style={{ marginLeft: "auto", fontWeight: 800, fontSize: 30, color: L.vio }}><Ic n="globe" s={34} c={L.vio} /></div><div style={{ fontWeight: 800, fontSize: 30, color: L.vio }}>everywhere</div></div>
        </LCard>
        <div style={{ position: "absolute", left: 90, top: 680, display: "flex", gap: 16 }}>
          {["Australia", "India", "US"].map((t, i) => <Pop key={t} at={C.australia + i * 7} x={i * 260} y={0}><div style={{ padding: "18px 30px", borderRadius: 16, background: L.green, color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 40 }}>✓ {t}</div></Pop>)}
        </div>
      </>}
      {stage === 2 && f < C.start && <>
        <LHead at={C.limits} kicker="What it costs" title={<>Uses your normal <span style={{ color: L.blue }}>ChatGPT limits</span></>} />
        <LCard at={C.p100} x={90} y={290} w={500} h={404} accent={L.blue}>
          <div style={{ fontWeight: 800, fontSize: 30, color: L.mut }}>Pro</div>
          <div style={{ fontWeight: 900, fontSize: 96, letterSpacing: -4, fontVariantNumeric: "tabular-nums" }}>${Math.round(interpolate(f, [C.p100, C.p100 + 20], [0, 100], { ...cl, easing: EASE }))}<span style={{ fontSize: 36, color: L.mut }}>/mo</span></div>
          <div style={{ fontWeight: 900, fontSize: 44, color: L.blue, marginTop: 16, opacity: fade(f, C.h5) }}>~5 h of Skydive</div>
          <div style={{ fontWeight: 700, fontSize: 28, color: L.mut, opacity: fade(f, C.h5) }}>a week</div>
          <div style={{ marginTop: 12, height: 18, borderRadius: 9, background: "#EEF1F7", overflow: "hidden" }}><div style={{ height: "100%", width: `${interpolate(f, [C.h5, C.h5 + 24], [0, 20], { ...cl, easing: EASE })}%`, background: L.blue }} /></div>
        </LCard>
        <LCard at={C.p500} x={630} y={290} w={520} h={404} accent={L.vio}>
          <div style={{ fontWeight: 800, fontSize: 30, color: L.mut }}>Pro</div>
          <div style={{ fontWeight: 900, fontSize: 96, letterSpacing: -4, fontVariantNumeric: "tabular-nums" }}>${Math.round(interpolate(f, [C.p500, C.p500 + 24], [0, 500], { ...cl, easing: EASE }))}<span style={{ fontSize: 36, color: L.mut }}>/mo</span></div>
          <div style={{ fontWeight: 900, fontSize: 44, color: L.vio, marginTop: 16, opacity: fade(f, C.h25) }}>~25 h · Default</div>
          <div style={{ marginTop: 10, height: 18, borderRadius: 9, background: "#EEF1F7", overflow: "hidden" }}><div style={{ height: "100%", width: `${interpolate(f, [C.h25, C.h25 + 30], [0, 100], { ...cl, easing: EASE })}%`, background: L.vio }} /></div>
          <div style={{ marginTop: 12, display: "inline-flex", gap: 8, alignItems: "center", padding: "8px 16px", borderRadius: 12, background: L.vio, color: "#fff", fontWeight: 900, fontSize: 28, opacity: fade(f, C.fastest) }}><Ic n="bolt" s={28} c="#fff" />only plan with Fastest mode</div>
        </LCard>
        <LCard at={C.plus} x={90} y={722} w={1060} accent={L.gold}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Ic n="gift" s={60} c={L.gold} />
            <div><div style={{ fontWeight: 900, fontSize: 36 }}>Plus & Business Standard: some free time over the holidays</div><div style={{ fontWeight: 700, fontSize: 26, color: L.mut, opacity: fade(f, C.notout) }}>said in the launch stream · details not out yet</div></div></div>
        </LCard>
      </>}
      {f >= C.start && <>
        <ChatApp press={C.clickit + 6} listenFrom={C.clickit + 10} />
        <Ghost keys={[[C.start, 1000, 500], [C.bottomleft, 180 + 330 - 22 - 31, 80 + 50 + 830 - 22 - 31], [C.clickit + 6, 180 + 330 - 22 - 31, 80 + 50 + 830 - 22 - 31, true]]} />
        <Pop at={C.icon} x={560} y={830} from="left"><div style={{ display: "flex", gap: 14, alignItems: "center", background: "#111", color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 44, padding: "16px 28px", borderRadius: 18 }}>← new icon, bottom left, next to your profile</div></Pop>
        <Tag at={C.start}>How to start · update the ChatGPT Mac app</Tag>
      </>}
      {f < C.start && <Src at={C.ch5} dark={false}>Sources: OpenAI, “Meet Skydive”; TechCrunch (plan prices); holiday free time from the launch stream</Src>}
    </AbsoluteFill>
  );
};

/* five prompts (dark, full screen, big and screenshot-able) */
const PROMPTS: [K, string, string][] = [
  ["p1", "folder", "Open my Downloads folder and sort everything into folders by file type."],
  ["p2", "mail", "Open Gmail and draft a reply to my latest email saying I'll send the file by Friday — and don't send it."],
  ["p3", "image", "Open Canva and make a YouTube thumbnail with the words “ChatGPT took over my laptop”."],
  ["p4", "chart", "I've never used Excel. Show me on screen, step by step, how to make a pie chart — and circle each button before you click it."],
  ["p5", "note", "Open my Notes app and turn the notes from today's meeting into a to-do list."],
];
const APPC = ["#3b82f6", "#EA4335", "#7D2AE8", "#107C41", "#E9B949"];
const Prompts: React.FC = () => {
  const f = useCurrentFrame();
  let cur = -1;
  PROMPTS.forEach(([k], i) => { if (f >= C[k]) cur = i; });
  const ends = [C.p2, C.p3, C.p4, C.p5, C.pattern];
  const sum = f >= C.pattern;
  const flash = f >= C.shotpart && f < C.shotpart + 6;
  return (
    <AbsoluteFill>
      <Dark tint="#16123a" />
      {cur < 0 && <>
        <KW at={C.fivep} n={5} y={330} size={130} hi={[0, 1]} text={["5", "prompts", "I'd", "try", "first"]} />
        <Pop at={C.shotpart} x={0} y={620} w={1920} from="scale"><div style={{ textAlign: "center" }}><span style={{ display: "inline-flex", gap: 16, alignItems: "center", background: D.warm, color: "#111", fontFamily: INTER, fontWeight: 900, fontSize: 56, padding: "16px 34px", borderRadius: 20, transform: "rotate(-3deg)" }}><Ic n="image" s={56} c="#111" />Screenshot this part</span></div></Pop>
      </>}
      {cur >= 0 && !sum && (() => {
        const [k, ic, text] = PROMPTS[cur];
        const a = C[k];
        const words = nth(a, 3);
        return (
          <>
            <div style={{ position: "absolute", left: 120, top: 90, display: "flex", gap: 14 }}>
              {PROMPTS.map((_, i) => <div key={i} style={{ width: 70, height: 70, borderRadius: 18, display: "grid", placeItems: "center", fontFamily: MONO, fontWeight: 700, fontSize: 34, background: i === cur ? D.cyan : i < cur ? "rgba(98,230,255,0.25)" : "rgba(255,255,255,0.08)", color: i === cur ? "#06121a" : "#fff" }}>{i + 1}</div>)}
            </div>
            <Pop at={a} x={120} y={250} w={1680} from="up">
              <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: INTER, fontWeight: 800, fontSize: 30, letterSpacing: 3, color: D.cyan }}>
                <div style={{ width: 64, height: 64, borderRadius: 16, display: "grid", placeItems: "center", background: k === "p2" ? "#fff" : APPC[cur], transform: `rotate(${(1 - pop(f, a + 4, 14)) * -90}deg) scale(${pop(f, a + 4, 14)})` }}>{k === "p2" ? <Logo n="gmail" s={42} /> : <Ic n={ic} s={40} c="#fff" />}</div>PROMPT {cur + 1}
              </div>
              <div style={{ perspective: 1800, marginTop: 26 }}>
                <div style={{ background: "#fff", borderRadius: 40, padding: "40px 50px", display: "flex", gap: 30, alignItems: "flex-start", boxShadow: `0 40px 120px ${D.cyan}33`, transform: `rotateX(${(1 - pop(f, a, 18)) * 22}deg) rotateY(${Math.sin((f - a) / 50) * 2}deg)`, transformOrigin: "50% 0" }}>
                  <div style={{ width: 70, height: 70, borderRadius: 20, flex: "none", background: "#fff", border: "2px solid #eee", display: "grid", placeItems: "center" }}><Logo n="chatgpt" s={50} /></div>
                  <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: text.length > 100 ? 54 : 62, lineHeight: 1.18, color: "#111", letterSpacing: -1.2 }}><Typed text={text} a={words} b={ends[cur] - 14} /></div>
                </div>
              </div>
            </Pop>
          </>
        );
      })()}
      {sum && <>
        <div style={{ position: "absolute", left: 0, right: 0, top: 200, display: "flex", justifyContent: "center", gap: 30 }}>
          {[["Clear task", C.cleartask], ["Clear app", nth(C.cleartask, 2)], ["Clear finish line", nth(C.cleartask, 4)]].map(([t, at]) => (
            <Pop key={t as string} at={at as number} x={0} y={0} from="scale" style={{ position: "relative" }}><div style={{ display: "flex", gap: 14, alignItems: "center", padding: "26px 36px", borderRadius: 24, background: "rgba(56,217,150,0.14)", border: `3px solid ${D.green}`, fontFamily: INTER, fontWeight: 900, fontSize: 54, color: "#fff" }}><Ic n="check" s={54} c={D.green} w={5} />{t as string}</div></Pop>
          ))}
        </div>
        <Pop at={C.sends} x={360} y={520} w={1200} from="up">
          <div style={{ display: "flex", alignItems: "center", gap: 30, padding: "34px 44px", borderRadius: 30, background: "rgba(255,90,95,0.12)", border: `3px solid ${D.red}`, fontFamily: INTER }}>
            <div style={{ width: 130, height: 130, flex: "none", background: D.red, clipPath: "polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%)", display: "grid", placeItems: "center", color: "#fff", fontWeight: 900, fontSize: 34 }}>STOP</div>
            <div><div style={{ fontWeight: 900, fontSize: 52, color: "#fff", letterSpacing: -1.5 }}>Sends · pays · deletes?</div><div style={{ fontWeight: 800, fontSize: 40, color: D.red, opacity: fade(f, C.stopwait) }}>“Stop and wait for me.”</div></div>
          </div>
        </Pop>
      </>}
      {flash && <AbsoluteFill style={{ background: "#fff", opacity: 0.8 - (f - C.shotpart) * 0.13 }} />}
    </AbsoluteFill>
  );
};

/* the moment: Ryan + Steve & Danny */
const SD = "b/l2/sd.mp4";
const Moment: React.FC = () => {
  const f = useCurrentFrame();
  const clip = f >= C.video;
  const sdShot = (from: number, at: number, dur: number) => (
    <Sequence from={at} durationInFrames={dur} layout="none"><OffthreadVideo muted src={staticFile(SD)} startFrom={sec(from)} style={{ position: "absolute", width: 1920, height: 1080 }} /></Sequence>
  );
  return (
    <AbsoluteFill style={{ background: "#0b0907" }}>
      {!clip && <>
        <Dark tint="#2b1b0c" grid={false} />
        <Pop at={C.ryan} x={160} y={170} w={1600}>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, letterSpacing: 4, color: D.warm }}>RYAN · BUILDS SKYDIVE AT OPENAI</div>
        </Pop>
        <div style={{ position: "absolute", left: 160, top: 250, width: 1600, fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 72, lineHeight: 1.2, color: "#fff" }}>
          {f >= C.ryan && f < C.pain - 14 && <div style={{ position: "absolute", top: 120, opacity: Math.min(fade(f, C.ryan, 10), 1 - fade(f, C.pain - 24, 10)), transform: `scale(${0.9 + 0.1 * pop(f, C.ryan, 14)})`, fontStyle: "normal", fontFamily: INTER, fontWeight: 900, fontSize: 200, letterSpacing: -8, color: "#fff" }}>Ryan<span style={{ color: D.warm }}>.</span></div>}
          {f >= C.pain - 20 && <div style={{ opacity: fade(f, C.pain - 20, 14) }}>About 10 years ago he started getting <span style={{ color: D.warm }}>serious pain</span> in both hands and arms…</div>}
          {f >= C.impossible - 30 && <div style={{ marginTop: 34, opacity: fade(f, C.impossible - 30, 14) }}>…a normal day of keyboard work was <span style={{ color: D.warm }}>close to impossible.</span></div>}
        </div>
        <Pop at={C.tools} x={160} y={800}><div style={{ display: "inline-flex", gap: 14, alignItems: "center", fontFamily: INTER, fontWeight: 800, fontSize: 38, color: "#fff", background: "rgba(255,179,107,0.14)", border: `2px solid ${D.warm}`, padding: "14px 26px", borderRadius: 16 }}><Ic n="heart" s={40} c={D.warm} />He's spent the years since building accessibility tools</div></Pop>
        <Src at={C.ryan}>Ryan's own account, OpenAI launch stream</Src>
      </>}
      {clip && <>
        {sdShot(20.6, C.video, C.cut - C.video)}
        {sdShot(30.9, C.cut, C.zoom - C.cut)}
        {sdShot(41.2, C.zoom, C.raise - C.zoom)}
        {sdShot(60.5, C.raise, C.exp + 20 - C.raise)}
        {/* real audio insert */}
        <Sequence from={INS_AT + GAP} durationInFrames={INS} layout="none"><OffthreadVideo src={staticFile(SD)} startFrom={sec(SD_IN)} style={{ position: "absolute", width: 1920, height: 1080 }} /></Sequence>
        {sdShot(147.6, INS_AT + GAP + INS, C.workback - (INS_AT + GAP + INS))}
        {sdShot(233.6, C.workback, C.ch8 - C.workback + 6)}
        <Pop at={C.video} until={C.cut} x={90} y={70} from="left"><div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: INTER, fontWeight: 900, fontSize: 62, color: "#fff", textShadow: "0 4px 24px #000" }}>Danny & Steve · editing in <Logo n="premiere" s={70} /><span style={{ color: "#9999FF" }}>Premiere Pro</span>, by voice</div></Pop>
        {[[C.cut, "“Cut here”"], [C.zoom, "“Zoom in on Danny”"], [C.raise, "“Raise Steve's audio by 2”"], [C.exp, "“Export”"]].map(([at, t], i, arr) => (
          <Pop key={i} at={at as number} until={(arr[i + 1]?.[0] as number) ?? INS_AT + GAP} x={90} y={180} from="left"><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, background: "rgba(0,0,0,0.65)", color: "#fff", padding: "10px 24px", borderRadius: 16 }}>{t as string}</div></Pop>
        ))}
        <Pop at={INS_AT + GAP + 2} until={INS_AT + GAP + INS} x={90} y={70} from="left"><div style={{ display: "inline-flex", gap: 12, alignItems: "center", fontFamily: INTER, fontWeight: 800, fontSize: 30, background: D.red, color: "#fff", padding: "10px 18px", borderRadius: 12 }}>● REAL CLIP · listen</div></Pop>
        <KW at={C.cantuse} n={7} y={760} size={78} until={C.workback} hi={[4, 5, 6]} />
        <KW at={C.workback} n={4} y={760} size={110} hi={[1, 2, 3]} hc={D.warm} />
        <Src at={C.video}>Footage: OpenAI · Steve Way & Danny Kurtzman</Src>
      </>}
    </AbsoluteFill>
  );
};

/* next video teaser */
const NextVideo: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Dark tint="#1a1440" />
      <Pop at={C.agent} x={0} y={120} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 32, letterSpacing: 4, color: D.vio }}>SKYDIVE IS JUST ONE AI AGENT</div></Pop>
      <KW at={C.whatis} n={5} y={190} size={120} hi={[3, 4]} hc={D.vio} text={["what", "even", "is", "an", "AI"]} />
      <div style={{ position: "absolute", left: 310, top: 420, display: "flex", gap: 60, alignItems: "center" }}>
        <Pop at={C.chatbots} x={0} y={0} style={{ position: "relative" }}><div style={{ width: 520, height: 300, borderRadius: 30, background: "rgba(255,255,255,0.06)", border: "2px solid #444", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, fontFamily: INTER, fontWeight: 900, fontSize: 50, color: "#cfd3dc" }}><Ic n="chat" s={100} c="#cfd3dc" />Chatbot: talks</div></Pop>
        <Pop at={C.chatbots + 10} x={0} y={0} style={{ position: "relative" }}><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 60, color: D.mut }}>vs</div></Pop>
        <Pop at={C.chatbots + 16} x={0} y={0} style={{ position: "relative" }}><div style={{ width: 520, height: 300, borderRadius: 30, background: "rgba(169,139,255,0.14)", border: `3px solid ${D.vio}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, fontFamily: INTER, fontWeight: 900, fontSize: 50, color: "#fff", boxShadow: `0 0 80px ${D.vio}44` }}><Ic n="robot" s={100} c={D.vio} />Agent: does</div></Pop>
      </div>
      {f >= C.everyapp && <div style={{ position: "absolute", left: 0, right: 0, top: 790, display: "flex", justifyContent: "center", gap: 18 }}>
        {(["chatgpt", "gmail", "chrome", "illustrator", "photoshop", "premiere", "youtube", "instagram"] as const).map((n, i) => { const p = pop(f, C.everyapp + i * 3, 8); return <div key={i} style={{ width: 90, height: 90, borderRadius: 22, background: "#fff", display: "grid", placeItems: "center", transform: `scale(${p}) translateY(${Math.sin((f + i * 6) / 10) * 4}px)`, position: "relative" }}><Logo n={n} s={58} /><div style={{ position: "absolute", right: -8, top: -8, width: 34, height: 34, borderRadius: 99, background: D.vio, display: "grid", placeItems: "center", opacity: fade(f, C.everyapp + 30 + i * 2) }}><Ic n="sparkle" s={22} c="#fff" /></div></div>; })}
      </div>}
    </AbsoluteFill>
  );
};
const SubscribeBtn: React.FC<{ at: number; click: number; bell: number; x?: number; y?: number }> = ({ at, click, bell, x = 560, y = 430 }) => {
  const f = useCurrentFrame();
  const done = f >= click;
  const ring = f >= bell ? Math.sin((f - bell) * 1.3) * 18 * Math.max(0, 1 - (f - bell) / 24) : 0;
  return (
    <Pop at={at} x={x} y={y} w={800} from="scale">
      <div style={{ display: "flex", gap: 22, justifyContent: "flex-start", alignItems: "center" }}>
        <div style={{ padding: "26px 54px", borderRadius: 999, background: done ? "#2b2b2b" : "#FF0033", color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 56, transform: `scale(${f >= click && f < click + 6 ? 0.92 : 1})` }}>{done ? "Subscribed" : "Subscribe"}</div>
        <div style={{ width: 120, height: 120, borderRadius: 99, background: "#fff", display: "grid", placeItems: "center", transform: `rotate(${ring}deg)` }}><Ic n="bell" s={70} c={f >= bell ? "#FF0033" : "#222"} /></div>
      </div>
    </Pop>
  );
};
/* like + share: a YouTube-style action bar; the ghost cursor comes back and clicks Like on "hit like" */
const ActionBar: React.FC = () => {
  const f = useCurrentFrame();
  const liked = f >= C.like + 4;
  const lp = pop(f, C.like + 4, 10);
  const X = 90, Y = 840;
  return (
    <>
      <Pop at={C.cta + 6} x={X} y={Y} from="up">
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 30px", borderRadius: 999, background: liked ? "#fff" : "rgba(30,32,40,0.9)", color: liked ? "#0F0F0F" : "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 36, transform: `scale(${liked ? 1 + 0.12 * Math.sin(Math.min(1, lp) * Math.PI) : 1})` }}><Ic n="thumb" s={44} c={liked ? "#0F0F0F" : "#fff"} />{liked ? "Liked" : "Like"}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 30px", borderRadius: 999, background: f >= C.share + 6 ? D.green : "rgba(30,32,40,0.9)", color: f >= C.share + 6 ? "#062016" : "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 36 }}><Ic n="share" s={40} c={f >= C.share + 6 ? "#062016" : "#fff"} />Share with one friend</div>
        </div>
      </Pop>
      {liked && f < C.like + 30 && Array.from({ length: 10 }).map((_, i) => { const r = f - C.like - 4; const an = (i / 10) * Math.PI * 2; return <div key={i} style={{ position: "absolute", left: X + 70 + Math.cos(an) * r * 6, top: Y + 40 + Math.sin(an) * r * 6, width: 12, height: 12, borderRadius: 99, background: i % 2 ? D.cyan : "#fff", opacity: 1 - r / 26 }} />; })}
      <Ghost keys={[[C.cta, 1900, 1100], [C.like - 6, X + 70, Y + 40], [C.like + 4, X + 70, Y + 40, true], [C.share, X + 330, Y + 40], [C.share + 6, X + 330, Y + 40, true], [C.comments, X + 360, Y + 60]]} />
    </>
  );
};
/* next video: a 3D thumbnail flies in beside him */
const NextThumb: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const p = interpolate(f - at, [0, 24], [0, 1], { ...cl, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  if (f < at) return null;
  const ry = lerp(60, 14, p) + Math.sin((f - at) / 30) * 3, rx = lerp(-20, 4, p);
  return (
    <div style={{ position: "absolute", left: 70, top: 270, perspective: 1600 }}>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 26, letterSpacing: 3, color: D.vio, marginBottom: 14, opacity: fade(f, at + 10) }}>NEXT VIDEO ▸</div>
      <div style={{ width: 640, height: 360, borderRadius: 22, overflow: "hidden", position: "relative", transform: `translateX(${(1 - p) * -500}px) rotateY(${ry}deg) rotateX(${rx}deg)`, transformOrigin: "0 50%", boxShadow: `0 40px 90px rgba(0,0,0,0.6), 0 0 60px ${D.vio}55`, background: "linear-gradient(135deg, #1b1240, #3a1f8a 60%, #0c0a24)", opacity: Math.min(1, p * 2) }}>
        <div style={{ position: "absolute", right: -40, top: 40, opacity: 0.9 }}><Ic n="robot" s={330} c={D.vio} w={2.2} /></div>
        <div style={{ position: "absolute", left: 34, top: 40, width: 420, fontFamily: INTER, fontWeight: 900, fontSize: 66, lineHeight: 1, letterSpacing: -2.5, color: "#fff" }}>What AI <span style={{ color: D.cyan }}>agents</span> really are</div>
        <div style={{ position: "absolute", left: 34, bottom: 30, display: "flex", gap: 10 }}>{(["chatgpt", "gmail", "chrome"] as const).map((n) => <div key={n} style={{ width: 54, height: 54, borderRadius: 14, background: "#fff", display: "grid", placeItems: "center" }}><Logo n={n} s={36} /></div>)}</div>
        <div style={{ position: "absolute", right: 14, bottom: 12, background: "rgba(0,0,0,0.8)", color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 20, padding: "3px 8px", borderRadius: 6 }}>coming soon</div>
      </div>
    </div>
  );
};
/* subscribe: channel card + the cursor clicks Subscribe and the bell; he pops up in front on the right */
const SubEnd: React.FC = () => {
  const f = useCurrentFrame();
  const a = C.subscribe - 4, click = C.subscribe + 22;
  return (
    <AbsoluteFill>
      <Dark tint="#2a0d14" />
      <Pop at={a} x={110} y={250} from="left">
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 120, height: 120, borderRadius: 99, background: `linear-gradient(135deg, ${D.cyan}, ${D.blue})`, display: "grid", placeItems: "center", fontFamily: INTER, fontWeight: 900, fontSize: 54, color: "#06121a" }}>K</div>
          <div><div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: INTER, fontWeight: 900, fontSize: 60, color: "#fff", letterSpacing: -2 }}>AI with Kalyan <Logo n="youtube" s={56} /></div><div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: D.mut }}>AI tools, tested and explained simply</div></div>
        </div>
      </Pop>
      <SubscribeBtn at={a + 4} click={click} bell={C.bell} x={110} y={450} />
      <Ghost keys={[[a, 900, 1000], [click - 8, 300, 510], [click, 300, 510, true], [C.bell - 6, 560, 510], [C.bell, 560, 510, true]]} />
      <FreeCut dx={470} dy={40} sc={0.98} at={a} glow="#FF0033" />
    </AbsoluteFill>
  );
};
const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const a = VOICE_END;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={a} durationInFrames={L2_FRAMES - a} layout="none"><OffthreadVideo muted src={staticFile(AIC("ai_land.mp4"))} playbackRate={0.6} style={{ filter: "saturate(0.84) contrast(0.95) brightness(0.98)",  position: "absolute", width: 1920, height: 1080 }} /></Sequence>
      <AbsoluteFill style={{ background: `rgba(4,8,16,${interpolate(f, [a, a + 50, a + 70], [0, 0, 0.62], cl)})` }} />
      <Tag at={a + 2} until={a + 60}>AI-generated scene</Tag>
      <Pop at={a + 60} x={0} y={250} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 120, letterSpacing: -4, color: "#fff" }}>AI with <span style={{ color: D.cyan }}>Kalyan</span></div></Pop>
      <Pop at={a + 70} x={0} y={460} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 52, color: "#fff", textShadow: "0 4px 24px #000" }}>Setup guides & prompts: <span style={{ color: D.cyan }}>aiwithkalyan.com</span></div></Pop>
      <Pop at={a + 80} x={0} y={600} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 42, color: "#dfe4ee", textShadow: "0 4px 24px #000" }}>💬 Comment the first task you'd give Skydive</div></Pop>
      <AbsoluteFill style={{ background: "#000", opacity: fade(f, L2_FRAMES - 16, 16) }} />
    </AbsoluteFill>
  );
};

/* ===================== TIMELINE ===================== */
const SEGS = (): Seg[] => [
  { a: 0, mode: "full", el: <Intro /> },
  { a: C.movie, mode: "full", el: <NotAMovie /> },
  { a: C.openai, mode: "full", el: <Launched /> },
  { a: C.called, mode: "full", el: <Called /> },
  { a: C.sky - 2, mode: "full", el: <Reveal /> },
  { a: C.notnew - 4, mode: "face", el: <><Side at={C.notnew} until={C.slow} kicker="AI using your computer" icon="cursor">Not new</Side><KW at={C.slow} n={2} y={820} size={110} hi={[1]} hc={D.warm} /></> },
  { a: C.slow + 14, mode: "full", el: <SlowLoop /> },
  { a: C.demo1, mode: "full", el: <ClockDemo mode="teaser" /> },
  { a: C.realdeal, mode: "face", zoom: 1, el: <><Side at={nth(C.realdeal, 3)} side="l" icon="check" color={D.green}>Real deal?</Side><Side at={C.shiny} side="r" icon="sparkle" color={D.warm}>Shiny demo?</Side></> },
  { a: C.findout, mode: "face", zoom: 1.28, el: <Behind at={C.findout} n={3} y={50} size={185} hi={[2]} /> },
  { a: C.agenda, mode: "full", el: <Agenda /> },
  { a: C.ch1, mode: "full", el: <WhatItIs /> },
  { a: C.interrupt, mode: "full", el: <Interrupt /> },
  { a: C.ch2, mode: "full", el: <Fly at={C.ch2} from="below"><Game /></Fly> },
  { a: C.gmail, mode: "full", el: <Fly at={C.gmail} from="right" tilts={[C.send + 8]}><Mail /></Fly> },
  { a: C.fun, mode: "full", el: <Fly at={C.fun} from="left" tilts={[nth(C.square, 3), C.wrote]}><ClockDemo mode="demo" /></Fly> },
  { a: C.point, mode: "face", el: <><Behind at={C.point} n={4} y={60} size={150} until={C.software} hi={[3]} hc={D.warm} /><KW at={C.software} n={6} y={800} size={84} until={nth(C.want, -7)} hi={[4]} /><KW at={nth(C.want, -7)} n={8} y={800} size={92} hi={[7]} /></> },
  { a: C.ch3, mode: "side", theme: "light", el: <WhyFast /> },
  { a: C.numbers, mode: "full", el: <Numbers /> },
  { a: C.mid, mode: "face", el: <><KW at={C.mid} n={5} y={110} size={78} until={C.would} hi={[4]} /><Side at={C.would + 6} side="l" icon="eye">Watch your screen?</Side><Side at={C.mic} side="r" icon="mic">Listen to your mic?</Side></> },
  { a: C.catch, mode: "face", zoom: 1.25, el: <><Side at={C.catch} side="l" icon="lock" color={D.red} kicker="Privacy rules">1 catch</Side><Side at={C.rightafter + 6} side="r" icon="globe" kicker="Next">Who can use it</Side>{<KW at={C.noteveryone} n={3} y={820} size={100} hi={[2]} hc={D.warm} />}</> },
  { a: C.ch4, mode: "side", theme: "light", el: <Safety /> },
  { a: C.catch2, mode: "side", theme: "light", el: <Privacy /> },
  { a: C.ch5, mode: "side", theme: "light", el: <Access /> },
  { a: C.start, mode: "full", el: <Access /> },
  { a: C.ch6, mode: "full", el: <Prompts /> },
  { a: C.ch7, mode: "face", zoom: 1.12, el: <KW at={C.ch7} n={5} y={820} size={90} hi={[4]} hc={D.warm} /> },
  { a: C.ryan, mode: "full", el: <Moment /> },
  { a: C.ch8, mode: "face", el: <><Behind at={nth(C.ch8, 4)} n={2} y={50} size={210} until={C.jarvis} hi={[0, 1]} /><Side at={nth(C.jarvis, 7)} until={C.but} side="l" icon="sparkle" kicker="Closest thing yet to">Jarvis</Side>
    <Side at={C.but} side="l" y={150} icon="apple" color={D.red}>Mac only</Side><Side at={C.costs} side="l" y={390} icon="bank" color={D.red}>$100+ a month</Side><Side at={C.asfast} side="l" y={630} icon="app" color={D.red}>Only as fast as the apps</Side>
    <Side at={C.notpro} side="r" y={380} icon="gift" color={D.warm} kicker="Not on Pro?">Wait for the holiday free time</Side></> },
  { a: C.cta, mode: "face", el: <ActionBar /> },
  { a: C.comments, mode: "face", el: <CommentBox at={C.comments + 10} /> },
  { a: C.agent, mode: "full", el: <NextVideo /> },
  { a: C.next, mode: "face", zoom: 1.12, el: <><Behind at={nth(C.next, 3)} n={3} y={50} size={210} until={C.breakdown} hi={[1, 2]} hc={D.vio} /><NextThumb at={C.breakdown} /></> },
  { a: C.subscribe - 4, mode: "full", el: <SubEnd /> },
  { a: VOICE_END, mode: "full", el: <EndCard /> },
];
const CommentBox: React.FC<{ at: number }> = ({ at }) => {
  return (
    <>
    <Pop at={at} x={90} y={300} w={560} from="left">
      <div style={{ background: "#fff", borderRadius: 26, padding: "24px 28px", boxShadow: "0 30px 70px rgba(0,0,0,0.45)", fontFamily: INTER }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}><div style={{ width: 52, height: 52, borderRadius: 99, background: D.blue, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 24 }}>Y</div><div style={{ fontWeight: 800, fontSize: 26, color: "#111" }}>You · just now</div></div>
        <div style={{ marginTop: 16, fontWeight: 700, fontSize: 34, color: "#222", lineHeight: 1.25, minHeight: 90 }}><Typed text="First task for Skydive: clean up my Downloads folder 😅" a={at + 6} b={at + 70} /></div>
        <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center", color: "#666", fontWeight: 700, fontSize: 22 }}><Ic n="chat" s={26} c="#666" />Kalyan will test the best ones</div>
      </div>
    </Pop>
    <Ghost keys={[[at - 10, 460, 980], [at + 2, 400, 440], [at + 4, 400, 440, true], [at + 74, 560, 560]]} />
    </>
  );
};

/* ---------- sound: one small family; clicks/typing only on visible UI events ---------- */
const SFX = (): [string, number, number][] => [
  ["drone.wav", 0, 0.16], ["click.wav", C.opens + 6, 0.35], ["typing.wav", C.types, 0.16], ["click.wav", C.clicks + 1, 0.35], ["pop.wav", C.nokeyboard, 0.22], ["pop.wav", C.nomouse, 0.22], ["pop.wav", C.voice, 0.25],
  ["shutter.wav", C.movie, 0.35], ["impact.wav", C.movie + 4, 0.22], ["whoosh.wav", C.openai - 2, 0.25], ["riser.wav", C.called - 6, 0.3], ["heartbeat.wav", GAP_AT, 0.45], ["impact.wav", C.sky, 0.55],
  ["shutter.wav", C.shot1, 0.25], ["click.wav", nth(C.think, 1), 0.3], ["shutter.wav", C.shot2, 0.25], ["whoosh.wav", C.butnow - 4, 0.3], ["impact.wav", C.ten, 0.35],
  ["whoosh.wav", C.demo1 - 3, 0.22], ["whoosh.wav", C.agenda - 3, 0.22], ...(["a1", "a2", "a3", "a4", "a5", "a6"] as K[]).map((k): [string, number, number] => ["blip.wav", C[k], 0.14]), ["glitch.wav", C.stay + 4, 0.18],
  ...CHAPTERS.map(([k]): [string, number, number] => ["whoosh.wav", C[k] - 2, 0.3]),
  ["click.wav", C.button + 22, 0.35], ["notify.wav", C.button + 26, 0.2], ["swish.wav", C.sw, 0.2], ["typing.wav", nth(C.talk, 6), 0.14],
  ...[0, 1, 2, 3].map((i): [string, number, number] => ["8bit_select.wav", Math.round(lerp(C.moves, C.playit - 6, i / 4)), 0.12]), ["8bit_powerup.wav", C.playit + 10, 0.14], ["8bit_coin.wav", C.own, 0.14],
  ["typing.wav", C.andrew + 14, 0.14], ["typing.wav", C.haiku + 6, 0.14], ["swish.wav", C.underline + 4, 0.16], ["click.wav", C.send + 8, 0.35], ["notify.wav", C.stopped, 0.25],
  ["click.wav", nth(C.square, 3), 0.3], ["click.wav", C.wrote, 0.3], ...IDEAS.map((_, i): [string, number, number] => ["ding.wav", Math.round(lerp(C.built, C.point - 10, (i + 0.5) / IDEAS.length)), 0.1]),
  ["pop.wav", C.n1, 0.2], ["pop.wav", C.n2, 0.2], ["pop.wav", C.n3, 0.2], ["impact.wav", C.x17, 0.25], ["impact.wav", C.x26, 0.25], ["8bit_coin.wav", C.c300, 0.16], ["swish.wav", C.dropped, 0.18], ["swish.wav", C.two, 0.18], ["swish.wav", C.human, 0.18],
  ["glitch.wav", C.catch, 0.2], ["pop.wav", C.checker, 0.18], ["pop.wav", C.slower, 0.18], ["ding.wav", C.goes, 0.12], ["click.wav", C.banking + 8, 0.35],
  ["pop.wav", C.p100, 0.2], ["pop.wav", C.p500, 0.2], ["click.wav", C.clickit + 6, 0.35], ["notify.wav", C.clickit + 10, 0.2],
  ["shutter.wav", C.shotpart, 0.4], ...PROMPTS.map(([k]): [string, number, number] => ["typing.wav", nth(C[k], 3), 0.12]),
  ["click.wav", C.subscribe + 22, 0.4], ["ding.wav", C.bell, 0.2], ["typing.wav", C.comments + 16, 0.12],
  ["whoosh.wav", C.mouse, 0.2], ["swish.wav", C.mouse + 14, 0.14], ["click.wav", C.like + 4, 0.35], ["pop.wav", C.like + 5, 0.2], ["click.wav", C.share + 6, 0.3], ["click.wav", C.comments + 14, 0.3],
  ["click.wav", C.bell, 0.3], ["whoosh.wav", C.breakdown, 0.2], ["pop.wav", C.gmail + 4, 0.16], ["pop.wav", C.illus, 0.16], ["whoosh.wav", VOICE_END, 0.2],
];

export const Long2: React.FC = () => {
  const segs = SEGS();
  SEGS_ALL = segs;
  const soft0 = C.ch7, soft1 = C.ch8;
  return (
    <AbsoluteFill style={{ background: D.bg }}>
      {segs.map((s, i) => {
        const end = i + 1 < segs.length ? segs[i + 1].a : L2_FRAMES;
        if (!s.el || s.mode === "face" || end <= s.a) return null;
        return <Sequence key={"bg" + i} from={s.a} durationInFrames={end - s.a}><Sequence from={-s.a}>{s.el}</Sequence></Sequence>;
      })}
      <Presenter segs={segs} />
      {segs.map((s, i) => {
        const end = i + 1 < segs.length ? segs[i + 1].a : L2_FRAMES;
        if (!s.el || s.mode !== "face" || end <= s.a) return null;
        return <Sequence key={"fg" + i} from={s.a} durationInFrames={end - s.a}><Sequence from={-s.a}>{s.el}</Sequence></Sequence>;
      })}
      <ChapterCard />
      <Voice />
      <Sequence from={C.sky}><Audio src={staticFile("r/l2_bed.wav")} volume={(fr) => { const f = fr + C.sky; return interpolate(f, [C.sky, C.sky + 20, soft0 - 20, soft0, soft1, soft1 + 30, VOICE_END - 10, VOICE_END + 20, L2_FRAMES - 30, L2_FRAMES], [0.13, 0.055, 0.055, 0, 0, 0.05, 0.05, 0.15, 0.15, 0], cl); }} /></Sequence>
      <Sequence from={soft0 - 20} durationInFrames={soft1 - soft0 + 50}><Audio src={staticFile("r/l2_soft.wav")} volume={(fr) => interpolate(fr, [0, 30, soft1 - soft0, soft1 - soft0 + 40], [0, 0.07, 0.07, 0], cl)} /></Sequence>
      {SFX().map(([file, at, v], i) => (
        <Sequence key={"s" + i} from={Math.max(0, at)} durationInFrames={file === "drone.wav" ? C.sky : 70}><Audio src={staticFile(`sfx/${file}`)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
