---
name: ref-blue-glass
description: Edit a talking-head reel in the "Blue Glass" reference style learned from @thegauravghai's "Claude for LinkedIn, 11 skills" reel and @joinnaveen's "3 ways to earn with Meta Muse" reel - top-half bright glassy UI cards rebuilt in code, speaker in the bottom half, full-face moments with a blue glow and a giant italic serif word, Figma-style selection boxes and named cursors. Use for list reels (N skills, N features, N ways to earn) chosen by style-picker, or when Kalyan says "LinkedIn style", "blue glass style", "Gaurav style" or "Muse style".
---

# Blue Glass (reference style)

References (studied 25 Dec 2026, look only, no footage reused):
- A: https://www.instagram.com/reel/DhVYmYJSZCf/ (thegauravghai, 59.7 s, 30 fps)
- B: https://www.instagram.com/reel/DhVLWYVsnt_/ (joinnaveen, 62.1 s, 25 fps); same visual system, with chapters.

## Layout (1080×1920)
- **Split (≈80% of runtime):** graphics y 0–960, speaker y 960–1920 (face video cropped to fill the bottom half, head near y 1150).
  Hard seam, no card, no rounded corners. Graphic area is always full-bleed.
- **Full-face word screens (4–6 per reel, 1–1.5 s each):** face full screen; bottom 45% washed with a blue glow
  (radial #1E4DFF → #5B8CFF → transparent, plus soft white bloom); small white Inter 700 kicker (≈40 px, e.g. "Save")
  above one huge **Instrument Serif italic** word (≈170–200 px, white): "this", "Mapped", "Three ways", "Affiliate machine",
  "Full setup", "Share this", "Comment LinkedIn". Use them on: save prompt, each section start (B), the payoff, the CTA.
- Hook (first 1.5 s): graphic on top with the title "Claude just *killed*" (Inter 900 + Instrument Serif italic) and the
  product word in a blue box with a red strike-through; two logo tiles (product + target app) above it.

## Graphics language (top half)
- Ground: white to very pale blue (#F5F8FF → #E6EEFF) with a soft blue bloom in one corner; occasionally a deep blue (#1638C9 → #0B1E7A) panel for contrast beats (folder tree, phone).
- Rebuilt app UI, big and slightly tilted (rotateX/Y 6–12°, perspective 1600): profile pages, post composer, calendar, toggles list,
  comment box, a "guide" card. Content is our own example text, never a real person's profile.
- **File-tree screen:** "linkedin *system*" title, folders (blue folder icon) with files; the active group gets a blue **Figma selection
  box with square corner handles**, and an orange **named cursor** ("CLAUDE" pill, #E8663D) points at it.
- **Step tag:** small blue chip at the bottom of the graphic, "01 Post *writer*" (Inter 700 + Instrument Serif italic), with selection handles.
  Variant B uses a chapter chip instead: "🔗 02 / Affiliate Machine" (white chip, blue text, 30 px) for every graphic in that chapter.
- Highlights inside cards: lime marker #D7FF3A on key lines, lavender #CFC8FF on other phrases; green check chips ("✓ Strong hook");
  the final "Live" stamp is lime with a lime glow ring.
- Phone beats: CSS iPhone (status bar 9:41, Dynamic Island) on deep blue, held by a hand photo or floating; list rows with avatars and check circles.
- Variant B extras: app-icon squircles (wallet green, store blue, box blue, YouTube red) joined by dashed lines; toggles (iOS green);
  "Buy now"/"Post"/"Paid" big rounded blue/green buttons with a cursor tag ("YOU", "BUYER", "MUSE", "CLAUDE"); graph line rising;
  a fan of thumbnails; final network diagram joining all the icons.
- 3D: the only 3D is a 3D-looking logo/file icon ("SKILL" document with the Claude mark) popping and multiplying into a grid. Build it as layered CSS (thick card, gradient edge, shadow), not a 3D model.

## Captions
- A: white rectangular box (no radius), black Inter 800 ≈ 48 px, 2–3 words, the **spoken word on a blue (#2F5BFF) box with white text**; sits on the seam (centre y ≈ 960).
- B: ALL CAPS Inter 700 ≈ 40 px in a translucent dark-grey box, on the seam. Pick A for English reels, B when the line is Telugu-English.
- On full-face word screens the caption is replaced by the kicker + serif word.

## Motion and transitions
- The top graphic changes every **0.8–1.5 s** (≈ 45 changes per minute). Inside a beat: cards slide up 40 px + fade, text types, lines highlight left→right, cursor glides (ease-in-out 0.4 s) and clicks.
- Between graphics: **horizontal motion-blur whip** (translateX 600 px + 24 px directional blur, 6 frames) or a zoom-blur push; between split and full-face: 4-frame crossfade with the blue glow blooming in.
- Camera on graphics: slow push-in 3–5% per beat.

## Sound
Music bed low (soft upbeat lo-fi). Short soft whoosh on whips, tiny clicks on cursor clicks, pop on chips, a brighter "ding" on the "Live"/"Paid" moments. Nothing on most caption changes.

## CTA
Full-face "Comment *KEYWORD*" glow screen, then a guide card: "KEYWORD" lime pill above a white card "Claude × Product guide · Complete setup, step by step" whose counter runs 0 → N prompts with N small file icons filling a row. End with "Share this" glow screen. Send to aiwithkalyan.com in the guide card's subtitle.
