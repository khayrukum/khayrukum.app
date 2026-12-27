// The Quran face in the browser, at phone width. TST-140: «عن التطبيق» credits the fonts this build has (LIC-36,
// DEP-12) and asks nothing of another host. Needs dist/ (npm run build), or KH_DIST for a scratch build.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { fontsHafs } from '../../site/assets/js/core/strings.about.ar.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const CFG = JSON.parse(fs.readFileSync(path.join(DIST, 'config.json'), 'utf8'));
let browser, srv, BASE;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); });

test('LIC-36, DEP-12: «عن التطبيق» credits the Quran face of this build, at 390 px, with no request to another host', async () => {
  for (const colorScheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme });
    const p = await ctx.newPage(), errors = [], out = [];
    p.on('pageerror', e => errors.push(e.message)); p.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) out.push(r.url()); });
    await p.goto(BASE + 'about/'); await p.waitForLoadState('networkidle');
    const box = p.locator('.src', { has: p.locator('h3', { hasText: P.about.fontsH }) });
    assert.equal(await box.locator('p').textContent(), CFG.quranFont === 'hafs' ? fontsHafs : P.about.fonts);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    assert.deepEqual(out, []); assert.deepEqual(errors, []);
    await ctx.close();
  }
});
