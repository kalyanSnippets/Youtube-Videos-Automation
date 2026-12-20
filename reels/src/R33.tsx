import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r33_words.json";
import face from "../public/r/r33_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 33 v3: "Claude calls you" (Bland MCP). Real visuals only (user asked to drop all drawn 2D/3D graphics):
   - real terminal: `claude mcp add … bland` and `claude mcp login bland` run for real in Claude Code 2.1.353 (20 Dec 2026),
     replayed with its real timing in a terminal emulator and screen-recorded;
   - real bland.ai pages (home, pricing, Bland sign-in) and docs.bland.ai pages (Claude Code setup, Personal AI agents,
     tool reference), screen-recorded / captured 20 Dec 2026;
   - free stock clips from Mixkit (Mixkit free licence) for the use cases.
   Light overlays only: zoom, highlight boxes, step labels. Screen card + face cam layout. The 3D version is kept in R33_3d.tsx. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[] };
const BASE = "r/r33_aroll.mp4";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R33_FRAMES = Math.ceil(END * FPS);

const BG = "#120D0B", BG2 = "#2A1812", ORANGE = "#E0623A", GOLD = "#F4C27A", WHITE = "#FFFFFF", INK = "#1A1410", GREEN = "#22B573";
const backE = Easing.out(Easing.back(1.6));
const io = Easing.inOut(Easing.cubic);
const prog = (t: number, a: number, d = 0.3, e: (x: number) => number = backE) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: e });
const B = (n: string) => staticFile(`b/r33/${n}`);

/* ---------- layout ---------- */
const CARD = { x: 40, y: 150, w: 1000, h: 880 };
const IN = 26;
const CAM = { x: 40, y: 1190, w: 1000, h: 690 };
type Mode = "face" | "split";
const MODES: [number, Mode][] = [[0, "face"], [4.42, "split"], [59.4, "face"]];
const modeAt = (t: number) => { let m: Mode = "face"; for (const [a, k] of MODES) if (t >= a) m = k; return m; };
const lastSwitch = (t: number) => { let s = -10; for (const [a] of MODES) if (t >= a) s = a; return s; };
const faceY = (t: number) => { const { t: T, cy } = FT; let i = 0; while (i < T.length - 2 && T[i + 1] <= t) i++; const k = Math.min(1, Math.max(0, (t - T[i]) / ((T[i + 1] - T[i]) || 1))); return cy[i] + (cy[i + 1] - cy[i]) * k; };

