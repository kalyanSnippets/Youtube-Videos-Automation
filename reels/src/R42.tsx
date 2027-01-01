import React from "react";
import { AbsoluteFill, Audio, Freeze, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r38c_words.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx } from "./lib";
import { Arc, back, BIG, C, Cart, Cursor, Dial, Fonts, Giant, gradText, Headline, HL, HUD, ip, Logo, OR, Panel, Ruler, Stage, Start, Tag, Tick, Tile, Tx, useT, Vid } from "./R42kit";

/* Reel 42: "3 automatic ways to earn with Meta Muse" in the Amber Viewfinder reference style (ref-amber-viewfinder).
   Same approved voice cut as Reel 38 (r38c, 73.12 s). Times are seconds on that cut.
   Everything drawn in a panel is an illustration; no earnings or order numbers are claimed. */
const D = data as unknown as ReelData;
const SRC = "r/r38c_aroll.mp4", MATS: Record<number, [string, number]> = { 0: ["r/r42_matte0.webm", 0], 12.1: ["r/r42_matte1.webm", 12], 46.45: ["r/r42_matte2.webm", 46] };
const HOLD = 1.5;
export const R42_FRAMES = f(D.duration + HOLD);

/* ---------- face acts ---------- */
const GRADE = "brightness(0.84) contrast(1.13) saturate(0.95) sepia(0.2)";
type Cam = [number, number][];
const Face: React.FC<{ a: number; b: number; cam: Cam; behind?: React.ReactNode; front?: React.ReactNode; label: (t: number) => string; hot?: (t: number) => boolean }> = ({ a, cam, behind, front, label, hot }) => {
  const t = useT(), fr = useCurrentFrame();
  const z = interpolate(t, cam.map((c) => c[0]), cam.map((c) => c[1]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
  const blur = (a === 0 ? 0 : ip(t, a, a + 0.2, 16, 0)); const last = f(D.duration) - f(a) - 2;
  const tr: React.CSSProperties = { transform: `scale(${z})`, transformOrigin: "50% 47%", filter: blur > 0.3 ? `blur(${blur}px)` : undefined };
  const vid = (src: string, alpha: boolean) => { const v = <OffthreadVideo src={staticFile(src)} muted transparent={alpha} startFrom={f(a) - (alpha ? f(MATS[a][1]) : 0)} style={{ width: "100%", height: "100%", filter: GRADE }} />; return fr > last ? <Freeze frame={last}>{v}</Freeze> : v; };
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <AbsoluteFill style={tr}>{vid(SRC, false)}</AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(900px 1100px at 100% 34%, rgba(214,74,20,0.62), transparent 75%), radial-gradient(700px 900px at 0% 60%, rgba(150,40,10,0.45), transparent 75%)", mixBlendMode: "multiply" }} /><AbsoluteFill style={{ background: "radial-gradient(800px 900px at 100% 30%, rgba(255,110,40,0.2), transparent 75%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(760px 1000px at 50% 48%, rgba(0,0,0,0.05), rgba(8,2,0,0.72))" }} />
      {behind}
      {behind && <AbsoluteFill style={tr}>{vid(MATS[a][0], true)}</AbsoluteFill>}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.3), transparent 16%, transparent 58%, rgba(0,0,0,0.78))" }} />
      {front}
      <HUD label={label(t)} hot={hot?.(t)} />
    </AbsoluteFill>
  );
};

const Hook: React.FC = () => { const t = useT(); return (
  <Face a={0} b={5.95} cam={[[0, 1.55], [0.45, 1], [2.5, 1.04], [3.45, 1.07], [3.72, 1.14], [5.9, 1.2]]} label={() => "30 fps"}
    behind={<><Giant w="MUSE" at={-0.4} out={1.68} y={255} width={860} /><Giant w="FUNNY" at={1.9} out={3.4} y={255} width={930} /><Giant w="MONEY" at={5.0} out={9} y={255} width={930} /></>}
    front={<>
      <Arc words={[["right", 0.72], ["now", 0.84]]} y={1285} size={120} bend={0.1} out={1.04} />
      <Arc words={[["everyone", 1.2], ["is", 1.4], ["making", 1.6]]} y={1235} size={104} bend={0.1} out={2.5} />
      <Arc words={[["videos", 2.25]]} y={1395} size={170} bend={0.12} out={2.62} />
      <Arc words={[["with", 2.62]]} y={1235} size={100} bend={0.1} out={3.5} />
      <Arc words={[["Meta", 2.9, "box"], ["Muse", 3.1, "box"]]} y={1395} size={190} bend={0.12} out={3.5} />
      <Arc words={[["but", 3.6], ["some", 3.8], ["people", 4.0]]} y={1245} size={116} bend={0.1} />
      <Arc words={[["actually", 4.5], ["earning", 4.8, "o"]]} y={1395} size={150} bend={0.12} />
      <Dial v={1 + ip(t, 0, 0.7) + ip(t, 2.3, 3.3)} text={`${(1 + ip(t, 0, 0.7) + ip(t, 2.3, 3.3)).toFixed(1)}×`} op={ip(t, 3.45, 3.6, 1, 0)} min={1} max={5} />
      <Ruler stops={["fun", "views", "money"]} p={ip(t, 4.0, 4.5) * 0.5 + ip(t, 4.9, 5.3) * 0.5} op={ip(t, 3.55, 3.75)} />
      <Cursor path={[[2.9, 940, 1760], [3.15, 880, 1525]]} from={2.9} to={3.5} who="You" />
    </>} />); };

const ITEMS: [string, string][] = [["page", "Faceless page"], ["cart", "Affiliate machine"], ["pack", "Digital packs"]];
const Three: React.FC = () => { const t = useT(); const at = [6.35, 6.6, 6.85]; const n = at.filter((x) => t >= x + 0.1).length; return (
  <Face a={5.95} b={8.3} cam={[[5.95, 1.2], [6.3, 1], [8.3, 1.07]]} label={() => "30 fps"} front={<>
    {ITEMS.map(([ic], i) => { const p = ip(t, at[i] - 0.1, at[i] + 0.45); const X = [150, 540, 930][i], Y = [520, 300, 520][i]; return <div key={ic} style={{ position: "absolute", left: X - 105 + (1 - p) * (i - 1 || 0.4) * 300, top: Y - 105 + (1 - p) * 300 + Math.sin(t * 2 + i) * 8, opacity: Math.min(1, p * 2), filter: "drop-shadow(0 20px 24px rgba(0,0,0,0.55))" }}><Cart icon={ic} size={210} tone={i} ry={(1 - p) * 300 + [18, 0, -18][i] + Math.sin(t * 1.6 + i) * 8} rx={6} /></div>; })}
    <Arc words={[["three", 6.3], ["automatic", 6.5]]} y={1285} size={124} bend={0.1} />
    <Arc words={[["ways", 6.85, "box"]]} y={1450} size={200} bend={0.12} />
    <div style={{ position: "absolute", left: 280, top: 1620, width: 520, padding: "24px 34px", borderRadius: 34, background: "rgba(60,36,18,0.78)", border: "2px solid rgba(255,225,190,0.6)", opacity: ip(t, 6.1, 6.3) }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}><Tx s={32}>{n < 3 ? "Loading ways" : "Ready"}</Tx><Tx s={32} c={C.mid}>{n}/3</Tx></div>
      <div style={{ display: "flex", gap: 10, marginTop: 16 }}>{at.map((x, i) => <div key={i} style={{ flex: 1, height: 11, borderRadius: 9, background: "rgba(255,255,255,0.16)", overflow: "hidden" }}><div style={{ width: `${ip(t, x, x + 0.25) * 100}%`, height: "100%", background: OR }} /></div>)}</div>
    </div></>} />); };
