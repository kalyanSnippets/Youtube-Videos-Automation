---
name: ref-dark-showcase
description: Edit a talking-head reel in the "Dark Showcase" reference style learned from @tarakram.ai's "Premium websites with 3 skills" reel - pure black upper 60% where real screens and visuals glow, speaker below with a soft fade, small lowercase captions, numbered skill list, before/after reveals. Use when style-picker picks it (design quality, websites, before vs after, showcasing outputs) or when Kalyan says "dark showcase", "premium website style" or "Tarakram style".
---

# Dark Showcase (reference style)

Reference (studied 25 Dec 2026, look only): https://www.instagram.com/reel/DhUO55bzWzz/ (tarakram.ai, 83.7 s, 30 fps).

## Layout (1080×1920)
- Whole reel is split; the speaker never goes full screen. Graphics y 0–1150 on **pure black #000**, speaker y 1150–1920.
  The top of the face video fades into the black with a 120 px gradient (no hard seam, no card).
- Speaker video slightly dark and warm; graphics are the brightest thing on screen.

## Graphics language
- **Real screens are the hero:** browser windows (dark title bar with 3 dots, radius 14, 1 px #2A2A2A border) holding real recorded
  websites (record ourselves with Playwright; prefer award-site examples we can link, credit the URL small at bottom-right in #666, 20 px, "site.com").
- Before/after: the "boring" version first (we build a generic purple AI-made page), then the premium one full width; a tilted
  wall of 12 generic cards (rotateX 35°, rotateZ −20°) dims to 30% under a huge grey "AI slop" (Inter 800, 150 px, white 85%).
- **Numbered list screen:** "1 Designer / 2 Animator / 3 Library" in Inter 700 ≈ 80 px white, numbers in #777 regular, each row with a
  small thumbnail card on the right; rows add one at a time. Reused at the start, the middle and the end as the recap.
- **Section title:** tiny "Skill 1" (Inter 500, 30 px, #9A9A9A) over a huge "Designer" (Inter 800, ≈ 130 px, white), then a dark prompt bar
  (#1A1A1A, radius 18, product mark + prompt text) and the output window below it.
- Product moment: Claude-style mark (orange asterisk) centred over a dark rounded input "Build me a website" with typing text and a
  round send button; then a tree diagram (dashed lines, dashed square slots with "+" filling one by one).
- Brand panels: type specimen "Aa Aa" + palette dots, "✓ Desktop ✓ Phone" ticks; stacked browser cards fanning in 3D; a cursor pointer moving over a real hero.
- Text inside graphics is white or grey only; colour comes from the screenshots.

## Captions
Lowercase sentence fragments, Inter 600 ≈ 44 px, white, no box, centred at y ≈ 1100 (on the black, just above the face), phrase-level
(3–6 words), changing with each phrase. No highlight colour.

## Motion and transitions
- Picture changes every **2–3 s** (calmer than Blue Glass). Windows glide in from below with a slow ease-out (0.6 s), parallax between stacked cards, slow zoom 4%.
- Transitions: soft dissolve with 8 px blur, or zoom-through into the next window. Grey "ghost" title fading out as the next one arrives (see "Designer" 27 s).

## Sound
Minimal: soft cinematic bed, gentle whoosh on zoom-throughs, nothing else. Voice carries it.

## CTA
"Comment any emoji" (Inter 800, 64 px, white) over a dark input bar holding 🔥❤️🙌 and a send button that gets pressed, above a
"3 skills + setup guide" card with thumbnails. Use our keyword instead of "any emoji" when Kalyan wants one; guide line: aiwithkalyan.com.
