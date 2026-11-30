import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r18_words.json";
import face from "../public/r/r18_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 18: American Express Platinum Card (Australia), edited for a client in the Cream Pop-out style (no series badge, no
   AI with Kalyan branding). Facts on screen checked 30 Nov 2026 on americanexpress.com/en-au/credit-cards/the-platinum-card/:
   annual fee $1,450 p.a., $450 travel credit, up to $400 dining credits, 1,550+ airport lounges, complimentary travel insurance.
   The recorded "300,000 bonus points" lines were cut (the page shows 150,000). Times = seconds on the 59.43 s cut + 2.8 s end card. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
const BASE = "r/r18fx_aroll.mp4";
const MATTE = "r/r18_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R18_FRAMES = Math.ceil(END * FPS);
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
  const top = Math.max(CARD.y + CARD.h - 1920 * SC + 2, CARD.y - 130 - hairTop * SC); // head rises above the card edge; video always fills the card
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

/* ---------- beats (top area is 0..~990 in split shots) ---------- */
const useAbs = (a: number) => useCurrentFrame() / FPS + a; // absolute time on the cut inside a segment
const Open: React.FC = () => ( // full face opening
  <>
    <Serif at={L(2.1, 0)} y={230} size={130} color="#fff">$1,450</Serif>
    <Serif at={L(3.2, 0)} y={380} size={70} color="#fff">a year? 😳</Serif>
  </>
);
const Worth: React.FC = () => { // "that could actually give you more than $3,000 worth of benefits? Sounds interesting, right?"
  const a = 3.7; const frame = useCurrentFrame();
  const icons = ["✈️", "🍽️", "🛋️", "🏨", "🛡️"];
  return (
    <>
      <Serif at={L(3.9, a)} y={80} size={96}>is it <span style={{ color: OR }}>worth it?</span> 🤔</Serif>
      <Card x={90} y={300} w={360} h={300} at={L(4.1, a)}>
        <div style={{ textAlign: "center", paddingTop: 36 }}><div style={{ fontSize: 90 }}>🏷️</div><div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 56, color: RED }}>$1,450</div><div style={{ fontFamily: MONO, fontSize: 26, color: "#6B6F78" }}>annual fee</div></div>
      </Card>
      <div style={{ position: "absolute", left: 480, top: 400, fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 80, color: INK, opacity: fadeIn(frame, L(4.6, a)) }}>vs</div>
      <Card x={630} y={300} w={360} h={300} at={L(5.2, a)}>
        <div style={{ textAlign: "center", paddingTop: 30 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, padding: "0 30px" }}>{icons.map((ic, i) => <span key={i} style={{ fontSize: 58, opacity: fadeIn(frame, L(5.3, a) + i * 4), transform: `scale(${pop(frame, L(5.3, a) + i * 4)})`, display: "inline-block" }}>{ic}</span>)}</div>
          <div style={{ fontFamily: MONO, fontSize: 26, color: "#6B6F78", marginTop: 12 }}>the benefits</div>
        </div>
      </Card>
      <Mascot x={80} y={660} prop="glass" at={L(6.0, a)} px={9} />
    </>
  );
};
const Page: React.FC = () => { // full cream: the official Amex AU page (fee + key info)
  const a = 8.05;
  return (
    <Stage>
      <Serif at={L(8.4, a)} y={150} size={104}>Amex <span style={{ color: OR }}>Platinum</span></Serif>
      <Card x={60} y={330} w={960} h={654} at={2}>
        <MacBar title="americanexpress.com/en-au · The Platinum Card" dark={false} />
        <OffthreadVideo src={staticFile("b/r18/amex_page.mp4")} muted style={{ width: 960, height: 600, objectFit: "cover", objectPosition: "50% 0%" }} />
      </Card>
      <Row y={1040}><Pill at={L(9.9, a)} bg={INK} color={GOLD}>🇦🇺 Australia</Pill><Pill at={L(10.2, a)} bg="#fff" color={INK}>💳 annual fee $1,450</Pill></Row>
    </Stage>
  );
};
/* the running receipt: fee minus the two credits = effective cost */
const Receipt: React.FC<{ a: number; glow?: boolean; total?: boolean }> = ({ a, glow, total }) => {
  const t = useAbs(a); const frame = useCurrentFrame();
  const line = (label: string, val: string, at: number, color: string, hl?: boolean) => {
    if (t < at) return null; const k = pop(frame, f(at - a), 8);
    return <div style={{ display: "flex", justifyContent: "space-between", padding: "16px 0", borderBottom: "2px dashed #E4E0D8", opacity: k, transform: `translateX(${(1 - k) * 30}px)`, background: hl ? "rgba(22,169,116,0.10)" : undefined }}><span>{label}</span><span style={{ color, fontWeight: 800 }}>{val}</span></div>;
  };
  return (
    <Card x={110} y={150} w={860} h={total ? 560 : 470} at={-30}>
      <div style={{ padding: "26px 40px", fontFamily: MONO, fontSize: 36, color: INK }}>
        <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 34, letterSpacing: 4, color: "#6B6F78", marginBottom: 6 }}>🧾 THE MATHS</div>
        {line("Annual fee", "$1,450", 13.3, RED)}
        {line("✈️ Travel credit", "– $450", 17.9, MINT, glow)}
        {line("🍽️ Dining credits", "– $400", 19.36, MINT, glow)}
        {total && t >= 31.9 && <div style={{ display: "flex", justifyContent: "space-between", padding: "18px 0", fontSize: 44, fontWeight: 800 }}><span>Effective cost</span><span style={{ color: OR }}>$600</span></div>}
      </div>
    </Card>
  );
};
const Maths1: React.FC = () => { const a = 10.85; return <><Receipt a={a} /><Serif at={L(13.3, a)} y={690} size={84} color={OR}>let's do the maths 🧮</Serif><Mascot x={860} y={800} prop="key" at={L(13.6, a)} px={7} /></>; };
const Maths2: React.FC = () => { const a = 16.3; return <><Receipt a={a} /><Burst x={830} y={330} at={L(17.95, a)} items={["✈️", "✨"]} n={8} dist={160} /><Burst x={830} y={420} at={L(19.4, a)} items={["🍽️", "✨"]} n={8} dist={160} /></>; };
const Maths3: React.FC = () => { const a = 27.1; return <><Receipt a={a} glow /><Serif at={L(27.3, a)} y={690} size={78} color={MINT}>actually use them ✅</Serif></>; };
const Perks: React.FC = () => { // full cream: lounges, hotel, insurance (from the official page)
  const a = 21.2;
  return (
    <Stage>
      <Card x={60} y={150} w={960} h={654} at={2}>
        <MacBar title="americanexpress.com/en-au · Key Benefits" dark={false} />
        <OffthreadVideo src={staticFile("b/r18/amex_page.mp4")} muted startFrom={60} style={{ width: 960, height: 600, objectFit: "cover", objectPosition: "50% 0%" }} />
      </Card>
      <Row y={860}><Pill at={L(22.2, a)} bg={INK} color={GOLD}>🛋️ 1,550+ airport lounges</Pill></Row>
      <Row y={960}><Pill at={L(24.76, a)} bg="#fff" color={INK}>🏨 hotel membership benefits</Pill></Row>
      <Row y={1060}><Pill at={L(25.74, a)} bg={MINT}>🛡️ complimentary travel insurance</Pill></Row>
      <Row y={1170}><Pill at={L(22.6, a)} bg="#fff" color="#6B6F78" size={24}>source: Amex Australia website, checked 30 Nov 2026 · T&Cs apply</Pill></Row>
    </Stage>
  );
};
const Six: React.FC = () => { // "$600" odometer
  const a = 30.3; const frame = useCurrentFrame();
  const v = Math.round(interpolate(frame, [L(31.9, a), L(32.4, a)], [1450, 600], { ...clamp, easing: Easing.out(Easing.cubic) }));
  return (
    <>
      <Serif at={L(31.9, a)} y={140} size={200} color={OR}>${v.toLocaleString()}</Serif>
      <Serif at={L(32.0, a)} y={380} size={64}>effective cost a year*</Serif>
      <div style={{ position: "absolute", left: 0, right: 0, top: 500, textAlign: "center", fontFamily: MONO, fontSize: 24, color: "#6B6F78", opacity: fadeIn(frame, L(32.1, a)) }}>*only if you use both credits in full</div>
      <Burst x={540} y={280} at={L(32.4, a)} items={["💰", "✨", "🪙"]} n={10} dist={260} />
    </>
  );
};
const Trick: React.FC = () => { // "maximize your benefits without spending more than you normally would"
  const a = 32.7; const frame = useCurrentFrame();
  const h1 = interpolate(frame, [L(34.9, a), L(35.6, a)], [0, 320], { ...clamp, easing: Easing.out(Easing.cubic) });
  const h2 = interpolate(frame, [L(33.7, a), L(34.5, a)], [0, 460], { ...clamp, easing: Easing.out(Easing.back(1.3)) });
  return (
    <>
      <Serif at={L(32.9, a)} y={70} size={92}>don't <span style={{ color: RED }}>spend more</span></Serif>
      <div style={{ position: "absolute", left: 200, top: 740 - h1, width: 240, height: h1, borderRadius: 18, background: "repeating-linear-gradient(180deg, #A9ADB5 0 14px, #DAD6CE 14px 24px)" }} />
      <div style={{ position: "absolute", left: 640, top: 740 - h2, width: 240, height: h2, borderRadius: 18, background: `repeating-linear-gradient(180deg, ${MINT} 0 14px, #BFEBD9 14px 24px)` }} />
      <div style={{ position: "absolute", left: 160, width: 320, top: 755, textAlign: "center", fontFamily: MONO, fontWeight: 700, fontSize: 28, color: "#6B6F78" }}>your normal spend</div>
      <div style={{ position: "absolute", left: 600, width: 320, top: 755, textAlign: "center", fontFamily: MONO, fontWeight: 700, fontSize: 28, color: MINT }}>value you get back</div>
    </>
  );
};
const Score: React.FC = () => { // credit score gauge
  const a = 37.2; const frame = useCurrentFrame();
  const ang = interpolate(frame, [L(39.9, a), L(40.9, a)], [-70, 55], { ...clamp, easing: Easing.out(Easing.back(1.2)) });
  return (
    <>
      <Serif at={L(37.4, a)} y={70} size={86}>pay it <span style={{ color: MINT }}>in full</span> ✅</Serif>
      <svg style={{ position: "absolute", left: 240, top: 260 }} width={600} height={340} viewBox="0 0 600 340">
        <path d="M 60 300 A 240 240 0 0 1 540 300" fill="none" stroke="#EEEAE2" strokeWidth={48} strokeLinecap="round" />
        <path d="M 60 300 A 240 240 0 0 1 300 60" fill="none" stroke={RED} strokeWidth={48} strokeLinecap="round" opacity={0.35} />
        <path d="M 300 60 A 240 240 0 0 1 540 300" fill="none" stroke={MINT} strokeWidth={48} strokeLinecap="round" opacity={0.6} />
        <g transform={`rotate(${ang} 300 300)`}><line x1={300} y1={300} x2={300} y2={95} stroke={INK} strokeWidth={14} strokeLinecap="round" /></g>
        <circle cx={300} cy={300} r={22} fill={INK} />
      </svg>
      <Row y={640}><Pill at={L(39.7, a)} bg="#fff" color={INK}>📈 credit score</Pill></Row>
      <Mascot x={60} y={700} prop="star" at={L(40.5, a)} px={8} />
    </>
  );
};
const Value: React.FC = () => <Serif at={L(43.5, 41.3)} y={230} size={100} color="#fff">value &gt; spending</Serif>;
const Disclaimer: React.FC = () => {
  const a = 46.1; const frame = useCurrentFrame();
  const item = (txt: string, at: number) => { const on = frame >= L(at, a); return <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "14px 0", opacity: fadeIn(frame, L(at, a) - 6) }}><span style={{ width: 46, height: 46, borderRadius: 12, border: `4px solid ${on ? MINT : "#C9C2B5"}`, background: on ? MINT : "#fff", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 900, transform: `scale(${on ? pop(frame, L(at, a), 6) : 1})` }}>{on ? "✓" : ""}</span><span>{txt}</span></div>; };
  return (
    <>
      <Card x={90} y={110} w={900} h={640} at={2}>
        <div style={{ padding: "34px 44px", fontFamily: INTER, fontSize: 40, color: INK }}>
          <div style={{ fontWeight: 900, fontSize: 50 }}>ⓘ Not financial advice</div>
          <div style={{ fontFamily: MONO, fontSize: 26, color: "#6B6F78", margin: "10px 0 20px" }}>for information only · do your own research</div>
          {item("Fits your spending habits", 51.1)}
          {item("Fits your personal circumstances", 52.5)}
          {item("Check the latest T&Cs and offer", 47.6)}
        </div>
      </Card>
    </>
  );
};
const Follow: React.FC = () => {
  const a = 57.9; const frame = useCurrentFrame(); const tap = L(58.4, a); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      <Row y={140}><div style={{ transform: `scale(${press})` }}><Pill at={2} bg={on ? "#fff" : INK} color={on ? INK : "#fff"} size={44}>{on ? "✓ following" : "➕ follow"}</Pill></div></Row>
      <div style={{ position: "absolute", left: interpolate(frame, [0, tap], [760, 590], clamp), top: interpolate(frame, [0, tap], [300, 180], clamp), fontSize: 64, opacity: frame < tap + 18 ? 1 : 0 }}>👆</div>
      <Burst x={540} y={170} at={tap} items={["💳", "✨"]} n={10} dist={170} />
      <Serif at={4} y={300} size={90}>more <span style={{ color: OR }}>card hacks</span> 💳</Serif>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Serif at={4} y={600} size={150}>Amex <span style={{ color: OR }}>Platinum</span></Serif>
        <Row y={830}><Pill at={10} bg={OR}>💬 comment CARD</Pill></Row>
        <Row y={930}><Pill at={16} bg="#fff" color={INK} size={32}>➕ follow for more card hacks</Pill></Row>
        <Row y={1030}><Pill at={20} bg="#fff" color="#6B6F78" size={24}>Not financial advice · T&Cs apply</Pill></Row>
        <Mascot x={470} y={1150} prop="star" at={14} px={11} />
      </div>
    </Stage>
  );
};


