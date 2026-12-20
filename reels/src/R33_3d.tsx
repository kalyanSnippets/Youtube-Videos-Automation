import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import data from "../public/r/r33_words.json";
import face from "../public/r/r33_face.json";
import { FPS, INTER, MONO, SERIF, Music, ReelData, Sfx, chunkWords, activeChunk } from "./lib";
import { clamp } from "./split";
import { WaitWin, Pricing, Flow, OAuth, McpList, PromptWin, Transcript, Kinetic, OnHold, Booking, Stuck, Streak, Dust, RingGlow } from "./R33ui";

/* Reel 33: "Claude calls you" (Bland MCP). Style 6 "3D warm diorama" from the style library: a dark tabletop world with warm
   orange spotlight pools; one glossy object per idea (hourglass, ringing phone with the Claude mark, SIM card, terminal, jukebox,
   candlelit table, robot), joined by camera glides. Built in three.js, no AI credits. Face cam card under the scene.
   Facts from docs.bland.ai and bland.ai/pricing, 20 Dec 2026: hosted MCP server https://api.bland.ai/v1/mcp; Claude Code:
   `claude mcp add --transport http bland https://api.bland.ai/v1/mcp` then `claude mcp login bland`; free start (no card),
   calls $0.14/min. The "around 12 tools" line was cut (docs list many more). */
const D = data as unknown as ReelData;
const FT = face as { t: number[]; cy: number[] };
const BASE = "r/r33_aroll.mp4";
const OUTRO = 2.8;
const END = D.duration + OUTRO;
export const R33_3D_FRAMES = Math.ceil(END * FPS);

const ORANGE = "#E0623A", GOLD = "#F4C27A", BG = "#0C0B0A", WHITE = "#FFFFFF", INK = "#1A1410", SOFTBLUE = "rgba(120,160,255,0.28)";
const io = Easing.inOut(Easing.cubic);
const backE = Easing.out(Easing.back(1.6));
const prog = (t: number, a: number, d = 0.3, e: (x: number) => number = backE) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing: e });
const lin = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);

/* ---------- layout ---------- */
const SCN = { w: 1080, h: 1150 };
const CAM = { x: 40, y: 1230, w: 1000, h: 650 };
const FACE_FULL: [number, number][] = [[0, 4.42], [59.4, 99]];
const isFace = (t: number) => FACE_FULL.some(([a, b]) => t >= a && t < b);
const switchAt = (t: number) => { let s = -9; for (const [a, b] of FACE_FULL) { if (t >= a) s = Math.max(s, a); if (t >= b) s = Math.max(s, b); } return s; };
const faceY = (t: number) => { const { t: T, cy } = FT; let i = 0; while (i < T.length - 2 && T[i + 1] <= t) i++; const k = Math.min(1, Math.max(0, (t - T[i]) / ((T[i + 1] - T[i]) || 1))); return cy[i] + (cy[i + 1] - cy[i]) * k; };

/* ---------- stations on the table (x positions) and camera keys ---------- */
const X = { wait: -7.5, phone: -3.75, sim: 0, term: 3.75, juke: 7.5, table: 11.25, robot: 15 };
type Key = { t: number; x: number; y?: number; z?: number; lx?: number; ly?: number };
const KEYS: Key[] = [
  { t: 4.3, x: X.wait + 0.55, z: 5.2, ly: 0.9 }, { t: 8.3, x: X.phone }, { t: 11.0, x: X.sim }, { t: 18.25, x: X.term, z: 5.1, y: 1.6, ly: 1.0 }, { t: 26.1, x: X.phone, z: 4.6, ly: 1.35 },
  { t: 31.55, x: X.phone + 1.0, z: 4.4 },
  { t: 33.95, x: 3.75, y: 5.4, z: 13.5, ly: 0.5 }, { t: 37.45, x: X.juke + 1.05, y: 2.0, z: 6.4, ly: 1.25 }, { t: 44.05, x: X.table + 1.25, y: 3.0, z: 4.6, ly: 0.5 }, { t: 48.7, x: X.robot + 0.15, y: 1.7, z: 5.8, ly: 1.05 },
];
const camAt = (t: number) => {
  let i = 0; while (i < KEYS.length - 1 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[Math.min(i + 1, KEYS.length - 1)];
  const k = b === a ? 0 : interpolate(t, [b.t, b.t + 0.55], [0, 1], { ...clamp, easing: io });
  const P = (q: Key) => ({ x: q.x, y: q.y ?? 1.55, z: q.z ?? 4.3, lx: q.lx ?? q.x, ly: q.ly ?? 0.75 });
  const A = P(a), B = P(t >= b.t ? b : a);
  const kk = t >= b.t ? k : 0;
  const drift = 0.05 * Math.sin(t * 0.4);
  const fly = Math.sin(kk * Math.PI) * 0.6; // lift a little mid-move
  return { x: A.x + (B.x - A.x) * kk + drift, y: A.y + (B.y - A.y) * kk + fly, z: A.z + (B.z - A.z) * kk - 0.12 * Math.sin(t * 0.3), lx: A.lx + (B.lx - A.lx) * kk, ly: A.ly + (B.ly - A.ly) * kk };
};

/* ---------- canvas textures (UI drawn inside the models) ---------- */
const useCanvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, dep: string) => {
  const { c, tex } = useMemo(() => { const c = document.createElement("canvas"); c.width = w; c.height = h; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return { c, tex }; }, [w, h]);
  useMemo(() => { const g = c.getContext("2d")!; g.clearRect(0, 0, w, h); draw(g); tex.needsUpdate = true; }, [dep]); // eslint-disable-line
  return tex;
};
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

