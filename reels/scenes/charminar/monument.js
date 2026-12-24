// Charminar, dimensioned from a front-on photograph (about 0.0316 m per pixel). Units are metres.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const V2 = (x, y) => new THREE.Vector2(x, y);
export const clean = (g) => { let q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };
export const merge = (list) => mergeVertices(mergeGeometries(list.map(clean)), 1e-3);
export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const HALF = 11, F = 12.4; // facade half-width, facade plane distance from the centre

// Four-centred Deccan arch with a small ogee tip.
export function arch(p, cx, y0, w, h, spring = .46) {
  const r = w / 2, s = y0 + h * spring, H = y0 + h, k = h * (1 - spring);
  p.moveTo(cx - r, y0); p.lineTo(cx - r, s);
  p.bezierCurveTo(cx - r, s + k * .42, cx - r * .72, s + k * .68, cx - r * .3, s + k * .84); p.bezierCurveTo(cx - r * .14, s + k * .905, cx - r * .03, s + k * .94, cx, H);
  p.bezierCurveTo(cx + r * .03, s + k * .94, cx + r * .14, s + k * .905, cx + r * .3, s + k * .84); p.bezierCurveTo(cx + r * .72, s + k * .68, cx + r, s + k * .42, cx + r, s);
  p.lineTo(cx + r, y0); p.closePath(); return p;
}
export function panel(w, h, holes, depth, seg = 10) {
  const s = new THREE.Shape([V2(-w / 2, 0), V2(w / 2, 0), V2(w / 2, h), V2(-w / 2, h)]);
  for (const a of holes) s.holes.push(typeof a === 'function' ? a() : arch(new THREE.Path(), ...a));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg });
}
function ring(cx, y0, w, h, t, depth, spring, seg = 10) { const s = arch(new THREE.Shape(), cx, y0, w + 2 * t, h + t * 1.15, spring); s.holes.push(arch(new THREE.Path(), cx, y0 + .001, w, h, spring)); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg }); }
const bead = (() => { const g = new THREE.OctahedronGeometry(1, 1); g.setAttribute('normal', g.attributes.position.clone()); return g; })(); // smooth-shaded, only 32 triangles
const blob = (x, y, z, sx, sy, sz, rz = 0) => bead.clone().scale(sx, sy, sz).rotateZ(rz).translate(x, y, z);
function archBeads(out, cx, y0, w, h, spring, gap, r, z) { const p = arch(new THREE.Path(), cx, y0, w, h, spring), L = p.getLength(), n = Math.round(L / gap); for (let i = 0; i < n; i++) { const u = i / n, q = p.getPointAt(u); if (q.y < y0 + .06) continue; const t = p.getTangentAt(u); out.push(blob(q.x, q.y, z, r * 1.5, r * .8, r, Math.atan2(t.y, t.x) + .6)); } }
const rowBeads = (out, x0, x1, y, z, gap, r, tilt = .7) => { for (let x = x0 + gap / 2; x < x1; x += gap) out.push(blob(x, y, z, r * 1.5, r * .75, r, tilt)); };
const colBeads = (out, x, y0, y1, z, gap, r) => { for (let y = y0 + gap / 2; y < y1; y += gap) out.push(blob(x, y, z, r * 1.4, r * .75, r, .7)); };
function rosette(out, x, y, z, r) { out.push(new THREE.TorusGeometry(r * .93, r * .1, 5, 20).translate(x, y, z), new THREE.CircleGeometry(r * .92, 20).translate(x, y, z + .01), blob(x, y, z + .03, r * .2, r * .2, r * .2)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; out.push(blob(x + Math.cos(a) * r * .52, y + Math.sin(a) * r * .52, z + .02, r * .32, r * .17, r * .16, a)); } }
const lathe = (pts, seg = 12) => new THREE.LatheGeometry(pts.map((a) => V2(...a)), seg);
const bud = (x, y, z, s) => lathe([[0, 0], [.1, .05], [.3, .3], [.34, .5], [.22, .8], [.3, .86], [.3, .95], [.12, 1], [.12, 1.2], [0, 1.2]], 10).scale(s, s, s).translate(x, y, z);
// Hanging lotus-petal bracket used under every ledge.
const leafShape = new THREE.Shape(); leafShape.moveTo(-.5, 0); leafShape.bezierCurveTo(-.5, -.35, -.22, -.42, -.16, -.62); leafShape.bezierCurveTo(-.1, -.78, -.05, -.86, 0, -1); leafShape.bezierCurveTo(.05, -.86, .1, -.78, .16, -.62); leafShape.bezierCurveTo(.22, -.42, .5, -.35, .5, 0);
const leafG = new THREE.ExtrudeGeometry(leafShape, { depth: .16, bevelEnabled: false, curveSegments: 5 });

