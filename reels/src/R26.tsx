import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "../public/r/r26_words.json";
import face from "../public/r/r26_face.json";
import run from "../public/r/r26_run.json";
import { f, FPS, INTER, MONO, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";

/* Reel 26: Obscura, v2 "real" look (the user asked for realistic: real websites, real look, real things).
   Dark, clean tech style: near-black stage, real browser/terminal/editor windows, Inter only, one accent colour.
   No mascot, emoji or cartoon clips. Everything on screen is real:
   - page-load recordings of wired.com and nasa.gov, and a real Playwright run that visited 50 public sites
     (10 Dec 2026, headless Chromium in this container): 186.5 s total, peak Chromium RSS ~2.0 GB, 48 screenshots,
     two failures (ibm.com timeout, pypi.org certificate error), several sites blocked the bot. Data: public/r/r26_run.json.
   - github.com/h4ckf0r0day/obscura recorded the same day (39.5k stars, Apache-2.0); README speed table and Puppeteer code.
   - one photoreal Higgsfield shot (labelled "AI footage" on screen).
   Times = seconds on the 66.03 s cut, plus a 2.8 s end card. */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[]; h: number[] };
type Row = { n: number; site: string; ok: boolean; ms: number; title: string; mem_mb: number; t: number };
const RUN = run as { total_s: number; peak_mem_mb: number; rows: Row[] };
const BASE = "r/r26fx_aroll.mp4";
const MATTE = "r/r26_matte.webm";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R26_FRAMES = Math.ceil(END * FPS);

const BG = "#0A0B0D", PANEL = "#15171B", LINE = "#2A2D34", TXT = "#F4F4F5", MUTED = "#8B9099", AC = "#FF6A3D", GOOD = "#3DDC97", BAD = "#FF5C5C";
const L = (abs: number, a: number) => f(abs) - f(a);
const ease = Easing.out(Easing.cubic);
const backE = Easing.out(Easing.back(1.2)); // one personality: quick, slight overshoot
const pop = (frame: number, at: number, d = 7) => interpolate(frame - at, [0, d], [0, 1], { ...clamp, easing: backE });
const fade = (frame: number, at: number, d = 6) => interpolate(frame - at, [0, d], [0, 1], clamp);
const shortTitle = (r: Row) => (r.ok ? (r.title || "(no title)") : r.title.includes("Timeout") ? "timed out" : "failed");
const blocked = (r: Row) => /just a moment|403|access denied|attention required|technical difficulties/i.test(r.title);

/* ---------- speaker placement (same as the cream style) ---------- */
const smooth = (arr: number[], t: number) => {
  const i = Math.max(0, FT.t.findIndex((x) => x > t) - 1); let s = 0, n = 0;
  for (let k = Math.max(0, i - 3); k <= Math.min(arr.length - 1, i + 3); k++) { s += arr[k]; n++; }
  return s / n;
};
const CARD = { x: 40, y: 1010, w: 1000, h: 870, r: 40 };
const SC = 0.98;
const placement = (t: number) => {
  const hairTop = smooth(FT.cy, t) - 0.85 * smooth(FT.h, t);
  return { left: (1080 - 1080 * SC) / 2, top: CARD.y - 170 - hairTop * SC };
};

