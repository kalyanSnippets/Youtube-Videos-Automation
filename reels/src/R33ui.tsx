import React from "react";
import { Easing, Img, interpolate, staticFile } from "remotion";
import { INTER, MONO, SERIF } from "./lib";
import { clamp } from "./split";

/* Reel 33 v2: 2D motion-graphics layer over the 3D table. Real bland.ai pricing page (screenshot 20 Dec 2026), real setup
   commands and real MCP tool names from docs.bland.ai. Call transcripts / task questions are marked "example". */
export const ORANGE = "#E0623A", GOLD = "#F4C27A", INK = "#1A1410", CREAM = "#FBF6F0", GREEN = "#2FBF71", RED = "#E5484D", WINE = "#4A1F1A";
const backE = Easing.out(Easing.back(1.5));
const outC = Easing.out(Easing.cubic);
export const pr = (t: number, a: number, d = 0.35, e: (x: number) => number = backE) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: e });
export const ln = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/* enter/exit wrapper: pops in with a small rise, fades out */
const Win: React.FC<{ t: number; a: number; b: number; x: number; y: number; w: number; h?: number; from?: "up" | "right" | "scale"; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, a, b, x, y, w, h, from = "up", children, style }) => {
  const p = pr(t, a, 0.45); const o = 1 - ln(t, b - 0.25, b); if (p <= 0 || o <= 0) return null;
  const tr = from === "right" ? `translateX(${(1 - p) * 120}px)` : from === "scale" ? `scale(${0.8 + 0.2 * p})` : `translateY(${(1 - p) * 60}px) scale(${0.94 + 0.06 * p})`;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: Math.min(1, p * 1.6) * o, transform: tr, transformOrigin: "50% 50%", ...style }}>{children}</div>;
};
const Dots: React.FC = () => <div style={{ display: "flex", gap: 9 }}>{["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <span key={c} style={{ width: 15, height: 15, borderRadius: 99, background: c }} />)}</div>;
const Term: React.FC<{ title: string; children: React.ReactNode; h?: number }> = ({ title, children, h }) => (
  <div style={{ background: "#16120F", borderRadius: 26, border: "1.5px solid rgba(255,200,160,0.16)", boxShadow: "0 30px 80px rgba(0,0,0,0.65), 0 0 60px rgba(224,98,58,0.12)", overflow: "hidden", height: h }}>
    <div style={{ height: 52, background: "#221B17", display: "flex", alignItems: "center", padding: "0 20px", gap: 18 }}><Dots /><span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 22, color: "#B8A89C" }}>{title}</span></div>
    <div style={{ padding: "22px 28px", fontFamily: MONO, fontSize: 27, color: "#F3E9E1", lineHeight: 1.55 }}>{children}</div>
  </div>
);
const Light: React.FC<{ children: React.ReactNode; pad?: number; style?: React.CSSProperties }> = ({ children, pad = 30, style }) => (
  <div style={{ background: CREAM, borderRadius: 30, padding: pad, boxShadow: "0 30px 80px rgba(0,0,0,0.6)", fontFamily: INTER, color: INK, ...style }}>{children}</div>
);
export const Cursor: React.FC<{ x: number; y: number; click?: number; t: number }> = ({ x, y, click = -9, t }) => {
  const r = ln(t, click, click + 0.45); const down = t >= click && t < click + 0.12;
  return (
    <>
      {r > 0 && r < 1 && <div style={{ position: "absolute", left: x - 40 * r, top: y - 40 * r, width: 80 * r, height: 80 * r, borderRadius: 99, border: `4px solid ${ORANGE}`, opacity: 1 - r }} />}
      <svg width="44" height="52" viewBox="0 0 22 26" style={{ position: "absolute", left: x - 4, top: y - 2, transform: `scale(${down ? 0.85 : 1})`, filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5))" }}>
        <path d="M2 1 L2 20 L7 15.5 L10.5 23 L13.5 21.6 L10 14.4 L17 14.2 Z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </>
  );
};
const Ex: React.FC<{ txt?: string }> = ({ txt = "example" }) => <span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 18, letterSpacing: 1, textTransform: "uppercase", color: "#8A7A6E", border: "1.5px solid #CDBFB2", borderRadius: 99, padding: "3px 12px" }}>{txt}</span>;
const Spin: React.FC<{ t: number; c?: string }> = ({ t, c = ORANGE }) => <span style={{ display: "inline-block", width: 24, height: 24, border: `4px solid ${c}33`, borderTopColor: c, borderRadius: 99, transform: `rotate(${t * 540}deg)`, verticalAlign: -3 }} />;