const Env: React.FC = () => {
  const { gl, scene } = useThree();
  useMemo(() => { const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.95; scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(BG, 9, 28); }, [gl, scene]);
  return null;
};
const Glossy: React.FC<{ color: string; rough?: number; metal?: number; emissive?: string; ei?: number }> = ({ color, rough = 0.25, metal = 0.1, emissive, ei = 0 }) => (
  <meshStandardMaterial color={color} roughness={rough} metalness={metal} emissive={emissive ?? "#000"} emissiveIntensity={ei} />
);
const Spot: React.FC<{ x: number; on?: number }> = ({ x, on = 1 }) => (
  <spotLight position={[x, 5.5, 2.2]} angle={0.42} penumbra={0.65} intensity={60 * on} distance={12} decay={1.6} color="#FFB37A" target-position={[x, 0, 0]} />
);
const Pool: React.FC<{ x: number }> = ({ x }) => (
  <mesh position={[x, 0.002, 0.2]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.55, 64]} /><meshBasicMaterial color="#FF9A5A" transparent opacity={0.07} /></mesh>
);

/* phone with a screen that changes state */
const Phone: React.FC<{ t: number; logo: THREE.Texture; px?: number; py?: number; sc?: number }> = ({ t, logo, px = X.phone, py = 0.95, sc = 1 }) => {
  const body = useMemo(() => new RoundedBoxGeometry(0.78, 1.6, 0.09, 8, 0.1), []);
  const ringing = (t >= 9.8 && t < 11.1) || (t >= 29.6 && t < 31.75) || (t >= 51.7 && t < 53.4);
  const inCall = (t >= 31.75 && t < 34.1) || (t >= 53.4);
  const state = inCall ? `call${Math.floor(t)}` : ringing ? "ring" : "idle";
  const secs = inCall ? Math.max(0, Math.floor(t - (t >= 53.4 ? 53.4 : 31.75))) : 0;
  const tex = useCanvasTex(390, 800, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 800); grd.addColorStop(0, "#2A1D16"); grd.addColorStop(1, "#120C09"); g.fillStyle = grd; g.fillRect(0, 0, 390, 800);
    g.fillStyle = "#fff"; g.textAlign = "center";
    if (state === "idle") { g.font = "600 92px Inter"; g.fillText("9:41", 195, 230); g.font = "500 26px Inter"; g.fillStyle = "#cbb"; g.fillText("Saturday, 20 December", 195, 275); return; }
    g.font = "500 28px Inter"; g.fillStyle = "#e9d6c8"; g.fillText(inCall ? "On call" : "Incoming call…", 195, 140);
    g.fillStyle = "#F4EDE6"; g.beginPath(); g.arc(195, 290, 92, 0, Math.PI * 2); g.fill();
    g.font = "800 54px Inter"; g.fillStyle = "#fff"; g.fillText("Claude", 195, 450);
    g.font = "500 26px Inter"; g.fillStyle = "#cbb"; g.fillText(inCall ? `00:${String(secs).padStart(2, "0")}` : "via Bland · AI agent", 195, 492);
    if (!inCall) { g.fillStyle = "#E5484D"; g.beginPath(); g.arc(100, 680, 46, 0, Math.PI * 2); g.fill(); g.fillStyle = "#2FBF71"; g.beginPath(); g.arc(290, 680, 46, 0, Math.PI * 2); g.fill(); }
    else { g.fillStyle = "#E5484D"; g.beginPath(); g.arc(195, 680, 46, 0, Math.PI * 2); g.fill(); }
  }, state + secs);
  const shake = ringing ? Math.sin(t * 60) * 0.06 : 0;
  const pop = prog(t, 8.3, 0.5);
  return (
    <group position={[px, py + 0.04 * Math.sin(t * 1.5), 0]} rotation={[-0.12, 0.25 * Math.sin(t * 0.35) - 0.1, shake]} scale={sc * (0.75 + 0.25 * pop)}>
      <mesh geometry={body}><Glossy color="#1C1D22" metal={0.85} rough={0.25} /></mesh>
      <mesh position={[0, 0, 0.0465]}><planeGeometry args={[0.72, 1.52]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
      {state !== "idle" && <mesh position={[0, 0.39, 0.048]}><planeGeometry args={[0.24, 0.24]} /><meshBasicMaterial map={logo} transparent toneMapped={false} /></mesh>}
      <pointLight position={[0, 0, 0.6]} intensity={ringing || inCall ? 2.5 : 0.6} color="#FFB37A" distance={2.5} />
      {/* ring waves */}
      {ringing && [0, 1, 2].map((i) => { const p = ((t * 1.6 + i / 3) % 1); return (
        <mesh key={i} position={[0, 0, -0.05]}><torusGeometry args={[0.6 + p * 0.9, 0.012, 8, 64]} /><meshBasicMaterial color={ORANGE} transparent opacity={(1 - p) * 0.8} toneMapped={false} /></mesh>); })}
    </group>
  );
};

