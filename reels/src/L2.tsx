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
const GAP_AT = 436, GAP = 27; // a-roll frame where "Skydive" starts; silent beat before it
const INS_AT = 11893, INS = 144; // a-roll frame after "export."; real clip length
const SD_IN = 69.55; // "Let's raise Steve's audio by 2." in sd.mp4
const AROLL = 13885;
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
  imagine: 0, laptop: q("laptop", 1), mouse: q("the mouse starts", 3), opens: q("it opens", 5), types: q("it types", 6), clicks: q("it clicks", 7),
  draws: q("it even draws", 7.5), nokeyboard: q("no keyboard", 8), nomouse: q("no mouse", 9), voice: q("just your voice", 9.5), movie: q("thats not a movie", 10.5),
  openai: q("openai just launched", 11.5), called: q("and its called", 13), sky: GAP_AT + GAP,
  now: q("so now ai using", 15), notnew: q("is not new", 17), slow: q("painfully slow", 20), shot1: q("it takes a screenshot", 21), think: q("think click", 22.5),
  shot2: q("take another screenshot", 23.5), thinks: q("again it thinks", 25), finger: q("like watching someone", 26), butnow: q("but now openai", 28.5), ten: q("10 times faster", 31),
  demo1: q("and in the live demo", 32.5), swiss1: q("proper swiss", 36), never: q("never used illustrator", 39), realdeal: q("so is this the real deal", 42), shiny: q("shiny demo", 44.5), findout: q("lets find out", 45),
  agenda: q("so here is what you will get", 46), a1: q("whats skydive actually", 49), a2: q("the best movements", 51), a3: q("why is it so fast", 53), a4: q("whether it is safe", 55), a5: q("who can use it today", 57),
  a6: q("and five prompts", 59), stay: q("and stay till the end", 62), nothing: q("nothing to do with speed", 65.5),
  ch1: q("so first things first", 69), newmode: q("is a new mode", 72), button: q("you press one button", 75), see: q("see your screen", 77.5), move: q("move the mouse", 78.5), clk: q("click type and open", 79.5),
  talk: q("you can talk to it", 81), sw: q("can switch between", 84), interrupt: q("you can interrupt it", 87.5), wrong: q("if it is going the wrong way", 89), no: q("just say no", 90.5), other: q("the other one", 92.5), changes: q("and it changes direction", 93.5),
  ch2: q("so first they opened", 95), g2048: q("2048", 96.5), moves: q("called out a few moves", 97), playit: q("play it yourself", 100.5), gofast: q("go go as fast", 101.5), own: q("playing on its own", 104),
  gmail: q("then they went to gmail", 105), andrew: q("draft a new email", 107), subject: q("make the subject", 109.5), haiku: q("add a haiku", 111), underline: q("then underline every", 112.5), font: q("make each paragraph", 114.5),
  detail: q("and here is the detail", 117), send: q("press send", 119.5), stopped: q("it just stopped", 120.5), confirm: q("confirm before sending", 122),
  fun: q("then the fun one", 124.5), illus: q("opened illustrator", 126), square: q("new square document", 128), school: q("you see in a school", 130.5), ideas: q("show me ideas", 133.5), swiss2: q("swiss railway clock", 135),
  wrote: q("it wrote ideas", 136.5), built: q("built each one", 138.5), tick: q("tick them off", 140), point: q("thats the real point", 142), software: q("need to know the software", 143.5), want: q("what you want", 146),
  ch3: q("so how is it this fast", 147), three: q("explained three pieces", 149), n1: q("number 1 is speed", 150.5), model: q("the model the network", 153), n2: q("the number 2 is", 157), voicegoes: q("your voice goes straight", 159.5),
  nottext: q("not converted to text", 162.5), n3: q("number 3 is it watches", 164), notone: q("not one screenshot", 167.5), looking: q("its looking listening", 169.5),
  numbers: q("and the numbers from", 173), x17: q("17 times", 181.5), x26: q("26 times", 184.5), str300: q("in the stream they said the", 186.5), c300: q("300 times a minute", 189.5),
  osworld: q("called os world", 193.5), dropped: q("dropped from around 11", 196), two: q("to around 2 minutes", 197.5), accuracy: q("similar accuracy", 199), human: q("a typical human", 200.5),
  mid: q("okay so far", 202.5), would: q("would you let an ai", 207.5), mic: q("listen to your mic", 209.5), catch: q("one catch", 211.5), rightafter: q("and right after that", 215.5), noteveryone: q("its not everyone", 219),
  ch4: q("on safety openai says", 219.8), checker: q("fast checker", 223), risky: q("if something looks risky", 227), slower: q("a second slower system", 228.5), goes: q("before the action goes through", 231),
  pause: q("before things like sending", 232.5), seconds: q("it pauses for a few", 236), mousemove: q("the moment you move", 238.5), control: q("control back", 241), stop: q("press the stop button", 243), esc: q("escape twice", 245),
  catch2: q("the catch is the", 246.5), notsaved: q("not saved", 251.5), flags: q("if a safety check", 252.5), transcript: q("a transcript of what", 255.5), summary: q("a text summary", 257), record: q("a record of what", 259.5),
  train: q("they dont train", 263), advice: q("my advice is simple", 265.5), banking: q("close your banking", 267),
  ch5: q("so who can use it and", 269.5), mac: q("its only on mac", 273), windows: q("windows is coming", 274.5), nodate: q("no date yet", 276), pro: q("available for chat gpt pro", 277.5), europe: q("except in europe", 279),
  business: q("for business premium", 282), australia: q("australia india", 285.5), limits: q("normal chat gpt limits", 290), p100: q("pro 100 plan", 292), h5: q("around five hours", 295.5), p500: q("pro 500 plan", 297.5),
  h25: q("around 25 hours", 300), fastest: q("only plan with the fastest", 303), plus: q("plus and business standard", 306), holidays: q("over the holidays", 309.5), notout: q("details are not out", 311.5),
  start: q("to start update", 312.5), icon: q("new icon in", 316.5), bottomleft: q("bottom left corner", 318), clickit: q("click it and skydive", 320),
  ch6: q("okay so now youve got", 321.5), fivep: q("five prompts", 324.5), shotpart: q("screenshot this part", 326), p1: q("so number 1 is open", 328), p2: q("number 2 is open gmail", 332.5), p3: q("and number 3 is", 340.5),
  p4: q("and number four is", 346.5), p5: q("and the number 5 is", 355), pattern: q("you see the pattern", 360.5), cleartask: q("clear task", 361.5), sends: q("and for anything that sends", 363.5), stopwait: q("tell it to stop", 365.5),
  ch7: q("now the part i promised", 368.5), ryan: q("skydive ryan shared", 371.5), pain: q("started getting serious", 374.5), impossible: q("close to impossible", 381), tools: q("building accessibility tools", 383.5),
  video: q("then they played a video", 385.5), premiere: q("premiere pro only", 389.5), cut: q("cut here zoom", 392), zoom: q("zoom in on danny", 392.5), raise: q("raise steves audio", 393.5), exp: q("export", 395.5),
  cantuse: q("for someone who cant", 396.5), notcool: q("not a cool demo", 398.5), workback: q("their work coming back", 400.5),
  ch8: q("so is skydive a game", 402), jarvis: q("from what openai showed", 404), but: q("but its only for mac", 409), costs: q("it costs at least", 410.5), asfast: q("it only has fast", 413.5), notpro: q("if youre not on", 416), holiday: q("wait for that holiday", 417.5),
  cta: q("if this saved you", 421), like: q("hit like", 424.5), share: q("share it with one", 425), comments: q("now tell me in the", 428), pick: q("ill pick the best", 433),
  agent: q("skydive is just an ai agent", 435.5), whatis: q("what even is an", 437.5), chatbots: q("different from normal chatbots", 440.5), everyapp: q("showing up in every", 443), next: q("thats exactly what my next", 446.5),
  breakdown: q("ill break down", 448.5), lost: q("never feel lost", 454), subscribe: q("subscribe to ai with", 459.5), bell: q("bell icon", 461), seeyou: q("see you in the next", 461.5),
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
const D = { bg: "#06070B", panel: "#11131A", line: "#262A36", ink: "#F5F7FB", mut: "#8A93A6", cyan: "#62E6FF", blue: "#3D8BFF", vio: "#A98BFF", warm: "#FFB36B", red: "#FF5A5F", green: "#38D996" };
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
  snow: <><path d="M24 4v40M7 14l34 20M41 14L7 34M18 8l6 5 6-5M18 40l6-5 6 5" /></>,
};
const Ic: React.FC<{ n: string; s?: number; c?: string; w?: number }> = ({ n, s = 48, c = "currentColor", w = 3.2 }) => (
  <svg viewBox="0 0 48 48" width={s} height={s} style={{ display: "block", flex: "none" }} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{ICN[n]}</svg>
);