/* ---------- premium layer: AI opening shot + stock "meme moment" cutaways ---------- */
const Scribble: React.FC<{ kind: "arrow" | "circle"; x: number; y: number; w: number; h: number; rot?: number }> = ({ kind, x, y, w, h, rot = 0 }) => {
  const frame = useCurrentFrame(); const k = interpolate(frame, [2, 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const d = kind === "circle"
    ? `M ${w * 0.5} 6 C ${w * 0.95} 4, ${w - 4} ${h * 0.75}, ${w * 0.55} ${h - 6} C ${w * 0.1} ${h - 2}, 4 ${h * 0.35}, ${w * 0.35} 10 C ${w * 0.5} 4, ${w * 0.62} 8, ${w * 0.66} 14`
    : `M 10 10 C ${w * 0.3} ${h * 0.1}, ${w * 0.75} ${h * 0.35}, ${w - 20} ${h - 30} M ${w - 20} ${h - 30} L ${w - 70} ${h - 46} M ${w - 20} ${h - 30} L ${w - 36} ${h - 86}`;
  return <svg style={{ position: "absolute", left: x, top: y, transform: `rotate(${rot}deg)`, overflow: "visible" }} width={w} height={h}><path d={d} fill="none" stroke={RED} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} style={{ filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.35))" }} /></svg>;
};
type Cut = { a: number; b: number; src: string; from: number; tag?: string; land?: boolean; mark?: { kind: "arrow" | "circle"; x: number; y: number; w: number; h: number; rot?: number }; pos?: string };
const CUTS: Cut[] = [ // one stock meme moment
  { a: 7.25, b: 8.05, src: "b/r18/mx36080.mp4", from: 15.0, land: true },
];
const CutShot: React.FC<{ c: Cut }> = ({ c }) => {
  const frame = useCurrentFrame(); const z = interpolate(frame, [0, f(c.b - c.a)], [1.08, 1.0], clamp);
  const k = interpolate(frame, [0, 3], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ opacity: k, background: "#000" }}>
      {c.land ? <>
        <AbsoluteFill style={{ filter: "blur(28px) brightness(0.55)", transform: "scale(1.15)" }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
        <div style={{ position: "absolute", left: 0, top: 560, width: 1080, height: 608, transform: `scale(${z})`, boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: 1080, height: 608, objectFit: "cover" }} /></div>
      </> : <AbsoluteFill style={{ transform: `scale(${z})` }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: c.pos ?? "50% 50%" }} /></AbsoluteFill>}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.25), transparent 25%, transparent 70%, rgba(0,0,0,0.45))" }} />
      {c.mark && <Scribble {...c.mark} />}
      {c.tag && <Row y={330}><Pill at={3} bg={INK} color={GOLD} size={46}>{c.tag}</Pill></Row>}
    </AbsoluteFill>
  );
};
const OPEN_END = 0; // the AI shot now lands on the "tokens wasted" line, not the opening
type AiClip = { a: number; b: number; src: string; from: number; tag?: string };
const AI: AiClip[] = [ // Higgsfield-generated clips (see demo/ASSETS.md): 28 + 10 + 10 = 48 credits
  { a: 10.85, b: 12.9, src: "b/r18/ai_hero.mp4", from: 0, tag: "😰 too expensive?" },
  { a: 16.35, b: 17.9, src: "b/r18/ai_wallet.mp4", from: 0, tag: "✈️ $450 travel credit" },
  { a: 30.3, b: 31.9, src: "b/r18/ai_coins.mp4", from: 0, tag: "✂️ $1,450 → $600" },
];
const AiShot: React.FC<{ c: AiClip }> = ({ c }) => {
  const frame = useCurrentFrame(); const dur = f(c.b - c.a);
  const z = interpolate(frame, [0, dur], [1.0, 1.08], clamp);
  const k = Math.min(interpolate(frame, [0, 4], [0, 1], clamp), interpolate(frame, [dur - 4, dur], [1, 0], clamp));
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
  { a: 0, b: 3.7, kind: "face", C: Open },
  { a: 3.7, b: 8.05, kind: "split", C: Worth },
  { a: 8.05, b: 10.85, kind: "full", C: Page },
  { a: 10.85, b: 16.3, kind: "split", C: Maths1 },
  { a: 16.3, b: 21.2, kind: "split", C: Maths2 },
  { a: 21.2, b: 27.1, kind: "full", C: Perks },
  { a: 27.1, b: 30.3, kind: "split", C: Maths3 },
  { a: 30.3, b: 32.7, kind: "split", C: Six },
  { a: 32.7, b: 37.2, kind: "split", C: Trick },
  { a: 37.2, b: 41.3, kind: "split", C: Score },
  { a: 41.3, b: 46.1, kind: "face", C: Value },
  { a: 46.1, b: 53.6, kind: "split", C: Disclaimer },
  { a: 53.6, b: 57.9, kind: "face" },
  { a: 57.9, b: D.duration, kind: "split", C: Follow },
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
const KEY = /^(\$|card|Amex|Platinum|credits?|lounges|CARD|value|1,500|insurance)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 53.8 && t < 57.9) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t); const inCut = CUTS.some((c) => t >= c.a && t < c.b) || AI.some((c) => t >= c.a && t < c.b);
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

