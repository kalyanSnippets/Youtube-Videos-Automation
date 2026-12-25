---
name: cream-popout
description: Edit a talking-head reel in the "Cream Pop-out" house style (approved on the Headroom reel): warm cream canvas, speaker in a rounded bottom card with the head popping out over the graphics, big italic serif keywords, Mac-style terminal cards, a pixel miner-robot mascot, bold white word captions, soft UI pops. Use when the user types /cream-popout, says "cream pop-out style", "Headroom style", "Nick style", "same style as the Headroom reel", or asks to edit a new upload in that style.
---
> Since 25 Dec 2026: run the `style-picker` skill first. This house style is one option among the ref-* styles, not the default for every reel.


# Cream Pop-out: AI with Kalyan house style

Reference build: `reels/src/R17.tsx` (Reel 17, Headroom, approved 2026-11-28). Copy it to `reels/src/R<n>.tsx`, keep the shared pieces
(Stage, Card, MacBar, Serif, Pill, Row, Mascot, Burst, SplitShot, Captions) and rewrite only the beats and the SEGS list for the new script.

The user is not technical: keep replies short, do the work, never ask them to run commands.

## 0. Before editing (always)
1. Find the newest upload(s) in the Drive uploads folder (often two takes of one script). Download with
   `curl -L "https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t"`.
2. Ask the questions that change the edit (AskUserQuestion): target length (default ~50 s), keyword for the comment CTA,
   what the top-half content shows (real repo/site recording + built graphics is the default), where full-screen face is wanted
   (default: opening line, one short reaction mid-way, the comment CTA only). Then build. No other style options are needed:
   the style is fixed.

## 1. A-roll (best takes, no repeats, no pauses)
- `scripts/chunks.py take.wav` transcribes every speech chunk on its own. Full-file Whisper hides retakes, so always read the chunks.
- Pick the best line of each sentence from either take; `keep.json` = `{"speed":1.12,"zoom":1.0,"xfade":4,"srcs":{"a":"a.mp4","b":"b.mp4"},"keep":[["a",start,end],...]}`.
  Split a line where there is a pause (e.g. after "Claude Code,") so the gap is removed.
- `scripts/cut3.py a.mp4 keep.json aroll_raw.mp4 pieces.json`, then check: `chunks.py` again (no repeats, no "you, you", no "Okay,"),
  and `ffmpeg -af silencedetect=n=-35dB:d=0.18` (no pause over ~0.25 s).
- `scripts/whisper.py aroll.wav` for word timings → `reels/public/r/r<n>_words.json` as `{duration, words:[{w,s,e}], timeline:[]}`;
  fix names (Claude, product name, the CTA keyword in capitals).

## 2. Face and cut-out
- `scripts/face.py aroll_raw.mp4 face.json` (face track, also used to place the card).
- `scripts/beauty.py aroll_raw.mp4 face.json aroll.mp4`: skin-only clean-up (smoothing, less redness, slight lift); glasses/eyes/hair stay sharp.
- `scripts/matte.py aroll.mp4 matte.webm 0.5`: person cut-out with alpha (VP9) for the head pop-out.
- Effects skill on `aroll.mp4` for the CTA only: `{"fx":"comment-box","start":<"comment">,"end":<end of CTA line>,"text":"<KEYWORD>"}` → `r<n>fx_aroll.mp4`.

## 3. The look (do not change without the user asking)
- Canvas `#F1EDE5` with a faint dot grid; ink `#16181D`; accents terracotta `#D9693F`, mint `#16A974`, red `#E5484D` (problems only), gold `#E9B949`.
- **Split layout (most of the reel):** graphics in the top ~1000 px; speaker in a rounded card (x40 y1010 w1000 h870, radius 48, soft shadow).
  Card placement follows the face track so the top of the head rises ~170 px above the card edge; the cut-out video is layered on top and
  clipped above the card edge = the head pop-out. Keep the centre-bottom of the top area (x 300–780, y 800–1010) free: the head is there.
- **Full-screen face:** only the opening line, one short reaction mid-way ("there actually is 👀"), and the comment CTA (comment box).
- **Full cream graphic screens** (voice over, no face) for the big moments: a meter/stat, the real repo window with a star counter, the proof/number screen.
- **Type:** big italic serif keywords (Playfair Display 800 italic) — one or two words per beat, key word in terracotta; UI/labels in Inter / JetBrains Mono.
- **Cards:** white rounded cards with soft shadows; dark Mac-style terminal windows (traffic-light dots) for code/logs.
- **Mascot:** the original pixel miner robot (gold hard hat, mint visor) with a prop per beat: pick, glass, broom, key, star. Never copy another creator's mascot.
- **Motion:** something changes every 1–2 s — typing terminals, counters/odometers, bars filling, particle bursts (Burst), blocks flowing through a diagram,
  a scanning lens, a tap on a follow button. Cards pop in with a small back-ease; layout changes have a 5-frame fade + slight scale.
- **Captions:** 3-word chunks, Inter 900 68 px, white with a soft dark shadow over the chest (split y≈1640, full face y≈1450); a black pill on full graphic screens;
  key words in gold. Hidden while the comment box is up and during the end card.