/* ---------- a-roll (three pieces) ---------- */
const CUT = "r/l2_cut.mp4";
const ARoll: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <>
    <Sequence from={0} durationInFrames={GAP_AT} layout="none"><OffthreadVideo muted src={staticFile(CUT)} style={style} /></Sequence>
    <Sequence from={GAP_AT + GAP} durationInFrames={INS_AT - GAP_AT} layout="none"><OffthreadVideo muted startFrom={GAP_AT} src={staticFile(CUT)} style={style} /></Sequence>
    <Sequence from={INS_AT + GAP + INS} durationInFrames={AROLL - INS_AT} layout="none"><OffthreadVideo muted startFrom={INS_AT} src={staticFile(CUT)} style={style} /></Sequence>
  </>
);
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

const Presenter: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const f = useCurrentFrame();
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
  const boxed = s.mode === "side" || p < 1;
  const light = s.theme === "light";
  return (
    <div style={{ position: "absolute", left: L0("x"), top: L0("y"), width: L0("w"), height: L0("h"), borderRadius: L0("r"), overflow: "hidden", opacity: inP, transform: `scale(${0.97 + 0.03 * inP})`,
      border: boxed ? (light ? "6px solid #fff" : "2px solid rgba(255,255,255,0.18)") : "none", boxShadow: boxed ? (light ? "0 30px 70px rgba(30,40,80,0.22)" : "0 30px 80px rgba(0,0,0,0.6)") : "none", background: "#000" }}>
      <ARoll style={{ position: "absolute", left: vx, top: vy, width: 1920 * sc, height: 1080 * sc }} />
    </div>
  );
};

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
  const pIn = fade(f, a, 10), pOut = fade(f, a + 40, 10);
  if (big) {
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 380, height: 300, width: 1920 * pIn, background: "linear-gradient(90deg, rgba(6,7,11,0.96), rgba(6,7,11,0.88))", opacity: 1 - pOut, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 120, top: 46, display: "flex", alignItems: "baseline", gap: 40, transform: `translateX(${(1 - pop(f, a + 3, 12)) * -120}px)` }}>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 150, color: D.cyan, letterSpacing: -6 }}>{n}</div>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 118, color: "#fff", letterSpacing: -4, whiteSpace: "nowrap" }}>{t}</div>
          </div>
          <div style={{ position: "absolute", left: 0, bottom: 0, height: 8, width: 1920 * fade(f, a + 4, 30), background: D.cyan }} />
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
      <div style={{ width: 36, height: 36, borderRadius: 8, background: "#330000", border: "2px solid #FF9A00", color: "#FF9A00", fontWeight: 900, display: "grid", placeItems: "center", fontSize: 17 }}>Ai</div>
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

