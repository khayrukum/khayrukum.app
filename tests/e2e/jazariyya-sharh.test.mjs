// TST-122 (e2e, the tester's): CNT-06 — every one of the 109 boxes, not a sample: tapped on its page at 320 px, the
// explanation, links and examples as the data has them, each example the Tanzil words of its ref, no token left raw,
// nothing wider than the screen. Needs dist/ (npm run build) or KH_DIST.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { ROOT, loadTanzil, resolve, read } from '../lib/tanzil.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const SH = read('site/data/jazariyya/sharh.json'), T = read('site/data/jazariyya/abyat.json');

test('CNT-06, MTN-09: a tap on each of the 109 abyat opens its own box, whole, in view, with no raw token', { timeout: 180000 }, async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  const tz = loadTanzil();
  const srv = createServer(DIST); await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 320, height: 664 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(`http://localhost:${srv.address().port}/matn/?m=jazariyya`);
    await p.waitForLoadState('networkidle');
    const seen = [];
    for (;;) {
      for (const b of await p.$$eval('.mt-pg:not(.alt) .mt-b', xs => xs.map(x => +x.dataset.b))) {
        await p.tap(`.mt-pg:not(.alt) .mt-b[data-b="${b}"]`);
        await p.waitForSelector('#mtBox a');
        const d = await p.evaluate(() => {
          const box = document.querySelector('#mtBox'), r = box.getBoundingClientRect();
          return { text: box.innerText, m: box.querySelectorAll(':scope > p')[2].textContent, top: r.top, vh: innerHeight,
            wide: document.documentElement.scrollWidth > innerWidth || [...box.querySelectorAll('*')].some(e => { const x = e.getBoundingClientRect(); return x.left < r.left - 1 || x.right > r.right + 1; }),
            links: [...box.querySelectorAll('a')].map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel]),
            ex: [...box.querySelectorAll('.st-ex .qf')].map(x => x.textContent) };
        });
        const x = SH.abyat[b], at = `bayt ${b}`;
        assert.equal(d.m, x.m, at);
        assert.deepEqual(d.links, x.src.map(([t, u]) => [t, u, '_blank', 'noopener']), at);
        for (const [, u] of x.src) assert.match(u, /^https:\/\/shamela\.ws\/book\/\d+\/\d+$/, at);
        assert.deepEqual(d.ex, (x.ex || []).map(e => resolve(e.ref, tz, {}).map(q => q.text).join(' ')), at + ': the Tanzil words');
        assert.doesNotMatch(d.text, /\[\[|\]\]|[A-Za-z0-9]|«\s*»|[^\S\n]{2}|[^\S\n][،؛:.؟](?!\.)/, at);
        assert.equal(d.wide, false, at + ': nothing wider than the box');
        assert.ok(d.top >= -1 && d.top < d.vh - 40, `${at}: the box is in view (top ${d.top})`);
        seen.push(b);
      }
      if (await p.isDisabled('#mtNext')) break;
      const was = await p.textContent('#mtInfo'); await p.tap('#mtNext');
      await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, was);
    }
    assert.deepEqual(seen, Object.keys(T.abyat).map(Number));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
});
