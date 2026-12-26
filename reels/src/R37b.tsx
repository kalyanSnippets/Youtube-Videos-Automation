import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r37b_words.json";
import face from "../public/r/r37b_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 37 v2: "Claude just killed LinkedIn". Same Blue Glass frame (graphics top, face bottom, glow word screens),
   but the story is told with realistic close-ups of the apps: Claude desktop (connectors, skills, chat), a LinkedIn
   phone feed, post composer, profile page, a content calendar and a comment thread. All names, posts and numbers in the
   mock-ups are our own illustrations (marked "illustration"), the profile is Kalyan's own.
   Times are written in seconds on the ORIGINAL 78.37 s cut and mapped with M() onto the tightened 76.8 s cut
   (three hesitations removed). */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r37b_aroll.mp4";
const OUTRO = 2.4;
const END = D.duration + OUTRO;
export const R37B_FRAMES = Math.ceil(END * FPS);
const CUTS: [number, number][] = [[18.33, 18.71], [47.08, 47.7], [56.04, 56.62]];
const M = (t: number) => { let s = 0; for (const [a, b] of CUTS) { if (t > b) s += b - a; else if (t > a) s += t - a; } return t - s; };

const BLUE = "#2F5BFF", DEEP = "#1638C9", NAVY = "#0B1E7A", INK = "#0E1430", MUTED = "#5B6787", LIME = "#D7FF3A", LAV = "#CFC8FF";
const GREEN = "#1FA35C", RED = "#E5484D", LI = "#0A66C2", CL = "#D97757", CLBG = "#FAF9F5";
const SERIF = "'Instrument Serif', serif";
const B = (n: string) => staticFile(`b/r37b/${n}`);
const backE = Easing.out(Easing.back(1.5));
const ease = Easing.inOut(Easing.cubic);
const pop = (frame: number, at: number, d = 8) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const fade = (frame: number, at: number, d = 6) => interpolate(frame - at, [0, d], [0, 1], clamp);
const typed = (frame: number, at: number, text: string, cps = 38) => text.slice(0, Math.max(0, Math.floor(((frame - at) / FPS) * cps)));
type BP = { a: number };
const T0 = (a: number) => (x: number) => f(M(x)) - f(M(a));

/* ---------- realistic building blocks ---------- */
const Ground: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden", background: "linear-gradient(170deg, #F4F7FF 0%, #DCE6FF 100%)" }}>
    <div style={{ position: "absolute", right: -260, top: -300, width: 900, height: 900, borderRadius: "50%", background: "radial-gradient(circle, rgba(91,140,255,0.32) 0%, rgba(91,140,255,0) 65%)" }} />
    <div style={{ position: "absolute", left: -300, bottom: -380, width: 800, height: 800, borderRadius: "50%", background: "radial-gradient(circle, rgba(207,200,255,0.5) 0%, rgba(207,200,255,0) 65%)" }} />
    {children}
  </div>
);
const Tag: React.FC<{ text?: string; dark?: boolean }> = ({ text = "illustration", dark }) => (
  <div style={{ position: "absolute", right: 22, top: 18, fontFamily: INTER, fontWeight: 600, fontSize: 18, color: dark ? "rgba(255,255,255,0.7)" : "rgba(14,20,48,0.45)", zIndex: 40 }}>{text}</div>
);
const Win: React.FC<{ x: number; y: number; w: number; h: number; at?: number; title?: string; url?: string; bg?: string; children?: React.ReactNode }> = ({ x, y, w, h, at = 0, title, url, bg = "#fff", children }) => {
  const frame = useCurrentFrame(); const p = interpolate(frame - at, [0, 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: "absolute", left: x, top: y + (1 - p) * 50, width: w, height: h, borderRadius: 20, overflow: "hidden", background: bg, opacity: frame < at ? 0 : p,
      transform: `scale(${0.96 + 0.04 * p})`, boxShadow: "0 40px 90px rgba(20,40,120,0.28), 0 0 0 1px rgba(14,20,48,0.08)" }}>
      <div style={{ height: 52, background: url ? "#EEF0F4" : "#F3F2EE", display: "flex", alignItems: "center", gap: 10, padding: "0 20px", borderBottom: "1px solid rgba(0,0,0,0.07)" }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <span key={c} style={{ width: 15, height: 15, borderRadius: "50%", background: c }} />)}
        {url ? <span style={{ marginLeft: 18, flex: 1, height: 32, borderRadius: 9, background: "#fff", fontFamily: INTER, fontSize: 19, color: "#5f6368", display: "flex", alignItems: "center", paddingLeft: 14 }}>🔒 {url}</span>
          : <span style={{ flex: 1, textAlign: "center", fontFamily: INTER, fontWeight: 600, fontSize: 20, color: "#6b6b6b", marginRight: 60 }}>{title}</span>}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 52, bottom: 0, overflow: "hidden" }}>{children}</div>
    </div>
  );
};
/* phone close-up, runs off the bottom of the graphics area like a hand-held crop */
const Phone: React.FC<{ x: number; y: number; w?: number; at?: number; children?: React.ReactNode; tilt?: number }> = ({ x, y, w = 600, at = 0, children, tilt = 0 }) => {
  const frame = useCurrentFrame(); const p = interpolate(frame - at, [0, 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: "absolute", left: x, top: y + (1 - p) * 120, width: w, height: 1200, borderRadius: 84, background: "#111", padding: 16, boxSizing: "border-box", opacity: frame < at ? 0 : p,
      boxShadow: "0 50px 100px rgba(20,40,120,0.35)", transform: `rotate(${tilt}deg)` }}>
      <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 70, overflow: "hidden", background: "#F4F2EE" }}>
        <div style={{ height: 64, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 44px", fontFamily: INTER, fontWeight: 700, fontSize: 24, color: "#000", background: "#fff" }}>
          <span>9:41</span><span style={{ width: 150, height: 40, borderRadius: 20, background: "#000" }} /><span style={{ letterSpacing: 2 }}>▮▮▮ ▭</span>
        </div>
        {children}
      </div>
    </div>
  );
};
const Av: React.FC<{ s: number; ini?: string; c?: string; me?: boolean; ring?: boolean }> = ({ s, ini = "", c = "#7A8BB8", me, ring }) => (
  <div style={{ width: s, height: s, borderRadius: "50%", overflow: "hidden", flexShrink: 0, background: c, display: "flex", alignItems: "center", justifyContent: "center",
    color: "#fff", fontFamily: INTER, fontWeight: 700, fontSize: s * 0.38, border: ring ? `${Math.max(3, s / 30)}px solid #fff` : undefined, boxShadow: ring ? "0 6px 20px rgba(0,0,0,0.15)" : undefined }}>
    {me ? <Img src={B("avatar.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : ini}
  </div>
);
const Cursor: React.FC<{ keys: [number, number, number][]; clickAt?: number[] }> = ({ keys, clickAt = [] }) => {
  const frame = useCurrentFrame();
  if (frame < keys[0][0]) return null;
  const ts = keys.map((k) => k[0]); const two = ts.length > 1;
  const x = two ? interpolate(frame, ts, keys.map((k) => k[1]), { ...clamp, easing: ease }) : keys[0][1];
  const y = two ? interpolate(frame, ts, keys.map((k) => k[2]), { ...clamp, easing: ease }) : keys[0][2];
  const press = clickAt.some((t) => frame >= t && frame < t + 5) ? 0.85 : 1;
  return (
    <div style={{ position: "absolute", left: x, top: y, zIndex: 50 }}>
      {clickAt.map((t, i) => frame >= t && frame < t + 14 ? <div key={i} style={{ position: "absolute", left: -32, top: -32, width: 64, height: 64, borderRadius: "50%", background: "rgba(47,91,255,0.25)", border: "3px solid rgba(47,91,255,0.7)", opacity: 1 - (frame - t) / 14, transform: `scale(${0.4 + (frame - t) / 10})` }} /> : null)}
      <svg width="44" height="50" viewBox="0 0 24 28" style={{ transform: `scale(${press})`, transformOrigin: "0 0", filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.3))" }}><path d="M2 2 L2 22 L8 17 L12 26 L15.5 24.5 L11.5 15.8 L19 15.5 Z" fill="#111" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" /></svg>
    </div>
  );
};
/* a finger tap for phone screens */
const Tap: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const frame = useCurrentFrame(); const k = frame - at;
  if (k < -8 || k > 16) return null;
  const s = k < 0 ? 1 : interpolate(k, [0, 14], [0.5, 1.6], clamp);
  return <div style={{ position: "absolute", left: x - 45, top: y - 45, width: 90, height: 90, borderRadius: "50%", background: "rgba(255,255,255,0.55)", border: "4px solid rgba(47,91,255,0.75)", transform: `scale(${s})`, opacity: k < 0 ? (k + 8) / 8 : 1 - k / 16, zIndex: 50 }} />;
};
const Toggle: React.FC<{ on: number; s?: number }> = ({ on, s = 1 }) => (
  <div style={{ width: 92 * s, height: 54 * s, borderRadius: 27 * s, background: on > 0.5 ? "#34C759" : "#D5D8E0", position: "relative", flexShrink: 0 }}>
    <div style={{ position: "absolute", top: 4 * s, left: 4 * s + on * 38 * s, width: 46 * s, height: 46 * s, borderRadius: "50%", background: "#fff", boxShadow: "0 3px 8px rgba(0,0,0,0.2)" }} />
  </div>
);
const Spin: React.FC<{ s?: number; c?: string }> = ({ s = 30, c = CL }) => {
  const frame = useCurrentFrame();
  return <div style={{ width: s, height: s, borderRadius: "50%", border: `${s / 7}px solid ${c}33`, borderTopColor: c, transform: `rotate(${frame * 18}deg)`, flexShrink: 0 }} />;
};
const Tick: React.FC<{ s?: number; c?: string }> = ({ s = 34, c = GREEN }) => (
  <div style={{ width: s, height: s, borderRadius: "50%", background: c, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: s * 0.62, fontWeight: 900, flexShrink: 0 }}>✓</div>
);
const Pill: React.FC<{ at: number; x: number; y: number; bg: string; color?: string; children: React.ReactNode; size?: number }> = ({ at, x, y, bg, color = "#fff", children, size = 34 }) => {
  const frame = useCurrentFrame(); const p = pop(frame, at, 9);
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, transform: `scale(${0.5 + 0.5 * p}) rotate(${(1 - p) * -6}deg)`, opacity: p, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, padding: "14px 26px", borderRadius: 999, boxShadow: "0 16px 40px rgba(14,20,48,0.25)", whiteSpace: "nowrap", zIndex: 45 }}>{children}</div>;
};
const LIlogo: React.FC<{ s?: number }> = ({ s = 44 }) => <Img src={B("linkedin.svg")} style={{ width: s, height: s }} />;
const CMark: React.FC<{ s?: number }> = ({ s = 40 }) => <Img src={B("claude.svg")} style={{ width: s, height: s }} />;

