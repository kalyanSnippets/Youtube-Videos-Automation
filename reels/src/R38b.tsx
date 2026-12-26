import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r38c_words.json";
import face from "../public/r/r38c_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 38 v2: "3 automatic ways to earn with Meta Muse". New style "Creator Cash": black stage with Meta-style
   blue/purple/pink glows, full-screen realistic phone + app close-ups (Muse, Claude Code terminal, Facebook page,
   YouTube Shorts, a shop page, a payment page, notifications), the speaker as a picture-in-picture card during
   screens, full-face moments with punch-in zooms and pop-up overlays, bold yellow word-pop captions, zoom-through
   transitions with flashes. All names, products and numbers on screen are illustrations (marked). Times = seconds
   on the 73.17 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
const BASE = "r/r38c_aroll.mp4";
/* beats are written on the first cut's clock; MAP moves them onto the re-cut (clean word edges) */
const MAP: [number, number][] = [[0.0, 0.38], [0.94, 1.36], [1.8, 2.22], [2.68, 3.1], [3.52, 4.02], [4.62, 5.1], [5.62, 5.96], [6.58, 6.82], [7.58, 7.84], [8.38, 8.4], [9.32, 9.36], [10.32, 10.36], [11.22, 11.26], [12.14, 12.18], [13.14, 13.2], [14.0, 13.84], [14.8, 14.68], [15.7, 15.58], [16.54, 16.62], [17.5, 17.56], [18.5, 18.58], [19.32, 19.5], [20.24, 20.42], [21.18, 21.36], [22.06, 22.24], [23.02, 23.2], [23.96, 24.12], [24.8, 24.98], [25.66, 26.34], [26.54, 27.22], [27.64, 28.3], [28.74, 29.44], [29.8, 30.44], [30.7, 31.3], [31.8, 32.14], [32.68, 33.02], [33.6, 33.96], [34.58, 34.86], [35.62, 35.82], [36.42, 36.62], [37.4, 37.6], [38.28, 38.48], [39.74, 39.94], [40.7, 40.9], [41.52, 41.72], [42.62, 42.88], [43.74, 43.98], [44.56, 44.82], [45.52, 45.76], [46.52, 46.94], [47.64, 48.04], [49.02, 49.42], [50.04, 50.48], [50.88, 51.3], [51.72, 51.96], [52.64, 52.6], [53.54, 53.48], [54.34, 54.3], [55.16, 54.9], [55.98, 55.72], [56.9, 56.68], [57.98, 57.36], [58.84, 58.84], [59.94, 59.96], [61.14, 61.28], [62.06, 62.08], [63.06, 63.06], [64.04, 64.06], [64.96, 65.14], [65.9, 66.24], [66.76, 66.82], [67.64, 67.68], [68.7, 68.54], [69.8, 69.66], [70.68, 70.54], [71.5, 71.36], [72.38, 72.4], [73.17, 73.1]];
const M = (t: number) => { if (t <= MAP[0][0]) return t + MAP[0][1] - MAP[0][0]; for (let i = 1; i < MAP.length; i++) if (t <= MAP[i][0]) { const [a, b] = MAP[i - 1], [c, d] = MAP[i]; return b + ((t - a) / (c - a)) * (d - b); } return t + MAP[MAP.length - 1][1] - MAP[MAP.length - 1][0]; };
const OUTRO = 2.4;
const END = D.duration + OUTRO;
export const R38B_FRAMES = Math.ceil(END * FPS);

const MB = "#0668E1", PURP = "#A33BFF", PINK = "#FF3D7F", YEL = "#FFE14D", INK = "#0B0B14", GREEN = "#22C55E", CL = "#D97757", FB = "#1877F2";
const SERIF = "'Instrument Serif', serif";
const B = (n: string) => staticFile(`b/r38b/${n}`);
const backE = Easing.out(Easing.back(1.6));
const ease = Easing.inOut(Easing.cubic);
const out = Easing.out(Easing.cubic);
const pop = (fr: number, at: number, d = 8) => interpolate(fr - at, [0, d], [0, 1], { ...clamp, easing: backE });
const fade = (fr: number, at: number, d = 6) => interpolate(fr - at, [0, d], [0, 1], clamp);
const typed = (fr: number, at: number, text: string, cps = 38) => text.slice(0, Math.max(0, Math.floor(((fr - at) / FPS) * cps)));
type BP = { a: number };
const T0 = (a: number) => (x: number) => f(M(x)) - f(M(a));

