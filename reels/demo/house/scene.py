# Builds a simple 2-bedroom house from a floor plan and renders: walk (first-person), orbit (clay dollhouse), photo (warm hero push-in).
# usage: python scene.py <mode> <outdir> [frames] [samples] [w] [h]
import bpy, math, sys, os, json
from mathutils import Vector

mode, outdir = sys.argv[1], sys.argv[2]
FR = int(sys.argv[3]) if len(sys.argv) > 3 else 1
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 16
W = int(sys.argv[5]) if len(sys.argv) > 5 else 960
H = int(sys.argv[6]) if len(sys.argv) > 6 else 540
PLAN = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "plan.json")))
T, HT = 0.15, 2.7

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, rgb, rough=0.6, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = 3
    return m

CLAY = mode == "orbit"
M = {k: mat(k, v[0], v[1]) for k, v in {
    "wall": ((0.93, 0.91, 0.87), 0.8), "floor": ((0.55, 0.37, 0.22), 0.45), "tile": ((0.85, 0.86, 0.86), 0.3),
    "sofa": ((0.34, 0.42, 0.36), 0.9), "wood": ((0.42, 0.27, 0.15), 0.5), "bed": ((0.92, 0.9, 0.86), 0.9), "blanket": ((0.70, 0.42, 0.30), 0.9),
    "rug": ((0.78, 0.70, 0.58), 1.0), "counter": ((0.20, 0.21, 0.23), 0.35), "metal": ((0.7, 0.7, 0.72), 0.25), "plant": ((0.18, 0.40, 0.22), 0.8),
    "ground": ((0.45, 0.50, 0.40), 1.0)}.items()}
if CLAY:
    for k in M: M[k] = mat("clay_" + k, (0.92, 0.92, 0.92) if k not in ("ground",) else (0.85, 0.85, 0.85), 0.8)

def box(x0, y0, z0, x1, y1, z1, m, name="b"):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object; o.name = name; o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    o.data.materials.append(M[m]); return o

# walls with openings: [x1,y1,x2,y2,[[pos,width,sill,head],...]]
for (x1, y1, x2, y2, ops) in PLAN["walls"]:
    L = math.hypot(x2 - x1, y2 - y1); dx, dy = (x2 - x1) / L, (y2 - y1) / L
    def seg(a, b, z0, z1):
        if b - a < 0.01: return
        ea = T / 2 if a <= 0.001 else 0.0; eb = T / 2 if b >= L - 0.001 else 0.0
        a2, b2 = a - ea, b + eb
        ax, ay, bx, by = x1 + dx * a2, y1 + dy * a2, x1 + dx * b2, y1 + dy * b2
        if abs(dx) > abs(dy): box(min(ax, bx), ay - T / 2, z0, max(ax, bx), ay + T / 2, z1, "wall", "wall")
        else: box(ax - T / 2, min(ay, by), z0, ax + T / 2, max(ay, by), z1, "wall", "wall")
    cur = 0.0
    for (p, w, sill, head) in sorted(ops):
        seg(cur, p, 0, HT)
        if sill > 0: seg(p, p + w, 0, sill)
        seg(p, p + w, head, HT)
        cur = p + w
    seg(cur, L, 0, HT)

W_, D_ = PLAN["size"]
box(-0.2, -0.2, -0.05, W_ + 0.2, D_ + 0.2, 0, "floor", "floor")
for r in PLAN["rooms"]:
    if r.get("tile"): box(r["x0"] + 0.08, r["y0"] + 0.08, 0, r["x1"] - 0.08, r["y1"] - 0.08, 0.005, "tile", "tile")
box(-30, -30, -0.06, 30, 30, -0.05, "ground", "ground")
if mode != "orbit": box(-0.2, -0.2, HT, W_ + 0.2, D_ + 0.2, HT + 0.05, "wall", "ceiling")
# furniture (x0,y0,x1,y1,h,material)
for f in PLAN["furniture"]:
    x0, y0, x1, y1, z0, z1, m = f; box(x0, y0, z0, x1, y1, z1, m, "furn")

# lights
bpy.ops.object.light_add(type="SUN", location=(0, 0, 10)); sun = bpy.context.object
sun.data.energy = 3.2 if mode != "photo" else 4.5; sun.rotation_euler = (math.radians(50), 0, math.radians(35 if mode != "photo" else 60))
sun.data.color = (1, 0.96, 0.9) if mode != "photo" else (1, 0.88, 0.72)
world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.78, 0.86, 1.0, 1) if mode != "orbit" else (0.96, 0.96, 0.96, 1); bg.inputs[1].default_value = 1.6 if mode == "walk" else (0.9 if mode == "orbit" else 1.0)
for (lx, ly) in PLAN.get("lamps", []):
    bpy.ops.object.light_add(type="POINT", location=(lx, ly, 2.3)); l = bpy.context.object
    l.data.energy = 220 if mode == "photo" else 160; l.data.color = (1, 0.82, 0.6); l.data.shadow_soft_size = 0.4

# camera
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam
cam.data.lens = 18 if mode == "walk" else (35 if mode == "orbit" else 22)
def look(o, target):
    d = Vector(target) - o.location; o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

path = PLAN["walk"]  # list of [x,y] points at eye height
def walk_at(t):
    # piecewise-linear by distance, smoothed
    pts = [Vector((p[0], p[1], 1.6)) for p in path]
    segs = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]; tot = sum(segs)
    d = t * tot
    for i, s in enumerate(segs):
        if d <= s or i == len(segs) - 1:
            return pts[i].lerp(pts[i + 1], min(1, d / s if s else 0)), i
        d -= s

sc.frame_start, sc.frame_end = 1, FR
for fr in range(1, FR + 1):
    t = (fr - 1) / max(1, FR - 1)
    if mode == "walk":
        e = t * t * (3 - 2 * t)
        p, i = walk_at(e); q, _ = walk_at(min(1, e + 0.06))
        cam.location = p; look(cam, q + Vector((0, 0, -0.08)))
    elif mode == "orbit":
        a = math.radians(-120 + 140 * t); R = 19
        cam.location = (W_ / 2 + R * math.cos(a), D_ / 2 + R * math.sin(a), 13); look(cam, (W_ / 2, D_ / 2, 0))
    else:
        c = PLAN["photo"]; s = c["from"]; e2 = c["to"]
        cam.location = Vector(s).lerp(Vector(e2), t * t * (3 - 2 * t)); look(cam, c["target"])
    cam.keyframe_insert("location", frame=fr); cam.keyframe_insert("rotation_euler", frame=fr)

sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4 if mode != "photo" else 6
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast" if mode == "photo" else "None"
sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 92
sc.render.filepath = os.path.join(outdir, "f_")
sc.render.threads_mode = "FIXED"; sc.render.threads = int(os.environ.get("BT", "2"))
bpy.ops.render.render(animation=True)
print("DONE", mode, FR)
