const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const dir = __dirname; const [page_, out, w, h, secs, dist] = process.argv.slice(2);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, recordVideo: { dir: out, size: { width: +w, height: +h } } });
  const p = await ctx.newPage();
  await p.goto('file://' + path.join(dir, page_)); await p.waitForTimeout(1200);
  const steps = Math.round(+secs * 30); const D = +dist;
  for (let i = 0; i <= steps; i++) { const t = i / steps; const e = t < .5 ? 2*t*t : 1 - Math.pow(-2*t+2, 2)/2; await p.evaluate(y => window.scrollTo(0, y), Math.round(D * e)); await p.waitForTimeout(33); }
  await p.waitForTimeout(800); await ctx.close(); await b.close();
})();