/* INTRO: the ghost cursor on a Mac, while he talks */
const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const winOpen = C.opens + 8;
  const wp = pop(f, winOpen, 16);
  const strike = (at: number) => interpolate(f, [at + 6, at + 14], [0, 1], cl);
  const dim = fade(f, C.nokeyboard - 2, 10);
  const cursor: [number, number, number, boolean?][] = [
    [0, 1500, 640], [C.mouse, 1500, 640], [C.mouse + 26, 1220, 420], [C.mouse + 40, 1260, 520], [C.opens, DOCK_X0 + 92 + 38, DOCK_Y + 30], [C.opens + 6, DOCK_X0 + 92 + 38, DOCK_Y + 30, true],
    [C.types - 2, 760, 330], [C.clicks - 4, 1310, 742], [C.clicks + 1, 1310, 742, true], [C.draws, 1180, 560], [C.nokeyboard, 1500, 760],
  ];
  return (
    <AbsoluteFill>
      <Wallpaper />
      <MenuBar />
      <Listen y={70} />
      {f >= winOpen && (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transform: `translate(${(1 - wp) * (DOCK_X0 + 130 - 960)}px, ${(1 - wp) * 420}px) scale(${0.1 + 0.9 * wp})`, transformOrigin: "50% 50%", opacity: Math.min(1, wp * 2) }}>
          <Win x={480} y={190} w={960} h={680} title="Notes — Poster ideas">
            <div style={{ padding: "34px 44px", fontFamily: INTER, fontSize: 38, fontWeight: 700, color: "#1d1f24" }}>
              <Typed text="Draw a clock for the school poster" a={C.types} b={C.clicks - 4} />
            </div>
            <div style={{ position: "absolute", left: 790, top: 520, padding: "14px 26px", borderRadius: 12, background: f >= C.clicks + 1 ? "#1f6feb" : "#2f80ff", color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 24, transform: `scale(${f >= C.clicks + 1 && f < C.clicks + 6 ? 0.93 : 1})` }}>Insert drawing</div>
            <div style={{ position: "absolute", left: 340, top: 140 }}>{f >= C.draws && <Clock size={330} draw={interpolate(f, [C.draws, C.draws + 34], [0, 1], cl)} t={(f - C.draws) / FPS} />}</div>
          </Win>
        </div>
      )}
      <Dock bounce={C.opens + 6} />
      <Ghost keys={cursor} />
      {/* No keyboard. No mouse. Just your voice. */}
      <AbsoluteFill style={{ background: `rgba(5,7,12,${0.82 * dim})`, backdropFilter: dim > 0 ? `blur(${16 * dim}px)` : undefined }} />
      {f >= C.nokeyboard - 2 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 290, display: "flex", justifyContent: "center", gap: 90 }}>
          {([["key", "Keyboard", C.nokeyboard, true], ["mouse", "Mouse", C.nomouse, true], ["mic", "Voice", C.voice, false]] as const).map(([ic, lab, at, x]) => {
            const p = pop(f, at, 10);
            if (f < at) return <div key={lab} style={{ width: 340 }} />;
            return (
              <div key={lab} style={{ width: 340, textAlign: "center", transform: `scale(${0.7 + 0.3 * p})`, opacity: Math.min(1, p * 1.5) }}>
                <div style={{ position: "relative", width: 230, height: 230, margin: "0 auto", borderRadius: 50, background: x ? "rgba(255,255,255,0.08)" : "rgba(98,230,255,0.16)", border: `3px solid ${x ? "rgba(255,255,255,0.25)" : D.cyan}`, display: "grid", placeItems: "center", boxShadow: x ? "none" : `0 0 70px ${D.cyan}66` }}>
                  <Ic n={ic} s={140} c={x ? "#cfd4de" : D.cyan} w={2.6} />
                  {x && <div style={{ position: "absolute", left: 20, top: 113, width: 190 * strike(at), height: 10, borderRadius: 6, background: D.red, transform: "rotate(-35deg)", transformOrigin: "0 50%", marginLeft: 6, marginTop: -60 }} />}
                </div>
                <div style={{ marginTop: 30, fontFamily: INTER, fontWeight: 900, fontSize: 64, letterSpacing: -2, color: x ? "#fff" : D.cyan, textDecoration: "none" }}>{x ? "No " : "Just "}{lab.toLowerCase()}</div>
              </div>
            );
          })}
        </div>
      )}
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
const Launched: React.FC = () => {
  const f = useCurrentFrame();
  const a = C.openai, b = C.called, step = Math.floor((b - a) / 3);
  const shots = [10.2, 76.0, 107.0];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {shots.map((s, i) => <FilmShot key={i} from={s} at={a + i * step} dur={step} zoom={[1.08, 1.0]} />)}
      <Tag at={a}>OpenAI · just launched</Tag>
      <AbsoluteFill style={{ background: "#fff", opacity: interpolate(f - a, [0, 4], [0.6, 0], cl) }} />
    </AbsoluteFill>
  );
};
const Called: React.FC = () => {
  const f = useCurrentFrame();
  const r = f - C.called;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ background: `radial-gradient(${200 + r * 14}px ${120 + r * 6}px at 50% 52%, rgba(98,230,255,${0.08 + 0.004 * r}), transparent 70%)` }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 470, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 92, letterSpacing: -2, color: "#fff", opacity: fade(f, C.called, 6) }}>
        it's called<span style={{ color: D.cyan }}>{".".repeat(1 + (Math.floor(r / 9) % 3))}</span>
      </div>
    </AbsoluteFill>
  );
};
const Reveal: React.FC = () => {
  const f = useCurrentFrame();
  const r = f - C.sky;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <FilmShot from={37.55} at={C.sky - 2} dur={C.notnew - C.sky + 8} zoom={[1.18, 1.0]} />
      <AbsoluteFill style={{ background: "#dff8ff", opacity: interpolate(r, [-2, 0, 7], [0, 0.95, 0], cl), mixBlendMode: "screen" }} />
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
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 380, letterSpacing: -18, color: D.cyan, lineHeight: 1, textShadow: `0 0 80px ${D.cyan}88` }}>10×</div>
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
            <Ic n="apple" s={50} c="#fff" />A new mode in the <Hi>ChatGPT desktop app</Hi>
          </div>
        </Pop>
        <Src at={C.ch1}>Footage: OpenAI</Src>
      </>}
      {f >= C.button && f < C.talk && <>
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
      </>}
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
      <div style={{ position: "absolute", left: 960, top: 130, width: CELL * 4 + GAPc * 5, height: CELL * 4 + GAPc * 5, background: "#BBADA0", borderRadius: 22, boxShadow: auto && f >= C.gofast ? `0 0 90px ${D.cyan}66` : "0 30px 80px rgba(0,0,0,0.5)" }}>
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

