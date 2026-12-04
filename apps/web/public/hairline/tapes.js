/**
 * Tapes: six video cassettes stacked by hand, one already half out. The tape
 * under the pointer slides out toward you; the ones next to it follow a little,
 * staggered outwards from it on the 700ms lift curve. Each tape has its two
 * reel hubs, the window between them and a label on its long spine. The read-out
 * names the tape, counted from the bottom. The slider is the stagger, in ms.
 */
const {
  Cam, circ, fit, hull, open, poly, prism, proj, rings, ringAt, rrect,
  tdone, tset, tval, tween, disposer, mk, pointer, register, facing, reflect,
} = HL;

const N = 6, W = 96, D = 60, T = 11, PITCH = 13.5, R = 7, B = 1.6;
const OUT = 44, NUDGE = 9, REST_I = 2, REST_OUT = 16;
const OFF = [[0, 0], [5, -3], [-3, 2], [6, 1], [-2, -3], [3, 2]];

/** A ring moved to (cx, cy) on the ground. */
const at = (ring, cx, cy) => ring.map((q) => ({ ...q, u: q.u + cx, v: q.v + cy }));

/** Is screen point p inside the convex polygon pts? */
function inside(pts, [x, y]) {
  let pos = 0, neg = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (c > 0) pos++; else if (c < 0) neg++;
  }
  return !(pos && neg);
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 1.72);
  const top = (N - 1) * PITCH + T;
  fit(C, [[-4, -4, 0], [W + 8 + OUT, D + 4, 0], [W + 8 + OUT, -4, 0], [-4, D + 4, 0], [-4, -4, top], [W + 8 + OUT, D + 4, top]], 200, 160);
  const P = proj(C), front = facing(C);

  const [ring0, inner0] = rings(0, 0, W, D, R, B);
  const hub = circ(7.5, 16), core = circ(2.6, 10), win = rrect(-9, -6, 9, 6, 2.5, 4);
  const LX = [W * 0.28, W * 0.72];

  /** Tape i slid out by s along +x: its paths. */
  function pose(i, s) {
    const [dx, dy] = OFF[i], x = dx + s, z0 = i * PITCH, z1 = z0 + T;
    const ring = at(ring0, x, dy), inner = at(inner0, x, dy);
    const { sil, crease } = prism(P, front, ring, inner, z0, z1);
    const cy = dy + D / 2;
    const marks = [
      poly(ringAt(P, at(hub, x + LX[0], cy), z1)),
      poly(ringAt(P, at(hub, x + LX[1], cy), z1)),
      poly(ringAt(P, at(win, x + W / 2, cy), z1)),
    ].join(" ");
    const cores = [poly(ringAt(P, at(core, x + LX[0], cy), z1)), poly(ringAt(P, at(core, x + LX[1], cy), z1))].join(" ");
    // the label on the long spine (the +y face)
    const label = poly(rrect(x + 12, z0 + 2.6, x + W - 12, z1 - 2.6, 1.4, 4).map((q) => P(q.u, dy + D, q.v)));
    const shape = hull(ringAt(P, ring, z0).concat(ringAt(P, ring, z1)));
    return { sil, crease, marks, cores, label, shape };
  }

  const g = mk("g", {}, svg);
  reflect(svg, g, P, front, at(ring0, 0, 0), 0, 12);
  const tapes = [];
  for (let i = 0; i < N; i++) {
    const grp = mk("g", {}, g);
    const sil = mk("path", { class: "sil" }, grp), cr = mk("path", { class: "nf lo" }, grp);
    const marks = mk("path", { class: "nf" }, grp), cores = mk("path", { class: "nf lo" }, grp), label = mk("path", { class: "nf lo" }, grp);
    const s0 = i === REST_I ? REST_OUT : 0;
    tapes.push({ sil, cr, marks, cores, label, s: tween(s0), last: null, rest: pose(i, 0).shape, restOut: pose(i, s0).shape, out: pose(i, OUT).shape });
  }
  tapes[REST_I].sil.classList.add("hi");

  function draw(i, s) {
    const t = tapes[i];
    if (t.last === s) return;
    t.last = s;
    const q = pose(i, s);
    t.sil.setAttribute("d", q.sil); t.cr.setAttribute("d", q.crease);
    t.marks.setAttribute("d", q.marks); t.cores.setAttribute("d", q.cores); t.label.setAttribute("d", q.label);
  }

  const L = register(stage, (_dt, now) => {
    let moving = false;
    tapes.forEach((t, i) => { draw(i, tval(t.s, now)); if (!tdone(t.s, now)) moving = true; });
    return moving;
  });
  bag.add(L.unregister);

  let act = -1;
  /** The topmost tape whose rest pose, or the chosen one's target pose, holds the point. Never the pose on screen. */
  function hit(p) {
    for (let i = N - 1; i >= 0; i--) {
      const t = tapes[i];
      if (inside(t.rest, p) || (i === REST_I && act < 0 && inside(t.restOut, p)) || (i === act && inside(t.out, p))) return i;
    }
    return -1;
  }

  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act;
    act = a;
    tapes.forEach((t, i) => {
      const d = Math.abs(i - from);
      const s = a < 0 ? (i === REST_I ? REST_OUT : 0) : i === a ? OUT : d === 1 ? NUDGE : 0;
      tset(t.s, s, now, d * stag);
      t.sil.classList.toggle("hi", a < 0 ? i === REST_I : i === a);
    });
    read.textContent = a < 0 ? "rest" : "tape " + String(a + 1).padStart(2, "0");
    L.wake();
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { stag = v; }, destroy: bag.dispose };
}

hairline({
  name: "tapes",
  means: "Six video tapes stacked by hand: the one under the pointer slides out, and its neighbours follow a little.",
  rules: [1, 2, 5, 9],
  range: [0, 45, 90],
  tour: [[150, 210], [170, 150], [190, 95], null],
  mount,
});
