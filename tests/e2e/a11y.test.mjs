// TST-13: axe-core on every page × both themes × 375 px; serious/critical violations fail (NFR-A11Y-01).
// Also TST-14 target size ≥ 24 px (NFR-A11Y-02). Skipped when axe-core is not installed (npm install).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
let axeSource = null; try { axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* not installed */ }
const DIST = process.env.KH_DIST || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../dist'); // KH_DIST: a scratch build
const PAGES = ['', 'plan/', 'exam/?id=baqarah-1', 'exam/?id=tuhfa', 'random/', 'history/', 'range/', 'matn/', 'quiz/', 'mushaf/', 'sura/?s=78', 'settings/', 'about/', 'privacy/', '404.html'];

test('target size ≥ 24 × 24 px for every interactive element (NFR-A11Y-02)', async () => {
  const { chromium } = require('playwright');
  const srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 375, height: 800 } });
  try {
    for (const u of PAGES) {
      await p.goto(base + u); await p.waitForLoadState('networkidle');
      const small = await p.evaluate(() => [...document.querySelectorAll('button, a[href], select, input:not(.sr-only), summary, [role=slider], [role=checkbox]')]
        .filter(e => e.offsetParent !== null && !e.closest('p, li > span, .notes p, .prose p, .prose li, .ask, .tip, .notice'))
        .map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20), w: r.width, h: r.height }; })
        .filter(x => x.w > 0 && (x.w < 24 || x.h < 24)));
      assert.deepEqual(small, [], `${u}: targets smaller than 24 px`);
    }
  } finally { await b.close(); srv.close(); }
});

test('axe-core: no serious or critical violations, light and dark (NFR-A11Y-01/03)', { skip: !axeSource && 'axe-core not installed' }, async () => {
  const { chromium } = require('playwright');
  const srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch();
  const found = [];
  try {
    for (const scheme of ['light', 'dark']) {
      const p = await b.newPage({ viewport: { width: 375, height: 800 }, colorScheme: scheme });
      for (const u of PAGES) {
        await p.goto(base + u); await p.waitForLoadState('networkidle');
        await p.addScriptTag({ content: axeSource }).catch(async () => { await p.evaluate(axeSource); });
        const v = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map(x => ({ id: x.id, impact: x.impact, n: x.nodes.length, t: x.nodes[0]?.target })));
        v.filter(x => x.impact === 'serious' || x.impact === 'critical').forEach(x => found.push(`${scheme} ${u}: ${x.id} (${x.n}) ${JSON.stringify(x.t)}`));
      }
      await p.close();
    }
  } finally { await b.close(); srv.close(); }
  assert.deepEqual(found, []);
});

// QZ-20: «قبل أن تبدأ» folded, with a sura and one of its sections open (quiz) and one block open (exam), both themes;
// its summaries are touch targets too, and headings to a screen reader (review 2026-12-23: the Tuhfa exam too)
test('axe-core and target size on «قبل أن تبدأ» with a fold open (QZ-20)', { skip: !axeSource && 'axe-core not installed' }, async () => {
  const { chromium } = require('playwright');
  const srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), found = [];
  try {
    for (const scheme of ['light', 'dark']) {
      const p = await b.newPage({ viewport: { width: 375, height: 800 }, colorScheme: scheme });
      for (const [u, open] of [['quiz/?by=juz&from=2&to=2', ['s2', '2:158']], ['exam/?id=baqarah-5', ['outline0']], ['exam/?id=tuhfa', ['chapters0']]]) {
        await p.goto(base + u); await p.waitForLoadState('networkidle');
        if (u.startsWith('quiz')) { await p.click('#tab-summary'); await p.waitForFunction(() => document.querySelector('#qs details[data-fold]') && !document.querySelector('#qs [role="status"]')); }
        for (const k of open) await p.click(`#qs details[data-fold="${k}"] > summary`);
        await p.waitForTimeout(200);
        await p.addScriptTag({ content: axeSource }).catch(async () => { await p.evaluate(axeSource); });
        const v = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map(x => ({ id: x.id, impact: x.impact, n: x.nodes.length, t: x.nodes[0]?.target })));
        v.filter(x => x.impact === 'serious' || x.impact === 'critical').forEach(x => found.push(`${scheme} ${u}: ${x.id} (${x.n}) ${JSON.stringify(x.t)}`));
        const nh = await p.$$eval('#qs summary', s => s.filter(e => !e.querySelector(':scope > [role=heading][aria-level]')).length);
        if (nh) found.push(`${scheme} ${u}: ${nh} summaries without a heading`);
        const small = await p.$$eval('#qs summary, #qs [data-folds], #qs .aim a', s => s.filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect()).filter(r => r.width < 24 || r.height < 24).length);
        if (small) found.push(`${scheme} ${u}: ${small} targets under 24 px`);
      }
      await p.close();
    }
  } finally { await b.close(); srv.close(); }
  assert.deepEqual(found, []);
});