/* LinkedIn app pieces (our own approximations for the demo) */
const LITop: React.FC = () => (
  <div style={{ height: 92, background: "#fff", display: "flex", alignItems: "center", gap: 20, padding: "0 30px", borderBottom: "1px solid #e6e6e6" }}>
    <Av s={56} me />
    <div style={{ flex: 1, height: 56, borderRadius: 10, background: "#EEF3F8", fontFamily: INTER, fontSize: 26, color: "#666", display: "flex", alignItems: "center", paddingLeft: 20 }}>🔍 Search</div>
    <div style={{ fontSize: 34 }}>💬</div>
  </div>
);
const Post: React.FC<{ name: string; sub: string; text: string; ini?: string; c?: string; me?: boolean; react?: string; img?: string }> = ({ name, sub, text, ini, c, me, react = "👍❤️ 37 · 4 comments", img }) => (
  <div style={{ background: "#fff", marginTop: 14, padding: "26px 30px 18px" }}>
    <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
      <Av s={84} ini={ini} c={c} me={me} />
      <div style={{ fontFamily: INTER }}>
        <div style={{ fontWeight: 700, fontSize: 28, color: "#000" }}>{name} <span style={{ fontWeight: 400, color: "#666", fontSize: 24 }}>• 1st</span></div>
        <div style={{ fontSize: 22, color: "#666", marginTop: 2 }}>{sub}</div>
        <div style={{ fontSize: 20, color: "#888", marginTop: 2 }}>1d • 🌐</div>
      </div>
    </div>
    <div style={{ fontFamily: INTER, fontSize: 28, lineHeight: 1.38, color: "#1d1d1d", marginTop: 18, whiteSpace: "pre-line" }}>{text}</div>
    {img && <div style={{ height: 260, marginTop: 16, borderRadius: 6, background: img }} />}
    <div style={{ fontFamily: INTER, fontSize: 22, color: "#666", marginTop: 14 }}>{react}</div>
    <div style={{ display: "flex", justifyContent: "space-around", borderTop: "1px solid #eee", marginTop: 12, paddingTop: 14, fontFamily: INTER, fontWeight: 600, fontSize: 24, color: "#555" }}>
      <span>👍 Like</span><span>💬 Comment</span><span>🔁 Repost</span><span>➤ Send</span>
    </div>
  </div>
);
/* Claude desktop app chat */
const ClaudeWin: React.FC<{ x?: number; y?: number; w?: number; h?: number; at?: number; title?: string; children?: React.ReactNode; input?: string }> = ({ x = 40, y = 50, w = 1000, h = 830, at = 0, title = "Claude", children, input = "Reply to Claude…" }) => (
  <Win x={x} y={y} w={w} h={h} at={at} title={title} bg={CLBG}>
    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 74, background: "#F0EEE6", borderRight: "1px solid #E4E1D6", display: "flex", flexDirection: "column", alignItems: "center", gap: 26, paddingTop: 22 }}>
      <CMark s={38} /><span style={{ width: 34, height: 34, borderRadius: 10, background: "#E2DFD3" }} /><span style={{ width: 34, height: 34, borderRadius: 10, background: "#E2DFD3" }} />
    </div>
    <div style={{ position: "absolute", left: 74, right: 0, top: 0, bottom: 110, padding: "28px 44px", overflow: "hidden" }}>{children}</div>
    <div style={{ position: "absolute", left: 110, right: 36, bottom: 24, height: 72, borderRadius: 20, background: "#fff", border: "1px solid #E0DDD2", boxShadow: "0 4px 14px rgba(0,0,0,0.05)", display: "flex", alignItems: "center", padding: "0 14px 0 26px" }}>
      <span style={{ flex: 1, fontFamily: INTER, fontSize: 24, color: "#9b978c" }}>{input}</span>
      <span style={{ width: 46, height: 46, borderRadius: 12, background: CL, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 900 }}>↑</span>
    </div>
  </Win>
);
const UserMsg: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 22 }}>
    <div style={{ maxWidth: 680, background: "#F0EEE6", borderRadius: 22, padding: "18px 26px", fontFamily: INTER, fontSize: 28, lineHeight: 1.35, color: "#1f1e1d", minHeight: 38 }}>{text}</div>
  </div>
);
const SkillRun: React.FC<{ at: number; name: string; done: number; children?: React.ReactNode }> = ({ at, name, done, children }) => {
  const frame = useCurrentFrame(); const p = pop(frame, at, 8);
  if (frame < at) return null;
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * 20}px)`, background: "#fff", border: "1px solid #E6E2D6", borderRadius: 16, padding: "14px 20px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: INTER, fontSize: 24, color: "#4d4a44" }}>
        {frame >= done ? <Tick s={30} /> : <Spin s={28} />}<span>Using skill</span><span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, color: "#1f1e1d", background: "#F3EFE6", padding: "3px 10px", borderRadius: 8 }}>{name}</span>
      </div>
      {children}
    </div>
  );
};

/* ---------- beats (times = original cut seconds) ---------- */
const FEED = (
  <>
    <Post name="Ananya Rao" sub="Product Manager | Ex-startup" ini="AR" c="#C77B54" text={"Excited to share that I've started a new position as Senior PM! 🎉\nGrateful for everyone who helped."} react="👍👏 312 · 48 comments" />
    <Post name="Vikram Shah" sub="Founder | Building in public" ini="VS" c="#5A7BC4" text={"10 lessons I learned from failing my first startup.\nA thread 🧵"} img="linear-gradient(135deg,#1d3b8b,#6d8de8)" />
    <Post name="Meera Iyer" sub="Data Analyst" ini="MI" c="#5FA37E" text="Agree? 👇" />
  </>
);
const Hook: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const scroll = interpolate(frame, [0, T(3.5)], [0, -260], clamp);
  const bn = interpolate(frame - T(0.45), [0, 9], [0, 1], { ...clamp, easing: backE });
  const tap = frame >= T(2.8) && frame < T(2.8) + 5 ? 0.96 : 1;
  return (
    <Ground>
      <Phone x={240} y={40} tilt={-2}>
        <LITop />
        <div style={{ transform: `translateY(${scroll}px)`, filter: frame > T(0.45) ? `blur(${Math.min(3, (frame - T(0.45)) / 4)}px)` : undefined }}>{FEED}</div>
        <div style={{ position: "absolute", left: 22, right: 22, top: 74 + (1 - bn) * -200, borderRadius: 34, background: "rgba(245,245,247,0.96)", boxShadow: "0 20px 50px rgba(0,0,0,0.25)", padding: "22px 26px", display: "flex", gap: 20, alignItems: "center", transform: `scale(${tap})` }}>
          <div style={{ width: 80, height: 80, borderRadius: 20, background: "#F4EDE6", display: "flex", alignItems: "center", justifyContent: "center" }}><CMark s={56} /></div>
          <div style={{ flex: 1, fontFamily: INTER }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#666" }}><b style={{ color: "#000" }}>Claude</b><span>now</span></div>
            <div style={{ fontSize: 27, color: "#111", marginTop: 4, fontWeight: 600 }}>Your LinkedIn system is ready ✓</div>
            <div style={{ fontSize: 23, color: "#555", marginTop: 2 }}>11 skills installed · tap to open</div>
          </div>
        </div>
        <Tap x={290} y={150} at={T(2.8)} />
      </Phone>
      <Pill at={T(1.9)} x={60} y={700} bg={INK}>“sounds dramatic…”</Pill>
      <Tag />
    </Ground>
  );
};
const Connect: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const clicked = frame >= T(4.6); const done = frame >= T(5.3);
  const rows: [string, React.ReactNode, boolean][] = [
    ["Google Drive", <div style={{ width: 54, height: 54, borderRadius: 12, background: "linear-gradient(135deg,#1FA463,#FFD04B,#4688F4)" }} />, true],
    ["Gmail", <div style={{ width: 54, height: 54, borderRadius: 12, background: "#fff", border: "1px solid #ddd", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 900, fontSize: 30, color: "#EA4335" }}>M</div>, true],
    ["LinkedIn", <LIlogo s={54} />, false],
  ];
  const build = frame >= T(5.6);
  return (
    <Ground>
      <Win x={40} y={50} w={1000} h={830} title="Claude — Settings" bg={CLBG}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 250, background: "#F0EEE6", padding: "30px 20px", boxSizing: "border-box", fontFamily: INTER, fontSize: 25, color: "#5d5a52" }}>
          {["General", "Profile", "Connectors", "Skills", "Privacy"].map((n) => <div key={n} style={{ padding: "14px 18px", borderRadius: 12, marginBottom: 6, background: n === "Connectors" ? "#E2DECF" : "transparent", color: n === "Connectors" ? "#1f1e1d" : undefined, fontWeight: n === "Connectors" ? 700 : 500 }}>{n}</div>)}
        </div>
        <div style={{ position: "absolute", left: 290, right: 40, top: 34 }}>
          <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 40, color: "#1f1e1d" }}>Connectors</div>
          <div style={{ fontFamily: INTER, fontSize: 23, color: "#7b776d", marginTop: 6 }}>Let Claude work with your apps</div>
          {rows.map(([n, ic, on], i) => {
            const li = n === "LinkedIn";
            return (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 20, padding: "22px 24px", marginTop: 18, background: "#fff", borderRadius: 18, border: li ? `2px solid ${clicked ? GREEN : LI}` : "1px solid #E6E2D6", boxShadow: li ? "0 12px 30px rgba(10,102,194,0.15)" : undefined }}>
                {ic}
                <div style={{ flex: 1, fontFamily: INTER, fontWeight: 700, fontSize: 30, color: "#1f1e1d" }}>{n}</div>
                {on || (li && done) ? <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: INTER, fontWeight: 700, fontSize: 24, color: GREEN }}><Tick s={30} />Connected</div>
                  : li && clicked ? <Spin s={36} c={LI} />
                    : <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 25, color: "#fff", background: LI, padding: "12px 28px", borderRadius: 999 }}>Connect</div>}
              </div>
            );
          })}
          {build && (
            <div style={{ marginTop: 30, background: "#fff", borderRadius: 18, border: "1px solid #E6E2D6", padding: "22px 26px", opacity: fade(frame, T(5.6)) }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: INTER, fontWeight: 600, fontSize: 26, color: "#1f1e1d" }}><CMark s={34} />Building your LinkedIn system…</div>
              <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
                {["✍️ Writing", "👤 Profile", "🗓️ Planning", "💬 Conversation", "✅ Quality"].map((c, i) => {
                  const at = T(6.0 + i * 0.32); const p = pop(frame, at, 8);
                  return <span key={c} style={{ fontFamily: INTER, fontWeight: 700, fontSize: 23, background: "#F3EFE6", padding: "10px 16px", borderRadius: 12, opacity: frame < at ? 0 : p, transform: `scale(${0.6 + 0.4 * p})` }}>{c}</span>;
                })}
              </div>
              <div style={{ height: 10, borderRadius: 5, background: "#EEE9DD", marginTop: 18, overflow: "hidden" }}><div style={{ height: "100%", width: `${interpolate(frame, [T(5.7), T(7.6)], [0, 100], clamp)}%`, background: CL }} /></div>
            </div>
          )}
        </div>
      </Win>
      <Cursor keys={[[T(3.7), 700, 820], [T(4.5), 900, 520]]} clickAt={[T(4.6)]} />
      <Tag />
    </Ground>
  );
};
const SKILLS: [string, string][] = [
  ["post-writer", "drafts the post"], ["hook-generator", "first line options"], ["humanizer", "makes it sound like you"],
  ["profile-optimizer", "headline + about"], ["content-planner", "what to post"], ["post-scheduler", "when to post"],
  ["engagement-finder", "who to engage with"], ["comment-writer", "comment drafts"], ["reply-assistant", "reply drafts"],
  ["post-reviewer", "final check"], ["ai-checker", "sounds human?"],
];
const Skills: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const onAt = (i: number) => T(9.75 + i * 0.24);
  const n = SKILLS.filter((_, i) => frame >= onAt(i) + 4).length;
  return (
    <Ground>
      <Win x={40} y={40} w={1000} h={850} title="Claude — Skills" bg={CLBG}>
        <div style={{ position: "absolute", left: 40, right: 40, top: 26, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 40, color: "#1f1e1d" }}>Skills</span>
          <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 34, color: n === 11 ? GREEN : "#7b776d", transform: `scale(${frame >= T(10.7) && frame < T(10.7) + 8 ? 1.2 : 1})`, display: "inline-block" }}>{n} / 11 enabled</span>
        </div>
        <div style={{ position: "absolute", left: 34, right: 34, top: 96, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {SKILLS.map(([s, d], i) => {
            const on = interpolate(frame, [onAt(i), onAt(i) + 4], [0, 1], clamp);
            const p = fade(frame, T(9.2) + i, 6);
            return (
              <div key={s} style={{ display: "flex", alignItems: "center", gap: 14, background: "#fff", borderRadius: 16, border: `1px solid ${on > 0.5 ? "#BFE6CC" : "#E6E2D6"}`, padding: "14px 18px", opacity: p }}>
                <div style={{ width: 44, height: 52, borderRadius: 8, background: "#F3EFE6", border: "1px solid #E2DCCB", fontFamily: MONO, fontSize: 13, fontWeight: 700, color: CL, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 5, boxSizing: "border-box" }}>MD</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, color: "#1f1e1d", whiteSpace: "nowrap" }}>{s}</div>
                  <div style={{ fontFamily: INTER, fontSize: 19, color: "#8a867b", marginTop: 2 }}>{d}</div>
                </div>
                <Toggle on={on} s={0.75} />
              </div>
            );
          })}
        </div>
      </Win>
      <Pill at={T(12.4)} x={560} y={830} bg={BLUE}>1 skill = 1 job</Pill>
    </Ground>
  );
};
/* Finder chapter screen */
const FOLD = ["Writing", "Profile", "Planning", "Conversation", "Quality"];
const Chapter: React.FC<{ n: number; word: string; star?: number; openAt?: number }> = ({ n, word, star = -1, openAt = 99999 }) => {
  const frame = useCurrentFrame();
  const sel = frame >= 8;
  const open = interpolate(frame, [openAt, openAt + 8], [0, 1], { ...clamp, easing: ease });
  return (
    <Ground>
      <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", opacity: fade(frame, 0, 8), transform: `translateY(${(1 - fade(frame, 0, 8)) * 20}px)` }}>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 40, color: BLUE, marginRight: 22 }}>0{n + 1}</span>
        <span style={{ fontFamily: INTER, fontWeight: 900, fontSize: 74, color: INK, letterSpacing: -2 }}>{word} </span>
        <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 92, color: BLUE }}>system</span>
      </div>
      <div style={{ transform: `scale(${1 + open * 0.6})`, opacity: 1 - open, transformOrigin: `${140 + n * 190}px 560px`, position: "absolute", inset: 0 }}>
        <Win x={60} y={240} w={960} h={600} title="LinkedIn System" bg="#fff">
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 200, background: "#F5F5F7", borderRight: "1px solid #e5e5e5", padding: "24px 20px", boxSizing: "border-box", fontFamily: INTER, fontSize: 20, color: "#8a8a8e" }}>
            <div style={{ fontWeight: 700, marginBottom: 14 }}>Favorites</div>
            {["Desktop", "Documents", "Claude"].map((x) => <div key={x} style={{ color: "#333", padding: "8px 0" }}>📁 {x}</div>)}
          </div>
          <div style={{ position: "absolute", left: 220, right: 10, top: 60, display: "flex", gap: 0, flexWrap: "wrap" }}>
            {FOLD.map((name, i) => {
              const on = i === n && sel;
              return (
                <div key={name} style={{ width: 146, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, opacity: i === n ? 1 : 0.55, position: "relative" }}>
                  <div style={{ padding: 10, borderRadius: 14, background: on ? "rgba(10,102,194,0.15)" : "transparent" }}>
                    <svg width="104" height="84" viewBox="0 0 104 84"><path d="M4 14 Q4 6 12 6 L38 6 L46 14 L92 14 Q100 14 100 22 L100 74 Q100 80 94 80 L10 80 Q4 80 4 74 Z" fill="#5AA9F0" /><path d="M4 26 L100 26 L100 74 Q100 80 94 80 L10 80 Q4 80 4 74 Z" fill="#76BCF6" /></svg>
                  </div>
                  <span style={{ fontFamily: INTER, fontSize: 21, fontWeight: on ? 700 : 500, color: on ? "#fff" : "#222", background: on ? LI : "transparent", padding: "3px 10px", borderRadius: 6 }}>{name}</span>
                  {i === n && star >= 0 && frame >= star && <div style={{ position: "absolute", top: -18, right: 4, fontSize: 50, transform: `scale(${pop(frame, star, 9)}) rotate(-12deg)` }}>⭐</div>}
                </div>
              );
            })}
          </div>
          <div style={{ position: "absolute", left: 230, right: 30, bottom: 30, display: "flex", gap: 10, flexWrap: "wrap" }}>
            {SKILLS.filter((_, i) => [[0, 1, 2], [3], [4, 5, 6], [7, 8], [9, 10]][n].includes(i)).map(([s], i) => {
              const at = 12 + i * 5; const p = pop(frame, at, 8);
              return <span key={s} style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, color: INK, background: "#EEF3FF", border: "1px solid #C9D6FF", padding: "10px 16px", borderRadius: 10, opacity: frame < at ? 0 : p, transform: `scale(${0.6 + 0.4 * p})` }}>📄 {s}/SKILL.md</span>;
            })}
          </div>
        </Win>
      </div>
      {star >= 0 && <Pill at={star + 4} x={600} y={160} bg={LIME} color={INK}>my favourite</Pill>}
    </Ground>
  );
};
const Writer: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const ask = "Write a LinkedIn post about building my first AI agent";
  const hooks = ["I almost gave up on my first AI agent.", "My AI agent broke 4 times. Then this.", "Nobody tells you this about AI agents."];
  return (
    <Ground>
      <ClaudeWin at={-4}>
        <UserMsg text={typed(frame, 0, ask, 70)} />
        <SkillRun at={T(16.1)} name="post-writer" done={T(16.7)} />
        <SkillRun at={T(16.8)} name="hook-generator" done={T(17.5)}>
          <div style={{ marginTop: 12 }}>
            {hooks.map((h, i) => {
              const at = T(17.0 + i * 0.15); const pick = i === 1 && frame >= T(17.6);
              return <div key={h} style={{ fontFamily: INTER, fontSize: 24, color: "#2b2a27", padding: "8px 12px", borderRadius: 10, marginTop: 4, opacity: fade(frame, at), background: pick ? "#E8F0FF" : "transparent", border: pick ? `2px solid ${BLUE}` : "2px solid transparent" }}>{String.fromCharCode(65 + i)}. {h}</div>;
            })}
          </div>
        </SkillRun>
        <SkillRun at={T(17.9)} name="humanizer" done={99999} />
      </ClaudeWin>
      <Tag />
    </Ground>
  );
};
const Human: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const before = "In today's fast-paced digital landscape, leveraging AI agents is a game-changer for productivity. 🚀 #AI #Innovation";
  const after = "My AI agent broke 4 times last week.\nI almost gave up.\nHere's what finally worked 👇";
  const erase = T(20.6), write = T(21.0);
  const showBefore = frame < write;
  const bText = frame < erase ? before : before.slice(0, Math.max(0, before.length - Math.floor((frame - erase) * 12)));
  const mark = frame >= T(19.1);
  const hl = (s: string) => {
    if (!mark || frame >= erase) return s;
    const parts = s.split(/(fast-paced digital landscape|leveraging|game-changer|🚀 #AI #Innovation)/);
    return parts.map((p, i) => (i % 2 ? <span key={i} style={{ background: "rgba(229,72,77,0.18)", borderBottom: `4px solid ${RED}` }}>{p}</span> : p));
  };
  return (
    <Ground>
      <Phone x={200} y={40}>
        <div style={{ height: 96, background: "#fff", display: "flex", alignItems: "center", padding: "0 30px", gap: 22, borderBottom: "1px solid #eee", fontFamily: INTER }}>
          <span style={{ fontSize: 40, color: "#555" }}>✕</span>
          <Av s={60} me />
          <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 27 }}>Kalyan</div><div style={{ fontSize: 21, color: "#666" }}>🌐 Anyone ▾</div></div>
          <span style={{ fontWeight: 700, fontSize: 26, color: frame >= write + 20 ? "#fff" : "#999", background: frame >= write + 20 ? LI : "#E8E8E8", padding: "12px 28px", borderRadius: 999 }}>Post</span>
        </div>
        <div style={{ background: "#fff", height: 1100, padding: "34px 34px", fontFamily: INTER, fontSize: 34, lineHeight: 1.42, color: "#1d1d1d", whiteSpace: "pre-line" }}>
          {showBefore ? hl(bText) : typed(frame, write, after, 40)}
          <span style={{ color: LI, opacity: Math.floor(frame / 8) % 2 ? 0 : 1 }}>|</span>
        </div>
      </Phone>
      {mark && frame < erase + 6 && <Pill at={T(19.15)} x={560} y={470} bg={RED}>🤖 sounds like AI</Pill>}
      <Pill at={T(22.2)} x={600} y={560} bg={GREEN}>✓ sounds like you</Pill>
      <Pill at={T(23.1)} x={560} y={660} bg={INK}>not like an AI</Pill>
      <div style={{ position: "absolute", left: 600, top: 380, display: "flex", alignItems: "center", gap: 12, background: "#fff", padding: "12px 20px", borderRadius: 14, boxShadow: "0 12px 30px rgba(14,20,48,0.15)", opacity: fade(frame, T(18.9)) * (frame < write + 30 ? 1 : 0.0), fontFamily: INTER, fontWeight: 700, fontSize: 24 }}>
        {frame < write ? <Spin s={26} /> : <Tick s={26} />}<span style={{ fontFamily: MONO }}>humanizer</span>
      </div>
      <Tag />
    </Ground>
  );
};
const Profile: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const oldH = "Tech enthusiast | Learning new things | Open to opportunities";
  const newH = "I help creators build AI workflows with Claude | Daily AI tips";
  const about = "I build simple AI systems for creators and small teams. Every day I share one workflow you can copy.";
  const selH = frame >= T(27.1); const rewrite = frame >= T(27.6);
  const heat = fade(frame, T(30.9), 10);
  return (
    <Ground>
      <Win x={30} y={40} w={1020} h={860} url="linkedin.com/in/aiwithkalyan" bg="#F4F2EE">
        <div style={{ margin: "18px 22px", background: "#fff", borderRadius: 14, overflow: "hidden", position: "relative" }}>
          <div style={{ height: 170, background: "linear-gradient(120deg,#0B1E7A,#2F5BFF 60%,#8FA8FF)" }} />
          <div style={{ position: "absolute", left: 36, top: 70 }}><Av s={190} me ring /></div>
          <div style={{ padding: "110px 40px 30px", fontFamily: INTER }}>
            <div style={{ fontWeight: 800, fontSize: 44, color: "#000" }}>Kalyan <span style={{ fontSize: 26, color: "#666", fontWeight: 500 }}>· He/Him</span></div>
            <div style={{ position: "relative", marginTop: 10, fontSize: 30, lineHeight: 1.35, color: "#1d1d1d", minHeight: 82 }}>
              {selH && <div style={{ position: "absolute", left: -12, top: -8, right: -12, bottom: -8, border: `3px solid ${BLUE}`, borderRadius: 8, background: "rgba(47,91,255,0.06)" }} />}
              {heat > 0 && <div style={{ position: "absolute", left: -40, top: -50, width: 620, height: 180, opacity: heat * 0.85, background: "radial-gradient(closest-side, rgba(255,40,0,0.55), rgba(255,200,0,0.35) 55%, rgba(0,200,120,0.0))", mixBlendMode: "multiply" }} />}
              <span style={{ position: "relative" }}>{rewrite ? typed(frame, T(27.6), newH, 44) : oldH}</span>
            </div>
            <div style={{ fontSize: 24, color: "#666", marginTop: 10 }}>Bengaluru, India · <span style={{ color: LI, fontWeight: 700 }}>Contact info</span></div>
            <div style={{ display: "flex", gap: 14, marginTop: 18 }}>
              <span style={{ background: LI, color: "#fff", fontWeight: 700, fontSize: 24, padding: "10px 26px", borderRadius: 999 }}>Open to</span>
              <span style={{ border: `2px solid ${LI}`, color: LI, fontWeight: 700, fontSize: 24, padding: "8px 26px", borderRadius: 999 }}>Add section</span>
            </div>
          </div>
        </div>
        <div style={{ margin: "0 22px", background: "#fff", borderRadius: 14, padding: "26px 40px", fontFamily: INTER, position: "relative" }}>
          <div style={{ fontWeight: 800, fontSize: 32 }}>About</div>
          <div style={{ fontSize: 27, lineHeight: 1.45, color: "#1d1d1d", marginTop: 10, minHeight: 80 }}>
            {frame < T(28.7) ? <span style={{ color: "#999" }}>Passionate about technology and always eager to learn. Looking for new opportunities…</span> : typed(frame, T(28.7), about, 50)}
          </div>
        </div>
      </Win>
      {rewrite && frame < T(30.8) && <div style={{ position: "absolute", left: 700, top: 300, display: "flex", alignItems: "center", gap: 10, background: "#fff", padding: "10px 18px", borderRadius: 14, boxShadow: "0 12px 30px rgba(14,20,48,0.18)", fontFamily: INTER, fontWeight: 700, fontSize: 22 }}><Spin s={24} /><span style={{ fontFamily: MONO }}>profile-optimizer</span></div>}
      <Pill at={T(30.9)} x={640} y={560} bg={INK}>👀 authority</Pill>
      <Tag />
    </Ground>
  );
};
const Planner: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const cards: [number, string, string, string, string][] = [[0, "Story", "My first AI agent", "9:00 AM", "#E8F0FF"], [2, "Carousel", "5 Claude prompts", "12:30 PM", "#FFF1E4"], [4, "Lesson", "What broke & why", "8:00 AM", "#E9F8EE"]];
  const ppl: [string, string, string][] = [["NK", "Neha K.", "#C77B54"], ["RM", "Rohan M.", "#5A7BC4"], ["SP", "Sara P.", "#5FA37E"]];
  const lab = (at: number, t: string) => <span style={{ opacity: frame >= at ? 1 : 0.3, color: frame >= at ? BLUE : INK }}>{t}</span>;
  return (
    <Ground>
      <div style={{ position: "absolute", left: 0, right: 0, top: 36, textAlign: "center", fontFamily: INTER, fontWeight: 900, fontSize: 56, letterSpacing: -1 }}>
        {lab(T(39.7), "what")} <span style={{ color: "#B7C2E0" }}>·</span> {lab(T(40.4), "when")} <span style={{ color: "#B7C2E0" }}>·</span> {lab(T(41.3), "who")}
      </div>
      <Win x={40} y={130} w={1000} h={760} title="Content plan — this week" bg="#fff">
        <div style={{ position: "absolute", left: 20, right: 20, top: 16, display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 10 }}>
          {days.map((d, i) => (
            <div key={d} style={{ height: 380, borderRadius: 14, background: "#F7F8FB", border: "1px solid #ECEEF3", padding: 10, boxSizing: "border-box" }}>
              <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 24, color: "#555", textAlign: "center", paddingBottom: 10 }}>{d}</div>
              {cards.filter((c) => c[0] === i).map(([, k, t, tm, bg], j) => {
                const ci = cards.findIndex((c) => c[0] === i); const at = T(36.35 + ci * 0.45); const p = pop(frame, at, 10);
                return (
                  <div key={j} style={{ background: bg, borderRadius: 12, padding: 12, opacity: frame < at ? 0 : 1, transform: `translateY(${(1 - p) * -160}px)` }}>
                    <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 18, color: BLUE, textTransform: "uppercase", letterSpacing: 1 }}>{k}</div>
                    <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 22, color: INK, marginTop: 4, lineHeight: 1.2 }}>{t}</div>
                    {frame >= T(37.4 + ci * 0.25) && <div style={{ marginTop: 10, fontFamily: INTER, fontWeight: 700, fontSize: 19, color: "#fff", background: INK, borderRadius: 8, padding: "5px 8px", display: "inline-block", transform: `scale(${pop(frame, T(37.4 + ci * 0.25), 8)})` }}>⏰ {tm}</div>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div style={{ position: "absolute", left: 20, right: 20, top: 412, borderRadius: 14, border: "1px solid #ECEEF3", padding: "16px 22px", opacity: fade(frame, T(38.3)) }}>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 26, color: INK }}>Engage today <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 18, color: MUTED }}>· engagement-finder</span></div>
          {ppl.map(([ini, n, c], i) => {
            const at = T(38.6 + i * 0.3); const hot = frame >= T(41.3);
            return (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 12, opacity: fade(frame, at) }}>
                <Av s={52} ini={ini} c={c} />
                <div style={{ flex: 1, fontFamily: INTER, fontSize: 23 }}><b>{n}</b> <span style={{ color: "#777" }}>posted about AI tools · 2h</span></div>
                <span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 21, color: hot ? "#fff" : LI, background: hot ? LI : "#fff", border: `2px solid ${LI}`, padding: "6px 18px", borderRadius: 999 }}>Comment</span>
              </div>
            );
          })}
        </div>
      </Win>
      <Tag />
    </Ground>
  );
};
const Comments: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const draft = "Thanks Priya! I use 11 small Claude skills, one for each job. Happy to share the setup 🙌";
  const approved = frame >= T(52.15); const posted = frame >= T(53.65);
  return (
    <Ground>
      <Phone x={170} y={30} w={740}>
        <div style={{ height: 90, background: "#fff", display: "flex", alignItems: "center", padding: "0 30px", fontFamily: INTER, fontWeight: 700, fontSize: 30, borderBottom: "1px solid #eee" }}>← Post</div>
        <div style={{ background: "#fff", padding: "20px 30px", fontFamily: INTER, borderBottom: "8px solid #F4F2EE" }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}><Av s={64} me /><div><b style={{ fontSize: 26 }}>Kalyan</b><div style={{ fontSize: 20, color: "#666" }}>AI workflows with Claude</div></div></div>
          <div style={{ fontSize: 27, marginTop: 12, color: "#1d1d1d" }}>My AI agent broke 4 times last week. I almost gave up…</div>
        </div>
        <div style={{ background: "#fff", padding: "22px 30px", fontFamily: INTER }}>
          <div style={{ display: "flex", gap: 16 }}>
            <Av s={64} ini="PS" c="#B45E9C" />
            <div style={{ flex: 1, background: "#F2F2F2", borderRadius: "0 18px 18px 18px", padding: "14px 20px", opacity: fade(frame, T(47.5)) }}>
              <b style={{ fontSize: 25 }}>Priya S.</b><div style={{ fontSize: 20, color: "#777" }}>Marketing Lead</div>
              <div style={{ fontSize: 27, marginTop: 8 }}>This is so useful! How did you set it up?</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 16, marginTop: 22, marginLeft: 50, opacity: fade(frame, T(48.6)) }}>
            <Av s={56} me />
            <div style={{ flex: 1, background: posted ? "#F2F2F2" : "#fff", border: posted ? "none" : `3px ${approved ? "solid" : "dashed"} ${approved ? GREEN : CL}`, borderRadius: 18, padding: "14px 20px", position: "relative" }}>
              {!posted && <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 19, fontWeight: 700, color: approved ? GREEN : CL, marginBottom: 6 }}><CMark s={22} />{approved ? "Approved by you" : "Draft · reply-assistant · needs your OK"}</div>}
              {posted && <div><b style={{ fontSize: 24 }}>Kalyan</b> <span style={{ fontSize: 18, background: "#E8E8E8", padding: "2px 8px", borderRadius: 4, color: "#555" }}>Author</span></div>}
              <div style={{ fontSize: 26, lineHeight: 1.38, color: "#1d1d1d", marginTop: posted ? 6 : 0 }}>{typed(frame, T(49.3), draft, 46)}</div>
              {frame >= T(50.5) && frame < T(52.0) && <div style={{ position: "absolute", right: -18, top: -30, fontSize: 52, transform: `scale(${pop(frame, T(50.6), 8)})` }}>👀</div>}
            </div>
          </div>
          {!posted && frame >= T(51.4) && (
            <div style={{ display: "flex", gap: 14, justifyContent: "flex-end", marginTop: 16, opacity: fade(frame, T(51.4)) }}>
              <span style={{ fontWeight: 700, fontSize: 24, color: "#555", border: "2px solid #ccc", padding: "10px 24px", borderRadius: 999 }}>Edit</span>
              <span style={{ fontWeight: 700, fontSize: 24, color: "#fff", background: approved ? GREEN : INK, padding: "12px 26px", borderRadius: 999 }}>{approved ? "✓ Approved" : "Approve"}</span>
              <span style={{ fontWeight: 700, fontSize: 24, color: "#fff", background: approved ? LI : "#AFC6DE", padding: "12px 30px", borderRadius: 999 }}>Post</span>
            </div>
          )}
        </div>
      </Phone>
      <Pill at={T(51.0)} x={30} y={720} bg={INK}>you read it</Pill>
      <Pill at={T(52.15)} x={30} y={810} bg={GREEN}>you approve it</Pill>
      <Tag />
    </Ground>
  );
};
const Toggles: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const rows: [string, string, number, boolean][] = [["Auto-comment", "Post comments without asking", T(54.5), false], ["Auto-reply", "Reply to people without asking", T(55.4), false], ["Draft mode", "You review and press Post yourself", -1, true]];
  return (
    <Ground>
      <Win x={60} y={60} w={960} h={640} title="Claude — LinkedIn skills · Safety" bg={CLBG}>
        <div style={{ padding: "30px 44px" }}>
          {rows.map(([n, d, at, keep]) => {
            const on = keep ? 1 : 1 - interpolate(frame, [at, at + 6], [0, 1], clamp);
            return (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 20, background: "#fff", borderRadius: 18, border: "1px solid #E6E2D6", padding: "26px 30px", marginBottom: 18 }}>
                <div style={{ flex: 1, fontFamily: INTER }}>
                  <div style={{ fontWeight: 700, fontSize: 34, color: "#1f1e1d" }}>{n}</div>
                  <div style={{ fontSize: 23, color: "#8a867b", marginTop: 4 }}>{d}</div>
                </div>
                <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, color: on > 0.5 ? GREEN : RED, width: 60 }}>{on > 0.5 ? "ON" : "OFF"}</span>
                <Toggle on={on} />
              </div>
            );
          })}
        </div>
      </Win>
      <div style={{ position: "absolute", left: 0, right: 0, top: 730, display: "flex", justifyContent: "center", opacity: frame >= T(56.75) ? 1 : 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, background: GREEN, color: "#fff", padding: "20px 40px", borderRadius: 24, fontFamily: INTER, fontWeight: 900, fontSize: 46, transform: `scale(${pop(frame, T(56.75), 10)})`, boxShadow: "0 20px 50px rgba(31,163,92,0.4)" }}>🛡️ No risk to your account</div>
      </div>
    </Ground>
  );
};
const Quality: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const scan = interpolate(frame, [T(61.4), T(63.2)], [0, 1], clamp);
  const ready = frame >= T(63.55);
  return (
    <Ground>
      <ClaudeWin at={-4} input="Review my post before it goes live">
        <SkillRun at={T(59.3)} name="post-reviewer" done={T(63.2)} />
        <SkillRun at={T(60.6)} name="ai-checker" done={T(63.3)} />
        <div style={{ position: "relative", background: "#fff", border: "1px solid #E6E2D6", borderRadius: 16, padding: "20px 24px", marginTop: 8, overflow: "hidden", opacity: fade(frame, T(61.2)) }}>
          <div style={{ fontFamily: INTER, fontSize: 27, lineHeight: 1.45, color: "#1f1e1d", whiteSpace: "pre-line" }}>{"My AI agent broke 4 times last week.\nI almost gave up.\nHere's what finally worked 👇"}</div>
          {scan > 0 && scan < 1 && <div style={{ position: "absolute", left: 0, right: 0, top: `${scan * 100}%`, height: 6, background: BLUE, boxShadow: `0 0 24px ${BLUE}` }} />}
        </div>
        {ready && (
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 20, transform: `scale(${pop(frame, T(63.55), 9)})`, transformOrigin: "0 50%" }}>
            <Tick s={44} /><span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 34, color: GREEN }}>Ready to go live</span>
            <span style={{ marginLeft: "auto", fontFamily: INTER, fontWeight: 700, fontSize: 26, color: "#fff", background: LI, padding: "12px 30px", borderRadius: 999 }}>Post now</span>
          </div>
        )}
      </ClaudeWin>
      <Tag />
    </Ground>
  );
};
const Checks: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const items: [string, number][] = [["Hook is strong", 64.6], ["Idea is clear", 65.45], ["Sounds human", 66.75]];
  return (
    <Ground>
      <Phone x={40} y={60} w={560} tilt={-3}>
        <LITop />
        <Post name="Kalyan" sub="AI workflows with Claude" me text={"My AI agent broke 4 times last week.\nI almost gave up.\nHere's what finally worked 👇"} react="👍❤️💡 Just posted" />
      </Phone>
      {items.map(([t, s], i) => {
        const at = T(s); const p = pop(frame, at, 10);
        return (
          <div key={t} style={{ position: "absolute", left: 560, top: 180 + i * 170, display: "flex", alignItems: "center", gap: 16, background: "#fff", padding: "20px 28px", borderRadius: 22, boxShadow: "0 18px 40px rgba(14,20,48,0.18)", opacity: frame < at ? 0 : 1, transform: `scale(${0.4 + 0.6 * p}) rotate(${(1 - p) * 8}deg)` }}>
            <Tick s={52} /><span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 38, color: INK }}>{t}</span>
          </div>
        );
      })}
      <Tag />
    </Ground>
  );
};
const Resume: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const gone = interpolate(frame, [T(68.95), T(69.6)], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <Ground>
      <Phone x={300} y={80} w={520}>
        <LITop />
        <Post name="Kalyan" sub="AI workflows with Claude" me text={"5 Claude prompts I use every day 👇"} react="👍❤️ new post" img="linear-gradient(135deg,#0B1E7A,#2F5BFF)" />
      </Phone>
      <div style={{ position: "absolute", left: 230, top: 70, width: 620, height: 820, background: "#fff", boxShadow: "0 30px 70px rgba(14,20,48,0.3)", padding: "50px 56px", boxSizing: "border-box", fontFamily: "Georgia, serif",
        transform: `rotate(${-4 + gone * 30}deg) translate(${gone * 700}px, ${gone * 300}px)`, opacity: 1 - gone * 0.6 }}>
        <div style={{ fontSize: 50, fontWeight: 700, color: "#222" }}>KALYAN</div>
        <div style={{ fontSize: 22, color: "#666", marginTop: 6 }}>Resume · Software / Data</div>
        {["EXPERIENCE", "EDUCATION", "SKILLS"].map((h) => (
          <div key={h} style={{ marginTop: 40 }}>
            <div style={{ fontSize: 22, letterSpacing: 3, color: "#333", borderBottom: "2px solid #333", paddingBottom: 6 }}>{h}</div>
            {[0.9, 0.75, 0.82].map((w, i) => <div key={i} style={{ height: 12, width: `${w * 100}%`, background: "#DDD", borderRadius: 6, marginTop: 14 }} />)}
          </div>
        ))}
        {frame >= T(68.9) && <div style={{ position: "absolute", left: 120, top: 330, border: `8px solid ${RED}`, color: RED, fontFamily: INTER, fontWeight: 900, fontSize: 70, padding: "6px 26px", transform: `rotate(-14deg) scale(${interpolate(frame - T(68.9), [0, 6], [2.2, 1], clamp)})`, opacity: fade(frame, T(68.9), 3) }}>NOT A RESUME</div>}
      </div>
    </Ground>
  );
};
const Setup: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame();
  return (
    <Ground>
      {[2, 1, 0].map((i) => {
        const p = pop(frame, i * 3, 10);
        return (
          <div key={i} style={{ position: "absolute", left: 300 + i * 50, top: 110 + i * 30, width: 480, height: 640, background: "#fff", borderRadius: 14, boxShadow: "0 30px 60px rgba(14,20,48,0.25)", transform: `rotate(${(i - 1) * 5}deg) scale(${p})`, padding: 40, boxSizing: "border-box" }}>
            {i === 0 && <>
              <div style={{ display: "flex", gap: 14, alignItems: "center" }}><CMark s={50} /><span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30 }}>+</span><LIlogo s={50} /></div>
              <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 48, lineHeight: 1.05, marginTop: 26, color: INK }}>LinkedIn System</div>
              <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 52, color: BLUE }}>setup guide</div>
              {[0.9, 0.7, 0.85, 0.6, 0.8].map((w, k) => <div key={k} style={{ height: 14, width: `${w * 100}%`, background: "#E4E9F5", borderRadius: 7, marginTop: 20 }} />)}
              <div style={{ position: "absolute", bottom: 30, left: 40, fontFamily: INTER, fontWeight: 700, fontSize: 22, color: MUTED }}>aiwithkalyan.com</div>
            </>}
          </div>
        );
      })}
    </Ground>
  );
};
const Guide: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  return (
    <Ground>
      <Phone x={220} y={40} w={640}>
        <div style={{ height: 96, background: "#fff", display: "flex", alignItems: "center", gap: 16, padding: "0 30px", borderBottom: "1px solid #eee", fontFamily: INTER }}>
          <span style={{ fontSize: 34 }}>‹</span><Av s={60} me /><div><b style={{ fontSize: 26 }}>ai_with_kalyan</b><div style={{ fontSize: 19, color: "#888" }}>Active now</div></div>
        </div>
        <div style={{ background: "#fff", height: 1000, padding: 30, fontFamily: INTER }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}><span style={{ background: "#3797F0", color: "#fff", fontSize: 28, fontWeight: 700, padding: "14px 24px", borderRadius: 26 }}>LINKEDIN</span></div>
          <div style={{ marginTop: 26, maxWidth: 470, background: "#EFEFEF", borderRadius: 26, padding: "18px 24px", fontSize: 27, opacity: fade(frame, T(74.75)), transform: `translateY(${(1 - fade(frame, T(74.75))) * 20}px)` }}>Here's your LinkedIn setup guide 📘</div>
          <div style={{ marginTop: 14, width: 420, background: "#EFEFEF", borderRadius: 22, padding: 18, display: "flex", gap: 16, alignItems: "center", opacity: fade(frame, T(75.0)) }}>
            <div style={{ width: 70, height: 86, background: RED, color: "#fff", borderRadius: 8, fontWeight: 900, fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>PDF</div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>LinkedIn-System-Setup.pdf</div>
          </div>
        </div>
      </Phone>
    </Ground>
  );
};
const Follow: React.FC<BP> = ({ a }) => {
  const frame = useCurrentFrame(); const T = T0(a);
  const on = frame >= T(76.55);
  return (
    <Ground>
      <Phone x={200} y={40} w={680}>
        <div style={{ background: "#fff", height: 1100, padding: "30px 36px", fontFamily: INTER }}>
          <div style={{ fontWeight: 800, fontSize: 32 }}>ai_with_kalyan ▾</div>
          <div style={{ display: "flex", alignItems: "center", gap: 30, marginTop: 30 }}>
            <div style={{ padding: 5, borderRadius: "50%", background: "linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)" }}><div style={{ padding: 4, background: "#fff", borderRadius: "50%" }}><Av s={150} me /></div></div>
            <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.2 }}>AI with Kalyan<div style={{ fontSize: 23, fontWeight: 500, color: "#555", marginTop: 6 }}>Daily AI workflows · Claude tips</div></div>
          </div>
          <div style={{ display: "flex", gap: 14, marginTop: 34 }}>
            <span style={{ flex: 1, textAlign: "center", fontWeight: 700, fontSize: 28, padding: "18px 0", borderRadius: 14, background: on ? "#EFEFEF" : "#0095F6", color: on ? "#000" : "#fff", transform: `scale(${frame >= T(76.55) && frame < T(76.55) + 5 ? 0.95 : 1})` }}>{on ? "Following ✓" : "Follow"}</span>
            <span style={{ flex: 1, textAlign: "center", fontWeight: 700, fontSize: 28, padding: "18px 0", borderRadius: 14, background: "#EFEFEF" }}>Message</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 4, marginTop: 34 }}>
            {["#0B1E7A", "#2F5BFF", "#D97757", "#1FA35C", "#0E1430", "#8FA8FF"].map((c) => <div key={c} style={{ height: 190, background: c }} />)}
          </div>
        </div>
        <Tap x={160} y={430} at={T(76.55)} />
      </Phone>
    </Ground>
  );
};

/* full-face glow word screen (kept from v1) */
const Glow: React.FC<{ kicker: string; word: string; size?: number }> = ({ kicker, word, size = 190 }) => {
  const frame = useCurrentFrame(); const g = fade(frame, 0, 5); const p = interpolate(frame, [2, 11], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1050, opacity: g, background: "radial-gradient(120% 75% at 50% 100%, rgba(30,77,255,0.96) 0%, rgba(47,91,255,0.75) 38%, rgba(91,140,255,0.25) 68%, rgba(91,140,255,0) 85%)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1290, textAlign: "center", color: "#fff", opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 44, textShadow: "0 4px 20px rgba(11,30,122,0.6)" }}>{kicker}</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: size, lineHeight: 0.95, marginTop: 6, textShadow: "0 0 40px rgba(255,255,255,0.55), 0 6px 30px rgba(11,30,122,0.5)" }}>{word}</div>
      </div>
    </AbsoluteFill>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 12, f(OUTRO)], [1, 0], clamp);
  const chip = (at: number, y: number, bg: string, c: string, s: number, t: string) => <div style={{ position: "absolute", left: "50%", top: y, transform: `translateX(-50%) scale(${0.6 + 0.4 * pop(frame, at, 8)})`, opacity: frame < at ? 0 : 1, background: bg, color: c, fontFamily: INTER, fontWeight: 800, fontSize: s, padding: "14px 28px", borderRadius: 999, whiteSpace: "nowrap" }}>{t}</div>;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(170deg, ${DEEP} 0%, ${NAVY} 100%)`, opacity: out }}>
      <div style={{ position: "absolute", left: "50%", top: 300, width: 1100, height: 1100, transform: "translateX(-50%)", borderRadius: "50%", background: "radial-gradient(circle, rgba(91,140,255,0.5), rgba(91,140,255,0) 65%)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", color: "#fff" }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 52, opacity: fade(frame, 0, 6) }}>Share</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 240, lineHeight: 0.95, transform: `scale(${0.7 + 0.3 * pop(frame, 2, 10)})` }}>this</div>
      </div>
      {chip(10, 1000, LIME, INK, 50, "💬 comment LINKEDIN")}
      {chip(16, 1130, "#fff", BLUE, 36, "📘 full setup guide · aiwithkalyan.com")}
    </AbsoluteFill>
  );
};

