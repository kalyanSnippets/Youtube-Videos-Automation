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
type Scene = { a: number; b: number; el: (t: number) => React.ReactNode; zoom?: (t: number) => [number, number, number]; kb?: boolean };
const zoomTo = (t: number, a: number, d: number, z: number) => 1 + (z - 1) * interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: io });

/* ---------- real logos (Simple Icons CC0 data, Windows 2021 logo and Tux from Wikimedia Commons) ---------- */
const Logo: React.FC<{ n: string; size: number; color?: string }> = ({ n, size, color }) =>
  color ? (
    <div style={{ width: size, height: size, background: color, WebkitMaskImage: `url(${B(n)})`, WebkitMaskSize: "contain", WebkitMaskRepeat: "no-repeat", WebkitMaskPosition: "center" }} />
  ) : (
    <Img src={B(n)} style={{ width: size, height: size, objectFit: "contain" }} />
  );

/* inner stage of the card is 948 x 828 */
const IW = 948, IH = 828;
const Lbl: React.FC<{ t: number; at: number; x: number; y: number; children: React.ReactNode; bg?: string; color?: string; size?: number }> = ({ t, at, x, y, children, bg = BLUE, color = WHITE, size = 30 }) => {
  const p = prog(t, at, 0.3); if (p <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * p})`, opacity: Math.min(1, p * 1.5), background: bg, color, fontFamily: INTER, fontWeight: 900, fontSize: size, padding: `${size * 0.3}px ${size * 0.65}px`, borderRadius: 999, whiteSpace: "nowrap", boxShadow: "0 10px 26px rgba(0,0,0,0.3)" }}>{children}</div>;
};
/* a little app window drawn in code */
const MiniApp: React.FC<{ w: number; h: number; btnGlow?: number }> = ({ w, h, btnGlow = 0 }) => (
  <div style={{ width: w, height: h, background: WHITE, borderRadius: 14, overflow: "hidden", position: "relative" }}>
    <div style={{ height: 38, background: "#EEF1F6", display: "flex", alignItems: "center", gap: 8, paddingLeft: 14 }}>
      {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 99, background: c }} />)}
    </div>
    <div style={{ position: "absolute", left: 24, top: 62, width: w * 0.22, bottom: 20, background: "#F3F5F9", borderRadius: 10 }} />
    {[0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", left: w * 0.3, top: 70 + i * 46, width: w * (0.55 - i * 0.12), height: 18, background: "#E3E8F0", borderRadius: 9 }} />)}
    <div style={{ position: "absolute", left: w * 0.3, top: 70 + 3 * 46 + 10, width: w * 0.62, height: h * 0.32, background: "#EEF3FF", borderRadius: 12 }} />
    <div style={{ position: "absolute", right: 30, top: 60, padding: "10px 22px", background: BLUE, color: WHITE, fontFamily: INTER, fontWeight: 800, fontSize: 22, borderRadius: 10, boxShadow: `0 0 0 ${btnGlow * 10}px rgba(47,107,255,${0.35 * btnGlow})` }}>Publish</div>
  </div>
);

/* 1. how auto-zoom works: record like normal -> click -> the frame zooms in on the click */
const ZoomExplainer: React.FC<{ t: number }> = ({ t }) => {
  const W0 = 860, H0 = 480, X0 = (IW - W0) / 2, Y0 = 125;
  const bx = X0 + W0 - 100, by = Y0 + 80; // the Publish button
  const cx = interpolate(t, [13.6, 15.2, 16.0, 16.9], [X0 + 160, X0 + 520, X0 + 420, bx], { ...clamp, easing: io });
  const cy = interpolate(t, [13.6, 15.2, 16.0, 16.9], [Y0 + 420, Y0 + 300, Y0 + 210, by], { ...clamp, easing: io });
  const z = 1 + 1.25 * interpolate(t, [17.9, 18.45], [0, 1], { ...clamp, easing: io }) - 1.25 * interpolate(t, [19.1, 19.45], [0, 1], { ...clamp, easing: io });
  const recS = Math.max(0, Math.floor(t - 13.3));
  return (
    <AbsoluteFill style={{ background: "linear-gradient(160deg,#14203F,#0B1020)" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 40, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 44, color: WHITE }}>How <span style={{ color: "#7FA6FF" }}>auto-zoom</span> works</div>
      <div style={{ position: "absolute", left: X0, top: Y0, width: W0, height: H0, borderRadius: 18, overflow: "hidden", boxShadow: "0 20px 50px rgba(0,0,0,0.5)", outline: `4px solid ${z > 1.02 ? BLUE : "transparent"}` }}>
        <div style={{ position: "absolute", inset: 0, transform: `scale(${z})`, transformOrigin: `${W0 - 30}px ${by - Y0}px` }}>
          <MiniApp w={W0} h={H0} btnGlow={interpolate(t, [17.14, 17.5, 18.4], [0, 1, 0], clamp)} />
          {/* cursor inside the zoomed frame */}
          <div style={{ position: "absolute", left: cx - X0 - 4, top: cy - Y0 - 2 }}><Arrow x={0} y={0} s={0.8} /></div>
          <Ripple t={t} at={17.14} x={bx - X0} y={by - Y0} />
        </div>
      </div>
      {/* REC badge */}
      <div style={{ position: "absolute", left: X0 + 20, top: Y0 + H0 + 24, display: "flex", alignItems: "center", gap: 12, background: "rgba(255,255,255,0.1)", borderRadius: 999, padding: "10px 22px", fontFamily: MONO, fontSize: 28, color: WHITE }}>
        <div style={{ width: 18, height: 18, borderRadius: 99, background: "#FF3B30", opacity: Math.floor(t * 2) % 2 ? 1 : 0.35 }} /> REC 00:0{recS}
      </div>
      <Lbl t={t} at={14.86} x={175} y={IH - 70} bg={WHITE} color={INK} size={27}>① Record</Lbl>
      <div style={{ position: "absolute", left: 300, top: IH - 98, fontSize: 40, color: WHITE, opacity: prog(t, 16.9, 0.2) }}>→</div>
      <Lbl t={t} at={17.14} x={IW / 2} y={IH - 70} size={27}>② Click</Lbl>
      <div style={{ position: "absolute", left: 600, top: IH - 98, fontSize: 40, color: WHITE, opacity: prog(t, 17.6, 0.2) }}>→</div>
      <Lbl t={t} at={17.9} x={IW - 185} y={IH - 70} bg={ORANGE} color={INK} size={27}>③ Auto-zoom 🔍</Lbl>
    </AbsoluteFill>
  );
};

/* 2. before vs after: raw recording vs the Recordly export */
const BeforeAfter: React.FC<{ t: number }> = ({ t }) => {
  const half = IH / 2 - 6;
  const wipe = interpolate(t, [25.92, 26.5], [0, 1], { ...clamp, easing: io });
  return (
    <AbsoluteFill style={{ background: "#0B1020" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: IW, height: half, overflow: "hidden", background: "#D9DCE1" }}>
        <Sequence from={f(24.9)} layout="none"><OffthreadVideo src={B("native-cursor-demo.mp4")} muted style={{ position: "absolute", left: 40, top: 20, width: IW - 80, height: half - 40, objectFit: "cover", filter: "saturate(0.6)" }} /></Sequence>
        <Lbl t={t} at={24.95} x={170} y={48} bg="#374151">BEFORE · raw</Lbl>
      </div>
      <div style={{ position: "absolute", left: 0, top: half + 12, width: IW, height: half, overflow: "hidden", clipPath: `inset(0 ${100 - wipe * 100}% 0 0)`, background: WALL }}>
        <Sequence from={f(25.9)} layout="none"><OffthreadVideo src={B("finished-video-demo.mp4")} muted startFrom={f(0.6)} style={{ position: "absolute", left: 44, top: 28, width: IW - 88, height: half - 56, objectFit: "cover", borderRadius: 14, boxShadow: "0 16px 36px rgba(0,0,0,0.45)" }} /></Sequence>
        <Lbl t={t} at={26.1} x={190} y={52}>AFTER · Recordly ✨</Lbl>
      </div>
      {wipe > 0 && wipe < 1 && <div style={{ position: "absolute", left: wipe * IW - 3, top: half + 12, width: 6, height: half, background: WHITE, boxShadow: "0 0 20px white" }} />}
    </AbsoluteFill>
  );
};

/* 3. the settings with live sliders that change a mini preview */
const SL: [string, number][] = [["Background", 38.6], ["Cursor size", 39.38], ["Smoothness", 40.26], ["Shadow", 41.42], ["Padding", 42.12]];
const Sliders: React.FC<{ t: number }> = ({ t }) => {
  const v = SL.map(([, a]) => interpolate(t, [a, a + 0.7], [0, 1], { ...clamp, easing: io }));
  const [bg, cur, smooth, shadow, pad] = v;
  const PW = IW - 80, PH = 400, padPx = 18 + 46 * pad;
  const jit = (1 - smooth) * 14;
  const mx = 0.5 + 0.28 * Math.sin(t * 1.6) + (jit * Math.sin(t * 37)) / PW, my = 0.55 + 0.2 * Math.cos(t * 1.3) + (jit * Math.cos(t * 41)) / PH;
  const active = SL.reduce((k, [, a], i) => (t >= a ? i : k), -1);
  return (
    <AbsoluteFill style={{ background: "#F4F6FB" }}>
      {/* preview */}
      <div style={{ position: "absolute", left: 40, top: 34, width: PW, height: PH, borderRadius: 18, overflow: "hidden", background: "#C9CDD4" }}>
        <div style={{ position: "absolute", inset: 0, background: WALL, opacity: bg }} />
        <div style={{ position: "absolute", left: padPx, top: padPx, right: padPx, bottom: padPx, borderRadius: 12, overflow: "hidden", boxShadow: `0 ${6 + 24 * shadow}px ${10 + 50 * shadow}px rgba(0,0,0,${0.15 + 0.4 * shadow})` }}>
          <MiniApp w={PW - 2 * padPx} h={PH - 2 * padPx} />
        </div>
        <div style={{ position: "absolute", left: mx * PW, top: my * PH, transform: `scale(${0.8 + 0.9 * cur})`, transformOrigin: "0 0" }}><Arrow x={0} y={0} s={0.7} /></div>
      </div>
      {/* sliders */}
      {SL.map(([name], i) => {
        const y = 470 + i * 70; const on = i === active;
        return (
          <div key={name} style={{ position: "absolute", left: 40, top: y, width: PW, height: 58, borderRadius: 14, background: on ? WHITE : "transparent", boxShadow: on ? "0 8px 22px rgba(17,24,39,0.12)" : "none", display: "flex", alignItems: "center", padding: "0 22px", gap: 24 }}>
            <div style={{ width: 230, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: on ? INK : "#6B7280" }}>{name}</div>
            <div style={{ flex: 1, height: 12, borderRadius: 99, background: "#DDE3EE", position: "relative" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${15 + 70 * v[i]}%`, background: BLUE, borderRadius: 99 }} />
              <div style={{ position: "absolute", left: `calc(${15 + 70 * v[i]}% - 16px)`, top: -10, width: 32, height: 32, borderRadius: 99, background: WHITE, border: `4px solid ${BLUE}`, boxShadow: on ? "0 0 0 8px rgba(47,107,255,0.18)" : "none" }} />
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* 4. Mac, Windows, Linux with the real logos over a laptop showing Recordly */
const Platforms: React.FC<{ t: number }> = ({ t }) => {
  const OS: [string, string, string | undefined, number][] = [["apple.svg", "macOS", "#111111", 45.42], ["win.svg", "Windows", undefined, 45.94], ["tux.svg", "Linux", undefined, 46.56]];
  return (
    <AbsoluteFill style={{ background: "radial-gradient(80% 70% at 50% 40%, #22305A, #0B1020)" }}>
      {/* laptop */}
      <div style={{ position: "absolute", left: 124, top: 70, width: 700, height: 430, borderRadius: 22, background: "#1C1F26", padding: 16, boxShadow: "0 30px 60px rgba(0,0,0,0.5)", opacity: 0.9, transform: `scale(${1 + 0.03 * lin2(t, 43.9, 47.3)})` }}>
        <div style={{ width: "100%", height: "100%", borderRadius: 10, overflow: "hidden" }}><Img src={B("hero.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 0%" }} /></div>
      </div>
      <div style={{ position: "absolute", left: 64, top: 500, width: 820, height: 26, borderRadius: "0 0 30px 30px", background: "linear-gradient(#C8CCD4,#8D939E)" }} />
      {/* logo tiles */}
      {OS.map(([logo, name, color, a], i) => {
        const p = prog(t, a, 0.4, Easing.out(Easing.back(2))); if (p <= 0) return null;
        const glow = interpolate(t, [a, a + 0.3, a + 1.2], [0, 1, 0.35], clamp);
        return (
          <div key={name} style={{ position: "absolute", left: 64 + i * 290, top: 560, width: 240, height: 236, borderRadius: 34, background: WHITE, transform: `translateY(${(1 - p) * 60}px) scale(${0.6 + 0.4 * p})`, opacity: Math.min(1, p * 1.6),
            boxShadow: `0 20px 44px rgba(0,0,0,0.45), 0 0 ${40 * glow}px ${10 * glow}px rgba(127,166,255,${0.6 * glow})`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
            <Logo n={logo} size={110} color={color} />
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 34, color: INK }}>{name}</div>
            {name === "Linux" && <div style={{ position: "absolute", top: -16, right: -10, background: ORANGE, color: INK, fontFamily: MONO, fontWeight: 700, fontSize: 18, padding: "4px 12px", borderRadius: 99 }}>experimental</div>}
            <div style={{ position: "absolute", bottom: -16, width: 40, height: 40, borderRadius: 99, background: "#10B981", color: WHITE, fontSize: 26, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", opacity: prog(t, a + 0.35, 0.25) }}>✓</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
const lin2 = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);

/* 5. install: website -> download -> install, connected cards */
const InstallFlow: React.FC<{ t: number }> = ({ t }) => {
  const STEPS: { at: number; title: string; sub: string; icon: React.ReactNode }[] = [
    { at: 49.6, title: "Go to the website", sub: "recordly.dev", icon: <Logo n="googlechrome.svg" size={86} color="#4285F4" /> },
    { at: 50.68, title: "Download", sub: "free for personal use", icon: <div style={{ fontSize: 80, lineHeight: 1 }}>⬇️</div> },
    { at: 51.38, title: "Install", sub: "and hit record", icon: <div style={{ display: "flex", gap: 10, alignItems: "center" }}><Logo n="apple.svg" size={50} color="#111" /><Logo n="win.svg" size={46} /><Logo n="tux.svg" size={52} /></div> },
  ];
  return (
    <AbsoluteFill style={{ background: "#F4F6FB" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 36, display: "flex", justifyContent: "center", alignItems: "center", gap: 18, fontFamily: INTER, fontWeight: 900, fontSize: 44, color: INK }}><Mark size={64} />Get Recordly in 3 steps</div>
      {STEPS.map((s, i) => {
        const p = prog(t, s.at, 0.35); const y = 150 + i * 220; const done = t >= s.at + 0.4;
        return (
          <React.Fragment key={i}>
            {i > 0 && <div style={{ position: "absolute", left: IW / 2 - 4, top: y - 64, width: 8, height: 60 * lin2(t, s.at - 0.25, s.at), background: BLUE, borderRadius: 4 }} />}
            {p > 0 && (
              <div style={{ position: "absolute", left: 90, top: y, width: IW - 180, height: 150, borderRadius: 28, background: WHITE, boxShadow: "0 16px 36px rgba(17,24,39,0.12)", transform: `scale(${0.7 + 0.3 * p})`, opacity: Math.min(1, p * 1.5),
                display: "flex", alignItems: "center", gap: 30, padding: "0 34px", border: `3px solid ${done ? "#10B981" : "transparent"}` }}>
                <div style={{ width: 54, height: 54, borderRadius: 99, background: BLUE, color: WHITE, fontFamily: INTER, fontWeight: 900, fontSize: 32, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
                <div style={{ width: 170, display: "flex", justifyContent: "center", flexShrink: 0 }}>{s.icon}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: INK }}>{s.title}</div>
                  <div style={{ fontFamily: MONO, fontSize: 24, color: "#6B7280", marginTop: 4 }}>{s.sub}</div>
                </div>
                <div style={{ fontSize: 44, opacity: done ? 1 : 0, color: "#10B981", fontWeight: 900 }}>✓</div>
              </div>
            )}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

const SCENES: Scene[] = [
  // "automatically zoomed in whenever you click"
  { a: 3.42, b: 7.0, el: () => <Vid n="auto-zooms-showcase.mp4" at={3.42} pos="50% 30%" />, kb: true },
  // "there's a tool ... completely free" -> site hero
  { a: 7.0, b: 10.3, el: () => <Pic n="hero.jpg" pos="50% 0%" />, zoom: (t) => [zoomTo(t, 7.0, 3.2, 1.12), 50, 20] },
  // "it's called Recordly, open source" -> GitHub page + star counter
  { a: 10.3, b: 13.3, el: () => <Pic n="gh.jpg" pos="0% 0%" />, zoom: (t) => [zoomTo(t, 10.3, 0.6, 1.55), 30, 6] },
  // "you just record your screen like normal and whenever you click the video zooms in right there": animated explainer
  { a: 13.3, b: 19.5, el: (t) => <ZoomExplainer t={t} /> },
  // "the mouse moves very smoothly"
  { a: 19.5, b: 22.9, el: () => <Vid n="cursor-animations-showcase.mp4" at={19.5} pos="40% 40%" />, kb: true },
  // "a nice background behind your screen"
  { a: 22.9, b: 24.9, el: () => <Vid n="captions-showcase.mp4" at={22.9} pos="50% 38%" />, kb: true },
  // "without even editing ... professional demo video ... best part"
  { a: 24.9, b: 30.95, el: (t) => <BeforeAfter t={t} /> },
  // "what if you don't like the auto zoom ... drag and adjust the zoom in the timeline"
  { a: 30.95, b: 37.55, el: () => <Pic n="editor.png" pos="50% 100%" />, zoom: (t) => [zoomTo(t, 31.0, 0.7, 1.9), 60, 92] },
  // "background, cursor size, smoothness, shadow, padding ... full control"
  { a: 37.55, b: 43.9, el: (t) => <Sliders t={t} /> },
  // "works on Mac, Windows, Linux"
  { a: 43.9, b: 47.3, el: (t) => <Platforms t={t} /> },
  // "... single rupee" -> the real pricing page
  { a: 47.3, b: 49.25, el: () => <Pic n="pricing.jpg" pos="50% 0%" />, zoom: (t) => [zoomTo(t, 47.3, 0.6, 1.5), 50, 26] },
  // "go to the website, download it, install it"
  { a: 49.25, b: 52.7, el: (t) => <InstallFlow t={t} /> },
  // "tutorials or product demos ... save editing time"
  { a: 52.7, b: 59.85, el: () => <Vid n="share-link-demo.mp4" at={52.7} rate={0.45} pos="50% 50%" />, kb: true },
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
      {t >= 11.85 && t < 13.3 && (() => {
        const p = prog(t, 11.85, 0.3); const n = interpolate(t, [11.9, 12.9], [0, 38.6], { ...clamp, easing: Easing.out(Easing.cubic) });
        return (
          <div style={{ position: "absolute", left: cx, top: CARD.y + CARD.h - 210, transform: `translate(-50%,0) scale(${0.7 + 0.3 * p})`, opacity: p, background: "rgba(11,16,32,0.92)", borderRadius: 28, padding: "22px 40px", textAlign: "center", boxShadow: "0 20px 50px rgba(0,0,0,0.5)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 22, fontFamily: INTER, fontWeight: 900, fontSize: 86, color: WHITE, lineHeight: 1, whiteSpace: "nowrap" }}><Logo n="github.svg" size={78} color={WHITE} />⭐ {n.toFixed(1)}k</div>
            <div style={{ fontFamily: MONO, fontSize: 24, color: "#9FB3E8", marginTop: 8 }}>GitHub stars · 20 Dec 2026</div>
          </div>
        );
      })()}
      {(() => {
        const p = prog(t, 10.9, 0.4, Easing.out(Easing.back(2))); const o = 1 - prog(t, 11.75, 0.2, io); if (p <= 0 || o <= 0) return null;
        return (
          <div style={{ position: "absolute", left: cx, top: CARD.y + CARD.h / 2, transform: `translate(-50%,-50%) scale(${0.4 + 0.6 * p})`, opacity: o, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
            <div style={{ position: "absolute", width: 420, height: 420, borderRadius: 999, background: "radial-gradient(circle, rgba(47,107,255,0.55), transparent 65%)" }} />
            <Mark size={230} />
            <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 72, color: WHITE, textShadow: "0 6px 20px rgba(0,0,0,0.6)" }}>Recordly</div>
          </div>
        );
      })()}
      <Chip t={t} at={12.5} out={13.3} x={cx} y={CARD.y + 70} bg={BLUE} color={WHITE} size={30}>Open source · AGPL-3.0</Chip>
      {/* no editing stamp */}
      {(() => {
        const p = prog(t, 25.95, 0.28, Easing.out(Easing.back(2.2))); const o = 1 - prog(t, 30.9, 0.15, io);
        if (p <= 0 || o <= 0) return null;
        return <div style={{ position: "absolute", left: cx, top: CARD.y + 26 + 828 / 2, transform: `translate(-50%,-50%) rotate(-6deg) scale(${2.2 - 1.2 * p})`, opacity: p * o,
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
  const [z, ox, oy] = sc.zoom ? sc.zoom(t) : sc.kb ? [1 + 0.08 * interpolate(t, [sc.a, sc.b], [0, 1], clamp), 50, 45] : [1, 50, 50];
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
      {[3.42, 7.0, 10.3, 13.3, 19.5, 22.9, 24.9, 30.95, 37.55, 43.9, 47.3, 49.25, 52.7, 59.85].map((a, i) => <Sfx key={"s" + i} at={a} name="swish" vol={0.04} />)}
      {[6.8, 17.14, 35.15, 66.3].map((a, i) => <Sfx key={"c" + i} at={a} name="click" vol={0.12} />)}
      {[9.9, 12.3, 30.3, 35.2, 38.6, 39.4, 40.26, 41.42, 42.12, 43.0, 45.42, 45.94, 46.56, 47.9, 50.2, 50.68, 51.38, 55.74, 56.38, 58.34, 60.6, 65.7].map((a, i) => <Sfx key={"p" + i} at={a} name="pop" vol={0.05} />)}
      <Sfx at={11.9} name="blip" vol={0.05} />
      <Sfx at={10.9} name="ding" vol={0.05} />
      <Sfx at={17.9} name="whoosh" vol={0.04} />
      <Sfx at={25.92} name="swish" vol={0.05} />
      <Sfx at={25.95} name="impact" vol={0.06} />
      <Sfx at={D.duration} name="ding" vol={0.06} />
    </AbsoluteFill>
  );
};