// MSH-22 (owner 2026-12-26: «ممكن بالايكونز برضه»): the controls of «المصحف» are signs — every one has a name, as a strip
// (upright) and as round buttons beside the pages (sideways), in both themes; the same for the strip of a matn's page.
// «المصحف» is switched on for the test, with a stand-in font (its page fonts are not in Git).
test('axe-core, names and target size on the signs of «المصحف» and of a matn\'s page (MSH-22)', { skip: !axeSource && 'axe-core not installed' }, async () => {
  const { chromium } = require('playwright');
  const srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`;
  const stand = fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../site/assets/fonts/amiri-400.woff2'));
  const b = await chromium.launch(), found = [];
  try {
    for (const scheme of ['light', 'dark']) for (const [W, H, u] of [[375, 800, 'mushaf/?p=42'], [844, 390, 'mushaf/?p=42'], [375, 800, 'matn/']]) {
      const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: scheme, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
      await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
      await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
      const p = await ctx.newPage(), at = `${scheme} ${u} ${W}×${H}`;
      await p.goto(base + u); await p.waitForSelector('.mt-pg .w, .mt-b', { state: 'attached' }); await p.waitForLoadState('networkidle');
      // (the microphone and the reciter are not in the test build: their buttons are shown as the trial phone shows them)
      await p.evaluate(() => { document.querySelector('.swh')?.remove(); for (const id of ['muFree', 'muPlay']) { const x = document.querySelector('#' + id); if (!x) continue; x.hidden = false; if (!x.firstChild) { x.innerHTML = document.querySelector('#muNext').innerHTML; x.setAttribute('aria-label', 'تلاوة'); x.title = 'تلاوة'; } } });
      const ctl = await p.$$eval('.mt-nav button, .mt-nav a', xs => xs.filter(x => !x.hidden).map(x => { const r = x.getBoundingClientRect(); return { id: x.id, name: x.getAttribute('aria-label'), title: x.title, hid: x.querySelector('svg')?.getAttribute('aria-hidden'), w: r.width, h: r.height }; }));
      if (ctl.length < 3) found.push(`${at}: ${ctl.length} controls`);
      for (const c of ctl) if (!c.name || c.title !== c.name || c.hid !== 'true' || c.w < 44 || c.h < 44) found.push(`${at}: ${JSON.stringify(c)}`);
      if (/[A-Za-z]/.test(ctl.map(c => c.name).join(''))) found.push(`${at}: a name that is not Arabic`);
      await p.addScriptTag({ content: axeSource }).catch(async () => { await p.evaluate(axeSource); });
      const v = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map(x => ({ id: x.id, impact: x.impact, n: x.nodes.length, t: x.nodes[0]?.target })));
      v.filter(x => x.impact === 'serious' || x.impact === 'critical').forEach(x => found.push(`${at}: ${x.id} (${x.n}) ${JSON.stringify(x.t)}`));
      await ctx.close();
    }
  } finally { await b.close(); srv.close(); }
  assert.deepEqual(found, []);
});
