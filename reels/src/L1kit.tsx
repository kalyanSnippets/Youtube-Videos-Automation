import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { INTER, MONO } from "./lib";
import { ICONS } from "./l1icons";

/* Building blocks for the long-form "AI Agents Explained" edit: dark charcoal canvas, orange/gold accent,
   bold all-caps callouts, browser frames, chips, photo pop-ins. Times passed to these are absolute frames. */
export const BG = "#0D0E11", PANEL = "#16181D", LINE = "#2A2D35", INK = "#F4F1EA", MUTED = "#9096A0";
export const OR = "#F28C28", GOLD = "#F5B83D", RED = "#FF5A5F", GREEN = "#3DD68C", BLUE = "#4C8DFF";
export const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const backE = Easing.out(Easing.back(1.7));
const outE = Easing.bezier(0.16, 1, 0.3, 1);
export const pop = (f: number, at: number, d = 9) => interpolate(f - at, [0, d], [0, 1], { ...cl, easing: backE });
export const ein = (f: number, at: number, d = 14) => interpolate(f - at, [0, d], [0, 1], { ...cl, easing: outE });
export const B = (p: string) => staticFile(`b/l1/${p}`);
export const CAPS: React.CSSProperties = { fontFamily: INTER, fontWeight: 900, textTransform: "uppercase", letterSpacing: -1 };

export const Canvas: React.FC<{ glow?: string }> = ({ glow = OR }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 55% 60% at ${30 + Math.sin(f / 160) * 6}% 25%, ${glow}26 0%, transparent 70%), radial-gradient(ellipse 50% 50% at 85% 95%, #F5B83D14 0%, transparent 70%)` }} />
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(${LINE} 1.4px, transparent 1.4px)`, backgroundSize: "36px 36px", backgroundPosition: `${(f * 0.3) % 36}px 0px`, opacity: 0.55 }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 60%, rgba(0,0,0,0.55) 100%)" }} />
    </AbsoluteFill>
  );
};

/* appear at `at`, optional exit at `until` */
export const Pop: React.FC<{ at: number; until?: number; x: number; y: number; w?: number; from?: "up" | "left" | "right" | "scale" | "down"; children: React.ReactNode; style?: React.CSSProperties; rot?: number }> = ({ at, until, x, y, w, from = "up", children, style, rot = 0 }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const p = pop(f, at);
  const o = until ? interpolate(f, [until - 6, until], [1, 0], cl) : 1;
  const tr = from === "scale" ? `scale(${p})` : from === "left" ? `translateX(${(1 - p) * -120}px)` : from === "right" ? `translateX(${(1 - p) * 120}px)` : from === "down" ? `translateY(${(1 - p) * -80}px)` : `translateY(${(1 - p) * 80}px)`;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: Math.min(1, p * 1.6) * o, transform: `${tr} rotate(${rot}deg)`, transformOrigin: "50% 50%", ...style }}>{children}</div>;
};

export const Callout: React.FC<{ at: number; until?: number; x: number; y: number; size?: number; lines: (string | [string, string])[]; align?: "left" | "center"; w?: number }> = ({ at, until, x, y, size = 92, lines, align = "left", w }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const o = until ? interpolate(f, [until - 5, until], [1, 0], cl) : 1;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, opacity: o }}>
      {lines.map((l, i) => {
        const p = ein(f, at + i * 4, 12);
        const [txt, col] = typeof l === "string" ? [l, INK] : l;
        const hi = col === "hi";
        return (
          <div key={i} style={{ ...CAPS, fontSize: size, lineHeight: 1.02, color: hi ? BG : col, clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`, transform: `translateY(${(1 - p) * 20}px)` }}>
            <span style={hi ? { background: OR, padding: "0 16px", boxDecorationBreak: "clone" } : {}}>{txt}</span>
          </div>
        );
      })}
    </div>
  );
};

export const Chip: React.FC<{ at: number; children: React.ReactNode; color?: string; bg?: string; size?: number; icon?: string }> = ({ at, children, color = INK, bg = PANEL, size = 34, icon }) => {
  const f = useCurrentFrame();
  const p = pop(f, at);
  if (f < at) return <div style={{ visibility: "hidden", fontSize: size, padding: "12px 22px" }}>{icon}{children}</div>;
  return (
    <div style={{ transform: `scale(${p})`, opacity: Math.min(1, p * 2), background: bg, color, border: `2px solid ${bg === PANEL ? LINE : bg}`, borderRadius: 999, padding: "12px 24px", fontFamily: INTER, fontWeight: 800, fontSize: size, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 12, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
      {icon && <span>{icon}</span>}
      {children}
    </div>
  );
};

export const Flow: React.FC<{ x: number; y: number; w?: number; gap?: number; wrap?: boolean; children: React.ReactNode; dir?: "row" | "column" }> = ({ x, y, w, gap = 16, children, dir = "row", wrap = true }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, display: "flex", flexDirection: dir, flexWrap: wrap ? "wrap" : "nowrap", gap, alignItems: dir === "row" ? "center" : "flex-start" }}>{children}</div>
);

export const Icon: React.FC<{ name: string; size?: number; color?: string }> = ({ name, size = 48, color = INK }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} style={{ display: "block" }}><path d={ICONS[name]} fill={color} /></svg>
);