/* hourglass + a "typing…" bubble (waiting for an answer) */
const Hourglass: React.FC<{ t: number }> = ({ t }) => {
  const glass = useMemo(() => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 30; i++) { const y = i / 30 * 1.2 - 0.6; pts.push(new THREE.Vector2(0.06 + 0.32 * Math.pow(Math.abs(y) / 0.6, 1.6), y)); } return new THREE.LatheGeometry(pts, 48); }, []);
  const k = lin(t, 4.5, 8.4);
  return (
    <group position={[X.wait - 0.6, 0.85, 0]} rotation={[0, 0, 0.04 * Math.sin(t * 2)]}>
      <mesh geometry={glass}><meshStandardMaterial color="#ffffff" roughness={0.05} metalness={0.2} transparent opacity={0.28} /></mesh>
      <mesh position={[0, 0.3 - 0.12 * k, 0]}><coneGeometry args={[0.26 * (1 - 0.6 * k), 0.28 * (1 - 0.5 * k), 32]} /><Glossy color={GOLD} rough={0.6} /></mesh>
      <mesh position={[0, -0.47 + 0.08 * k, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.3, 0.12 + 0.2 * k, 32]} /><Glossy color={GOLD} rough={0.6} /></mesh>
      {[0.68, -0.68].map((y) => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.44, 0.44, 0.08, 40]} /><Glossy color="#6B3F24" rough={0.35} /></mesh>)}
      {[[-0.36, 0], [0.36, 0]].map(([x], i) => <mesh key={i} position={[x, 0, 0.0]}><cylinderGeometry args={[0.03, 0.03, 1.3, 12]} /><Glossy color="#6B3F24" /></mesh>)}
    </group>
  );
};
const TypingBubble: React.FC<{ t: number }> = ({ t }) => {
  const tex = useCanvasTex(420, 200, (g) => {
    g.fillStyle = "#F7EFE6"; rr(g, 0, 0, 420, 170, 60); g.fill(); g.beginPath(); g.moveTo(60, 160); g.lineTo(40, 200); g.lineTo(110, 165); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(90,70,60,${0.3 + 0.7 * ((Math.floor(t * 4) % 3) === i ? 1 : 0)})`; g.beginPath(); g.arc(150 + i * 60, 85, 20, 0, Math.PI * 2); g.fill(); }
  }, String(Math.floor(t * 4) % 3));
  const p = prog(t, 5.3, 0.4);
  return <mesh position={[X.wait + 0.75, 1.75, 0.2]} scale={p}><planeGeometry args={[1.05, 0.5]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>;
};

/* SIM card with the Bland number + signal waves */
const Sim: React.FC<{ t: number }> = ({ t }) => {
  const shape = useMemo(() => { const s = new THREE.Shape(); const w = 1.3, h = 0.95, c = 0.28, r = 0.08; s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - c); s.lineTo(w / 2 - c, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 4 }); }, []);
  const tex = useCanvasTex(520, 380, (g) => {
    g.fillStyle = "#fff"; g.font = "900 64px Inter"; g.fillText("Bland", 40, 300); g.font = "600 30px JetBrains Mono, monospace"; g.fillStyle = "#ffe7d6"; g.fillText("AI phone line", 40, 345);
  }, "sim");
  const chip = useMemo(() => new RoundedBoxGeometry(0.42, 0.34, 0.03, 4, 0.04), []);
  const p = prog(t, 11.0, 0.6);
  const flip = interpolate(t, [11.0, 11.8], [-1.2, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <group position={[X.sim, 1.0 + 0.05 * Math.sin(t * 1.4), 0]} rotation={[-0.25, flip + 0.2 * Math.sin(t * 0.5), 0.05]} scale={0.6 + 0.4 * p}>
      <mesh geometry={shape} position={[0, 0, -0.02]}><Glossy color={ORANGE} rough={0.3} /></mesh>
      <mesh geometry={chip} position={[-0.3, 0.12, 0.05]}><meshStandardMaterial color="#E9C46A" metalness={1} roughness={0.22} /></mesh>
      {[-0.07, 0.0, 0.07].map((y) => <mesh key={y} position={[-0.3, 0.12 + y, 0.067]}><boxGeometry args={[0.4, 0.008, 0.002]} /><meshStandardMaterial color="#B08A35" /></mesh>)}
      <mesh position={[0.05, -0.05, 0.072]}><planeGeometry args={[1.2, 0.88]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>
      {t > 13.5 && [0, 1, 2].map((i) => { const q = (t * 0.9 + i / 3) % 1; return <mesh key={i} position={[0.55, 0.6, 0]} rotation={[0, 0, -0.5]}><torusGeometry args={[0.15 + q * 0.5, 0.018, 8, 40, Math.PI / 2]} /><meshBasicMaterial color={GOLD} transparent opacity={1 - q} toneMapped={false} /></mesh>; })}
    </group>
  );
};

/* terminal block with the real setup commands */
const CMDS: { at: number; text: string; out?: string; outAt?: number }[] = [
  { at: 18.6, text: "claude mcp add --transport http bland https://api.bland.ai/v1/mcp" },
  { at: 21.5, text: "claude mcp login bland", out: "✓ Signed in with Bland", outAt: 22.4 },
  { at: 23.5, text: "claude mcp list", out: "bland: https://api.bland.ai/v1/mcp  ✓ Connected", outAt: 25.2 },
];
const Terminal: React.FC<{ t: number }> = ({ t }) => {
  const key = String(Math.floor(t * 20));
  const tex = useCanvasTex(1200, 760, (g) => {
    g.fillStyle = "#14110F"; g.fillRect(0, 0, 1200, 760); g.fillStyle = "#231D19"; g.fillRect(0, 0, 1200, 64);
    ["#FF5F57", "#FEBC2E", "#28C840"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(40 + i * 34, 32, 11, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = "#bba"; g.font = "500 26px Inter"; g.textAlign = "center"; g.fillText("Terminal · Claude Code", 600, 41); g.textAlign = "left";
    let y = 130; g.font = "500 30px JetBrains Mono, monospace";
    for (const c of CMDS) {
      if (t < c.at) break;
      const n = Math.min(c.text.length, Math.floor((t - c.at) * 42));
      const s = c.text.slice(0, n); const lines = s.match(/.{1,52}/g) ?? [""];
      lines.forEach((ln, i) => { g.fillStyle = i === 0 ? ORANGE : "#F3E9E1"; if (i === 0) { g.fillText("❯", 40, y); } g.fillStyle = "#F3E9E1"; g.fillText(ln, 80, y); y += 44; });
      if (c.out && c.outAt && t >= c.outAt) { g.fillStyle = "#4ADE80"; g.fillText(c.out, 80, y); y += 44; }
      y += 18;
    }
    if (Math.floor(t * 2) % 2) { g.fillStyle = "#F3E9E1"; g.fillRect(80, y - 30, 16, 36); }
  }, key);
  const box = useMemo(() => new RoundedBoxGeometry(2.5, 1.62, 0.12, 6, 0.08), []);
  const p = prog(t, 18.25, 0.6);
  return (
    <group position={[X.term, 1.12, 0]} rotation={[-0.08, -0.12 + 0.08 * Math.sin(t * 0.4), 0]} scale={0.7 + 0.3 * p}>
      <mesh geometry={box}><Glossy color="#221B17" metal={0.4} rough={0.3} /></mesh>
      <mesh position={[0, 0, 0.0615]}><planeGeometry args={[2.4, 1.52]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
      <pointLight position={[0, 0, 1]} intensity={1.6} color="#FFB37A" distance={3} />
    </group>
  );
};

/* the prompt "call my phone and say hi" floating in front of the phone */
const Prompt: React.FC<{ t: number }> = ({ t }) => {
  const s = "call my phone and say hi"; const n = Math.min(s.length, Math.floor(Math.max(0, t - 27.5) * 20));
  const tex = useCanvasTex(900, 150, (g) => { g.fillStyle = "#F7EFE6"; rr(g, 0, 0, 900, 150, 40); g.fill(); g.fillStyle = ORANGE; g.font = "700 46px JetBrains Mono, monospace"; g.fillText("❯", 40, 92); g.fillStyle = INK; g.fillText(s.slice(0, n), 100, 92); }, String(n));
  const p = prog(t, 27.3, 0.4); const o = 1 - lin(t, 29.4, 29.7); if (t < 27.3 || o <= 0) return null;
  return <mesh position={[X.phone, 0.28, 1.0]} scale={p}><planeGeometry args={[2.1, 0.35]} /><meshBasicMaterial map={tex} transparent opacity={o} toneMapped={false} /></mesh>;
};

/* jukebox with floating notes (hold music) */
const Jukebox: React.FC<{ t: number }> = ({ t }) => {
  const arch = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-0.7, 0); s.lineTo(0.7, 0); s.lineTo(0.7, 1.3); s.absarc(0, 1.3, 0.7, 0, Math.PI, false); s.lineTo(-0.7, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4 }); }, []);
  const notes = useCanvasTex(128, 128, (g) => { g.fillStyle = GOLD; g.font = "900 110px serif"; g.textAlign = "center"; g.fillText("♪", 64, 105); }, "n");
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  return (
    <group position={[X.juke, 0, -0.3]} rotation={[0, -0.15 + 0.06 * Math.sin(t * 0.5), 0]}>
      <mesh geometry={arch}><Glossy color="#7A2E1A" rough={0.3} /></mesh>
      {[0.45, 0.8, 1.15].map((y, i) => <mesh key={i} position={[0, y, 0.66]}><boxGeometry args={[1.1, 0.12, 0.02]} /><meshStandardMaterial color={i % 2 ? GOLD : ORANGE} emissive={i % 2 ? GOLD : ORANGE} emissiveIntensity={0.6 + 0.8 * pulse} toneMapped={false} /></mesh>)}
      <mesh position={[0, 1.55, 0.66]}><circleGeometry args={[0.38, 48]} /><meshStandardMaterial color="#2A1A12" emissive={GOLD} emissiveIntensity={0.25} /></mesh>
      <mesh position={[0, 1.55, 0.67]} rotation={[0, 0, t * 2]}><ringGeometry args={[0.1, 0.34, 48, 1, 0, Math.PI * 1.2]} /><meshBasicMaterial color="#111" /></mesh>
      <pointLight position={[0, 1, 1.2]} intensity={2 + 2 * pulse} color={ORANGE} distance={3.5} />
      {t > 37.5 && [0, 1, 2, 3].map((i) => { const q = (t * 0.45 + i / 4) % 1; return <mesh key={i} position={[-0.6 + i * 0.4 + 0.15 * Math.sin(t * 2 + i), 2.2 + q * 1.4, 0.5]} scale={0.32}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={notes} transparent opacity={Math.sin(q * Math.PI)} toneMapped={false} /></mesh>; })}
    </group>
  );
};

/* candlelit restaurant table */
const Table: React.FC<{ t: number }> = ({ t }) => {
  const flick = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3);
  return (
    <group position={[X.table, 0, 0]}>
      <mesh position={[0, 0.62, 0]}><cylinderGeometry args={[1.15, 1.15, 0.06, 64]} /><Glossy color="#F2E8DC" rough={0.6} /></mesh>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[1.2, 1.12, 0.22, 64, 1, true]} /><meshStandardMaterial color="#EFE3D4" side={THREE.DoubleSide} roughness={0.8} /></mesh>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.08, 0.12, 0.6, 24]} /><Glossy color="#3B2518" /></mesh>
      {[-0.6, 0.6].map((x) => <group key={x} position={[x, 0.66, 0.25]}>
        <mesh><cylinderGeometry args={[0.3, 0.22, 0.03, 40]} /><Glossy color="#B5462B" rough={0.2} /></mesh>
        <mesh position={[0, 0.03, 0]}><sphereGeometry args={[0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><Glossy color="#F2B544" rough={0.5} /></mesh>
        <mesh position={[0.18, 0.18, -0.3]}><cylinderGeometry args={[0.07, 0.04, 0.32, 24]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.35} roughness={0.05} /></mesh>
      </group>)}
      <mesh position={[0, 0.85, -0.2]}><cylinderGeometry args={[0.07, 0.07, 0.42, 24]} /><Glossy color="#FFF6E8" rough={0.5} /></mesh>
      <mesh position={[0, 1.12, -0.2]} scale={[1, 1.6 * flick, 1]}><sphereGeometry args={[0.05, 16, 16]} /><meshBasicMaterial color="#FFD27A" toneMapped={false} /></mesh>
      <pointLight position={[0, 1.2, -0.2]} intensity={5 * flick} color="#FFB060" distance={3.5} />
    </group>
  );
};

/* little robot that gets stuck, then calls you */
const Robot: React.FC<{ t: number }> = ({ t }) => {
  const head = useMemo(() => new RoundedBoxGeometry(0.8, 0.62, 0.6, 6, 0.12), []);
  const body = useMemo(() => new RoundedBoxGeometry(0.7, 0.75, 0.5, 6, 0.12), []);
  const raise = interpolate(t, [53.1, 53.5], [0, 1], { ...clamp, easing: backE });
  const q = useCanvasTex(128, 160, (g) => { g.fillStyle = GOLD; g.font = "900 140px Inter"; g.textAlign = "center"; g.fillText("?", 64, 135); }, "q");
  const stuck = t >= 53.1 && t < 56.8;
  return (
    <group position={[X.robot - 0.55, 0, 0]} rotation={[0, 0.25 + 0.05 * Math.sin(t), 0]}>
      <mesh geometry={body} position={[0, 0.55, 0]}><Glossy color="#EDE6DE" rough={0.3} /></mesh>
      <mesh geometry={head} position={[0, 1.27 + 0.02 * Math.sin(t * 3), 0]}><Glossy color="#F6F1EB" rough={0.25} /></mesh>
      <mesh position={[0, 1.29, 0.305]}><planeGeometry args={[0.6, 0.3]} /><meshStandardMaterial color="#1A1410" emissive={ORANGE} emissiveIntensity={0.25} /></mesh>
      {[-0.13, 0.13].map((x) => <mesh key={x} position={[x, 1.3, 0.31]} scale={[1, stuck ? 0.4 : 1, 1]}><circleGeometry args={[0.06, 24]} /><meshBasicMaterial color={GOLD} toneMapped={false} /></mesh>)}
      <mesh position={[0, 1.7, 0]}><cylinderGeometry args={[0.015, 0.015, 0.2, 8]} /><Glossy color="#999" metal={0.8} /></mesh>
      <mesh position={[0, 1.82, 0]}><sphereGeometry args={[0.05, 16, 16]} /><meshBasicMaterial color={ORANGE} toneMapped={false} /></mesh>
      <group position={[0.42, 0.85, 0]} rotation={[0, 0, 0.3 + raise * 2.4]}><mesh position={[0, -0.25, 0]}><capsuleGeometry args={[0.08, 0.4, 6, 12]} /><Glossy color="#EDE6DE" /></mesh></group>
      <group position={[-0.42, 0.85, 0]} rotation={[0, 0, -0.3]}><mesh position={[0, -0.25, 0]}><capsuleGeometry args={[0.08, 0.4, 6, 12]} /><Glossy color="#EDE6DE" /></mesh></group>
      {stuck && <mesh position={[-0.55, 2.1 + 0.05 * Math.sin(t * 4), 0]} scale={0.5}><planeGeometry args={[0.8, 1]} /><meshBasicMaterial map={q} transparent toneMapped={false} /></mesh>}
    </group>
  );
};

const Floor: React.FC = () => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4, 0, 0]}><planeGeometry args={[40, 16]} /><meshStandardMaterial color="#2A2118" roughness={0.55} metalness={0.05} /></mesh>
);

/* sparkle bursts between vignettes */
const Sparkles: React.FC<{ t: number; x: number; at: number }> = ({ t, x, at }) => {
  const p = lin(t, at, at + 0.9); if (p <= 0 || p >= 1) return null;
  return <group position={[x, 1.2, 0.4]}>{Array.from({ length: 14 }).map((_, i) => { const a = (i / 14) * Math.PI * 2; const r = 0.3 + p * 1.2; return <mesh key={i} position={[Math.cos(a) * r, Math.sin(a) * r * 0.8, 0]} scale={(1 - p) * 0.06}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial color={i % 2 ? GOLD : "#FFFFFF"} toneMapped={false} /></mesh>; })}</group>;
};

const World: React.FC<{ t: number }> = ({ t }) => {
  const logo = useLoader(THREE.TextureLoader, staticFile("b/r33/claude.svg")); logo.colorSpace = THREE.SRGBColorSpace;
  const c = camAt(t);
  const { camera } = useThree();
  camera.position.set(c.x, c.y, c.z); camera.lookAt(c.lx, c.ly, 0);
const near = (x: number) => Math.abs(x - c.x) < 7.5;
  // the robot's phone call re-uses a second phone near the robot
  return (
    <>
      <Env />
      <ambientLight intensity={0.22} color="#FFD7B5" />
      <hemisphereLight args={["#FFCFA6", "#1A120C", 0.25]} />
      {Object.values(X).filter((x) => Math.abs(x - c.x) < 6).map((x) => <React.Fragment key={x}><Spot x={x} /><Pool x={x} /></React.Fragment>)}
      <Floor />
      {near(X.wait) && <Hourglass t={t} />}
      {near(X.phone) && <Phone t={t} logo={logo} />}
      {near(X.sim) && <><Sim t={t} /></>}
      {near(X.term) && <><Terminal t={t} /></>}
      {near(X.juke) && <><Jukebox t={t} /></>}
      {near(X.table) && <><Table t={t} /></>}
      {near(X.robot) && <><Robot t={t} /></>}
      {near(X.robot) && <Phone t={t} logo={logo} px={X.robot - 1.55} py={0.75} sc={0.6} />}
      {[8.3, 18.25, 26.1, 37.45, 44.05, 48.7].map((a, i) => <Sparkles key={i} t={t} x={KEYS.find((k) => k.t === a)?.x ?? 0} at={a + 0.45} />)}
    </>
  );
};

/* ---------- HTML overlays ---------- */
const Tag: React.FC<{ t: number; at: number; out: number; children: React.ReactNode; y?: number; bg?: string; color?: string; size?: number }> = ({ t, at, out, children, y = 120, bg = "rgba(247,239,230,0.95)", color = INK, size = 36 }) => {
  const p = prog(t, at, 0.35); const o = 1 - lin(t, out - 0.2, out); if (p <= 0 || o <= 0) return null;
  return <div style={{ position: "absolute", left: "50%", top: y, transform: `translate(-50%,-50%) scale(${0.7 + 0.3 * p})`, opacity: Math.min(1, p * 1.5) * o, background: bg, color, fontFamily: INTER, fontWeight: 800, fontSize: size, padding: `${size * 0.32}px ${size * 0.7}px`, borderRadius: 999, whiteSpace: "nowrap", boxShadow: "0 14px 34px rgba(0,0,0,0.45)" }}>{children}</div>;
};
const SceneTags: React.FC<{ t: number }> = ({ t }) => (
  <>
    <Tag t={t} at={4.6} out={8.4}>⏳ You type… and wait</Tag>
    <Tag t={t} at={9.8} out={11.0} bg={ORANGE} color={WHITE}>📞 Claude calls YOU</Tag>
    <Tag t={t} at={11.6} out={18.3}>Step 1 · free account on <span style={{ color: ORANGE }}>bland.ai</span></Tag>
    <Tag t={t} at={12.4} out={18.3} y={1000} size={28} bg="rgba(20,16,13,0.88)" color="#F3E9E1">Free to start · calls use credits (~$0.14/min)</Tag>
    <Tag t={t} at={18.4} out={26.2}>Step 2 · connect it to Claude Code</Tag>
    <Tag t={t} at={26.3} out={31.6}>Step 3 · just ask</Tag>
    <Tag t={t} at={31.75} out={34.0} bg="#2FBF71" color={WHITE}>✓ You're talking to Claude</Tag>
    <Tag t={t} at={37.6} out={44.0}>🎵 On hold… Claude waits for you</Tag>
    <Tag t={t} at={44.2} out={48.7}>🍝 Books your table</Tag>
    <Tag t={t} at={50.6} out={59.4}>⭐ My favourite: Claude calls you when it's stuck</Tag>
  </>
);

const KEY = new Set(["phone", "call", "calls", "waiting", "instead", "free", "bland", "ai", "setup", "claude", "code", "mcp", "connected", "hi", "rings", "talking", "interesting", "hold", "music", "table", "restaurant", "reservation", "favorite", "stuck", "mistakes", "useful", "comments", "follow"]);
const chunks = chunkWords(D.words, 3, 20);
const Captions: React.FC<{ t: number; y: number }> = ({ t, y }) => {
  if (t >= 61.2) return null;
  const c = activeChunk(chunks, t); if (!c) return null;
  const p = prog(t, c.s, 0.14, Easing.out(Easing.cubic));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", alignItems: "baseline", gap: 14, opacity: p, transform: `translateY(${(1 - p) * 10}px)` }}>
      {c.words.map((w, i) => {
        const k = w.w.toLowerCase().replace(/[^a-z']/g, ""); const on = KEY.has(k) && t >= w.s - 0.05; const txt = w.w.replace(/[,.?!]$/, "");
        return on ? (
          <span key={i} style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 66, color: WHITE, background: SOFTBLUE, border: "2px solid rgba(160,190,255,0.55)", borderRadius: 14, padding: "0 14px", lineHeight: 1.15 }}>{txt}</span>
        ) : (
          <span key={i} style={{ fontFamily: INTER, fontWeight: 800, fontSize: 58, color: WHITE, textShadow: "0 4px 14px rgba(0,0,0,0.8)" }}>{txt}</span>
        );
      })}
    </div>
  );
};

const FaceCam: React.FC<{ t: number }> = ({ t }) => {
  const s = CAM.w / 1080, vh = 1920 * s, cy = faceY(t) * s;
  const top = Math.min(0, Math.max(CAM.h - vh, CAM.h * 0.42 - cy));
  return (
    <div style={{ position: "absolute", left: CAM.x, top: CAM.y, width: CAM.w, height: CAM.h, borderRadius: 40, overflow: "hidden", boxShadow: "0 30px 70px rgba(0,0,0,0.6)", border: "2px solid rgba(255,190,140,0.18)" }}>
      <OffthreadVideo src={staticFile(BASE)} muted style={{ position: "absolute", left: 0, top, width: CAM.w, height: vh }} />
    </div>
  );
};
const Hook: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 0.2, 0.35); const o = 1 - lin(t, 4.2, 4.42); if (p <= 0 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 210, textAlign: "center", opacity: p * o }}>
      <span style={{ background: "rgba(247,239,230,0.96)", color: INK, fontFamily: INTER, fontWeight: 900, fontSize: 66, lineHeight: 1.3, padding: "8px 26px", borderRadius: 20, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>
        Claude can <span style={{ fontFamily: SERIF, fontStyle: "italic", color: ORANGE }}>call you</span> 📞
      </span>
    </div>
  );
};
const CommentBox: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 61.2, 0.35); const o = 1 - lin(t, 66.1, 66.4); if (p <= 0 || o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 1230, transform: `scale(${0.7 + 0.3 * p})`, opacity: p * o, background: "#FBF6F0", borderRadius: 34, padding: "28px 34px", boxShadow: "0 24px 60px rgba(0,0,0,0.5)" }}>
      <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: "#7A6A5E" }}>Add a comment…</div>
      <div style={{ fontFamily: INTER, fontWeight: 900, fontSize: 64, color: INK, marginTop: 8 }}>💬 <span style={{ color: ORANGE }}>CALL</span></div>
      <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 30, color: "#4A3E36", marginTop: 8 }}>🎵 hold music · 🍝 table booking · 🤖 stuck agent</div>
    </div>
  );
};
const FollowTap: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 67.4, 0.3); if (p <= 0) return null; const tapped = t >= 67.9;
  return (
    <div style={{ position: "absolute", left: "50%", top: 1430, transform: `translate(-50%,0) scale(${0.7 + 0.3 * p})`, opacity: p, display: "flex", alignItems: "center", gap: 20, background: "#FBF6F0", borderRadius: 999, padding: "16px 20px 16px 30px", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }}>
      <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 36, color: INK }}>@ai_with_kalyan</span>
      <span style={{ fontFamily: INTER, fontWeight: 800, fontSize: 32, color: WHITE, background: tapped ? "#2FBF71" : ORANGE, borderRadius: 999, padding: "10px 26px" }}>{tapped ? "Following ✓" : "Follow"}</span>
    </div>
  );
};
const EndCard: React.FC<{ t: number }> = ({ t }) => {
  const a = D.duration; if (t < a) return null;
  const p = prog(t, a, 0.4); const o = 1 - lin(t, END - 0.5, END);
  return (
    <AbsoluteFill style={{ opacity: Math.min(1, p) * o, background: `radial-gradient(70% 50% at 50% 40%, #3A2416, ${BG})`, alignItems: "center", justifyContent: "center", gap: 38 }}>
      <img src={staticFile("b/r33/claude.svg")} style={{ width: 170, height: 170, transform: `scale(${0.7 + 0.3 * p})` }} />
      <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 800, fontSize: 96, color: WHITE }}>Claude calls you</div>
      <div style={{ background: "#FBF6F0", borderRadius: 999, padding: "22px 50px", fontFamily: INTER, fontWeight: 900, fontSize: 56, color: INK }}>💬 Comment <span style={{ color: ORANGE }}>CALL</span></div>
      <div style={{ border: `3px solid ${GOLD}`, borderRadius: 999, padding: "16px 40px", fontFamily: INTER, fontWeight: 700, fontSize: 38, color: WHITE }}>📘 Full setup guide · aiwithkalyan.com</div>
      <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 34, color: GOLD }}>Follow @ai_with_kalyan for simple AI tricks</div>
    </AbsoluteFill>
  );
};