const Backdrop: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 80% at 50% 0%, ${BG2} 0%, ${BG} 62%)` }}>
    <AbsoluteFill style={{ background: "radial-gradient(40% 30% at 85% 92%, rgba(224,98,58,0.16), transparent 70%)" }} />
  </AbsoluteFill>
);
const WALL = "linear-gradient(135deg, #F4C27A 0%, #E0623A 40%, #A8324A 75%, #5A1F3A 100%)";

/* ---------- scenes (all real footage / real screens) ---------- */
type Scene = { a: number; b: number; kind: "vid" | "img"; n: string; from?: number; rate?: number; pos?: string;
  zoom?: [number, number, number, number, number, number, number, number]; // [t0, t1, s0, s1, ox0, oy0, ox1, oy1] (% of the frame)
  kb?: boolean; credit?: string };
const SC: Scene[] = [
  { a: 4.42, b: 8.44, kind: "vid", n: "mk_34091.mp4", from: 2, kb: true, credit: "Mixkit" },
  { a: 8.44, b: 11.08, kind: "vid", n: "mk_99896.mp4", from: 0, kb: true, credit: "Mixkit" },
  { a: 11.08, b: 13.54, kind: "img", n: "pricing.jpg", pos: "0% 0%", zoom: [11.5, 12.2, 1.0, 1.9, 50, 40, 14, 64], credit: "bland.ai/pricing · 20 Dec 2026" },
  { a: 13.54, b: 18.36, kind: "vid", n: "web_home.mp4", from: 0, credit: "bland.ai" },
  { a: 18.36, b: 22.85, kind: "vid", n: "term.mp4", from: 0.78, rate: 1.45, credit: "real run · Claude Code" },
  { a: 22.85, b: 23.9, kind: "img", n: "login.png", zoom: [22.85, 23.3, 1.2, 1.55, 25, 50, 25, 50], credit: "bland.ai sign-in" },
  { a: 23.9, b: 26.24, kind: "img", n: "docs_cc.png", zoom: [24.2, 24.8, 1.0, 1.75, 50, 30, 52, 30], credit: "docs.bland.ai · Claude Code guide" },
  { a: 26.24, b: 29.36, kind: "img", n: "docs_agents.png", zoom: [26.5, 27.2, 1.0, 1.6, 50, 50, 40, 62], credit: "docs.bland.ai · Personal AI agents" },
  { a: 29.36, b: 34.06, kind: "vid", n: "mk_49934.mp4", from: 1.2, kb: true, credit: "Mixkit" },
  { a: 34.06, b: 37.58, kind: "vid", n: "web_tools.mp4", from: 3, credit: "docs.bland.ai · MCP tool reference" },
  { a: 37.58, b: 44.14, kind: "vid", n: "mk_39790.mp4", from: 0, kb: true, credit: "Mixkit" },
  { a: 44.14, b: 46.08, kind: "vid", n: "mk_29050.mp4", from: 1, kb: true, credit: "Mixkit" },
  { a: 46.08, b: 48.82, kind: "vid", n: "mk_4385.mp4", from: 2, kb: true, credit: "Mixkit" },
  { a: 48.82, b: 59.45, kind: "vid", n: "mk_41638.mp4", from: 0, kb: true, credit: "Mixkit" },
];
const ScreenLayer: React.FC<{ t: number }> = ({ t }) => (
  <>
    {SC.map((s, i) => {
      if (t < s.a - 0.01 || t >= s.b + 0.2) return null;
      const fadeIn = i === 0 ? 1 : interpolate(t, [s.a, s.a + 0.18], [0, 1], clamp);
      let sc = 1, ox = 50, oy = 50;
      if (s.zoom) { const [t0, t1, s0, s1, x0, y0, x1, y1] = s.zoom; const k = interpolate(t, [t0, t1], [0, 1], { ...clamp, easing: io }); sc = s0 + (s1 - s0) * k; ox = x0 + (x1 - x0) * k; oy = y0 + (y1 - y0) * k; }
      if (s.kb) sc = 1.04 + 0.06 * interpolate(t, [s.a, s.b], [0, 1], clamp);
      const st: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: s.pos ?? "50% 0%" };
      return (
        <div key={i} style={{ position: "absolute", inset: 0, opacity: fadeIn, overflow: "hidden" }}>
          <div style={{ position: "absolute", inset: 0, transform: `scale(${sc})`, transformOrigin: `${ox}% ${oy}%` }}>
            {s.kind === "vid" ? (
              <Sequence from={f(s.a)} layout="none"><OffthreadVideo src={B(s.n)} muted startFrom={f(s.from ?? 0)} playbackRate={s.rate ?? 1} style={{ ...st, objectPosition: s.pos ?? (s.n.startsWith("mk_") ? "50% 50%" : "50% 0%") }} /></Sequence>
            ) : <Img src={B(s.n)} style={st} />}
          </div>
        </div>
      );
    })}
  </>
);
const curScene = (t: number) => SC.find((s) => t >= s.a && t < s.b);

/* ---------- light overlays: labels, highlight boxes, cursor ---------- */
const Chip: React.FC<{ t: number; at: number; out: number; children: React.ReactNode; x?: number; y: number; bg?: string; color?: string; size?: number }> = ({ t, at, out, children, x = 540, y, bg = WHITE, color = INK, size = 34 }) => {
  const p = prog(t, at, 0.32); const o = 1 - prog(t, out - 0.2, 0.2, io); if (p <= 0 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * p})`, opacity: Math.min(p * 1.5, 1) * o, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size,
      padding: `${size * 0.34}px ${size * 0.7}px`, borderRadius: 999, boxShadow: "0 14px 34px rgba(0,0,0,0.45)", whiteSpace: "nowrap" }}>{children}</div>
  );
};
/* highlight box in card-inner coordinates */
const HBox: React.FC<{ t: number; at: number; out: number; x: number; y: number; w: number; h: number; c?: string }> = ({ t, at, out, x, y, w, h, c = ORANGE }) => {
  const p = prog(t, at, 0.3, Easing.out(Easing.cubic)); const o = 1 - prog(t, out - 0.15, 0.15, io); if (p <= 0 || o <= 0) return null;
  return <div style={{ position: "absolute", left: CARD.x + IN + x, top: CARD.y + IN + y, width: w * p, height: h, border: `6px solid ${c}`, borderRadius: 16, boxShadow: `0 0 34px ${c}99`, opacity: o }} />;
};
const Cursor: React.FC<{ t: number; a: number; b: number; x0: number; y0: number; x1: number; y1: number; click: number }> = ({ t, a, b, x0, y0, x1, y1, click }) => {
  if (t < a || t >= b) return null;
  const k = interpolate(t, [a, click - 0.1], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const x = CARD.x + IN + x0 + (x1 - x0) * k, y = CARD.y + IN + y0 + (y1 - y0) * k; const r = interpolate(t, [click, click + 0.5], [0, 1], clamp);
  return (
    <>
      {r > 0 && r < 1 && <div style={{ position: "absolute", left: x - 50 * r, top: y - 50 * r, width: 100 * r, height: 100 * r, borderRadius: 99, border: `5px solid ${ORANGE}`, opacity: 1 - r }} />}
      <svg width="46" height="54" viewBox="0 0 22 26" style={{ position: "absolute", left: x - 4, top: y - 2, filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5))", transform: `scale(${t >= click && t < click + 0.12 ? 0.85 : 1})` }}>
        <path d="M2 1 L2 20 L7 15.5 L10.5 23 L13.5 21.6 L10 14.4 L17 14.2 Z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </>
  );
};

const TOP = CARD.y + 70, BOT = CARD.y + CARD.h - 70;
const Overlays: React.FC<{ t: number }> = ({ t }) => (
  <>
    <Chip t={t} at={4.6} out={8.44} y={TOP}>⏳ You type… then wait</Chip>
    <Chip t={t} at={9.7} out={11.08} y={TOP} bg={ORANGE} color={WHITE}>📞 What if Claude called YOU?</Chip>
    <Chip t={t} at={11.2} out={18.36} y={TOP}>Step 1 · free account on <span style={{ color: ORANGE }}>bland.ai</span></Chip>
    <Chip t={t} at={13.6} out={18.36} y={BOT} size={28} bg="rgba(20,14,11,0.92)" color="#F3E9E1">Free to start · calls use credits (~$0.14/min)</Chip>
    <Chip t={t} at={14.2} out={18.36} y={CARD.y + 160} size={30} bg={ORANGE} color={WHITE}>Bland = an AI phone-calling service</Chip>
    <Chip t={t} at={18.45} out={26.24} y={TOP}>Step 2 · connect it to Claude Code</Chip>
    <Chip t={t} at={22.9} out={23.9} y={BOT} size={28} bg={GREEN} color={WHITE}>Sign in with your Bland account</Chip>
    <Chip t={t} at={25.25} out={26.24} y={BOT} size={30} bg={GREEN} color={WHITE}>✓ bland · Connected</Chip>
    <Chip t={t} at={26.35} out={29.36} y={TOP}>Step 3 · just ask</Chip>
    <Chip t={t} at={27.5} out={29.36} y={BOT} size={32} bg="#16120F" color="#F3E9E1"><span style={{ fontFamily: MONO, color: ORANGE }}>❯</span> <span style={{ fontFamily: MONO }}>call my phone and say hi</span></Chip>
    <Chip t={t} at={29.5} out={34.06} y={TOP} bg={ORANGE} color={WHITE}>📞 Your phone rings…</Chip>
    <Chip t={t} at={31.75} out={34.06} y={BOT} bg={GREEN} color={WHITE}>…and it's Claude on the line</Chip>
    <Chip t={t} at={34.2} out={37.58} y={TOP}>Bland MCP · real tools Claude can use</Chip>
    <Chip t={t} at={37.7} out={44.14} y={TOP}>🎵 Stuck on hold? Claude waits for you</Chip>
    <Chip t={t} at={43.4} out={44.14} y={BOT} size={30} bg={GREEN} color={WHITE}>✓ You don't have to</Chip>
    <Chip t={t} at={44.25} out={48.82} y={TOP}>🍝 Claude books your table</Chip>
    <Chip t={t} at={47.7} out={48.82} y={BOT} size={30} bg={GREEN} color={WHITE}>✓ Reservation made</Chip>
    <Chip t={t} at={50.6} out={59.4} y={TOP}>⭐ My favourite: it calls you when it's stuck</Chip>
    <Chip t={t} at={54.54} out={56.8} y={BOT} size={30} bg="#B83A3A" color={WHITE}>✗ No guessing, no mistakes</Chip>
    <Chip t={t} at={56.88} out={59.4} y={BOT} size={30} bg={GREEN} color={WHITE}>✓ It asks you what to do</Chip>
    {/* highlight boxes / cursor: positions tuned on stills */}
    <HBox t={t} at={12.35} out={13.54} x={100} y={622} w={540} h={64} c={GREEN} />
    <HBox t={t} at={12.75} out={13.54} x={100} y={500} w={350} h={118} c={ORANGE} />
    <Cursor t={t} a={12.6} b={13.54} x0={760} y0={560} x1={330} y1={790} click={13.15} />
    <HBox t={t} at={25.2} out={26.24} x={60} y={348} w={830} h={70} c={GREEN} />
    <HBox t={t} at={27.6} out={29.36} x={70} y={418} w={830} h={110} c={ORANGE} />
  </>
);

const Credit: React.FC<{ t: number }> = ({ t }) => {
  const s = curScene(t); if (!s?.credit) return null;
  return <div style={{ position: "absolute", right: CARD.x + 30, top: CARD.y + CARD.h + 10, fontFamily: INTER, fontWeight: 600, fontSize: 20, color: "rgba(255,230,210,0.55)" }}>{s.credit}</div>;
};

const ScreenCard: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: 40, background: WALL, boxShadow: "0 40px 90px rgba(0,0,0,0.55)", overflow: "hidden" }}>
    <div style={{ position: "absolute", inset: IN, borderRadius: 22, overflow: "hidden", background: "#0E0B0A" }}>
      <ScreenLayer t={t} />
    </div>
  </div>
);

