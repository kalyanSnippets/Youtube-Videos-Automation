// node marbre.cjs <url> <out> <w> <h> <mobile 0|1> <t0> <t1> [fps]   -> frames f00000.jpg ; if t0=="shot" takes one shot
const { chromium, devices } = require('playwright'); const fs = require('fs');
const [url, out, w, h, mob, t0, t1, fpsA] = process.argv.slice(2); const fps = +(fpsA || 30);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext(mob === '1' ? { ...devices['iPhone 13'], deviceScaleFactor: 2 } : { viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text()); }); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(url); await p.waitForFunction(() => window.READY === true, null, { timeout: 90000 }); await p.evaluate(() => document.fonts.ready);
  if (t0 === 'shot') { await p.evaluate(() => window.shot()); await p.screenshot({ path: out + '/shot.png' }); await b.close(); return; }
  let k = 0; for (let t = +t0; t <= +t1 + 1e-6; t += 1 / fps) { await p.evaluate(tt => window.draw(tt), t); await p.screenshot({ path: `${out}/f${String(k++).padStart(5, '0')}.jpg`, quality: 90 }); }
  console.log('frames', k); await b.close();
})();
