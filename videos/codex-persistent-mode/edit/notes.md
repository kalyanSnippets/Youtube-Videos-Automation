# Reel 10: Persistent Mode in Codex, edit notes

**Sources (Drive folder "reels" share):** A-roll `Teleprompter-2026-20-12_16-20-43.mp4` (id 1FeAHajKyCjD0azkDQC7NZuUqM5lB2aD5), app footage `IMG_2287.MOV` (id 1JIe5PmymQ4qp08VAWVG1YjrMOW-vUcT-).
**Transcription:** ElevenLabs scribe_v2. **Cut:** 4:22 to 0:87, one take per line (`edl.json`, source seconds). "So hey guys" removed so the reel opens on the news.
**Look:** Dark Tech Keynote (Lemo-Opuscar), one violet accent. Amber only for the usage warning. Runner-ups: CRT ASCII Terminal, Data Storytelling.
**Build:** `reels/src/R10.tsx` (graphics), `reels/r10_plate.py` (footage), `reels/fx_r10.sh` (effects clips), `reels/render_r10.sh` (render).

**Version 2 (Kalyan's feedback):** pauses tightened (87.1s to 84.7s, every line kept); app footage full screen from the reach for the phone (0:49.5) to "You're done" (1:13.5); room relit violet and darkened (`reels/r10_grade.py`, his face and body only get a light colour grade); panels fade into the room; tap rings and highlights on the real UI; new captions.
**App shots:** `reels/public/r/r10_shots.json` is read by both the graphics and the footage script.
**Rebuild order:** cut.py, build.py, face.py, r10_grade.py, fx_r10.sh, render_r10.sh.
**App footage tone map (HLG to BT.709):** `scale=1080:1920,zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,eq=contrast=1.12:saturation=1.1,unsharp=5:5:0.6`

| Time | Beat | On screen |
|---|---|---|
| 0:00 | Hook | GPT-6.3 Astra title |
| 0:04 | Curiosity | HIDDEN behind head |
| 0:08 | Name it | Infinity loop, Persistent Mode |
| 0:17 | Pain | "keep going" prompts pile up, counter |
| 0:25 | Relief | HANDS-OFF behind head |
| 0:27 | What it does | One prompt, loop runs plan, build, test, improve |
| 0:34 | Proof | OpenAI eval: 67.3% max effort vs 78.5% persistent |
| 0:40 | Trust | Test it on your work first |
| 0:50 | How-to | Full-screen app footage, 5 steps |
| 1:02 | Warning | Real settings text highlighted, usage gauge |
| 1:14 | Who it is for | Big coding tasks, long projects |
| 1:18 | CTA | Comment box, follow button |

**Fact check (2026-12-21):** steps and usage warning match learn.chatgpt.com/docs/long-running-work and Kalyan's footage. The numbers are from openai.com/index/introducing-gpt-6-3-astra: internal evaluation, difficult math research problems, up to 24h per problem, compared with max effort only. The spoken line "than any other options" is broader than that source.