const FaceCam: React.FC<{ t: number }> = ({ t }) => {
  const s = CAM.w / 1080; const vh = 1920 * s; const cy = faceY(t) * s;
  const top = Math.min(0, Math.max(CAM.h - vh, CAM.h * 0.42 - cy));
  return (
    <div style={{ position: "absolute", left: CAM.x, top: CAM.y, width: CAM.w, height: CAM.h, borderRadius: 40, overflow: "hidden", boxShadow: "0 30px 70px rgba(0,0,0,0.55)", border: "2px solid rgba(255,220,190,0.14)" }}>
      <OffthreadVideo src={staticFile(BASE)} muted style={{ position: "absolute", left: 0, top, width: CAM.w, height: vh }} />
    </div>
  );
};

/* ---------- captions ---------- */
const KEY = new Set(["phone", "call", "calls", "waiting", "instead", "free", "bland", "setup", "claude", "code", "mcp", "connected", "hi", "rings", "talking", "interesting", "hold", "music", "table", "restaurant", "reservation", "favorite", "stuck", "mistakes", "useful", "comments", "follow"]);
const chunks = chunkWords(D.words, 3, 20);
const Captions: React.FC<{ t: number; y: number }> = ({ t, y }) => {
  if (t >= 61.2) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const p = prog(t, c.s, 0.14, Easing.out(Easing.cubic));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", gap: 14, transform: `translateY(${(1 - p) * 10}px)`, opacity: p }}>
      {c.words.map((w, i) => {
        const k = w.w.toLowerCase().replace(/[^a-z']/g, ""); const on = KEY.has(k) && t >= w.s - 0.05;
        return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 60, lineHeight: 1.1, padding: on ? "4px 18px" : "4px 2px", borderRadius: 16, background: on ? WHITE : "transparent", color: on ? INK : WHITE, textShadow: on ? "none" : "0 4px 14px rgba(0,0,0,0.75)" }}>{w.w.replace(/[,.?!]$/, "")}</span>;
      })}
    </div>
  );
};

