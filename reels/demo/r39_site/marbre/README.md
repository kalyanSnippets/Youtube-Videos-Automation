# Atelier Marbre (Reel 39 v3 demo)
One fictional marble museum site built twice from the same brief:
- `slop.html`: the plain-AI version (purple gradients, emojis, generic copy).
- `premium.html`: the version made with the three skills (Designer, Animator, Library): Instrument Serif + Inter, a three.js
  marble bust that rises and turns towards you, words revealing one by one, photos moving at different speeds, counters, marquee.
  `?static` shows the skill-1-only version (nothing moves).

Not in git (fetch before running): `bust/` = "Marble Bust 01" by Rico Cilliers, Poly Haven, CC0
(https://polyhaven.com/a/marble_bust_01, glTF 2k). `fonts/` = copies from reels/public/fonts. `three` = symlink to reels/node_modules/three.
Gallery photos `img/g1-3.jpg` are renders of the same bust (`premium.html?shot=<deg>`).
Serve the folder over http (ES modules), then: `node record.cjs <url> <outdir> <w> <h> <mobile 0|1> <t0> <t1> [fps]`
(deterministic frame-by-frame capture: the page exposes `window.draw(t)`).
