import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r32_words.json";
import face from "../public/r/r32_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 32: Recordly (open-source screen recorder with auto zooms). Style 3 "Screen card tutorial" from the style library:
   deep navy backdrop, the screen floats in a rounded card with a bright wallpaper border (top two thirds), face cam below,
   bottom captions with the key word on a white chip, one end card "Comment RECORD".
   Real material: recordly.dev demo clips + editor screenshot, GitHub repo page and pricing page, captured 20 Dec 2026
   (38.6k stars, AGPL-3.0; Free $0 for personal projects, Plus $9/month for commercial use; Linux build marked experimental). */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx?: number[]; cy: number[]; h: number[] };
const BASE = "r/r32_aroll.mp4";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R32_FRAMES = Math.ceil(END * FPS);

const NAVY = "#0B1020", NAVY2 = "#1E2A4A", BLUE = "#2F6BFF", ORANGE = "#F0A24B", WHITE = "#FFFFFF", INK = "#0B1020";
const backE = Easing.out(Easing.back(1.6));
const io = Easing.inOut(Easing.cubic);
const prog = (t: number, a: number, d = 0.3, e: (x: number) => number = backE) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: e });
const B = (n: string) => staticFile(`b/r32/${n}`);
const useT = () => useCurrentFrame() / FPS;

/* ---------- layout ---------- */
const CARD = { x: 40, y: 150, w: 1000, h: 880 };
const CAM = { x: 40, y: 1190, w: 1000, h: 690 };
type Mode = "face" | "split";
const MODES: [number, Mode][] = [[0, "face"], [3.42, "split"], [59.85, "face"]];
const modeAt = (t: number) => { let m: Mode = "face"; for (const [a, k] of MODES) if (t >= a) m = k; return m; };
const lastSwitch = (t: number) => { let s = -10; for (const [a] of MODES) if (t >= a) s = a; return s; };

const faceY = (t: number) => {
  const { t: T, cy } = FT; let i = 0; while (i < T.length - 2 && T[i + 1] <= t) i++;
  const k = Math.min(1, Math.max(0, (t - T[i]) / ((T[i + 1] - T[i]) || 1)));
  return cy[i] + (cy[i + 1] - cy[i]) * k;
};

/* ---------- background ---------- */
const Backdrop: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 80% at 50% 0%, ${NAVY2} 0%, ${NAVY} 62%)` }}>
    <AbsoluteFill style={{ background: "radial-gradient(40% 30% at 85% 92%, rgba(47,107,255,0.18), transparent 70%)" }} />
  </AbsoluteFill>
);

/* the screen card: bright wallpaper border, the screen inside */
const WALL = "linear-gradient(135deg, #FF8A3D 0%, #FF5E7E 28%, #7B5CFF 58%, #2F6BFF 82%, #36C6FF 100%)";
const ScreenCard: React.FC<{ children: React.ReactNode; zoom?: number; ox?: number; oy?: number }> = ({ children, zoom = 1, ox = 50, oy = 50 }) => (
  <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: 40, background: WALL, boxShadow: "0 40px 90px rgba(0,0,0,0.55)", overflow: "hidden" }}>
    <div style={{ position: "absolute", inset: 26, borderRadius: 22, overflow: "hidden", background: "#0E1324", boxShadow: "0 18px 40px rgba(0,0,0,0.35)" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom})`, transformOrigin: `${ox}% ${oy}%` }}>{children}</div>
    </div>
  </div>
);

const Vid: React.FC<{ n: string; at: number; from?: number; fit?: "cover" | "contain"; pos?: string; rate?: number }> = ({ n, at, from = 0, fit = "cover", pos = "50% 50%", rate = 1 }) => (
  <Sequence from={f(at)} layout="none">
    <OffthreadVideo src={B(n)} muted startFrom={f(from)} playbackRate={rate} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: fit, objectPosition: pos }} />
  </Sequence>
);
const Pic: React.FC<{ n: string; fit?: "cover" | "contain"; pos?: string }> = ({ n, fit = "cover", pos = "50% 0%" }) => (
  <Img src={B(n)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: fit, objectPosition: pos }} />
);