function facade() {
  const S = [], D = [], J = [], G = []; // stucco, dark interior, jali screens, glow surfaces
  const at = (g, x, y, z) => (g.translate(x, y, z), g);
  // --- ground storey: main arch and four stacked side openings
  const side = []; for (const s of [-1, 1]) for (const [y, h] of [[1.1, 2.1], [4.6, 2.1], [8.2, 2], [11.7, 2]]) side.push([s * 8.95, y, 1.45, h, .5]);
  S.push(at(panel(HALF * 2, 15.2, [[0, .02, 11, 12, .44], ...side], 1.9, 16), 0, 0, -1.9));
  [[.0, .35, .32], [.7, .22, .2], [1.15, .16, .3]].forEach(([o, t, d]) => S.push(at(ring(0, 0, 11 + o * 2, 12 + o * 1.1, t, d, .44, 16), 0, 0, 0)));
  archBeads(S, 0, 0, 11 + 1.15, 12.55, .44, .2, .1, .12);
  S.push(bud(0, 13.05, .3, 1.15)); for (const s of [-1, 1]) rosette(S, s * 4.75, 12.6, .06, .82);
  for (const s of [-1, 1]) { for (const [x, w, d] of [[6.75, .22, .26], [7.35, .3, .4], [10.3, .28, .3]]) S.push(box(w, 14.6, d, s * x, 7.3, d / 2)); colBeads(S, s * 7.02, .4, 14.4, .1, .24, .09); }
  S.push(box(13.7, .22, .26, 0, 14.45, .13)); rowBeads(S, -6.6, 6.6, 14.2, .08, .24, .09);
  side.forEach(([x, y, w, h, sp], i) => { S.push(at(ring(x, y, w, h, .14, .16, sp, 6), 0, 0, 0), box(2.05, .14, .3, x, y - .1, .12), box(2.05, .1, .2, x, y + h + .75, .1)); for (const s of [-1, 1]) { S.push(box(.1, h + .9, .14, x + s * 1.0, y + h / 2 + .32, .07)); rosette(S, x + s * .62, y + h + .28, .03, .17); } S.push(bud(x, y + h + .12, .08, .4)); if (i % 4 < 2) J.push(new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, -.45)); else D.push(new THREE.PlaneGeometry(w + .4, h + .4).translate(x, y + h / 2, -1.75)); });
  // --- petal frieze, carved balustrade
  S.push(box(22, .3, .5, 0, 15.1, .1), box(22, .26, .9, 0, 15.4, .3)); for (let x = -10.6; x <= 10.7; x += .76) S.push(leafG.clone().scale(.78, .58, 1).rotateX(-.42).translate(x, 15.72, 1.0));
  S.push(box(22, .28, 1.3, 0, 15.8, .55), box(22, .62, 1.15, 0, 16.25, .5), box(22, .14, 1.4, 0, 16.62, .6)); rowBeads(S, -11, 11, 15.98, 1.2, .22, .09); rowBeads(S, -11, 11, 16.47, 1.1, .3, .13);
  for (let x = -10.7; x < 11; x += .3) S.push(box(.14, .14, .08).rotateZ(.785).translate(x, 15.82, 1.21)); for (let i = -7; i <= 7; i++) rosette(S, i * 1.475, 16.23, 1.1, .2);
  // --- main gallery: seven ogee arches, clock in the middle one
  const bay = 2.95, xs = [-3, -2, -1, 0, 1, 2, 3].map((i) => i * bay);
  S.push(at(panel(22, 4.2, xs.map((x) => [x, .02, 2.05, 3.05, .52]), .8, 10), 0, 16.7, -.8));
  xs.forEach((x, i) => { S.push(ring(x, 16.7, 2.05, 3.05, .17, .16, .52, 10)); archBeads(S, x, 16.7, 2.3, 3.2, .52, .13, .055, .15); S.push(ring(x, 16.7, 2.45, 3.27, .07, .12, .52, 10));
    S.push(bud(x, 19.98, .1, .5)); for (const s of [-1, 1]) { rosette(S, x + s * .78, 20.12, .04, .2); S.push(box(.07, 2.1, .1, x + s * 1.3, 19.6, .05)); } S.push(box(2.6, .07, .1, x, 20.62, .05)); rowBeads(S, x - 1.25, x + 1.25, 20.52, .04, .12, .045); });
  for (let i = 0; i < 8; i++) { const x = (i - 3.5) * bay; S.push(box(.66, 1.6, .3, x, 17.5, .1)); [[.74, .1], [.84, .1], [.94, .12], [1.02, .1]].forEach(([w, h], k) => S.push(box(w, h, .34 + k * .05, x, 18.3 + k * .13, .13))); S.push(box(.8, .18, .4, x, 16.8, .14)); }
  S.push(box(2.05, 3.05, .3, 0, 18.2, -.5)); // blind middle bay behind the clock
  G.push(new THREE.PlaneGeometry(21, 4).translate(0, 18.7, -5.2)); D.push(box(21, .1, 4.6, 0, 16.68, -2.9), box(21, .1, 4.6, 0, 20.6, -2.9));
  // --- pendant brackets, pierced band
  S.push(box(22, 1.6, .5, 0, 21.5, -.25)); for (let i = -7; i <= 7; i++) { const x = i * 1.475; S.push(box(.34, .55, .8, x, 21.45, .35), bud(x, 20.62, .55, .55), box(.44, .1, .9, x, 21.2, .38)); if (i < 7) { const p = panel(1.475, .62, [[0, -.01, 1.1, .5, .3]], .1, 6); S.push(p.translate(x + .7375, 21.28, .55)); D.push(new THREE.ShapeGeometry(arch(new THREE.Shape(), 0, 0, .46, .62, .5), 4).translate(x + .7375, 20.78, .012)); } }
  const plus = (cx, cy, r) => () => { const a = r / 3, p = new THREE.Path(); [[-a, -r], [a, -r], [a, -a], [r, -a], [r, a], [a, a], [a, r], [-a, r], [-a, a], [-r, a], [-r, -a], [-a, -a]].forEach(([x, y], i) => (i ? p.lineTo(cx + x, cy + y) : p.moveTo(cx + x, cy + y))); p.closePath(); return p; };
  S.push(at(panel(22, .72, Array.from({ length: 42 }, (_, i) => plus(-10.76 + i * .525, .37, .19)), .22), 0, 21.98, .82), box(22, .12, 1.25, 0, 21.93, .5), box(22, .16, 1.35, 0, 22.78, .52)); D.push(new THREE.PlaneGeometry(22, .7).translate(0, 22.34, .7)); rowBeads(S, -11, 11, 21.84, 1.05, .2, .07); rowBeads(S, -11, 11, 22.66, 1.1, .2, .06);
  // --- upper arcade, cornice, pierced parapet
  const ux = Array.from({ length: 15 }, (_, i) => (i - 7) * 1.46); S.push(at(panel(22, 2.15, ux.map((x) => [x, .28, .88, 1.45, .5]), .5, 6), 0, 22.85, -.75));
  ux.forEach((x, i) => { S.push(ring(x, 23.13, .88, 1.45, .09, .1, .5, 6).translate(0, 0, -.25), bud(x, 24.62, -.2, .26), box(.12, 2.1, .1, x + .73, 23.9, -.2)); J.push(new THREE.PlaneGeometry(.9, 1.45).translate(x, 23.85, -.5)); });
  G.push(new THREE.PlaneGeometry(21, 2).translate(0, 23.9, -2.4));
  rowBeads(S, -11, 11, 24.95, -.05, .2, .08); S.push(box(22, .14, .9, 0, 25.08, -.1), box(22, .18, 1.5, 0, 25.24, .1), box(22, .16, .9, 0, 25.42, -.1));
  for (let i = 0; i <= 15; i++) S.push(box(.36, 1.45, .4, (i - 7.5) * 1.46, 26.2, -.2)); for (let i = 0; i < 15; i++) J.push(new THREE.PlaneGeometry(1.12, 1.3).translate((i - 7) * 1.46, 26.15, -.2));
  S.push(box(22, .2, .6, 0, 27, -.2), box(22, .12, .75, 0, 27.15, -.2));
  return { S: merge(S), D: merge(D), J: merge(J), G: merge(G) };
}

