"""Footage plate for Reel 10: A-roll, face-tracked lower half, app footage and effects clips. Keep the numbers in step with src/R10.tsx."""
import cv2, json, subprocess, sys, numpy as np
R = 'public/r/'; FPS = 30; SEAM = 960
f = lambda s: int(np.floor(s * FPS + .5))
FT = json.load(open(R + 'r10f_face.json')); T = np.array(FT['t']); CY = np.array(FT['cy'])
def face(t):
    w = np.maximum(0, .6 - np.abs(T - t)); return (CY * w).sum() / w.sum() if w.sum() else CY[-1]
P = 'plain'
SEGS = [(0,4.0,P),(8.5,12.13,P),(17.26,24.5,P),(27.55,35.45,P),(35.45,40.97,P),(64.17,68.25,P),(75.8,80.5,P),
 (52.43,55.05,(.9,.72,[(0,420,900,1.25),(1.6,330,1080,1.75)])),
 (55.05,57.23,(4.2,1.7,[(0,380,800,1.3),(.9,380,800,1.3),(1.5,540,760,1.1)])),
 (57.23,62.55,(476/30,0,[(0,540,860,1.0),(1.3,400,975,1.5)])),
 (62.55,64.17,(11.0,1,[(0,540,800,1.5),(1.4,590,784,1.75)])),
 (68.25,70.88,(20.4,1,[(0,540,800,1.15),(1.6,470,1000,1.7)])),
 (70.88,72.9,(24.1,1,[(0,590,860,1.5),(1.2,600,860,1.9)])),
 (72.9,75.8,(27.4,1,[(0,640,960,1.7),(1.8,640,985,2.1)]))]
FX = [(4.3,8.5,'hidden'),(26.0,27.55,'handsoff'),(80.6,82.26,'comment'),(84.5,86.6,'follow')]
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
for n in range(a, b):
    img = main.at(min(n, 2597))
    for s, e, name in FX:
        if f(s) <= n < f(e): img = fx[name].at(n - f(s))
    for s, e, d in SEGS:
        if f(s) <= n < f(e):
            top = min(0, max(-960, 960 * .56 - face(n / FPS))); y = int(round(-top)); src = img; img = np.zeros_like(src); img[SEAM:] = src[y:y + 960]
            if d != P:
                k = n - f(s); x, yy, z = cam(d[2], k / FPS); cl = lambda v, lo: min(0, max(lo, v))
                M = np.float32([[z, 0, cl(540 - x*z, 1080 - 1080*z)], [0, z, cl(SEAM/2 - yy*z, SEAM - 1920*z)]])
                img[:SEAM] = cv2.warpAffine(demo.at(int(f(d[0]) + k * d[1])), M, (1080, SEAM), flags=cv2.INTER_CUBIC)
            break
    ff.stdin.write(img.tobytes())
ff.stdin.close(); sys.exit(ff.wait())
