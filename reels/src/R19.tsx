import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../public/r/r19_words.json";
import face from "../public/r/r19_face.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk, Typewriter } from "./lib";
import { clamp } from "./split";

/* Reel 19: Cloudflare security-audit skill (AI with Kalyan, GitHub Goldmine). Style: dark security HUD -- near-black stage with a green
   grid and scanlines, neon-green terminal text, red only for danger, HUD corner brackets, glitch titles; speaker in a "camera feed" card
   with a REC dot and the head popping out. Facts checked 2 Dec 2026 on github.com/cloudflare/security-audit-skill: 81.4k stars, MIT,
   six-phase audit (recon, hunting, validation, structured output, independent verification, reporting -> REPORT.md).
   Install: npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit. Times = seconds on the 47.56 s cut. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cx: number[]; cy: number[]; h: number[] };
const BASE = "r/r19fx_aroll.mp4";
const MATTE = "r/r19_matte.webm";
const OUTRO = 3.0;
const END = D.duration + OUTRO;
export const R19_FRAMES = Math.ceil(END * FPS);
const GREEN = "#2BFF88"; const CREAM = "#060A08", INK = "#04120B", OR = "#D9693F", MINT = "#16A974", RED = "#E5484D", GOLD = "#E9B949";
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
const SC = 1.1;
const placement = (t: number) => {
  const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  const vw = 1080 * SC, vh = 1920 * SC;
  const top = Math.max(CARD.y + CARD.h - vh + 2, CARD.y - 200 - hairTop * SC); // head rises above the card edge; video always fills the card
  const left = Math.min(CARD.x, Math.max(CARD.x + CARD.w - vw, 540 - smooth(FT.cx, t) * SC)); // keep the face centred
  return { left, top };
};

/* ---------- shared look ---------- */
const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 35%, #0D1A13 0%, #060A08 70%)" }}>
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(43,255,136,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(43,255,136,0.06) 1px, transparent 1px)", backgroundSize: "60px 60px", backgroundPosition: `0 ${frame * 0.5}px` }} />
      <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 2px, transparent 2px 4px)" }} />
      {children}
    </AbsoluteFill>
  );
};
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
  return <div style={{ position: "absolute", left: center ? 0 : x, right: center ? 0 : undefined, top: y, textAlign: center ? "center" : "left", fontFamily: MONO, fontWeight: 800, fontSize: size, lineHeight: 1.05, letterSpacing: -2, textShadow: "0 0 24px rgba(43,255,136,0.25)", color, opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 30}px) scale(${0.9 + 0.1 * k}) rotate(${rot}deg)` }}>{children}</div>;
};
const Pill: React.FC<{ at: number; bg?: string; color?: string; children: React.ReactNode; size?: number }> = ({ at, bg = INK, color = "#fff", children, size = 34 }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at);
  if (frame < at) return null;
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 24px", borderRadius: 999, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, boxShadow: "0 0 24px rgba(43,255,136,0.18)", border: "1px solid rgba(43,255,136,0.35)", transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.5) }}>{children}</div>;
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

/* ---------- beats: dark security HUD (top area is 0..~990 in split shots) ---------- */
const useAbs = (a: number) => useCurrentFrame() / FPS + a;
const HudBox: React.FC<{ x: number; y: number; w: number; h: number; color?: string; at?: number; children?: React.ReactNode }> = ({ x, y, w, h, color = GREEN, at = 0, children }) => {
  const frame = useCurrentFrame(); const k = pop(frame, at, 8); if (frame < at) return null;
  const c = (s: React.CSSProperties) => <div style={{ position: "absolute", width: 26, height: 26, borderColor: color, borderStyle: "solid", borderWidth: 0, ...s }} />;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: Math.min(1, k * 1.5), transform: `scale(${0.94 + 0.06 * k})`, background: "rgba(8,18,13,0.88)", border: `1px solid ${color}44`, borderRadius: 14, boxShadow: `0 0 40px ${color}22` }}>
      {c({ left: -2, top: -2, borderLeftWidth: 4, borderTopWidth: 4 })}{c({ right: -2, top: -2, borderRightWidth: 4, borderTopWidth: 4 })}
      {c({ left: -2, bottom: -2, borderLeftWidth: 4, borderBottomWidth: 4 })}{c({ right: -2, bottom: -2, borderRightWidth: 4, borderBottomWidth: 4 })}
      {children}
    </div>
  );
};
const Glitch: React.FC<{ at: number; children: React.ReactNode; y: number; size?: number; color?: string }> = ({ at, children, y, size = 96, color = RED }) => {
  const frame = useCurrentFrame(); if (frame < at) return null;
  const j = frame - at < 10 ? (frame % 3) * 6 - 6 : 0;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: MONO, fontWeight: 800, fontSize: size, color, letterSpacing: -1, textShadow: `${j}px 0 0 #00E5FF, ${-j}px 0 0 #FF2D55, 0 0 30px ${color}88`, opacity: pop(frame, at, 4) }}>{children}</div>
  );
};
const Open: React.FC = () => ( // full face opening with HUD brackets
  <>
    <Row y={150}><Pill at={2} bg="rgba(8,18,13,0.85)" color={GREEN}>▶ app_status: LIVE</Pill></Row>
    <Serif at={L(0.3, 0)} y={250} size={92} color="#fff">your AI-built app</Serif>
    <Serif at={L(1.5, 0)} y={360} size={84} color={GREEN}>looks perfect ✓</Serif>
  </>
);
const ShopApp: React.FC = () => { // "the buttons work, the checkout works, brilliant"
  const a = 2.2; const frame = useCurrentFrame();
  const tick = (at: number) => frame >= L(at, a) ? <span style={{ color: GREEN, marginLeft: 14, display: "inline-block", transform: `scale(${pop(frame, L(at, a), 6)})` }}>✓</span> : null;
  return (
    <>
      <HudBox x={210} y={90} w={660} h={640} at={0}>
        <div style={{ padding: 34, fontFamily: INTER, color: "#E8FFF1" }}>
          <div style={{ fontFamily: MONO, fontSize: 24, color: "#6E8B7A" }}>myshop.app</div>
          <div style={{ height: 170, borderRadius: 16, marginTop: 16, background: "linear-gradient(135deg,#1C3B2C,#0E1D16)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 110 }}>👟</div>
          <div style={{ fontWeight: 900, fontSize: 40, marginTop: 18 }}>Runner Pro · $89</div>
          <div style={{ marginTop: 22, padding: "18px 0", borderRadius: 14, background: GREEN, color: "#04120B", textAlign: "center", fontWeight: 900, fontSize: 36 }}>Add to cart{tick(2.28)}</div>
          <div style={{ marginTop: 16, padding: "18px 0", borderRadius: 14, border: `2px solid ${GREEN}`, textAlign: "center", fontWeight: 900, fontSize: 36 }}>Checkout{tick(3.28)}</div>
        </div>
      </HudBox>
      <Burst x={540} y={420} at={L(4.2, a)} items={["✨", "✅"]} n={10} dist={300} />
      <Row y={760}><Pill at={L(4.2, a)} bg={GREEN} color="#04120B">brilliant ✨</Pill></Row>
    </>
  );
};
const Orders: React.FC = () => { // "what if someone can open another customer's order?"
  const a = 4.75; const t = useAbs(a); const frame = useCurrentFrame();
  const swap = t >= 7.6; const id = swap ? 1043 : 1042;
  return (
    <>
      <Serif at={L(4.9, a)} y={60} size={70} color="#fff">the question nobody asks…</Serif>
      <HudBox x={110} y={170} w={860} h={520} color={swap ? RED : GREEN} at={L(5.3, a)}>
        <div style={{ padding: "26px 34px", fontFamily: MONO, color: "#E8FFF1" }}>
          <div style={{ fontSize: 30, padding: "12px 18px", borderRadius: 10, background: "#0E1A14", border: "1px solid #2A4436" }}>🔒 myshop.app/orders/<span style={{ color: swap ? RED : GREEN, fontWeight: 800 }}>{id}</span></div>
          <div style={{ marginTop: 28, fontFamily: INTER, fontWeight: 900, fontSize: 44 }}>Order #{id}</div>
          <div style={{ marginTop: 14, fontSize: 30, color: "#9FB8AA", lineHeight: 1.6 }}>
            {swap ? <>👤 Priya S.<br />📍 12 Harbour St, Sydney<br />💳 •••• 4821</> : <>👤 You<br />📍 your address<br />💳 your card</>}
          </div>
        </div>
      </HudBox>
      {swap && <Glitch at={L(8.1, a)} y={715} size={74}>⚠ NOT YOUR ORDER</Glitch>}
      {frame >= L(7.4, a) && frame < L(7.7, a) && <AbsoluteFill style={{ background: "rgba(255,45,85,0.18)" }} />}
    </>
  );
};
const Code: React.FC = () => { // "because your app forgot to check who actually owns it"
  const a = 9.4; const frame = useCurrentFrame();
  const blink = Math.floor(frame / 6) % 2 === 0;
  const line = (txt: React.ReactNode, color = "#C8E6D4") => <div style={{ color, whiteSpace: "pre" }}>{txt}</div>;
  return (
    <>
      <HudBox x={70} y={110} w={940} h={520} at={0}>
        <div style={{ padding: "26px 30px", fontFamily: MONO, fontSize: 30, lineHeight: 1.7 }}>
          {line(<>app.<span style={{ color: GREEN }}>get</span>(<span style={{ color: "#FFD166" }}>"/orders/:id"</span>, async (req, res) =&gt; {"{"}</>)}
          {line("  const order = await db.orders.find(req.params.id);")}
          {frame >= L(9.74, a) && <div style={{ color: RED, whiteSpace: "pre", background: blink ? "rgba(255,59,59,0.16)" : "transparent", borderLeft: `6px solid ${RED}` }}>{"  // ❌ no check: who owns this order?"}</div>}
          {frame >= L(10.46, a) && <div style={{ color: "#5E7A6A", whiteSpace: "pre", fontStyle: "italic", opacity: fadeIn(frame, L(10.46, a)) }}>{"  // if (order.userId !== req.user.id) return 403"}</div>}
          {line("  res.json(order);")}
          {line("});")}
        </div>
      </HudBox>
      <Glitch at={L(10.3, a)} y={680} size={66} color={RED}>forgot to check the owner</Glitch>
    </>
  );
};
const SecProblem: React.FC = () => ( // full face: "that's a security problem"
  <>
    <Glitch at={L(13.08, 13.0)} y={180} size={92}>⚠ SECURITY PROBLEM</Glitch>
    <Row y={330}><Pill at={L(13.0, 13.0)} bg="rgba(8,18,13,0.85)" color="#9FB8AA" size={30}>design ✗ · security ⚠</Pill></Row>
  </>
);
const Repo: React.FC = () => { // full dark: the real Cloudflare repo
  const a = 14.25; const frame = useCurrentFrame();
  const stars = Math.round(interpolate(frame, [L(15.5, a), L(16.6, a)], [0, 81.4], { ...clamp, easing: Easing.out(Easing.cubic) }) * 10) / 10;
  return (
    <Stage>
      <Serif at={L(19.5, a)} y={150} size={84} color={GREEN}>security-audit skill</Serif>
      <HudBox x={60} y={290} w={960} h={654} at={2}>
        <div style={{ height: 54, display: "flex", alignItems: "center", padding: "0 22px", fontFamily: MONO, fontSize: 24, color: "#6E8B7A", borderBottom: "1px solid #1F3529" }}>● github.com/cloudflare/security-audit-skill</div>
        <OffthreadVideo src={staticFile("b/r19/gh_top.mp4")} muted style={{ width: 960, height: 600, objectFit: "cover", objectPosition: "50% 0%", borderRadius: "0 0 14px 14px" }} />
      </HudBox>
      <Row y={990}><Pill at={L(15.8, a)} bg="#F38020" color="#fff">☁️ by Cloudflare</Pill><Pill at={L(15.5, a)} bg="rgba(8,18,13,0.9)" color={GREEN}>⭐ {stars.toFixed(1)}K</Pill><Pill at={L(16.4, a)} bg="rgba(8,18,13,0.9)" color="#E8FFF1">MIT</Pill></Row>
    </Stage>
  );
};
const Install: React.FC = () => { // "add it to your coding agent, point it at your app, ask for a security review"
  const a = 21.2; const frame = useCurrentFrame();
  const sweep = ((frame - L(24.4, a)) % 60) / 60 * 360;
  const files = ["api/orders.ts", "api/auth.ts", "lib/db.ts", "pages/checkout.tsx", "middleware.ts"];
  return (
    <>
      <HudBox x={60} y={90} w={960} h={300} at={0}>
        <div style={{ padding: "24px 30px", fontFamily: MONO, fontSize: 26, color: "#C8E6D4", lineHeight: 1.6 }}>
          <div><span style={{ color: GREEN }}>$</span> <Typewriter text="npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit" delay={L(21.3, a)} cps={55} caret={frame < L(24.3, a)} caretColor={GREEN} /></div>
          {frame >= L(24.4, a) && <div style={{ marginTop: 10 }}><span style={{ color: "#FFD166" }}>›</span> <Typewriter text="run a proper security review of this app" delay={L(24.4, a)} cps={30} caretColor={GREEN} /></div>}
        </div>
      </HudBox>
      {frame >= L(22.8, a) && (
        <HudBox x={60} y={430} w={560} h={330} at={L(22.8, a)}>
          <div style={{ padding: "22px 28px", fontFamily: MONO, fontSize: 26, color: "#9FB8AA", lineHeight: 1.7 }}>{files.map((f, i) => <div key={i}>📄 {f}</div>)}</div>
        </HudBox>
      )}
      {frame >= L(24.4, a) && (
        <svg style={{ position: "absolute", left: 660, top: 440 }} width={320} height={320} viewBox="0 0 320 320">
          {[60, 110, 150].map((r) => <circle key={r} cx={160} cy={160} r={r} fill="none" stroke={GREEN} strokeOpacity={0.35} strokeWidth={2} />)}
          <path d={`M160 160 L ${160 + 150 * Math.cos((sweep * Math.PI) / 180)} ${160 + 150 * Math.sin((sweep * Math.PI) / 180)}`} stroke={GREEN} strokeWidth={4} />
          <circle cx={160 + 90 * Math.cos(1.1)} cy={160 + 90 * Math.sin(1.1)} r={9} fill={RED} opacity={Math.floor(frame / 8) % 2 ? 1 : 0.3} />
        </svg>
      )}
    </>
  );
};
const Risky: React.FC = () => { // "instead of just saying 'this looks risky'"
  const a = 27.6; const frame = useCurrentFrame();
  const cross = interpolate(frame, [L(29.9, a), L(30.3, a)], [0, 1], clamp);
  return (
    <>
      <Serif at={L(27.7, a)} y={80} size={76} color="#fff">not just…</Serif>
      <div style={{ position: "absolute", left: 170, top: 260, width: 740, padding: "40px 46px", borderRadius: "40px 40px 40px 8px", background: "#14231B", border: "2px solid #2A4436", fontFamily: INTER, fontWeight: 800, fontSize: 64, color: "#E8FFF1", transform: `scale(${pop(frame, L(28.6, a), 8)})` }}>
        "this looks risky 🤷"
        <div style={{ position: "absolute", left: 30, right: 30, top: "50%", height: 10, background: RED, transform: `scaleX(${cross})`, transformOrigin: "left", borderRadius: 6 }} />
      </div>
    </>
  );
};
const Pipeline: React.FC = () => { // investigate → validate → report
  const a = 30.4; const t = useAbs(a); const frame = useCurrentFrame();
  const phases: [string, number][] = [["Recon", 31.2], ["Hunt", 31.7], ["Validate", 33.32], ["Structure", 34.6], ["Verify", 35.0], ["Report", 35.2]];
  const verdicts: [string, string, number][] = [["confirmed", RED, 34.0], ["needs validation", "#FFD166", 34.3], ["rejected", "#5E7A6A", 34.6]];
  return (
    <>
      <Row y={60} gap={10}>{phases.map(([p, at], i) => { const on = t >= at; return <div key={i} style={{ padding: "12px 16px", borderRadius: 12, fontFamily: MONO, fontWeight: 800, fontSize: 24, background: on ? GREEN : "rgba(8,18,13,0.9)", color: on ? "#04120B" : "#5E7A6A", border: `1px solid ${on ? GREEN : "#2A4436"}`, transform: `scale(${on ? 1 + 0.08 * (1 - pop(frame, L(at, a), 8)) : 1})` }}>{i + 1}·{p}</div>; })}</Row>
      <div style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", fontFamily: MONO, fontSize: 24, color: "#6E8B7A" }}>a fresh agent tries to disprove every finding</div>
      {verdicts.map(([v, c, at], i) => t >= at ? (
        <HudBox key={i} x={80} y={220 + i * 120} w={520} h={100} color={c} at={L(at, a)}>
          <div style={{ padding: "26px 30px", fontFamily: MONO, fontWeight: 800, fontSize: 34, color: c }}>● {v}</div>
        </HudBox>
      ) : null)}
      {t >= 35.2 && (
        <HudBox x={640} y={220} w={360} h={340} at={L(35.2, a)}>
          <div style={{ padding: 28, fontFamily: MONO, color: "#C8E6D4", fontSize: 24, lineHeight: 1.7 }}><div style={{ fontWeight: 800, fontSize: 32, color: GREEN }}>📄 REPORT.md</div>1. Orders: missing owner check<br />2. …<br />fix steps ✓</div>
        </HudBox>
      )}
      <Row y={640}><Pill at={L(35.5, a)} bg={GREEN} color="#04120B">a report you can work through</Pill></Row>
    </>
  );
};
const Check: React.FC = () => { // "before you proudly hit publish… give the code a security check"
  const a = 38.4; const frame = useCurrentFrame();
  const scan = interpolate(frame, [L(40.5, a), L(41.7, a)], [0, 1], clamp);
  const done = frame >= L(41.72, a);
  return (
    <>
      <Serif at={L(38.5, a)} y={70} size={74} color="#fff">before you hit publish…</Serif>
      <div style={{ position: "absolute", left: 290, top: 300, width: 500, padding: "40px 0", textAlign: "center", borderRadius: 28, background: done ? GREEN : "#14231B", color: done ? "#04120B" : "#E8FFF1", fontFamily: INTER, fontWeight: 900, fontSize: 64, border: `3px solid ${GREEN}`, boxShadow: `0 0 ${done ? 60 : 20}px ${GREEN}66`, overflow: "hidden" }}>
        {done ? "✓ audited" : "🚀 Publish"}
        {scan > 0 && !done && <div style={{ position: "absolute", left: 0, right: 0, top: `${scan * 100}%`, height: 10, background: GREEN, boxShadow: `0 0 30px ${GREEN}` }} />}
      </div>
      <Row y={520}><Pill at={L(40.6, a)} bg="rgba(8,18,13,0.9)" color={GREEN}>🛡️ security check first</Pill></Row>
      {done && <Burst x={540} y={380} at={L(41.72, a)} items={["🛡️", "✨"]} n={10} dist={260} />}
    </>
  );
};
const FollowBtn: React.FC<{ tap: number; size?: number }> = ({ tap, size = 60 }) => {
  const frame = useCurrentFrame(); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.9, 1], clamp);
  return (
    <>
      <div style={{ display: "inline-flex", transform: `scale(${press})` }}>
        <div style={{ padding: `${size * 0.35}px ${size * 0.9}px`, borderRadius: 999, background: on ? "#0C1410" : GREEN, color: on ? GREEN : "#04120B", fontFamily: INTER, fontWeight: 900, fontSize: size, boxShadow: `0 0 34px ${GREEN}66`, border: `3px solid ${GREEN}` }}>{on ? "✓ Following" : "Follow"}</div>
      </div>
      <div style={{ position: "absolute", right: -40, top: interpolate(frame, [0, tap], [120, 30], clamp), fontSize: size * 1.1, opacity: frame < tap + 20 ? 1 : 0 }}>👆</div>
    </>
  );
};
const Follow: React.FC = () => {
  const a = 44.2;
  return (
    <>
      <Serif at={2} y={80} size={84} color="#fff">AI with Kalyan</Serif>
      <Row y={230}><div style={{ position: "relative" }}><FollowBtn tap={L(44.4, a)} /></div></Row>
      <Serif at={L(45.6, a)} y={440} size={56} color={GREEN}>GitHub projects that solve real problems</Serif>
    </>
  );
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 14, f(OUTRO)], [1, 0], clamp);
  return (
    <Stage>
      <div style={{ position: "absolute", inset: 0, opacity: out }}>
        <Row y={520}><Pill at={2} bg="rgba(8,18,13,0.9)" color={GREEN}>⛏ GITHUB GOLDMINE</Pill></Row>
        <Serif at={6} y={620} size={92} color="#fff">security-audit skill</Serif>
        <Row y={780}><Pill at={10} bg={GREEN} color="#04120B">💬 comment SECURE</Pill></Row>
        <Row y={880}><div style={{ position: "relative" }}><FollowBtn tap={f(1.2)} size={52} /></div></Row>
        <Row y={1040}><Pill at={16} bg="rgba(8,18,13,0.9)" color="#C8E6D4" size={30}>📘 full setup guide · aiwithkalyan.com</Pill></Row>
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
  { a: 8.55, b: 9.4, src: "b/r19/mx25575.mp4", from: 8.0, land: true },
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
const AI: AiClip[] = [ // Higgsfield clips: 28 + 10 + 10 = 48 credits
  { a: 11.6, b: 13.0, src: "b/r19/ai_hero.mp4", from: 0.6, tag: "🔓 not a design problem" },
  { a: 26.0, b: 27.6, src: "b/r19/ai_detective.mp4", from: 0, tag: "🔍 here's the interesting part" },
  { a: 36.8, b: 38.4, src: "b/r19/ai_rocket.mp4", from: 0, tag: "🚀 before you publish" },
];
const AiShot: React.FC<{ c: AiClip }> = ({ c }) => {
  const frame = useCurrentFrame(); const dur = f(c.b - c.a);
  const z = interpolate(frame, [0, dur], [1.0, 1.08], clamp);
  const k = Math.min(interpolate(frame, [0, 4], [0, 1], clamp), interpolate(frame, [dur - 4, dur], [1, 0], clamp));
  return (
    <AbsoluteFill style={{ opacity: k, background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}><OffthreadVideo src={staticFile(c.src)} muted startFrom={Math.round(c.from * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
      {c.tag && <Row y={170}><Pill at={4} bg={INK} color={GOLD} size={46}>{c.tag}</Pill></Row>}
    </AbsoluteFill>
  );
};

/* ---------- layouts ---------- */
type Kind = "split" | "face" | "full";
type Seg = { a: number; b: number; kind: Kind; C?: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 2.2, kind: "face", C: Open },
  { a: 2.2, b: 4.75, kind: "split", C: ShopApp },
  { a: 4.75, b: 9.4, kind: "split", C: Orders },
  { a: 9.4, b: 11.6, kind: "split", C: Code },
  { a: 11.6, b: 14.25, kind: "face", C: SecProblem },
  { a: 14.25, b: 21.2, kind: "full", C: Repo },
  { a: 21.2, b: 27.6, kind: "split", C: Install },
  { a: 27.6, b: 30.4, kind: "split", C: Risky },
  { a: 30.4, b: 38.4, kind: "split", C: Pipeline },
  { a: 38.4, b: 42.1, kind: "split", C: Check },
  { a: 42.1, b: 44.2, kind: "face" },
  { a: 44.2, b: D.duration, kind: "split", C: Follow },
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
      <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", boxShadow: "0 0 50px rgba(43,255,136,0.22)", border: "2px solid rgba(43,255,136,0.55)", background: "#000" }}>
        <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
        <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0 2px, transparent 2px 4px)" }} />
        <div style={{ position: "absolute", left: 26, top: 24, display: "flex", alignItems: "center", gap: 10, fontFamily: MONO, fontWeight: 800, fontSize: 26, color: "#fff", textShadow: "0 2px 6px rgba(0,0,0,0.8)" }}><span style={{ width: 18, height: 18, borderRadius: 99, background: RED, opacity: Math.floor(frame / 15) % 2 ? 1 : 0.35 }} />REC · CAM_01</div>
      </div>
      {/* the pop-out: the cut-out person, only above the card edge */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 2, overflow: "hidden", filter: "drop-shadow(0 0 16px rgba(43,255,136,0.35))" }}>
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
const KEY = /^(security|SECURE|Cloudflare|GitHub|order|owns|audit|report|vulnerabilities|risky)/i;
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= 42.16 && t < 44.2) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t); const inCut = CUTS.some((c) => t >= c.a && t < c.b) || AI.some((c) => t >= c.a && t < c.b);
  const top = inCut ? 1500 : s.kind === "split" ? 1640 : s.kind === "face" ? 1450 : 1700;
  return (
    <div style={{ position: "absolute", top, left: 40, right: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px", ...(s.kind === "full" && !inCut ? { background: INK, borderRadius: 999, padding: "10px 30px" } : {}) }}>
        {c.words.map((w, i) => {
          const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
          const word = w.w.replace(/[,.?]$/, "");
          return <span key={i} style={{ fontFamily: INTER, fontWeight: 900, fontSize: 68, letterSpacing: -1.5, color: KEY.test(word) ? GREEN : "#fff", opacity: on ? 1 : 0.55, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block", textShadow: s.kind === "full" && !inCut ? undefined : "0 4px 14px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.8)" }}>{word}</span>;
        })}
      </div>
    </div>
  );
};

export const Reel19: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.06, 1.0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1;
  const punch = 1;
  const sfx: [number, string, number][] = [
    [0.05, "blip", 0.12], [1.5, "ding", 0.08], [2.28, "click", 0.12], [3.28, "click", 0.12], [4.2, "ding", 0.1], [4.8, "signal", 0.06],
    [7.6, "glitch", 0.12], [8.1, "impact", 0.07], [8.55, "whoosh", 0.06], [9.74, "glitch", 0.1], [11.6, "impact", 0.08], [13.08, "glitch", 0.1],
    [14.25, "swish", 0.07], [15.5, "blip", 0.1], [19.5, "ding", 0.08], [21.3, "typing", 0.14], [24.4, "uplink", 0.08], [26.0, "whoosh", 0.06],
    [28.6, "pop", 0.1], [29.9, "glitch", 0.1], [31.2, "blip", 0.08], [31.7, "blip", 0.08], [33.32, "blip", 0.08], [34.0, "click", 0.1], [35.2, "ding", 0.1],
    [36.8, "whoosh", 0.07], [40.5, "signal", 0.07], [41.72, "ding", 0.12], [44.4, "pop", 0.12], [D.duration + 1.2, "8bit_levelup", 0.08],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zf * 1.3})`, transformOrigin: "50% 46%" }}>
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
      <Music src="r/r19_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
    </AbsoluteFill>
  );
};
