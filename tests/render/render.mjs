// Screenshots of «وضع العرض» in WebKit and Chromium at iPhone sizes (render-check workflow; on macOS, WebKit draws
// text with Core Text as an iPhone does). node tests/render/render.mjs <dist> <out>
import fs from 'node:fs';
import path from 'node:path';
import { webkit, chromium, devices } from 'playwright';
import { createServer } from '../../tools/serve.mjs';

const [dist, out] = process.argv.slice(2);
fs.mkdirSync(path.join(dist, '__render'), { recursive: true });
for (const f of ['stage-render.html', 'stage-render.js']) fs.copyFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), f), path.join(dist, '__render', f));
fs.mkdirSync(out, { recursive: true });
const srv = createServer(dist); await new Promise(r => srv.listen(0, r));
const BASE = `http://localhost:${srv.address().port}/__render/stage-render.html`;
const VERSES = (process.env.VERSES || '2:18,2:20,21:24,1:7,2:255').split(',');
const VARIANTS = (process.env.VARIANTS || 'site,nomk,plain,amiri').split(',');
const dev = devices['iPhone 14'];
for (const [name, engine] of [['webkit', webkit], ['chromium', chromium]].filter(([n]) => (process.env.ENGINES || 'webkit,chromium').split(',').includes(n))) {
  const b = await engine.launch();
  for (const [o, vp] of [['portrait', dev.viewport], ['landscape', { width: dev.viewport.height, height: dev.viewport.width }]]) {
    const ctx = await b.newContext({ ...(name === 'webkit' ? dev : {}), viewport: vp, deviceScaleFactor: 2, isMobile: name === 'webkit', hasTouch: true });
    const p = await ctx.newPage(); p.on('pageerror', e => console.log(name, 'PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log(name, 'CONSOLE', m.text()); }); p.on('response', r => { if (r.status() >= 400) console.log(name, r.status(), r.url()); });
    for (const v of VERSES) for (const va of VARIANTS) {
      await p.goto(`${BASE}?v=${v}&variant=${va}&word=2`); await p.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 20000 });
      const font = await p.evaluate(() => getComputedStyle(document.getElementById('stText')).fontSize);
      const file = `${name}-${o}-${v.replace(':', '_')}-${va}.png`;
      await p.screenshot({ path: path.join(out, file) }); console.log(file, font);
    }
    await ctx.close();
  }
  await b.close();
}
srv.close();
