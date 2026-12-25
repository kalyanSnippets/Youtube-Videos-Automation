---
name: feature-demo
description: Edit a talking-head reel in the "Feature Demo" house style (approved on the "3 new Claude features" reel, R35 v2, 22 Dec 2026). The reel cuts hard between full-screen face (about 25–30% of the runtime) and full-screen animated UI demos synced word by word (cursor clicks, typing, toggles, key presses). It opens with a mystery-card hook that reveals nothing up front, shows a progress pill that hides upcoming feature names, and keeps honest labels on screen (plan chips, official feature names, "demo recreation" tags). Use when the user types /feature-demo, says "feature demo style", "same style as the Claude features reel", "R35 style", or wants an "X new features" or tool how-to reel with real demos.
---
> Since 25 Dec 2026: run the `style-picker` skill first. This house style is one option among the ref-* styles, not the default for every reel.


# Feature Demo: AI with Kalyan house style

**Reference build:** `reels/src/R35.tsx` (composition `Reel35-ClaudeFeatures`, v2, approved 22 Dec 2026).
- Copy it to `reels/src/R<n>.tsx`.
- Keep the demo kit: `useT`, `ap`, `lin`, `eio`, `typed`, `Caret`, `Cursor`, `Tap`, `Toggle`, `Win`, `Title`, `Chip`, `Plan`, `DemoTag`, `Logo`, `MCard`, `Unlock`, `ChapterBar`, `Phone`, `KeyRow`, `QWPill`, `Wave`.
- Keep the shared look from the Cream Pop-out base: Stage, MacBar, Serif, Pill, Row, Mascot, Burst, Captions, CommentBox, Outro.
- Rewrite only the demo components, `CH` (chapters), `SEGS` and the `sfx` list.

Kalyan is not technical: keep replies short, do the work, and never ask him to run commands.

## 0. Before editing (always)
1. Find the upload in the Drive uploads folder and download it.
2. Ask (AskUserQuestion) only what changes the edit:
   - target length
   - comment keyword
   - which features or steps to demo
   - whether he has screen recordings to use
3. Present the plan (segment list with the face and demo moments) and get approval before building.

## 1. A-roll, face, cut-out
Same as the cream-popout skill, steps 1–2. The scripts are in `.claude/skills/cream-popout/scripts/`:
- `chunks.py` to find the best takes
- `cut3.py` with a `keep.json` (use speed 1.15–1.22 to hit the target length)
- the sync fix: `aresample=async=1:first_pts=0`, then remux
- `face.py`, `beauty.py`, `matte.py`

**Word timings:** run `whisper.py` on a **16 kHz mono** copy of the cut audio (`ffmpeg -ac 1 -ar 16000`). On the 48 kHz file, or while the file is still being written, Whisper returns garbage.
- Write the result to `reels/public/r/r<n>_words.json` as `{duration, words:[{w,s,e}], timeline:[]}`.
- Fix names and mishearings (for example "peak" → "speak", ".ai" joined to "claude.ai").

Tell the user about every line you cut. Never change the story silently.

## 2. Fixed rules (do not change without the user asking)
1. **Mystery-card hook.** Never reveal the features at the start.
   - After the face hook, show N locked dark cards ("01 ?", "02 ?"…). The best or free one glows with a chip ("🏆 best one · FREE").
   - Each card flips open (`Unlock`, a 3D flip, then a burst) only when he starts that feature.
   - The top `ChapterBar` shows "🔒 ???" for features not yet reached, a progress fill on the current one, and ✓ on finished ones.
2. **Hard switches, face about 25–30%.**
   - Full-screen face only for: the hook, 1–2 short reactions mid-way (for example "first come, first served", or the intro of the last or best feature), and the comment CTA.
   - Every other moment is a full-screen demo on the cream Stage. There is no split card and no face bubble.
   - On face shots, keep text above the head (y < ~520).
