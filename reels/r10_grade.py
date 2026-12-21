"""Relight the A-roll for Reel 10: darkens and tints the room behind Kalyan so he stands out. His face and body only get a light colour grade.
Run with the effects skill's venv. Usage: r10_grade.py in.mp4 words.json first last out.mp4"""
import sys, json, subprocess, cv2, numpy as np, mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions
src, wj, a, b, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
cuts = {round(p['start'] * 30) for p in json.load(open(wj))['timeline']}
cv2.setNumThreads(1); W, H = 1080, 1920; w, h = 270, 480
seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path='../.claude/skills/effects/models/selfie_segmenter.tflite'), running_mode=vision.RunningMode.IMAGE, output_confidence_masks=True, output_category_mask=False))
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); xx /= w; yy /= h
glow = lambda cx, cy, r: np.exp(-(((xx - cx) * .8) ** 2 + (yy - cy) ** 2) / r ** 2)[..., None]
# BGR light on the back wall: violet from the left, a little blue from the right
light = glow(.12, .42, .30) * np.float32([118, 34, 74]) + glow(.98, .25, .26) * np.float32([90, 52, 24])
light = cv2.resize(light, (W, H)); vig = cv2.resize(1 - .35 * np.clip(np.hypot((xx - .5) * 1.1, yy - .5) - .35, 0, 1), (W, H))[..., None]
ramp = np.arange(256) / 255.; curve = np.clip(ramp + .055 * np.sin(2 * np.pi * (ramp - .5)) , 0, 1); lut = (curve * 255).astype(np.uint8)
c = cv2.VideoCapture(src); c.set(1, a); m = None
ff = subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-vf','scale=out_color_matrix=bt709','-c:v','libx264','-threads','2','-preset','veryfast','-crf','14','-g','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',out], stdin=subprocess.PIPE)
for n in range(a, b):
    ok, f = c.read()
    if not ok: break
    s = cv2.cvtColor(cv2.resize(f, (w * 2, h * 2), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
    r = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=s)).confidence_masks[-1].numpy_view().squeeze()
    r = cv2.resize(r, (w, h)).astype(np.float32)
    m = r if m is None or n in cuts else .65 * r + .35 * m
    g = cv2.cvtColor(cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    k = (17, 17); mi, mp_ = cv2.blur(g, k), cv2.blur(m, k)   # guided filter: mask edge follows hair and shoulders
    A = (cv2.blur(g * m, k) - mi * mp_) / (cv2.blur(g * g, k) - mi * mi + 1e-3); B = mp_ - A * mi
    q = cv2.resize(cv2.blur(A, k), (W, H)) * (cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255) + cv2.resize(cv2.blur(B, k), (W, H))
    q = np.clip((q - .42) / .5, 0, 1)[..., None]
    fg = cv2.LUT(f, lut).astype(np.float32); fg = fg + (fg - fg.mean(2, keepdims=True)) * .08
    lum = f.astype(np.float32).mean(2, keepdims=True); bg = (f * .45 + lum * .55) * np.float32([.40, .33, .34]) + light * (lum / 255)
    o = (fg * q + bg * (1 - q)) * vig
    ff.stdin.write(np.clip(o, 0, 255).astype(np.uint8).tobytes())
ff.stdin.close(); sys.exit(ff.wait())