/* ---------- shared look ---------- */
const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: BG }}>
    <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 0%, rgba(255,106,61,0.10), transparent 55%)" }} />
    {children}
  </AbsoluteFill>
);
const In: React.FC<{ at: number; x: number; y: number; w: number; h?: number; children: React.ReactNode; z?: number }> = ({ at, x, y, w, h, children }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 8);
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: Math.min(1, k * 1.6), transform: `translateY(${(1 - k) * 24}px) scale(${0.97 + 0.03 * k})` }}>{children}</div>;
};
const Dots = () => <div style={{ display: "flex", gap: 9 }}>{["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 99, background: c }} />)}</div>;
const Win: React.FC<{ url?: string; title?: string; h: number; children: React.ReactNode; light?: boolean }> = ({ url, title, h, children, light }) => (
  <div style={{ width: "100%", height: h, borderRadius: 18, overflow: "hidden", background: light ? "#fff" : PANEL, border: `1px solid ${LINE}`, boxShadow: "0 30px 70px rgba(0,0,0,0.55)" }}>
    <div style={{ height: 50, display: "flex", alignItems: "center", gap: 16, padding: "0 18px", background: "#1C1E23", borderBottom: `1px solid ${LINE}` }}>
      <Dots />
      {url !== undefined
        ? <div style={{ flex: 1, height: 32, borderRadius: 8, background: "#0F1013", display: "flex", alignItems: "center", padding: "0 14px", fontFamily: INTER, fontSize: 20, color: "#C4C7CE" }}><span style={{ color: MUTED, marginRight: 8 }}>🔒</span>{url}</div>
        : <div style={{ fontFamily: MONO, fontSize: 20, color: MUTED }}>{title}</div>}
    </div>
    <div style={{ position: "relative", height: h - 50, overflow: "hidden" }}>{children}</div>
  </div>
);
const Tag: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = MUTED }) => (
  <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 2, textTransform: "uppercase", color }}>{children}</div>
);
const Title: React.FC<{ at: number; y: number; size?: number; children: React.ReactNode; x?: number }> = ({ at, y, size = 84, children, x = 60 }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 8);
  return <div style={{ position: "absolute", left: x, right: 60, top: y, fontFamily: INTER, fontWeight: 800, fontSize: size, lineHeight: 1.04, letterSpacing: -size * 0.035, color: TXT, opacity: Math.min(1, k * 1.6), transform: `translateY(${(1 - k) * 18}px)` }}>{children}</div>;
};
const A: React.FC<{ children: React.ReactNode; c?: string }> = ({ children, c = AC }) => <span style={{ color: c }}>{children}</span>;
const Chip: React.FC<{ at: number; children: React.ReactNode; on?: boolean }> = ({ at, children, on }) => {
  const frame = useCurrentFrame(); if (frame < at) return null; const k = pop(frame, at, 7);
  return <div style={{ display: "inline-flex", padding: "10px 20px", borderRadius: 999, border: `1px solid ${on ? AC : LINE}`, background: on ? "rgba(255,106,61,0.12)" : PANEL, color: on ? AC : "#D4D6DB", fontFamily: INTER, fontWeight: 600, fontSize: 28, opacity: Math.min(1, k * 1.6), transform: `scale(${0.9 + 0.1 * k})` }}>{children}</div>;
};
const Stat: React.FC<{ at: number; x: number; y: number; w: number; label: string; value: string; color?: string; note?: string }> = ({ at, x, y, w, label, value, color = TXT, note }) => (
  <In at={at} x={x} y={y} w={w}>
    <div style={{ padding: "24px 28px", borderRadius: 18, background: PANEL, border: `1px solid ${LINE}` }}>
      <Tag>{label}</Tag>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 76, letterSpacing: -3, color, marginTop: 6, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      {note && <div style={{ fontFamily: INTER, fontSize: 22, color: MUTED, marginTop: 4 }}>{note}</div>}
    </div>
  </In>
);
const Timer: React.FC<{ from: number; max?: number; color?: string }> = ({ from, max, color = BAD }) => {
  const frame = useCurrentFrame(); let s = Math.max(0, (frame - from) / FPS); if (max) s = Math.min(s, max);
  return <span style={{ fontFamily: MONO, fontWeight: 700, color, fontVariantNumeric: "tabular-nums" }}>{s.toFixed(1)} s</span>;
};
const Loader: React.FC<{ size?: number }> = ({ size = 26 }) => {
  const frame = useCurrentFrame();
  return <div style={{ width: size, height: size, borderRadius: 99, border: `3px solid ${LINE}`, borderTopColor: AC, transform: `rotate(${frame * 16}deg)` }} />;
};
const Source: React.FC<{ at: number; y: number; children: React.ReactNode }> = ({ at, y, children }) => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", left: 60, right: 60, top: y, fontFamily: INTER, fontSize: 22, color: MUTED, opacity: fade(frame, at) }}>{children}</div>;
};

