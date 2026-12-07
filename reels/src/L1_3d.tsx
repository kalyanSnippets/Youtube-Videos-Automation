import React, { useMemo } from "react";
import { interpolate, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ICONS } from "./l1icons";

/* Real-time 3D for "AI Agents Explained" (long-form 1). All geometry is built in code with Three.js. */
const ease = Easing.bezier(0.16, 1, 0.3, 1);
const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const k = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], { ...cl, easing: ease });
export const OR = "#F28C28", GOLD = "#F5B83D";

const Env: React.FC<{ exp?: number }> = ({ exp = 1.2 }) => {
  const { gl, scene } = useThree();
  useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exp;
  }, [gl, scene, exp]);
  return null;
};

const Cam: React.FC<{ pos: [number, number, number]; look?: [number, number, number] }> = ({ pos, look = [0, 0, 0] }) => {
  const { camera } = useThree();
  camera.position.set(...pos);
  camera.lookAt(...look);
  return null;
};

export const Canvas3D: React.FC<{ children: React.ReactNode; w?: number; h?: number; fov?: number }> = ({ children, w, h, fov = 40 }) => {
  const v = useVideoConfig();
  return (
    <ThreeCanvas linear gl={{ alpha: true, antialias: true }} width={w ?? v.width} height={h ?? v.height} camera={{ fov, near: 0.1, far: 200 }} style={{ position: "absolute", left: 0, top: 0 }}>
      {children}
    </ThreeCanvas>
  );
};

/* ---------- materials ---------- */
const useMats = () =>
  useMemo(
    () => ({
      chrome: new THREE.MeshPhysicalMaterial({ color: "#eef0f6", metalness: 1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }),
      gold: new THREE.MeshPhysicalMaterial({ color: "#ffb15a", metalness: 1, roughness: 0.22, clearcoat: 1 }),
      orange: new THREE.MeshPhysicalMaterial({ color: OR, metalness: 0.3, roughness: 0.35, clearcoat: 1 }),
      dark: new THREE.MeshPhysicalMaterial({ color: "#1b1d22", metalness: 0.6, roughness: 0.35, clearcoat: 0.6 }),
      glow: new THREE.MeshBasicMaterial({ color: OR, toneMapped: false }),
      glowGold: new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false }),
      red: new THREE.MeshBasicMaterial({ color: "#ff4d4f", toneMapped: false }),
      green: new THREE.MeshBasicMaterial({ color: "#3dd68c", toneMapped: false }),
      white: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    }),
    []
  );