/* ---------- timeline (original seconds; mapped with M) ---------- */
type Seg = { oa: number; a: number; b: number; face?: { k: string; w: string; size?: number }; C?: React.FC<BP> };
const CH = (n: number, word: string, star?: number) => (({ a }: BP) => { const T = T0(a); return <Chapter n={n} word={word} star={star !== undefined ? T(star) : -1} />; }) as React.FC<BP>;
const RAW: [number, number, { k: string; w: string; size?: number } | React.FC<BP>][] = [
  [0, 3.55, Hook],
  [3.55, 8.05, Connect],
  [8.05, 9.15, { k: "Save", w: "this reel" }],
  [9.15, 13.85, Skills],
  [13.85, 15.65, CH(0, "Writing")],
  [15.65, 18.55, Writer],
  [18.55, 24.1, Human],
  [24.1, 26.05, CH(1, "Profile")],
  [26.05, 31.45, Profile],
  [31.45, 33.55, { k: "that's what people", w: "notice" }],
  [33.55, 36.2, CH(2, "Planning")],
  [36.2, 42.1, Planner],
  [42.1, 43.65, { k: "everything gets", w: "Mapped" }],
  [43.65, 47.4, CH(3, "Conversation", 45.1)],
  [47.4, 54.0, Comments],
  [54.0, 58.45, Toggles],
  [58.45, 64.2, Quality],
  [64.2, 67.6, Checks],
  [67.6, 69.85, Resume],
  [69.85, 71.65, { k: "it's your", w: "authority asset", size: 150 }],
  [71.65, 72.95, Setup],
  [72.95, 74.6, { k: "Comment", w: "LinkedIn" }],
  [74.6, 75.55, Guide],
  [75.55, 999, Follow],
];
const SEGS: Seg[] = RAW.map(([oa, ob, x]) => ({ oa, a: M(oa), b: ob > 900 ? D.duration : M(ob), ...(typeof x === "function" ? { C: x } : { face: x }) }));
const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b);

