---
name: ref-amber-viewfinder
description: Edit a talking-head reel in the "Amber Viewfinder" reference style learned from @devarya04's "Never edit with Claude without these 5 skills" reel - dark warm face shots inside a camera viewfinder HUD with a giant orange word behind the head and curved 3D words in front, then a near-black middle of amber glowing glass panels under a white sans plus cream italic serif headline, and a glass "comment KEYWORD" pill CTA. Use when style-picker picks it (N skills/tools/features list, with vs without, editing or creative tools) or when Kalyan says "amber style", "viewfinder style", "orange HUD style" or "devarya style".
---

# Amber Viewfinder (reference style)

Reference (studied 1 Jan 2027, look only): https://www.instagram.com/reel/DhpvxXhKmk6/ (@devarya04, Brajesh Kumar; 50.6 s, 1080×1920, 60 fps).
Font names, sizes and hex values below are estimates matched from frames, not the creator's project values.

## Layout (1080×1920)
Three acts, hard cuts only between them (4.6 s and 48.3 s in the reference):
1. **Hook, face full screen (0–4.6 s)** inside the viewfinder HUD.
2. **Graphics full screen (4.6–48.3 s, ≈86% of runtime)**, no live speaker. The speaker returns only as a small clip inside the cards.
   Headline block y 250–480, panel y 540–1480, **bottom 440 px left empty** (clear of the Instagram UI).
3. **CTA, face full screen (last 2.3 s)** with the HUD back.

Because the face is away so long, this needs a strong voice and a new visual idea on every phrase. If there is real app footage,
it replaces the panel and runs full frame (Kalyan's rule), then returns to the panels.

## Palette
- Background: #000 with a faint red-brown top (#0E0100), a deep red glow in the bottom-right corner (#320500), and a soft amber radial behind the panel (#170800).
- Panel fill #3D2917 → #24180C; idle border 1 px amber at 25%; active border 2 px #F0A048 plus a 40–60 px amber outer glow.
- Orange gradient: #FFB066 → #F88C3B → #C04800. Cream #FFD9A8. White #FFF. Muted label #9A8F84.
- One colour family for everything: footage is graded dark and warm to match, and unselected thumbnails are desaturated and dimmed to ≈30%.

## Hook: viewfinder HUD and 3D type
- HUD: white corner brackets (3 px, 66 px long, 42 px inset), running timecode top-left and "60 fps" top-right (Inter 600, 30 px).
  The HUD text reacts to the story: "60 fps" → "AF" → "AF lock" → "Sending" → "Sent"; brackets turn orange at the end.
- A bottom gauge per line, always moving with the camera or the words: curved zoom dial "1.0× → 3.0×", resolution ruler "144p → 4K"
  (on "better results"), audio meter "−40 → 0", percentage dial "0 → 100%".
- **Giant word BEHIND the head** ("NEVER"): Big Shoulders Display 800, y ≈ 430–890, orange gradient, slight perspective; needs a speaker matte
  (`cream-popout/scripts/matte.py`). Dashed selection box with square handles, as if being edited.
- **Curved words IN FRONT of the chest**: "edit with / Claude", "without installing / these 5 skills", bent on an arc, silver-white gradient,
  key word orange or in an olive-gold selection box, a white cursor dragging the handle. Words fly in from the right with heavy motion blur, one per spoken word.
- Props: 3D pixel-art "skill cartridges" (chips with pins, one pixel icon each) spin in around the head on an arc, one per item; a glass pill
  "Installing skills 0/5 → 5/5" with a five-part bar.
- Second hook shot: speaker leans in, the room behind dims and becomes a wall of his own past videos; "if you want" arcs over the head, "better results" bows across the chest.
- Camera: fast pull-back from a close-up on frame 1, then a push-in through the giant word, a blurred punch to the next shot.

## Middle: headline + amber panels
- **Headline = the captions** (no separate subtitles). Three lines, centred:
  eyebrow (Inter 600, 20 px, caps, tracking 0.18em, muted, short rule each side: "SKILL ONE", "INSTEAD OF", "WITH THE SKILL");
  line 1 Inter 700 ≈ 64 px white; line 2 **Bodoni Moda Italic ≈ 84 px cream with a soft amber glow**; then a thin glowing underline draws from the centre.
  Words arrive on the spoken word, from 14 px blur to sharp in ≈0.2 s. Line widths are reserved, so nothing reflows.
- **Chapter card, same for each item:** the cartridge drops into a slot on a "Claude / Installing skill…" card, the border lights, the text becomes
  "<Name> installed", tick pops, one more of N progress segments fills. This is the spine of the reel.
- **Each claim gets its own little UI demo, acted out rather than described:**
  - with/without: the speaker clip jerks along a jagged graph line, then a toggle flips and it glides along a smooth curve with ghost trails;
  - stacked comparison: top card greys out with a ✕, bottom card glows with a ✓;
  - search grid: 3×4 thumbnails, an orange cursor tagged "Claude" picks three, "1 found → 3 found";
  - timeline: clips, asset chips, playhead; "You: nothing to do, 0 clicks";
  - sound tracks: Voice / Whoosh / Pops / Deep hit light up as the playhead crosses them, with a floating "Pop" tag;
  - options tree: one prompt branches to three versions tagged "Too quiet", "Too busy", "Hits hard"; the losers dim;
  - numbered callouts beside a phone frame: 1 Title, 2 Face, 3 Details, shrinking in size;
  - raw grey clip → finished glowing clip; then the real editor window recoloured amber, with a white cursor tagged "You".
- Self-reference trick: the demos reuse this reel's own hook frames as their sample content.
- Cursor tags: orange = the AI, white = the person.

## Motion and transitions
- Panel idea changes every **2–3 s**, something moves every 0.3–0.5 s. Ease-out, small overshoot on ticks and tags. Strong motion blur on big moves.
- Within act 2, no scene cuts: panels swap in place on the same background while the headline clears.
- Render at 60 fps if the take allows it (or 30 fps footage with 60 fps graphics).

## Sound
Measured: −14.2 LUFS, LRA 3.2, peak −0.9 dBFS (we stay at ≤ −1.5 dBTP). The effects were not analysed by ear, so this is our own plan:
whoosh on fly-in words, soft click for the cartridge, a tick on each check, a pop on tags, a low hit on the giant word; dark minimal bed under the voice.

## CTA (≈2.3 s, quick)
Glass pill across the chest (x 53–1014, y 898–1056): round avatar, "comment" in Big Shoulders orange, and the keyword typed into an inner field that
fills solid orange as the brackets snap round it ("AF lock"). Then the pill changes to "I'll send you all" → "in your DM" while the N items stack
below as glass rows, each flipping "Send" → "✓ Sent", with the dial reaching 100%. Hold our version 1–1.5 s longer so it can be read.
Only promise a DM if the auto-reply is really set up; otherwise point to aiwithkalyan.com.

## Assets and rules
- Fonts (Google, OFL): Inter, Big Shoulders Display, Bodoni Moda Italic. Icons: Lucide (MIT). Cartridges: draw our own pixel icons, CSS 3D or Three.js.
- Thumbnails: free Pexels clips (record the licence in `reels/demo/ASSETS.md`) or our own frames.
- Copy the look only: use Kalyan's face, room, wording and past videos; never the creator's footage, icons or lines.
- Numbers, item names and "installed" states must match the real product; mark mock-ups as illustrations when they could pass for real UI.
- Differs from `ref-dark-showcase` (split screen, real websites, neutral black) and `ref-blue-glass` (blue glow): do not mix them.