function minaret() {
  const S = [], D = [], G = [], A = [], N = 12, W = (r) => 2 * r * Math.tan(Math.PI / N);
  const flat = (pts, seg = N) => { const g = new THREE.LatheGeometry(pts.map((a) => V2(...a)), seg, Math.PI / seg).toNonIndexed(); g.computeVertexNormals(); return g; };
  const petals = (y, r, n, s, up, tilt = .35) => { for (let i = 0; i < n; i++) { const g = leafG.clone().scale(s, s * .8, .7); if (up) g.rotateX(Math.PI); g.rotateX(up ? tilt * .6 : -tilt).translate(0, y, r).rotateY(i / n * 6.283); S.push(g); } };
  const beads = (y, r, n, b) => { for (let i = 0; i < n; i++) S.push(bead.clone().scale(b * 1.4, b * .8, b).rotateZ(.7).translate(0, y, r).rotateY(i / n * 6.283)); };
  const arcade = (y, r, h, ah, seg = 6, aw = .62) => { const w = W(r); for (let i = 0; i < N; i++) { const a = i / N * 6.283, put = (g) => S.push(g.translate(0, y, r - .3).rotateY(a)); put(panel(w + .02, h, [[0, .08, w * aw, ah, .5]], .3, seg)); put(ring(0, .08, w * aw, ah, .07, .37, .5, seg)); put(box(.09, h, .1, w / 2, h / 2, .33)); put(bud(0, ah + .1, .32, .2)); } D.push(new THREE.CylinderGeometry(r * .62, r * .62, h, 16, 1, true).translate(0, y + h / 2, 0)); G.push(new THREE.CylinderGeometry(r * .64, r * .64, h * .9, 16, 1, true).translate(0, y + h / 2, 0)); S.push(flat([[0, y + h], [r, y + h]]), flat([[r, y + .01], [0, y + .01]])); };
  // stepped flare that carries each balcony
  const flare = (y0, r0, y1, r1, n = 6) => { const p = [[r0, y0]]; for (let i = 0; i < n; i++) { const k = (i + 1) / n, r = r0 + (r1 - r0) * Math.pow(k, 1.25), y = y0 + (y1 - y0) * k, st = (y1 - y0) / n; p.push([r, y - st * .55], [r, y - st * .12], [r - .05, y]); } p.push([r1, y1]); S.push(flat(p, 24)); };
  // base shaft, twelve-sided
  S.push(flat([[2.75, 0], [2.75, .5], [2.55, .7], [2.45, .8], [2.42, 12.6], [2.55, 12.7], [2.55, 12.95], [2.45, 13], [2.45, 13.3], [2.6, 13.4], [2.6, 13.6]])); beads(13.15, 2.5, 60, .08);
  for (let i = 0; i < N; i++) S.push(box(.09, 11.6, .06).translate(0, 6.8, 2.5).rotateY((i + .5) / N * 6.283));
  flare(13.6, 2.6, 16.3, 3.42, 7); petals(16.0, 3.3, 28, .74, false); S.push(flat([[3.42, 16.2], [3.6, 16.3], [3.6, 16.45], [3.48, 16.5], [3.48, 16.95], [3.62, 17], [3.62, 17.1], [3.4, 17.12]])); beads(16.7, 3.52, 72, .12);
  arcade(17.1, 3.42, 2.35, 1.85); S.push(flat([[3.42, 19.4], [3.6, 19.5], [3.66, 19.7], [3.5, 19.75], [3.5, 20], [3.6, 20.05], [3.42, 20.1]])); beads(19.88, 3.55, 72, .09);
  arcade(20.08, 3.42, 2.05, 1.6); S.push(flat([[3.42, 22.1], [3.55, 22.2], [3.55, 22.3], [3.46, 22.32], [3.46, 22.95], [3.6, 23.05], [3.6, 23.2], [0, 23.2]])); for (let i = 0; i < 48; i++) D.push(box(.13, .34, .02).translate(0, 22.63, 3.49).rotateY((i + .5) / 48 * 6.283), box(.34, .13, .021).translate(0, 22.63, 3.49).rotateY((i + .5) / 48 * 6.283));
  // second shaft
  S.push(flat([[2.3, 23.2], [2.3, 23.5], [2.18, 23.6], [2.12, 28.2], [2.24, 28.3], [2.24, 28.5]])); flare(28.5, 2.24, 30.1, 3.02, 5); petals(29.95, 2.92, 28, .62, false); S.push(flat([[3.02, 30.05], [3.16, 30.15], [3.16, 30.3], [3.05, 30.33], [3.05, 30.65], [3.15, 30.7], [2.95, 30.75]])); beads(30.48, 3.09, 64, .08);
  arcade(30.75, 2.95, 1.95, 1.5); S.push(flat([[2.95, 32.7], [3.08, 32.8], [3.08, 32.95], [2.98, 33], [2.98, 33.2], [0, 33.2]])); petals(33.1, 2.86, 34, .5, true); beads(33.08, 3.02, 64, .07);
  // third shaft
  S.push(new THREE.CylinderGeometry(1.88, 1.96, 4.9, 40).translate(0, 35.65, 0), flat([[1.9, 38], [2.02, 38.1], [2.02, 38.3]], 24)); flare(38.3, 2.02, 39.6, 2.52, 4); petals(39.5, 2.44, 26, .5, false); S.push(flat([[2.52, 39.55], [2.66, 39.65], [2.66, 39.8], [2.56, 39.83], [2.56, 40.05], [2.42, 40.1]], 24)); beads(39.95, 2.58, 56, .07);
  arcade(40.1, 2.42, 1.65, 1.25); S.push(flat([[2.42, 41.75], [2.55, 41.85], [2.55, 41.95], [0, 42]], 24)); petals(41.95, 2.38, 30, .42, true);
  // lantern storey, dome, gilded finial
  arcade(42, 1.82, 1.6, 1.2, 6, .5); S.push(flat([[1.82, 43.6], [1.92, 43.7], [1.92, 43.85], [1.8, 43.9], [1.8, 44.15], [1.92, 44.2], [1.92, 44.35], [1.82, 44.4], [1.82, 44.65], [1.96, 44.75], [1.96, 44.9], [0, 45]], 32)); beads(44.02, 1.86, 44, .07); beads(44.52, 1.88, 44, .07); petals(44.85, 1.86, 22, .58, true, .2);
  const dome = []; for (let i = 0; i <= 14; i++) { const a = i / 14, t = a * Math.PI * .5; dome.push([Math.max(.001, 1.92 * Math.pow(Math.cos(t), .8) * (1 + .05 * Math.sin(a * 3.1))), 45 + 2.45 * Math.sin(t)]); } S.push(new THREE.LatheGeometry(dome.map((a) => V2(...a)), 36));
  A.push(lathe([[.5, 47.3], [.3, 47.5], [.12, 47.6], [.12, 47.75], [.34, 47.95], [.34, 48.05], [.1, 48.25], [.1, 48.35], [.27, 48.55], [.1, 48.75], [.1, 48.82], [.21, 48.98], [.08, 49.15], [.13, 49.3], [.05, 49.45], [0, 50.4]], 18));
  return { S: merge(S), D: merge(D), G: merge(G), A: merge(A) };
}

