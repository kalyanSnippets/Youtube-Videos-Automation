# usage: cutsync.py src.MOV src48.wav keep.txt sil.txt out.mp4 [segs.json]
import sys, json, subprocess, numpy as np, wave
src, wav, keepf, silf, out = sys.argv[1:6]; segout = sys.argv[6] if len(sys.argv) > 6 else None
FPS = 30000/1001; SR = 48000
keep = [tuple(map(float, l.split())) for l in open(keepf) if l.strip() and not l.startswith('#')]
sil = [tuple(map(float, l.split())) for l in open(silf) if len(l.split()) == 2]
PRE, POST, MAXGAP, KEEPGAP = 0.07, 0.10, 0.30, 0.12
segs = []
for i, (a, b) in enumerate(keep):
    a2 = a - PRE; b2 = b + POST
    if i > 0: a2 = max(a2, (keep[i-1][1] + a) / 2 if keep[i-1][1] < a else a2)
    if i < len(keep) - 1 and keep[i+1][0] > b: b2 = min(b2, (b + keep[i+1][0]) / 2)
    parts = [[a2, b2]]
    for s, e in sil:   # remove internal pauses
        if e - s >= MAXGAP and s > a2 + 0.05 and e < b2 - 0.05:
            last = parts[-1]
            if s > last[0] and e < last[1]:
                parts[-1] = [last[0], s + KEEPGAP/2]; parts.append([e - KEEPGAP/2, last[1]])
    segs += parts
# frame align
fr = [(int(round(a*FPS)), int(round(b*FPS))) for a, b in segs]
fr = [(x, y) for x, y in fr if y > x]
# merge overlapping
m = []
for x, y in fr:
    if m and x <= m[-1][1]: m[-1] = (m[-1][0], max(m[-1][1], y))
    else: m.append((x, y))
fr = m
nfr = sum(y - x for x, y in fr)
print("segments", len(fr), "frames", nfr, "dur", nfr / FPS)
# audio
w = wave.open(wav); ch = w.getnchannels(); A = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, ch).astype(np.float32)
outA = []; cum = 0; pos = 0; F = int(0.008 * SR)
for x, y in fr:
    sa = int(round(x / FPS * SR)); cum += y - x; endpos = int(round(cum / FPS * SR)); n = endpos - pos; pos = endpos
    seg = A[sa:sa + n].copy()
    if len(seg) < n: seg = np.vstack([seg, np.zeros((n - len(seg), ch), np.float32)])
    r = np.linspace(0, 1, F)[:, None]; seg[:F] *= r; seg[-F:] *= r[::-1]
    outA.append(seg)
outA = np.vstack(outA)
wo = wave.open(out + ".wav", "wb"); wo.setnchannels(ch); wo.setsampwidth(2); wo.setframerate(SR); wo.writeframes(np.clip(outA, -32768, 32767).astype(np.int16).tobytes()); wo.close()
# video select
expr = "+".join(f"between(n,{x},{y-1})" for x, y in fr)
open(out + ".filter", "w").write(f"[0:v]fps=30000/1001,select='{expr}',setpts=N/(30000/1001)/TB,format=yuv420p[v]")
if segout: json.dump({"fps": FPS, "frames": fr}, open(segout, "w"))
cmd = ["ffmpeg", "-y", "-v", "error", "-stats", "-i", src, "-i", out + ".wav", "-filter_complex_script", out + ".filter", "-map", "[v]", "-map", "1:a",
       "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", "30000/1001", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out]
subprocess.run(cmd, check=True)
