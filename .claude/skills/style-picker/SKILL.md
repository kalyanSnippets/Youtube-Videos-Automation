---
name: style-picker
description: Pick the right editing style for a new AI with Kalyan raw take by reading what the video is about, then edit in that style. Also the procedure for studying a new reference reel from another creator and saving its look as a new ref-* skill. Use before every new reel edit, and whenever Kalyan shares reference reel links and asks to "learn", "match", "analyse" or "save the style".
---

# Style picker (read first for every new reel)

Kalyan's rule (25 Dec 2026): stop using one look for everything. For each new take, read the content, choose the
style that fits it best from the library below, tell him which one and why in one line, then plan and edit.
Answering his edit questions still comes first (AskUserQuestion), and the style is one of the questions,
with the recommended style first.

## 1. Read the take
Transcribe (`cream-popout/scripts/chunks.py`), then note: topic, the shape of the script (one tool, N items,
steps, before/after, money ways, a story), whether there is real UI to show, and the emotion (hype, calm, proof).

## 2. Choose
| Content shape | Style skill | Why |
|---|---|---|
| A list of N skills/features/tools inside one product; career or productivity; "Claude just killed X" | `ref-blue-glass` (variant A: LinkedIn) | Every item becomes a rebuilt UI card; blue glow word screens keep the energy |
| "N ways to earn / N workflows" with a section per way, many apps and logos | `ref-blue-glass` (variant B: chapters) | Section chip "01 / Name" per way, app-icon tiles, cursor tags, toggles |
| Design quality, websites, "AI slop vs premium", before/after, showcasing outputs | `ref-dark-showcase` | Pure black lets real screens and visuals glow; numbered skill list |
| A step-by-step creative workflow (3D, video generation, design pipeline), calm and credible | `ref-editorial-steps` | Serif step titles over the face, cream grid paper cutaways, callout labels |
| "N skills/tools you need", with vs without, video editing or creative tools; high energy, few real screens to show | `ref-amber-viewfinder` | Viewfinder hook with a giant word behind the head; every claim is acted out in a glowing amber panel |
| A business story or idea with little UI (agents doing work, leads, automation for owners) | `ref-illustrated-story` | Illustrated cream band on top tells the story where there are no screens |
| One open-source repo / GitHub tool | `cream-popout`, `canvas-board` or `feature-demo` (house styles) | Still approved, still fine for repos |

If two fit, pick the one he has used least recently, so the feed stays varied. Never mix two styles in one reel.

## 3. Rules that apply to every ref style
- Copy the **look and the type of asset**, never the creator's footage, music, characters, wording or logo of their own brand.
  Rebuild every UI card in code; record real product pages ourselves; use official brand logos only to name the product.
- No AI video clips in these styles (Kalyan, 25 Dec). AI stills only if he approves credits.
- Facts only from the product's own pages; numbers on screen must be real.
- Loudness: the references all sit at about −14 LUFS. Reels go out at −14 LUFS, true peak ≤ −1.5 dBTP, when one of these styles is used.
- Asset sources (all free, record each in `reels/demo/ASSETS.md`):
  - Brand logos: Simple Icons (CC0 SVG) or the company's press kit; svgl.app. Claude/Anthropic: use the official mark only to name the product.
  - UI icons: Lucide or Phosphor (MIT). 3D emoji: Microsoft Fluent Emoji (MIT).
  - App-icon tiles: CSS squircle (radius 22%) with a two-stop gradient and a white Lucide glyph.
  - Fonts (Google Fonts, OFL): Inter, Instrument Serif (italic display words), Newsreader (editorial serif), JetBrains Mono.
  - Phone and browser frames: draw in CSS (no stock mockups needed). Hands holding phones: free Pexels photo with licence noted, or skip.
  - Illustrations: Open Peeps (CC0), unDraw (unDraw licence, free commercial), or our own SVG; never another creator's drawings.
  - Real sites and apps: record with Playwright ourselves (`cream-popout/scripts/rec_github.cjs` pattern).
- Build in Remotion (reuse R34/R35/R36 parts) or HyperFrames (check `hyperframes-registry` for a block before hand-building).
  Sound pass with the `sound-effects` skill.

## 4. Learning a new reference reel (when Kalyan sends links)
1. `yt-dlp -o "$S/refs/<id>.%(ext)s" https://www.instagram.com/reel/<id>/` (on HTTP 429 wait a few minutes and use the `/p/<id>/` URL).
   Reference files stay in the scratchpad: never commit other creators' media or frames.
2. Measure: `ffprobe` (size, fps, length); 1 fps frames → labelled contact sheets (8×4 of 216×384); a few full-size frames at key beats;
   scene cuts (`select='gt(scene,0.22)'`); `whisper.py` for the script and caption timing; `ebur128` for loudness.
3. Write down: layout split (% of height for graphics vs face), backgrounds, palette, fonts and sizes, caption style and position,
   how often the picture changes, transitions, every kind of asset and where we would get it free, face vs graphics share,
   hook and CTA design, sound.
4. Save as `.claude/skills/ref-<look-name>/SKILL.md` using the same headings as the existing ref-* skills, add a row to the table above,
   and credit the reference (creator handle + link) in the skill. Commit and push.

## 5. Music (from 25 Dec 2026)
- Bed music comes from the CC0 library: `reels/music/LIBRARY.md` (shortlist per style) and `reels/music/cc0_library.json` (99 tracks, tempo, energy, vocals flag).
  Audio is on Drive in "CC0 Music Library"; download the chosen track into `reels/public/r/r<n>_music.mp3` (gitignored). Instrumental only under the voice.
- The old synthesised bed (`cream-popout/scripts/music.py`) is the fallback only.
- With every finished reel also deliver a **voice-only copy** (same video, music muted, voice and sound effects kept, −16 LUFS) so Kalyan
  can add a trending Instagram sound in the app at low volume. Name it `<reel>_VOICE_ONLY_for_Instagram.mp4`.
- In the upload package suggest 3 Instagram in-app sounds (English, Hindi, Telugu) that fit the mood. Trending songs are only added inside
  Instagram or YouTube's own music picker, never baked into our file.