/* ---------- extruded logo from an SVG path (24x24 viewBox) ---------- */
const useLogoGeo = (name: string, depth = 4) =>
  useMemo(() => {
    const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`);
    const shapes = data.paths.flatMap((p) => SVGLoader.createShapes(p));
    const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.25, bevelSegments: 4, curveSegments: 18 });
    g.center();
    g.scale(1, -1, 1); // svg y is down
    return g;
  }, [name, depth]);

const Logo: React.FC<{ name: string; at: number; x: number; y?: number; s?: number; mat: THREE.Material; spin?: number }> = ({ name, at, x, y = 0, s = 0.09, mat, spin = 1 }) => {
  const f = useCurrentFrame();
  const g = useLogoGeo(name);
  const p = k(f, at, at + 24);
  return (
    <mesh geometry={g} material={mat} position={[x, y + (1 - p) * -3 + Math.sin((f + x * 10) / 22) * 0.08, (1 - p) * -10]} rotation={[0.15 * Math.sin(f / 30), (1 - p) * 3.4 + Math.sin(f / 40 + x) * 0.35 * spin, 0]} scale={Math.max(0.0001, p) * s} />
  );
};

const Particles: React.FC<{ n?: number; color?: string; spread?: number }> = ({ n = 700, color = "#ffb877", spread = 22 }) => {
  const f = useCurrentFrame();
  const g = useMemo(() => {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 5 + ((i * 7919) % 1000) / 1000 * spread, a = i * 2.39996, h = (((i * 104729) % 1000) / 1000 - 0.5) * 14;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = h; pos[i * 3 + 2] = Math.sin(a) * r - 8;
    }
    const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(pos, 3)); return b;
  }, [n, spread]);
  return (
    <points geometry={g} rotation={[0, f / 400, 0]}>
      <pointsMaterial size={0.05} color={color} transparent opacity={0.7} sizeAttenuation />
    </points>
  );
};

const Lights: React.FC = () => (
  <>
    <ambientLight intensity={0.3} />
    <hemisphereLight args={["#ffd7b0", "#2a1a10", 0.5]} />
    <pointLight position={[-6, 4, 6]} intensity={180} color="#ffb070" />
    <pointLight position={[6, -2, 5]} intensity={120} color="#ffffff" />
    <spotLight position={[0, 8, 10]} angle={0.55} penumbra={0.8} intensity={240} color="#ffffff" />
  </>
);

/* ---------- 1. company logo trio (hook / middle hook) ---------- */
export const LogoTrio: React.FC<{ at: number[]; server?: number }> = ({ at, server }) => {
  const f = useCurrentFrame();
  const m = useMats();
  const ring = k(f, at[0], at[0] + 30);
  const sv = server === undefined ? 0 : k(f, server, server + 26);
  const shift = sv * 2.0;
  return (
    <Canvas3D>
      <Env />
      <Cam pos={[Math.sin(f / 90) * 1.2 + sv * 0.8, 0.4, 11 + sv * 2.5]} look={[sv * 0.8, 0, 0]} />
      <Lights />
      <group position={[-shift, 0, 0]}>
        <Logo name="openai" at={at[0]} x={-3.4} mat={m.chrome} />
        <Logo name="meta" at={at[1]} x={0} mat={m.chrome} />
        <Logo name="anthropic" at={at[2]} x={3.4} mat={m.gold} />
      </group>
      <group rotation={[1.35, 0, 0]} position={[0, -1.9, -1]} scale={ring}>
        <mesh rotation={[0, 0, f / 50]}><torusGeometry args={[6, 0.04, 12, 200]} /><primitive object={m.glow} attach="material" /></mesh>
        <mesh rotation={[0, 0, -f / 70]}><torusGeometry args={[6.6, 0.02, 12, 200]} /><primitive object={m.glowGold} attach="material" /></mesh>
      </group>
      {server !== undefined && (
        <group position={[5.2 + (1 - sv) * 4, 0, 0]} scale={Math.max(0.0001, sv)} rotation={[0.2, -0.6 + Math.sin(f / 40) * 0.15, 0]}>
          {[0, 1, 2].map((i) => (
            <group key={i} position={[0, 1.1 - i * 1.1, 0]}>
              <mesh material={m.dark}><boxGeometry args={[2.6, 0.9, 1.8]} /></mesh>
              <mesh position={[-0.9, 0, 0.91]} material={(Math.floor(f / 8) + i) % 3 ? m.green : m.glow}><boxGeometry args={[0.14, 0.14, 0.02]} /></mesh>
              <mesh position={[0.3, 0, 0.91]} material={m.glowGold}><boxGeometry args={[1.4, 0.06, 0.02]} /></mesh>
            </group>
          ))}
        </group>
      )}
      <Particles />
    </Canvas3D>
  );
};

/* ---------- 2. single product logo reveal ---------- */
export const LogoReveal: React.FC<{ name: string; gold?: boolean }> = ({ name, gold }) => {
  const f = useCurrentFrame();
  const m = useMats();
  const g = useLogoGeo(name, 5);
  const p = k(f, 0, 26);
  return (
    <Canvas3D>
      <Env exp={1.3} />
      <Cam pos={[0, 0.3, interpolate(f, [0, 60], [14, 9.5], cl)]} />
      <Lights />
      <mesh geometry={g} material={gold ? m.gold : m.chrome} rotation={[0.1, (1 - p) * Math.PI * 2 + Math.sin(f / 30) * 0.25, 0]} scale={0.17 * Math.max(0.001, p)} />
      <group rotation={[Math.PI / 2, 0, 0]} position={[0, -2.6, 0]}>
        <mesh scale={1 + p * 0.2}><torusGeometry args={[3.4, 0.03, 8, 160]} /><primitive object={m.glow} attach="material" /></mesh>
      </group>
      <Particles n={500} />
    </Canvas3D>
  );
};

/* ---------- 3. city map: friend on the phone vs driver who reroutes ---------- */
const ROUTE: [number, number][] = [[-6, 3], [-2, 3], [-2, -1], [2, -1], [2, -5], [6, -5]];
const ALT: [number, number][] = [[-2, -1], [-2, -5], [2, -5]];
export const CityRoute: React.FC<{ drive: number; block: number; reroute: number }> = ({ drive, block, reroute }) => {
  const f = useCurrentFrame();
  const m = useMats();
  const blocks = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let x = -8; x <= 8; x += 4) for (let z = -8; z <= 8; z += 4) out.push([x, z, 0.3 + (((x * 31 + z * 17) % 7) + 7) % 7 * 0.15]);
    return out;
  }, []);
  const pathCurve = (pts: [number, number][]) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0.05, z)), false, "catmullrom", 0.02);
  const main = useMemo(() => pathCurve(ROUTE), []);
  const alt = useMemo(() => pathCurve([[-6, 3], [-2, 3], ...ALT, [6, -5]]), []);
  const blocked = f >= block;
  const useAlt = f >= reroute;
  const curve = useAlt ? alt : main;
  // car progress: drives until the block, waits, then reroutes
  const pMain = interpolate(f, [drive, block], [0, 0.42], cl);
  const pAlt = interpolate(f, [reroute, reroute + 75], [0.36, 1], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const p = useAlt ? pAlt : pMain;
  const pos = curve.getPointAt(Math.min(0.999, p));
  const tan = curve.getTangentAt(Math.min(0.999, p));
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 160, 0.22, 10, false), [curve]);
  const bp = k(f, block, block + 12);
  return (
    <Canvas3D fov={38}>
      <Env />
      <Cam pos={[Math.sin(f / 120) * 1.5 + 1, 21, 13]} look={[0, 0, -1]} />
      <Lights />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#121317" /></mesh>
      {blocks.map(([x, z, h], i) => (
        <mesh key={i} position={[x + 2, h / 2, z + 2]}><boxGeometry args={[2.6, h, 2.6]} /><meshStandardMaterial color={i % 3 ? "#262830" : "#2e3038"} metalness={0.2} roughness={0.7} /></mesh>
      ))}
      <mesh geometry={tube}><primitive object={useAlt ? m.green : m.glow} attach="material" /></mesh>
      {blocked && (
        <group position={[2, 0.5, -1]} scale={bp}>
          <mesh material={m.red}><boxGeometry args={[0.3, 1, 2.4]} /></mesh>
          <mesh position={[0, 0.9, 0]} material={m.red}><sphereGeometry args={[0.3, 16, 16]} /></mesh>
        </group>
      )}
      <group position={[pos.x, 0.35, pos.z]} rotation={[0, Math.atan2(tan.x, tan.z), 0]}>
        <mesh material={m.orange}><boxGeometry args={[1.0, 0.5, 1.7]} /></mesh>
        <mesh position={[0, 0.32, -0.1]} material={m.dark}><boxGeometry args={[0.6, 0.3, 0.6]} /></mesh>
      </group>
      <mesh position={[6, 0.6, -5]}><cylinderGeometry args={[0.35, 0.35, 1.2, 24]} /><primitive object={m.glowGold} attach="material" /></mesh>
    </Canvas3D>
  );
};

/* ---------- 4. the four parts as objects (brain / tools / memory / loop) ---------- */
export const FourParts: React.FC<{ at: number[]; focus?: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const m = useMats();
  const xs = [-4.5, -1.5, 1.5, 4.5];
  const s = at.map((a) => Math.max(0.0001, k(f, a, a + 18)));
  return (
    <Canvas3D>
      <Env />
      <Cam pos={[0, 0.6, 12]} />
      <Lights />
      {/* brain: wire icosahedron + core */}
      <group position={[xs[0], 0.5, 0]} scale={s[0]} rotation={[f / 60, f / 45, 0]}>
        <mesh><icosahedronGeometry args={[1, 1]} /><meshBasicMaterial color={OR} wireframe toneMapped={false} /></mesh>
        <mesh material={m.gold}><icosahedronGeometry args={[0.55, 2]} /></mesh>
      </group>
      {/* tools: spanner-like crossed bars + gear */}
      <group position={[xs[1], 0.5, 0]} scale={s[1]} rotation={[0.3, f / 50, 0]}>
        <mesh material={m.chrome} rotation={[0, 0, f / 30]}><torusGeometry args={[0.7, 0.22, 8, 12]} /></mesh>
        <mesh material={m.orange} rotation={[0, 0, 0.8]}><boxGeometry args={[0.25, 2.2, 0.25]} /></mesh>
      </group>
      {/* memory: stacked discs */}
      <group position={[xs[2], 0, 0]} scale={s[2]} rotation={[0.35, f / 70, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0, i * 0.42, 0]} material={i % 2 ? m.chrome : m.gold}><cylinderGeometry args={[0.9, 0.9, 0.3, 40]} /></mesh>
        ))}
      </group>
      {/* loop: torus with an orbiting dot */}
      <group position={[xs[3], 0.5, 0]} scale={s[3]} rotation={[0.5, 0.3, 0]}>
        <mesh><torusGeometry args={[1, 0.08, 16, 100]} /><primitive object={m.glow} attach="material" /></mesh>
        <mesh position={[Math.cos(f / 9), Math.sin(f / 9), 0]} material={m.glowGold}><sphereGeometry args={[0.2, 24, 24]} /></mesh>
      </group>
      <Particles n={400} />
    </Canvas3D>
  );
};

/* ---------- 5. timeline tunnel: the camera flies through the years ---------- */
export const Tunnel: React.FC<{ stops: number[] }> = ({ stops }) => {
  const f = useCurrentFrame();
  const m = useMats();
  // camera z moves to each stop's gate when that stop's time arrives
  let z = 6;
  stops.forEach((a, i) => { z -= k(f, a - 4, a + 16) * 10; void i; });
  const rings = useMemo(() => Array.from({ length: 40 }, (_, i) => i), []);
  return (
    <Canvas3D fov={55}>
      <Env />
      <Cam pos={[Math.sin(f / 50) * 0.3, Math.cos(f / 60) * 0.2, z]} look={[0, 0, z - 10]} />
      <Lights />
      {rings.map((i) => (
        <mesh key={i} position={[0, 0, -i * 2.5]} rotation={[0, 0, i * 0.3 + f / 120]}>
          <torusGeometry args={[4.2, i % 4 === 0 ? 0.06 : 0.02, 6, 6]} />
          <primitive object={i % 4 === 0 ? m.glow : m.glowGold} attach="material" />
        </mesh>
      ))}
      {stops.map((_, i) => (
        <mesh key={i} position={[0, 0, -10 * (i + 1) + 6 - 3]} material={m.chrome} rotation={[0, 0, f / 40]}><torusGeometry args={[2.6, 0.12, 24, 120]} /></mesh>
      ))}
      <Particles n={900} spread={6} />
    </Canvas3D>
  );
};

/* ---------- 6. podiums: Hermes passes OpenClaw ---------- */
export const Podiums: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const m = useMats();
  const a = k(f, at, at + 40), b = k(f, at + 10, at + 60);
  const hA = 1.2 + a * 2.6, hB = 1.2 + b * 1.9;
  return (
    <Canvas3D>
      <Env />
      <Cam pos={[Math.sin(f / 80) * 1.5, 2.2, 11]} look={[0, 1.2, 0]} />
      <Lights />
      <mesh position={[-2.2, hA / 2 - 1, 0]} material={m.gold}><boxGeometry args={[2.6, hA, 2.6]} /></mesh>
      <mesh position={[2.2, hB / 2 - 1, 0]} material={m.chrome}><boxGeometry args={[2.6, hB, 2.6]} /></mesh>
      <mesh position={[-2.2, hA - 1 + 0.6, 0]} rotation={[0, f / 25, 0]} material={m.glowGold}><octahedronGeometry args={[0.45, 0]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]}><circleGeometry args={[9, 64]} /><meshStandardMaterial color="#15161a" /></mesh>
      <Particles n={400} />
    </Canvas3D>
  );
};

/* ---------- 7. safety shield ---------- */
export const Shield: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const m = useMats();
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 1.6); s.bezierCurveTo(0.9, 1.25, 1.4, 1.3, 1.5, 1.2); s.lineTo(1.4, -0.2); s.bezierCurveTo(1.2, -1.1, 0.5, -1.6, 0, -1.9);
    s.bezierCurveTo(-0.5, -1.6, -1.2, -1.1, -1.4, -0.2); s.lineTo(-1.5, 1.2); s.bezierCurveTo(-1.4, 1.3, -0.9, 1.25, 0, 1.6);
    return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 5 });
  }, []);
  const p = Math.max(0.0001, k(f, at, at + 24));
  return (
    <Canvas3D>
      <Env exp={1.3} />
      <Cam pos={[0, 0, 9]} />
      <Lights />
      <group scale={p} rotation={[0, (1 - p) * 4 + Math.sin(f / 35) * 0.3, 0]}>
        <mesh geometry={shape} material={m.gold} position={[0, 0, -0.2]} />
        <mesh position={[0, 0, 0.5]} material={m.dark} rotation={[0, 0, -0.75]}><boxGeometry args={[0.3, 1.3, 0.2]} /></mesh>
        <mesh position={[-0.45, -0.1, 0.5]} material={m.dark} rotation={[0, 0, 0.75]}><boxGeometry args={[0.3, 0.7, 0.2]} /></mesh>
      </group>
      <Particles n={400} />
    </Canvas3D>
  );
};