const Save: React.FC = () => { const t = useT(); const k = t > 12.72; return (
  <Face a={12.1} b={13.72} cam={[[12.1, 1.3], [12.4, 1.06], [13.7, 1.16]]} label={(x) => (x > 12.72 ? "Saved" : "AF")} hot={(x) => x > 12.72} behind={<Giant w="SAVE" at={12.3} out={99} y={255} width={900} />} front={<>
    <Arc words={[["this", 12.5], ["video", 12.68]]} y={1275} size={140} bend={0.1} /><Arc words={[["right", 12.93, "o"], ["now", 13.2, "o"]]} y={1435} size={170} bend={0.12} />
    <div style={{ position: "absolute", left: 465, top: 1590, width: 150, height: 150, borderRadius: 40, display: "grid", placeItems: "center", background: "rgba(60,36,18,0.8)", border: `3px solid ${k ? C.mid : "rgba(255,255,255,0.5)"}`, transform: `scale(${1 + 0.16 * Math.max(0, 1 - Math.abs(t - 12.8) / 0.12)})`, boxShadow: k ? `0 0 50px ${C.mid}88` : undefined }}><svg width={84} height={84} viewBox="0 0 24 24" fill={k ? C.mid : "none"} stroke={k ? C.mid : "#fff"} strokeWidth={2} strokeLinejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z" /></svg></div>
    <Cursor path={[[12.2, 900, 1780], [12.7, 560, 1680]]} clicks={[12.74]} who="You" /></>} />); };
const Interesting: React.FC = () => (
  <Face a={46.45} b={47.95} cam={[[46.45, 1.3], [46.75, 1.04], [47.95, 1.18]]} label={() => "AF lock"} behind={<Giant w="PACKS" at={46.5} out={99} y={255} width={920} />} front={<>
    <Arc words={[["this", 46.5], ["one", 46.7], ["is", 46.9], ["very", 47.05]]} y={1265} size={120} bend={0.1} /><Arc words={[["interesting", 47.3, "box"]]} y={1425} size={170} bend={0.12} /></>} />);
const CTA: React.FC = () => { const t = useT(); const snap = ip(t, 69.3, 69.75), typed = "anything".slice(0, Math.max(0, Math.round((t - 69.68) * 20))), full = t > 70.12, send = t > 70.2, fol = t > 71.85;
  const y = ip(t, 70.15, 70.45, 1290, 1210);
  return (
  <Face a={68.45} b={99} cam={[[68.45, 1.35], [68.8, 1.02], [70.1, 1.08], [70.5, 1], [74.6, 1.05]]} label={(x) => (x < 69.7 ? "AF" : x < 70.2 ? "AF lock" : x < 71.3 ? "Sending" : "Sent")} hot={(x) => x > 71.3} front={<>
    <Arc words={[["want", 68.68], ["the", 68.88]]} y={1285} size={120} bend={0.1} out={69.22} /><Arc words={[["resources?", 68.98, "o"]]} y={1435} size={190} bend={0.12} out={69.22} />
    {t > 69.2 && <div style={{ position: "absolute", left: 60, top: y, width: 960, height: 158, borderRadius: 99, display: "flex", alignItems: "center", padding: "0 20px 0 34px", boxSizing: "border-box", background: "rgba(66,42,24,0.86)", border: "3px solid rgba(255,230,200,0.75)", boxShadow: "0 24px 60px rgba(0,0,0,0.5), inset 0 2px 0 rgba(255,255,255,0.2)", transform: `scale(${1 + (1 - snap) * 0.4})`, filter: snap < 0.95 ? `blur(${(1 - snap) * 12}px)` : undefined, opacity: Math.min(1, snap * 2) }}>
      <div style={{ flex: 1, fontFamily: BIG, fontWeight: 800, fontSize: 104, lineHeight: 1.2, whiteSpace: "nowrap", ...gradText(OR) }}>{!send ? "comment" : fol ? "follow" : t < 71.05 ? "I’ll send it" : "to your"}</div>
      <div style={{ minWidth: send && !fol ? 210 : 420, height: 112, padding: "0 32px", borderRadius: 99, display: "grid", placeItems: "center", background: full ? `linear-gradient(160deg, ${C.mid}, #D95708)` : "rgba(0,0,0,0.35)", border: "3px solid rgba(255,225,190,0.5)", fontFamily: BIG, fontWeight: 800, fontSize: fol ? 62 : 84, color: full ? C.dark : "#fff", whiteSpace: "nowrap" }}>{!send ? <span>{typed}{!full && <span style={{ opacity: Math.floor(t * 5) % 2 }}>|</span>}</span> : fol ? "AI with Kalyan" : "DM"}</div>
    </div>}
    {ITEMS.map(([ic, n], i) => { const p = ip(t, 70.25 + i * 0.1, 70.6 + i * 0.1), s = t > 70.95 + i * 0.16; return <div key={ic} style={{ position: "absolute", left: 60, top: 1394 + i * 118 + (1 - p) * 260, width: 960, height: 106, boxSizing: "border-box", borderRadius: 99, display: "flex", alignItems: "center", gap: 26, padding: "0 20px 0 34px", opacity: p, filter: p < 0.97 ? `blur(${(1 - p) * 14}px)` : undefined, background: "rgba(56,36,21,0.86)", border: "2px solid rgba(255,230,200,0.5)" }}><Cart icon={ic} size={74} tone={i} /><Tx s={42} style={{ flex: 1 }}>{n}</Tx><div style={{ padding: "14px 32px", borderRadius: 99, background: s ? `linear-gradient(160deg, ${C.lo}, ${C.mid})` : "rgba(255,255,255,0.12)" }}><Tx s={32} w={700} c={s ? C.dark : "#fff"}>{s ? "✓ Sent" : "Send"}</Tx></div></div>; })}
    {t > 72.9 && <div style={{ position: "absolute", left: 0, right: 0, top: 1765, display: "flex", justifyContent: "center", opacity: ip(t, 72.9, 73.15) }}><div style={{ padding: "16px 34px", borderRadius: 99, background: "rgba(20,10,4,0.85)", border: `2px solid ${C.edge}` }}><Tx s={36}>Full setup guide · aiwithkalyan.com</Tx></div></div>}
  </>} />); };

