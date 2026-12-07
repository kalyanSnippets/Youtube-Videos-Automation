import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { INTER, MONO } from "./lib";
import words from "../public/r/l1_words.json";
import { B, BG, Browser, CAPS, Callout, Canvas, Card, Chip, DateBadge, Flow, GOLD, GREEN, INK, Icon, LINE, MUTED, OR, PANEL, Photo, Pop, RED, Src, cl, ein, pop } from "./L1kit";
import { CityRoute, FourParts, LogoReveal, LogoTrio, Podiums, Shield, Tunnel } from "./L1_3d";

/* Long-form 1: "What Are AI Agents?" (16:9). Sharbel-style layout in the channel's orange: charcoal canvas,
   speaker in a rounded box on the right while graphics play, numbered chapter banners, all-caps callouts.
   Every graphic is keyed to a spoken phrase found in the cut's word timings, so it lands on the word. */
const FPS = 30;
const T = (s: number) => Math.round(s * FPS);
type WW = { text: string; start: number; end: number; type?: string };
const WD = (words as unknown as { words: WW[] }).words.filter((w) => w.type !== "spacing").map((w) => ({ t: w.text.toLowerCase().replace(/[^a-z0-9]/g, ""), s: w.start, e: w.end }));
export const DUR = WD[WD.length - 1].e + 0.6;
const OUTRO = 4;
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
/* cues are searched in order, each after the previous one */
const cues = <K extends string>(list: readonly (readonly [K, string])[]) => {
  const out = {} as Record<K, number>;
  let t = 0;
  for (const [k, ph] of list) { t = find(ph, t); out[k] = t; }
  return out;
};
import { CUE_LIST } from "./L1cues";
const C = cues(CUE_LIST);
const F = (k: keyof typeof C) => T(C[k]);

/* ---------- layout: which mode the speaker is in ---------- */
type Mode = "face" | "pip" | "full";
type Seg = { a: number; mode: Mode; el?: React.ReactNode; tag?: string };
const PIP = { x: 1330, y: 150, w: 520, h: 760 };
const FX = 970, FY = 380; // speaker's face in the source frame
const VS = 0.78;

const rectOf = (m: Mode) => (m === "face" ? { x: 0, y: 0, w: 1920, h: 1080, r: 0, s: 1, vx: 0, vy: 0 } : m === "pip" ? { ...PIP, r: 34, s: VS, vx: PIP.w / 2 - FX * VS, vy: PIP.h * 0.36 - FY * VS } : { ...PIP, x: 1960, r: 34, s: VS, vx: PIP.w / 2 - FX * VS, vy: PIP.h * 0.36 - FY * VS });

const Presenter: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const f = useCurrentFrame();
  let i = 0;
  while (i + 1 < segs.length && segs[i + 1].a <= f) i++;
  const cur = rectOf(segs[i].mode), prev = rectOf(i > 0 ? segs[i - 1].mode : segs[i].mode);
  const p = interpolate(f, [segs[i].a, segs[i].a + 8], [0, 1], { ...cl, easing: Easing.bezier(0.2, 0.9, 0.2, 1) });
  const L = (k: keyof typeof cur) => prev[k] + (cur[k] - prev[k]) * p;
  const boxed = segs[i].mode !== "face" || p < 1;
  return (
    <div style={{ position: "absolute", left: L("x"), top: L("y"), width: L("w"), height: L("h"), borderRadius: L("r"), overflow: "hidden", border: boxed ? `4px solid ${OR}` : "none", boxShadow: boxed ? `0 30px 80px rgba(0,0,0,0.6), 0 0 50px ${OR}55` : "none", background: "#000" }}>
      <OffthreadVideo src={staticFile("r/l1_cut.mp4")} style={{ position: "absolute", left: L("vx"), top: L("vy"), width: 1920 * L("s"), height: 1080 * L("s") }} />
    </div>
  );
};

/* chapter tag (top-left) */
const Tag: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const f = useCurrentFrame();
  let i = 0;
  while (i + 1 < segs.length && segs[i + 1].a <= f) i++;
  let tag: string | undefined, at = 0;
  for (let j = i; j >= 0; j--) if (segs[j].tag !== undefined) { tag = segs[j].tag; at = segs[j].a; break; }
  if (!tag) return null;
  const p = ein(f, at + 40, 12);
  const [n, title] = tag.split("|");
  return (
    <div style={{ position: "absolute", left: 60, top: 46, display: "flex", alignItems: "stretch", opacity: p, transform: `translateX(${(1 - p) * -40}px)`, filter: "drop-shadow(0 8px 20px rgba(0,0,0,0.5))" }}>
      <div style={{ ...CAPS, background: OR, color: BG, fontSize: 30, padding: "8px 16px", borderRadius: "12px 0 0 12px" }}>{n}</div>
      <div style={{ ...CAPS, background: "rgba(13,14,17,0.92)", color: INK, fontSize: 30, padding: "8px 20px", borderRadius: "0 12px 12px 0", letterSpacing: 0.5 }}>{title}</div>
    </div>
  );
};

/* full-screen numbered chapter banner */
const Banner: React.FC<{ at: number; n: string; title: string }> = ({ at, n, title }) => {
  const f = useCurrentFrame();
  const p = ein(f, at, 14), q = ein(f, at + 5, 16);
  return (
    <AbsoluteFill>
      <Canvas />
      <div style={{ position: "absolute", left: 140, top: 300, ...CAPS, fontSize: 300, lineHeight: 0.9, color: "transparent", WebkitTextStroke: `4px ${OR}`, opacity: p, transform: `translateX(${(1 - p) * -200}px)` }}>{n}</div>
      <div style={{ position: "absolute", left: 150, top: 300, width: 16, height: 300 * p, background: OR }} />
      <div style={{ position: "absolute", left: 150, top: 640, ...CAPS, fontSize: 104, color: INK, clipPath: `inset(0 ${(1 - q) * 100}% 0 0)`, lineHeight: 1 }}>{title}</div>
      <div style={{ position: "absolute", left: 150, top: 610, height: 6, width: 900 * q, background: GOLD }} />
    </AbsoluteFill>
  );
};

/* ---------- scene pieces ---------- */
const Left: React.FC<{ children: React.ReactNode }> = ({ children }) => <AbsoluteFill><Canvas />{children}</AbsoluteFill>;