const WhyFast: React.FC = () => {
  const f = useCurrentFrame();
  const act = f >= C.n3 ? 2 : f >= C.n2 ? 1 : 0;
  const all = f >= C.looking;
  return (
    <AbsoluteFill>
      <Board />
      <LHead at={C.ch3 + 30} kicker="OpenAI explained" title={<>3 pieces that make it <span style={{ color: L.blue }}>fast</span></>} />
      <LCard at={C.n1} x={90} y={270} w={1060} active={act === 0 || all}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Num n={1} /><div style={{ fontWeight: 900, fontSize: 44, letterSpacing: -1.2 }}>Speed has to be everywhere</div></div>
        <div style={{ display: "flex", gap: 14, marginTop: 18 }}>
          <Chip on={f >= C.model} icon="brain">Model</Chip><Chip on={f >= nth(C.model, 2)} icon="net">Network</Chip><Chip on={f >= nth(C.model, 4)} icon="screen">App on your Mac</Chip>
        </div>
      </LCard>
      <LCard at={C.n2} x={90} y={500} w={1060} active={act === 1 || all}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Num n={2} /><div style={{ fontWeight: 900, fontSize: 44, letterSpacing: -1.2 }}>It hears you natively</div></div>
        <div style={{ display: "flex", gap: 14, marginTop: 18, alignItems: "center" }}>
          <Chip on={f >= C.voicegoes} icon="mic">Your voice</Chip><Ic n="arrow" s={44} c={L.blue} />
          <div style={{ position: "relative" }}><Chip on={false} icon="type">Text</Chip>{f >= C.nottext && <div style={{ position: "absolute", left: -6, right: -6, top: "50%", height: 6, background: L.red, borderRadius: 4, transform: `scaleX(${fade(f, C.nottext, 8)})`, transformOrigin: "0 50%" }} />}</div>
          <Ic n="arrow" s={44} c={L.blue} /><Chip on={f >= C.voicegoes + 10} icon="brain">Model</Chip>
        </div>
      </LCard>
      <LCard at={C.n3} x={90} y={730} w={1060} active={act === 2 || all}>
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
        <LCard at={C.notsaved - 20} x={90} y={290} w={500} h={500} accent={L.green}>
          <div style={{ fontWeight: 900, fontSize: 34, color: L.green, letterSpacing: 1 }}>NOT SAVED</div>
          {([["image", "Screen images", 0], ["film", "Live video", 1], ["mic", "Mic audio", 2]] as const).map(([ic, t, i]) => (
            <div key={t} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 26, opacity: fade(f, C.notsaved - 20 + i * 8) }}><Ic n={ic} s={46} c={L.ink} /><span style={{ fontWeight: 800, fontSize: 38 }}>{t}</span><span style={{ marginLeft: "auto" }}><Ic n="check" s={40} c={L.green} w={5} /></span></div>
          ))}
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
          <Ic n="apple" s={90} c={L.ink} /><div style={{ fontWeight: 900, fontSize: 56, marginTop: 14 }}>Mac</div><div style={{ fontWeight: 800, fontSize: 30, color: L.green }}>✓ available now</div>
        </LCard>
        <LCard at={C.windows} x={630} y={300} w={500} h={300} accent={L.gold}>
          <Ic n="win" s={90} c={L.mut} /><div style={{ fontWeight: 900, fontSize: 56, marginTop: 14 }}>Windows</div><div style={{ fontWeight: 800, fontSize: 30, color: L.gold }}>coming{f >= C.nodate ? " · no date yet" : ""}</div>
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
        <LCard at={C.p100} x={90} y={300} w={500} h={380} accent={L.blue}>
          <div style={{ fontWeight: 800, fontSize: 30, color: L.mut }}>Pro</div>
          <div style={{ fontWeight: 900, fontSize: 96, letterSpacing: -4 }}>$100<span style={{ fontSize: 36, color: L.mut }}>/mo</span></div>
          <div style={{ fontWeight: 900, fontSize: 44, color: L.blue, marginTop: 20, opacity: fade(f, C.h5) }}>~5 h of Skydive</div>
          <div style={{ fontWeight: 700, fontSize: 28, color: L.mut, opacity: fade(f, C.h5) }}>a week</div>
        </LCard>
        <LCard at={C.p500} x={630} y={300} w={520} h={380} accent={L.vio}>
          <div style={{ fontWeight: 800, fontSize: 30, color: L.mut }}>Pro</div>
          <div style={{ fontWeight: 900, fontSize: 96, letterSpacing: -4 }}>$500<span style={{ fontSize: 36, color: L.mut }}>/mo</span></div>
          <div style={{ fontWeight: 900, fontSize: 44, color: L.vio, marginTop: 20, opacity: fade(f, C.h25) }}>~25 h · Default</div>
          <div style={{ marginTop: 12, display: "inline-flex", gap: 8, alignItems: "center", padding: "8px 16px", borderRadius: 12, background: L.vio, color: "#fff", fontWeight: 900, fontSize: 28, opacity: fade(f, C.fastest) }}><Ic n="bolt" s={28} c="#fff" />only plan with Fastest mode</div>
        </LCard>
        <LCard at={C.plus} x={90} y={710} w={1060} accent={L.gold}>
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
            <Pop at={a} x={120} y={260} w={1680} from="up">
              <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: INTER, fontWeight: 800, fontSize: 30, letterSpacing: 3, color: D.cyan }}><Ic n={ic} s={44} c={D.cyan} />PROMPT {cur + 1}</div>
              <div style={{ marginTop: 26, background: "#fff", borderRadius: 40, padding: "40px 50px", display: "flex", gap: 30, alignItems: "flex-start", boxShadow: `0 0 120px ${D.cyan}33` }}>
                <div style={{ width: 70, height: 70, borderRadius: 99, flex: "none", background: `conic-gradient(from ${f * 6}deg, #4aa8ff, #a98bff, #62e6ff, #4aa8ff)` }} />
                <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: text.length > 100 ? 54 : 62, lineHeight: 1.18, color: "#111", letterSpacing: -1.2 }}><Typed text={text} a={words} b={ends[cur] - 14} /></div>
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
        <Pop at={C.video} until={C.cut} x={90} y={70} from="left"><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 62, color: "#fff", textShadow: "0 4px 24px #000" }}>Danny & Steve · editing in <span style={{ color: "#9999FF" }}>Premiere Pro</span>, by voice</div></Pop>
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
        {DOCK_APPS.map(([c, n], i) => { const p = pop(f, C.everyapp + i * 3, 8); return <div key={i} style={{ width: 90, height: 90, borderRadius: 22, background: c, display: "grid", placeItems: "center", transform: `scale(${p})`, position: "relative" }}><Ic n={n} s={52} c="#fff" /><div style={{ position: "absolute", right: -8, top: -8, width: 34, height: 34, borderRadius: 99, background: D.vio, display: "grid", placeItems: "center", opacity: fade(f, C.everyapp + 30 + i * 2) }}><Ic n="sparkle" s={22} c="#fff" /></div></div>; })}
      </div>}
    </AbsoluteFill>
  );
};
const SubscribeBtn: React.FC<{ at: number; click: number; bell: number }> = ({ at, click, bell }) => {
  const f = useCurrentFrame();
  const done = f >= click;
  const ring = f >= bell ? Math.sin((f - bell) * 1.3) * 18 * Math.max(0, 1 - (f - bell) / 24) : 0;
  return (
    <Pop at={at} x={560} y={430} w={800} from="scale">
      <div style={{ display: "flex", gap: 22, justifyContent: "center", alignItems: "center" }}>
        <div style={{ padding: "26px 54px", borderRadius: 999, background: done ? "#2b2b2b" : "#FF0033", color: "#fff", fontFamily: INTER, fontWeight: 900, fontSize: 56, transform: `scale(${f >= click && f < click + 6 ? 0.92 : 1})` }}>{done ? "Subscribed" : "Subscribe"}</div>
        <div style={{ width: 120, height: 120, borderRadius: 99, background: "#fff", display: "grid", placeItems: "center", transform: `rotate(${ring}deg)` }}><Ic n="bell" s={70} c={f >= bell ? "#FF0033" : "#222"} /></div>
      </div>
    </Pop>
  );
};
const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const a = VOICE_END;
  return (
    <AbsoluteFill>
      <Dark tint="#0d2236" />
      <Pop at={a + 4} x={0} y={250} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 120, letterSpacing: -4, color: "#fff" }}>AI with <span style={{ color: D.cyan }}>Kalyan</span></div></Pop>
      <Pop at={a + 14} x={0} y={460} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 52, color: "#fff" }}>Setup guides & prompts: <span style={{ color: D.cyan }}>aiwithkalyan.com</span></div></Pop>
      <Pop at={a + 26} x={0} y={600} w={1920}><div style={{ textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 42, color: D.mut }}>💬 Comment the first task you'd give Skydive</div></Pop>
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
  { a: C.findout, mode: "face", zoom: 1.28, el: <KW at={C.findout} n={3} y={820} size={120} hi={[2]} /> },
  { a: C.agenda, mode: "full", el: <Agenda /> },
  { a: C.ch1, mode: "full", el: <WhatItIs /> },
  { a: C.interrupt, mode: "full", el: <Interrupt /> },
  { a: C.ch2, mode: "full", el: <Game /> },
  { a: C.gmail, mode: "full", el: <Mail /> },
  { a: C.fun, mode: "full", el: <ClockDemo mode="demo" /> },
  { a: C.point, mode: "face", el: <><KW at={C.point} n={3} y={70} size={80} until={C.software} hi={[2]} /><KW at={C.software} n={6} y={800} size={84} until={nth(C.want, -7)} hi={[4]} /><KW at={nth(C.want, -7)} n={8} y={800} size={92} hi={[7]} /></> },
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
  { a: C.ch8, mode: "face", el: <><KW at={C.ch8} n={5} y={110} size={84} until={C.jarvis} hi={[3, 4]} /><Side at={nth(C.jarvis, 7)} until={C.but} side="l" icon="sparkle" kicker="Closest thing yet to">Jarvis</Side>
    <Side at={C.but} side="l" y={150} icon="apple" color={D.red}>Mac only</Side><Side at={C.costs} side="l" y={390} icon="bank" color={D.red}>$100+ a month</Side><Side at={C.asfast} side="l" y={630} icon="app" color={D.red}>Only as fast as the apps</Side>
    <Side at={C.notpro} side="r" y={380} icon="gift" color={D.warm} kicker="Not on Pro?">Wait for the holiday free time</Side></> },
  { a: C.cta, mode: "face", el: <><Side at={C.like} side="l" icon="thumb" color={D.blue}>Like</Side><Side at={C.share} side="r" icon="share" color={D.green}>Share with a friend</Side></> },
  { a: C.comments, mode: "face", el: <CommentBox at={C.comments + 10} /> },
  { a: C.agent, mode: "full", el: <NextVideo /> },
  { a: C.next, mode: "face", zoom: 1.12, el: <><KW at={C.next} n={5} y={110} size={80} until={C.breakdown} hi={[4]} hc={D.vio} /><Side at={C.breakdown} side="l" icon="robot" color={D.vio} kicker="Next video">What AI agents really are</Side></> },
  { a: C.subscribe - 4, mode: "full", el: <><Dark tint="#2a0d14" /><SubscribeBtn at={C.subscribe - 4} click={C.subscribe + 22} bell={C.bell} /></> },
  { a: VOICE_END, mode: "full", el: <EndCard /> },
];
const CommentBox: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  return (
    <Pop at={at} x={90} y={300} w={560} from="left">
      <div style={{ background: "#fff", borderRadius: 26, padding: "24px 28px", boxShadow: "0 30px 70px rgba(0,0,0,0.45)", fontFamily: INTER }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}><div style={{ width: 52, height: 52, borderRadius: 99, background: D.blue, color: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 24 }}>Y</div><div style={{ fontWeight: 800, fontSize: 26, color: "#111" }}>You · just now</div></div>
        <div style={{ marginTop: 16, fontWeight: 700, fontSize: 34, color: "#222", lineHeight: 1.25, minHeight: 90 }}><Typed text="First task for Skydive: clean up my Downloads folder 😅" a={at + 6} b={at + 70} /></div>
        <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center", color: "#666", fontWeight: 700, fontSize: 22 }}><Ic n="chat" s={26} c="#666" />Kalyan will test the best ones</div>
      </div>
    </Pop>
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
];

export const Long2: React.FC = () => {
  const segs = SEGS();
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