/* ---------- graphic beats ---------- */
const Once: React.FC = () => { const t = useT(); const on = t > 9.85; const k = ip(t, 9.8, 10.0); return <>
  <Panel y={590} h={250} at={8.35} on={k}><div style={{ display: "flex", alignItems: "center", gap: 30, padding: "0 44px", height: "100%" }}><Tile n="claude" s={110} /><div style={{ flex: 1 }}><Tx s={46} w={700}>Your automation</Tx><Tx s={34} w={500} c={on ? C.lo : C.mute} style={{ marginTop: 8 }}>{on ? "Running on its own" : "Not set up yet"}</Tx></div>
    <div style={{ width: 150, height: 84, borderRadius: 99, background: on ? OR : "#5B4A3A", position: "relative" }}><div style={{ position: "absolute", left: 9 + k * 66, top: 9, width: 66, height: 66, borderRadius: "50%", background: "#fff" }} /></div></div></Panel>
  <Panel y={880} h={380} at={10.1} on={ip(t, 11.5, 11.8)}><Tx s={34} c={C.mute} style={{ padding: "34px 44px 0" }}>Every day</Tx><div style={{ display: "flex", justifyContent: "space-between", padding: "26px 40px" }}>{[..."MTWTFSS"].map((d, i) => { const at = 10.5 + i * 0.2, p = ip(t, at, at + 0.2); return <div key={i} style={{ width: 98, height: 210, borderRadius: 24, background: `rgba(248,140,59,${0.07 + p * 0.2})`, border: `2px solid rgba(240,160,72,${0.2 + p * 0.7})`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24 }}><Tx s={38} w={700}>{d}</Tx><Tick at={at} s={54} /></div>; })}</div></Panel>
  <Cursor path={[[8.9, 960, 1420], [9.75, 850, 720], [10.3, 850, 720], [10.8, 930, 1340]]} clicks={[9.85]} who="You" to={12} /></>; };

const Install: React.FC<{ i: number; a: number; drop: number; sub: string }> = ({ i, a, drop, sub }) => { const t = useT(); const p = ip(t, a, a + 0.45), d = ip(t, drop, drop + 0.2, 0, 1, (x) => x * x), ok = ip(t, drop + 0.2, drop + 0.4), [ic, n] = ITEMS[i]; return <>
  <div style={{ position: "absolute", left: 380, top: 630 + d * 172, clipPath: `inset(-80px -80px ${d * 46}px -80px)`, opacity: Math.min(1, p * 2) }}><Cart icon={ic} size={320} tone={i} ry={(1 - p) * -260} rx={(1 - p) * 20} /></div>
  <Panel y={1078} h={300} on={ok}><div style={{ position: "absolute", left: 270, top: -9, width: 320, height: 18, borderRadius: 9, background: "#000", boxShadow: "inset 0 3px 6px rgba(255,160,60,0.25)" }} />
    <div style={{ display: "flex", alignItems: "center", gap: 28, padding: "54px 44px 0" }}><Tile n="claude" s={100} /><div style={{ flex: 1 }}><Tx s={46} w={700}>{n}</Tx><Tx s={34} w={500} c={C.lo} style={{ marginTop: 6 }}>{ok > 0.3 ? sub : "Loading…"}</Tx></div><Tick at={drop + 0.25} s={64} /></div>
    <div style={{ display: "flex", gap: 14, padding: "44px 44px 0" }}>{[0, 1, 2].map((k) => <div key={k} style={{ flex: 1, height: 13, borderRadius: 9, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}><div style={{ height: "100%", width: `${(k < i ? 1 : k === i ? ok : 0) * 100}%`, background: `linear-gradient(90deg, ${C.lo}, ${C.mid})` }} /></div>)}</div></Panel></>; };

const PROMPT = "Every morning: find a trending topic, write a script, make the video in Muse, and post it.";
const Connect: React.FC = () => { const t = useT(); const plug = ip(t, 16.9, 17.25), on = ip(t, 17.25, 17.5); return <>
  {([["Meta Muse", "meta", 110, 16.3], ["Claude Code", "claude", 610, 16.95]] as [string, string, number, number][]).map(([n, l, x, at]) => <Panel key={n} x={x} y={600} w={360} h={340} at={at} on={on}><div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26, paddingTop: 56 }}><Tile n={l} s={150} /><Tx s={42} w={700}>{n}</Tx></div></Panel>)}
  <svg style={{ position: "absolute", left: 470, top: 720 }} width={140} height={90}><path d={`M0 45H${plug * 140}`} stroke={C.mid} strokeWidth={9} strokeLinecap="round" /><circle cx={((t * 1.4) % 1) * 140} cy={45} r={11} fill="#fff" opacity={on} /></svg>
  <Panel y={985} h={390} at={17.75} on={ip(t, 19.0, 19.2)}><Tx s={30} c={C.mute} style={{ padding: "34px 44px 0" }}>One prompt</Tx><div style={{ padding: "18px 44px", fontFamily: MONO, fontWeight: 500, fontSize: 38, lineHeight: 1.5, color: "#fff" }}>{PROMPT.slice(0, Math.max(0, Math.floor((t - 17.95) * 88)))}<span style={{ color: C.mid }}>▍</span></div><div style={{ position: "absolute", right: 32, bottom: 30 }}><Tile s={82}><svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke={C.dark} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V4M5 11l7-7 7 7" /></svg></Tile></div></Panel>
  <Cursor path={[[18.5, 980, 1480], [19.0, 895, 1305]]} clicks={[19.05]} who="You" from={18.5} /></>; };