3. **Word-synced actions.** Every action he says happens on screen at that word, using `t` in absolute reel seconds from the word timings:
   - "click on your name" → the cursor arrives just before and clicks on "click"
   - "type…" → `typed()` runs across the spoken span
   - "turn on the toggle" → `Toggle` flips on "toggle", with a burst
   - "hold the key" → `KeyRow` key goes down
   - "speak" → the "Listening…" waveform pill
   - "Gmail, Slack, Notion…" → the window switches to each app with its real logo
   - A big italic `Title` at the top changes with each step ("① bottom-left → your name", "② …").
4. **Honest labels.**
   - Plan chip (`Plan`): "needs Pro · Max · Ultra" or "✓ works on the FREE plan", only from the official help page.
   - Show the official feature name when he uses a casual one (for example "official name: 'Quick write'").
   - Put a `DemoTag` under every recreated screen: "demo recreation · steps from the <Company> Help Center".
   - Credit real images: "Image: <source> (official example)".

## 3. Demos: what to show
- **Real first:** search the product's changelog, launch post and help pages for official images or videos (Playwright: list `img`, `video` and `source` on the page) and use them with a credit.
- **When real screens can't be recorded** (no login, no public footage): rebuild the UI in code.
  - Desktop/web: `Win` (Mac window) with a sidebar, menus, modals and settings pages.
  - Mobile: `Phone` with its app, home screen, Edit and Add Widget sheet.
  - Keyboard: `KeyRow`.
  - Follow the official help-page steps **exactly** (menu names, order, toggle names). Never invent options or steps the page doesn't state.
  - Use generic placeholder content ("Your Name", "@your-username"), never a real person's account.
- If he gives screen recordings, cut those in instead of the recreations, still word-synced.
- Verify every claim (plans, platforms, steps, the official name) on the official help page the same day. Log sources in `reels/demo/ASSETS.md`.

## 4. Look and layout
**Palette** (from Cream Pop-out):
- canvas `#F1EDE5` with a dot grid
- ink `#16181D`
- terracotta `#D9693F`, mint `#16A974`, gold `#E9B949`, red `#E5484D` (problems only)
- recreated app UI: `#FAF9F5` background, `#F0EEE6` sidebar

**Type:** Playfair Display 800 italic for titles (key word in terracotta); Inter for UI and labels; JetBrains Mono for numbers and window titles.

**Demo screen layout (1080×1920):**
- ChapterBar at y 18
- Title at y ~92, with the Plan chip at ~196 below it
- main window at y ~200–330, about 1200 px tall, or the phone at x 245, y 150, w 590, h 1260 with its step title at y 1440
- DemoTag at ~1548
- captions in a black pill at y 1700

**Cursor:** a white arrow with a click ripple. **Phone taps:** a `Tap` ring; a long-press fills the ring.

**Motion:** something changes every 1–2 s. Cards and windows pop in with a back-ease, menus scale in from their anchor, and settings pages scroll with an ease-in-out.

## 5. Sound
- Soft music bed (`music.py`, base 0.07).
- Click on every cursor click or tap, typing on every typing span, pop on chips and cards, swish on screen changes, an 8-bit coin on each card unlock, a ding on toggles and results.
- Sounds sit under the voice and never land on a key word.

## 6. Render and review
- Register the composition in `Root.tsx`. Bundle once, then render stills at every step (`--scale=0.4`) and check them on a contact sheet:
  - nothing cut off
  - text not over the face
  - cursor on the right target
  - labels readable
- Render with `--concurrency=3 --crf=18`. Loudnorm to I=-14, TP=-1.5.
- Sync check: FFT correlation against the a-roll (≈0.04 s is normal).
- Commit code plus words/face JSON only (never media). Send the video and wait for APPROVE or IMPROVE.
- After approval, write the setup-guide PDF (`reels/guides/<name>.html` → `node topdf.cjs`) and `UPLOAD_R<n>.md`. The Instagram and YouTube text sends viewers to aiwithkalyan.com and uses the comment keyword.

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