- **Sound:** soft music bed (`scripts/music.py out.wav <seconds> 88`, base volume 0.07), gentle pops/clicks/whooshes on entrances, 8-bit coin for counters. No loud whooshes.
- **End card (2.8 s, fades out):** "⛏ GITHUB GOLDMINE" pill, serif product name, "💬 comment KEYWORD", "📘 full setup guide · aiwithkalyan.com", mascot. Never use episode numbers.

## 4. Facts and footage
- Record the real page: `REPO_URL=<url> node scripts/rec_github.cjs <name> <y0> <y1> <hold> <secs>` (real-time screencast, 1920x1200), convert with ffmpeg,
  put in `reels/public/b/r<n>/`. Read stars, licence and any numbers from the page the same day; only show numbers the project itself states, and say where they come from.

## 5. Render and review
- Register in `reels/src/Root.tsx`; bundle once (`npx remotion bundle src/index.ts --out-dir <dir>`) and render stills from the bundle (parallel `remotion still` without a bundle fills the disk).
- Check stills at every beat: nothing covers the face, nothing cut off, captions readable. Render with `--concurrency=3 --crf=18`; target about −16 LUFS.
- Send the video, wait for APPROVE / IMPROVE. After approval: cover (`VThumb<n>`), upload package (send viewers to aiwithkalyan.com), setup-guide PDF (`reels/guides/`).

## 6. Premium layer (approved 2026-11-28, revised; apply on every reel)
The cream pop-out look stays; this adds AI-generated clips and a little stock B-roll on top.
- **Credit budget: 50–60 Higgsfield credits per reel, never more.** Quote every clip with `estimate_video_cost` first and keep a running total.
  Prices seen 2026-11-28 (9:16, no audio): `seedance_2_5` 720p 4 s = 28, 5 s = 35; 480p 4 s = 12; `magi_2` 1080p 4 s = 10 (cheaper, slower).
  A typical reel: one hero clip on seedance_2_5 (28–35) + one or two support clips on magi_2 (10 each) = 48–55.
- **Hero AI clip goes on the "tokens/money/time wasted" line** (the problem moment), not the opening: e.g. a cute original clay creature with a little
  computer-screen face greedily hugging/eating gold token coins. 1.5–2 s full screen with a pill tag ("🪙 your tokens"), impact + coin sounds.
- **Support AI clips replace or punch up a motion-graphics beat** (e.g. "compressing" → a clay machine swallowing paper logs and popping out a tiny glowing cube),
  1.2–1.5 s full screen with a pill tag. Same look every time: warm cream background, soft studio light, clay stop-motion, no people, no text, no logos,
  never a real brand's mascot (e.g. not Anthropic's Claude Code character — make an original stand-in). `generate_audio: false`; we add our own sound.
- Generate once per clip; no retries without asking. Log each clip (model, credits, date) in `reels/demo/ASSETS.md`.
- **Stock "meme moments": only 1–2 per reel** (no movie or TV clips, ever), 0.8–1.2 s, from free licensed stock (Mixkit/Pexels), on the funniest line
  (e.g. "wait… someone actually built this?" → people gasping at a laptop). Wide clips: show the whole frame across the screen over a blurred copy of itself;
  add a red hand-drawn arrow or circle when it helps. Log source URL + licence in `reels/demo/ASSETS.md`.
- **Rhythm and motion graphics:** something new every 1–2 s; counters, meters, bursts, flowing blocks, scanning lens, follow-button tap; a sound on every movement.

## Approved reels go to Drive (rule from 22 Dec 2026, updated: one folder per reel)
- Once the user APPROVES a reel, without being asked, make a folder inside **"Approved reels"** (the channel's own Google
  account, folder `1Ox50hy4yJktRw0wfYDrRuBzNUNC86we4`) named `R<n> · <Topic>` (e.g. `R35 · Claude Features`) holding exactly 3 files:
  1. the final MP4, e.g. `R35_ClaudeFeatures_v2.mp4`
  2. the setup-guide PDF, e.g. `R35_ClaudeFeatures_setup_guide.pdf`
  3. the upload package as a **Google Doc**, e.g. `R35_ClaudeFeatures_upload_package`
     (`md_to_doc_html.py UPLOAD_R<n>.md pkg.html`, then upload it with `--doc`)
- Commands (uploader v2, the user's own Apps Script; link + key only in `$S/drive_up.env`, never in git):
  `set -a; . $S/drive_up.env; set +a; U=.claude/skills/cream-popout/scripts/drive_up.py`
  `python3 -I $U --mkdir "R35 · Claude Features"` → folder id;
  `python3 -I $U <file> <name> --folder <id>` (add `--doc` for the package); `--list` to check.
  If `drive_up.env` is gone (new session), ask the user to paste the uploader link; the key is the `var KEY` line in their Code.gs.
- Every upload must end with `DONE fileId ...`; check with `--list`, then tell the user the folder link.
- Do not use the Google Drive connector for this: it is signed in to a different account and capped at about 7 MB.

## Upload package must be keyword-led and viral (rule from 22 Dec 2026)
- Before writing titles, run vidIQ keyword research on the topic; put the table (keyword, overall score, monthly searches,
  competition) in the package.
- Every YouTube title starts with a high-scoring keyword, has a curiosity gap, and stays under 60 characters. Give 5, best first,
  and score them with vidIQ title scoring when credits allow; say so when they don't.
- The first 2 lines of the description carry the top keywords; tags go highest score first, under 500 characters; hashtags lead
  with the top keyword. Keep every claim true to the verified facts.