const STEPS: [string, number, number][] = [["Topic", 19.25, 21.1], ["Script", 21.1, 21.85], ["Video", 21.85, 23.1], ["Post", 23.1, 25.7]];
const Pipeline: React.FC = () => { const t = useT(); const k = STEPS.findIndex((s) => t < s[2]), i = k < 0 ? 3 : k; const scr = ["Hook: did you know this?", "Line 1: the surprise", "Line 2: the reason", "End: follow for more"]; return <>
  <Panel y={570} h={640} at={19.25} on={0.5}>
    {i === 0 && <div style={{ padding: 44 }}><div style={{ display: "flex", alignItems: "center", gap: 24 }}><Tile n="claude" /><div><Tx s={28} c={C.mute}>6:00 am</Tx><Tx s={42} w={700}>Scanning trends</Tx></div></div>{["Cricket final", "New phone launch", "Festival recipes", "Space photo"].map((n, j) => { const v = [0.62, 0.95, 0.5, 0.38][j] * ip(t, 19.5 + j * 0.08, 20.3 + j * 0.08), w = j === 1 && t > 20.55; return <div key={n} style={{ marginTop: 20, height: 90, borderRadius: 20, position: "relative", overflow: "hidden", background: "rgba(0,0,0,0.3)", border: `2px solid ${w ? C.edge : "transparent"}`, opacity: t > 20.55 && !w ? 0.4 : 1 }}><div style={{ position: "absolute", inset: 0, width: `${v * 100}%`, background: w ? OR : "rgba(248,140,59,0.28)" }} /><Tx s={36} w={700} style={{ position: "absolute", left: 26, top: 22 }}>{n}</Tx>{w && <div style={{ position: "absolute", right: 20, top: 19 }}><Tick at={20.6} s={52} /></div>}</div>; })}</div>}
    {i === 1 && <div style={{ padding: 44 }}><Tx s={42} w={700}>script.txt</Tx>{scr.map((l, j) => <div key={l} style={{ marginTop: 34, fontFamily: MONO, fontSize: 40, color: j ? "#fff" : C.lo }}>{l.slice(0, Math.max(0, Math.floor((t - 21.1 - j * 0.1) * 75)))}</div>)}</div>}
    {i === 2 && <><div style={{ position: "absolute", inset: 24, bottom: 110, borderRadius: 22, overflow: "hidden" }}><Vid id={41165} /><div style={{ position: "absolute", inset: 0, backdropFilter: `blur(${ip(t, 21.9, 22.7, 26, 0)}px)` }} /></div><div style={{ position: "absolute", left: 40, right: 40, bottom: 36, display: "flex", alignItems: "center", gap: 24 }}><Tile n="meta" s={56} /><div style={{ flex: 1, height: 14, borderRadius: 9, background: "rgba(255,255,255,0.14)" }}><div style={{ width: `${ip(t, 21.9, 22.85) * 100}%`, height: "100%", borderRadius: 9, background: OR }} /></div><Tx s={32}>{t < 22.85 ? "Making video" : "Done"}</Tx></div></>}
    {i === 3 && ([["facebook", "Facebook", 23.75], ["youtubeshorts", "Shorts", 24.45]] as [string, string, number][]).map(([l, n, at], j) => { const p = ip(t, 23.1 + j * 0.12, 23.5 + j * 0.12); return <div key={l} style={{ position: "absolute", left: 60 + j * 385, top: 40 + (1 - p) * 80, width: 355, height: 560, borderRadius: 40, overflow: "hidden", opacity: p, border: `3px solid ${t > at ? C.edge : "rgba(255,255,255,0.25)"}`, boxShadow: t > at ? "0 0 44px rgba(248,140,59,0.45)" : undefined }}><Vid id={41165} from={1} /><div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "90px 24px 26px", background: "linear-gradient(transparent, rgba(0,0,0,0.85))", display: "flex", alignItems: "center", gap: 16 }}><Tile n={l} s={60} /><Tx s={34} w={700} style={{ flex: 1 }}>{t > at ? "Posted" : n}</Tx><Tick at={at} s={50} /></div></div>; })}
  </Panel>
  <div style={{ position: "absolute", left: 110, top: 1250, width: 860, display: "flex", gap: 16 }}>{STEPS.map(([n, a], j) => <div key={n} style={{ flex: 1, height: 110, borderRadius: 26, display: "grid", placeItems: "center", background: i === j ? OR : "rgba(67,48,28,0.9)", border: `2px solid rgba(240,160,72,${t > a ? 0.9 : 0.25})`, boxShadow: i === j ? "0 0 40px rgba(248,140,59,0.4)" : undefined }}><Tx s={36} w={700} c={i === j ? C.dark : t > a ? C.cream : C.mute}>{t > STEPS[j][2] ? "✓ " : ""}{n}</Tx></div>)}</div></>; };

const Curve: React.FC = () => { const t = useT(); const p = ip(t, 25.95, 27.5, 0, 1, (x) => x), ex = 40 + 720 * p, ey = 430 - 350 * Math.pow(p, 2.2); const pts = Array.from({ length: 41 }, (_, i) => { const q = (i / 40) * p; return `${40 + 720 * q} ${430 - 350 * Math.pow(q, 2.2)}`; }).join("L"); return <>
  <Panel y={580} h={600} at={25.75} on={ip(t, 27.6, 27.9)}><div style={{ display: "flex", justifyContent: "space-between", padding: "36px 44px 0" }}><Tx s={38} w={700}>Views</Tx><Tx s={28} w={500} c={C.mute}>illustration</Tx></div>
    <svg width={860} height={470} style={{ overflow: "visible" }}><path d="M40 20V430H800" stroke="rgba(255,255,255,0.18)" strokeWidth={3} fill="none" /><path d={`M${pts}L${ex} 430L40 430Z`} fill="rgba(248,140,59,0.16)" /><path d={`M${pts}`} stroke={C.mid} strokeWidth={10} strokeLinecap="round" fill="none" style={{ filter: "drop-shadow(0 0 16px rgba(248,140,59,0.8))" }} /><circle cx={ex} cy={ey} r={17} fill="#fff" /></svg></Panel>
  <Panel y={1215} h={170} at={27.3} on={ip(t, 27.7, 27.9)}><div style={{ display: "flex", alignItems: "center", gap: 28, padding: "0 40px", height: "100%" }}><Tile s={96}><Tx s={52} w={800} c={C.dark}>₹</Tx></Tile><div style={{ flex: 1 }}><Tx s={42} w={700}>Platform payout</Tx><Tx s={32} w={500} c={C.lo}>To your account</Tx></div><Tick at={27.75} s={62} /></div></Panel></>; };
const Nothing: React.FC = () => { const t = useT(); return <>{([["Your face", 28.5, "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6"], ["A camera", 29.05, "M3 8h4l2-3h6l2 3h4v11H3zM12 17a4 4 0 100-8 4 4 0 000 8z"], ["Anything else", 29.4, "M5 12h14M12 5v14"]] as [string, number, string][]).map(([n, at, d], i) => { const x = t > at; return <Panel key={n} y={590 + i * 235} h={205} at={28.25 + i * 0.06}><div style={{ display: "flex", alignItems: "center", gap: 32, padding: "0 44px", height: "100%", opacity: x ? 0.55 : 1 }}><Tile s={110}><svg width={64} height={64} viewBox="0 0 24 24" fill="none" stroke={C.dark} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg></Tile><div style={{ flex: 1, position: "relative" }}><Tx s={54} w={700}>{n}</Tx><div style={{ position: "absolute", left: -6, top: 32, height: 7, width: `${ip(t, at, at + 0.2) * 78}%`, background: C.mid, borderRadius: 9 }} /></div><Tick at={at} s={72} no /></div></Panel>; })}</>; };