/* ---------- pieces ---------- */
const Stage: React.FC<{ children?: React.ReactNode; tag?: boolean }> = ({ children, tag = true }) => {
  const fr = useCurrentFrame(); const d = Math.sin(fr / 40) * 40;
  return (
    <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: -300 + d, top: -200, width: 1100, height: 1100, borderRadius: "50%", background: `radial-gradient(circle, ${MB}88 0%, ${MB}00 65%)` }} />
      <div style={{ position: "absolute", right: -350 - d, top: 500, width: 1100, height: 1100, borderRadius: "50%", background: `radial-gradient(circle, ${PURP}77 0%, ${PURP}00 65%)` }} />
      <div style={{ position: "absolute", left: 100, bottom: -500 + d, width: 1000, height: 1000, borderRadius: "50%", background: `radial-gradient(circle, ${PINK}55 0%, ${PINK}00 65%)` }} />
      <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,0.06) 1.5px, transparent 1.5px)", backgroundSize: "40px 40px" }} />
      {children}
      {tag && <div style={{ position: "absolute", right: 28, top: 26, fontFamily: INTER, fontWeight: 600, fontSize: 22, color: "rgba(255,255,255,0.45)" }}>illustration</div>}
    </AbsoluteFill>
  );
};
const Stock: React.FC<{ n: string; dim?: number; from?: number; push?: number; pos?: string; card?: number; children?: React.ReactNode }> = ({ n, dim = 0.25, from = 0, push = 0.08, pos = "50% 50%", card, children }) => {
  const fr = useCurrentFrame(); const z = 1 + push * Math.min(1, fr / 150);
  const cin = interpolate(fr, [0, 10], [0, 1], { ...clamp, easing: out });
  if (card !== undefined) return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: "scale(1.25)", filter: "blur(34px) brightness(0.55) saturate(1.2)" }}><OffthreadVideo src={B(`${n}.mp4`)} muted startFrom={from} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(11,11,20,0.35), rgba(11,11,20,0.1) 40%, rgba(11,11,20,0.65))" }} />
      <div style={{ position: "absolute", left: 30, top: card + (1 - cin) * 60, width: 1020, height: 574, borderRadius: 34, overflow: "hidden", boxShadow: "0 40px 90px rgba(0,0,0,0.6), 0 0 0 3px rgba(255,255,255,0.18)", opacity: cin }}>
        <OffthreadVideo src={B(`${n}.mp4`)} muted startFrom={from} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z})` }} />
      </div>
      {children}
      <div style={{ position: "absolute", right: 28, top: 26, fontFamily: INTER, fontWeight: 600, fontSize: 20, color: "rgba(255,255,255,0.5)" }}>stock footage</div>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}><OffthreadVideo src={B(`${n}.mp4`)} muted startFrom={from} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos }} /></AbsoluteFill>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(0,0,0,${dim + 0.25}) 0%, rgba(0,0,0,${dim}) 35%, rgba(0,0,0,${dim}) 60%, rgba(0,0,0,${dim + 0.45}) 100%)` }} />
      {children}
      <div style={{ position: "absolute", right: 28, top: 26, fontFamily: INTER, fontWeight: 600, fontSize: 20, color: "rgba(255,255,255,0.5)" }}>stock footage</div>
    </AbsoluteFill>
  );
};
const Browser: React.FC<{ img: string; url: string; x?: number; y?: number; w?: number; h?: number; iw?: number; scroll?: [number, number, number, number]; at?: number }> = ({ img, url, x = 40, y = 230, w = 1000, h = 900, iw, scroll, at = 0 }) => {
  const fr = useCurrentFrame(); const p = interpolate(fr - at, [0, 12], [0, 1], { ...clamp, easing: out });
  const sy = scroll ? interpolate(fr, [scroll[0], scroll[1]], [scroll[2], scroll[3]], { ...clamp, easing: ease }) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y + (1 - p) * 120, width: w, height: h, opacity: fr < at ? 0 : p, borderRadius: 26, overflow: "hidden", background: "#fff", boxShadow: "0 50px 110px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.15)" }}>
      <div style={{ height: 70, background: "#ECECEF", display: "flex", alignItems: "center", gap: 12, padding: "0 24px", borderBottom: "1px solid #d4d4d8" }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <span key={c} style={{ width: 17, height: 17, borderRadius: "50%", background: c }} />)}
        <div style={{ flex: 1, marginLeft: 18, height: 44, borderRadius: 12, background: "#fff", display: "flex", alignItems: "center", paddingLeft: 18, fontFamily: INTER, fontSize: 24, color: "#444" }}>🔒 {url}</div>
      </div>
      <Img src={B(img)} style={{ position: "absolute", top: 70 - sy, left: 0, width: iw ?? w }} />
    </div>
  );
};
const Phone: React.FC<{ x?: number; y?: number; w?: number; h?: number; at?: number; tilt?: number; dark?: boolean; children?: React.ReactNode }> = ({ x = 220, y = 170, w = 640, h = 1100, at = 0, tilt = 0, dark, children }) => {
  const fr = useCurrentFrame(); const p = interpolate(fr - at, [0, 12], [0, 1], { ...clamp, easing: out });
  return (
    <div style={{ position: "absolute", left: x, top: y + (1 - p) * 160, width: w, height: h, borderRadius: 86, background: "#0a0a0a", padding: 16, boxSizing: "border-box", opacity: fr < at ? 0 : p,
      transform: `rotate(${tilt}deg)`, boxShadow: "0 60px 120px rgba(0,0,0,0.6), 0 0 0 2px #333, 0 0 80px rgba(163,59,255,0.25)" }}>
      <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 72, overflow: "hidden", background: dark ? "#000" : "#fff" }}>
        <div style={{ height: 66, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 46px", fontFamily: INTER, fontWeight: 700, fontSize: 25, color: dark ? "#fff" : "#000" }}>
          <span>9:41</span><span style={{ width: 150, height: 40, borderRadius: 20, background: "#000" }} /><span>▮▮▮ ▭</span>
        </div>
        {children}
      </div>
    </div>
  );
};
const Pill: React.FC<{ at: number; x: number; y: number; bg?: string; color?: string; children: React.ReactNode; size?: number; rot?: number }> = ({ at, x, y, bg = "#fff", color = INK, children, size = 40, rot = -3 }) => {
  const fr = useCurrentFrame(); const p = pop(fr, at, 9);
  if (fr < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, transform: `scale(${0.4 + 0.6 * p}) rotate(${rot * p}deg)`, opacity: Math.min(1, p * 1.4), background: bg, color, fontFamily: INTER, fontWeight: 900, fontSize: size, padding: "16px 30px", borderRadius: 999, boxShadow: "0 20px 50px rgba(0,0,0,0.45)", whiteSpace: "nowrap", zIndex: 40 }}>{children}</div>;
};
const Big: React.FC<{ at: number; y: number; a: string; b?: string; size?: number; c?: string }> = ({ at, y, a, b, size = 120, c = YEL }) => {
  const fr = useCurrentFrame(); const p = interpolate(fr - at, [0, 9], [0, 1], { ...clamp, easing: out });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", opacity: fr < at ? 0 : p, transform: `scale(${1.3 - 0.3 * p})`, filter: `blur(${(1 - p) * 10}px)`, whiteSpace: "nowrap", zIndex: 30 }}>
      <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: size, color: "#fff", letterSpacing: -3, textShadow: "0 8px 40px rgba(0,0,0,0.6)" }}>{a} </span>
      {b && <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: size * 1.2, color: c, textShadow: "0 8px 40px rgba(0,0,0,0.6)" }}>{b}</span>}
    </div>
  );
};
const Av: React.FC<{ s: number; ini?: string; c?: string }> = ({ s, ini = "", c = "#777" }) => (
  <div style={{ width: s, height: s, borderRadius: "50%", background: c, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: s * 0.4 }}>{ini}</div>
);
const Tick: React.FC<{ s?: number; c?: string }> = ({ s = 36, c = GREEN }) => (
  <div style={{ width: s, height: s, borderRadius: "50%", background: c, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: s * 0.6, fontWeight: 900, flexShrink: 0 }}>✓</div>
);
const Spin: React.FC<{ s?: number; c?: string }> = ({ s = 32, c = PURP }) => {
  const fr = useCurrentFrame();
  return <div style={{ width: s, height: s, borderRadius: "50%", border: `${s / 7}px solid ${c}33`, borderTopColor: c, transform: `rotate(${fr * 18}deg)`, flexShrink: 0 }} />;
};
const Notif: React.FC<{ at: number; y: number; icon: React.ReactNode; app: string; title: string; sub?: string; x?: number; w?: number }> = ({ at, y, icon, app, title, sub, x = 120, w = 840 }) => {
  const fr = useCurrentFrame(); const p = interpolate(fr - at, [0, 9], [0, 1], { ...clamp, easing: backE });
  if (fr < at) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y + (1 - p) * -80, width: w, opacity: Math.min(1, p * 1.5), borderRadius: 36, background: "rgba(245,245,247,0.96)", boxShadow: "0 24px 60px rgba(0,0,0,0.45)", padding: "22px 28px", display: "flex", gap: 22, alignItems: "center", boxSizing: "border-box", zIndex: 35 }}>
      <div style={{ width: 84, height: 84, borderRadius: 20, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{icon}</div>
      <div style={{ flex: 1, fontFamily: INTER }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 25, color: "#666" }}><b style={{ color: "#000" }}>{app}</b><span>now</span></div>
        <div style={{ fontSize: 30, fontWeight: 700, color: "#111", marginTop: 4 }}>{title}</div>
        {sub && <div style={{ fontSize: 25, color: "#555", marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
};
const MuseIcon: React.FC<{ s?: number }> = ({ s = 84 }) => (
  <div style={{ width: s, height: s, borderRadius: s * 0.24, background: `conic-gradient(from 200deg, ${MB}, ${PURP}, ${PINK}, ${MB})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: SERIF, fontStyle: "italic", fontSize: s * 0.6 }}>M</div>
);
const ShopIcon: React.FC<{ s?: number }> = ({ s = 84 }) => <div style={{ width: s, height: s, borderRadius: s * 0.24, background: "#FF9900", display: "flex", alignItems: "center", justifyContent: "center", fontSize: s * 0.55 }}>🛒</div>;
const PayIcon: React.FC<{ s?: number }> = ({ s = 84 }) => <div style={{ width: s, height: s, borderRadius: s * 0.24, background: GREEN, display: "flex", alignItems: "center", justifyContent: "center", fontSize: s * 0.55, color: "#fff", fontWeight: 900, fontFamily: INTER }}>₹</div>;
/* a little "AI video" tile: gradient scene with an emoji subject that moves */
const Clip: React.FC<{ g: string; e: string; label?: string; h?: number; seed?: number }> = ({ g, e, label, h = 300, seed = 0 }) => {
  const fr = useCurrentFrame();
  return (
    <div style={{ position: "relative", height: h, borderRadius: 22, overflow: "hidden", background: g }}>
      <div style={{ position: "absolute", left: "50%", top: "50%", fontSize: h * 0.42, transform: `translate(-50%,-50%) translateY(${Math.sin((fr + seed * 20) / 9) * 10}px) rotate(${Math.sin((fr + seed * 13) / 14) * 8}deg)` }}>{e}</div>
      <div style={{ position: "absolute", left: 12, bottom: 10, fontFamily: INTER, fontWeight: 800, fontSize: 22, color: "#fff", textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>{label ?? "▶"}</div>
    </div>
  );
};
const Cursor: React.FC<{ keys: [number, number, number][]; clickAt?: number[] }> = ({ keys, clickAt = [] }) => {
  const fr = useCurrentFrame();
  if (fr < keys[0][0]) return null;
  const ts = keys.map((k) => k[0]); const two = ts.length > 1;
  const x = two ? interpolate(fr, ts, keys.map((k) => k[1]), { ...clamp, easing: ease }) : keys[0][1];
  const y = two ? interpolate(fr, ts, keys.map((k) => k[2]), { ...clamp, easing: ease }) : keys[0][2];
  const press = clickAt.some((t) => fr >= t && fr < t + 5) ? 0.85 : 1;
  return (
    <div style={{ position: "absolute", left: x, top: y, zIndex: 60 }}>
      {clickAt.map((t, i) => fr >= t && fr < t + 14 ? <div key={i} style={{ position: "absolute", left: -36, top: -36, width: 72, height: 72, borderRadius: "50%", border: `4px solid ${YEL}`, opacity: 1 - (fr - t) / 14, transform: `scale(${0.4 + (fr - t) / 10})` }} /> : null)}
      <svg width="54" height="62" viewBox="0 0 24 28" style={{ transform: `scale(${press})`, transformOrigin: "0 0", filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5))" }}><path d="M2 2 L2 22 L8 17 L12 26 L15.5 24.5 L11.5 15.8 L19 15.5 Z" fill="#fff" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" /></svg>
    </div>
  );
};
const Title: React.FC<{ n: string; a: string; b: string }> = ({ n, a, b }) => {
  const fr = useCurrentFrame();
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 190, textAlign: "center", zIndex: 30 }}>
        <span style={{ display: "inline-block", fontFamily: MONO, fontWeight: 800, fontSize: 40, color: INK, background: YEL, padding: "8px 22px", borderRadius: 12, transform: `scale(${pop(fr, 0, 8)}) rotate(-3deg)` }}>WAY {n}</span>
      </div>
      <Big at={4} y={270} a={a} size={110} />
      <Big at={8} y={400} a="" b={b} size={120} />
    </>
  );
};

/* ---------- beats ---------- */
const Funny: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const clips: [string, string, string][] = [["linear-gradient(160deg,#1e3a8a,#7c3aed)", "🐱", "cat astronaut"], ["linear-gradient(160deg,#be185d,#f59e0b)", "🦖", "dino dance"], ["linear-gradient(160deg,#065f46,#22d3ee)", "👵", "granny DJ"], ["linear-gradient(160deg,#7c2d12,#f97316)", "🐶", "dog chef"]];
  void clips;
  return (
    <Stock n="laugh" card={150}>
      <Browser img="newsroom.jpg" url="about.fb.com/news · Meta newsroom" x={110} y={790} w={860} h={440} iw={1400} at={T(2.3)} />
      <Pill at={T(1.5)} x={60} y={680} bg={`linear-gradient(90deg,${MB},${PURP},${PINK})`} color="#fff" size={48}>😂 funny videos · Meta Muse</Pill>
    </Stock>
  );
};
const Earn: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const grow = interpolate(fr, [T(3.6), T(5.3)], [0, 1], { ...clamp, easing: ease });
  const pts = [0.05, 0.12, 0.1, 0.22, 0.3, 0.28, 0.45, 0.6, 0.72, 0.9];
  const W = 520, H = 300;
  const path = pts.map((p, i) => `${i ? "L" : "M"}${(i / (pts.length - 1)) * W * grow},${H - p * H * grow}`).join(" ");
  return (
    <Stock n="cash" card={380}>
      <div style={{ display: "none" }}>
        <div style={{ padding: "20px 40px", fontFamily: INTER }}>
          <div style={{ fontWeight: 800, fontSize: 40 }}>Professional dashboard</div>
          <div style={{ fontSize: 26, color: "#666", marginTop: 6 }}>Last 28 days</div>
          <div style={{ display: "flex", gap: 20, marginTop: 30 }}>
            {[["Views", "▲"], ["Followers", "▲"], ["Earnings", "▲"]].map(([k, v]) => <div key={k} style={{ flex: 1, background: "#F2F4F7", borderRadius: 20, padding: 20 }}><div style={{ fontSize: 22, color: "#666" }}>{k}</div><div style={{ fontSize: 40, fontWeight: 900, color: GREEN }}>{v}</div></div>)}
          </div>
          <svg width={W} height={H + 20} style={{ marginTop: 40 }}><path d={path} fill="none" stroke={FB} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
      </div>
      <Notif at={T(4.0)} y={170} icon={<PayIcon />} app="Payouts" title="Your payout is on the way" sub="Creator earnings · illustration" />
      <Pill at={T(4.5)} x={90} y={1000} bg={YEL} size={56}>💸 earning money</Pill>
    </Stock>
  );
};
const ThreeOver: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const rows: [string, string][] = [["01", "Faceless page"], ["02", "Affiliate machine"], ["03", "Digital packs"]];
  return (
    <>
      {rows.map(([n, t], i) => {
        const at = T(6.1 + i * 0.25); const p = pop(fr, at, 9);
        return (
          <div key={n} style={{ position: "absolute", left: 90, top: 170 + i * 150, display: "flex", alignItems: "center", gap: 22, padding: "18px 34px 18px 22px", borderRadius: 26, background: "rgba(11,11,20,0.72)", border: "2px solid rgba(255,255,255,0.18)", backdropFilter: "blur(14px)", opacity: fr < at ? 0 : 1, transform: `translateX(${(1 - p) * -500}px)` }}>
            <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 40, color: INK, background: YEL, padding: "4px 14px", borderRadius: 10 }}>{n}</span>
            <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 56, color: "#fff" }}>{t}</span>
          </div>
        );
      })}
      <Pill at={T(6.3)} x={640} y={640} bg={`linear-gradient(90deg,${MB},${PURP})`} color="#fff" size={44}>⚙️ automatic</Pill>
    </>
  );
};
const Once: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <Stage>
      <Big at={T(9.35)} y={170} a="set up" b="once" size={130} />
      <div style={{ position: "absolute", left: 70, right: 70, top: 480, display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 14 }}>
        {days.map((d, i) => {
          const at = T(10.4 + i * 0.2); const on = fr >= at;
          return (
            <div key={d} style={{ height: 230, borderRadius: 22, background: on ? "rgba(34,197,94,0.18)" : "rgba(255,255,255,0.06)", border: `2px solid ${on ? GREEN : "rgba(255,255,255,0.15)"}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
              <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, color: "#fff" }}>{d}</span>
              {on ? <div style={{ transform: `scale(${pop(fr, at, 8)})` }}><Tick s={56} /></div> : <Spin s={44} />}
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 780, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 44, color: "rgba(255,255,255,0.85)", opacity: fade(fr, T(10.5)) }}>keeps working on its own ⟳</div>
    </Stage>
  );
};
const SaveOver: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a); const p = pop(fr, T(12.2), 10);
  return (
    <div style={{ position: "absolute", left: "50%", top: 260, transform: `translateX(-50%) scale(${p})`, opacity: fr < T(12.2) ? 0 : 1, width: 240, height: 240, borderRadius: 60, background: "rgba(11,11,20,0.75)", display: "flex", alignItems: "center", justifyContent: "center", border: "3px solid rgba(255,255,255,0.3)" }}>
      <svg width="120" height="140" viewBox="0 0 24 28"><path d="M4 2 H20 V26 L12 19 L4 26 Z" fill={fr >= T(12.5) ? YEL : "none"} stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" /></svg>
    </div>
  );
};
const Way1: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  return (
    <Stock n="edit" dim={0.4} pos="70% 50%">
      <Title n="01" a="Faceless page" b="on autopilot" />
      <Phone y={640} h={1000} at={T(14.6)}>
        <div style={{ height: 180, background: `linear-gradient(120deg,${MB},${PURP})` }} />
        <div style={{ padding: "0 36px", fontFamily: INTER, marginTop: -60 }}>
          <div style={{ width: 130, height: 130, borderRadius: "50%", background: "#E4E6EB", border: "6px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 70 }}>🎬</div>
          <div style={{ fontWeight: 800, fontSize: 38, marginTop: 10 }}>Daily Facts Studio</div>
          <div style={{ fontSize: 24, color: "#666" }}>Page · Entertainment · no face, just videos</div>
        </div>
      </Phone>
    </Stock>
  );
};
const Connect: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const lines: [number, string, string][] = [[16.5, "$ claude", "#fff"], [16.9, "✓ Muse connected", GREEN]];
  const prompt = "Every morning: find a trending topic, write a script, make a video in Muse and post it to my Facebook and YouTube Shorts page.";
  return (
    <Stage>
      <div style={{ position: "absolute", left: 50, right: 50, top: 230, height: 900, borderRadius: 24, background: "#141414", border: "1px solid #333", boxShadow: "0 50px 100px rgba(0,0,0,0.6)", overflow: "hidden" }}>
        <div style={{ height: 56, background: "#222", display: "flex", alignItems: "center", gap: 10, padding: "0 22px" }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <span key={c} style={{ width: 16, height: 16, borderRadius: "50%", background: c }} />)}
          <span style={{ flex: 1, textAlign: "center", fontFamily: INTER, fontSize: 22, color: "#999", marginRight: 70 }}>Terminal — claude</span>
        </div>
        <div style={{ padding: "30px 36px", fontFamily: MONO, fontSize: 32, lineHeight: 1.5, color: "#ddd" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, color: CL, fontWeight: 800 }}><Img src={B("claude.svg")} style={{ width: 44, height: 44 }} />Claude Code</div>
          {lines.map(([t, s, c]) => fr >= T(t) && <div key={s} style={{ color: c, marginTop: 14 }}>{s}</div>)}
          {fr >= T(17.9) && <div style={{ marginTop: 26, padding: "20px 24px", border: `2px solid ${CL}`, borderRadius: 14, color: "#fff", whiteSpace: "pre-wrap" }}>&gt; {typed(fr, T(18.0), prompt, 150)}<span style={{ opacity: Math.floor(fr / 8) % 2 ? 0 : 1 }}>▌</span></div>}
        </div>
      </div>
      <div style={{ position: "absolute", left: 140, top: 1170, display: "flex", alignItems: "center", gap: 26, opacity: fade(fr, T(16.4)) }}>
        <MuseIcon s={110} /><span style={{ fontSize: 60, color: "#fff" }}>⇄</span>
        <div style={{ width: 110, height: 110, borderRadius: 26, background: "#F4EDE6", display: "flex", alignItems: "center", justifyContent: "center" }}><Img src={B("claude.svg")} style={{ width: 70, height: 70 }} /></div>
        <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 48, color: "#fff" }}>one prompt</span>
      </div>
    </Stage>
  );
};
const Pipeline: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const steps: [number, string, string][] = [[19.8, "🔥", "Trending topic"], [21.0, "📝", "Script"], [21.7, "🎬", "Video in Muse"], [23.0, "🚀", "Posted"]];
  const cur = Math.max(0, steps.filter((s) => fr >= T(s[0])).length - 1);
  const kt: number[] = [], kv: number[] = []; steps.forEach((s, i) => { if (i === 0) { kt.push(0); kv.push(0); return; } kt.push(T(s[0]) - 10, T(s[0])); kv.push(-(i - 1) * 900, -i * 900); });
  const camX = interpolate(fr, kt, kv, { ...clamp, easing: ease });
  const card = (i: number, ch: React.ReactNode) => (
    <div style={{ position: "absolute", left: 140 + i * 900, top: 330, width: 800, height: 900, borderRadius: 40, background: "#fff", boxShadow: "0 40px 90px rgba(0,0,0,0.5)", overflow: "hidden", transform: `scale(${i === cur ? 1 : 0.85})`, opacity: i === cur ? 1 : 0.5 }}>{ch}</div>
  );
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, right: 0, top: 150, display: "flex", justifyContent: "center", gap: 14, zIndex: 30 }}>
        {steps.map(([, e, l], i) => <span key={l} style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, padding: "10px 18px", borderRadius: 999, background: i <= cur ? YEL : "rgba(255,255,255,0.1)", color: i <= cur ? INK : "#bbb" }}>{e} {i + 1}</span>)}
      </div>
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${camX}px)` }}>
        {card(0, <div style={{ position: "relative", height: "100%", fontFamily: INTER }}>
          <div style={{ height: 64, background: "#ECECEF", display: "flex", alignItems: "center", padding: "0 24px", fontSize: 24, color: "#444" }}>🔒 trends.google.com · Trending now</div>
          <Img src={B("trends.jpg")} style={{ position: "absolute", top: 64, left: -40, width: 1500 }} />
          {fr >= T(20.3) && <div style={{ position: "absolute", left: 10, top: 64 + 228, width: 780, height: 100, border: `5px solid ${YEL}`, borderRadius: 16, transform: `scale(${pop(fr, T(20.3), 8)})` }} />}
          <div style={{ position: "absolute", left: 24, bottom: 20, fontSize: 22, color: "#666" }}>real page · captured 26 Dec 2026</div>
        </div>)}
        {card(1, <div style={{ padding: 40, fontFamily: INTER }}>
          <div style={{ fontWeight: 800, fontSize: 38 }}>script.md</div>
          <div style={{ fontSize: 30, lineHeight: 1.5, marginTop: 20, whiteSpace: "pre-wrap", color: "#222" }}>{typed(fr, T(21.0), "HOOK: Nobody saw this coming…\nSCENE 1: the rocket at dawn\nSCENE 2: the landing\nEND: follow for daily facts", 120)}</div>
        </div>)}
        {card(2, <div style={{ padding: 40, fontFamily: INTER }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}><MuseIcon s={60} /><b style={{ fontSize: 36 }}>Muse</b></div>
          <div style={{ marginTop: 24, height: 560, borderRadius: 22, backgroundImage: `url(${B("newsroom.jpg")})`, backgroundSize: "1920px auto", backgroundPosition: "-60px -723px", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 14, bottom: 12, fontWeight: 800, fontSize: 24, color: "#fff", background: "rgba(0,0,0,0.55)", padding: "6px 14px", borderRadius: 10 }}>generating… (Meta's Muse Video 2 example)</div>
          </div>
          <div style={{ height: 16, borderRadius: 8, background: "#eee", marginTop: 24, overflow: "hidden" }}><div style={{ height: "100%", width: `${interpolate(fr, [T(21.7), T(22.9)], [0, 100], clamp)}%`, background: `linear-gradient(90deg,${MB},${PURP},${PINK})` }} /></div>
        </div>)}
        {card(3, <div style={{ padding: 40, fontFamily: INTER }}>
          {[["f", FB, "Facebook Reels", 23.6], ["▶", "#FF0033", "YouTube Shorts", 24.2]].map(([ic, c, n, t]) => (
            <div key={n as string} style={{ display: "flex", alignItems: "center", gap: 22, padding: 26, borderRadius: 24, background: "#F5F6F8", marginBottom: 24 }}>
              <div style={{ width: 90, height: 90, borderRadius: 22, background: c as string, color: "#fff", fontWeight: 900, fontSize: 52, display: "flex", alignItems: "center", justifyContent: "center" }}>{ic}</div>
              <b style={{ fontSize: 36, flex: 1 }}>{n}</b>
              {fr >= T(t as number) ? <div style={{ display: "flex", alignItems: "center", gap: 10, color: GREEN, fontWeight: 800, fontSize: 30, transform: `scale(${pop(fr, T(t as number), 8)})` }}><Tick s={44} />Posted</div> : <Spin s={44} />}
            </div>
          ))}
          <Clip g="linear-gradient(160deg,#0f172a,#4338ca)" e="🚀" label="▶ Nobody saw this coming…" h={420} />
        </div>)}
      </div>
    </Stage>
  );
};
const Paid: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const v = Math.floor(interpolate(fr, [0, T(27.0)], [120, 48600], { ...clamp, easing: Easing.in(Easing.quad) }));
  const no = (at: number, e: string, l: string, x: number) => (
    <div style={{ position: "absolute", left: x, top: 960, width: 280, textAlign: "center", opacity: fade(fr, T(at)), transform: `scale(${pop(fr, T(at), 9)})` }}>
      <div style={{ fontSize: 110, position: "relative", display: "inline-block" }}>{e}<div style={{ position: "absolute", left: -10, right: -10, top: "50%", height: 12, background: PINK, transform: "rotate(-35deg)", borderRadius: 6 }} /></div>
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 44, color: "#fff" }}>{l}</div>
    </div>
  );
  return (
    <Stock n="scroll" dim={0.5}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 190, textAlign: "center", fontFamily: INTER }}>
        <div style={{ fontSize: 44, fontWeight: 700, color: "rgba(255,255,255,0.7)" }}>👁 views</div>
        <div style={{ fontSize: 190, fontWeight: 900, color: "#fff", letterSpacing: -6 }}>{v.toLocaleString("en-IN")}</div>
      </div>
      <Notif at={T(26.6)} y={560} icon={<PayIcon />} app="Creator payouts" title="The platform pays you 💸" sub="based on its monetisation rules" />
      {no(27.6, "🙂", "no face", 80)}
      {no(28.2, "🎥", "no camera", 400)}
      {no(28.5, "🎤", "nothing", 720)}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1420, textAlign: "center", fontFamily: INTER, fontSize: 24, color: "rgba(255,255,255,0.7)" }}>Payouts depend on each platform's eligibility rules</div>
    </Stock>
  );
};
const WayOver: React.FC<{ n: string; a: string; b: string }> = ({ n, a, b }) => {
  const fr = useCurrentFrame();
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 170, textAlign: "center" }}>
        <span style={{ display: "inline-block", fontFamily: MONO, fontWeight: 800, fontSize: 44, color: INK, background: YEL, padding: "8px 24px", borderRadius: 12, transform: `scale(${pop(fr, 0, 8)}) rotate(-3deg)` }}>WAY {n}</span>
      </div>
      <Big at={4} y={260} a={a} size={110} />
      <Big at={8} y={390} a="" b={b} size={130} />
    </>
  );
};
const Products: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const items: [string, string, string][] = [["🍳", "Non-stick pan set", "#FDE68A"], ["🎧", "Wireless earbuds", "#BFDBFE"], ["💡", "Smart LED bulb", "#FBCFE8"], ["🧴", "Hair serum", "#BBF7D0"]];
  return (
    <Stock n="shop" dim={0.3}>
      <Phone x={300} y={260} w={560} h={960} at={T(31.9)} tilt={2}>
        <div style={{ background: "#131921", padding: "18px 30px", display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 34, color: "#fff" }}>shop</span>
          <div style={{ flex: 1, height: 56, borderRadius: 10, background: "#fff", fontFamily: INTER, fontSize: 24, color: "#777", display: "flex", alignItems: "center", paddingLeft: 18 }}>🔍 Search</div>
        </div>
        <div style={{ padding: "20px 30px", fontFamily: INTER }}>
          <div style={{ fontWeight: 800, fontSize: 36 }}>🔥 Trending today</div>
          {items.map(([e, n, c], i) => {
            const pick = i === 1 && fr >= T(33.3);
            return (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 20, padding: 16, marginTop: 14, borderRadius: 18, border: pick ? `4px solid ${YEL}` : "2px solid #eee", background: pick ? "#FFFBE6" : "#fff", opacity: fade(fr, T(32.3 + i * 0.2)) }}>
                <div style={{ width: 120, height: 120, borderRadius: 14, background: c, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 70 }}>{e}</div>
                <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 30 }}>{n}</div><div style={{ fontSize: 24, color: "#B12704", fontWeight: 700 }}>#{i + 1} in Best Sellers</div></div>
              </div>
            );
          })}
        </div>
      </Phone>
      <Cursor keys={[[T(32.0), 900, 1500], [T(33.2), 690, 690]]} clickAt={[T(33.3)]} />
      <Pill at={T(33.4)} x={520} y={1170} bg={`linear-gradient(90deg,${CL},#f59e0b)`} color="#fff" size={42}>Claude picked it</Pill>
    </Stock>
  );
};
const ToVideo: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const m = interpolate(fr, [T(35.6), T(36.6)], [0, 1], { ...clamp, easing: ease });
  return (
    <Stage>
      <div style={{ position: "absolute", left: 100 + m * 140, top: 300, width: 340, height: 340, borderRadius: 30, background: "#BFDBFE", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 200, opacity: 1 - m, transform: `scale(${1 - m * 0.3})`, boxShadow: "0 30px 70px rgba(0,0,0,0.5)" }}>🎧</div>
      <div style={{ position: "absolute", left: 80, top: 680, fontFamily: INTER, fontWeight: 800, fontSize: 36, color: "#fff", opacity: 1 - m }}>product photo</div>
      <div style={{ position: "absolute", left: 470, top: 440, fontSize: 90, color: YEL, opacity: fade(fr, T(35.0)) * (1 - m) }}>→</div>
      <Phone x={480 - m * 220} y={200} w={560} h={1150} dark at={T(35.2)}>
        <div style={{ position: "absolute", inset: 0 }}><Clip g="radial-gradient(circle at 50% 40%,#3b82f6,#0b1020 70%)" e="🎧" label="" h={1150} /></div>
        <div style={{ position: "absolute", left: 30, right: 110, bottom: 60, fontFamily: INTER, color: "#fff" }}>
          <div style={{ fontWeight: 800, fontSize: 28 }}>@daily.deals.finds</div>
          <div style={{ fontSize: 26, marginTop: 8, lineHeight: 1.35 }}>These earbuds are trending today 🎧</div>
          {fr >= T(38.3) && <div style={{ marginTop: 12, display: "inline-block", background: "rgba(255,255,255,0.92)", color: "#111", fontWeight: 800, fontSize: 26, padding: "10px 18px", borderRadius: 12, transform: `scale(${pop(fr, T(38.3), 8)})` }}>🔗 Shop: link in bio</div>}
        </div>
        <div style={{ position: "absolute", right: 22, bottom: 140, display: "flex", flexDirection: "column", gap: 30, alignItems: "center", fontSize: 48 }}><span>❤️</span><span>💬</span><span>↗️</span></div>
        {fr >= T(35.6) && fr < T(37.3) && <div style={{ position: "absolute", left: 0, right: 0, top: 120, display: "flex", justifyContent: "center" }}><div style={{ display: "flex", alignItems: "center", gap: 12, background: "rgba(0,0,0,0.6)", padding: "12px 22px", borderRadius: 999, fontFamily: INTER, fontWeight: 700, fontSize: 26, color: "#fff" }}><MuseIcon s={40} />Muse is animating…</div></div>}
      </Phone>
      <Pill at={T(38.8)} x={500} y={1470} bg={YEL} size={44}>+ your affiliate link</Pill>
    </Stage>
  );
};
const Commission: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const night = fade(fr, T(42.6), 14);
  return (
    <Stock n="sleep" card={170}>
      <AbsoluteFill style={{ background: `rgba(2,6,40,${night * 0.35})` }} />
      <div style={{ position: "absolute", left: 70, top: 200, fontFamily: INTER, fontWeight: 300, fontSize: 110, color: "#fff", opacity: night, textShadow: "0 6px 30px rgba(0,0,0,0.8)" }}>🌙 2:14<span style={{ fontSize: 40 }}> AM</span></div>
      <Notif at={T(40.0)} y={770} icon={<ShopIcon />} app="Affiliate" title="Someone bought through your link" sub="Wireless earbuds" />
      <Notif at={T(41.4)} y={930} icon={<PayIcon />} app="Affiliate" title="Commission added to your account" sub="illustration" />
      <Notif at={T(42.9)} y={1090} icon={<ShopIcon />} app="Affiliate" title="New order through your link" sub="while you were sleeping 😴" />
    </Stock>
  );
};
const Packs: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const kinds: [string, string, string, number][] = [["diwali", "Festival", "", 49.3], ["bday", "Birthday", "", 50.8], ["wedding", "Wedding status", "", 51.7]];
  const stills = ["diwali_0", "bday_0", "wedding_0", "diwali_2", "bday_2", "wedding_2", "diwali_4", "bday_4", "wedding_4", "diwali_6", "bday_6", "wedding_6"];
  const n = Math.round(interpolate(fr, [T(53.3), T(54.3)], [3, 50], clamp));
  const tiles = Math.min(24, Math.round(interpolate(fr, [T(53.3), T(54.3)], [3, 24], clamp)));
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, right: 0, top: interpolate(fr, [T(49.05), T(49.35)], [560, 160], { ...clamp, easing: ease }), textAlign: "center", display: "flex", justifyContent: "center", alignItems: "center", gap: 20, opacity: fade(fr, T(47.6)), transform: `scale(${interpolate(fr, [T(47.6), T(47.9), T(49.05), T(49.35)], [0.6, 2.2, 2.2, 1], { ...clamp, easing: ease })})` }}>
        <div style={{ width: 90, height: 90, borderRadius: 22, background: "#F4EDE6", display: "flex", alignItems: "center", justifyContent: "center" }}><Img src={B("claude.svg")} style={{ width: 58, height: 58 }} /></div>
        <span style={{ fontSize: 60, color: "#fff" }}>+</span><MuseIcon s={90} />
      </div>
      {fr < T(53.3) ? (
        <div style={{ position: "absolute", left: 60, right: 60, top: 330, display: "flex", gap: 24 }}>
          {kinds.map(([n, l, , t], i) => { const p = pop(fr, T(t), 10); return (
            <div key={l} style={{ flex: 1, opacity: fr < T(t) ? 0 : 1, transform: `scale(${p}) rotate(${(i - 1) * 4 * p}deg)`, position: "relative", height: 620, borderRadius: 22, overflow: "hidden", boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}>
              <OffthreadVideo src={B(`${n}.mp4`)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "40px 14px 14px", background: "linear-gradient(0deg,rgba(0,0,0,0.7),rgba(0,0,0,0))", fontFamily: INTER, fontWeight: 900, fontSize: 30, color: "#fff" }}>{l}</div>
            </div>); })}
        </div>
      ) : (
        <div style={{ position: "absolute", left: 60, right: 60, top: 330, display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 10 }}>
          {Array.from({ length: tiles }).map((_, i) => <div key={i} style={{ transform: `scale(${pop(fr, T(53.3) + i, 6)})`, height: 190, borderRadius: 14, overflow: "hidden" }}><Img src={B(`g_${stills[i % 12]}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>)}
        </div>
      )}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1040, textAlign: "center", opacity: fade(fr, T(53.4)) }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 20, background: YEL, color: INK, fontFamily: INTER, fontWeight: 900, fontSize: 70, padding: "18px 40px", borderRadius: 28 }}>📦 {n} videos</span>
      </div>
    </Stage>
  );
};
const Store: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  if (fr < T(58.45)) return (
    <Stage tag={false}>
      <Browser img="instamojo.jpg" url="instamojo.com" x={150} y={250} w={780} h={1000} scroll={[T(55.6), T(57.6), 0, 300]} at={0} />
      <Pill at={T(57.2)} x={560} y={1120} bg={YEL} size={46}>e.g. Instamojo</Pill>
      <Pill at={T(55.4)} x={60} y={140} bg={`linear-gradient(90deg,${MB},${PURP})`} color="#fff" size={38} rot={-2}>📦 put your pack up for sale</Pill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1255, textAlign: "center", fontFamily: INTER, fontSize: 22, color: "rgba(255,255,255,0.55)" }}>real page · instamojo.com · 26 Dec 2026</div>
    </Stage>
  );
  return (
    <Stock n="pay" from={20} card={330}>
      <Pill at={T(58.8)} x={80} y={960} bg={GREEN} color="#fff" size={50}>✓ someone paid</Pill>
      <Notif at={T(59.9)} y={1085} icon={<div style={{ width: 84, height: 84, borderRadius: 20, background: "#EA4335", color: "#fff", fontWeight: 900, fontSize: 46, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER }}>✉</div>} app="Mail" title="Your video pack is ready ⬇️" sub="delivered automatically" />
    </Stock>
  );
};
const Scale: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const sales = [62.6, 63.0, 63.4, 63.7, 64.0, 64.25, 64.5, 64.7];
  return (
    <Stock n="profit" card={360}>
      <Big at={0} y={170} a="work" b="once" size={130} />
      {sales.map((t, i) => <Notif key={i} at={T(t)} y={960 + i * 14} x={120 + (i % 2) * 20} icon={<PayIcon />} app="Store" title={`New sale · Video Pack`} sub={`order #${1041 + i}`} />)}
      <Pill at={T(64.2)} x={420} y={860} bg={YEL} size={50}>∞ buyers, same work</Pill>
    </Stock>
  );
};
const Network: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  const nodes: [string, string, number, number][] = [["🎬", "Faceless page", 540, 420], ["🔗", "Affiliate machine", 230, 900], ["📦", "Digital packs", 850, 900]];
  const spin = fr * 2.2;
  return (
    <Stage>
      <svg width={1080} height={1400} style={{ position: "absolute", left: 0, top: 0 }}>
        <polygon points={nodes.map((n) => `${n[2]},${n[3]}`).join(" ")} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={4} strokeDasharray="16 14" strokeDashoffset={-spin} />
      </svg>
      {nodes.map(([e, l, x, y], i) => { const p = pop(fr, i * 4, 10); return (
        <div key={l} style={{ position: "absolute", left: x - 170, top: y - 130, width: 340, textAlign: "center", transform: `scale(${p})` }}>
          <div style={{ width: 180, height: 180, margin: "0 auto", borderRadius: 50, background: `linear-gradient(135deg,${MB},${PURP})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 100, boxShadow: `0 0 60px ${PURP}88` }}>{e}</div>
          <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 40, color: "#fff", marginTop: 14 }}>{l}</div>
        </div>); })}
      <div style={{ position: "absolute", left: 340, top: 640, width: 400, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontSize: 90, color: YEL, opacity: fade(fr, T(67.3)) }}>works for you</div>
    </Stage>
  );
};
const Resources: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame();
  return (
    <Stage>
      <div style={{ position: "absolute", left: 240, top: 260, width: 600, height: 820, borderRadius: 30, background: "#fff", padding: 50, boxSizing: "border-box", transform: `scale(${pop(fr, 0, 10)}) rotate(-3deg)`, boxShadow: "0 40px 90px rgba(0,0,0,0.5)" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}><MuseIcon s={64} /><span style={{ fontSize: 40 }}>+</span><div style={{ width: 64, height: 64, borderRadius: 16, background: "#F4EDE6", display: "flex", alignItems: "center", justifyContent: "center" }}><Img src={B("claude.svg")} style={{ width: 42, height: 42 }} /></div></div>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 58, lineHeight: 1.05, marginTop: 30, color: INK }}>3 Muse money systems</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 64, color: PURP }}>resources</div>
        {[0.9, 0.7, 0.85, 0.6].map((w, k) => <div key={k} style={{ height: 16, width: `${w * 100}%`, background: "#EEE", borderRadius: 8, marginTop: 26 }} />)}
        <div style={{ position: "absolute", bottom: 40, fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#777" }}>aiwithkalyan.com</div>
      </div>
    </Stage>
  );
};
const CommentOver: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a);
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 210, borderRadius: 34, background: "#fff", padding: "26px 30px", display: "flex", alignItems: "center", gap: 22, boxShadow: "0 30px 70px rgba(0,0,0,0.45)", transform: `scale(${pop(fr, T(69.4), 10)})`, opacity: fr < T(69.4) ? 0 : 1 }}>
      <div style={{ width: 80, height: 80, borderRadius: "50%", background: `linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)` }} />
      <div style={{ flex: 1, fontFamily: INTER, fontWeight: 900, fontSize: 54, color: INK }}>{typed(fr, T(69.55), "ANYTHING", 26)}<span style={{ opacity: Math.floor(fr / 8) % 2 ? 0 : 1, color: PURP }}>|</span></div>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 34, color: fr >= T(70.4) ? "#fff" : "#0095F6", background: fr >= T(70.4) ? "#0095F6" : "transparent", padding: "10px 22px", borderRadius: 14 }}>Post</div>
    </div>
  );
};
const FollowOver: React.FC<BP> = ({ a }) => {
  const fr = useCurrentFrame(); const T = T0(a); const on = fr >= T(72.1);
  return (
    <div style={{ position: "absolute", left: 140, right: 140, top: 210, borderRadius: 34, background: "rgba(11,11,20,0.82)", border: "2px solid rgba(255,255,255,0.2)", padding: "28px 34px", display: "flex", alignItems: "center", gap: 24, transform: `scale(${pop(fr, 0, 10)})` }}>
      <div style={{ padding: 4, borderRadius: "50%", background: "linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)" }}><div style={{ width: 96, height: 96, borderRadius: "50%", background: INK, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontStyle: "italic", fontSize: 60, color: "#fff" }}>K</div></div>
      <div style={{ flex: 1, fontFamily: INTER, color: "#fff" }}><div style={{ fontWeight: 900, fontSize: 40 }}>AI with Kalyan</div><div style={{ fontSize: 26, opacity: 0.7 }}>@ai_with_kalyan</div></div>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, padding: "14px 26px", borderRadius: 16, background: on ? "#333" : "#0095F6", color: "#fff", transform: `scale(${on && fr < T(72.1) + 5 ? 0.92 : 1})` }}>{on ? "Following" : "Follow"}</div>
    </div>
  );
};
const Outro: React.FC = () => {
  const fr = useCurrentFrame(); const o = interpolate(fr, [f(OUTRO) - 12, f(OUTRO)], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Stage tag={false}>
        <Big at={0} y={600} a="Save" b="this" size={170} />
        <Pill at={10} x={250} y={1000} bg={YEL} size={50}>💬 comment anything</Pill>
        <Pill at={16} x={200} y={1130} bg="#fff" color={PURP} size={36} rot={2}>📘 full setup guide · aiwithkalyan.com</Pill>
      </Stage>
    </AbsoluteFill>
  );
};

/* ---------- timeline ---------- */
type Kind = "screen" | "face";
type Seg = { a: number; b: number; k: Kind; C?: React.FC<BP>; zoom?: number[] };
const SEGS: Seg[] = [
  { a: 0, b: 1.2, k: "face", zoom: [0.5] },
  { a: 1.2, b: 3.25, k: "screen", C: Funny },
  { a: 3.25, b: 5.45, k: "screen", C: Earn },
  { a: 5.45, b: 8.25, k: "face", C: ThreeOver, zoom: [6.1] },
  { a: 8.25, b: 12.05, k: "screen", C: Once },
  { a: 12.05, b: 13.6, k: "face", C: SaveOver, zoom: [12.2] },
  { a: 13.6, b: 16.1, k: "screen", C: Way1 },
  { a: 16.1, b: 19.1, k: "screen", C: Connect },
  { a: 19.1, b: 25.3, k: "screen", C: Pipeline },
  { a: 25.3, b: 28.85, k: "screen", C: Paid },
  { a: 28.85, b: 31.4, k: "face", C: () => <WayOver n="02" a="Affiliate" b="machine" />, zoom: [30.4] },
  { a: 31.4, b: 34.5, k: "screen", C: Products },
  { a: 34.5, b: 39.6, k: "screen", C: ToVideo },
  { a: 39.6, b: 43.6, k: "screen", C: Commission },
  { a: 43.6, b: 47.4, k: "face", C: () => <WayOver n="03" a="Digital" b="packs" />, zoom: [44.9, 46.7] },
  { a: 47.4, b: 55.0, k: "screen", C: Packs },
  { a: 55.0, b: 61.0, k: "screen", C: Store },
  { a: 61.0, b: 64.95, k: "screen", C: Scale },
  { a: 64.95, b: 68.25, k: "screen", C: Network },
  { a: 68.25, b: 69.35, k: "screen", C: Resources },
  { a: 69.35, b: 71.7, k: "face", C: CommentOver, zoom: [69.8] },
  { a: 71.7, b: 99, k: "face", C: FollowOver, zoom: [] },
];
SEGS[SEGS.length - 1].b = 999;
const NA = (s: Seg) => M(s.a), NB = (s: Seg) => (s.b > 900 ? D.duration : M(s.b));
const segAt = (t: number) => SEGS.find((s) => t >= NA(s) && t < NB(s));

const smooth = (arr: number[], t: number) => {
  const i = Math.max(0, Math.min(FT.t.length - 1, Math.round((t / (FT.t[FT.t.length - 1] || 1)) * (FT.t.length - 1))));
  let s = 0, n = 0; for (let k = Math.max(0, i - 6); k <= Math.min(arr.length - 1, i + 6); k++) { s += arr[k]; n++; }
  return s / n;
};
/* full-face shot with punch-in zooms at the given times */
const FaceShot: React.FC<{ s: Seg; idx: number }> = ({ s, idx }) => {
  const fr = useCurrentFrame(); const t = NA(s) + fr / FPS;
  let z = idx % 2 ? 1.06 : 1.0;
  for (const zt of s.zoom ?? []) if (t >= M(zt)) z += 0.09;
  const intro = interpolate(fr, [0, 7], [1.18, 1], { ...clamp, easing: out });
  const cy = smooth(FT.cy, t);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${z * intro})`, transformOrigin: `50% ${(cy / 1920) * 100}%` }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={f(NA(s))} style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.55) 100%)" }} />
      {s.C && <s.C a={s.a} />}
    </AbsoluteFill>
  );
};
/* screen shot with the speaker as a picture-in-picture card */
const ScreenShot: React.FC<{ s: Seg; idx: number }> = ({ s, idx }) => {
  const fr = useCurrentFrame(); const t = NA(s) + fr / FPS;
  const inP = interpolate(fr, [0, 8], [0, 1], { ...clamp, easing: out });
  const push = interpolate(fr, [0, f(NB(s) - NA(s))], [1, 1.05], clamp);
  const W = 330, H = 400, k = 0.6;
  const cx = smooth(FT.cx, t), cy = smooth(FT.cy, t);
  const left = idx % 2 ? 1080 - W - 40 : 40;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${(1.2 - 0.2 * inP) * push})`, filter: inP < 1 ? `blur(${(1 - inP) * 14}px)` : undefined, transformOrigin: "50% 45%" }}>
        {s.C && <s.C a={s.a} />}
      </AbsoluteFill>
      <div style={{ position: "absolute", left, top: 1480, width: W, height: H, borderRadius: 40, overflow: "hidden", border: "5px solid #fff", boxShadow: "0 30px 70px rgba(0,0,0,0.55)", transform: `rotate(${idx % 2 ? 3 : -3}deg) translateY(${(1 - inP) * 60}px)`, zIndex: 45, background: "#000" }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={f(NA(s))} style={{ position: "absolute", width: 1080 * k, height: 1920 * k, left: W / 2 - cx * k, top: H / 2 - cy * k + 20 }} />
      </div>
    </AbsoluteFill>
  );
};

const chunks = chunkWords(D.words, 3, 16);
const Captions: React.FC = () => {
  const fr = useCurrentFrame(); const t = fr / FPS;
  const s = segAt(t); if (!s) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const y = s.k === "face" ? 1330 : 1290;
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: y, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "4px 30px", zIndex: 55 }}>
      {c.words.map((w, i) => {
        const now = t >= w.s - 0.03 && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
        const p = interpolate(fr - f(w.s), [0, 5], [1.14, 1], { ...clamp, easing: out });
        const said = t >= w.s - 0.03;
        return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 86, letterSpacing: -2, textTransform: "uppercase", color: now ? YEL : "#fff", opacity: said ? 1 : 0.55, transform: `scale(${now ? p : 1}) rotate(${now ? -2 : 0}deg)`, display: "inline-block",
          WebkitTextStroke: "3px #000", paintOrder: "stroke fill", textShadow: "0 8px 0 rgba(0,0,0,0.85), 0 14px 30px rgba(0,0,0,0.5)" }}>{w.w.replace(/[,.?!]$/, "")}</span>;
      })}
    </div>
  );
};
/* white flash on the bigger section changes */
const FLASH = [13.6, 28.85, 43.6, 64.95];
const Flash: React.FC = () => {
  const fr = useCurrentFrame();
  const o = Math.max(0, ...FLASH.map((t) => { const k = fr - f(M(t)); return k >= 0 && k < 6 ? 1 - k / 6 : 0; }));
  return o > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: o * 0.85, zIndex: 80 }} /> : null;
};

export const Reel38b: React.FC = () => {
  const sfx: [number, string, number][] = [
    [0.5, "pop", 0.05], [1.2, "whoosh", 0.04], [2.4, "pop", 0.05], [2.9, "whoosh", 0.04], [4.3, "notify", 0.05], [4.6, "8bit_coin", 0.04],
    [5.45, "whoosh", 0.04], [6.1, "pop", 0.05], [6.35, "pop", 0.05], [6.6, "pop", 0.05], [8.25, "whoosh", 0.04], [10.4, "blip", 0.035], [11.2, "blip", 0.035],
    [12.05, "whoosh", 0.04], [12.5, "click", 0.06], [13.6, "impact", 0.05], [14.6, "pop", 0.04], [16.1, "whoosh", 0.04], [16.9, "ding", 0.04], [18.0, "typing", 0.04],
    [19.1, "whoosh", 0.04], [21.0, "swish", 0.04], [21.7, "swish", 0.04], [23.0, "swish", 0.04], [23.6, "ding", 0.05], [24.2, "ding", 0.05],
    [25.3, "whoosh", 0.04], [26.6, "notify", 0.05], [27.6, "pop", 0.05], [28.2, "pop", 0.05], [28.5, "pop", 0.05],
    [28.85, "impact", 0.05], [31.4, "whoosh", 0.04], [33.3, "click", 0.07], [34.5, "whoosh", 0.04], [35.6, "riser", 0.03], [38.3, "pop", 0.05],
    [39.6, "whoosh", 0.04], [40.0, "notify", 0.05], [41.4, "8bit_coin", 0.045], [42.9, "notify", 0.05], [43.6, "impact", 0.05],
    [47.4, "whoosh", 0.04], [49.3, "pop", 0.05], [50.8, "pop", 0.05], [51.7, "pop", 0.05], [52.5, "blip", 0.04], [53.4, "ding", 0.05],
    [55.0, "whoosh", 0.04], [58.8, "click", 0.07], [59.9, "notify", 0.05], [61.0, "whoosh", 0.04], [62.6, "8bit_coin", 0.04], [63.4, "8bit_coin", 0.04], [64.2, "8bit_coin", 0.04],
    [64.95, "impact", 0.05], [68.25, "whoosh", 0.04], [69.35, "whoosh", 0.04], [70.4, "click", 0.07], [71.7, "whoosh", 0.04], [72.1, "click", 0.07], [D.duration + 0.05, "8bit_levelup", 0.06],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {SEGS.map((sg, i) => (
        <Sequence key={i} from={f(NA(sg))} durationInFrames={Math.max(1, f(NB(sg)) - f(NA(sg)))}>
          {sg.k === "face" ? <FaceShot s={sg} idx={i} /> : <ScreenShot s={sg} idx={i} />}
        </Sequence>
      ))}
      <Captions />
      <Flash />
      <Sequence from={f(D.duration)} durationInFrames={f(OUTRO) + 2}><Outro /></Sequence>
      <Audio src={staticFile(BASE)} />
      <Music src="r/r38_music.mp3" total={END} base={0.06} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([tt, n, v], i) => <Sfx key={i} at={tt >= D.duration ? tt : M(tt)} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
