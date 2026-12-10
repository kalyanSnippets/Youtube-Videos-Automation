import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import gsap from "gsap";
import data from "../public/r/r26_words.json";
import face from "../public/r/r26_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 26: Obscura (GitHub Goldmine), Cream Pop-out house style (reference build R17).
   Real footage: github.com/h4ckf0r0day/obscura recorded 2026-12-10 (39.5k stars, 3.2k forks, Apache-2.0).
   Speed numbers are the README's own page-load table (Obscura vs Chrome: 51 vs ~500 ms, 84 vs ~800 ms, 78 vs ~700 ms).
   The terminal shows the README's own Puppeteer snippet, typed; no invented output.
   Motion: one "playful" personality (back-ease entrances 150–300 ms, faster exits), GSAP timeline for the
   spreadsheet fill (paused, seeked by frame), a small Three.js tab carousel for "50 websites".
   Times = seconds on the 66.03 s cut, plus a 2.8 s end card. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r26fx_aroll.mp4";
const MATTE = "r/r26_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R26_FRAMES = Math.ceil(END * FPS);
const CREAM = "#F1EDE5", INK = "#16181D", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
const SERIF = "'Playfair Display', serif";
const L = (abs: number, a: number) => f(abs) - f(a);
const backE = Easing.out(Easing.back(1.5));
const pop = (frame: number, at: number, d = 8) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const fadeIn = (frame: number, at: number, d = 6) => interpolate(frame - at, [0, d], [0, 1], clamp);

/* ---------- speaker placement ---------- */
const smooth = (arr: number[], t: number) => { // face track sampled every 0.2 s, averaged over ±0.6 s so the card stays steady
  const i = Math.max(0, FT.t.findIndex((x) => x > t) - 1); let s = 0, n = 0;
  for (let k = Math.max(0, i - 3); k <= Math.min(arr.length - 1, i + 3); k++) { s += arr[k]; n++; }
  return s / n;
};
const CARD = { x: 40, y: 1010, w: 1000, h: 870, r: 48 };
const SC = 0.98;
const placement = (t: number) => {
  const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  const top = CARD.y - 170 - hairTop * SC; // the top of the head rises ~170 px above the card edge
  return { left: (1080 - 1080 * SC) / 2, top };
};