const PRODUCTS: [string, string][] = [["1f3a7", "Headphones"], ["1f45f", "Running shoes"], ["231a", "Watch"], ["1f392", "Backpack"], ["1f4f7", "Camera"], ["1f576-fe0f", "Sunglasses"]];
const Prod: React.FC<{ k: number; s: number }> = ({ k, s }) => <Img src={staticFile(`b/r42/e/${PRODUCTS[k][0]}.webp`)} style={{ width: s, height: s, objectFit: "contain" }} />;
const Products: React.FC = () => { const t = useT(); const pick = [0, 2, 4], at = [33.3, 33.7, 34.15]; return <>
  <Panel y={570} h={130} at={31.85} r={30}><div style={{ display: "flex", alignItems: "center", gap: 24, padding: "0 30px", height: "100%" }}><Tile n="claude" s={80} /><div style={{ flex: 1 }}><Tx s={28} w={500} c={C.mute}>Today’s search</Tx><Tx s={40} w={700}>{"Trending products".slice(0, Math.max(0, Math.floor((t - 32.0) * 30)))}</Tx></div><Tx s={34} c={C.lo}>{at.filter((x) => t > x).length} found</Tx></div></Panel>
  {PRODUCTS.map(([, n], i) => { const p = ip(t, 32.1 + i * 0.07, 32.5 + i * 0.07), j = pick.indexOf(i), on = j >= 0 && t > at[j], dim = t > 33.3 && !on; return <div key={n} style={{ position: "absolute", left: 110 + (i % 3) * 293, top: 735 + Math.floor(i / 3) * 325 + (1 - p) * 70, width: 274, height: 300, borderRadius: 32, opacity: p * (dim ? 0.35 : 1), background: "linear-gradient(165deg, #43301C, #20150A)", border: `3px solid ${on ? C.edge : "rgba(240,160,72,0.2)"}`, boxShadow: on ? "0 0 46px rgba(248,140,59,0.5)" : undefined, transform: `scale(${on ? 1.04 : 1})`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}><Prod k={i} s={170} /><Tx s={30}>{n}</Tx>{on && <div style={{ position: "absolute", right: 14, top: 14 }}><Tick at={at[j]} s={52} /></div>}</div>; })}
  <Cursor path={[[32.6, 980, 1440], [33.25, 250, 920], [33.65, 850, 920], [34.1, 540, 1250]]} clicks={at} /></>; };
const ToVideo: React.FC = () => { const t = useT(); const m = ip(t, 35.9, 36.9), link = t > 38.9; return <>
  <Panel x={90} y={640} w={380} h={470} at={34.9} on={ip(t, 35.3, 35.6, 1, 0.1)}><div style={{ height: 370, display: "grid", placeItems: "center", margin: 22, marginBottom: 0, borderRadius: 24, background: "#E9DCC8" }}><Prod k={0} s={250} /></div><Tx s={32} style={{ textAlign: "center", marginTop: 12 }}>Product photo</Tx></Panel>
  <div style={{ position: "absolute", left: 487, top: 835 }}><Tile n="meta" s={92} /><div style={{ position: "absolute", inset: -14, borderRadius: 36, border: `4px solid ${C.mid}`, opacity: 0.35 + 0.35 * Math.sin(t * 9) }} /></div>
  <Panel x={596} y={570} w={394} h={700} at={35.7} on={m} r={44}><div style={{ position: "absolute", inset: 14, borderRadius: 32, overflow: "hidden", background: `radial-gradient(circle at 50% 42%, #E88A35, #57230A 72%)` }}>
    <div style={{ position: "absolute", left: 53, top: 150 + Math.sin(t * 2.6) * 16, transform: `perspective(700px) rotateY(${Math.sin(t * 2) * 32}deg) rotate(${Math.sin(t * 1.5) * 9}deg) scale(${0.6 + 0.4 * m})`, filter: `blur(${(1 - m) * 24}px) drop-shadow(0 36px 30px rgba(0,0,0,0.45))` }}><Prod k={0} s={260} /></div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 46, textAlign: "center", fontFamily: BIG, fontSize: 58, fontWeight: 800, color: "#fff", opacity: m }}>HEAR EVERY BEAT</div>
    <div style={{ position: "absolute", left: 22, right: 22, bottom: 28, height: 86, borderRadius: 24, display: "flex", alignItems: "center", justifyContent: "center", gap: 14, background: link ? "#fff" : "rgba(0,0,0,0.35)", transform: `scale(${link ? ip(t, 38.9, 39.15, 0.8, 1, back) : 1})` }}><Tx s={32} w={700} c={link ? C.dark : "rgba(255,255,255,0.4)"}>{link ? "Your affiliate link" : "+ add link"}</Tx></div></div></Panel>
  <Panel x={90} y={1300} w={900} h={110} at={37.6} on={ip(t, 38.1, 38.3)} r={30}><div style={{ display: "flex", alignItems: "center", gap: 24, padding: "0 30px", height: "100%" }}><Tile n="claude" s={66} /><Tx s={38} style={{ flex: 1 }}>{t < 38.1 ? "Posting…" : "Posted with your link"}</Tx><Tick at={38.15} s={54} /></div></Panel>
  <Cursor path={[[38.0, 1000, 1500], [38.8, 905, 1215]]} clicks={[38.88]} from={38.3} to={39.75} /></>; };
const Commission: React.FC = () => { const t = useT(); const z = ip(t, 42.8, 43.1); return <>
  <div style={{ opacity: 1 - z }}>
    <Panel y={580} h={430} at={39.75} on={0.2}><div style={{ position: "absolute", inset: 20, borderRadius: 22, overflow: "hidden" }}><Vid id={34241} /></div></Panel><Tag x={790} y={960} at={40.35}>Someone buys</Tag>
    <svg style={{ position: "absolute", left: 500, top: 1015 }} width={80} height={120}><path d={`M40 0V${ip(t, 41.3, 41.6) * 100}`} stroke={C.mid} strokeWidth={9} strokeLinecap="round" strokeDasharray="4 18" /></svg>
    <Panel y={1130} h={210} at={41.4} on={ip(t, 42.2, 42.5)}><div style={{ display: "flex", alignItems: "center", gap: 30, padding: "0 44px", height: "100%" }}><Tile s={112}><Tx s={60} w={800} c={C.dark}>₹</Tx></Tile><div style={{ flex: 1 }}><Tx s={48} w={700}>Commission</Tx><Tx s={34} w={500} c={C.lo}>Added to your account</Tx></div><Tick at={42.3} s={70} /></div></Panel></div>
  <div style={{ opacity: z }}><Panel y={580} h={770} on={0.6}><div style={{ position: "absolute", inset: 20, borderRadius: 22, overflow: "hidden" }}><Vid id={39780} style={{ objectPosition: "24% 50%", filter: "sepia(0.3) brightness(0.72) contrast(1.1)" }} /></div></Panel>
    {[0, 1].map((i) => <Panel key={i} x={160} y={1030 + i * 145} w={760} h={126} at={43.05 + i * 0.35} on={0.8} r={30} style={{ zIndex: 2 }}><div style={{ display: "flex", alignItems: "center", gap: 24, padding: "0 28px", height: "100%" }}><Tile s={74}><Tx s={40} w={800} c={C.dark}>₹</Tx></Tile><div><Tx s={36} w={700}>New commission</Tx><Tx s={28} w={500} c={C.mute}>{["2:14 am", "3:40 am"][i]} · illustration</Tx></div></div></Panel>)}</div></>; };

