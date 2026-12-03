import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig, CalculateMetadataFunction } from "remotion";
import { ThreeCanvas, useOffthreadVideoTexture } from "@remotion/three";
import { useThree, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/* An unbranded 3D Android phone (graphite metal frame, glass front with a punch-hole camera, Pixel-style camera bar on the back),
   held in landscape and showing a real PhoneBox screen (image or video). Rendered on its own to a transparent clip per shot. */
export type PhoneProps = { src: string; video?: boolean; from?: number; motion: "flip" | "float" | "dock" | "spin" | "cable" | "tap"; secs: number; w?: number; h?: number; cz?: number; portrait?: boolean };
export const phoneMeta: CalculateMetadataFunction<PhoneProps> = ({ props }) => ({ durationInFrames: Math.round(props.secs * 30), width: props.w ?? 1080, height: props.h ?? 900 });

const W = 1.6, H = 0.74, D = 0.08; // body (landscape)
const SW = 1.53, SH = 0.675; // screen
const ease = Easing.bezier(0.22, 1, 0.36, 1);

const Env: React.FC = () => {
  const { gl, scene } = useThree();
  useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  }, [gl, scene]);
  return null;
};
const roundedMask = (() => {
  let tex: THREE.CanvasTexture | null = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement("canvas"); c.width = 1024; c.height = 452; const g = c.getContext("2d")!;
    g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff";
    const r = 46; g.beginPath(); g.roundRect(0, 0, c.width, c.height, r); g.fill();
    g.fillStyle = "#000"; g.beginPath(); g.arc(32, c.height / 2, 13, 0, Math.PI * 2); g.fill(); // punch-hole (left in landscape)
    tex = new THREE.CanvasTexture(c); return tex;
  };
})();
const rot = (t: THREE.Texture, portrait?: boolean) => { if (portrait) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; } };
const ImgScreen: React.FC<{ src: string; portrait?: boolean }> = ({ src, portrait }) => {
  const t = useLoader(THREE.TextureLoader, staticFile(src)); t.colorSpace = THREE.SRGBColorSpace; rot(t, portrait);
  return <meshBasicMaterial map={t} alphaMap={roundedMask()} transparent toneMapped={false} />;
};
const VidScreen: React.FC<{ src: string; portrait?: boolean }> = ({ src, portrait }) => {
  const t = useOffthreadVideoTexture({ src: staticFile(src), toneMapped: false });
  if (t) { t.colorSpace = THREE.SRGBColorSpace; rot(t, portrait); }
  return t ? <meshBasicMaterial map={t} alphaMap={roundedMask()} transparent toneMapped={false} /> : <meshBasicMaterial color="#000" />;
};
const Body: React.FC<{ src: string; video?: boolean; glow: number; portrait?: boolean }> = ({ src, video, glow, portrait }) => {
  const body = useMemo(() => new RoundedBoxGeometry(W, H, D, 8, 0.075), []);
  const back = useMemo(() => new RoundedBoxGeometry(0.2, H * 0.94, 0.03, 6, 0.012), []);
  return (
    <group>
      <mesh geometry={body}><meshPhysicalMaterial color="#2B2E35" metalness={0.92} roughness={0.28} clearcoat={0.6} clearcoatRoughness={0.2} /></mesh>
      {/* black glass front */}
      <mesh position={[0, 0, D / 2 + 0.0005]}><planeGeometry args={[W - 0.03, H - 0.03]} /><meshPhysicalMaterial color="#050608" roughness={0.06} metalness={0.1} clearcoat={1} /></mesh>
      <mesh position={[0, 0, D / 2 + 0.0015]}><planeGeometry args={[SW, SH]} />{video ? <VidScreen src={src} portrait={portrait} /> : <ImgScreen src={src} portrait={portrait} />}</mesh>
      {/* glass sheen */}
      <mesh position={[0, 0, D / 2 + 0.0025]}><planeGeometry args={[W - 0.03, H - 0.03]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.05} roughness={0.02} metalness={0} clearcoat={1} envMapIntensity={1.6} /></mesh>
      {/* screen glow light */}
      <pointLight position={[0, 0, 0.6]} intensity={glow} color="#7fb7ff" distance={2.5} />
      {/* Pixel-style camera bar on the back (left side in landscape) */}
      <mesh geometry={back} position={[-0.48, 0, -D / 2 - 0.012]}><meshPhysicalMaterial color="#111216" metalness={0.6} roughness={0.25} clearcoat={1} /></mesh>
      {[-0.12, 0.08].map((y, i) => <mesh key={i} position={[-0.48, y, -D / 2 - 0.03]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.045, 0.045, 0.012, 32]} /><meshPhysicalMaterial color="#05060a" roughness={0.05} metalness={0.4} clearcoat={1} /></mesh>)}
      {/* matte glass back */}
      <mesh position={[0, 0, -D / 2 - 0.0005]} rotation={[0, Math.PI, 0]}><planeGeometry args={[W - 0.04, H - 0.04]} /><meshPhysicalMaterial color="#3C4250" roughness={0.45} metalness={0.2} /></mesh>
      {/* side buttons (top edge in landscape) */}
      <mesh position={[0.35, H / 2 + 0.004, 0]}><boxGeometry args={[0.16, 0.012, 0.03]} /><meshStandardMaterial color="#3A3D45" metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0.12, H / 2 + 0.004, 0]}><boxGeometry args={[0.07, 0.012, 0.03]} /><meshStandardMaterial color="#3A3D45" metalness={0.9} roughness={0.3} /></mesh>
    </group>
  );
};
const Cable: React.FC<{ k: number }> = ({ k }) => { // USB-C cable entering the right edge
  const x = W / 2 + 0.08 + (1 - k) * 0.9;
  const curve = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.4, 0, 0), new THREE.Vector3(0.9, -0.25, 0.05), new THREE.Vector3(1.6, -0.9, 0.1)]), []);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 64, 0.022, 16, false), [curve]);
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[-0.02, 0, 0]}><boxGeometry args={[0.16, 0.05, 0.04]} /><meshStandardMaterial color="#E8E8EC" metalness={0.2} roughness={0.35} /></mesh>
      <mesh position={[-0.13, 0, 0]}><boxGeometry args={[0.06, 0.03, 0.016]} /><meshStandardMaterial color="#C9CCD2" metalness={1} roughness={0.2} /></mesh>
      <mesh geometry={tube} position={[0.05, 0, 0]}><meshStandardMaterial color="#F2F2F5" roughness={0.5} /></mesh>
    </group>
  );
};
const Rig: React.FC<PhoneProps> = ({ src, video, motion, portrait }) => {
  const frame = useCurrentFrame(); const { durationInFrames } = useVideoConfig();
  const t = frame / 30; const u = interpolate(frame, [0, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  let ry = Math.sin(t * 0.9) * 0.12, rx = -0.12 + Math.cos(t * 0.7) * 0.04, y = Math.sin(t * 1.3) * 0.02, rz = 0;
  if (motion === "flip") { ry += (1 - u) * -Math.PI * 0.95; rx += (1 - u) * 0.5; y += (1 - u) * -0.6; }
  if (motion === "dock") { ry = -0.42 + Math.sin(t * 0.8) * 0.05; rx = -0.18; }
  if (motion === "spin") { ry = interpolate(frame, [0, durationInFrames], [-0.55, 0.55]); rx = -0.12; }
  if (motion === "float") { y += (1 - u) * -0.25; }
  if (motion === "cable") { ry = 0.32 + Math.sin(t * 0.8) * 0.04; rx = -0.15; }
  if (motion === "tap") { ry = -0.28 + Math.sin(t * 0.8) * 0.05; rx = -0.1; y += (1 - u) * -0.3; }
  const ck = interpolate(frame, [6, 28], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const glow = motion === "cable" ? interpolate(frame, [28, 36], [0.2, 2.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1.6;
  return (
    <group position={[0, y, 0]} rotation={[rx, ry, rz]}>
      <group rotation={[0, 0, portrait ? -Math.PI / 2 : 0]}><Body src={src} video={video} glow={glow} portrait={portrait} /></group>
      {motion === "cable" && <Cable k={ck} />}
    </group>
  );
};
export const Phone3D: React.FC<PhoneProps> = (p) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill>
      <ThreeCanvas linear width={width} height={height} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 30, position: [0, 0, p.cz ?? 3.4], near: 0.1, far: 50 }}>
        <Env />
        <ambientLight intensity={0.25} />
        <directionalLight position={[2, 3, 4]} intensity={1.4} />
        <directionalLight position={[-3, -1, 2]} intensity={0.5} color="#8fb4ff" />
        <React.Suspense fallback={null}><Rig {...p} /></React.Suspense>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