/* 1 · 4.46–8.44 you type, then wait */
export const WaitWin: React.FC<{ t: number }> = ({ t }) => {
  const away = Math.max(0, (t - 6.1)) ** 1.7 * 120;
  return (
    <Win t={t} a={4.55} b={8.45} x={470} y={270} w={570} from="right">
      <Term title="claude · ~/my-app">
        <div><span style={{ color: ORANGE }}>❯</span> refactor the checkout flow</div>
        <div style={{ color: "#C9B8AA" }}>{t < 6.0 ? <>✻ Working… <Spin t={t} /></> : "✻ Done with step 1."}</div>
        {t >= 6.0 && <div style={{ color: GOLD }}>? Which payment provider should I keep?</div>}
        {t >= 6.2 && <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ background: "#3A2A1F", color: GOLD, borderRadius: 12, padding: "4px 14px", fontFamily: INTER, fontWeight: 700, fontSize: 24 }}>⏸ waiting for you</span>
          <span style={{ fontSize: 34, fontWeight: 700, color: "#fff" }}>{mmss(away)}</span>
        </div>}
      </Term>
    </Win>
  );
};

/* 2 · 11.08–13.54 real bland.ai pricing page with cursor + highlights */
export const Pricing: React.FC<{ t: number }> = ({ t }) => {
  const VW = 960, VH = 560;
  const z = interpolate(t, [11.9, 12.5], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const s = 0.667 + (1.45 - 0.667) * z; const fx = 720 + (310 - 720) * z, fy = 450 + (640 - 450) * z;
  const tx = Math.min(0, Math.max(VW - 1440 * s, VW / 2 - fx * s)), ty = Math.min(0, Math.max(VH - 900 * s, VH / 2 - fy * s));
  const box = (b: number[], at: number, c: string) => { const p = pr(t, at, 0.3); return p > 0 && <div style={{ position: "absolute", left: tx + (b[0] - 8) * s, top: ty + (b[1] - 6) * s, width: (b[2] + 16) * s * p, height: (b[3] + 12) * s, border: `5px solid ${c}`, borderRadius: 14, boxShadow: `0 0 30px ${c}88`, background: `${c}14` }} />; };
  const cx = interpolate(t, [12.3, 12.95], [820, tx + 310 * s], { ...clamp, easing: outC }), cy = interpolate(t, [12.3, 12.95], [560, ty + 729 * s], { ...clamp, easing: outC });
  return (
    <Win t={t} a={11.15} b={13.6} x={60} y={175} w={VW}>
      <div style={{ borderRadius: 24, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.65)", background: "#fff" }}>
        <div style={{ height: 56, background: "#ECE6E0", display: "flex", alignItems: "center", gap: 20, padding: "0 20px" }}><Dots />
          <div style={{ flex: 1, height: 36, background: "#fff", borderRadius: 10, display: "flex", alignItems: "center", padding: "0 16px", fontFamily: INTER, fontSize: 21, color: "#555" }}>🔒 bland.ai/pricing</div></div>
        <div style={{ position: "relative", width: VW, height: VH, overflow: "hidden" }}>
          <Img src={staticFile("b/r33/pricing.jpg")} style={{ position: "absolute", left: tx, top: ty, width: 1440 * s, height: 900 * s }} />
          {box([137, 630, 345, 52], 12.45, GREEN)}
          {box([137, 558, 158, 60], 12.75, ORANGE)}
          <Cursor t={t} x={cx} y={cy} click={13.1} />
        </div>
      </div>
      <div style={{ position: "absolute", right: 20, bottom: -48, fontFamily: INTER, fontSize: 20, color: "#A89888" }}>bland.ai/pricing · 20 Dec 2026</div>
    </Win>
  );
};

/* 3 · 13.54–18.36 call-flow diagram */
const Node: React.FC<{ t: number; at: number; label: string; sub: string; glow?: boolean; children: React.ReactNode; shake?: boolean }> = ({ t, at, label, sub, glow, children, shake }) => {
  const p = pr(t, at, 0.4);
  return (
    <div style={{ width: 200, textAlign: "center", opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 40}px) scale(${0.7 + 0.3 * p}) rotate(${shake ? Math.sin(t * 50) * 6 : 0}deg)` }}>
      <div style={{ width: 170, height: 170, margin: "0 auto", borderRadius: 40, background: CREAM, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: glow ? `0 0 0 6px ${ORANGE}, 0 0 60px ${ORANGE}` : "0 18px 40px rgba(0,0,0,0.5)" }}>{children}</div>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: "#fff", marginTop: 18 }}>{label}</div>
      <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 21, color: "#C9B8AA", marginTop: 4 }}>{sub}</div>
    </div>
  );
};
export const Flow: React.FC<{ t: number }> = ({ t }) => {
  const NX = [40, 285, 530, 775]; const flowOn = t > 15.0;
  return (
    <Win t={t} a={13.6} b={18.4} x={40} y={200} w={1000} h={720} from="scale">
      <div style={{ position: "absolute", inset: 0, borderRadius: 40, background: "rgba(22,18,15,0.88)", border: "1.5px solid rgba(255,200,160,0.15)", boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }} />
      <div style={{ position: "absolute", top: 50, left: 0, right: 0, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 60, color: "#fff" }}>
        <span style={{ color: ORANGE }}>Bland</span> = phone calls for AI
      </div>
      {/* connector lines + travelling dots */}
      {[0, 1, 2].map((i) => {
        const x0 = NX[i] + 185, x1 = NX[i + 1] + 15, p = pr(t, 14.0 + i * 0.4, 0.4, outC);
        return (
          <div key={i} style={{ position: "absolute", left: x0, top: 340, width: (x1 - x0) * p, height: 6, borderRadius: 9, background: flowOn ? `linear-gradient(90deg, ${ORANGE}, ${GOLD})` : "#5A4A40" }}>
            {flowOn && [0, 1].map((j) => { const q = ((t - 15) * 1.4 + j / 2 + i * 0.2) % 1; return <div key={j} style={{ position: "absolute", left: q * (x1 - x0) - 11, top: -8, width: 22, height: 22, borderRadius: 99, background: "#fff", boxShadow: `0 0 18px ${GOLD}` }} />; })}
          </div>
        );
      })}
      <div style={{ position: "absolute", top: 255, left: 0, right: 0, display: "flex" }}>
        {[
          <Node key="a" t={t} at={13.7} label="Claude Code" sub="your agent" glow={t > 17.7}><Img src={staticFile("b/r33/claude.svg")} style={{ width: 100, height: 100 }} /></Node>,
          <Node key="b" t={t} at={14.1} label="Bland MCP" sub="makes the call" glow={t > 13.7 && t < 15.2}><Img src={staticFile("b/r33/bland_word.png")} style={{ width: 140 }} /></Node>,
          <Node key="c" t={t} at={14.5} label="Phone network" sub="real phone line"><span style={{ fontSize: 90 }}>📶</span></Node>,
          <Node key="d" t={t} at={14.9} label="Your phone" sub="rings 📞" glow={t > 16.6 && t < 17.7} shake={t > 16.6 && t < 17.4}><span style={{ fontSize: 90 }}>📱</span></Node>,
        ].map((n, i) => <div key={i} style={{ position: "absolute", left: NX[i] - 15 }}>{n}</div>)}
      </div>
      <div style={{ position: "absolute", bottom: 50, left: 0, right: 0, textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#C9B8AA", opacity: pr(t, 15.6) }}>
        Connected to Claude Code through an <span style={{ color: GOLD }}>MCP server</span>
      </div>
    </Win>
  );
};

/* 4 · 21.62–23.6 sign-in popup  ·  23.8–26.24 MCP list */
export const OAuth: React.FC<{ t: number }> = ({ t }) => {
  const ok = t >= 22.45;
  const cx = interpolate(t, [21.75, 22.25], [960, 830], { ...clamp, easing: outC }), cy = interpolate(t, [21.75, 22.25], [470, 330], { ...clamp, easing: outC });
  return (
    <Win t={t} a={21.65} b={23.7} x={240} y={540} w={760} from="scale">
      <Light pad={0} style={{ overflow: "hidden" }}>
        <div style={{ height: 50, background: "#ECE6E0", display: "flex", alignItems: "center", gap: 16, padding: "0 18px" }}><Dots /><span style={{ fontSize: 20, color: "#666" }}>🔒 bland.ai · sign in</span></div>
        <div style={{ padding: "30px 36px", position: "relative", height: 330 }}>
          <Img src={staticFile("b/r33/bland_word.png")} style={{ width: 130 }} />
          {!ok ? <>
            <div style={{ fontWeight: 800, fontSize: 38, marginTop: 18 }}>Allow <span style={{ color: ORANGE }}>Claude Code</span> to use Bland?</div>
            <div style={{ fontSize: 24, color: "#6B5D53", marginTop: 8 }}>It can place calls for you. You approve each tool use.</div>
            <div style={{ display: "flex", gap: 18, marginTop: 30, justifyContent: "flex-end" }}>
              <span style={{ fontWeight: 700, fontSize: 26, padding: "14px 30px", borderRadius: 12, border: "2px solid #D8CCC2" }}>Cancel</span>
              <span style={{ fontWeight: 700, fontSize: 26, padding: "14px 40px", borderRadius: 12, background: WINE, color: "#fff" }}>Allow</span>
            </div>
          </> : <div style={{ marginTop: 40, fontWeight: 900, fontSize: 48, color: GREEN, transform: `scale(${0.7 + 0.3 * pr(t, 22.45)})`, transformOrigin: "left" }}>✓ Signed in</div>}
          {!ok && <Cursor t={t} x={cx} y={cy} click={22.3} />}
          <div style={{ position: "absolute", right: 24, bottom: 18 }}><Ex txt="illustration" /></div>
        </div>
      </Light>
    </Win>
  );
};
const TOOLS = ["create_call", "wait_for_call", "get_call_log", "stop_call", "list_voices", "+ more"];
export const McpList: React.FC<{ t: number }> = ({ t }) => {
  const on = t >= 25.35;
  return (
    <Win t={t} a={23.8} b={26.3} x={50} y={560} w={980}>
      <Term title="claude · /mcp">
        <div style={{ color: "#C9B8AA" }}>Manage MCP servers</div>
        <div style={{ marginTop: 10, background: "#2A211B", borderRadius: 12, padding: "10px 16px", display: "flex", justifyContent: "space-between", boxShadow: on ? `0 0 0 3px ${GREEN}55` : "none" }}>
          <span><span style={{ color: ORANGE }}>❯</span> 1. <b>bland</b></span>
          {on ? <span style={{ color: "#4ADE80", transform: `scale(${0.6 + 0.4 * pr(t, 25.35)})`, display: "inline-block" }}>✔ connected</span> : <span style={{ color: GOLD }}><Spin t={t} c={GOLD} /> connecting…</span>}
        </div>
        <div style={{ color: "#8C7C70", fontSize: 22, marginTop: 8 }}>https://api.bland.ai/v1/mcp</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
          {TOOLS.map((n, i) => { const p = pr(t, 25.55 + i * 0.1, 0.3); return p > 0 && <span key={n} style={{ transform: `scale(${p})`, background: "#3A2A1F", color: GOLD, borderRadius: 10, padding: "4px 14px", fontSize: 23 }}>{n}</span>; })}
        </div>
      </Term>
    </Win>
  );
};

/* 5 · 26.3–31.6 the prompt + MCP tool call */
export const PromptWin: React.FC<{ t: number }> = ({ t }) => {
  const s = "call my phone and say hi"; const n = Math.min(s.length, Math.floor(Math.max(0, t - 27.6) * 18));
  return (
    <Win t={t} a={26.35} b={31.65} x={50} y={150} w={980}>
      <Term title="claude · ~/my-app">
        <div><span style={{ color: ORANGE }}>❯</span> {s.slice(0, n)}{t < 29.2 && Math.floor(t * 3) % 2 ? <span style={{ background: "#F3E9E1" }}>&nbsp;</span> : null}</div>
        {t >= 29.3 && <div style={{ opacity: pr(t, 29.3) }}><span style={{ color: GREEN }}>●</span> <b>bland · create_call</b> <span style={{ color: "#8C7C70" }}>(MCP)</span></div>}
        {t >= 29.55 && <div style={{ color: "#C9B8AA", fontSize: 24, opacity: pr(t, 29.55) }}>&nbsp;&nbsp;phone_number: "+61 4•• ••• •••" · task: "say hi"</div>}
        {t >= 29.9 && <div style={{ color: GOLD, opacity: pr(t, 29.9) }}>&nbsp;&nbsp;⎿ {t < 31.7 ? <>Calling your phone… <Spin t={t} c={GOLD} /></> : "Call connected ✓"}</div>}
      </Term>
    </Win>
  );
};

/* 6 · 31.74–34.06 live call transcript */
const Bubble: React.FC<{ t: number; at: number; me?: boolean; children: React.ReactNode }> = ({ t, at, me, children }) => {
  const p = pr(t, at, 0.35); if (p <= 0) return null;
  return <div style={{ alignSelf: me ? "flex-end" : "flex-start", maxWidth: 400, transform: `scale(${0.6 + 0.4 * p})`, transformOrigin: me ? "right" : "left", opacity: p, background: me ? "#3B82F6" : CREAM, color: me ? "#fff" : INK, fontFamily: INTER, fontWeight: 700, fontSize: 27, borderRadius: 26, padding: "14px 22px", boxShadow: "0 10px 30px rgba(0,0,0,0.4)" }}>{children}</div>;
};
export const Transcript: React.FC<{ t: number }> = ({ t }) => (
  <Win t={t} a={31.8} b={34.1} x={540} y={250} w={500} from="right">
    <div style={{ background: "rgba(22,18,15,0.9)", borderRadius: 30, padding: 26, border: "1.5px solid rgba(255,200,160,0.18)", boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 28, color: "#fff" }}><span style={{ color: RED }}>●</span> Live call · {mmss(Math.max(0, t - 31.74))}</span><Ex />
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", height: 70, margin: "14px 0" }}>
        {Array.from({ length: 26 }).map((_, i) => <div key={i} style={{ flex: 1, borderRadius: 9, background: i % 3 ? ORANGE : GOLD, height: 12 + 50 * Math.abs(Math.sin(t * 9 + i * 0.7) * Math.sin(t * 3.3 + i)) }} />)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Bubble t={t} at={32.0}>👋 Hi Kalyan! It's Claude.</Bubble>
        <Bubble t={t} at={32.75} me>Wait… Claude?! 😂</Bubble>
        <Bubble t={t} at={33.4}>Calling from your terminal!</Bubble>
      </div>
    </div>
  </Win>
);

/* 7 · 34.06–37.58 kinetic words */
export const Kinetic: React.FC<{ t: number }> = ({ t }) => {
  const words: [number, string, string][] = [[34.1, "Honestly…", "#fff"], [35.0, "really", GOLD], [35.6, "interesting", ORANGE], [36.76, "Think about this 👇", "#fff"]];
  return (
    <>
      {words.map(([a, w, c], i) => {
        const nxt = i < 2 ? 36.7 : i === 2 ? 36.7 : 37.6; const p = pr(t, a, 0.35); const o = 1 - ln(t, nxt - 0.15, nxt); if (p <= 0 || o <= 0) return null;
        const y = i === 3 ? 520 : 330 + i * 130;
        return <div key={i} style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", opacity: o * Math.min(1, p * 1.5), transform: `scale(${1.6 - 0.6 * p}) rotate(${(1 - p) * (i % 2 ? 6 : -6)}deg)`, fontFamily: i === 1 || i === 2 ? SERIF : INTER, fontStyle: i === 1 || i === 2 ? "italic" : "normal", fontWeight: 900, fontSize: i === 2 ? 120 : 84, color: c, textShadow: "0 10px 40px rgba(0,0,0,0.8)" }}>{w}</div>;
      })}
    </>
  );
};

/* 8 · 37.58–44.14 on hold */
export const OnHold: React.FC<{ t: number }> = ({ t }) => {
  const secs = interpolate(t, [37.8, 43.9], [0, 2832], { ...clamp, easing: Easing.in(Easing.quad) });
  return (
    <Win t={t} a={37.65} b={44.2} x={520} y={230} w={520} from="right">
      <Light>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span style={{ fontWeight: 800, fontSize: 30 }}>📞 Internet provider</span><Ex /></div>
        <div style={{ marginTop: 14, fontWeight: 700, fontSize: 26, color: RED }}><span style={{ opacity: 0.4 + 0.6 * Math.abs(Math.sin(t * 4)) }}>●</span> On hold</div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 96, letterSpacing: -2 }}>{mmss(secs)}</div>
        <div style={{ display: "flex", gap: 5, alignItems: "flex-end", height: 54 }}>{Array.from({ length: 22 }).map((_, i) => <div key={i} style={{ flex: 1, borderRadius: 6, background: GOLD, height: 8 + 44 * Math.abs(Math.sin(t * 5 + i * 0.9)) }} />)}</div>
        <div style={{ fontSize: 22, color: "#8A7A6E", fontStyle: "italic", marginTop: 8, opacity: pr(t, 42.0) }}>♪ "Your call is important to us…"</div>
        {t >= 39.8 && <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 14, background: "#F1E6DA", borderRadius: 18, padding: "12px 16px", transform: `scale(${0.7 + 0.3 * pr(t, 39.8)})` }}>
          <Img src={staticFile("b/r33/claude.svg")} style={{ width: 44, height: 44 }} /><span style={{ fontWeight: 800, fontSize: 26 }}>Claude is waiting on the line</span></div>}
        {t >= 43.5 && <div style={{ marginTop: 14, background: GREEN, color: "#fff", borderRadius: 999, padding: "10px 20px", fontWeight: 800, fontSize: 26, textAlign: "center", transform: `scale(${0.6 + 0.4 * pr(t, 43.5)})` }}>✓ You don't have to</div>}
      </Light>
    </Win>
  );
};

/* 9 · 44.14–48.82 restaurant booking */
export const Booking: React.FC<{ t: number }> = ({ t }) => {
  const st = t < 46.1 ? "" : t < 46.7 ? "calling" : t < 47.75 ? "talking" : "done"; const sp = pr(t, 47.75, 0.3, Easing.out(Easing.back(2.2)));
  return (
    <Win t={t} a={44.2} b={48.85} x={520} y={250} w={520} from="right">
      <Light>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span style={{ fontWeight: 900, fontSize: 32 }}>🍝 Book a table</span><Ex /></div>
        {[["📅", "Tonight · 8:00 PM", 44.5], ["👥", "2 people", 44.8], ["📍", "Your favourite restaurant", 45.1]].map(([e, s, a]) => (
          <div key={s as string} style={{ marginTop: 14, fontWeight: 700, fontSize: 28, opacity: pr(t, a as number), transform: `translateX(${(1 - pr(t, a as number)) * 40}px)` }}>{e} {s}</div>))}
        <div style={{ marginTop: 22, height: 62, borderRadius: 16, background: st === "done" ? "#E3F6EC" : "#F1E6DA", display: "flex", alignItems: "center", padding: "0 18px", gap: 12, fontWeight: 800, fontSize: 25, color: st === "done" ? GREEN : INK }}>
          {st === "" && <span style={{ color: "#8A7A6E" }}>Waiting…</span>}
          {st === "calling" && <><Spin t={t} /> Claude is calling the restaurant…</>}
          {st === "talking" && <><span style={{ color: RED }}>●</span> On the call with the restaurant</>}
          {st === "done" && <>✓ Reservation made</>}
        </div>
        {sp > 0 && <div style={{ position: "absolute", right: 30, top: 150, transform: `rotate(-12deg) scale(${2.2 - 1.2 * sp})`, opacity: Math.min(1, sp * 2), border: `6px solid ${GREEN}`, color: GREEN, borderRadius: 16, padding: "6px 18px", fontWeight: 900, fontSize: 44, background: "rgba(251,246,240,0.85)" }}>CONFIRMED</div>}
      </Light>
    </Win>
  );
};

/* 10 · 48.82–59.4 stuck agent asks you */
export const Stuck: React.FC<{ t: number }> = ({ t }) => {
  const pct = Math.min(63, 63 * ln(t, 49.0, 52.6)); const stuck = t >= 53.1; const flash = stuck && Math.floor(t * 3) % 2 === 0;
  return (
    <Win t={t} a={48.9} b={59.45} x={520} y={220} w={520} from="right">
      <Light>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span style={{ fontWeight: 900, fontSize: 30 }}>🤖 Long task</span><Ex /></div>
        <div style={{ fontWeight: 700, fontSize: 25, color: "#6B5D53", marginTop: 6 }}>Migrate the payments code</div>
        <div style={{ marginTop: 16, height: 26, borderRadius: 99, background: "#EADFD3", overflow: "hidden" }}><div style={{ width: `${pct}%`, height: "100%", background: stuck ? GOLD : ORANGE }} /></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 24, marginTop: 6 }}><span>{Math.round(pct)}%</span><span style={{ color: stuck ? RED : "#8A7A6E" }}>{stuck ? "paused" : "working…"}</span></div>
        {t >= 50.9 && <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, fontSize: 25, opacity: pr(t, 50.9) }}>
          📞 Call me if you get stuck
          <span style={{ width: 70, height: 40, borderRadius: 99, background: t > 51.4 ? GREEN : "#CFC3B8", position: "relative" }}><span style={{ position: "absolute", top: 4, left: t > 51.4 ? 34 : 4, width: 32, height: 32, borderRadius: 99, background: "#fff" }} /></span></div>}
        {stuck && <div style={{ marginTop: 14, background: flash && t < 54.5 ? "#FDE7E3" : "#FFF3E6", border: `2px solid ${RED}55`, borderRadius: 16, padding: "10px 16px", fontWeight: 800, fontSize: 25, color: RED }}>⚠ Two ways to do this. Needs you.</div>}
        {t >= 54.6 && <div style={{ marginTop: 12, fontWeight: 700, fontSize: 25, opacity: pr(t, 54.6) }}><span style={{ textDecoration: "line-through", color: "#9A8A7E" }}>Guess and make mistakes</span> <span style={{ color: RED }}>✗</span></div>}
        {t >= 56.0 && <div style={{ marginTop: 12, background: INK, color: "#fff", borderRadius: 20, padding: "14px 18px", transform: `scale(${0.6 + 0.4 * pr(t, 56.0)})`, transformOrigin: "left" }}>
          <div style={{ fontSize: 20, color: GOLD, fontWeight: 700 }}>📞 Claude is calling you</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>"Keep the old API, or remove it?"</div></div>}
        {t >= 58.1 && <div style={{ marginTop: 12, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 44, color: ORANGE, transform: `scale(${0.6 + 0.4 * pr(t, 58.1)})` }}>so useful ✨</div>}
      </Light>
    </Win>
  );
};

/* FX: light streak on camera moves, warm dust, ring glow */
export const Streak: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const p = ln(t, at - 0.05, at + 0.45); if (p <= 0 || p >= 1) return null;
  return <div style={{ position: "absolute", top: -200, left: -600 + p * 2400, width: 260, height: 1600, transform: "rotate(18deg)", background: "linear-gradient(90deg, transparent, rgba(255,214,170,0.35), rgba(255,255,255,0.55), rgba(255,214,170,0.35), transparent)", filter: "blur(8px)", mixBlendMode: "screen" }} />;
};
const DUST = Array.from({ length: 34 }).map((_, i) => ({ x: (i * 397) % 1080, y: (i * 613) % 1100, s: 3 + (i % 4) * 2, v: 8 + (i % 5) * 6, ph: i * 1.7 }));
export const Dust: React.FC<{ t: number }> = ({ t }) => (
  <>{DUST.map((d, i) => <div key={i} style={{ position: "absolute", left: d.x + 20 * Math.sin(t * 0.5 + d.ph), top: ((d.y - t * d.v) % 1100 + 1100) % 1100, width: d.s, height: d.s, borderRadius: 99, background: GOLD, opacity: 0.25 + 0.25 * Math.sin(t * 2 + d.ph), boxShadow: `0 0 ${d.s * 3}px ${GOLD}` }} />)}</>
);
export const RingGlow: React.FC<{ t: number; on: boolean; x: number; y: number }> = ({ t, on, x, y }) => {
  if (!on) return null;
  return <>{[0, 1, 2].map((i) => { const q = (t * 1.3 + i / 3) % 1; return <div key={i} style={{ position: "absolute", left: x - 150 - 260 * q, top: y - 150 - 260 * q, width: 300 + 520 * q, height: 300 + 520 * q, borderRadius: 999, border: `5px solid ${ORANGE}`, opacity: (1 - q) * 0.7, boxShadow: `0 0 40px ${ORANGE}` }} />; })}</>;
};
