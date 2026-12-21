"""Footage plate for Reel 10: A-roll, face-tracked lower half, app footage and effects clips. Keep the numbers in step with src/R10.tsx."""
import cv2, json, subprocess, sys, numpy as np
R = 'public/r/'; FPS = 30; SEAM = 960
f = lambda s: int(np.floor(s * FPS + .5))
FT = json.load(open(R + 'r10f_face.json')); T = np.array(FT['t']); CY = np.array(FT['cy'])
def face(t):
    w = np.maximum(0, .6 - np.abs(T - t)); return (CY * w).sum() / w.sum() if w.sum() else CY[-1]
SHOTS = json.load(open(R + 'r10_shots.json'))['shots']
SPLITS = [(0,3.84),(8.28,11.84),(16.79,23.68),(26.52,34.26),(34.26,39.61),(73.55,78.14)]
FX = [(3.84,8.28,'hidden'),(25.1,26.52,'handsoff'),(78.14,79.89,'comment'),(82.08,84.17,'follow')]
LIFT, FOCUS = 160, 880
CUTS = [0] + [p['start'] for p in json.load(open(R + 'r10f_words.json'))['timeline']]
yy, xx = np.mgrid[0:1920, 0:1080].astype(np.float32)
VIG = (1 - .55 * np.clip(np.hypot((xx - 540) / 760, (yy - 900) / 1150) - .45, 0, 1))[..., None] * np.float32([1.04, .97, .98])
def cam(ks, t):
    if t <= ks[0][0]: return ks[0][1:]
    for a, b in zip(ks, ks[1:]):
        if t <= b[0]:
            p = (t - a[0]) / (b[0] - a[0]); p = 4*p**3 if p < .5 else 1 - (-2*p + 2)**3 / 2
            return [x + (y - x) * p for x, y in zip(a[1:], b[1:])]
    return ks[-1][1:]
class Vid:
    def __init__(s, p): s.c = cv2.VideoCapture(p); s.n = -1; s.f = None
    def at(s, n):
        if n < s.n or n > s.n + 90: s.c.set(cv2.CAP_PROP_POS_FRAMES, n); s.n = n - 1
        while s.n < n:
            ok, fr = s.c.read(); s.n += 1
            if not ok: break
            s.f = fr
        return s.f
a, b, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
cv2.setNumThreads(1)
main, demo, fx = Vid(R + 'r10f_aroll.mp4'), Vid(R + 'r10_demo.mp4'), {n: Vid(R + f'r10fx_{n}.mp4') for *_, n in FX}
ff = subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-vf','scale=out_color_matrix=bt709','-c:v','libx264','-threads','2','-preset','veryfast','-crf','13','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',out], stdin=subprocess.PIPE)
def zoom(img, x, y, z): return cv2.warpAffine(img, np.float32([[z, 0, min(0, max(1080 - 1080*z, x - x*z))], [0, z, min(0, max(1920 - 1920*z, y - y*z))]]), (1080, 1920), flags=cv2.INTER_CUBIC) if z > 1.001 else img
def punch(img, k):  # quick zoom that settles, used on the cut to the phone footage
    if k >= 7: return img
    p = (1 - k / 7) ** 2; o = np.zeros(img.shape, np.float32)
    for i in range(6): o += zoom(img, 540, 960, 1 + p * (.22 + .035 * i))
    return (o / 6).astype(np.uint8)
for n in range(a, b):
    t = n / FPS; img = main.at(min(n, 2524)); hit = False
    for s, e, name in FX:
        if f(s) <= n < f(e): img = fx[name].at(n - f(s)); hit = True
    for s, e in SPLITS:
        if f(s) <= n < f(e):
            y = int(round(min(960, max(LIFT, face(t) - 960 * .56)))); src = img; img = np.zeros_like(src); img[SEAM - LIFT:] = src[y - LIFT:y + 960]; hit = True; break
    for i, d in enumerate(SHOTS):
        if f(d['a']) <= n < f(d['b']):
            k = n - f(d['a']); x, y, z = cam(d['cam'], k / FPS); cl = lambda v, lo: min(0, max(lo, v))
            M = np.float32([[z, 0, cl(540 - x*z, 1080 - 1080*z)], [0, z, cl(FOCUS - y*z, 1920 - 1920*z)]])
            img = cv2.warpAffine(demo.at(int(f(d['from']) + k * d['rate'])), M, (1080, 1920), flags=cv2.INTER_CUBIC)
            img = np.clip(img * VIG, 0, 255).astype(np.uint8); hit = True
            if i in (0, 6): img = punch(img, k)
    if not hit:  # full-face moments: slow push in, tighter on every second line
        i = max(j for j, c in enumerate(CUTS) if c <= t + .001)
        img = zoom(img, 540, face(t), (1.10 if i % 2 else 1.0) + min(.06, .02 * (t - CUTS[i])))
    ff.stdin.write(img.tobytes())
ff.stdin.close(); sys.exit(ff.wait())