const smooth = (arr: number[], t: number) => {
  const i = Math.max(0, Math.min(FT.t.length - 1, Math.round((t / (FT.t[FT.t.length - 1] || 1)) * (FT.t.length - 1))));
  let s = 0, n = 0; for (let k = Math.max(0, i - 6); k <= Math.min(arr.length - 1, i + 6); k++) { s += arr[k]; n++; }
  return s / n;
};
const Speaker: React.FC<{ offset: number }> = ({ offset }) => {
  const frame = useCurrentFrame(); const t = (frame + offset) / FPS;
  const cy = smooth(FT.cy, t); const off = Math.max(120, Math.min(420, cy - 360));
  return (
    <div style={{ position: "absolute", left: 0, top: 960, width: 1080, height: 960, overflow: "hidden", background: "#000" }}>
      <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: 0, top: -off, width: 1080, height: 1920 }} />
    </div>
  );
};
const Shot: React.FC<{ s: Seg }> = ({ s }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 6], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const blur = (1 - p) * 24;
  const push = interpolate(frame, [0, f(s.b - s.a)], [1, 1.035], clamp);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden", background: "#EEF3FF" }}>
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${(1 - p) * 600}px) scale(${push})`, filter: blur > 0.5 ? `blur(${blur}px)` : undefined, transformOrigin: "50% 45%" }}>
        {s.C && <s.C a={s.oa} />}
      </div>
    </div>
  );
};

const chunks = chunkWords(D.words, 3, 18);
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const s = segAt(t); if (!s || s.face) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  return (
    <div style={{ position: "absolute", top: 960 - 44, left: 40, right: 40, display: "flex", justifyContent: "center", zIndex: 30 }}>
      <div style={{ display: "flex", gap: 6, background: "#fff", padding: "8px 12px", boxShadow: "0 10px 30px rgba(11,30,122,0.30)" }}>
        {c.words.map((w, i) => {
          const now = t >= w.s - 0.03 && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?!]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 800, fontSize: 48, letterSpacing: -0.5, padding: "2px 10px", background: now ? BLUE : "transparent", color: now ? "#fff" : INK }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel37b: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / FPS;
  const s = segAt(t);
  const faceStart = s?.face ? f(s.a) : -999;
  const zf = s?.face ? interpolate(frame - faceStart, [0, 10], [1.07, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const sfxRaw: [number, string, number][] = [
    [0.45, "notify", 0.06], [1.9, "pop", 0.05], [2.8, "click", 0.06],
    [3.55, "whoosh", 0.035], [4.6, "click", 0.07], [5.3, "ding", 0.05], [6.0, "pop", 0.04], [6.64, "pop", 0.04], [7.28, "pop", 0.04],
    [8.05, "whoosh", 0.035], [9.15, "whoosh", 0.035], [9.75, "click", 0.04], [10.7, "8bit_coin", 0.04], [12.4, "pop", 0.05],
    [13.85, "whoosh", 0.035], [14.2, "click", 0.06], [15.65, "whoosh", 0.035], [15.7, "typing", 0.04], [16.7, "ding", 0.04], [17.5, "ding", 0.04],
    [18.55, "whoosh", 0.035], [19.15, "glitch", 0.035], [20.6, "typing", 0.04], [22.2, "ding", 0.05], [23.1, "pop", 0.05],
    [24.1, "whoosh", 0.035], [24.4, "click", 0.06], [26.05, "whoosh", 0.035], [27.1, "click", 0.06], [27.6, "typing", 0.04], [28.7, "typing", 0.035], [30.9, "pop", 0.05],
    [31.45, "swish", 0.04], [33.55, "whoosh", 0.035], [33.9, "click", 0.06], [36.2, "whoosh", 0.035], [36.35, "pop", 0.04], [36.8, "pop", 0.04], [37.25, "pop", 0.04], [37.4, "blip", 0.04], [38.6, "pop", 0.04], [41.3, "click", 0.05],
    [42.1, "swish", 0.04], [43.65, "whoosh", 0.035], [44.0, "click", 0.06], [45.1, "ding", 0.05],
    [47.4, "whoosh", 0.035], [47.5, "notify", 0.05], [49.3, "typing", 0.04], [51.0, "pop", 0.05], [52.15, "click", 0.07], [53.5, "click", 0.07], [53.65, "ding", 0.06],
    [54.0, "whoosh", 0.035], [54.5, "click", 0.07], [55.4, "click", 0.07], [56.75, "impact", 0.05],
    [58.45, "whoosh", 0.035], [59.3, "pop", 0.04], [60.6, "pop", 0.04], [61.4, "signal", 0.03], [63.55, "ding", 0.06],
    [64.2, "whoosh", 0.035], [64.6, "pop", 0.05], [65.45, "pop", 0.05], [66.75, "pop", 0.05],
    [67.6, "whoosh", 0.035], [68.9, "impact", 0.05], [69.85, "swish", 0.04], [71.65, "whoosh", 0.035], [72.95, "swish", 0.04],
    [74.6, "whoosh", 0.035], [74.75, "notify", 0.05], [75.55, "whoosh", 0.035], [76.55, "click", 0.08],
  ];
  const sfx = sfxRaw.map(([tt, n, v]) => [M(tt), n, v] as [number, string, number]).concat([[D.duration + 0.05, "8bit_levelup", 0.06]]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf})`, transformOrigin: "50% 32%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((sg, i) => (
        <Sequence key={i} from={f(sg.a)} durationInFrames={Math.max(1, f(sg.b) - f(sg.a))}>
          {sg.face ? <Glow kicker={sg.face.k} word={sg.face.w} size={sg.face.size} /> : <><Speaker offset={f(sg.a)} /><Shot s={sg} /></>}
        </Sequence>
      ))}
      <Captions />
      <Sequence from={f(D.duration)} durationInFrames={f(OUTRO) + 2}><Outro /></Sequence>
      <Audio src={staticFile(BASE)} />
      <Music src="r/r37b_music.mp3" total={END} base={0.06} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([tt, n, v], i) => <Sfx key={i} at={tt} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