const scrim = (t: number, a: number, b: number) => interpolate(t, [a, a + 0.3, b - 0.3, b], [0, 1, 1, 0], clamp);
const RINGS: [number, number][] = [[9.8, 11.05], [29.6, 31.7], [51.7, 53.3]];
const shake = (t: number) => (RINGS.some(([a, b]) => t >= a && t < b) ? Math.sin(t * 71) * Math.sin(t * 23) : 0);

export const Reel33_3D: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const face = isFace(t);
  const sw = switchAt(t); const fade = interpolate(t, [sw, sw + 5 / FPS], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ opacity: fade, transform: `scale(${0.96 + 0.04 * fade})` }}>
        {face ? (
          <AbsoluteFill>
            <OffthreadVideo src={staticFile(BASE)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(12,11,10,0) 58%, rgba(12,11,10,0.6) 100%)" }} />
            <Hook t={t} /><CommentBox t={t} /><FollowTap t={t} />
            <Captions t={t} y={1520} />
          </AbsoluteFill>
        ) : (
          <AbsoluteFill>
            <div style={{ position: "absolute", left: 0, top: 0, width: SCN.w, height: SCN.h, overflow: "hidden", transform: `translate(${shake(t) * 7}px, ${shake(t + 0.37) * 5}px)` }}>
              <ThreeCanvas width={SCN.w} height={SCN.h} camera={{ fov: 38, near: 0.1, far: 60, position: [0, 1.6, 4.3] }} gl={{ antialias: true }}>
                <React.Suspense fallback={null}><World t={t} /></React.Suspense>
              </ThreeCanvas>
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(12,11,10,0.0) 70%, rgba(12,11,10,1) 100%)" }} />
              <div style={{ position: "absolute", inset: 0, background: "radial-gradient(80% 60% at 50% 45%, transparent 55%, rgba(0,0,0,0.55))" }} />
              <div style={{ position: "absolute", inset: 0, background: "#0C0B0A", opacity: 0.5 * Math.max(scrim(t, 11.15, 18.4), scrim(t, 26.35, 31.6)) }} />
              <Dust t={t} />
              <RingGlow t={t} on={(t >= 9.8 && t < 11.05)} x={540} y={520} />
              {KEYS.map((k, i) => <Streak key={i} t={t} at={k.t} />)}
            </div>
            <WaitWin t={t} /><Pricing t={t} /><Flow t={t} /><OAuth t={t} /><McpList t={t} /><PromptWin t={t} /><Transcript t={t} />
            <Kinetic t={t} /><OnHold t={t} /><Booking t={t} /><Stuck t={t} />
            <SceneTags t={t} />
            <FaceCam t={t} />
            <Captions t={t} y={1100} />
          </AbsoluteFill>
        )}
      </AbsoluteFill>
      <EndCard t={t} />
      <Audio src={staticFile(BASE)} />
      <Music src="r/r33_music.wav" total={END} base={0.07} boosts={[[D.duration, END, 0.12]]} />
      {KEYS.map((k, i) => <Sfx key={"w" + i} at={k.t} name="swish" vol={0.05} />)}
      {[9.8, 10.4, 29.6, 30.2, 30.8, 51.7, 52.3, 56.0].map((a, i) => <Sfx key={"r" + i} at={a} name="notify" vol={0.06} />)}
      {[4.55, 6.0, 11.15, 12.45, 12.75, 13.7, 14.1, 14.5, 14.9, 21.65, 23.8, 25.55, 29.3, 31.8, 32.0, 32.75, 33.4, 37.65, 39.8, 43.5, 44.2, 44.5, 44.8, 45.1, 48.9, 50.9, 54.6, 61.2, 67.4].map((a, i) => <Sfx key={"p" + i} at={a} name="pop" vol={0.045} />)}
      {[13.1, 22.3, 51.4, 67.9].map((a, i) => <Sfx key={"c" + i} at={a} name="click" vol={0.1} />)}
      {[4.6, 18.6, 21.5, 23.5, 27.6].map((a, i) => <Sfx key={"k" + i} at={a} name="typing" vol={0.04} />)}
      {[22.45, 25.35, 31.75, 43.5, 58.1].map((a, i) => <Sfx key={"d" + i} at={a} name="ding" vol={0.06} />)}
      {[34.1, 35.0, 35.6].map((a, i) => <Sfx key={"w2" + i} at={a} name="whoosh" vol={0.035} />)}
      <Sfx at={47.75} name="impact" vol={0.06} />
      <Sfx at={53.1} name="blip" vol={0.05} />
    </AbsoluteFill>
  );
};
