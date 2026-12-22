# Reel 10: Persistent Mode in Codex, edit notes

**Sources (Drive folder "reels" share):** A-roll `Teleprompter-2026-20-12_16-20-43.mp4` (id 1FeAHajKyCjD0azkDQC7NZuUqM5lB2aD5), app footage `IMG_2287.MOV` (id 1JIe5PmymQ4qp08VAWVG1YjrMOW-vUcT-).
**Transcription:** ElevenLabs scribe_v2. **Cut:** 4:22 to 0:87, one take per line (`edl.json`, source seconds). "So hey guys" removed so the reel opens on the news.
**Look:** Dark Tech Keynote (Lemo-Opuscar), one violet accent. Amber only for the usage warning. Runner-ups: CRT ASCII Terminal, Data Storytelling.
**Build:** `reels/src/R10.tsx` (graphics), `reels/r10_plate.py` (footage), `reels/fx_r10.sh` (effects clips), `reels/render_r10.sh` (render).

**Version 3 (current):** Kalyan asked to go back to the version 1 look and change only: tighter pauses (87.1s to 84.7s, every line kept), app footage full screen from the reach for the phone (0:49.5) to "You're done" (1:13.5), and real logos and assets. The version 2 relit room and new captions were rejected (commit 0119299 has them).
**Real assets (`reels/public/r/r10_assets/`):** OpenAI and Codex marks from npm `@lobehub/icons-static-svg` 1.107.0 (MIT files; the marks are OpenAI trademarks, used to name the product). `picker.mp4` is OpenAI's own animation from https://learn.chatgpt.com/images/codex/persistent-mode/persistent-mode.webp (crop 1080x320 at y=76, 30 fps). `docs.png` is a screenshot of https://learn.chatgpt.com/docs/long-running-work. The clip and screenshot are OpenAI's material shown as commentary with the source on screen for the docs; they are not committed.
**App shots:** `reels/public/r/r10_shots.json` is read by both the graphics and the footage script.
**Rebuild order:** cut.py, build.py, face.py, fx_r10.sh, render_r10.sh.
**App footage tone map (HLG to BT.709):** `scale=1080:1920,zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,eq=contrast=1.12:saturation=1.1,unsharp=5:5:0.6`

| Time | Beat | On screen |
|---|---|---|
| 0:00 | Hook | OpenAI logo, GPT-6.3 Astra title |
| 0:04 | Curiosity | HIDDEN behind head, Codex logo |
| 0:08 | Name it | Infinity loop, OpenAI's real picker switching to Persistent |
| 0:17 | Pain | "keep going" prompts pile up, counter |
| 0:25 | Relief | HANDS-OFF behind head |
| 0:27 | What it does | One prompt, real docs text highlighted, plan/build/test/improve |
| 0:34 | Proof | OpenAI eval: 67.3% max effort vs 78.5% persistent |
| 0:40 | Trust | Test it on your work first |
| 0:50 | How-to | Full-screen app footage, 5 steps |
| 1:02 | Warning | Real settings text highlighted, usage gauge |
| 1:14 | Who it is for | Big coding tasks, long projects |
| 1:18 | CTA | Comment box, follow button |

**Fact check (2026-12-21):** steps and usage warning match learn.chatgpt.com/docs/long-running-work and Kalyan's footage. The numbers are from openai.com/index/introducing-gpt-6-3-astra: internal evaluation, difficult math research problems, up to 24h per problem, compared with max effort only. The spoken line "than any other options" is broader than that source.

**Status:** Kalyan approved version 3 on 2026-12-21.
**Cover (`cover/`):** HIDDEN behind the head, Codex and infinity tiles, CODEX MODE tag; key parts sit inside the 3:4 profile-grid crop. Kalyan asked for a different face on 2026-12-22; three real frames are in `cover/options.json` (A smile, B shocked, C wide eyes), background removed, face not redrawn. Kalyan picked B (shocked) on 2026-12-22. Rebuild: `cutout.py frame.png portrait_B.png B`, then `node render.js B out.png`. Font: Anton (OFL-1.1, npm @fontsource/anton).