const NotifPhone: React.FC<{ at: number; x: number; y: number; icon: string; app: string; msg: string; rot?: number; gold?: boolean; n0: number }> = ({ at, x, y, icon, app, msg, rot = 0, gold, n0 }) => {
  const f = useCurrentFrame();
  const p = pop(f, at, 12);
  if (f < at) return null;
  const n = pop(f, n0, 10);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 330, height: 640, borderRadius: 54, background: "#08090b", border: "10px solid #2a2c31", transform: `perspective(1200px) rotateY(${rot + Math.sin(f / 40) * 4}deg) translateY(${(1 - p) * 200 + Math.sin(f / 25 + x) * 6}px) scale(${0.7 + p * 0.3})`, opacity: Math.min(1, p * 2), boxShadow: `0 40px 80px rgba(0,0,0,0.6), 0 0 60px ${OR}33`, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(160deg, #1d2330, #0b0c10 60%, ${gold ? "#3a2a10" : "#141a26"})` }} />
      <div style={{ position: "absolute", top: 70, width: "100%", textAlign: "center", fontFamily: INTER, fontWeight: 300, fontSize: 84, color: "#fff" }}>2:14</div>
      <div style={{ position: "absolute", top: 170, width: "100%", textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 18, color: "#aab" }}>Tuesday · you closed the app</div>
      <div style={{ position: "absolute", left: 16, right: 16, top: 250, transform: `translateY(${(1 - n) * -60}px) scale(${0.9 + n * 0.1})`, opacity: n, background: "rgba(255,255,255,0.9)", borderRadius: 22, padding: 14, display: "flex", gap: 12 }}>
        <div style={{ width: 46, height: 46, borderRadius: 12, background: "#111", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name={icon} size={28} color={gold ? "#D97757" : "#fff"} /></div>
        <div style={{ fontFamily: INTER, color: "#111" }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>{app} <span style={{ fontWeight: 500, color: "#666" }}>· now</span></div>
          <div style={{ fontWeight: 500, fontSize: 17, lineHeight: 1.25 }}>{msg}</div>
        </div>
      </div>
    </div>
  );
};

const Check: React.FC<{ at: number; text: string; n: number; dim?: number }> = ({ at, text, n, dim }) => {
  const f = useCurrentFrame();
  const p = ein(f, at, 12);
  const d = dim !== undefined && f >= dim ? 0.45 : 1;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 26, opacity: (f < at ? 0.18 : 1) * d, transform: `translateX(${(1 - p) * 40}px)` }}>
      <div style={{ ...CAPS, width: 84, height: 84, borderRadius: 20, background: f >= at ? OR : PANEL, color: BG, fontSize: 46, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${LINE}` }}>{n}</div>
      <div style={{ ...CAPS, fontSize: 56, color: INK }}>{text}</div>
    </div>
  );
};

const Bubble: React.FC<{ at: number; me?: boolean; children: React.ReactNode; w?: number }> = ({ at, me, children, w = 620 }) => {
  const f = useCurrentFrame();
  const p = pop(f, at);
  if (f < at) return null;
  return (
    <div style={{ alignSelf: me ? "flex-end" : "flex-start", maxWidth: w, transform: `scale(${p})`, transformOrigin: me ? "100% 100%" : "0% 100%", background: me ? OR : PANEL, color: me ? BG : INK, border: me ? "none" : `2px solid ${LINE}`, borderRadius: 28, padding: "18px 26px", fontFamily: INTER, fontWeight: 700, fontSize: 34, lineHeight: 1.25 }}>{children}</div>
  );
};

/* plan → act → check → repeat */
const LoopRing: React.FC<{ at: number; x: number; y: number; size?: number; spin?: boolean }> = ({ at, x, y, size = 560, spin = true }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const steps = ["PLAN", "ACT", "CHECK", "REPEAT"];
  const active = spin ? Math.floor((f - at) / 14) % 4 : -1;
  const r = size / 2 - 70;
  const p = ein(f, at, 18);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: size, height: size, transform: `scale(${0.8 + 0.2 * p})`, opacity: p }}>
      <svg width={size} height={size} style={{ position: "absolute" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={LINE} strokeWidth={10} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={OR} strokeWidth={10} strokeDasharray={`${2 * Math.PI * r * p} 9999`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <circle cx={size / 2 + Math.cos((f - at) / 9 - Math.PI / 2) * r} cy={size / 2 + Math.sin((f - at) / 9 - Math.PI / 2) * r} r={14} fill={GOLD} />
      </svg>
      {steps.map((s, i) => {
        const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
        const on = i === active;
        return (
          <div key={s} style={{ position: "absolute", left: size / 2 + Math.cos(a) * r, top: size / 2 + Math.sin(a) * r, transform: `translate(-50%,-50%) scale(${on ? 1.12 : 1})`, ...CAPS, fontSize: 32, padding: "10px 20px", borderRadius: 14, background: on ? OR : PANEL, color: on ? BG : INK, border: `2px solid ${on ? OR : LINE}` }}>{s}</div>
        );
      })}
    </div>
  );
};

const PartCard: React.FC<{ at: number; n: number; title: string; sub: string; emoji: string; on?: boolean }> = ({ at, n, title, sub, emoji, on }) => {
  const f = useCurrentFrame();
  const p = pop(f, at);
  return (
    <div style={{ width: 290, transform: `scale(${f < at ? 0.9 : p})`, opacity: f < at ? 0.15 : 1, background: PANEL, border: `3px solid ${on ? OR : LINE}`, borderRadius: 26, padding: "26px 24px", boxShadow: on ? `0 0 40px ${OR}66` : "none" }}>
      <div style={{ fontSize: 64 }}>{emoji}</div>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 22, color: OR, marginTop: 8 }}>PART {n}</div>
      <div style={{ ...CAPS, fontSize: 50, color: INK }}>{title}</div>
      <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 24, color: MUTED, marginTop: 6 }}>{sub}</div>
    </div>
  );
};

const LogLine: React.FC<{ at: number; icon: string; text: string; color?: string; strike?: number }> = ({ at, icon, text, color = INK, strike }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const p = ein(f, at, 10);
  const st = strike !== undefined && f >= strike;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: p, transform: `translateY(${(1 - p) * 16}px)`, fontFamily: MONO, fontWeight: 700, fontSize: 30, color: st ? RED : color }}>
      <span style={{ fontSize: 34 }}>{st ? "✖" : icon}</span>
      <span style={{ textDecoration: st ? "line-through" : "none" }}>{text}</span>
    </div>
  );
};

/* fixed workflow conveyor */
const Conveyor: React.FC<{ at: number; x: number; y: number }> = ({ at, x, y }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const st = ["📧 Email arrives", "📎 Save attachment", "💬 Send message"];
  return (
    <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "center", gap: 0 }}>
      {st.map((s, i) => (
        <React.Fragment key={s}>
          <div style={{ transform: `scale(${pop(f, at + i * 6)})`, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK, background: PANEL, border: `2px solid ${LINE}`, borderRadius: 18, padding: "18px 22px", whiteSpace: "nowrap" }}>{s}</div>
          {i < 2 && (
            <div style={{ width: 90, height: 6, background: LINE, position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", left: ((f * 3 + i * 30) % 120) - 30, width: 30, height: 6, background: OR }} />
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

/* agent path: a graph where the route bends */
const AgentGraph: React.FC<{ at: number; x: number; y: number }> = ({ at, x, y }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const nodes: [number, number, string][] = [[0, 120, "GOAL"], [230, 20, "search"], [230, 220, "read"], [460, 120, "check"], [690, 20, "retry"], [690, 220, "write"], [920, 120, "DONE"]];
  const path = [0, 1, 3, 4, 3, 5, 6];
  const prog = interpolate(f, [at + 10, at + 110], [0, path.length - 1], cl);
  const edges: [number, number][] = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 3], [5, 6]];
  const lit = (a: number, b: number) => path.some((n, i) => i < prog && i + 1 <= Math.ceil(prog) && n === a && path[i + 1] === b);
  const cur = Math.floor(prog), fr = prog - cur;
  const A = nodes[path[cur]], Bn = nodes[path[Math.min(path.length - 1, cur + 1)]];
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 1100, height: 300 }}>
      <svg width={1100} height={300} style={{ position: "absolute" }}>
        {edges.map(([a, b], i) => <line key={i} x1={nodes[a][0] + 50} y1={nodes[a][1] + 30} x2={nodes[b][0] + 50} y2={nodes[b][1] + 30} stroke={lit(a, b) ? OR : LINE} strokeWidth={lit(a, b) ? 6 : 3} />)}
        <circle cx={A[0] + 50 + (Bn[0] - A[0]) * fr} cy={A[1] + 30 + (Bn[1] - A[1]) * fr} r={14} fill={GOLD} />
      </svg>
      {nodes.map(([nx, ny, t], i) => (
        <div key={i} style={{ position: "absolute", left: nx, top: ny, width: 100, height: 60, transform: `scale(${pop(f, at + i * 3)})`, borderRadius: 16, background: i === 0 || i === 6 ? OR : PANEL, border: `2px solid ${i === 0 || i === 6 ? OR : LINE}`, ...CAPS, fontSize: 20, letterSpacing: 0, color: i === 0 || i === 6 ? BG : INK, display: "flex", alignItems: "center", justifyContent: "center" }}>{t}</div>
      ))}
    </div>
  );
};

const YearCard: React.FC<{ at: number; until?: number; year: string; title: string; sub: string; img?: string }> = ({ at, until, year, title, sub, img }) => {
  const f = useCurrentFrame();
  if (f < at || (until !== undefined && f >= until)) return null;
  const p = ein(f, at, 16);
  return (
    <div style={{ position: "absolute", left: 90, top: 250, width: 1150, opacity: p, transform: `perspective(1400px) translateZ(${(1 - p) * -500}px)` }}>
      <div style={{ ...CAPS, fontSize: 150, color: OR, lineHeight: 1 }}>{year}</div>
      <div style={{ ...CAPS, fontSize: 70, color: INK, marginTop: 10 }}>{title}</div>
      <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 34, color: "#cfd3da", marginTop: 14, maxWidth: 900 }}>{sub}</div>
      {img && <Img src={B(img)} style={{ position: "absolute", left: 0, top: 420, width: 560, borderRadius: 14, border: `3px solid ${OR}` }} />}
    </div>
  );
};

const KindCard: React.FC<{ at: number; emoji: string; title: string; ex: string; does: string }> = ({ at, emoji, title, ex, does }) => {
  const f = useCurrentFrame();
  const p = pop(f, at);
  return (
    <div style={{ width: 560, transform: `scale(${f < at ? 0.92 : p})`, opacity: f < at ? 0.15 : 1 }}>
      <Card accent={f >= at ? OR : LINE} style={{ padding: 26 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}><span style={{ fontSize: 52 }}>{emoji}</span><span style={{ ...CAPS, fontSize: 44 }}>{title}</span></div>
        <div style={{ fontWeight: 800, fontSize: 24, color: GOLD, marginTop: 10 }}>{ex}</div>
        <div style={{ fontWeight: 600, fontSize: 26, color: "#cfd3da", marginTop: 6 }}>{does}</div>
      </Card>
    </div>
  );
};

/* ---------- the edit ---------- */
const SEGS = (): Seg[] => [
  // HOOK
  { a: 0, mode: "face" },
  { a: F("openai"), mode: "full", el: (
    <Left>
      <LogoTrio at={[F("openai"), F("meta"), F("anthropic")]} />
      <Callout at={F("anthropic") + 6} x={0} y={790} w={1920} align="center" size={64} lines={[["OpenAI · Meta · Anthropic", GOLD]]} />
    </Left>) },
  { a: F("keeps"), mode: "full", el: (
    <Left>
      <NotifPhone at={F("keeps") - 4} x={330} y={300} icon="openai" app="ChatGPT" msg="I finished the research you asked for ✓" rot={14} n0={F("messages")} />
      <NotifPhone at={F("keeps") + 2} x={795} y={260} icon="meta" app="Meta AI" msg="Ready to book. Approve the hotel?" n0={F("messages") + 6} />
      <NotifPhone at={F("keeps") + 8} x={1260} y={300} icon="claude" app="Claude" msg="Your morning brief is ready ☀️" rot={-14} gold n0={F("messages") + 12} />
      <Callout at={F("keeps")} until={F("messages")} x={0} y={70} w={1920} align="center" size={80} lines={["Keeps working after", ["you close the app", "hi"]]} />
      <Callout at={F("messages")} x={0} y={90} w={1920} align="center" size={86} lines={[["…and messages you first?", "hi"]]} />
      <Src at={F("keeps")} x={60} y={1030}>Illustration</Src>
    </Left>) },
  { a: F("what"), mode: "face", el: <Photo at={F("what")} until={F("hey")} src="p11.png" side="left" h={700} label="WAIT, WHAT?" /> },
  { a: F("hey"), mode: "face", el: (
    <Pop at={F("hey") + 4} x={80} y={800} from="left">
      <div style={{ display: "flex", alignItems: "stretch", filter: "drop-shadow(0 10px 30px rgba(0,0,0,0.5))" }}>
        <div style={{ background: OR, width: 14, borderRadius: "8px 0 0 8px" }} />
        <div style={{ background: "rgba(13,14,17,0.92)", padding: "14px 28px", borderRadius: "0 14px 14px 0" }}>
          <div style={{ ...CAPS, fontSize: 52, color: INK }}>AI with Kalyan</div>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 24, color: GOLD }}>AI explained simply · aiwithkalyan.com</div>
        </div>
      </div>
    </Pop>) },
  { a: F("agentic"), mode: "pip", el: (
    <Left>
      {["AGENTIC", "AI AGENTS", "AUTOMATED", "AGENTIC", "RUNS ON ITS OWN", "AGENTS", "AGENTIC"].map((w, i) => (
        <Pop key={i} at={F("agentic") + i * 5} x={70 + ((i * 337) % 760)} y={140 + i * 115} from="scale" rot={(i % 2 ? -1 : 1) * (3 + i)}>
          <div style={{ ...CAPS, fontSize: 64 + (i % 3) * 14, color: i % 2 ? INK : OR, background: i === 4 ? OR : "transparent", padding: "0 14px" }}>{w}</div>
        </Pop>
      ))}
    </Left>) },
  { a: F("butyouactually"), mode: "face", el: <Callout at={F("butyouactually") + 8} x={80} y={820} size={64} lines={[["But how is it done?", "hi"]]} /> },
  { a: F("inthisvideo"), mode: "face", el: <Callout at={F("friend")} x={80} y={800} size={56} lines={[["Explained like a friend", "hi"], ["over chai ☕", "hi"]]} /> },
  { a: F("fourthings"), mode: "pip", tag: "", el: (
    <Left>
      <Callout at={F("fourthings")} x={110} y={120} size={70} lines={["By the end you'll know", ["4 things", "hi"]]} />
      <div style={{ position: "absolute", left: 110, top: 380, display: "flex", flexDirection: "column", gap: 30 }}>
        <Check at={F("whatai")} n={1} text="What an AI agent is" />
        <Check at={F("fourparts")} n={2} text="Its 4 parts" />
        <Check at={F("workflow")} n={3} text="Workflow vs agent" />
        <Check at={F("viral")} n={4} text="The viral agents" />
      </div>
      <Pop at={F("surprised")} x={760} y={830} from="scale" rot={-4}><div style={{ ...CAPS, fontSize: 38, color: BG, background: GOLD, padding: "8px 18px", borderRadius: 12 }}>#4 surprised me most</div></Pop>
    </Left>) },

  // STEP 1
  { a: F("step1"), mode: "full", el: <Banner at={F("step1")} n="01" title="What is an AI agent?" />, tag: "01|What is an AI agent?" },
  { a: F("youknow"), mode: "pip", el: (
    <Left>
      <div style={{ position: "absolute", left: 110, top: 150, width: 1080 }}>
        <Card style={{ padding: 30 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 24 }}><Icon name="openai" size={40} /><Icon name="claude" size={40} color="#D97757" /><span style={{ fontWeight: 800, fontSize: 28, color: MUTED }}>ChatGPT · Claude</span></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, minHeight: 300 }}>
            <Bubble at={F("typeaq")} me>What's a good laptop under $1,000?</Bubble>
            <Bubble at={F("answer")}>Here are 3 good options… ✅</Bubble>
          </div>
        </Card>
      </div>
      <Callout at={F("thatsachatbot")} x={110} y={700} size={88} lines={[["That's a chatbot", "hi"]]} />
    </Left>) },
  { a: F("chatbottalks"), mode: "full", el: (
    <Left>
      <Callout at={F("chatbottalks")} x={0} y={300} w={1920} align="center" size={150} lines={["Chatbot talks."]} />
      <Callout at={F("agentdoes")} x={0} y={500} w={1920} align="center" size={150} lines={[["Agent does.", "hi"]]} />
    </Left>) },
  { a: F("lost"), mode: "pip", el: (
    <Left>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1300, height: 1080, overflow: "hidden" }}><CityRoute drive={F("driver")} block={F("roadclosed")} reroute={F("anotherroad")} /></div>
      <Pop at={F("lost")} until={F("driver")} x={90} y={110} from="left"><Chip at={F("lost")} icon="📞">Friend on the phone</Chip></Pop>
      <Pop at={F("turnleft")} until={F("driver")} x={120} y={210} from="scale"><Bubble at={F("turnleft")}>“Turn left… turn right…”</Bubble></Pop>
      <Callout at={F("thatsachatbot2")} until={F("driver")} x={90} y={860} size={76} lines={[["= Chatbot", "hi"]]} />
      <Pop at={F("driver")} x={90} y={110} from="left"><Chip at={F("driver")} icon="🚗" bg={OR} color={BG}>A driver picks you up</Chip></Pop>
      <Pop at={F("roadclosed")} x={720} y={300} from="scale"><Chip at={F("roadclosed")} bg={RED} color="#fff" icon="⛔">Road closed</Chip></Pop>
      <Pop at={F("anotherroad")} x={720} y={400} from="scale"><Chip at={F("anotherroad")} bg={GREEN} color={BG} icon="↪">Takes another road</Chip></Pop>
      <Callout at={F("thatsanagent")} x={90} y={860} size={76} lines={[["= Agent", "hi"]]} />
    </Left>) },
  { a: F("anthropic1"), mode: "pip", el: (
    <Left>
      <Browser at={F("anthropic1")} x={90} y={110} w={1150} src="building.jpg" url="anthropic.com/engineering/building-effective-agents" zoom={[1, 1.12]} />
      <Pop at={F("describes")} x={140} y={610} w={1050} from="up">
        <Card accent={OR} style={{ padding: 30 }}>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 38, lineHeight: 1.3 }}>“Agents… are systems where LLMs <span style={{ color: OR }}>dynamically direct their own processes and tool usage</span>.”</div>
          <div style={{ fontWeight: 700, fontSize: 22, color: MUTED, marginTop: 12 }}>Anthropic · Building effective agents · Dec 2024</div>
        </Card>
      </Pop>
    </Left>) },
  { a: F("yougivethegoal"), mode: "pip", el: (
    <Left>
      <Callout at={F("yougivethegoal")} x={110} y={200} size={110} lines={["You give", ["the goal 🎯", "hi"]]} />
      <Callout at={F("figuresout")} x={110} y={500} size={110} lines={["AI figures", ["out the how 🤖", "hi"]]} />
      <Photo at={F("simple")} until={F("step2")} src="p7.png" side="left" x={780} h={440} label="SIMPLE!" />
    </Left>) },

  // STEP 2
  { a: F("step2"), mode: "full", el: <Banner at={F("step2")} n="02" title="The 4 parts of every agent" />, tag: "02|The 4 parts" },
  { a: F("howdoes"), mode: "pip", el: (
    <Left>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1300, height: 560, overflow: "hidden" }}><FourParts at={[F("brain"), F("tools"), F("memory"), F("loop")]} /></div>
      <div style={{ position: "absolute", left: 40, top: 560, display: "flex", gap: 12 }}>
        <PartCard at={F("brain")} n={1} emoji="🧠" title="Brain" sub="the AI model: thinks & decides" />
        <PartCard at={F("tools")} n={2} emoji="🛠️" title="Tools" sub="its hands: web, files, browser" />
        <PartCard at={F("memory")} n={3} emoji="💾" title="Memory" sub="the job, what it tried, you" />
        <PartCard at={F("loop")} n={4} emoji="🔁" title="Loop" sub="plan · act · check · repeat" />
      </div>
    </Left>) },
  { a: F("tools"), mode: "pip", el: (
    <Left>
      <Callout at={F("tools")} x={110} y={110} size={80} lines={["Part 2:", ["Tools = hands", "hi"]]} />
      <Flow x={110} y={420} w={1100} gap={20}>
        <Chip at={F("searching")} icon="🔎" size={52}>Search the web</Chip>
        <Chip at={F("readingafile")} icon="📄" size={52}>Read a file</Chip>
        <Chip at={F("openingabrowser")} icon="🌐" size={52}>Open a browser</Chip>
        <Chip at={F("runningacommand")} icon="⌨️" size={52}>Run a command</Chip>
        <Chip at={F("sending")} icon="📧" size={52}>Send an email</Chip>
      </Flow>
    </Left>) },
  { a: F("memory"), mode: "pip", el: (
    <Left>
      <Callout at={F("memory")} x={110} y={110} size={80} lines={["Part 3:", ["Memory", "hi"]]} />
      <Flow x={110} y={420} w={1100} gap={20} dir="column">
        <Chip at={F("whatthejob")} icon="📋" size={44}>What the job is</Chip>
        <Chip at={F("alreadytried")} icon="↩️" size={44}>What it already tried</Chip>
        <Chip at={F("aboutyou")} icon="🙋" size={44}>Things about you</Chip>
      </Flow>
    </Left>) },
  { a: F("loop"), mode: "pip", el: (
    <Left>
      <Callout at={F("loop")} x={110} y={110} size={70} lines={["Part 4: the loop", ["The secret sauce", "hi"]]} />
      <LoopRing at={F("makesaplan")} x={330} y={330} size={640} />
    </Left>) },
  { a: F("recap4"), mode: "full", el: (
    <Left>
      <div style={{ position: "absolute", left: 0, right: 0, top: 220, display: "flex", justifyContent: "center", gap: 22 }}>
        <PartCard at={F("recap4")} n={1} emoji="🧠" title="Brain" sub="thinks" on />
        <PartCard at={F("recap4") + 6} n={2} emoji="🛠️" title="Tools" sub="does" on />
        <PartCard at={F("recap4") + 12} n={3} emoji="💾" title="Memory" sub="remembers" on />
        <PartCard at={F("recap4") + 18} n={4} emoji="🔁" title="Loop" sub="repeats" on />
      </div>
      <Callout at={F("rememberonly")} x={0} y={700} w={1920} align="center" size={84} lines={[["Remember these 4", "hi"]]} />
    </Left>) },

  // STEP 3
  { a: F("step3"), mode: "full", el: <Banner at={F("step3")} n="03" title="The loop in action" />, tag: "03|The loop in action" },
  { a: F("watchtheloop"), mode: "pip", el: (
    <Left>
      <Pop at={F("illustration")} x={90} y={985} from="up"><div style={{ ...CAPS, fontSize: 26, color: BG, background: GOLD, padding: "6px 14px", borderRadius: 8, letterSpacing: 1 }}>Illustration, not a recording</div></Pop>
      <div style={{ position: "absolute", left: 90, top: 110, width: 1160 }}>
        <Card style={{ padding: 30, minHeight: 820 }}>
          <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 24, color: MUTED }}>agent · task</div>
          <Pop at={F("findthenew")} x={0} y={50} w={1100} from="up"><div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: OR }}>🎯 “Find the new AI tools from this week and write me a short brief.”</div></Pop>
          <div style={{ position: "absolute", left: 30, top: 200, display: "flex", flexDirection: "column", gap: 24 }}>
            <LogLine at={F("searchesthenews")} icon="🔎" text="search news → open 3 pages" />
            <LogLine at={F("broken")} icon="🔗" text="page 2: link broken (404)" strike={F("broken") + 6} />
            <LogLine at={F("checksthe")} icon="🔁" text="check result → try a different source ✓" color={GREEN} />
            <LogLine at={F("savessome")} icon="📝" text="save notes → notes.md" />
            <LogLine at={F("readsthenotes")} icon="👀" text="read notes back: 1 tool has no official link" color={GOLD} />
            <LogLine at={F("goesandfind")} icon="🔗" text="find the official link ✓" color={GREEN} />
            <LogLine at={F("writesthebrief")} icon="📄" text="write the brief ✓" color={GREEN} />
          </div>
        </Card>
      </div>
      <Photo at={F("normalprogram")} until={F("checksthe")} src="p0.png" side="left" x={700} h={520} label="CRASH!" />
    </Left>) },
  { a: F("nobodytold"), mode: "full", el: (
    <Left>
      <Callout at={F("nobodytold")} x={0} y={330} w={1920} align="center" size={130} lines={["Nobody told it", ["the steps", "hi"]]} />
      <Callout at={F("chose")} x={0} y={680} w={1920} align="center" size={60} lines={[["It chose them itself ✨", GOLD]]} />
    </Left>) },

  // STEP 4
  { a: F("step4"), mode: "full", el: <Banner at={F("step4")} n="04" title="Workflow vs agent" />, tag: "04|Workflow vs agent" },
  { a: F("mightbe"), mode: "face", el: <Callout at={F("ifthis")} x={80} y={790} size={66} lines={[["“If this, then that”", "hi"]]} /> },
  { a: F("workflowcomes"), mode: "pip", el: (
    <Left>
      <Callout at={F("workflowcomes")} x={90} y={110} size={76} lines={["Workflow", ["= fixed path", "hi"]]} />
      <Conveyor at={F("emailarrives")} x={90} y={400} />
      <Flow x={90} y={560} gap={16}>
        <Chip at={F("sametime")} icon="🔁">Same steps every time</Chip>
        <Chip at={F("cheap")} icon="💸" bg={GREEN} color={BG}>Cheap</Chip>
        <Chip at={F("cheap") + 8} icon="🎯" bg={GREEN} color={BG}>Predictable</Chip>
      </Flow>
      <Callout at={F("agentisdifferent")} x={90} y={700} size={60} lines={["Agent", ["= the AI picks the steps", "hi"]]} />
    </Left>) },
  { a: F("aidecides"), mode: "pip", el: (
    <Left>
      <Callout at={F("aidecides")} x={90} y={110} size={76} lines={["Agent", ["= the AI picks the steps", "hi"]]} />
      <AgentGraph at={F("aidecides")} x={90} y={420} />
    </Left>) },
  { a: F("whodecides"), mode: "full", el: (
    <Left>
      <Callout at={F("whodecides")} x={0} y={180} w={1920} align="center" size={140} lines={[["Who decides", "hi"], ["the steps?", "hi"]]} />
      <div style={{ position: "absolute", left: 360, top: 620, display: "flex", gap: 60 }}>
        <Pop at={F("ifyoudid")} x={0} y={0} from="up"><Card w={560} style={{ position: "relative", left: 0 }}><div style={{ ...CAPS, fontSize: 48 }}>🙋 You did</div><div style={{ ...CAPS, fontSize: 60, color: OR }}>→ Workflow</div></Card></Pop>
        <Pop at={F("iftheai")} x={640} y={0} from="up"><Card w={560} accent={OR}><div style={{ ...CAPS, fontSize: 48 }}>🤖 The AI did</div><div style={{ ...CAPS, fontSize: 60, color: OR }}>→ Agent</div></Card></Pop>
      </div>
    </Left>) },
  { a: F("ownadvice"), mode: "pip", el: (
    <Left>
      <Browser at={F("ownadvice")} x={90} y={110} w={1150} src="building.jpg" url="anthropic.com/engineering/building-effective-agents" zoom={[1.05, 1.15]} />
      <Pop at={F("ownadvice") + 10} x={140} y={560} w={1050} from="up">
        <Card accent={OR} style={{ padding: 28 }}>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 34, lineHeight: 1.3 }}>“We recommend finding <span style={{ color: OR }}>the simplest solution possible</span>, and only increasing complexity when needed.”</div>
        </Card>
      </Pop>
      <Pop at={F("costmore")} x={140} y={800} w={1050} from="up">
        <Card accent={RED} style={{ padding: 22 }}>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, lineHeight: 1.3 }}>“…higher costs, and the potential for <span style={{ color: RED }}>compounding errors</span>.”</div>
          <div style={{ fontWeight: 700, fontSize: 20, color: MUTED, marginTop: 8 }}>Anthropic · Building effective agents · Dec 2024</div>
        </Card>
      </Pop>
    </Left>) },
  { a: F("goodtoknow"), mode: "face", el: <Photo at={F("goodtoknow")} until={F("step5") - 2} src="p15.png" side="left" h={620} label="GOOD TO KNOW" /> },

  // STEP 5
  { a: F("step5"), mode: "full", el: <Banner at={F("step5")} n="05" title="Where agents came from" />, tag: "05|Where agents came from" },
  { a: F("mostpeople"), mode: "face", el: (
    <>
      <Callout at={F("mostpeople")} x={80} y={760} size={64} lines={["Most people think:", ["agents began in 2023", "hi"]]} />
      <Photo at={F("theydidnt")} until={F("backin")} src="p18.png" side="left" x={1300} h={640} label="NOPE" />
    </>) },
  { a: F("backin"), mode: "pip", el: (
    <Left>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1300, height: 1080, overflow: "hidden", opacity: 0.85 }}><Tunnel stops={[F("backin"), F("1990s"), F("oct2022"), F("monthlater"), F("2023"), F("oct2024"), F("2025")]} /></div>
      <YearCard at={F("backin")} until={F("1990s")} year="1960s–70s" title="Shakey the robot" sub="Built at SRI: it could look around, make a plan and move." />
      <YearCard at={F("1990s")} until={F("oct2022")} year="Early 1990s" title="“Agent” gets its name" sub="A system that senses, decides and acts." />
      <YearCard at={F("oct2022")} until={F("monthlater")} year="Oct 2022" title="ReAct paper" sub="A language model that mixes thinking with acting." img="react.jpg" />
      <YearCard at={F("monthlater")} until={F("2023")} year="Nov 2022" title="ChatGPT launches" sub="OpenAI, 30 November 2022." />
      <YearCard at={F("2023")} until={F("oct2024")} year="2023" title="AutoGPT goes viral" sub="An AI looping on a goal." />
      <YearCard at={F("oct2024")} until={F("2025")} year="Oct 2024" title="Claude uses a computer" sub="Looks at the screen, clicks and types." />
      <YearCard at={F("2025")} year="2025" title="Operator + Codex" sub="OpenAI: an agent with its own browser, and one for coding." />
    </Left>) },
  { a: F("ideaisold"), mode: "pip", el: (
    <Left>
      <Callout at={F("ideaisold")} x={110} y={200} size={100} lines={["The idea is old."]} />
      <Callout at={F("whatchanged")} x={110} y={420} size={60} lines={["What changed:"]} />
      <Flow x={110} y={530} gap={20}>
        <Chip at={F("bettermodels")} size={48} bg={OR} color={BG}>🧠 Better models</Chip>
        <Chip at={F("betterplaces")} size={48} bg={OR} color={BG}>🖥️ Better places to work</Chip>
      </Flow>
    </Left>) },

  // MIDDLE HOOK
  { a: F("nowwereach"), mode: "face", tag: "", el: <Callout at={F("nowwereach") + 6} x={80} y={800} size={60} lines={[["The part I was waiting for 👀", "hi"]]} /> },
  { a: F("sinceseptember"), mode: "full", el: (
    <Left>
      <LogoTrio at={[F("sinceseptember"), F("sinceseptember") + 6, F("sinceseptember") + 12]} server={F("fourthone")} />
      <Callout at={F("alwayson")} until={F("dontwait")} x={0} y={760} w={1920} align="center" size={100} lines={[["Always on", "hi"]]} />
      <Flow x={0} y={790} w={1920} gap={18} wrap>
        <div style={{ width: "100%", display: "flex", justifyContent: "center", gap: 18 }}>
          <Chip at={F("dontwait")} icon="⌨️">Don't wait for you to type</Chip>
          <Chip at={F("background")} icon="🌙">Work in the background</Chip>
          <Chip at={F("messageyoufirst")} icon="🔔" bg={OR} color={BG}>Message you first</Chip>
        </div>
      </Flow>
      <Pop at={F("fourthone") + 10} x={1180} y={640} from="scale"><Chip at={F("fourthone") + 10} bg={GOLD} color={BG} icon="🖥️">…and one you run yourself</Chip></Pop>
    </Left>) },
  { a: F("staytill"), mode: "face", el: <Photo at={F("staytill")} until={F("step6")} src="p4.png" side="left" h={640} label="STAY TILL THAT ONE" /> },

  // STEP 6
  { a: F("step6"), mode: "full", el: <Banner at={F("step6")} n="06" title="Meet the viral ones" />, tag: "06|The viral agents" },
  { a: F("dots"), mode: "full", el: (
    <Left>
      <LogoReveal name="openai" />
      <Callout at={F("dots") + 6} x={0} y={790} w={1920} align="center" size={110} lines={[["ChatGPT Dots", "hi"]]} />
      <Callout at={F("dots") + 12} x={0} y={930} w={1920} align="center" size={44} lines={[["from OpenAI", MUTED]]} />
    </Left>) },
  { a: F("announced"), mode: "pip", el: (
    <Left>
      <Browser at={F("announced")} x={90} y={150} w={1150} src="dots.jpg" url="openai.com · ChatGPT Dots" zoom={[1, 1.1]} />
      <DateBadge at={F("sept29")} x={900} y={90} top="ANNOUNCED" big="29 SEP 2026" />
      <Flow x={90} y={900} gap={14}>
        <Chip at={F("alwayson2")} icon="⚡">Always on</Chip>
        <Chip at={F("progress")} icon="⏩">Progress between chats</Chip>
        <Chip at={F("cloudcomputer")} icon="☁️">Own cloud computer + browser</Chip>
      </Flow>
    </Left>) },
  { a: F("connects"), mode: "pip", el: (
    <Left>
      <Callout at={F("connects")} x={110} y={140} size={70} lines={["Connects to your apps"]} />
      <Flow x={110} y={300} gap={18}>
        <Chip at={F("slack")} size={48}>💬 Slack</Chip>
        <Chip at={F("slack") + 8} size={48}>📁 Google Drive</Chip>
        <Chip at={F("gmail")} size={48}>✉️ Gmail</Chip>
      </Flow>
      <Browser at={F("plus")} x={110} y={470} w={760} src="dots_plus.jpg" url="ChatGPT Dots · now on Plus" />
      <DateBadge at={F("plus") + 6} x={900} y={560} top="NOW ON PLUS" big="2 DEC 2026" color={GOLD} />
    </Left>) },
  { a: F("muse"), mode: "full", el: (
    <Left>
      <LogoReveal name="meta" />
      <Callout at={F("muse") + 4} x={0} y={790} w={1920} align="center" size={110} lines={[["Muse", "hi"]]} />
      <Callout at={F("muse") + 10} x={0} y={930} w={1920} align="center" size={44} lines={[["from Meta", MUTED]]} />
    </Left>) },
  { a: F("metalaunched"), mode: "pip", el: (
    <Left>
      <Browser at={F("metalaunched")} x={90} y={150} w={1150} h={600} src="muse.jpg" url="meta.ai · Muse" zoom={[1, 1.08]} />
      <DateBadge at={F("sept8")} x={900} y={90} top="LAUNCHED" big="8 SEP 2026" />
      <Flow x={90} y={790} w={1160} gap={14}>
        <Chip at={F("browsing")} icon="🌐">Browsing</Chip>
        <Chip at={F("shopping")} icon="🛒">Shopping</Chip>
        <Chip at={F("forms")} icon="📝">Filling forms</Chip>
        <Chip at={F("emails")} icon="✉️">Sending emails</Chip>
        <Chip at={F("travel")} icon="✈️">Booking travel</Chip>
      </Flow>
    </Left>) },
  { a: F("secure"), mode: "pip", el: (
    <Left>
      <Pop at={F("secure")} x={110} y={140} from="left"><Chip at={F("secure")} size={46} icon="🔒">Its own secure virtual machine</Chip></Pop>
      <Pop at={F("signoff")} x={210} y={300} w={820} from="up">
        <Card accent={OR} style={{ padding: 34 }}>
          <div style={{ ...CAPS, fontSize: 40 }}>✋ Muse wants to:</div>
          <div style={{ fontWeight: 700, fontSize: 34, marginTop: 12, color: "#d6d9de" }}>Send an email · Make a purchase</div>
          <div style={{ display: "flex", gap: 16, marginTop: 26 }}>
            <div style={{ ...CAPS, fontSize: 30, background: OR, color: BG, padding: "14px 28px", borderRadius: 14 }}>Approve</div>
            <div style={{ ...CAPS, fontSize: 30, background: LINE, color: INK, padding: "14px 28px", borderRadius: 14 }}>Not now</div>
          </div>
        </Card>
      </Pop>
      <Pop at={F("country")} x={110} y={760} from="scale" rot={-2}><div style={{ ...CAPS, fontSize: 64, background: GOLD, color: BG, padding: "10px 26px", borderRadius: 16 }}>🌍 Check your country</div></Pop>
      <Src at={F("signoff")} x={210} y={640}>Illustration</Src>
    </Left>) },
  { a: F("duet"), mode: "full", el: (
    <Left>
      <LogoReveal name="claude" gold />
      <Callout at={F("duet") + 4} x={0} y={790} w={1920} align="center" size={110} lines={[["Claude Duet", "hi"]]} />
      <Callout at={F("duet") + 10} x={0} y={930} w={1920} align="center" size={44} lines={[["from Anthropic", MUTED]]} />
    </Left>) },
  { a: F("researchpreview"), mode: "pip", el: (
    <Left>
      <Browser at={F("researchpreview")} x={90} y={150} w={1150} src="duet.jpg" url="claude.com · Duet" zoom={[1, 1.08]} />
      <DateBadge at={F("oct21")} x={860} y={90} top="RESEARCH PREVIEW" big="21 OCT 2026" />
      <Flow x={90} y={880} gap={14}>
        <Chip at={F("morningbrief")} icon="☀️">Morning brief</Chip>
        <Chip at={F("eye")} icon="👀">Watches your apps</Chip>
        <Chip at={F("checkswithyou")} icon="✋" bg={OR} color={BG}>Asks before it acts</Chip>
      </Flow>
      <Pop at={F("waitlist")} x={760} y={980} from="scale" rot={-3}><div style={{ ...CAPS, fontSize: 40, background: GOLD, color: BG, padding: "6px 18px", borderRadius: 12 }}>Waitlist · paid plans</div></Pop>
    </Left>) },
  { a: F("promised"), mode: "pip", el: (
    <Left>
      <div style={{ position: "absolute", left: 110, top: 200, display: "flex", gap: 50 }}>
        <Pop at={F("companiescloud")} x={0} y={0} from="up"><Card w={520}><div style={{ fontSize: 80 }}>☁️</div><div style={{ ...CAPS, fontSize: 50 }}>Their cloud</div><div style={{ fontWeight: 700, fontSize: 28, color: MUTED, marginTop: 8 }}>Dots · Muse · Duet</div></Card></Pop>
        <Pop at={F("opensource")} x={570} y={0} from="up"><Card w={520} accent={OR}><div style={{ fontSize: 80 }}>🖥️</div><div style={{ ...CAPS, fontSize: 50, color: OR }}>Your own server</div><div style={{ fontWeight: 700, fontSize: 28, color: MUTED, marginTop: 8 }}>Open-source agents</div></Card></Pop>
      </div>
      <Callout at={F("runyourself")} x={110} y={680} size={80} lines={[["You run it yourself", "hi"]]} />
    </Left>) },
  { a: F("hermes"), mode: "pip", el: (
    <Left>
      <Browser at={F("hermes")} x={90} y={150} w={1150} src="hermes.jpg" url="hermes-agent.nousresearch.com" zoom={[1, 1.08]} />
      <DateBadge at={F("feb2026")} x={860} y={90} top="NOUS RESEARCH" big="FEB 2026" />
      <Flow x={90} y={880} gap={14}>
        <Chip at={F("opensource2")} icon="🔓">Open source (MIT)</Chip>
        <Chip at={F("remembers")} icon="💾">Remembers across sessions</Chip>
        <Chip at={F("skills")} icon="🧩" bg={OR} color={BG}>Builds its own skills</Chip>
      </Flow>
      <Callout at={F("getsbetter")} x={110} y={985} size={46} lines={[["Gets better the more you use it", GOLD]]} />
    </Left>) },
  { a: F("passed"), mode: "pip", el: (
    <Left>
      <div style={{ position: "absolute", left: 0, top: 80, width: 1300, height: 800, overflow: "hidden" }}><Podiums at={F("passed")} /></div>
      <Pop at={F("passed") + 30} x={240} y={140} from="scale"><Img src={B("hermes_banner.png")} style={{ width: 440, background: "#fff", padding: 12, borderRadius: 12 }} /></Pop>
      <Pop at={F("passed") + 36} x={720} y={220} from="scale"><Img src={B("openclaw_banner.png")} style={{ width: 400, borderRadius: 12 }} /></Pop>
      <Callout at={F("leaderboard")} x={110} y={860} size={52} lines={[["Passed OpenClaw on one usage leaderboard", "hi"]]} />
      <Src at={F("leaderboard")} x={110} y={940}>OpenRouter daily token ranking, 10 May 2026 (The Batch). OpenClaw still led the all-time total.</Src>
    </Left>) },
  { a: F("openclaw"), mode: "pip", el: (
    <Left>
      <Browser at={F("openclaw")} x={90} y={200} w={1150} src="openclaw_gh.jpg" url="github.com/openclaw/openclaw" zoom={[1, 1.08]} />
      <Callout at={F("openclaw") + 8} x={90} y={122} size={46} lines={[["Started the personal-agent wave", "hi"]]} />
      <Flow x={90} y={880} gap={14}>
        <Chip at={F("whatsapp")} icon="💬">WhatsApp</Chip>
        <Chip at={F("telegram")} icon="✈️">Telegram</Chip>
        <Chip at={F("security")} icon="⚠️" bg={RED} color="#fff">Security problems early on</Chip>
      </Flow>
      <Src at={F("security")} x={90} y={970}>Source: The Batch (DeepLearning.AI)</Src>
      <Photo at={F("security") + 6} until={F("nextvideo1")} src="p6.png" side="left" x={960} h={500} />
    </Left>) },
  { a: F("nextvideo1"), mode: "face", el: <Callout at={F("nextvideo1") + 4} x={80} y={800} size={58} lines={["Next video:", ["Set up Hermes with me", "hi"]]} /> },

  // KINDS + CHOOSE + SAFETY
  { a: F("besides"), mode: "pip", tag: "06|More kinds of agents", el: (
    <Left>
      <div style={{ position: "absolute", left: 80, top: 110, display: "grid", gridTemplateColumns: "560px 560px", gap: 26 }}>
        <KindCard at={F("coding")} emoji="💻" title="Coding" ex="Claude Code · Codex" does="Read your project, write files, run tests" />
        <KindCard at={F("research")} emoji="🔎" title="Research" ex="Deep research in ChatGPT" does="Search many sources, write a report" />
        <KindCard at={F("browseragents")} emoji="🌐" title="Browser" ex="ChatGPT agent · Claude computer use" does="Click and type on websites" />
        <KindCard at={F("teams")} emoji="👥" title="Agent teams" ex="Several agents working together" does="Each has a name and a job" />
      </div>
    </Left>) },
  { a: F("howdoyouchoose"), mode: "pip", el: (
    <Left>
      <Callout at={F("howdoyouchoose")} x={110} y={110} size={84} lines={["Start from the job,", ["not the tool", "hi"]]} />
      <div style={{ position: "absolute", left: 110, top: 400, display: "flex", flexDirection: "column", gap: 22 }}>
        {([["buildingsomething", "🛠️ Building something?", "Coding agent"], ["needanswers", "❓ Need answers?", "Research agent"], ["repeats", "🔁 Repeats every day?", "Always-on agent"]] as const).map(([k, q, a]) => (
          <Pop key={k} at={F(k)} x={0} y={0} from="left" style={{ position: "relative" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div style={{ ...CAPS, fontSize: 44, width: 560, color: INK }}>{q}</div>
              <div style={{ ...CAPS, fontSize: 44, color: BG, background: OR, padding: "6px 20px", borderRadius: 12 }}>{a}</div>
            </div>
          </Pop>
        ))}
      </div>
    </Left>) },
  { a: F("onething"), mode: "pip", el: (
    <Left>
      <div style={{ position: "absolute", left: 640, top: 140, width: 640, height: 640 }}><Shield at={F("startsmall")} /></div>
      <Callout at={F("mistakes")} x={110} y={130} size={70} lines={["Agents can", ["make mistakes", "hi"]]} />
      <Pop at={F("fullaccess")} x={110} y={360} w={640} from="left">
        <Card accent={RED} style={{ background: "#2a1416" }}>
          <div style={{ ...CAPS, fontSize: 44, color: RED }}>⚠️ Some agents get full computer access</div>
          <div style={{ fontWeight: 700, fontSize: 28, color: "#e4c9ca", marginTop: 10 }}>Run commands · change files · without asking</div>
        </Card>
      </Pop>
      <Pop at={F("pause")} x={110} y={640} from="left"><Chip at={F("pause")} bg={GREEN} color={BG} icon="✋">Muse & Duet pause first ✓</Chip></Pop>
      <Callout at={F("startsmall")} x={110} y={800} size={54} lines={[["Start small. Check the result.", GOLD]]} />
    </Left>) },

  // CTA
  { a: F("nowyouknow"), mode: "pip", tag: "", el: (
    <Left>
      <div style={{ position: "absolute", left: 40, top: 170, display: "flex", gap: 12 }}>
        <PartCard at={F("nowyouknow")} n={1} emoji="🧠" title="Brain" sub="thinks" on />
        <PartCard at={F("nowyouknow") + 5} n={2} emoji="🛠️" title="Tools" sub="does" on />
        <PartCard at={F("nowyouknow") + 10} n={3} emoji="💾" title="Memory" sub="remembers" on />
        <PartCard at={F("nowyouknow") + 15} n={4} emoji="🔁" title="Loop" sub="repeats" on />
      </div>
      <Callout at={F("workflow2")} x={110} y={620} size={60} lines={[["+ Workflow vs agent ✓", GOLD]]} />
    </Left>) },
  { a: F("tellme"), mode: "pip", el: (
    <Left>
      <Pop at={F("tellme")} x={110} y={140} w={1100} from="up">
        <Card accent={OR} style={{ padding: 36 }}>
          <div style={{ fontWeight: 800, fontSize: 26, color: MUTED }}>💬 Comment below</div>
          <div style={{ ...CAPS, fontSize: 56, marginTop: 10 }}>Which would you try first?</div>
          <div style={{ display: "flex", gap: 14, marginTop: 20 }}>
            {["Dots", "Muse", "Duet", "Hermes"].map((n, i) => <Chip key={n} at={F("dotsmuse") + i * 5} size={40} bg={i === 3 ? OR : PANEL} color={i === 3 ? BG : INK}>{n}</Chip>)}
          </div>
        </Card>
      </Pop>
      <Pop at={F("boringjob")} x={110} y={560} w={1100} from="up">
        <Card style={{ padding: 30 }}>
          <div style={{ ...CAPS, fontSize: 48 }}>+ One boring job you'd hand to an agent 😴</div>
        </Card>
      </Pop>
    </Left>) },
  { a: F("nextvideo2"), mode: "pip", el: (
    <Left>
      <Callout at={F("nextvideo2")} x={110} y={180} size={84} lines={["Next video:", ["set up an agent", "hi"], ["with me, on screen", "hi"]]} />
      <Pop at={F("subscribe")} x={110} y={640} from="scale">
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ ...CAPS, fontSize: 52, background: "#FF0033", color: "#fff", padding: "16px 36px", borderRadius: 999 }}>Subscribe</div>
          <div style={{ fontSize: 70, transform: `rotate(${Math.sin(0) * 10}deg)` }}>🔔</div>
        </div>
      </Pop>
    </Left>) },
  { a: F("ifthishelped"), mode: "face", el: (
    <Flow x={80} y={860} gap={16}>
      <Chip at={F("like")} icon="👍" size={44}>Like</Chip>
      <Chip at={F("share")} icon="↗️" size={44} bg={OR} color={BG}>Share with that one friend</Chip>
    </Flow>) },
  { a: F("thankyou"), mode: "face" },
  { a: T(DUR), mode: "full", el: (
    <Left>
      <Callout at={T(DUR)} x={0} y={330} w={1920} align="center" size={110} lines={["AI with Kalyan"]} />
      <Callout at={T(DUR) + 8} x={0} y={500} w={1920} align="center" size={64} lines={[["aiwithkalyan.com", "hi"]]} />
      <Callout at={T(DUR) + 14} x={0} y={640} w={1920} align="center" size={40} lines={[["Next: set up your own AI agent", MUTED]]} />
    </Left>) },
];

type K = keyof typeof C;
const SFX: [string, number, number][] = [
  ...(["step1", "step2", "step3", "step4", "step5", "step6"] as K[]).map((k): [string, number, number] => ["impact.wav", F(k), 0.28]),
  ...(["what", "simple", "normalprogram", "goodtoknow", "theydidnt", "staytill"] as K[]).map((k): [string, number, number] => ["pop.wav", F(k), 0.4]),
  ["pop.wav", F("security") + 6, 0.4],
  ...(["sept29", "sept8", "oct21", "feb2026"] as K[]).map((k): [string, number, number] => ["ding.wav", F(k), 0.22]),
  ["ding.wav", F("plus") + 6, 0.22],
  ...(["chatbottalks", "agentdoes", "whodecides", "nobodytold", "alwayson", "mistakes"] as K[]).map((k): [string, number, number] => ["swish.wav", F(k), 0.3]),
  ["notify.wav", F("messages"), 0.3], ["notify.wav", F("messages") + 6, 0.25], ["notify.wav", F("messages") + 12, 0.25],
  ...(["openai", "meta", "anthropic"] as K[]).map((k): [string, number, number] => ["swish.wav", F(k), 0.25]),
  ...(["whatai", "fourparts", "workflow", "viral"] as K[]).map((k): [string, number, number] => ["click.wav", F(k), 0.35]),
  ...(["brain", "tools", "memory", "loop"] as K[]).map((k): [string, number, number] => ["blip.wav", F(k), 0.3]),
  ["click.wav", F("subscribe"), 0.45], ["pop.wav", F("like"), 0.35], ["glitch.wav", F("broken"), 0.25],
];

export const Long1: React.FC = () => {
  const segs = SEGS();
  const sfx: [string, number, number][] = [...SFX];
  segs.forEach((s, i) => { if (i > 0 && s.mode !== segs[i - 1].mode) sfx.push(["whoosh.wav", s.a - 2, 0.35]); });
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
      <Audio src={staticFile("r/l1_music.wav")} volume={(f) => interpolate(f, [0, 20, L1_FRAMES - 60, L1_FRAMES], [0, 0.085, 0.085, 0], cl)} />
      {sfx.map(([file, at, v], i) => (
        <Sequence key={"s" + i} from={Math.max(0, at)} durationInFrames={45}><Audio src={staticFile(`sfx/${file}`)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