export function buildCharminar(M) {
  const root = new THREE.Group(), add = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
  const f = facade(), m = minaret();
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.rotation.y = i * Math.PI / 2; const h = new THREE.Group(); h.position.z = F; g.add(h); root.add(g); if (i === 0 || i === 3) h.add(add(f.S, M.stucco), add(f.D, M.dark, false), add(f.J, M.jali), add(f.G, M.gallery, false)); else h.add(add(merge([panel(22, 25.2, [[0, .02, 11, 12, .44]], .8, 16).translate(0, 0, -.8), box(22, 1.4, .4, 0, 26.2, -.2)]), M.stucco)); } // the two faces no camera sees stay plain
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const g = new THREE.Group(); g.position.set(x * 13.1, 0, z * 13.1); g.add(add(m.S, M.stucco), add(m.D, M.dark, false), add(m.G, M.gallery, false), add(m.A, M.gold)); root.add(g); }
  // vaulted hall, floors, and the small roof mosque dome seen over the parapet
  const hall = []; for (const s of [-1, 1]) for (const r of [0, 1]) { const g = panel(24.6, 15, [[0, .02, 12.4, 12.6, .44]], .6, 14).translate(0, 0, 6.2 * s - .3); if (r) g.rotateY(Math.PI / 2); hall.push(g); }
  hall.push(box(24, .4, 24, 0, 15.3, 0), box(24, .4, 24, 0, 25.2, 0), box(12, 10, 12, 0, 20.5, 0)); root.add(add(merge(hall), M.stucco));
  const rd = []; rd.push(new THREE.CylinderGeometry(1.9, 2, 1.6, 20).translate(0, 27, 0)); for (let i = 0; i < 16; i++) rd.push(bead.clone().scale(.42, 1.25, .5).translate(0, 28.6, 1.55).rotateY(i / 16 * 6.283)); rd.push(new THREE.SphereGeometry(1.7, 20, 12).scale(1, .85, 1).translate(0, 28.6, 0), bud(0, 29.9, 0, 1.3)); root.add(add(merge(rd).translate(9.2, 0, -8.5), M.stucco));
  for (const x of [-6.7]) root.add(add(merge([lathe([[.5, 26], [.5, 27.6], [.7, 27.8], [.45, 28], [.45, 29], [.6, 29.1], [.5, 29.5], [.2, 29.9], [.05, 30], [0, 31]], 12).translate(x, 0, -8)]), M.stucco));
  root.add(add(merge([new THREE.CylinderGeometry(24, 24.4, .3, 64).translate(0, .06, 0)]), M.stucco, false));
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.rotation.y = i * Math.PI / 2; const c = add(new THREE.CircleGeometry(.86, 48), M.clock, false); c.position.set(0, 18.75, F + .06); const b = add(new THREE.TorusGeometry(.88, .07, 8, 48), M.iron); b.position.copy(c.position); g.add(c, b); root.add(g); }
  return root;
}

// What a vague prompt tends to give: primitives in roughly the right places.
export function buildBlocks(M) {
  const g = new THREE.Group(), add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); };
  add(panel(24, 24, [[0, .02, 11, 12, .44]], 24, 3).translate(0, 0, -12), M.a); add(box(24.6, 1, 24.6, 0, 24.4, 0), M.b); add(box(9.9, 11.5, 22, 0, 5.8, 0), M.c);
  for (let i = -2; i <= 2; i++) add(box(1.8, 3, .3, i * 3.7, 18.4, 12.05), M.c);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { add(new THREE.CylinderGeometry(2.3, 2.5, 44, 10).translate(x * 13.1, 22, z * 13.1), M.a); for (const y of [17, 31, 40]) add(new THREE.CylinderGeometry(3.2, 3.2, 1.4, 10).translate(x * 13.1, y, z * 13.1), M.b); add(new THREE.SphereGeometry(2.4, 10, 7).translate(x * 13.1, 44.5, z * 13.1), M.b); add(new THREE.ConeGeometry(.35, 3, 6).translate(x * 13.1, 48, z * 13.1), M.d); }
  return g;
}