/* small UI pieces */
const Chip: React.FC<{ t: number; at: number; children: React.ReactNode; x: number; y: number; bg?: string; color?: string; size?: number; out?: number }> = ({ t, at, children, x, y, bg = WHITE, color = INK, size = 34, out }) => {
  const p = prog(t, at, 0.32); const o = out !== undefined ? 1 - prog(t, out, 0.2, io) : 1;
  if (p <= 0 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * p})`, opacity: Math.min(p * 1.5, 1) * o,
      background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, padding: `${size * 0.34}px ${size * 0.7}px`, borderRadius: 999,
      boxShadow: "0 14px 34px rgba(0,0,0,0.35)", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 12 }}>{children}</div>
  );
};
const Ripple: React.FC<{ t: number; at: number; x: number; y: number }> = ({ t, at, x, y }) => {
  const p = interpolate(t, [at, at + 0.55], [0, 1], clamp); if (p <= 0 || p >= 1) return null;
  return <div style={{ position: "absolute", left: x - 60, top: y - 60, width: 120, height: 120, borderRadius: 999, border: `6px solid ${BLUE}`, transform: `scale(${0.3 + p})`, opacity: 1 - p }} />;
};
const Arrow: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <svg style={{ position: "absolute", left: x, top: y, width: 46 * s, height: 60 * s, filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.4))" }} viewBox="0 0 46 60">
    <path d="M4 3 L4 48 L15 38 L23 56 L31 52 L23 35 L39 35 Z" fill="#111" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
  </svg>
);
const Mark: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.26, background: WHITE, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 10px 24px rgba(0,0,0,0.3)" }}>
    <Img src={B("mark.svg")} style={{ width: size * 0.72, height: size * 0.72 }} />
  </div>
);

/* ---------- scenes inside the card (seconds on the 67.3 s cut) ---------- */
type Scene = { a: number; b: number; el: (t: number) => React.ReactNode; zoom?: (t: number) => [number, number, number] };
const zoomTo = (t: number, a: number, d: number, z: number) => 1 + (z - 1) * interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: io });

const SCENES: Scene[] = [
  // "automatically zoomed in whenever you click"
  { a: 3.42, b: 7.0, el: () => <Vid n="auto-zooms-showcase.mp4" at={3.42} pos="50% 30%" /> },
  // "there's a tool ... completely free" -> site hero
  { a: 7.0, b: 10.3, el: () => <Pic n="hero.jpg" pos="50% 0%" />, zoom: (t) => [zoomTo(t, 7.0, 3.2, 1.12), 50, 20] },
  // "it's called Recordly, open source" -> GitHub page + star counter
  { a: 10.3, b: 13.3, el: () => <Pic n="gh.jpg" pos="0% 0%" />, zoom: (t) => [zoomTo(t, 10.3, 0.6, 1.55), 30, 6] },
  // "you just record your screen like normal"
  { a: 13.3, b: 16.5, el: () => <Vid n="native-cursor-demo.mp4" at={13.3} pos="50% 40%" /> },
  // "whenever you click the video zooms in right there"
  { a: 16.5, b: 19.5, el: () => <Vid n="finished-video-demo.mp4" at={16.5} from={1.2} pos="50% 40%" /> },
  // "the mouse moves very smoothly"
  { a: 19.5, b: 22.9, el: () => <Vid n="cursor-animations-showcase.mp4" at={19.5} pos="40% 40%" /> },
  // "a nice background behind your screen"
  { a: 22.9, b: 24.9, el: () => <Vid n="captions-showcase.mp4" at={22.9} pos="50% 38%" /> },
  // "without even editing ... professional demo video ... best part"
  { a: 24.9, b: 30.95, el: () => <Vid n="hero-updated-hud.mp4" at={24.9} from={2} pos="50% 50%" /> },
  // "what if you don't like the auto zoom ... drag and adjust the zoom in the timeline"
  { a: 30.95, b: 37.55, el: () => <Pic n="editor.png" pos="50% 100%" />, zoom: (t) => [zoomTo(t, 31.0, 0.7, 1.9), 60, 92] },
  // "background, cursor size, smoothness, shadow, padding ... full control"
  { a: 37.55, b: 43.9, el: () => <Pic n="editor.png" pos="0% 0%" />, zoom: (t) => [zoomTo(t, 37.6, 0.6, 1.6), 0, 22] },
  // "works on Mac, Windows, Linux ... single rupee"
  { a: 43.9, b: 49.25, el: (t) => <Pic n={t < 47.3 ? "hero.jpg" : "pricing.jpg"} pos="50% 0%" />, zoom: (t) => [t < 47.3 ? 1.08 : zoomTo(t, 47.3, 0.6, 1.5), 50, 26] },
  // "go to the website, download it, install it"
  { a: 49.25, b: 52.7, el: () => <Pic n="hero.jpg" pos="50% 0%" />, zoom: (t) => [zoomTo(t, 49.3, 0.8, 1.7), 50, 14] },
  // "tutorials or product demos ... save editing time"
  { a: 52.7, b: 59.85, el: () => <Vid n="share-link-demo.mp4" at={52.7} rate={0.45} pos="50% 50%" /> },
];

/* overlays on top of the card, per scene */
const CardOverlays: React.FC<{ t: number }> = ({ t }) => {
  const cx = CARD.x + CARD.w / 2;
  return (
    <>
      {/* click ripple on "click" */}
      <Ripple t={t} at={6.8} x={620} y={560} />
      {/* free */}
      <Chip t={t} at={9.9} out={10.3} x={cx} y={CARD.y + CARD.h - 90} bg={WHITE}>Free for personal use</Chip>
      {/* GitHub stars counter */}
      {t >= 10.6 && t < 13.3 && (() => {
        const p = prog(t, 10.6, 0.3); const n = interpolate(t, [10.7, 11.9], [0, 38.6], { ...clamp, easing: Easing.out(Easing.cubic) });
        return (
          <div style={{ position: "absolute", left: cx, top: CARD.y + CARD.h - 210, transform: `translate(-50%,0) scale(${0.7 + 0.3 * p})`, opacity: p, background: "rgba(11,16,32,0.92)", borderRadius: 28, padding: "22px 40px", textAlign: "center", boxShadow: "0 20px 50px rgba(0,0,0,0.5)" }}>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 86, color: WHITE, lineHeight: 1 }}>⭐ {n.toFixed(1)}k</div>
            <div style={{ fontFamily: MONO, fontSize: 24, color: "#9FB3E8", marginTop: 8 }}>GitHub stars · 20 Dec 2026</div>
          </div>
        );
      })()}
      <Chip t={t} at={12.3} out={13.3} x={cx} y={CARD.y + 70} bg={BLUE} color={WHITE} size={30}>Open source · AGPL-3.0</Chip>
      {/* clicks in the demo */}
      <Ripple t={t} at={17.1} x={640} y={640} />
      {/* no editing stamp */}
      {(() => {
        const p = prog(t, 25.95, 0.28, Easing.out(Easing.back(2.2))); const o = 1 - prog(t, 30.9, 0.15, io);
        if (p <= 0 || o <= 0) return null;
        return <div style={{ position: "absolute", left: cx, top: CARD.y + 140, transform: `translate(-50%,-50%) rotate(-6deg) scale(${2.2 - 1.2 * p})`, opacity: p * o,
          border: `6px solid ${WHITE}`, color: WHITE, background: "rgba(47,107,255,0.92)", fontFamily: INTER, fontWeight: 900, fontSize: 56, padding: "10px 30px", borderRadius: 18, letterSpacing: 2 }}>NO EDITING</div>;
      })()}
      <Chip t={t} at={30.3} out={30.95} x={cx} y={CARD.y + CARD.h - 90} bg={ORANGE} color={INK}>⭐ the best part</Chip>
      {/* drag a zoom block on the timeline: highlight box + cursor dragging */}
      {t >= 33.6 && t < 37.55 && (() => {
        const p = interpolate(t, [35.15, 36.3], [0, 1], { ...clamp, easing: io });
        const bx = 330 + 150 * p, by = 912;
        return (<>
          <div style={{ position: "absolute", left: bx, top: by, width: 330, height: 70, borderRadius: 14, border: `5px solid ${WHITE}`, background: "rgba(47,107,255,0.35)", boxShadow: "0 0 0 6px rgba(47,107,255,0.45)", opacity: prog(t, 33.7, 0.25) }} />
          <Arrow x={bx + 170} y={by + 30} s={1.2} />
        </>);
      })()}
      <Chip t={t} at={35.2} out={37.5} x={cx} y={CARD.y + 80} size={32}>Drag the zoom on the timeline</Chip>
      {/* the controls */}
      {[["🖼  Background", 38.6], ["🖱  Cursor size", 39.4], ["〰  Smoothness", 40.26], ["🌑  Shadow", 41.42], ["⬚  Padding", 42.12]].map(([s, a], i) => (
        <Chip key={i} t={t} at={a as number} out={43.9} x={770} y={CARD.y + 150 + i * 118} size={34}>{s}</Chip>
      ))}
      <Chip t={t} at={43.0} out={43.9} x={cx} y={CARD.y + CARD.h - 70} bg={BLUE} color={WHITE} size={36}>Full control ✓</Chip>
      {/* platforms */}
      {[["", "Mac", 45.42], ["", "Windows", 45.94], ["", "Linux", 46.56]].map(([, s, a], i) => {
        const p = prog(t, a as number, 0.32); const o = 1 - prog(t, 47.3, 0.2, io); if (p <= 0 || o <= 0) return null;
        return (
          <div key={i} style={{ position: "absolute", left: CARD.x + 110 + i * 280, top: CARD.y + 330, width: 220, height: 220, borderRadius: 36, background: WHITE, boxShadow: "0 20px 44px rgba(0,0,0,0.4)",
            transform: `scale(${0.5 + 0.5 * p})`, opacity: Math.min(1, p * 1.4) * o, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <div style={{ fontSize: 86 }}>{["🍎", "🪟", "🐧"][i]}</div>
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>{s}</div>
            {s === "Linux" && <div style={{ fontFamily: MONO, fontSize: 20, color: "#6B7280" }}>experimental</div>}
          </div>
        );
      })}
      {/* honest price note */}
      {(() => {
        const p = prog(t, 47.9, 0.32); const o = 1 - prog(t, 49.25, 0.2, io); if (p <= 0 || o <= 0) return null;
        return (
          <div style={{ position: "absolute", left: cx, top: CARD.y + CARD.h - 150, transform: `translate(-50%,0) scale(${0.7 + 0.3 * p})`, opacity: p * o, background: WHITE, borderRadius: 26, padding: "20px 36px", boxShadow: "0 20px 50px rgba(0,0,0,0.5)", textAlign: "center" }}>
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK }}>$0 for personal use</div>
            <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 26, color: "#4B5563", marginTop: 4 }}>Plus $9/month for business work · Source: recordly.dev</div>
          </div>
        );
      })()}
      {/* 3 steps */}
      {[["1", "Go to recordly.dev", 50.2], ["2", "Download", 50.68], ["3", "Install ✓", 51.38]].map(([n, s, a], i) => (
        <Chip key={i} t={t} at={a as number} out={52.7} x={cx} y={CARD.y + 470 + i * 120} size={40}>
          <span style={{ background: BLUE, color: WHITE, borderRadius: 999, width: 54, height: 54, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 32 }}>{n}</span>{s}
        </Chip>
      ))}
      {/* use cases */}
      <Chip t={t} at={55.74} out={59.85} x={330} y={CARD.y + 90} size={36}>🎓 Tutorials</Chip>
      <Chip t={t} at={56.38} out={59.85} x={750} y={CARD.y + 90} size={36}>🚀 Product demos</Chip>
      <Chip t={t} at={58.34} out={59.85} x={cx} y={CARD.y + CARD.h - 90} bg={BLUE} color={WHITE} size={40}>⏱ Less editing time</Chip>
    </>
  );
};

const Card: React.FC<{ t: number }> = ({ t }) => {
  const sc = SCENES.find((s) => t >= s.a && t < s.b);
  if (!sc) return null;
  const [z, ox, oy] = sc.zoom ? sc.zoom(t) : [1, 50, 50];
  // quick crossfade + slight scale on every scene change (no hard cuts, like the reference)
  const k = interpolate(t, [sc.a, sc.a + 0.22], [0, 1], { ...clamp, easing: io });
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 0.35 + 0.65 * k, transform: `scale(${0.97 + 0.03 * k})`, transformOrigin: "50% 30%" }}>
      <ScreenCard zoom={z} ox={ox} oy={oy}>{sc.el(t)}</ScreenCard>
    </div>
  );
};

/* face cam card under the screen */
const FaceCam: React.FC<{ t: number }> = ({ t }) => {
  const s = CAM.w / 1080; const vh = 1920 * s; const cy = faceY(t) * s;
  const top = Math.min(0, Math.max(CAM.h - vh, CAM.h * 0.42 - cy));
  return (
    <div style={{ position: "absolute", left: CAM.x, top: CAM.y, width: CAM.w, height: CAM.h, borderRadius: 40, overflow: "hidden", boxShadow: "0 30px 70px rgba(0,0,0,0.55)", border: "2px solid rgba(255,255,255,0.12)" }}>
      <OffthreadVideo src={staticFile(BASE)} muted style={{ position: "absolute", left: 0, top, width: CAM.w, height: vh }} />
    </div>
  );
};

/* ---------- captions: key word on a white chip, others white ---------- */
const KEY = new Set(["zoomed", "click", "free", "recordly", "open", "source", "normal", "zooms", "smoothly", "background", "editing", "professional", "best", "drag", "timeline", "cursor", "smoothness", "shadow", "padding", "control", "mac", "windows", "linux", "rupee", "website", "download", "install", "tutorials", "demos", "time", "link", "comment", "follow"]);
const chunks = chunkWords(D.words, 3, 20);
const Captions: React.FC<{ t: number; y: number }> = ({ t, y }) => {
  if (t >= 60.6) return null; // the comment box takes over
  const c = activeChunk(chunks, t); if (!c) return null;
  const p = prog(t, c.s, 0.14, Easing.out(Easing.cubic));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", gap: 14, transform: `translateY(${(1 - p) * 10}px)`, opacity: p }}>
      {c.words.map((w, i) => {
        const k = w.w.toLowerCase().replace(/[^a-z']/g, ""); const on = KEY.has(k) && t >= w.s - 0.05;
        return (
          <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 60, lineHeight: 1.1, padding: on ? "4px 18px" : "4px 2px", borderRadius: 16,
            background: on ? WHITE : "transparent", color: on ? INK : WHITE, textShadow: on ? "none" : "0 4px 14px rgba(0,0,0,0.75)" }}>{w.w.replace(/[,.?!]$/, "")}</span>
        );
      })}
    </div>
  );
};

/* comment box over the full-face CTA */
const CommentBox: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 60.6, 0.35); const o = 1 - prog(t, 65.6, 0.25, io); if (p <= 0 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 1240, transform: `scale(${0.7 + 0.3 * p})`, opacity: p * o, background: WHITE, borderRadius: 34, padding: "28px 34px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}>
      <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#6B7280" }}>Add a comment…</div>
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, marginTop: 8 }}>💬 <span style={{ color: BLUE }}>RECORD</span></div>
      <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#374151", marginTop: 8 }}>I'll DM you the link</div>
    </div>
  );
};
const FollowTap: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 65.7, 0.3); if (p <= 0) return null; const tapped = t >= 66.3;
  return (
    <div style={{ position: "absolute", left: "50%", top: 1430, transform: `translate(-50%,0) scale(${0.7 + 0.3 * p})`, opacity: p, display: "flex", alignItems: "center", gap: 20, background: WHITE, borderRadius: 999, padding: "16px 20px 16px 30px", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}>
      <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>@ai_with_kalyan</span>
      <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: WHITE, background: tapped ? "#10B981" : BLUE, borderRadius: 999, padding: "10px 26px" }}>{tapped ? "Following ✓" : "Follow"}</span>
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
        <div style={{ transform: `scale(${0.7 + 0.3 * p})` }}><Mark size={190} /></div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 104, color: WHITE }}>Recordly</div>
        <div style={{ background: WHITE, borderRadius: 999, padding: "22px 50px", fontFamily: INTER, fontWeight: 900, fontSize: 56, color: INK }}>💬 Comment <span style={{ color: BLUE }}>RECORD</span></div>
        <div style={{ border: `3px solid ${WHITE}`, borderRadius: 999, padding: "16px 40px", fontFamily: INTER, fontWeight: 700, fontSize: 38, color: WHITE }}>📘 Full setup guide · aiwithkalyan.com</div>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 34, color: "#9FB3E8" }}>Follow @ai_with_kalyan for more free tools</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* hook headline over the full-face opening */
const Hook: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 0.15, 0.35); const o = 1 - prog(t, 3.3, 0.15, io); if (p <= 0 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 200, textAlign: "center", opacity: p * o, transform: `translateY(${(1 - p) * -20}px)` }}>
      <span style={{ background: WHITE, color: INK, fontFamily: INTER, fontWeight: 900, fontSize: 64, lineHeight: 1.3, padding: "8px 26px", borderRadius: 20, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>
        Screen recordings that <span style={{ color: BLUE }}>zoom on every click</span> 🖱️
      </span>
    </div>
  );
};

export const Reel32: React.FC = () => {
  const t = useT();
  const mode = modeAt(t); const sw = lastSwitch(t);
  const fade = interpolate(t, [sw, sw + 5 / FPS], [0, 1], clamp);
  const z = 0.96 + 0.04 * fade;
  return (
    <AbsoluteFill style={{ background: NAVY }}>
      <AbsoluteFill style={{ opacity: fade, transform: `scale(${z})` }}>
        {mode === "face" ? (
          <AbsoluteFill>
            <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(11,16,32,0) 60%, rgba(11,16,32,0.55) 100%)" }} />
            <Hook t={t} />
            <CommentBox t={t} />
            <FollowTap t={t} />
            <Captions t={t} y={1520} />
          </AbsoluteFill>
        ) : (
          <AbsoluteFill>
            <Backdrop />
            <Card t={t} />
            <CardOverlays t={t} />
            <FaceCam t={t} />
            <Captions t={t} y={1078} />
          </AbsoluteFill>
        )}
      </AbsoluteFill>
      <EndCard t={t} />
      {/* audio: the voice, a soft bed, gentle UI sounds on visible events only */}
      <Audio src={staticFile(BASE)} />
      <Music src="r/r32_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {[3.42, 7.0, 10.3, 13.3, 16.5, 19.5, 22.9, 24.9, 30.95, 37.55, 43.9, 49.25, 52.7, 59.85].map((a, i) => <Sfx key={"s" + i} at={a} name="swish" vol={0.04} />)}
      {[6.8, 17.1, 35.15, 66.3].map((a, i) => <Sfx key={"c" + i} at={a} name="click" vol={0.12} />)}
      {[9.9, 12.3, 30.3, 35.2, 38.6, 39.4, 40.26, 41.42, 42.12, 43.0, 45.42, 45.94, 46.56, 47.9, 50.2, 50.68, 51.38, 55.74, 56.38, 58.34, 60.6, 65.7].map((a, i) => <Sfx key={"p" + i} at={a} name="pop" vol={0.05} />)}
      <Sfx at={10.7} name="blip" vol={0.05} />
      <Sfx at={25.95} name="impact" vol={0.06} />
      <Sfx at={D.duration} name="ding" vol={0.06} />
    </AbsoluteFill>
  );
};