/* ---------- beats ---------- */
const Start: React.FC = () => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", left: 0, right: 0, top: 150, display: "flex", justifyContent: "center", opacity: fade(frame, 3) }}>
    <div style={{ padding: "10px 22px", borderRadius: 999, background: "rgba(10,11,13,0.6)", border: "1px solid rgba(255,255,255,0.15)", fontFamily: MONO, fontSize: 24, letterSpacing: 3, color: "#fff" }}>GITHUB FIND</div>
  </div>;
};
const LoadWin: React.FC<{ src: string; url: string; at: number; y?: number; h?: number }> = ({ src, url, at, y = 250, h = 560 }) => (
  <In at={at} x={60} y={y} w={960}>
    <Win url={url} h={h}>
      <OffthreadVideo src={staticFile(src)} muted style={{ width: 960, height: 600, objectFit: "cover", objectPosition: "50% 0%", background: "#fff" }} />
      <div style={{ position: "absolute", right: 16, bottom: 16, display: "flex", alignItems: "center", gap: 12, padding: "10px 16px", borderRadius: 12, background: "rgba(10,11,13,0.85)", fontSize: 26 }}><Loader /><Timer from={at} /></div>
    </Win>
  </In>
);
const Slow: React.FC = () => {
  const a = 1.94;
  return <>
    <Title at={L(2.06, a)} y={100} size={80}>Painfully <A c={BAD}>slow</A>.</Title>
    <LoadWin src="b/r26/load0.mp4" url="wired.com" at={2} />
  </>;
};
const Tabs: React.FC = () => {
  const a = 4.85; const frame = useCurrentFrame();
  const tabs = ["nasa.gov", "wired.com", "theverge.com", "bbc.com"];
  return <>
    <Title at={L(5.44, a)} y={90} size={74}>Browsing <A>multiple</A> websites</Title>
    <div style={{ position: "absolute", left: 60, top: 196, display: "flex", gap: 6 }}>
      {tabs.map((t, i) => <div key={t} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderRadius: "12px 12px 0 0", background: i === 0 ? "#1C1E23" : "#121317", border: `1px solid ${LINE}`, borderBottom: "none", fontFamily: INTER, fontSize: 20, color: i === 0 ? TXT : MUTED, opacity: fade(frame, 2 + i * 3) }}><Loader size={18} />{t}</div>)}
    </div>
    <LoadWin src="b/r26/load1.mp4" url="nasa.gov" at={1} y={240} h={540} />
  </>;
};
const Someone: React.FC = () => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", left: 0, right: 0, top: 160, display: "flex", justifyContent: "center", opacity: fade(frame, L(7.3, 6.9)) }}>
    <div style={{ padding: "14px 26px", borderRadius: 16, background: "rgba(10,11,13,0.7)", border: "1px solid rgba(255,255,255,0.15)", fontFamily: INTER, fontWeight: 700, fontSize: 40, color: "#fff" }}>someone on <span style={{ color: AC }}>GitHub</span></div>
  </div>;
};
const Clever: React.FC = () => {
  const a = 8.45;
  return <>
    <Title at={L(9.14, a)} y={110} size={84}>A clever way<br />around it.</Title>
    <In at={L(8.7, a)} x={60} y={340} w={960}>
      <Win url="github.com/h4ckf0r0day/obscura" h={430}>
        <OffthreadVideo src={staticFile("b/r26/gh_top.mp4")} muted style={{ position: "absolute", left: -560, top: -150, width: 1600, height: 1000, objectFit: "cover", filter: "blur(10px)" }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: MONO, fontSize: 30, color: "#fff", background: "rgba(10,11,13,0.35)" }}>repository · revealed in a moment</div>
      </Win>
    </In>
  </>;
};
const LOG = RUN.rows;
const Fifty: React.FC = () => {
  const frame = useCurrentFrame(); const a = 10.3;
  const t0 = L(11.6, a), t1 = L(13.9, a);
  const shown = Math.round(interpolate(frame, [t0, t1], [0, 50], clamp));
  const gridAt = L(13.9, a);
  const okShots = LOG.filter((r) => r.ok);
  return <>
    <Title at={L(11.56, a)} y={90} size={72}>Claude, visit <A>{frame < t0 ? 50 : Math.max(1, shown)}</A> websites</Title>
    {frame < gridAt + 4 && <In at={1} x={60} y={220} w={960}>
      <Win title="terminal · node visit50.js  (real run, sped up)" h={560}>
        <div style={{ padding: "16px 22px", fontFamily: MONO, fontSize: 21, lineHeight: 1.5, color: "#C4C7CE", opacity: interpolate(frame, [gridAt, gridAt + 4], [1, 0], clamp) }}>
          {LOG.slice(Math.max(0, shown - 13), shown).map((r) => (
            <div key={r.n} style={{ whiteSpace: "nowrap", overflow: "hidden" }}>
              <span style={{ color: MUTED }}>[{String(r.n).padStart(2, " ")}/50]</span>{" "}
              <span style={{ color: r.ok ? (blocked(r) ? "#FEBC2E" : GOOD) : BAD }}>{r.ok ? (blocked(r) ? "blk" : "ok ") : "ERR"}</span>{" "}
              <span style={{ color: TXT }}>{String(r.ms).padStart(6, " ")} ms</span>  {r.site}
            </div>
          ))}
        </div>
      </Win>
    </In>}
    {frame >= gridAt && <div style={{ position: "absolute", left: 60, top: 230, width: 960, display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 8 }}>
      {okShots.slice(0, 48).map((r, i) => {
        const at = gridAt + Math.floor(i * 0.9); const k = pop(frame, at, 6);
        return <div key={r.n} style={{ aspectRatio: "16 / 10", borderRadius: 6, overflow: "hidden", background: PANEL, border: `1px solid ${LINE}`, opacity: frame < at ? 0 : Math.min(1, k * 1.6), transform: `scale(${0.85 + 0.15 * k})` }}>
          <Img src={staticFile(`b/r26/shots/${String(r.n).padStart(2, "0")}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>;
      })}
    </div>}
    {frame >= gridAt && <Source at={gridAt + 10} y={720}>Real screenshots from our test run · 10 Dec 2026</Source>}
  </>;
};
const Simple: React.FC = () => {
  const a = 16.55;
  return <>
    <Title at={L(16.7, a)} y={200} size={96}>Sounds simple,<br /><A>right?</A></Title>
    <In at={L(16.9, a)} x={60} y={470} w={960}>
      <Win title="terminal" h={150}>
        <div style={{ padding: "22px 24px", fontFamily: MONO, fontSize: 28, color: TXT }}><span style={{ color: GOOD }}>✓</span> done · 50 sites</div>
      </Win>
    </In>
  </>;
};
const MemChart: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame(); const W = 960, H = 200; const max = 2200;
  const k = interpolate(frame, [at, at + 30], [0, 1], { ...clamp, easing: ease });
  const pts = LOG.map((r, i) => [(i / (LOG.length - 1)) * W, H - (r.mem_mb / max) * H]);
  const n = Math.max(2, Math.round(pts.length * k));
  const d = pts.slice(0, n).map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return <svg width={W} height={H} style={{ overflow: "visible", opacity: frame < at ? 0 : 1 }}>
    {[0.5, 1, 1.5, 2].map((g) => <g key={g}><line x1={0} x2={W} y1={H - (g * 1024 / max) * H} y2={H - (g * 1024 / max) * H} stroke={LINE} strokeDasharray="4 6" /><text x={W - 4} y={H - (g * 1024 / max) * H - 6} textAnchor="end" fill={MUTED} fontFamily="Inter" fontSize={18}>{g} GB</text></g>)}
    <path d={`${d} L${pts[n - 1][0]},${H} L0,${H} Z`} fill="rgba(255,92,92,0.15)" />
    <path d={d} fill="none" stroke={BAD} strokeWidth={4} strokeLinejoin="round" />
  </svg>;
};
const Heavy: React.FC = () => {
  const a = 17.7; const mins = Math.floor(RUN.total_s / 60), secs = Math.round(RUN.total_s % 60);
  return <>
    <Title at={L(17.94, a)} y={80} size={72}>Behind the scenes</Title>
    <Stat at={L(20.68, a)} x={60} y={200} w={468} label="50 pages took" value={`${mins} min ${secs} s`} color={BAD} />
    <Stat at={L(22.04, a)} x={552} y={200} w={468} label="Chromium memory" value={`${(RUN.peak_mem_mb / 1024).toFixed(1)} GB`} color={BAD} note="peak, all processes" />
    <In at={L(18.9, a)} x={60} y={450} w={960}>
      <div style={{ padding: "20px 0 0" }}><Tag>Chromium memory during the run</Tag><div style={{ height: 14 }} /><MemChart at={L(19.2, a)} /></div>
    </In>
    <Source at={L(19.5, a)} y={740}>Our test: headless Chromium via Playwright, 50 public sites, 10 Dec 2026</Source>
  </>;
};
const Problem: React.FC = () => {
  const frame = useCurrentFrame(); const a = 22.85;
  const slow = [...LOG].sort((x, y) => y.ms - x.ms).slice(0, 5);
  return <>
    <Title at={L(23.36, a)} y={80} size={80}>That's the <A c={BAD}>problem</A>.</Title>
    <In at={L(23.6, a)} x={60} y={220} w={960}>
      <div style={{ padding: "24px 28px", borderRadius: 18, background: PANEL, border: `1px solid ${LINE}` }}>
        <Tag>Slowest pages in our run</Tag>
        {slow.map((r, i) => {
          const k = interpolate(frame, [L(23.8, a) + i * 4, L(23.8, a) + i * 4 + 16], [0, 1], { ...clamp, easing: ease });
          return <div key={r.n} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 18 }}>
            <div style={{ width: 210, fontFamily: INTER, fontWeight: 600, fontSize: 26, color: TXT }}>{r.site}</div>
            <div style={{ flex: 1, height: 26, borderRadius: 6, background: "#1E2025" }}><div style={{ width: `${(r.ms / 20002) * 100 * k}%`, height: "100%", borderRadius: 6, background: BAD }} /></div>
            <div style={{ width: 150, textAlign: "right", fontFamily: MONO, fontSize: 24, color: r.ok ? TXT : BAD }}>{r.ok ? `${(r.ms / 1000).toFixed(1)} s` : "timeout"}</div>
          </div>;
        })}
      </div>
    </In>
    <Source at={L(25.0, a)} y={700}>Time to the page's load event, one visit each</Source>
  </>;
};
const Reveal: React.FC = () => {
  const frame = useCurrentFrame(); const a = 26.45;
  const stars = interpolate(frame, [L(27.1, a), L(28.2, a)], [0, 39.5], { ...clamp, easing: ease });
  return <Stage>
    <div style={{ position: "absolute", left: 60, top: 120 }}><Tag color={AC}>Open-source · GitHub</Tag></div>
    <Title at={L(27.1, a)} y={160} size={150}>Obscura</Title>
    <In at={2} x={60} y={380} w={960}>
      <Win url="github.com/h4ckf0r0day/obscura" h={650}>
        <OffthreadVideo src={staticFile("b/r26/gh_top.mp4")} muted style={{ width: 960, height: 600, objectFit: "cover", objectPosition: "50% 0%" }} />
      </Win>
    </In>
    <div style={{ position: "absolute", left: 60, top: 1070, display: "flex", gap: 16 }}>
      <Chip at={L(27.1, a)} on>★ {stars.toFixed(1)}k stars</Chip><Chip at={L(27.5, a)}>Apache-2.0</Chip><Chip at={L(27.8, a)}>3.2k forks</Chip>
    </div>
    <Source at={L(28.0, a)} y={1150}>Read from the repository page on 10 Dec 2026</Source>
  </Stage>;
};
const Rust: React.FC = () => {
  const a = 29.35;
  return <>
    <Title at={0} y={80} size={70}>Open source. Built in <A>Rust</A>.</Title>
    <In at={2} x={60} y={190} w={960}>
      <Win url="github.com/h4ckf0r0day/obscura#readme" h={430} light>
        <OffthreadVideo src={staticFile("b/r26/gh_native.mp4")} muted style={{ position: "absolute", left: -30, top: -60, width: 1440, height: 900 }} />
      </Win>
    </In>
    <div style={{ position: "absolute", left: 60, right: 60, top: 660, display: "flex", flexWrap: "wrap", gap: 12 }}>
      <Chip at={L(30.02, a)} on>rust</Chip><Chip at={L(30.4, a)}>headless</Chip><Chip at={L(31.74, a)} on>AI agents</Chip><Chip at={L(32.2, a)}>playwright</Chip><Chip at={L(32.5, a)}>puppeteer</Chip><Chip at={L(32.7, a)}>cdp</Chip>
    </div>
  </>;
};
const Attention: React.FC = () => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", left: 0, right: 0, top: 160, display: "flex", justifyContent: "center", opacity: fade(frame, L(34.0, 33.4)) }}>
    <div style={{ padding: "14px 26px", borderRadius: 16, background: "rgba(10,11,13,0.7)", border: "1px solid rgba(255,255,255,0.15)", fontFamily: INTER, fontWeight: 700, fontSize: 40, color: "#fff" }}>what caught my attention</div>
  </div>;
};
const NoChrome: React.FC = () => {
  const frame = useCurrentFrame(); const a = 35.3; const s = interpolate(frame, [L(36.08, a), L(36.08, a) + 8], [0, 1], { ...clamp, easing: ease });
  return <>
    <Title at={L(35.5, a)} y={80} size={76}>No Chrome <A>underneath</A>.</Title>
    <In at={2} x={60} y={220} w={960}>
      <div style={{ padding: "30px 34px", borderRadius: 18, background: PANEL, border: `1px solid ${LINE}` }}>
        <Tag>From the Obscura README</Tag>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 46, lineHeight: 1.2, color: TXT, marginTop: 14 }}>“Native rendering without a <span style={{ position: "relative", color: BAD }}>Chromium browser process<span style={{ position: "absolute", left: 0, top: "54%", height: 5, width: `${s * 100}%`, background: BAD }} /></span>.”</div>
        <div style={{ fontFamily: INTER, fontSize: 28, color: MUTED, marginTop: 18 }}>Runs JavaScript through V8 and exposes a Chrome DevTools Protocol endpoint.</div>
      </div>
    </In>
  </>;
};
const BENCH: [string, number, number][] = [["Static HTML", 51, 500], ["JS + XHR + fetch", 84, 800], ["Dynamic scripts", 78, 700]];
const Speed: React.FC = () => {
  const frame = useCurrentFrame(); const a = 37.3; const go = L(38.02, a); const ms = Math.max(0, frame - go) * 24;
  return <Stage>
    <div style={{ position: "absolute", left: 60, top: 120 }}><Tag color={AC}>Page load · Obscura vs Chrome</Tag></div>
    <Title at={2} y={160} size={110}>~9–10× <A>faster</A></Title>
    <div style={{ position: "absolute", left: 60, right: 60, top: 340 }}>
      {BENCH.map(([name, o, c], i) => <div key={i} style={{ marginBottom: 30, opacity: fade(frame, 4 + i * 4) }}>
        <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 30, color: TXT, marginBottom: 10 }}>{name}</div>
        {([["Obscura", o, GOOD], ["Chrome", c, BAD]] as [string, number, string][]).map(([who, v, col]) => {
          const p = Math.min(1, ms / v);
          return <div key={who} style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
            <div style={{ width: 140, fontFamily: INTER, fontSize: 24, color: MUTED }}>{who}</div>
            <div style={{ flex: 1, height: 30, borderRadius: 6, background: "#1E2025" }}><div style={{ width: `${p * (v / 800) * 100}%`, minWidth: p > 0 ? 8 : 0, height: "100%", borderRadius: 6, background: col }} /></div>
            <div style={{ width: 130, textAlign: "right", fontFamily: MONO, fontSize: 26, color: p >= 1 ? col : MUTED }}>{p >= 1 ? `${who === "Chrome" ? "~" : ""}${v} ms` : "…"}</div>
          </div>;
        })}
      </div>)}
    </div>
    <In at={L(38.6, a)} x={60} y={1010} w={960}>
      <Win url="github.com/h4ckf0r0day/obscura#benchmarks" h={330} light>
        <OffthreadVideo src={staticFile("b/r26/gh_bench.mp4")} muted style={{ width: 1200, height: 750, objectFit: "cover", objectPosition: "0% 0%", marginLeft: -20 }} />
      </Win>
    </In>
    <Source at={L(38.4, a)} y={1365}>Source: Obscura README, page-load benchmarks. Our ratio: 500/51, 800/84, 700/78.</Source>
  </Stage>;
};
const Best: React.FC = () => <Title at={L(40.92, 40.6)} y={300} size={110}>The <A>best</A> part:</Title>;
const CODE: [string, string][] = [
  ["kw", "import puppeteer from 'puppeteer-core';"],
  ["", ""],
  ["kw", "const browser = await puppeteer.connect({"],
  ["hl", "  browserWSEndpoint: 'ws://127.0.0.1:9222/devtools/browser',"],
  ["", "});"],
  ["", ""],
  ["", "const page = await browser.newPage();"],
  ["", "await page.goto('https://news.ycombinator.com');"],
];
const Connect: React.FC = () => {
  const frame = useCurrentFrame(); const a = 41.95;
  const total = CODE.reduce((s, [, l]) => s + l.length + 1, 0);
  const typed = Math.round(interpolate(frame, [L(42.3, a), L(45.4, a)], [0, total], clamp)); let left = typed;
  const hl = frame >= L(46.4, a);
  return <>
    <div style={{ position: "absolute", left: 60, top: 80, display: "flex", gap: 12 }}><Chip at={L(43.82, a)} on={frame >= L(43.82, a) && frame < L(44.64, a)}>Puppeteer</Chip><Chip at={L(44.64, a)} on={frame >= L(44.64, a)}>Playwright</Chip></div>
    <In at={2} x={60} y={170} w={960}>
      <Win title="scrape.js · code from the Obscura README" h={440}>
        <div style={{ padding: "16px 0", fontFamily: MONO, fontSize: 23, lineHeight: 1.6 }}>
          {CODE.map(([k, ln], i) => { const show = ln.slice(0, Math.max(0, left)); left -= ln.length + 1;
            return <div key={i} style={{ display: "flex", background: k === "hl" && hl ? "rgba(255,106,61,0.14)" : undefined, borderLeft: `4px solid ${k === "hl" && hl ? AC : "transparent"}` }}>
              <span style={{ width: 54, textAlign: "right", paddingRight: 18, color: "#4B4F58" }}>{i + 1}</span>
              <span style={{ whiteSpace: "pre", color: k === "hl" ? "#9AD9FF" : k === "kw" ? "#E8A0FF" : "#D4D6DB" }}>{show}</span>
            </div>; })}
        </div>
      </Win>
    </In>
    <In at={L(46.4, a)} x={60} y={640} w={960}>
      <Win title="terminal" h={130}>
        <div style={{ padding: "18px 24px", fontFamily: MONO, fontSize: 26, color: TXT }}><span style={{ color: GOOD }}>$</span> obscura serve --port 9222 {frame >= L(48.0, a) && <span style={{ color: GOOD }}>  ● ready</span>}</div>
      </Win>
    </In>
  </>;
};
const Wall: React.FC = () => { // full screen: all real screenshots
  const frame = useCurrentFrame(); const shots = LOG.filter((r) => r.ok);
  return <Stage>
    <div style={{ position: "absolute", left: 40, top: 300, width: 1000, display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10, transform: `scale(${interpolate(frame, [0, 50], [1.06, 1], clamp)})` }}>
      {shots.slice(0, 48).map((r, i) => <div key={r.n} style={{ aspectRatio: "16 / 10", borderRadius: 8, overflow: "hidden", border: `1px solid ${LINE}`, opacity: fade(frame, Math.floor(i * 0.5), 4) }}>
        <Img src={staticFile(`b/r26/shots/${String(r.n).padStart(2, "0")}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>)}
    </div>
    <div style={{ position: "absolute", left: 60, top: 150 }}><Tag color={AC}>Claude researching 50 websites</Tag></div>
  </Stage>;
};
const Lighter: React.FC = () => {
  const frame = useCurrentFrame(); const a = 48.95;
  const rows = interpolate(frame, [L(50.8, a), L(53.6, a)], [0, 50], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const vis = 9; const first = Math.max(0, Math.floor(rows) - vis);
  return <>
    <Title at={L(51.76, a)} y={80} size={70}>A <A c={GOOD}>lighter</A> browser setup</Title>
    <In at={L(50.7, a)} x={60} y={190} w={960}>
      <Win title={`research.csv · ${Math.floor(rows)} / 50 rows`} h={560}>
        <div style={{ display: "grid", gridTemplateColumns: "54px 250px 1fr 120px", fontFamily: INTER, fontWeight: 600, fontSize: 20, color: MUTED, padding: "12px 16px", borderBottom: `1px solid ${LINE}` }}><div>#</div><div>site</div><div>title</div><div style={{ textAlign: "right" }}>load</div></div>
        {Array.from({ length: vis }, (_, i) => { const r = LOG[first + i]; if (!r || r.n > rows + 1) return null; const op = Math.min(1, rows - (r.n - 1));
          return <div key={r.n} style={{ display: "grid", gridTemplateColumns: "54px 250px 1fr 120px", alignItems: "center", height: 50, padding: "0 16px", borderBottom: `1px solid #1E2025`, fontFamily: INTER, fontSize: 21, color: TXT, opacity: op }}>
            <div style={{ color: MUTED }}>{r.n}</div><div>{r.site}</div>
            <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", paddingRight: 12, color: !r.ok ? BAD : blocked(r) ? "#FEBC2E" : "#C4C7CE" }}>{!r.ok ? shortTitle(r) : blocked(r) ? `blocked · ${r.title}` : shortTitle(r)}</div>
            <div style={{ textAlign: "right", fontFamily: MONO, color: MUTED }}>{(r.ms / 1000).toFixed(1)} s</div>
          </div>; })}
      </Win>
    </In>
    <Source at={L(51.0, a)} y={770}>Real data from our Chromium test run. Obscura not benchmarked here.</Source>
  </>;
};
const Worth: React.FC = () => <Title at={L(55.48, 54.85)} y={300} size={110}>Worth <A>testing</A>.</Title>;
const Follow: React.FC = () => {
  const frame = useCurrentFrame(); const a = 62.75; const tap = L(63.1, a); const on = frame >= tap;
  const press = interpolate(frame, [tap - 3, tap, tap + 5], [1, 0.94, 1], clamp);
  return <>
    <In at={1} x={140} y={220} w={800}>
      <div style={{ padding: "28px 30px", borderRadius: 22, background: PANEL, border: `1px solid ${LINE}`, display: "flex", alignItems: "center", gap: 22 }}>
        <div style={{ width: 96, height: 96, borderRadius: 99, background: `linear-gradient(135deg, ${AC}, #FFB86B)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 800, fontSize: 40, color: "#fff" }}>AK</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: TXT }}>AI with Kalyan</div>
          <div style={{ fontFamily: INTER, fontSize: 24, color: MUTED }}>@ai_with_kalyan · GitHub finds</div>
        </div>
        <div style={{ transform: `scale(${press})`, padding: "14px 28px", borderRadius: 12, background: on ? "#2A2D34" : "#0095F6", fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#fff" }}>{on ? "Following" : "Follow"}</div>
      </div>
    </In>
    <Title at={L(64.9, a)} y={470} size={70}>More useful <A>GitHub</A> finds.</Title>
  </>;
};
const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const out = interpolate(frame, [f(OUTRO) - 16, f(OUTRO)], [1, 0], clamp);
  return <Stage><div style={{ position: "absolute", inset: 0, opacity: out }}>
    <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center" }}><Tag color={AC}>GitHub find</Tag></div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 610, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 150, letterSpacing: -6, color: TXT, opacity: fade(frame, 3) }}>Obscura</div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 830, display: "flex", justifyContent: "center", gap: 14 }}><Chip at={10} on>Comment CLAUDE</Chip></div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 920, display: "flex", justifyContent: "center" }}><Chip at={16}>Full setup guide · aiwithkalyan.com</Chip></div>
  </div></Stage>;
};

/* ---------- photoreal AI shot ---------- */
const AiShot: React.FC = () => {
  const frame = useCurrentFrame(); const dur = f(4.85 - 2.95);
  const k = Math.min(interpolate(frame, [0, 4], [0, 1], clamp), interpolate(frame, [dur - 3, dur], [1, 0], clamp));
  return <AbsoluteFill style={{ opacity: k, background: "#000" }}>
    <AbsoluteFill style={{ transform: `scale(${interpolate(frame, [0, dur], [1.0, 1.06], clamp)})` }}><OffthreadVideo src={staticFile("b/r26/ai_real.mp4")} muted startFrom={Math.round(1.9 * FPS)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></AbsoluteFill>
    <div style={{ position: "absolute", left: 40, top: 120, padding: "6px 12px", borderRadius: 8, background: "rgba(0,0,0,0.55)", fontFamily: INTER, fontSize: 20, color: "rgba(255,255,255,0.8)" }}>AI footage</div>
  </AbsoluteFill>;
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
  { a: 48.95, b: 50.6, kind: "full", C: Wall },
  { a: 50.6, b: 54.85, kind: "split", C: Lighter },
  { a: 54.85, b: 56.5, kind: "split", C: Worth },
  { a: 56.5, b: 62.75, kind: "face" },
  { a: 62.75, b: D.duration, kind: "split", C: Follow },
  { a: D.duration, b: END, kind: "full", C: Outro },
];
const segAt = (t: number) => SEGS.find((s) => t >= s.a && t < s.b) ?? SEGS[SEGS.length - 1];

const SplitShot: React.FC<{ offset: number; children: React.ReactNode }> = ({ offset, children }) => {
  const frame = useCurrentFrame(); const t = (frame + offset) / FPS; const p = placement(t);
  const vw = 1080 * SC, vh = 1920 * SC;
  return <Stage>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 40 }}>{children}</div>
    <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: "hidden", border: `1px solid ${LINE}`, boxShadow: "0 30px 70px rgba(0,0,0,0.6)", background: "#000" }}>
      <OffthreadVideo src={staticFile(BASE)} muted startFrom={offset} style={{ position: "absolute", left: p.left - CARD.x, top: p.top - CARD.y, width: vw, height: vh }} />
    </div>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: CARD.y + 2, overflow: "hidden", filter: "drop-shadow(0 10px 18px rgba(0,0,0,0.5))" }}>
      <OffthreadVideo src={staticFile(MATTE)} transparent muted startFrom={offset} style={{ position: "absolute", left: p.left, top: p.top, width: vw, height: vh }} />
    </div>
  </Stage>;
};
const Shot: React.FC<{ s: Seg; prev?: Seg }> = ({ s, prev }) => {
  const frame = useCurrentFrame(); const same = prev && prev.kind === s.kind;
  const k = same ? 1 : interpolate(frame, [0, 5], [0, 1], clamp);
  const z = same ? 1 : interpolate(frame, [0, 8], [1.03, 1], { ...clamp, easing: ease });
  return <AbsoluteFill style={{ opacity: k, transform: `scale(${z})` }}>
    {s.kind === "split" ? <SplitShot offset={f(s.a)}>{s.C && <s.C />}</SplitShot> : s.C ? <s.C /> : null}
  </AbsoluteFill>;
};

/* captions: clean, smaller; the word being spoken in the accent colour */
const chunks = chunkWords(D.words, 3, 16);
const CTA = [56.55, 62.7];
const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if ((t >= CTA[0] && t < CTA[1]) || t >= D.duration) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const s = segAt(t); const inAi = t >= 2.95 && t < 4.85;
  const top = inAi ? 1560 : s.kind === "split" ? 1680 : s.kind === "face" ? 1500 : 1720;
  return <div style={{ position: "absolute", top, left: 60, right: 60, display: "flex", justifyContent: "center" }}>
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 12px", ...(s.kind === "full" && !inAi ? { background: "rgba(21,23,27,0.9)", border: `1px solid ${LINE}`, borderRadius: 14, padding: "8px 22px" } : {}) }}>
      {c.words.map((w, i) => {
        const on = t >= w.s - 0.03, now = on && (i === c.words.length - 1 || t < c.words[i + 1].s - 0.03);
        return <span key={i} style={{ fontFamily: INTER, fontWeight: 800, fontSize: 54, letterSpacing: -1, color: now ? AC : "#fff", opacity: on ? 1 : 0.5, textShadow: "0 2px 10px rgba(0,0,0,0.55)" }}>{w.w.replace(/[,.?]$/, "")}</span>;
      })}
    </div>
  </div>;
};

export const Reel26: React.FC = () => {
  const frame = useCurrentFrame();
  const faces = SEGS.filter((s) => s.kind === "face").map((s) => f(s.a));
  const since = Math.min(...faces.map((b) => (frame >= b ? frame - b : 999)));
  const zf = since < 10 ? interpolate(since, [0, 9], [1.04, 1.0], { ...clamp, easing: ease }) : 1;
  /* one small sound family: soft click on layout changes, typing on code/terminal, a low hit on the problem beats */
  const sfx: [number, string, number][] = [
    [1.94, "click", 0.08], [2.95, "impact", 0.05], [4.85, "click", 0.08], [8.45, "click", 0.08], [10.3, "click", 0.08], [11.6, "typing", 0.08],
    [13.9, "swish", 0.05], [16.55, "click", 0.08], [17.7, "click", 0.08], [20.68, "blip", 0.06], [22.04, "blip", 0.06], [22.85, "click", 0.08],
    [26.45, "swish", 0.06], [27.1, "ding", 0.06], [29.35, "click", 0.08], [35.3, "click", 0.08], [36.08, "swish", 0.05], [37.3, "swish", 0.06],
    [40.6, "click", 0.08], [41.95, "click", 0.08], [42.3, "typing", 0.08], [46.4, "typing", 0.06], [48.0, "ding", 0.06], [48.95, "swish", 0.06],
    [50.6, "click", 0.08], [54.85, "click", 0.08], [62.75, "click", 0.08], [63.1, "pop", 0.07], [D.duration + 0.05, "swish", 0.06],
  ];
  return <AbsoluteFill style={{ background: "#000" }}>
    <AbsoluteFill style={{ transform: `scale(${zf})`, transformOrigin: "50% 38%" }}><OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%" }} /></AbsoluteFill>
    {SEGS.map((s, i) => (s.kind === "face" && !s.C ? null : (
      <Sequence key={i} from={f(s.a)} durationInFrames={Math.max(1, f(s.b) - f(s.a))}>
        {s.kind === "face" ? s.C && <s.C /> : <Shot s={s} prev={SEGS[i - 1]} />}
      </Sequence>
    )))}
    <Sequence from={f(2.95)} durationInFrames={f(4.85) - f(2.95)}><AiShot /></Sequence>
    <Captions />
    <Audio src={staticFile(BASE)} />
    <Music src="r/r26_music.wav" total={END} base={0.06} boosts={[[D.duration, END, 0.11]]} />
    {sfx.map(([t, n, v], i) => <Sfx key={i} at={t} name={n} vol={v} />)}
  </AbsoluteFill>;
};