const PK: [number, string, number, number][] = [[50773, "Festival greetings", 49.65, 51.1], [45945, "Birthday videos", 51.1, 51.85], [40591, "Wedding status", 51.85, 99]];
const Packs: React.FC = () => { const t = useT(); const g = ip(t, 53.3, 53.55), n = Math.round(ip(t, 53.55, 54.5) * 50); const ids = [50773, 45945, 40591]; return <>
  {g < 1 && <div style={{ opacity: 1 - g }}>{t < 49.5 && ([["claude", "Claude", 48.15], ["meta", "Muse", 48.65]] as [string, string, number][]).map(([l, nm, at], i) => <Panel key={l} x={110 + i * 440} y={690} w={420} h={420} at={at} on={0.6}><div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 34, paddingTop: 76 }}><Tile n={l} s={180} /><Tx s={50} w={700}>{nm}</Tx></div></Panel>)}
    {t >= 49.5 && PK.map(([id, nm, a, b], i) => { const act = t >= a && t < b, p = ip(t, 49.5 + i * 0.08, 49.9 + i * 0.08); const pos = [560, 845, 1130][i]; return <div key={id} style={{ position: "absolute", left: 110, top: pos + (1 - p) * 90, width: 860, height: 262, borderRadius: 34, overflow: "hidden", opacity: p * (t >= a ? (act ? 1 : 0.6) : 0.28), border: `3px solid ${act ? C.edge : "rgba(240,160,72,0.25)"}`, boxShadow: act ? "0 0 54px rgba(248,140,59,0.5)" : undefined, transform: `scale(${act ? 1.03 : 1})` }}><Vid id={id} style={{ objectPosition: i ? "50% 12%" : "50% 45%" }} /><div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(14,6,0,0.85), transparent 70%)" }} /><Tx s={52} w={700} style={{ position: "absolute", left: 40, bottom: 34 }}>{nm}</Tx><div style={{ position: "absolute", right: 28, top: 28 }}><Tick at={a + 0.1} s={60} /></div></div>; })}</div>}
  {g > 0 && <div style={{ opacity: g }}><Panel y={570} h={820} on={ip(t, 54.3, 54.6)}><div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 10, padding: 36 }}>{Array.from({ length: 50 }, (_, i) => <div key={i} style={{ height: 104, borderRadius: 12, overflow: "hidden", opacity: i < n ? 1 : 0.1, border: `2px solid rgba(240,160,72,${i < n ? 0.7 : 0.2})`, background: "#000" }}><Img src={staticFile(`b/r42/${ids[i % 3]}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${30 + (i * 17) % 45}% 50%`, filter: "sepia(0.3) brightness(0.9)" }} /></div>)}</div><div style={{ display: "flex", alignItems: "baseline", justifyContent: "center", gap: 22 }}><div style={{ fontFamily: BIG, fontWeight: 800, fontSize: 170, lineHeight: 1, ...gradText(OR) }}>{n}</div><Tx s={50} w={700}>videos in one pack</Tx></div></Panel></div>}</>; };
const Store: React.FC = () => { const t = useT(); const live = t > 56.1, pay = t > 58.95, del = ip(t, 59.9, 60.3), b = ip(t, 58.35, 58.6); return <>
  <div style={{ opacity: 1 - b }}><Panel y={570} h={820} at={54.95} on={live ? 0.9 : 0.1}><div style={{ display: "flex", alignItems: "center", gap: 14, height: 76, padding: "0 30px", borderBottom: "2px solid rgba(240,160,72,0.2)" }}>{[C.mid, C.lo, "#7A5A38"].map((c) => <div key={c} style={{ width: 20, height: 20, borderRadius: 99, background: c }} />)}<Tx s={28} w={500} c={C.cream} style={{ marginLeft: 20 }}>your store on Instamojo · illustration</Tx></div>
    <div style={{ display: "flex", gap: 10, margin: "28px 30px", height: 400, borderRadius: 24, overflow: "hidden" }}>{[50773, 45945, 40591].map((id) => <div key={id} style={{ flex: 1, overflow: "hidden" }}><Vid id={id} /></div>)}</div>
    <div style={{ padding: "0 34px", display: "flex", alignItems: "center", justifyContent: "space-between" }}><div><Tx s={46} w={700}>Greeting video pack</Tx><Tx s={34} w={500} c={C.mute} style={{ marginTop: 6 }}>50 ready-made videos</Tx></div></div>
    <div style={{ margin: "26px 34px", height: 104, borderRadius: 28, display: "grid", placeItems: "center", background: live ? OR : "#57422C" }}><Tx s={42} w={700} c={live ? C.dark : C.cream}>{live ? "✓ Live: Buy now" : "Publish"}</Tx></div></Panel><Cursor path={[[55.2, 980, 1560], [56.0, 560, 1310]]} clicks={[56.1]} who="You" to={58} /></div>
  <div style={{ opacity: b }}>
    <Panel y={600} h={200} on={pay ? 0.8 : 0}><div style={{ display: "flex", alignItems: "center", gap: 30, padding: "0 44px", height: "100%" }}><Tile s={104}><svg width={60} height={60} viewBox="0 0 24 24" fill="none" stroke={C.dark} strokeWidth={2.3} strokeLinecap="round"><path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6" /></svg></Tile><div style={{ flex: 1 }}><Tx s={46} w={700}>A buyer pays</Tx><Tx s={34} w={500} c={C.lo}>{pay ? "Payment received" : "Checking out…"}</Tx></div><Tick at={59.0} s={68} /></div></Panel>
    <svg style={{ position: "absolute", left: 500, top: 800 }} width={80} height={280}><path d="M40 10V270" stroke="rgba(255,255,255,0.15)" strokeWidth={6} /><path d={`M40 10V${10 + del * 260}`} stroke={C.mid} strokeWidth={9} strokeLinecap="round" /></svg>
    <div style={{ position: "absolute", left: 455, top: 785 + del * 130, opacity: pay ? 1 : 0 }}><Cart icon="pack" size={170} tone={2} ry={del * 360} /></div>
    <Panel y={1090} h={200} at={59.1} on={ip(t, 60.2, 60.4)}><div style={{ display: "flex", alignItems: "center", gap: 30, padding: "0 44px", height: "100%" }}><Tile n="claude" s={104} /><div style={{ flex: 1 }}><Tx s={46} w={700}>{t > 60.2 ? "Pack delivered" : "Sending the pack…"}</Tx><Tx s={34} w={500} c={C.lo}>Automatically</Tx></div><Tick at={60.3} s={68} /></div></Panel></div></>; };