/* ---------- shared look ---------- */
const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: CREAM }}>
    <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(22,24,29,0.09) 1.6px, transparent 1.6px)", backgroundSize: "36px 36px", backgroundPosition: "18px 18px" }} />
    {children}
  </AbsoluteFill>
);
const Card: React.FC<{ x: number; y: number; w: number; h?: number; at?: number; children?: React.ReactNode; dark?: boolean; style?: React.CSSProperties }> = ({ x, y, w, h, at = 0, children, dark, style }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at);
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 28, background: dark ? "#15171C" : "#FFFFFF", boxShadow: "0 24px 50px rgba(40,30,20,0.16), 0 4px 10px rgba(40,30,20,0.08)", transform: `scale(${0.92 + 0.08 * k})`, opacity: Math.min(1, k * 1.5), overflow: "hidden", ...style }}>{children}</div>;
};
const MacBar: React.FC<{ title: string; dark?: boolean }> = ({ title, dark = true }) => (
  <div style={{ height: 54, display: "flex", alignItems: "center", gap: 12, padding: "0 22px", background: dark ? "#1E2027" : "#F3F1EC", borderBottom: `1px solid ${dark ? "#2A2D35" : "#E4E0D8"}` }}>
    {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 16, height: 16, borderRadius: 99, background: c }} />)}
    <div style={{ marginLeft: 12, fontFamily: MONO, fontWeight: 500, fontSize: 24, color: dark ? "#8C919C" : "#6B6F78" }}>{title}</div>
  </div>
);
const Serif: React.FC<{ at: number; x?: number; y: number; size?: number; color?: string; children: React.ReactNode; center?: boolean; rot?: number }> = ({ at, x = 0, y, size = 120, color = INK, children, center = true, rot = 0 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 9);
  if (frame < at) return null;
  return <div style={{ position: "absolute", left: center ? 0 : x, right: center ? 0 : undefined, top: y, textAlign: center ? "center" : "left", fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: size, lineHeight: 1.0, letterSpacing: -2, color, opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 30}px) scale(${0.9 + 0.1 * k}) rotate(${rot}deg)` }}>{children}</div>;
};
const Pill: React.FC<{ at: number; bg?: string; color?: string; children: React.ReactNode; size?: number }> = ({ at, bg = INK, color = "#fff", children, size = 34 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at);
  if (frame < at) return null;
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 24px", borderRadius: 999, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: "0 10px 24px rgba(40,30,20,0.15)", transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5) }}>{children}</div>;
};
const Row: React.FC<{ y: number; children: React.ReactNode; gap?: number }> = ({ y, children, gap = 16 }) => <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", gap }}>{children}</div>;

/* ---------- our pixel mascot: a little miner robot (original design) ---------- */
const PAL: Record<string, string> = { k: "#1B1D22", y: GOLD, Y: "#B98A22", s: "#8FA3B8", S: "#62758A", m: "#5CF2C8", w: "#FFFFFF", o: OR, b: "#9C6B3C", g: "#C9CED6" };
const BOT = [
  "...kkkkkk...", "..kyyyyyyk..", ".kyyyYYyyyk.", "kkkkkkkkkkkk", ".kssssssssk.", ".ksmmssmmsk.", ".ksmmssmmsk.", ".kssssssssk.",
  "..kkkkkkkk..", ".kSssssssSk.", "kSsskyykssSk", ".kSssssssSk.", "..kk....kk..",
];
const PROPS: Record<string, string[]> = {
  pick: ["..kkkkk", ".kgggggk", "kgk.b.kgk", "k...b...k", "....b....", "....b....", "....b...."],
  glass: [".kkkk..", "kwwwwk.", "kwwwwk.", "kwwwwk.", ".kkkkb.", ".....bb", "......b"],
  broom: ["...b...", "...b...", "...b...", "...b...", "..yyy..", ".yYyYy.", "yYyYyYy"],
  key: ["..kkk....", ".kyyyk...", ".ky.yk...", ".kyyykkkkk", "..kkk.yky", "......yky"],
  star: ["....y....", "...yyy...", "yyyyyyyyy", ".yyyyyyy.", "..yyyyy..", ".yy...yy.", "yy.....yy"],
};
const Grid: React.FC<{ rows: string[]; px: number }> = ({ rows, px }) => (
  <svg width={Math.max(...rows.map((r) => r.length)) * px} height={rows.length * px} style={{ display: "block", imageRendering: "pixelated" as const }}>
    {rows.flatMap((r, y) => [...r].map((c, x) => (PAL[c] ? <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px} height={px} fill={PAL[c]} /> : null)))}
  </svg>
);
const Mascot: React.FC<{ x: number; y: number; prop?: keyof typeof PROPS; at?: number; px?: number; flip?: boolean }> = ({ x, y, prop, at = 0, px = 11, flip }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const hop = Math.floor((frame - at) / 8) % 2 ? -px : 0; const k = pop(frame, at, 8);
  return (
    <div style={{ position: "absolute", left: x, top: y + hop + (1 - k) * 40, display: "flex", alignItems: "flex-end", gap: px, transform: `scaleX(${flip ? -1 : 1})`, opacity: k, filter: "drop-shadow(0 8px 0 rgba(40,30,20,0.12))" }}>
      <Grid rows={BOT} px={px} />
      {prop && <div style={{ marginBottom: px * 4, transform: `rotate(${Math.sin(frame / 5) * 8}deg)` }}><Grid rows={PROPS[prop]} px={px} /></div>}
    </div>
  );
};

/* particle burst (sparkles / coins flying out from a point) */
const Burst: React.FC<{ x: number; y: number; at: number; items?: string[]; n?: number; dist?: number }> = ({ x, y, at, items = ["✨", "🪙", "⭐"], n = 10, dist = 190 }) => {
  const frame = useCurrentFrame(); const u = (frame - at) / 22; if (u < 0 || u > 1) return null;
  const e = 1 - Math.pow(1 - u, 3);
  return <>{Array.from({ length: n }, (_, i) => { const ang = (i / n) * Math.PI * 2 + 0.3; return <div key={i} style={{ position: "absolute", left: x + Math.cos(ang) * dist * e - 20, top: y + Math.sin(ang) * dist * e - 20, fontSize: 40, opacity: 1 - u * u, transform: `scale(${1.2 - 0.6 * u}) rotate(${i * 30 + u * 120}deg)` }}>{items[i % items.length]}</div>; })}</>;
};


/* GSAP inside Remotion: build a paused timeline once, seek it to the current frame, read the tweened values */
const useGsap = <T extends object>(init: T, build: (tl: gsap.core.Timeline, st: T) => void): T => {
  const frame = useCurrentFrame();
  const { tl, st } = useMemo(() => { const st = { ...init }; const tl = gsap.timeline({ paused: true }); build(tl, st); return { tl, st }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  tl.seek(frame / FPS, true);
  return st;
};
const Spinner: React.FC<{ size?: number; color?: string }> = ({ size = 40, color = OR }) => {
  const frame = useCurrentFrame();
  return <div style={{ width: size, height: size, borderRadius: 99, border: `${size / 7}px solid rgba(22,24,29,0.12)`, borderTopColor: color, transform: `rotate(${frame * 14}deg)` }} />;
};
const ChromeBlock: React.FC<{ x: number; y: number; at: number; w?: number; h?: number; strike?: number }> = ({ x, y, at, w = 520, h = 300, strike }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 9); if (frame < at) return null;
  const sag = Math.sin(frame / 9) * 3;
  const s = strike === undefined ? 0 : interpolate(frame, [strike, strike + 7], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: "absolute", left: x, top: y + sag + (1 - k) * -120, width: w, height: h, opacity: Math.min(1, k * 1.5) }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 30, background: "linear-gradient(180deg,#F26A5E,#C9383B)", boxShadow: "0 30px 50px rgba(150,40,40,0.3), inset 0 -14px 0 rgba(0,0,0,0.15)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff", filter: s > 0.5 ? "grayscale(0.7)" : undefined }}>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 84, letterSpacing: -2 }}>🧱 Chrome</div>
        <div style={{ fontFamily: MONO, fontSize: 28, opacity: 0.85, marginTop: 6 }}>full browser underneath</div>
      </div>
      {strike !== undefined && <svg style={{ position: "absolute", left: -30, top: -30, overflow: "visible" }} width={w + 60} height={h + 60}>
        <line x1={10} y1={h + 50} x2={10 + (w + 40) * s} y2={h + 50 - (h + 40) * s} stroke={INK} strokeWidth={22} strokeLinecap="round" />
      </svg>}
    </div>
  );
};

/* ---------- beats (top area is 0..~990 in split shots; keep x300–780, y800–1010 clear for the head) ---------- */
const Start: React.FC = () => ( // full face: "So, Claude Code is amazing"
  <>
    <Row y={150}><Pill at={2} bg={INK} color={GOLD}>⛏ GITHUB GOLDMINE</Pill></Row>
    <Serif at={L(0.7, 0)} y={260} size={112} color="#fff">Claude Code ✨</Serif>
  </>
);
const Slow: React.FC = () => { // "…how painfully slow" (the AI clip takes over at 2.95)
  const frame = useCurrentFrame(); const a = 1.94;
  const p = interpolate(frame, [0, 60], [0.05, 0.22], clamp);
  return (
    <>
      <Serif at={L(2.06, a)} y={130} size={100}>have you <span style={{ color: OR }}>noticed</span>…</Serif>
      <Card x={140} y={330} w={800} h={300} at={L(2.4, a)}>
        <MacBar title="claude · browsing" dark={false} />
        <div style={{ padding: "40px 40px", display: "flex", alignItems: "center", gap: 26 }}><Spinner size={64} /><div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 44, color: INK }}>loading website…</div></div>
        <div style={{ margin: "0 40px", height: 22, borderRadius: 99, background: "#EEE9E0" }}><div style={{ width: `${p * 100}%`, height: "100%", borderRadius: 99, background: RED }} /></div>
      </Card>
      <Serif at={L(3.06, a)} y={680} size={110} color={RED}>painfully slow</Serif>
    </>
  );
};
const Tabs: React.FC = () => { // "…when you ask it to browse multiple websites"
  const frame = useCurrentFrame(); const a = 4.85;
  const tabs = ["news site", "store page", "docs", "forum", "blog", "reviews"];
  return (
    <>
      <Serif at={L(5.44, a)} y={100} size={96}>browse <span style={{ color: OR }}>multiple</span> sites</Serif>
      {tabs.map((t, i) => {
        const at = L(5.5, a) + i * 3; const k = pop(frame, at, 8); if (frame < at) return null;
        const x = 70 + (i % 3) * 320, y = 300 + Math.floor(i / 3) * 230;
        return <div key={i} style={{ position: "absolute", left: x, top: y + (1 - k) * 40, width: 300, height: 200, borderRadius: 22, background: "#fff", boxShadow: "0 18px 36px rgba(40,30,20,0.14)", opacity: Math.min(1, k * 1.5), overflow: "hidden" }}>
          <div style={{ height: 40, background: "#F3F1EC", display: "flex", alignItems: "center", gap: 8, padding: "0 14px" }}>{["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 11, height: 11, borderRadius: 99, background: c }} />)}<span style={{ fontFamily: MONO, fontSize: 18, color: "#6B6F78", marginLeft: 6 }}>{t}</span></div>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: 160 }}><Spinner size={54} color={i % 2 ? GOLD : OR} /></div>
        </div>;
      })}
      <Mascot x={60} y={800} prop="glass" at={L(6.2, a)} px={8} />
      <div style={{ position: "absolute", right: 60, top: 830 }}><Pill at={L(6.2, a)} bg="#fff" color={RED} size={30}>⏳ still loading…</Pill></div>
    </>
  );
};
const Someone: React.FC = () => <Serif at={L(7.3, 6.9)} y={220} size={92} color="#fff">someone on GitHub 👀</Serif>;
const Clever: React.FC = () => {
  const frame = useCurrentFrame(); const a = 8.45;
  return (
    <>
      <Row y={120}><Pill at={2} bg={INK} color={GOLD}>⛏ GITHUB GOLDMINE</Pill></Row>
      <Serif at={L(9.14, a)} y={250} size={130}>a <span style={{ color: OR }}>clever</span> way</Serif>
      <Serif at={L(9.7, a)} y={410} size={96}>around it 💡</Serif>
      <Mascot x={90} y={640} prop="pick" at={L(8.6, a)} px={11} />
      <Burst x={830} y={700} at={L(9.2, a)} items={["✨", "💡", "⭐"]} n={9} dist={150} />
    </>
  );
};

/* "imagine asking Claude to visit 50 websites…" : a small Three.js ring of browser tabs, then the spreadsheet fills */
const TabRing: React.FC = () => {
  const frame = useCurrentFrame();
  const spin = interpolate(frame, [0, 90], [0, Math.PI * 1.4], { ...clamp, easing: Easing.inOut(Easing.cubic) }) + frame * 0.004;
  const N = 14;
  return (
    <ThreeCanvas width={1080} height={560} camera={{ position: [0, 1.6, 7.4], fov: 38 }} style={{ position: "absolute", left: 0, top: 250 }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 6, 5]} intensity={1.3} />
      <group rotation={[0.1, spin, 0]}>
        {Array.from({ length: N }, (_, i) => {
          const ang = (i / N) * Math.PI * 2; const k = interpolate(frame - i * 1.5, [0, 8], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.6)) });
          return (
            <group key={i} position={[Math.sin(ang) * 3, 0, Math.cos(ang) * 3]} rotation={[0, ang, 0]} scale={k}>
              <mesh><boxGeometry args={[1.25, 0.85, 0.05]} /><meshStandardMaterial color="#FFFFFF" roughness={0.6} /></mesh>
              <mesh position={[0, 0.34, 0.03]}><boxGeometry args={[1.25, 0.16, 0.02]} /><meshStandardMaterial color={i % 4 === 0 ? OR : "#E4DED3"} /></mesh>
              <mesh position={[-0.2, 0.02, 0.03]}><boxGeometry args={[0.7, 0.08, 0.02]} /><meshStandardMaterial color="#C9C2B5" /></mesh>
              <mesh position={[-0.05, -0.16, 0.03]}><boxGeometry args={[1.0, 0.08, 0.02]} /><meshStandardMaterial color="#DDD6CA" /></mesh>
            </group>
          );
        })}
      </group>
    </ThreeCanvas>
  );
};
const SITES = ["shop-a.com", "news-b.io", "docs-c.dev", "store-d.net", "blog-e.org", "deals-f.com", "wiki-g.org", "mart-h.co", "review-i.com", "price-j.io"];
const Sheet: React.FC<{ rows: number; x?: number; y?: number; w?: number; at?: number; title?: string }> = ({ rows, x = 90, y = 300, w = 900, at = 0, title = "research.xlsx" }) => {
  const vis = 7; const first = Math.max(0, Math.floor(rows) - vis);
  return (
    <Card x={x} y={y} w={w} h={470} at={at}>
      <MacBar title={title} dark={false} />
      <div style={{ display: "grid", gridTemplateColumns: "70px 1fr 1fr 1fr", fontFamily: MONO, fontSize: 24, color: "#6B6F78", background: "#F7F5F0", borderBottom: "2px solid #E4E0D8" }}>
        {["#", "site", "info", "status"].map((h) => <div key={h} style={{ padding: "10px 14px", fontWeight: 700 }}>{h}</div>)}
      </div>
      {Array.from({ length: vis }, (_, r) => {
        const n = first + r + 1; const filled = n <= rows; const part = Math.min(1, Math.max(0, rows - (n - 1)));
        return <div key={r} style={{ display: "grid", gridTemplateColumns: "70px 1fr 1fr 1fr", fontFamily: MONO, fontSize: 24, color: INK, borderBottom: "1px solid #EEE9E0", height: 47, alignItems: "center", opacity: filled ? 1 : part }}>
          <div style={{ padding: "0 14px", color: "#9AA0AA" }}>{n}</div>
          <div style={{ padding: "0 14px" }}>{SITES[(n - 1) % SITES.length]}</div>
          <div style={{ padding: "0 14px" }}><div style={{ height: 14, width: `${50 + ((n * 37) % 45)}%`, borderRadius: 99, background: "#DDD6CA" }} /></div>
          <div style={{ padding: "0 14px", color: MINT, fontWeight: 700 }}>{filled ? "✓ done" : ""}</div>
        </div>;
      })}
    </Card>
  );
};
const Fifty: React.FC = () => {
  const frame = useCurrentFrame(); const a = 10.3;
  const st = useGsap({ rows: 0, n: 0 }, (tl, s) => {
    tl.to(s, { n: 50, duration: 1.4, ease: "power2.out" }, L(12.62, a) / FPS);
    tl.to(s, { rows: 50, duration: 2.3, ease: "power1.inOut" }, L(13.6, a) / FPS);
  });
  const sheetAt = L(13.3, a); const ringOut = interpolate(frame, [sheetAt - 6, sheetAt], [1, 0], clamp);
  return (
    <>
      <Serif at={L(11.56, a)} y={90} size={92}>Claude, visit <span style={{ color: OR }}>{Math.round(st.n)}</span> sites</Serif>
      {frame < sheetAt && <div style={{ opacity: ringOut }}><TabRing /></div>}
      {frame >= sheetAt - 2 && <Sheet rows={st.rows} at={sheetAt} y={250} />}
      <div style={{ position: "absolute", left: 70, top: 800 }}><Pill at={L(13.6, a)} bg="#fff" color={INK} size={30}>📋 collect info</Pill></div>
      <div style={{ position: "absolute", right: 70, top: 800 }}><Pill at={L(15.94, a)} bg={MINT} size={30}>📊 spreadsheet</Pill></div>
    </>
  );
};
const Simple: React.FC = () => {
  const frame = useCurrentFrame(); const a = 16.55;
  return (
    <>
      <Serif at={L(16.7, a)} y={220} size={130}>sounds <span style={{ color: OR }}>simple</span></Serif>
      <Serif at={L(17.46, a)} y={390} size={100}>right? 🙂</Serif>
      <Mascot x={420} y={560} prop="star" at={L(16.7, a)} px={10} />
    </>
  );
};
const Heavy: React.FC = () => { // "behind the scenes… loading pages and running Chrome"
  const frame = useCurrentFrame(); const a = 17.7;
  const crawl = interpolate(frame, [L(20.98, a), L(22.8, a)], [0.04, 0.31], clamp);
  return (
    <>
      <Serif at={L(17.94, a)} y={90} size={92}>behind the <span style={{ color: OR }}>scenes</span></Serif>
      <Card x={90} y={250} w={900} h={210} at={L(18.9, a)} dark>
        <MacBar title="browser automation" />
        <div style={{ padding: "26px 30px", fontFamily: MONO, fontSize: 30, color: "#C7CBD3", display: "flex", alignItems: "center", gap: 18 }}>
          <Spinner size={40} color={GOLD} /> {frame >= L(20.98, a) ? "loading pages…" : "starting browser…"}
        </div>
      </Card>
      <ChromeBlock x={90} y={500} w={560} h={260} at={L(22.04, a)} />
      <div style={{ position: "absolute", left: 690, top: 520, width: 300 }}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 30, color: INK, opacity: fadeIn(frame, L(20.98, a)) }}>page load</div>
        <div style={{ marginTop: 12, height: 26, borderRadius: 99, background: "#E4DED3", opacity: fadeIn(frame, L(20.98, a)) }}><div style={{ width: `${crawl * 100}%`, height: "100%", borderRadius: 99, background: RED }} /></div>
        <div style={{ marginTop: 16, fontSize: 64, opacity: fadeIn(frame, L(20.68, a)) }}>🐢</div>
      </div>
    </>
  );
};
const Problem: React.FC = () => {
  const frame = useCurrentFrame(); const a = 22.85;
  return (
    <>
      <Serif at={L(23.36, a)} y={150} size={100}>exactly the</Serif>
      <Serif at={L(24.1, a)} y={270} size={170} color={RED}>problem</Serif>
      <Row y={520}><Pill at={L(24.76, a)} bg="#fff" color={INK}>🐙 a GitHub project</Pill><Pill at={L(26.14, a)} bg={MINT}>🛠 trying to solve it</Pill></Row>
      <Mascot x={90} y={690} prop="glass" at={L(24.5, a)} px={9} />
      <div style={{ position: "absolute", left: 820, top: 700, fontSize: 80, opacity: fadeIn(frame, L(24.1, a)), transform: `rotate(${Math.sin(frame / 4) * 6}deg)` }}>🧩</div>
    </>
  );
};
const Reveal: React.FC = () => { // full cream: the real repo
  const frame = useCurrentFrame(); const a = 26.45;
  const stars = interpolate(frame, [L(27.1, a), L(28.2, a)], [0, 39.5], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <Stage>
      <Row y={90}><Pill at={2} bg={INK} color={GOLD}>⛏ GITHUB GOLDMINE</Pill></Row>
      <Serif at={L(27.1, a)} y={190} size={170} color={INK}>Obscura</Serif>
      <Card x={60} y={440} w={960} h={654} at={3}>
        <MacBar title="github.com/h4ckf0r0day/obscura" dark={false} />
        <OffthreadVideo src={staticFile("b/r26/gh_top.mp4")} muted style={{ width: 960, height: 600, objectFit: "cover", objectPosition: "50% 0%" }} />
      </Card>
      <Row y={1140}><Pill at={L(27.1, a)} bg={INK} color={GOLD}>⭐ {stars.toFixed(1)}K stars</Pill><Pill at={L(27.6, a)} bg="#fff" color={INK}>🔓 Apache-2.0</Pill></Row>
      <Mascot x={800} y={1250} prop="star" at={L(27.4, a)} px={8} />
      <Burst x={540} y={1170} at={L(28.2, a)} n={10} items={["⭐", "✨"]} />
    </Stage>
  );
};
const Rust: React.FC = () => {
  const frame = useCurrentFrame(); const a = 29.35;
  const chips: [number, string, string, string][] = [[28.48, "🔓 open source", "#fff", INK], [29.46, "🦀 built in Rust", OR, "#fff"], [31.74, "🤖 for AI agents", INK, "#fff"], [32.6, "⚙️ automation", MINT, "#fff"]];
  return (
    <>
      <Serif at={0} y={110} size={92}>a <span style={{ color: OR }}>browser</span> built</Serif>
      <Serif at={L(30.02, a)} y={220} size={150} color={OR}>in Rust 🦀</Serif>
      {chips.map(([t, txt, bg, c], i) => <div key={i} style={{ position: "absolute", left: i % 2 ? 560 : 90, top: 470 + Math.floor(i / 2) * 110 }}><Pill at={Math.max(1, L(t, a))} bg={bg} color={c} size={38}>{txt}</Pill></div>)}
      <div style={{ position: "absolute", left: 870, top: 760, fontSize: 70, opacity: fadeIn(frame, L(31.74, a)), transform: `translateY(${Math.sin(frame / 6) * 6}px)` }}>🤖</div>
    </>
  );
};
const Attention: React.FC = () => <Serif at={L(34.22, 33.4)} y={220} size={84} color="#fff">this caught my attention 👀</Serif>;
const NoChrome: React.FC = () => {
  const a = 35.3;
  return (
    <>
      <Serif at={L(35.5, a)} y={90} size={96}>doesn't <span style={{ color: OR }}>need</span></Serif>
      <ChromeBlock x={260} y={240} w={560} h={250} at={1} strike={L(36.08, a)} />
      <Row y={560} gap={18}><Pill at={L(36.4, a)} bg={INK} color={GOLD}>🦀 own engine</Pill><Pill at={L(36.6, a)} bg="#fff" color={INK}>⚡ V8 for JS</Pill></Row>
      <Row y={670}><Pill at={L(36.8, a)} bg={MINT} size={30}>🔌 Chrome DevTools Protocol endpoint</Pill></Row>
    </>
  );
};
const BENCH: [string, number, number][] = [["Static HTML", 51, 500], ["JS + XHR + fetch", 84, 800], ["Dynamic scripts", 78, 700]];
const Speed: React.FC = () => { // full cream: the README's page-load table, raced
  const frame = useCurrentFrame(); const a = 37.3; const go = L(38.02, a);
  const ms = Math.max(0, frame - go) * 24; // 24 ms of "page load" per frame, so Chrome visibly crawls
  return (
    <Stage>
      <Serif at={2} y={120} size={120}>page loads</Serif>
      <Serif at={L(39.02, a)} y={250} size={150} color={OR}>~9–10× faster</Serif>
      <div style={{ position: "absolute", left: 70, right: 70, top: 470 }}>
        {BENCH.map(([name, o, c], i) => (
          <div key={i} style={{ marginBottom: 34, opacity: fadeIn(frame, 4 + i * 4) }}>
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: INK, marginBottom: 10 }}>{name}</div>
            {([["Obscura", o, MINT], ["Chrome", c, RED]] as [string, number, string][]).map(([who, v, col]) => {
              const p = Math.min(1, ms / v); const done = p >= 1;
              return <div key={who} style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
                <div style={{ width: 150, fontFamily: MONO, fontSize: 24, color: "#6B6F78" }}>{who}</div>
                <div style={{ flex: 1, height: 34, borderRadius: 99, background: "#E4DED3", overflow: "hidden" }}><div style={{ width: `${p * (v / 800) * 100}%`, minWidth: p > 0 ? 34 : 0, height: "100%", borderRadius: 99, background: col }} /></div>
                <div style={{ width: 140, fontFamily: MONO, fontWeight: 700, fontSize: 28, color: done ? col : "#9AA0AA" }}>{done ? `${who === "Chrome" ? "~" : ""}${v} ms` : "…"}</div>
              </div>;
            })}
          </div>
        ))}
      </div>
      <Card x={160} y={1090} w={760} h={300} at={L(38.6, a)}>
        <MacBar title="obscura · README · Benchmarks" dark={false} />
        <OffthreadVideo src={staticFile("b/r26/gh_bench.mp4")} muted style={{ width: 760, height: 250, objectFit: "cover", objectPosition: "0% 10%" }} />
      </Card>
      <Row y={1420}><Pill at={L(38.4, a)} bg="#fff" color={INK} size={28}>📊 source: Obscura README, page-load benchmarks</Pill></Row>
    </Stage>
  );
};
const Best: React.FC = () => {
  const a = 40.6;
  return (
    <>
      <Serif at={L(40.92, a)} y={250} size={150}>the <span style={{ color: OR }}>best</span> part</Serif>
      <Mascot x={430} y={480} prop="key" at={L(41.0, a)} px={11} />
    </>
  );
};
const CODE = [
  "$ obscura serve --port 9222",
  "",
  "import puppeteer from 'puppeteer-core';",
  "const browser = await puppeteer.connect({",
  "  browserWSEndpoint:",
  "    'ws://127.0.0.1:9222/devtools/browser',",
  "});",
];
const Connect: React.FC = () => {
  const frame = useCurrentFrame(); const a = 41.95;
  const total = CODE.join("\n").length; const typed = Math.round(interpolate(frame, [L(42.3, a), L(46.9, a)], [0, total], clamp));
  let left = typed;
  const linked = frame >= L(48.0, a);
  return (
    <>
      <Row y={70} gap={20}><Pill at={L(43.82, a)} bg="#fff" color={INK} size={38}>🎭 Puppeteer</Pill><Pill at={L(44.64, a)} bg="#fff" color={INK} size={38}>🎬 Playwright</Pill></Row>
      <Card x={60} y={190} w={960} h={430} at={2} dark>
        <MacBar title="your existing script · from the Obscura README" />
        <div style={{ padding: "22px 30px", fontFamily: MONO, fontSize: 29, lineHeight: 1.45, color: "#C7CBD3", whiteSpace: "pre" }}>
          {CODE.map((ln, i) => { const show = ln.slice(0, Math.max(0, left)); left -= ln.length + 1; return <div key={i} style={{ color: ln.startsWith("$") ? GOLD : ln.includes("ws://") ? "#5CF2C8" : "#C7CBD3", minHeight: 42 }}>{show}{left < 0 && left > -ln.length - 2 && frame % 16 < 8 ? "▌" : ""}</div>; })}
        </div>
      </Card>
      <div style={{ position: "absolute", left: 90, top: 660, display: "flex", alignItems: "center", gap: 18, opacity: fadeIn(frame, L(46.4, a)) }}>
        <Pill at={L(46.4, a)} bg="#fff" color={INK} size={32}>⚙️ your automation</Pill>
        <div style={{ width: interpolate(frame, [L(46.6, a), L(47.9, a)], [0, 120], clamp), height: 8, borderRadius: 9, background: linked ? MINT : "#C9C2B5" }} />
      </div>
      <div style={{ position: "absolute", left: 90, top: 760 }}><Pill at={L(48.0, a)} bg={OR} size={40}>🦀 Obscura ✓ connected</Pill></div>
      <Burst x={230} y={790} at={L(48.34, a)} n={8} items={["✨", "⚡"]} dist={150} />
    </>
  );
};
const Lighter: React.FC = () => { // "Claude researching 50 websites using a lighter browser setup…"
  const frame = useCurrentFrame(); const a = 48.95;
  const st = useGsap({ rows: 0 }, (tl, s) => { tl.to(s, { rows: 50, duration: 2.6, ease: "power2.out" }, L(50.9, a) / FPS); });
  return (
    <>
      <Serif at={L(51.76, a)} y={70} size={110}>a <span style={{ color: MINT }}>lighter</span> setup 🪶</Serif>
      <Sheet rows={st.rows} at={L(50.6, a)} y={230} title={`claude · ${Math.round(st.rows)} / 50 websites`} />
      <div style={{ position: "absolute", left: 70, top: 750 }}><Pill at={L(52.94, a)} bg="#fff" color={INK} size={30}>✅ no rewrite needed</Pill></div>
      <div style={{ position: "absolute", right: 60, top: 750, fontSize: 70, opacity: fadeIn(frame, L(52.0, a)), transform: `translateY(${Math.sin(frame / 7) * 10}px) rotate(${Math.sin(frame / 11) * 14}deg)` }}>🪶</div>
    </>
  );
};
const Worth: React.FC = () => {
  const a = 54.85;
  return (
    <>
      <Serif at={L(55.48, a)} y={210} size={120}>worth <span style={{ color: OR }}>testing</span></Serif>
      <Serif at={L(56.1, a)} y={360} size={110}>🧪</Serif>
      <Mascot x={110} y={620} prop="pick" at={2} px={10} />
    </>
  );
};
const Follow: React.FC = () => {
  const a = 62.75;
  return (
    <>
      {(() => { const frame = useCurrentFrame(); const tap = L(63.1, a); const on = frame >= tap; const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp); return <>
        <Row y={110}><div style={{ transform: `scale(${press})` }}><Pill at={1} bg={on ? "#fff" : INK} color={on ? INK : "#fff"}>{on ? "✓ following" : "➕ follow"}</Pill></div></Row>
        <div style={{ position: "absolute", left: interpolate(frame, [0, tap], [760, 590], clamp), top: interpolate(frame, [0, tap], [260, 150], clamp), fontSize: 64, opacity: frame < tap + 18 ? 1 : 0 }}>👆</div>
        <Burst x={540} y={140} at={tap} items={["💛", "✨"]} n={10} dist={170} />
      </>; })()}
      <Serif at={L(63.26, a)} y={220} size={110}>AI with Kalyan</Serif>
      <Row y={400} gap={22}><Pill at={L(63.7, a)} bg="#fff" color={INK}>📸 Instagram</Pill><Pill at={L(64.0, a)} bg={RED} color="#fff">▶ YouTube</Pill></Row>
      <Serif at={L(64.9, a)} y={560} size={88} color={OR}>more GitHub finds 💎</Serif>
      <Mascot x={70} y={700} prop="star" at={L(64.2, a)} px={9} />
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={520}><Pill at={2} bg={INK} color={GOLD}>⛏ GITHUB GOLDMINE</Pill></Row>
        <Serif at={6} y={640} size={170}>Obscura</Serif>
        <Row y={880}><Pill at={12} bg={OR}>💬 comment CLAUDE</Pill></Row>
        <Row y={980}><Pill at={18} bg="#fff" color={INK} size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
        <Mascot x={470} y={1120} prop="pick" at={14} px={11} />
      </div>
    </Stage>
  );
};

/* ---------- premium layer: Higgsfield clips (see demo/ASSETS.md) ---------- */
type AiClip = { a: number; b: number; src: string; from: number; tag?: string };
const AI: AiClip[] = [
  { a: 2.95, b: 4.85, src: "b/r26/ai_slow.mp4", from: 0.6, tag: "🐢 so slow…" },
  { a: 48.95, b: 50.6, src: "b/r26/ai_fast.mp4", from: 0.5, tag: "🤖 50 websites → 1 sheet" },
];
const AiShot: React.FC<{ c: AiClip }> = ({ c }) => {
  const frame = useCurrentFrame(); const dur = f(c.b - c.a);
  const z = interpolate(frame, [0, dur], [1.0, 1.08], clamp);
  const k = Math.min(interpolate(frame, [0, 4], [0, 1], clamp), interpolate(frame, [dur - 3, dur], [1, 0], clamp));
  return (
    <AbsoluteFill style={{ opacity: k, background: CREAM }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
      {c.tag && <Row y={170}><Pill at={4} bg={INK} color={GOLD} size={46}>{c.tag}</Pill></Row>}
    </AbsoluteFill>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 1.94, kind: "face", C: Start },
  { a: 1.94, b: 4.85, kind: "split", C: Slow },
  { a: 4.85, b: 6.9, kind: "split", C: Tabs },
  { a: 6.9, b: 8.45, kind: "face", C: Someone },
  { a: 8.45, b: 10.3, kind: "split", C: Clever },
  { a: 10.3, b: 16.55, kind: "split", C: Fifty },
  { a: 16.55, b: 17.7, kind: "split", C: Simple },
  { a: 17.7, b: 22.85, kind: "split", C: Heavy },
  { a: 22.85, b: 26.45, kind: "split", C: Problem },
  { a: 26.45, b: 29.35, kind: "full", C: Reveal },
  { a: 29.35, b: 33.4, kind: "split", C: Rust },
  { a: 33.4, b: 35.3, kind: "face", C: Attention },
  { a: 35.3, b: 37.3, kind: "split", C: NoChrome },
  { a: 37.3, b: 40.6, kind: "full", C: Speed },
  { a: 40.6, b: 41.95, kind: "split", C: Best },
  { a: 41.95, b: 48.95, kind: "split", C: Connect },
  { a: 48.95, b: 54.85, kind: "split", C: Lighter },
  { a: 54.85, b: 56.5, kind: "split", C: Worth },
  { a: 56.5, b: 62.75, kind: "face" },
  { a: 62.75, b: D.duration, kind: "split", C: Follow },
  { a: D.duration, b: END, kind: "full", C: Outro },
];
const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b) ?? SEGS[SEGS.length - 1];

/* split: cream top graphics + speaker in a rounded bottom card, head popping out over the graphics */
const SplitShot: React.FC<{ offset: number; children: React.ReactNode }> = ({ offset, children }) => {
  const frame = useCurrentFrame(); const t = (frame + offset) / FPS; const p = placement(t);
  const vw = 1080 * SC, vh = 1920 * SC;
  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 40 }}>{children}</div>
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", boxShadow: "0 30px 60px rgba(40,30,20,0.22)", background: "#000" }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
      </div>
      {/* the pop-out: the cut-out person, only above the card edge */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 2, overflow: "hidden", filter: "drop-shadow(0 10px 14px rgba(40,30,20,0.25))" }}>
        <OffthreadVideo src={staticFile(MATTE)} transparent muted startFrom={offset} style={{ position: "absolute", left: p.left, top: p.top, width: vw, height: vh }} />
      </div>
    </Stage>
  );
};
const Shot: React.FC<{ s: Seg; prev?: Seg }> = ({ s, prev }) => {
  const frame = useCurrentFrame(); const { durationInFrames: dur } = useVideoConfig(); void dur;
  const k = prev && prev.kind === s.kind ? 1 : interpolate(frame, [0, 5], [0, 1], clamp);
  const z = prev && prev.kind === s.kind ? 1 : interpolate(frame, [0, 8], [1.04, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const off = f(s.a);
  return (
    <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
      {s.kind === "split" ? <SplitShot offset={off}>{s.C && <s.C />}</SplitShot> : s.kind === "full" ? (s.C ? <s.C /> : null) : s.C ? <s.C /> : null}
    </AbsoluteFill>
  );
};


/* captions: bold white word chunks over the chest (face/split), a black pill on full graphics */
const chunks = chunkWords(D.words, 3, 16);
const KEY = /^(Obscura|CLAUDE|Claude|Chrome|Rust|GitHub|Puppeteer|Playwright|50|slow|lighter|faster)/i;
const CTA = [56.55, 62.7];
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= CTA[0] && t < CTA[1]) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t); const inCut = AI.some((c) => t >= c.a && t < c.b);
  const top = inCut ? 1500 : s.kind === "split" ? 1640 : s.kind === "face" ? 1450 : 1700;
  return (
    <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px", ...(s.kind === "full" && !inCut ? { background: INK, borderRadius: 999, padding: "10px 30px" } : {}) }}>
        {c.words.map((w, i) => {
          const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 68, letterSpacing: -1.5, color: KEY.test(word) ? GOLD : "#fff", opacity: on ? 1 : 0.55, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block", textShadow: s.kind === "full" && !inCut ? undefined : "0 4px 14px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.8)" }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel26: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const sfx: [number, string, number][] = [
    [0.05, "pop", 0.12], [0.7, "ding", 0.08], [1.94, "swish", 0.07], [2.4, "pop", 0.1], [2.95, "impact", 0.07], [3.4, "8bit_gameover", 0.05],
    [4.85, "whoosh", 0.06], [5.5, "pop", 0.08], [5.9, "pop", 0.08], [6.2, "blip", 0.08], [6.9, "pop", 0.1], [8.45, "click", 0.1], [9.2, "ding", 0.09],
    [10.3, "swish", 0.07], [11.56, "pop", 0.09], [12.62, "riser", 0.05], [13.3, "click", 0.1], [13.6, "typing", 0.09], [15.94, "8bit_coin", 0.07],
    [16.55, "click", 0.09], [17.7, "whoosh", 0.06], [18.9, "pop", 0.09], [22.04, "impact", 0.07], [22.85, "click", 0.09], [24.1, "glitch", 0.06],
    [26.45, "swish", 0.07], [27.1, "8bit_coin", 0.08], [28.2, "ding", 0.1], [29.35, "click", 0.09], [30.02, "pop", 0.1], [31.74, "pop", 0.08], [32.6, "pop", 0.08],
    [33.4, "pop", 0.09], [35.3, "click", 0.09], [36.08, "glitch", 0.07], [36.4, "pop", 0.08], [37.3, "swish", 0.07], [38.02, "riser", 0.05], [38.25, "ding", 0.08],
    [40.6, "click", 0.09], [41.0, "8bit_powerup", 0.06], [42.3, "typing", 0.1], [43.82, "pop", 0.09], [44.64, "pop", 0.09], [48.0, "8bit_coin", 0.08],
    [48.95, "whoosh", 0.06], [50.6, "click", 0.09], [50.9, "typing", 0.08], [52.0, "swish", 0.06], [54.85, "click", 0.09], [56.1, "pop", 0.1],
    [62.75, "click", 0.1], [63.1, "pop", 0.1], [D.duration + 0.05, "8bit_levelup", 0.08],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf})`, transformOrigin: "50% 38%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((s, i) => (s.kind === "face" && !s.C ? null : (
        <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
          {s.kind === "face" ? s.C && <s.C /> : <Shot s={s} prev={SEGS[i - 1]} />}
        </Sequence>
      )))}
      {AI.map((c, i) => <Sequence key={`ai${i}`} from={f(c.a)} durationInFrames={f(c.b) - f(c.a)}><AiShot c={c} /></Sequence>)}
      <Captions />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r26_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