export const Reel18: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    [0.05, "pop", 0.12], [2.1, "impact", 0.07], [3.7, "swish", 0.07], [5.3, "pop", 0.1], [7.25, "whoosh", 0.06], [8.05, "swish", 0.07], [9.9, "click", 0.1],
    [10.85, "impact", 0.09], [11.4, "riser", 0.05], [13.3, "click", 0.1], [16.35, "whoosh", 0.07], [17.95, "8bit_coin", 0.08], [19.4, "8bit_coin", 0.08],
    [21.2, "swish", 0.07], [22.2, "pop", 0.1], [24.76, "pop", 0.1], [25.74, "pop", 0.1], [27.3, "ding", 0.1], [30.3, "whoosh", 0.07], [31.9, "8bit_coin", 0.09],
    [32.4, "ding", 0.1], [33.7, "click", 0.1], [39.9, "riser", 0.05], [40.9, "ding", 0.1], [43.5, "pop", 0.1], [47.6, "click", 0.1], [51.1, "click", 0.1], [52.5, "click", 0.1],
    [58.4, "pop", 0.12], [D.duration + 0.05, "8bit_levelup", 0.08],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf * 1.55})`, transformOrigin: "55% 60%" }}>
        <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {SEGS.map((s, i) => (s.kind === "face" && !s.C ? null : (
        <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
          {s.kind === "face" ? s.C && <s.C /> : <Shot s={s} prev={SEGS[i - 1]} />}
        </Sequence>
      )))}
      {CUTS.map((c, i) => <Sequence key={`c${i}`} from={f(c.a)} durationInFrames={f(c.b) - f(c.a)}><CutShot c={c} /></Sequence>)}
      {AI.map((c, i) => <Sequence key={`ai${i}`} from={f(c.a)} durationInFrames={f(c.b) - f(c.a)}><AiShot c={c} /></Sequence>)}
      <Captions />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r18_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
