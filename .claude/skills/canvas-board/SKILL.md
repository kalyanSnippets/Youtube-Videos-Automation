---
name: canvas-board
description: Edit a talking-head reel in the "Canvas Board" house style (approved on the Obscura remake, 11 Dec 2026): one big light dot-grid board with numbered stations, a virtual camera gliding between them along lines with flowing data dots, the speaker as a cut-out at the bottom, white word-pill captions above the head with a blue highlight, a pixel robot guide hopping between stations, stamps, counters, cursor clicks and a soft sound on every action. Use when the user types /canvas-board, says "canvas style", "board style", "Obscura canvas style", "same style as the Obscura remake", or asks for the reference-reel look with his face.
---
> Since 25 Dec 2026: run the `style-picker` skill first. This house style is one option among the ref-* styles, not the default for every reel.


# Canvas Board: AI with Kalyan house style

Reference build: `reels/src/R26b.tsx` (composition `Reel26b-ObscuraCanvas`, approved 2026-12-11). Copy it to `reels/src/R<n>b.tsx` (or `R<n>.tsx`),
keep the shared parts (palette, Card, Chip, Emo, LogoTile, Txt, Spinner, Stamp, Cursor, Count, Typed, Bar, MiniWin, Burst, Bot/Mascot,
Links, Zone, World + `cam()`, CutOut, Captions, Follow, Outro) and rewrite only: `ST` (stations), `KEYS` (camera), `LINKS`, the station
components `S1..S10`, `CTA` times and the `sfx` list.

The user is not technical: keep replies short, do the work, never ask them to run commands.

## 0. Before editing
Same as the cream-popout skill, steps 0–2: find the upload in the Drive uploads folder, ask the questions that change the edit,
cut the best takes, word timings (`r<n>_words.json`), face track (`r<n>_face.json`), beauty pass, matte (`r<n>_matte.webm`),
comment-box effect on the CTA only (`r<n>fx_aroll.mp4`). Then plan the stations (one per idea) and get the plan approved.

## 1. The look (do not change without the user asking)
- **Palette (light):** board `#F8F9FD` with a dot grid (`#D5DAE6`, 44 px); ink `#111827`; muted `#6B7280`; lines `#E4E7EF`.
  Blue `#2F6BFF` = info / live / highlight, green `#10B981` = done / good, orange `#FF5C38` = active / in progress, red `#EF4444` = problems only, gold `#F5B83D` = stars / "best part".
- **Cards:** white, radius 24, 1 px border, soft shadow `0 18px 40px rgba(17,24,39,.08)`. Pop in with a small back-ease. Dark Mac window only for code.
- **Type:** Inter only (800–900 for headings, 600–700 labels); JetBrains Mono for station tags, code, timers.
- **Logos:** real official logos in `LogoTile`; white SVG logos (GitHub, Rust) go on an ink tile (`bg={INK}`).
- **Emoji:** 3D Fluent emoji PNGs, a few per station, bobbing gently.

## 2. The map and camera
- One world (~3600 × 3600). Stations are zones of 1000 × 840 in a snake grid (3 per row, 1200 apart), each with a mono tag
  "01 · Name" (dark when reached, dashed when not). One station per idea, ~4–8 s each; repeat a station for a follow-up beat (e.g. "the problem").
- Dashed grey lines join the stations; when the story moves on, the line fills blue and white-ringed data dots travel along it.
- Camera = `translate + scale` of the world. Each move starts ~0.15 s before the word it lands on, lasts 0.6–0.7 s (ease in-out),
  flies out ~14% on long moves, and pushes in slowly (~2%) while holding. The board sits above the head: the camera centres on screen y 560.
- Ending: pull back over the whole map (scale ~0.285, 1.5 s) for the payoff line, with a big stamp over it (e.g. "WORTH TESTING").
- The pixel robot (his own design, from R17) sits bottom-left of the current station and hops in an arc to the next one with each move.

## 3. The speaker
- Cut-out at the bottom the whole time: matte scaled 0.66, top of hair locked at y 1090 using the face track, white 2–3 px outline + soft shadow,
  sides faded with a horizontal mask (0–13% and 87–100%) so the shoulders never show a hard edge.
- **Full-screen face only for the comment CTA** (comment box baked into `r<n>fx_aroll.mp4`), with a 0.2 s crossfade in and out.
- Follow beat after the CTA: board dimmed, white profile card (his photo, "AI with Kalyan", @ai_with_kalyan) with a cursor tapping Follow → "Following", heart.
- End card (2.8 s, fades out): product logo + name, "Comment KEYWORD" (orange pill), "Full setup guide · aiwithkalyan.com" (blue outline pill), robot.

## 4. Captions
- One white pill at y ~985 (just above the head), 3 words per chunk, Inter 900 52 px, ink text; the spoken word sits on a blue rounded highlight with white text;
  words not yet spoken at 25% opacity. Hidden during the CTA and the end card.

## 5. Motion and sound
- Something new every 1–2 s inside a station: typing search bars, counters (0 → value), bars filling, tiles filling a grid, a conveyor,
  data dots flying between cards, cables drawing between logos, a stamp slamming (scale 2.4 → 1), cursor click ripples, particle bursts.
- Sound: one soft family. Swish on every camera move (0.05), pop on card/chip entrances (0.04–0.06), click on cursor clicks, typing on typing,
  blip on counters, ding on reveals/connections, impact (0.05–0.07) on stamps. Music bed base 0.06 (0.11 on the end card).

## 6. Facts
- Only verified facts, with the source on screen: "our test" for our own runs, "reported by the developers" / "Source: README" for project claims,
  dates on star counts. Every screenshot shown must exist (check the folder; failed sites have no screenshot).

## 7. Render and review
- Bundle once with a minimal public dir; check stills at every station (nothing over the face, nothing cut off, logos visible on white).
- Render in chunks (`--concurrency=3 --crf=18 --gl=angle`), audio as a separate wav pass, then two-pass `loudnorm` (linear) with `alimiter`
  before (0.5) and after (0.83): target −16 LUFS, peaks ≤ −1.5 dBFS.
- Send the video, wait for APPROVE / IMPROVE. After approval: cover, upload package (send viewers to aiwithkalyan.com), setup-guide PDF in `reels/guides/`.
- Free: no AI-generation credits needed for this style unless the user asks.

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