const Hook: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 0.15, 0.35); const o = 1 - prog(t, 4.2, 0.2, io); if (p <= 0 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 200, textAlign: "center", opacity: p * o, transform: `translateY(${(1 - p) * -20}px)` }}>
      <span style={{ background: WHITE, color: INK, fontFamily: INTER, fontWeight: 900, fontSize: 66, lineHeight: 1.3, padding: "8px 26px", borderRadius: 20, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>
        Claude can <span style={{ color: ORANGE }}>call your phone</span> 📞
      </span>
    </div>
  );
};
const CommentBox: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 61.2, 0.35); const o = 1 - prog(t, 66.1, 0.25, io); if (p <= 0 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 1240, transform: `scale(${0.7 + 0.3 * p})`, opacity: p * o, background: WHITE, borderRadius: 34, padding: "28px 34px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}>
      <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#6B7280" }}>Add a comment…</div>
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, marginTop: 8 }}>💬 <span style={{ color: ORANGE }}>CALL</span></div>
      <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#374151", marginTop: 8 }}>hold music · table booking · stuck agent?</div>
    </div>
  );
};
const FollowTap: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 67.4, 0.3); if (p <= 0) return null; const tapped = t >= 67.9;
  return (
    <div style={{ position: "absolute", left: "50%", top: 1430, transform: `translate(-50%,0) scale(${0.7 + 0.3 * p})`, opacity: p, display: "flex", alignItems: "center", gap: 20, background: WHITE, borderRadius: 999, padding: "16px 20px 16px 30px", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}>
      <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>@ai_with_kalyan</span>
      <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: WHITE, background: tapped ? GREEN : ORANGE, borderRadius: 999, padding: "10px 26px" }}>{tapped ? "Following ✓" : "Follow"}</span>
    </div>
  );
};
const EndCard: React.FC<{ t: number }> = ({ t }) => {
  const a = D.duration; if (t < a) return null;
  const p = prog(t, a, 0.4); const o = 1 - interpolate(t, [END - 0.5, END], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ opacity: Math.min(1, p) * o }}>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36, transform: `scale(${0.7 + 0.3 * p})` }}>
          <Img src={B("claude.svg")} style={{ width: 150, height: 150 }} /><span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 70, color: WHITE }}>+</span>
          <div style={{ background: "#FBF6F0", borderRadius: 28, padding: "26px 30px" }}><Img src={B("bland_word.png")} style={{ width: 220 }} /></div>
        </div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 96, color: WHITE }}>Claude calls you</div>
        <div style={{ background: WHITE, borderRadius: 999, padding: "22px 50px", fontFamily: INTER, fontWeight: 900, fontSize: 56, color: INK }}>💬 Comment <span style={{ color: ORANGE }}>CALL</span></div>
        <div style={{ border: `3px solid ${WHITE}`, borderRadius: 999, padding: "16px 40px", fontFamily: INTER, fontWeight: 700, fontSize: 38, color: WHITE }}>📘 Full setup guide · aiwithkalyan.com</div>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 34, color: GOLD }}>Follow @ai_with_kalyan for simple AI tricks</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Reel33: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const mode = modeAt(t); const sw = lastSwitch(t);
  const fade = interpolate(t, [sw, sw + 5 / FPS], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ opacity: fade, transform: `scale(${0.96 + 0.04 * fade})` }}>
        {mode === "face" ? (
          <AbsoluteFill>
            <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(12,10,9,0) 58%, rgba(12,10,9,0.6) 100%)" }} />
            <Hook t={t} /><CommentBox t={t} /><FollowTap t={t} />
            <Captions t={t} y={1520} />
          </AbsoluteFill>
        ) : (
          <AbsoluteFill>
            <Backdrop />
            <ScreenCard t={t} />
            <Overlays t={t} />
            <Credit t={t} />
            <FaceCam t={t} />
            <Captions t={t} y={1078} />
          </AbsoluteFill>
        )}
      </AbsoluteFill>
      <EndCard t={t} />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r33_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {SC.map((s, i) => <Sfx key={"s" + i} at={s.a} name="swish" vol={0.04} />)}
      {[4.6, 9.7, 11.2, 12.3, 14.2, 18.45, 22.9, 26.35, 27.5, 31.75, 34.2, 37.7, 43.4, 44.25, 47.7, 50.6, 54.54, 56.88, 61.2, 67.4].map((a, i) => <Sfx key={"p" + i} at={a} name="pop" vol={0.045} />)}
      {[9.75, 29.5, 30.3].map((a, i) => <Sfx key={"r" + i} at={a} name="notify" vol={0.06} />)}
      {[13.15, 67.9].map((a, i) => <Sfx key={"c" + i} at={a} name="click" vol={0.1} />)}
      <Sfx at={27.5} name="typing" vol={0.04} />
      {[25.25, 47.7, 56.88].map((a, i) => <Sfx key={"d" + i} at={a} name="ding" vol={0.06} />)}
    </AbsoluteFill>
  );
};