/* a browser window showing a real page screenshot; zoom/pan over time */
export const Browser: React.FC<{ at: number; x: number; y: number; w: number; src: string; url: string; h?: number; zoom?: [number, number]; pan?: [number, number]; until?: number; children?: React.ReactNode; tilt?: number }> = ({ at, x, y, w, src, url, h, zoom = [1, 1.06], pan = [0, 0], until, children, tilt = 0 }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const p = pop(f, at, 12);
  const o = until ? interpolate(f, [until - 6, until], [1, 0], cl) : 1;
  const t = interpolate(f, [at, at + 150], [0, 1], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const z = zoom[0] + (zoom[1] - zoom[0]) * t;
  const hh = h ?? (w * 900) / 1440;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: Math.min(1, p * 1.5) * o, transform: `perspective(1600px) translateY(${(1 - p) * 90}px) rotateY(${tilt}deg) scale(${0.9 + p * 0.1})`, borderRadius: 18, overflow: "hidden", border: `3px solid ${OR}`, boxShadow: `0 30px 80px rgba(0,0,0,0.6), 0 0 40px ${OR}40`, background: "#fff" }}>
      <div style={{ height: 46, background: "#1d1f24", display: "flex", alignItems: "center", gap: 9, padding: "0 16px" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}
        <div style={{ marginLeft: 14, flex: 1, height: 28, borderRadius: 8, background: "#2c2f36", color: "#c9ced6", fontFamily: INTER, fontWeight: 600, fontSize: 17, display: "flex", alignItems: "center", padding: "0 14px" }}>🔒 {url}</div>
      </div>
      <div style={{ position: "relative", width: w, height: hh, overflow: "hidden" }}>
        <Img src={B(src)} style={{ position: "absolute", width: w, left: 0, top: -pan[1] * t, transform: `scale(${z}) translateX(${-pan[0] * t}px)`, transformOrigin: "50% 0%" }} />
        {children}
      </div>
    </div>
  );
};

export const DateBadge: React.FC<{ at: number; x: number; y: number; top: string; big: string; color?: string }> = ({ at, x, y, top, big, color = OR }) => (
  <Pop at={at} x={x} y={y} from="scale" rot={-3}>
    <div style={{ background: color, color: BG, borderRadius: 18, padding: "14px 26px", boxShadow: "0 16px 40px rgba(0,0,0,0.5)" }}>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, letterSpacing: 2, opacity: 0.8 }}>{top}</div>
      <div style={{ ...CAPS, fontSize: 54, lineHeight: 1 }}>{big}</div>
    </div>
  </Pop>
);

/* the speaker's cut-out photo bouncing in from an edge */
export const Photo: React.FC<{ at: number; until: number; src: string; side?: "left" | "right"; h?: number; x?: number; label?: string }> = ({ at, until, src, side = "right", h = 620, x, label }) => {
  const f = useCurrentFrame();
  if (f < at || f > until) return null;
  const p = pop(f, at, 10);
  const o = interpolate(f, [until - 6, until], [1, 0], cl);
  const xx = x ?? (side === "right" ? 1920 - h * 0.72 : -20);
  return (
    <div style={{ position: "absolute", left: xx, top: 1080 - h + (1 - p) * h * 0.8, height: h, opacity: o, transform: `rotate(${side === "right" ? -4 : 4}deg)`, transformOrigin: "50% 100%" }}>
      <Img src={B(src)} style={{ height: h, filter: "drop-shadow(0 0 0 #fff) drop-shadow(6px 0 0 #fff) drop-shadow(-6px 0 0 #fff) drop-shadow(0 -6px 0 #fff) drop-shadow(0 20px 40px rgba(0,0,0,0.6))" }} />
      {label && <div style={{ position: "absolute", top: 40, [side === "right" ? "right" : "left"]: h * 0.55, ...CAPS, fontSize: 58, color: BG, background: GOLD, padding: "6px 22px", borderRadius: 14, transform: `rotate(${side === "right" ? -6 : 6}deg) scale(${pop(f, at + 6)})`, whiteSpace: "nowrap" }}>{label}</div>}
    </div>
  );
};

export const Card: React.FC<{ w?: number; children: React.ReactNode; style?: React.CSSProperties; accent?: string }> = ({ w, children, style, accent = LINE }) => (
  <div style={{ width: w, background: PANEL, border: `2px solid ${accent}`, borderRadius: 24, padding: 28, boxShadow: "0 24px 60px rgba(0,0,0,0.45)", fontFamily: INTER, color: INK, ...style }}>{children}</div>
);

export const Src: React.FC<{ at: number; children: React.ReactNode; x?: number; y?: number }> = ({ at, children, x = 70, y = 1020 }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, fontFamily: INTER, fontWeight: 600, fontSize: 20, color: MUTED, opacity: ein(f, at) }}>{children}</div>;
};

export const Mono: React.FC<{ children: React.ReactNode; color?: string; size?: number }> = ({ children, color = INK, size = 28 }) => <span style={{ fontFamily: MONO, fontWeight: 700, color, fontSize: size }}>{children}</span>;