const Scale: React.FC = () => { const t = useT(); return <>
  <Panel x={290} y={580} w={500} h={270} at={61.35} on={ip(t, 62.6, 62.9)}><div style={{ display: "flex", alignItems: "center", gap: 28, height: "100%", padding: "0 40px" }}><Cart icon="pack" size={150} tone={2} /><div><Tx s={44} w={700}>Your work</Tx><div style={{ fontFamily: BIG, fontSize: 92, lineHeight: 1.1, fontWeight: 800, ...gradText(OR) }}>{t > 62.6 ? "once" : "…"}</div></div></div></Panel>
  <svg style={{ position: "absolute", left: 0, top: 850 }} width={1080} height={110}>{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M540 0C540 60 ${190 + i * 175} 40 ${190 + i * 175} 105`} stroke={C.mid} strokeWidth={5} fill="none" strokeDasharray={420} strokeDashoffset={420 * (1 - ip(t, 63.1 + i * 0.05, 63.6 + i * 0.05))} opacity={0.75} />)}</svg>
  {Array.from({ length: 15 }, (_, i) => { const at = 63.45 + i * 0.09, p = ip(t, at, at + 0.25, 0, 1, back); return <div key={i} style={{ position: "absolute", left: 116 + (i % 5) * 175, top: 965 + Math.floor(i / 5) * 148, width: 148, height: 128, borderRadius: 28, transform: `scale(${Math.max(0, p)})`, background: "linear-gradient(165deg, #5A3E22, #2B1D0F)", border: `2px solid ${C.edge}`, display: "grid", placeItems: "center" }}><svg width={66} height={66} viewBox="0 0 24 24" fill={C.lo}><circle cx={12} cy={8} r={4.4} /><path d="M3.5 21c0-5 4-7 8.500-7s8.500 2 8.500 7z" /></svg><div style={{ position: "absolute", right: -8, top: -8 }}><Tick at={at + 0.2} s={40} /></div></div>; })}</>; };
const Recap: React.FC = () => { const t = useT(); const run = ip(t, 67.2, 67.6); return <>{ITEMS.map(([ic, n], i) => { const at = 65.15 + i * 0.28; return <Panel key={ic} y={590 + i * 215} h={190} at={at} on={run}><div style={{ display: "flex", alignItems: "center", gap: 34, height: "100%", padding: "0 44px" }}><Cart icon={ic} size={120} tone={i} ry={(1 - ip(t, at, at + 0.5)) * 220 + run * Math.sin(t * 4 + i) * 16} /><div style={{ flex: 1 }}><Tx s={48} w={700}>{n}</Tx><Tx s={34} w={500} c={run > 0.5 ? C.lo : C.mute}>{run > 0.5 ? "Working for you" : "Set up once"}</Tx></div><Tick at={66.5 + i * 0.13} s={66} /></div></Panel>; })}
  <div style={{ position: "absolute", left: 110, top: 1260, width: 860, height: 16, borderRadius: 9, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}><div style={{ position: "absolute", left: `${((t * 0.9) % 1.3) * 100 - 30}%`, width: "30%", height: "100%", background: OR, opacity: run }} /></div></>; };

/* ---------- timeline ---------- */
type Seg = { a: number; b: number; k: "g" | "f"; C: React.FC };
const SEGS: Seg[] = [
  { a: 0, b: 5.95, k: "f", C: Hook }, { a: 5.95, b: 8.3, k: "f", C: Three }, { a: 8.3, b: 12.1, k: "g", C: Once }, { a: 12.1, b: 13.72, k: "f", C: Save },
  { a: 13.72, b: 16.25, k: "g", C: () => <Install i={0} a={13.75} drop={15.3} sub="Runs on autopilot" /> }, { a: 16.25, b: 19.25, k: "g", C: Connect }, { a: 19.25, b: 25.7, k: "g", C: Pipeline }, { a: 25.7, b: 28.22, k: "g", C: Curve }, { a: 28.22, b: 29.62, k: "g", C: Nothing },
  { a: 29.62, b: 31.85, k: "g", C: () => <Install i={1} a={29.65} drop={31.0} sub="Finds, makes and posts" /> }, { a: 31.85, b: 34.85, k: "g", C: Products }, { a: 34.85, b: 39.72, k: "g", C: ToVideo }, { a: 39.72, b: 43.98, k: "g", C: Commission },
  { a: 43.98, b: 46.45, k: "g", C: () => <Install i={2} a={44.0} drop={45.5} sub="Make once, sell again" /> }, { a: 46.45, b: 47.95, k: "f", C: Interesting }, { a: 47.95, b: 54.9, k: "g", C: Packs }, { a: 54.9, b: 61.3, k: "g", C: Store }, { a: 61.3, b: 65.1, k: "g", C: Scale }, { a: 65.1, b: 68.45, k: "g", C: Recap },
  { a: 68.45, b: D.duration + HOLD, k: "f", C: CTA },
];
export const HEADS: HL[] = [
  { a: 8.3, b: 10.3, eye: "The best part", l1: [["Set", 9.5], ["it", 9.7], ["up", 9.8]], l2: [["once", 9.95]] },
  { a: 10.3, b: 12.1, eye: "And then", l1: [["It", 10.4], ["keeps", 10.5], ["working", 10.7]], l2: [["every", 11.6], ["day", 11.9]] },
  { a: 13.72, b: 16.25, eye: "Way one", l1: [["A", 14.6], ["faceless", 14.7], ["page", 15.0]], l2: [["on", 15.3], ["autopilot", 15.6]] },
  { a: 16.25, b: 17.75, eye: "First", l1: [["Connect", 16.3], ["Muse", 16.6]], l2: [["to", 16.8], ["Claude", 17.1], ["Code", 17.3]] },
  { a: 17.75, b: 19.25, eye: "Then", l1: [["Give", 18.1], ["it", 18.2]], l2: [["one", 18.4], ["prompt", 18.6]] },
  { a: 19.25, b: 21.1, eye: "Every morning", l1: [["It", 19.7], ["finds", 20.0]], l2: [["a", 20.2], ["trending", 20.4], ["topic", 20.6]] },
  { a: 21.1, b: 21.85, eye: "Every morning", l1: [["Writes", 21.2]], l2: [["a", 21.4], ["script", 21.5]] },
  { a: 21.85, b: 23.1, eye: "Every morning", l1: [["Makes", 21.9], ["a", 22.1], ["video", 22.2]], l2: [["in", 22.5], ["Muse", 22.7]] },
  { a: 23.1, b: 25.7, eye: "Every morning", l1: [["Posts", 23.2], ["it", 23.4], ["to", 23.6], ["your", 23.7]], l2: [["Facebook", 23.8], ["&", 24.1], ["Shorts", 24.5]] },
  { a: 25.7, b: 27.15, eye: "Now", l1: [["As", 26.1], ["the", 26.3], ["views"  , 26.5]], l2: [["go", 26.65], ["up", 26.8]] },
  { a: 27.15, b: 28.22, eye: "Now", l1: [["The", 27.2], ["platform", 27.3]], l2: [["pays", 27.7], ["you", 27.9]] },
  { a: 28.22, b: 29.62, eye: "You need", l1: [["No", 28.3], ["face,", 28.4], ["no", 28.9], ["camera,", 29.0]], l2: [["nothing", 29.4]] },
  { a: 29.62, b: 31.85, eye: "Way two", l1: [["An", 30.8], ["affiliate", 31.0]], l2: [["machine", 31.3]] },
  { a: 31.85, b: 34.85, eye: "Every day", l1: [["Claude", 32.4], ["finds", 32.6]], l2: [["trending", 33.2], ["products", 33.5]] },
  { a: 34.85, b: 37.55, eye: "Then it turns", l1: [["A", 35.4], ["product", 35.5], ["photo", 35.8]], l2: [["into", 36.1], ["a", 36.4], ["video", 36.6]] },
  { a: 37.55, b: 39.72, eye: "And it posts it", l1: [["With", 38.5], ["your", 38.7]], l2: [["affiliate", 38.9], ["link", 39.2]] },
  { a: 39.72, b: 41.35, eye: "So", l1: [["Whoever", 40.0], ["buys", 40.3]], l2: [["through", 40.6], ["it", 40.9]] },
  { a: 41.35, b: 42.8, eye: "So", l1: [["The", 41.4], ["commission", 41.5], ["goes", 41.7]], l2: [["to", 42.0], ["your", 42.3], ["account", 42.4]] },
  { a: 42.8, b: 43.98, eye: "So", l1: [["Even", 42.95], ["while"  , 43.2]], l2: [["you’re", 43.4], ["sleeping", 43.5]] },
  { a: 43.98, b: 46.45, eye: "Way three", l1: [["Digital", 45.2]], l2: [["packs", 45.8]] },
  { a: 47.95, b: 49.5, eye: "With", l1: [["Claude", 48.2]], l2: [["and", 48.5], ["Muse", 48.7]] },
  { a: 49.5, b: 51.1, eye: "You make", l1: [["Festival", 49.7]], l2: [["greeting", 50.2], ["videos", 50.5]] },
  { a: 51.1, b: 51.85, eye: "You make", l1: [["Birthday", 51.2]], l2: [["videos", 51.35]] },
  { a: 51.85, b: 53.3, eye: "You make", l1: [["Wedding", 52.0]], l2: [["status", 52.3], ["videos", 52.6]] },
  { a: 53.3, b: 54.9, eye: "All together", l1: [["A", 53.4], ["pack", 53.5], ["of", 53.7]], l2: [["50", 54.0], ["videos", 54.3]] },
  { a: 54.9, b: 58.35, eye: "Put the pack", l1: [["Up", 55.5], ["for", 55.7], ["sale", 56.0]], l2: [["on", 56.2], ["Instamojo", 57.4]] },
  { a: 58.35, b: 61.3, eye: "Whoever pays", l1: [["The", 59.2], ["pack", 59.4], ["gets", 59.7], ["delivered", 60.0]], l2: [["automatically", 60.7]] },
  { a: 61.3, b: 63.0, eye: "So you", l1: [["Do", 61.9], ["the", 62.1], ["work", 62.2]], l2: [["only", 62.4], ["once", 62.7]] },
  { a: 63.0, b: 65.1, eye: "It doesn’t matter", l1: [["How", 64.1], ["many", 64.3]], l2: [["people", 64.5], ["buy", 64.7]] },
  { a: 65.1, b: 67.2, eye: "That’s it guys", l1: [["Set", 66.2], ["it", 66.3], ["up", 66.4]], l2: [["once", 66.5]] },
  { a: 67.2, b: 68.45, eye: "And the system", l1: [["Works", 67.7]], l2: [["for", 68.0], ["you", 68.2]] },
];
const Fade: React.FC<{ s: Seg; children: React.ReactNode }> = ({ s, children }) => { const t = useT(); if (s.k === "f") return <>{children}</>; const o = Math.min(ip(t, s.a, s.a + 0.14), ip(t, s.b - 0.1, s.b, 1, 0)); return <AbsoluteFill style={{ opacity: o, filter: o < 0.97 ? `blur(${(1 - o) * 12}px)` : undefined, transform: `scale(${ip(t, s.a, s.b, 1, 1.025, (x) => x)})`, transformOrigin: "50% 50%" }}>{children}</AbsoluteFill>; };

const SFX: [number, string, number][] = [
  [0.02, "impact", 0.07], [1.1, "whoosh", 0.05], [1.9, "impact", 0.07], [2.25, "swish", 0.05], [3.1, "click", 0.07], [3.5, "whoosh", 0.06], [5.0, "impact", 0.08], [5.95, "whoosh", 0.05], [6.35, "pop", 0.06], [6.6, "pop", 0.06], [6.85, "pop", 0.06], [7.2, "ding", 0.04],
  [8.3, "swish", 0.04], [9.85, "click", 0.08], [10.5, "blip", 0.03], [10.9, "blip", 0.03], [11.3, "blip", 0.03], [11.7, "ding", 0.04], [12.1, "whoosh", 0.05], [12.3, "impact", 0.06], [12.75, "click", 0.08],
  [13.72, "whoosh", 0.05], [15.5, "click", 0.09], [15.6, "ding", 0.05], [17.25, "click", 0.06], [18.0, "typing", 0.045], [19.05, "click", 0.08], [20.6, "pop", 0.05], [21.1, "typing", 0.035], [21.85, "swish", 0.04], [22.85, "ding", 0.04], [23.75, "pop", 0.05], [24.45, "pop", 0.05],
  [25.9, "riser", 0.03], [27.75, "notify", 0.05], [28.5, "swish", 0.05], [29.05, "swish", 0.05], [29.4, "swish", 0.05], [29.62, "whoosh", 0.05], [31.2, "click", 0.09], [31.3, "ding", 0.05], [33.3, "click", 0.07], [33.7, "click", 0.07], [34.15, "click", 0.07],
  [36.0, "riser", 0.03], [38.15, "ding", 0.04], [38.9, "pop", 0.06], [40.35, "pop", 0.05], [42.3, "notify", 0.05], [43.1, "notify", 0.045], [43.45, "notify", 0.045], [43.98, "whoosh", 0.05], [45.7, "click", 0.09], [45.8, "ding", 0.05],
  [46.45, "whoosh", 0.05], [46.55, "impact", 0.07], [47.3, "swish", 0.05], [48.15, "pop", 0.05], [48.65, "pop", 0.05], [49.7, "swish", 0.04], [51.1, "swish", 0.04], [51.9, "swish", 0.04], [53.55, "typing", 0.035], [54.5, "ding", 0.05],
  [56.1, "click", 0.08], [56.2, "ding", 0.04], [59.0, "notify", 0.05], [59.9, "swish", 0.05], [60.3, "ding", 0.05], [62.6, "pop", 0.05], [63.5, "blip", 0.03], [63.8, "blip", 0.03], [64.1, "blip", 0.03], [64.4, "blip", 0.03], [65.15, "pop", 0.05], [65.43, "pop", 0.05], [65.71, "pop", 0.05], [67.3, "ding", 0.05],
  [68.45, "whoosh", 0.05], [69.3, "swish", 0.05], [69.7, "typing", 0.045], [70.15, "click", 0.09], [70.95, "pop", 0.05], [71.11, "pop", 0.05], [71.27, "pop", 0.05], [71.5, "ding", 0.05], [71.85, "swish", 0.05],
];
export const Reel42: React.FC<{ voiceOnly?: boolean }> = ({ voiceOnly }) => (
  <Fonts><AbsoluteFill style={{ background: "#000" }}>
    <Stage />
    {SEGS.map((s, i) => <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)}><Start.Provider value={f(s.a) / FPS}><Fade s={s}><s.C /></Fade></Start.Provider></Sequence>)}
    {HEADS.map((h, i) => <Headline key={i} h={h} />)}
    <Audio src={staticFile(SRC)} />
    {!voiceOnly && <Music src="r/r42_music.mp3" total={D.duration + HOLD} base={0.06} boosts={[[D.duration, D.duration + HOLD, 0.11]]} />}
    {SFX.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
  </AbsoluteFill></Fonts>
);
