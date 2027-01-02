// TST-110: the visual direction «ورق المصحف» (VIS-01…07; docs/design/2026-12-23-visual-review.md, owner 2026-12-23:
// «زي الصور بالظبط», with the hub's green plate) at phone width, light and dark: the plate, the icons, the titles in
// Amiri bold, «تابِع» lifted over the plate without moving anything, the hub's first visit within NFR-PERF-02, the
// player and the exam's grades. The player runs on the synthetic tones of tests/lib/media-fixture.mjs.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite, ROOT } from '../lib/media-fixture.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { start as planStart, today } from '../../site/assets/js/core/hifz-logic.js';
import { SH } from '../../site/assets/js/core/strings.hub.ar.js';
import { SR } from '../../site/assets/js/core/strings.range.ar.js';
import { H } from '../../site/assets/js/core/strings.hifz.ar.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'); // KH_DIST: a scratch build (as tests/e2e/diag.test.mjs)
// HUB-16: the poems' sections are named by the groups of data/poems.json
const GROUPS = JSON.parse(fs.readFileSync(path.join(DIST, 'data/poems.json'), 'utf8')).groups.map(g => g.title);
let browser, srv, BASE, site, fsrv, FBASE; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  site = makeSite(); fsrv = createServer(site.dir); await new Promise(r => fsrv.listen(0, r)); FBASE = `http://localhost:${fsrv.address().port}/`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); fsrv?.close(); site?.cleanup(); });

async function page({ scheme = 'light', width = 390, sw = 'block' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, serviceWorkers: sw }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(() => { window.__ls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__ls.push(e.value); }).observe({ type: 'layout-shift', buffered: true }); });
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.evaluate(() => document.fonts.ready)).then(() => p.waitForTimeout(250));
const shift = p => p.evaluate(() => window.__ls.reduce((a, b) => a + b, 0));
const overflow = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function seed(p, kvs) {
  await p.goto(BASE + 'config.json');
  await p.evaluate(kvs => new Promise((res, rej) => {
    const r = indexedDB.open('khayrukum', 1);
    r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); const ev = db.createObjectStore('events', { keyPath: 'id' }); ev.createIndex('t', 't'); ev.createIndex('qid', 'qid'); ev.createIndex('src', 'src'); };
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const db = r.result, tx = db.transaction('kv', 'readwrite'); for (const [k, v] of Object.entries(kvs)) tx.objectStore('kv').put(v, k); tx.oncomplete = () => { db.close(); res(); }; };
  }), kvs);
}

for (const [scheme, band] of [['light', 'rgb(15, 63, 55)'], ['dark', 'rgb(10, 38, 33)']]) {
  test(`VIS-04, VIS-02, VIS-03: the hub at 390 px (${scheme}) — the green plate, titles in Amiri bold, the icons; nothing moves`, async () => {
    const { p } = await page({ scheme });
    await p.goto(BASE); await settle(p);
    const plate = await p.$eval('#plate', el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return { top: r.top, left: r.left, w: r.width, bg: cs.backgroundColor, img: cs.backgroundImage, text: el.innerText }; });
    assert.deepEqual([plate.top, plate.left, plate.w], [0, 0, 390], 'the plate runs from edge to edge, under the status bar');
    assert.equal(plate.bg, band); assert.match(plate.img, /icons\/girih\.svg/);
    // the order inside the plate: title, hadith, «رواه البخاري», then the line «رفيقك…» (kept under the hadith, owner 2026-12-23)
    const lines = await p.$$eval('#plate > *', a => a.map(x => x.tagName + ':' + x.textContent));
    assert.deepEqual(lines.slice(0, 4), ['IMG:', `H1:${S.titles.hub}`, `P:${SH.hadith}${SH.hadithSrc}`, `P:${SH.tagline}`]);
    const h1 = await p.$eval('#plate h1', el => { const cs = getComputedStyle(el); return { f: cs.fontFamily, w: cs.fontWeight, px: parseFloat(cs.fontSize) }; });
    assert.match(h1.f, /^"?Amiri"?/); assert.equal(h1.w, '700'); assert.ok(h1.px >= 33, `title ${h1.px}px (2.1 rem)`);
    assert.ok(await p.evaluate(() => document.fonts.check('700 2rem Amiri') && [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Amiri' && f.weight === '700' && f.status === 'loaded')), 'Amiri 700 is loaded');
    // section names: Amiri bold in the accent, after the star in gold leaf
    const sec = await p.$eval('#main section.sec > h2', el => ({ f: getComputedStyle(el).fontFamily, w: getComputedStyle(el).fontWeight, m: getComputedStyle(el, '::before').maskImage || getComputedStyle(el, '::before').webkitMaskImage }));
    assert.match(sec.f, /Amiri/); assert.equal(sec.w, '700'); assert.match(sec.m, /data:image\/svg\+xml/);
    // every card: an icon of ui.svg in a tile (gold in the Tuhfa's section), its label, a chevron; no letter tiles
    const cards = await p.$$eval('#main a.card', a => a.map(c => ({ ic: c.querySelector('.ic use')?.getAttribute('href'), g: c.querySelector('.ic').classList.contains('g'), chev: !!c.querySelector('svg.chev'), label: c.querySelector('.t b').textContent, sec: c.closest('section').querySelector('h2').textContent })));
    assert.ok(cards.length >= 8);
    for (const c of cards) { assert.match(c.ic, /assets\/icons\/ui\.svg#i-[a-z]+$/, c.label); assert.ok(c.chev, c.label); assert.equal(c.g, GROUPS.includes(c.sec), c.label); }
    // the tester's finding (2026-12-23): a gold tile took the grade button's border, padding and height (44×48); every tile is the same
    const tiles = await p.$$eval('#main a.card .ic', a => a.map(t => { const r = t.getBoundingClientRect(), cs = getComputedStyle(t); return [Math.round(r.width), Math.round(r.height), cs.borderTopStyle]; }));
    for (const t of tiles) assert.deepEqual(t, [44, 44, 'none']);
    assert.equal(await p.locator('.num, .arrow, .hub-head').count(), 0);
    assert.ok(await p.$eval('#main a.card .ic use', u => u.getBBox().width > 0), 'the icon file was read and drawn');
    assert.equal(await p.getAttribute('meta[name=theme-color][media*=light]', 'content'), '#0f3f37', 'the status bar runs into the plate');
    assert.ok(await overflow(p) <= 0, 'no horizontal scroll');
    assert.ok(await shift(p) <= 0.01, `layout shift ${await shift(p)}`);
    assert.deepEqual(p.errors, []);
  });
}

test('VIS-04, HUB-12: a returning reader — «تابِع» is one panel lifted over the plate, drawn with the page (no shift)', async () => {
  const { p } = await page();
  // a plan with pages due today too: a build without the mushaf fonts (CI) has no mushaf line in «تابِع»
  const T = today(), plan = planStart({ preset: 'normal', min: 40, nw: 2, sday: 6, partner: false, anchor: null, groups: [{ pair: 1, pages: [50, 51], str: 'weak' }], mist: [], next: 201 }, T);
  for (const q of [50, 51]) Object.assign(plan.pages[q], { t: 'near', S: 3, last: T - 10, learned: T - 40, n: 3, prov: false, hist: ['ok'] });
  await seed(p, { 'ui:mushaf': { p: 3 }, 'plan:hifz': plan });
  await p.goto(BASE); await settle(p);
  const g = await p.evaluate(() => { const pl = document.getElementById('plate').getBoundingClientRect(), c = document.getElementById('cont').getBoundingClientRect(); return { overlap: pl.bottom - c.top, lifted: document.getElementById('plate').classList.contains('lifted') }; });
  assert.ok(g.lifted && g.overlap > 20, `the panel overlaps the plate by ${g.overlap}px`);
  assert.equal(await p.textContent('#contH'), SH.secCont);
  if (JSON.parse(fs.readFileSync(path.join(DIST, 'config.json'), 'utf8')).mushaf?.enabled) {
    assert.match(await p.textContent('#contRow'), /المصحف: الصفحة ٣/);
    assert.match(await p.getAttribute('#contRow a[href*="mushaf"] .ic use', 'href'), /#i-mushaf$/);
  }
  assert.ok(await shift(p) <= 0.05, `layout shift ${await shift(p)}`);   // NFR-FEEL budget; with the plan line ≈ 0.010 on some runs
  // the first section follows the panel, not under it
  assert.ok(await p.evaluate(() => document.querySelector('#main section.sec').getBoundingClientRect().top >= document.getElementById('cont').getBoundingClientRect().bottom));
});

test('VIS-04: at 1440 px the sections, not the cards, form two columns; the plate spans the screen', async () => {
  const { p } = await page({ width: 1440 });
  await p.goto(BASE); await settle(p);
  const r = await p.$$eval('#main section.sec', s => s.map(x => { const b = x.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top)]; }));
  assert.equal(r[0][1], r[1][1], 'the first two sections side by side'); assert.notEqual(r[0][0], r[1][0]);
  assert.equal(await p.$eval('#plate', el => Math.round(el.getBoundingClientRect().width)), 1440);
  assert.equal(await p.$$eval('#main section.sec .list', l => l.filter(x => getComputedStyle(x).display === 'grid').length), 0, 'the cards of a section stay one column');
});

test('NFR-PERF-02, VIS-02: the hub\'s first visit stays within 400 KB gzip with Amiri 700 (both Amiri files subset)', async () => {
  const { p } = await page(); const got = [];
  p.on('response', async r => { try { const b = await r.body(); got.push([r.url(), b.length, zlib.gzipSync(b).length]); } catch { /* redirects */ } });
  await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(300);
  const total = got.reduce((a, [, , gz]) => a + gz, 0);
  assert.ok(got.some(([u]) => u.endsWith('amiri-700.woff2')), 'the title face is downloaded on the hub');
  for (const [u, n] of got.filter(([u]) => /amiri-(400|700)\.woff2$/.test(u))) assert.ok(n < 80 * 1024, `${u}: ${n} bytes`);
  assert.ok(total <= 400 * 1024, `the hub downloads ${Math.round(total / 1024)} KB gzip until load`);
});

for (const scheme of ['light', 'dark']) {
  test(`VIS-07: the player at 390 px (${scheme}) — the big play button ringed in gold leaf between the verse before and after, the star knob`, async () => {
    const { p } = await page({ scheme });
    await p.goto(FBASE + 'range/?m=quran'); await p.waitForSelector('#pp'); await p.waitForTimeout(300);
    const b = await p.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); const pp = r('pp'), pv = r('prevV'), nx = r('nextV'); return { pp: [pp.width, pp.height, pp.top + pp.height / 2], pv: [pv.width, pv.top + pv.height / 2], nx: [nx.width, nx.top + nx.height / 2], ring: getComputedStyle(document.getElementById('pp')).boxShadow }; });
    assert.ok(b.pp[0] >= 67 && b.pp[1] >= 67, `play ${b.pp}`); assert.match(b.ring, /rgb\(184, 146, 74\)/, 'ringed in gold leaf');
    assert.ok(b.pv[0] >= 44 && b.nx[0] >= 44);
    assert.ok(Math.abs(b.pv[1] - b.pp[2]) < 2 && Math.abs(b.nx[1] - b.pp[2]) < 2, 'one row');
    assert.match(await p.getAttribute('#pp use', 'href'), /#i-play$/); assert.equal(await p.textContent('#pp'), '', 'no text glyph');
    assert.deepEqual([await p.getAttribute('#prevV', 'aria-label'), await p.getAttribute('#nextV', 'aria-label')], [SR.prev, SR.next], 'named, as the icons say nothing');
    assert.match(await p.$eval('#seek .knob', k => getComputedStyle(k).maskImage || getComputedStyle(k).webkitMaskImage), /data:image\/svg\+xml/);
    await p.click('#pp'); await p.waitForFunction(() => document.querySelector('#pp').dataset.s === 'pause', null, { timeout: 15000 });
    assert.match(await p.getAttribute('#pp use', 'href'), /#i-pause$/);
    await p.click('#pp'); await p.waitForFunction(() => document.querySelector('#pp').dataset.s === 'play');
    // RNG-46: «الترديد» is a drawn icon on a chip; its list lies over the player on its surface, edged in gold leaf
    assert.match(await p.getAttribute('#echoBtn use', 'href'), /#i-echo$/);
    await p.click('#echoBtn');
    const fr = await p.$eval('#echoes', el => { const cs = getComputedStyle(el); return [cs.position, cs.backgroundColor, cs.borderTopColor]; });
    assert.deepEqual(fr, ['absolute', scheme === 'light' ? 'rgb(255, 253, 248)' : 'rgb(21, 32, 29)', 'rgb(184, 146, 74)']);
    await p.click('#echoes [data-echo="1"]');
    const on = await p.$eval('#echoBtn', b => [getComputedStyle(b).backgroundColor, getComputedStyle(document.getElementById('loop')).backgroundColor]);
    assert.equal(on[0], on[1], 'on, it is drawn as «كرّر» pressed');
    await p.click('#echoBtn');
    const hint = await p.evaluate(() => { const cs = x => getComputedStyle(x); return [cs(document.querySelector('#echoes small')).color, cs(document.getElementById('echoes')).backgroundColor]; });
    const k = ratio(rgba(hint[0]).slice(0, 3), over(rgba(hint[1]), [0, 0, 0]));
    assert.ok(k >= 4.5, `${scheme}: the hint of «الترديد» reads ${k.toFixed(2)}:1`); await p.click('#echoBtn'); assert.equal(await p.isHidden('#echoes'), true, 'the chip closes its list');
    assert.ok(await overflow(p) <= 0); assert.deepEqual(p.errors, []);
  });
}

test('VIS-04, HUB-07 (review 2026-12-23): on an iPhone the install row\'s «ثبّت التطبيق» shows the steps for its iOS and hides them again; «لاحقًا» removes the row', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(BASE); await settle(p);
  const row = p.locator('.panel.install'), btn = row.locator('[data-install]'), ol = row.locator('#iosSteps');
  assert.equal(await row.count(), 1, 'the install row is there on an iPhone (no prompt needed)');
  assert.equal(await row.locator('b').textContent(), SH.install);
  assert.equal(await btn.isVisible(), true); assert.equal(await btn.textContent(), SH.installBtn);
  assert.equal(await btn.getAttribute('aria-controls'), 'iosSteps');
  assert.equal(await btn.getAttribute('aria-expanded'), 'false'); assert.equal(await ol.isHidden(), true, 'the steps wait for the button');
  await btn.click();
  assert.equal(await btn.getAttribute('aria-expanded'), 'true'); assert.equal(await ol.isVisible(), true);
  assert.deepEqual(await ol.locator('li').allTextContents(), SH.iosSteps[17], 'the steps of the iPhone\'s iOS (17)');
  assert.ok(await overflow(p) <= 0, 'the steps fit the phone');
  await btn.click();
  assert.equal(await btn.getAttribute('aria-expanded'), 'false'); assert.equal(await ol.isHidden(), true, 'and hidden again');
  await row.locator('[data-later]').click();
  assert.equal(await p.locator('.panel.install').count(), 0, '«لاحقًا» removes it');
  assert.deepEqual(p.errors, []);
});

test('VIS-06 (review 2026-12-23): the grade signs have a plain value before the alt-text form, which Safari before 17.4 drops', () => {
  const css = fs.readFileSync(path.join(ROOT, 'site/assets/css/app.css'), 'utf8');
  for (const [g, sign] of [['ok', '✓'], ['mid', '~'], ['bad', '✗']]) assert.match(css, new RegExp(`\\.g\\.${g}::before \\{ content: "${sign} "; content: "${sign} " / ""; \\}`), g);
});

test('VIS-06: the exam — Quran text on paper, the answer under a gold-leaf rule, three equal grades with a sign and a word', async () => {
  const { p } = await page();
  await p.goto(BASE + 'exam/?id=baqarah-1'); await settle(p);
  const start = p.locator('.btn.show[data-round]').first(); if (await start.count()) { await start.click(); await settle(p); }
  await p.locator('[data-open]').first().click(); await p.waitForSelector('.ans');
  const q = p.locator('article.q').first();
  assert.equal(await q.locator('.prompt').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(251, 246, 230)');
  assert.equal(await q.locator('.ans').evaluate(el => getComputedStyle(el).borderInlineStartColor), 'rgb(184, 146, 74)');
  const g = await q.locator('.grade .g').evaluateAll(bs => bs.map(b => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: r.height, top: Math.round(r.top), text: b.textContent, sign: getComputedStyle(b, '::before').content }; }));
  assert.deepEqual(g.map(x => x.text), [S.grades.ok, S.grades.mid, S.grades.bad]);
  assert.ok(new Set(g.map(x => x.top)).size === 1 && Math.max(...g.map(x => x.w)) - Math.min(...g.map(x => x.w)) <= 1, 'one row of equal buttons: ' + JSON.stringify(g));
  for (const x of g) assert.ok(x.h >= 47, `${x.text}: ${x.h}px high`);
  assert.deepEqual(g.map(x => /✓|~|✗/.exec(x.sign)?.[0]), ['✓', '~', '✗'], 'a sign beside the word (never colour alone)');
  assert.ok(await overflow(p) <= 0); assert.deepEqual(p.errors, []);
});

// the tester's cases (2026-12-23): parts of VIS-04 and VIS-07 that had no test
test('VIS-07: on a short screen (a phone on its side) the player scrolls with the page; upright it stays on top', async () => {
  const { p } = await page();
  await p.goto(FBASE + 'range/?m=quran'); await p.waitForSelector('#pp');
  const pos = () => p.$eval('.nowbar', el => getComputedStyle(el).position);
  assert.equal(await pos(), 'sticky');
  await p.setViewportSize({ width: 844, height: 390 });
  assert.equal(await pos(), 'static');
  assert.ok(await overflow(p) <= 0);
});

test('VIS-04: the splash is the plate’s green; the other pages keep the paper’s colour in the status bar', async () => {
  const m = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.background_color, '#0f3f37');
  for (const f of ['range', 'exam', 'mushaf', 'matn', 'settings']) {
    const h = fs.readFileSync(path.join(DIST, f, 'index.html'), 'utf8');
    assert.match(h, /name="theme-color" content="#f7f3ea" media="\(prefers-color-scheme: light\)"/, f);
    assert.match(h, /name="theme-color" content="#0d1513" media="\(prefers-color-scheme: dark\)"/, f);
  }
});

test('VIS-02, VIS-03, offline: after the first visit the plate, its lattice, the icons and Amiri bold come without a network', async () => {
  const { ctx, p } = await page({ sw: 'allow' });
  await p.goto(BASE); await p.waitForSelector('#ready.on', { timeout: 60000 });
  await ctx.setOffline(true);
  await p.reload(); await p.waitForSelector('#main a.card');
  await p.evaluate(() => document.fonts.ready);
  assert.ok(await p.$eval('#plate img', i => i.complete && i.naturalWidth > 0), 'the logo');
  assert.equal(await p.evaluate(() => fetch('assets/icons/girih.svg').then(r => r.status)), 200);
  await p.waitForFunction(() => [...document.querySelectorAll('#main a.card .ic use')].every(u => u.getBBox().width > 0));
  assert.ok(await p.evaluate(() => [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Amiri' && f.weight === '700' && f.status === 'loaded')));
  assert.deepEqual(p.errors, []);
});

// ---------- the parts the tester found missing against the mockups (owner 2026-12-23: «اعملهم») ----------
const ratio = (a, b) => { const L = c => { const [r, g, bl] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; }; const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** «rgb(…)», «rgba(…)» or «color(srgb … / a)» → [r, g, b, a] in 0–255 */
const rgba = t => { let m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(t); if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
  m = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/.exec(t); assert.ok(m, t); return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : +m[4]]; };
const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));

test('VIS-04 (owner 2026-12-23, «اعملهم»): each row of «تابِع» has its second line — the page\'s sura, verse and juz\', today\'s pages with a bar of what is done, the range heard and whether it repeats — drawn with the panel', async () => {
  const { ctx, p } = await page();
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  const T = today(), plan = planStart({ preset: 'normal', min: 40, nw: 2, sday: 6, partner: false, anchor: null, groups: [{ pair: 1, pages: [50, 51], str: 'weak' }], mist: [], next: 201 }, T);
  for (const q of [50, 51]) Object.assign(plan.pages[q], { t: 'near', S: 3, last: T - 10, learned: T - 40, n: 3, prov: false, hist: ['ok'] });
  plan.day.g = { 50: 'ok' }; plan.day.k = { 50: 'near' };
  const prefs = { m: 'minshawi', sel: {}, recent: [{ m: 'minshawi', u: 'P', a: 2, b: 3, t: 'ص ٢ ← ص ٣' }], loop: true, rate: 1, tune: {}, pos: null, text: false };
  await p.goto(FBASE + 'config.json');
  await p.evaluate(kvs => new Promise((res, rej) => { const r = indexedDB.open('khayrukum', 1);
    r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); const ev = db.createObjectStore('events', { keyPath: 'id' }); ev.createIndex('t', 't'); ev.createIndex('qid', 'qid'); ev.createIndex('src', 'src'); };
    r.onerror = () => rej(r.error); r.onsuccess = () => { const db = r.result, tx = db.transaction('kv', 'readwrite'); for (const [k, v] of Object.entries(kvs)) tx.objectStore('kv').put(v, k); tx.oncomplete = () => { db.close(); res(); }; }; }),
    { 'ui:mushaf': { p: 12 }, 'plan:hifz': plan, 'range:prefs': prefs });
  await p.goto(FBASE); await settle(p);
  const rows = await p.$$eval('#contRow a.card', a => a.map(c => ({ href: c.getAttribute('href'), b: c.querySelector('.t b').textContent, s: c.querySelector('.t .s, .t .prg')?.textContent || '', w: c.querySelector('.bar > i')?.style.getPropertyValue('--w') || '' })));
  assert.deepEqual(rows.map(r => r.b), [SH.contPlan('ص ٥٠–٥١'), SH.contMushaf('١٢'), SH.contRange], 'the pages as runs, not a count');
  assert.deepEqual(rows.map(r => r.s), [H.ring('١', '٢'), SH.contWhere('البقرة', '٧٧', '١'), 'ص ٢ ← ص ٣' + S.listen.looping]);
  assert.equal(rows[0].w, '50%', 'the bar: one of today\'s two pages done, as the plan\'s ring counts it');
  assert.ok(await shift(p) <= 0.05, `layout shift ${await shift(p)}`);
  assert.ok(await overflow(p) <= 0); assert.deepEqual(p.errors, []);
});

test('VIS-04: the range heard is kept with its name, so the hub shows it without loading the materials', async () => {
  const { p } = await page();
  await p.goto(FBASE + 'range/?m=quran&u=P&a=2&b=3'); await p.waitForSelector('#pp');
  await p.click('#pp'); await p.waitForFunction(() => document.querySelector('#pp').dataset.s === 'pause', null, { timeout: 15000 }); await p.click('#pp');
  const r0 = await p.evaluate(() => new Promise(res => { const r = indexedDB.open('khayrukum'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('range:prefs'); g.onsuccess = () => { r.result.close(); res(g.result.recent[0]); }; }; }));
  assert.equal(r0.t, await p.textContent('#recentChips .chip'), 'the same name as the chip of «آخر ما استمعت إليه»');
  assert.equal(r0.t, await p.textContent('#pickT'), 'and as the range\'s own line');
});

for (const scheme of ['light', 'dark']) {
  test(`VIS-07 (owner 2026-12-23, «اعملهم», ${scheme}): the range in one line with «غيّر المدى», the player under it (RNG-46: no «نص المدى»), the options and «تابِع في المصحف» / «اختبرني» under it`, async () => {
    const { p } = await page({ scheme });
    await p.goto(FBASE + 'range/?m=quran'); await p.waitForSelector('#pp'); await p.waitForTimeout(300);
    // one line: the name, its count and length, the button
    const pick = await p.$eval('.pick', el => { const r = el.getBoundingClientRect(), b = el.querySelector('#pickBtn').getBoundingClientRect(); return { h: r.height, mid: Math.abs((b.top + b.bottom) / 2 - (r.top + r.bottom) / 2), t: el.querySelector('#pickT').textContent, s: el.querySelector('#pickS').textContent }; });
    assert.equal(pick.t, 'ص ١'); assert.match(pick.s, /^عدد الصفحات: ١ – المدة /); assert.ok(pick.h < 80 && pick.mid < 2, JSON.stringify(pick));
    assert.equal(await p.textContent('#pickBtn'), SR.change);
    // the order as drawn: the range, the player, its options and links; the picker below
    const top = id => p.$eval(id, el => el.getBoundingClientRect().top);
    const order = [await top('.pick'), await top('.nowbar'), await top('.opts'), await top('#rangeP')];
    assert.deepEqual([...order].sort((a, b) => a - b), order, 'pick, player, options, picker: ' + order);
    assert.equal(await p.locator('#textBox').count(), 0, 'RNG-46: the text is read in «وضع العرض» and «المصحف»');
    assert.ok(await p.$eval('.ctls', c => [...c.children].map(x => x.id).join()) === 'prevV,pp,nextV', 'the play button between the verse before and after, alone in its row');
    // «كرّر», the speed and «الترديد» (RNG-46) under the controls, in the player's card that stays on screen (the owner uses them while listening)
    assert.deepEqual(await p.$$eval('.nowbar .now .chips > .chip', c => c.map(x => x.id)), ['loop', 'speedBtn', 'echoBtn']);
    assert.ok(await p.$eval('#turn', t => !!t.closest('.nowbar .now')), 'the «دورك» row is inside the player card');
    assert.match(await p.getAttribute('#loop use', 'href'), /#i-repeat$/); assert.doesNotMatch(await p.textContent('#loop'), /↻/, 'drawn, not typed');
    // the links of HUB-13, as core/go.js writes them (go.test, go.tuhfa.test)
    assert.equal(await p.getAttribute('#toTest', 'href'), '/quiz/?by=page&from=1&to=1'.replace(/^\//, new URL(FBASE).pathname));
    assert.match(await p.getAttribute('#toTest use', 'href'), /#i-test$/); assert.equal((await p.textContent('#toTest')).trim(), S.go.test);
    assert.equal(await p.$eval('.now .t b', b => getComputedStyle(b).textWrap), 'balance', 'the title line is balanced, no word left alone');
    // «غيّر المدى» brings the picker into view under the player, its unit chosen in focus
    await p.click('#pickBtn'); await p.waitForTimeout(700);
    const g = await p.evaluate(() => ({ r: document.getElementById('rangeP').getBoundingClientRect().top, n: document.querySelector('.nowbar').getBoundingClientRect().bottom, f: document.activeElement.dataset.unit }));
    assert.ok(g.r >= g.n - 1 && g.r < 844, JSON.stringify(g)); assert.equal(g.f, 'P');
    // the player stays on screen (sticky at both edges)
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
    const nb = await p.$eval('.nowbar', el => { const r = el.getBoundingClientRect(); return [r.top, r.bottom, parseFloat(getComputedStyle(el).insetBlockEnd)]; });
    assert.ok(nb[0] >= 0 && nb[1] <= 844 + 1 && nb[2] >= 0 && nb[2] < 10, 'the player is on screen, over the home bar\'s inset: ' + nb);
    assert.ok(await overflow(p) <= 0); assert.deepEqual(p.errors, []);
  });
}

test('VIS-07: the Tuhfa\'s «اختبرني» is its exam (go.tuhfa.test); no mushaf link', async () => {
  const { p } = await page();
  await p.goto(FBASE + 'range/?m=tuhfa'); await p.waitForSelector('#pp'); await p.waitForTimeout(300);
  assert.match(await p.getAttribute('#toTest', 'href'), /exam\/\?id=tuhfa$/);
  assert.equal(await p.locator('#toMushaf').isHidden(), true);
});

test('VIS-03 (owner 2026-12-23, «اعملهم»): the way back on every page is a drawn chevron and the hub\'s name, a target of 44 px', async () => {
  const { p } = await page();
  for (const u of ['range/?m=quran', 'exam/?id=baqarah-1', 'quiz/', 'plan/', 'random/', 'history/', 'settings/', 'about/', 'mushaf/', 'matn/']) {
    await p.goto(FBASE + u); await p.waitForSelector('#homelink a');
    const a = await p.$eval('#homelink a', a => { const i = a.querySelector('svg.i'), r = a.getBoundingClientRect(); return { use: i?.querySelector('use').getAttribute('href'), tf: i && getComputedStyle(i).transform, first: a.firstElementChild === i, t: a.textContent, h: r.height, w: i?.getBoundingClientRect().width }; });
    assert.match(a.use, /assets\/icons\/ui\.svg#i-chev$/, u); assert.equal(a.tf, 'matrix(-1, 0, 0, 1, 0, 0)', u + ': it points back'); assert.ok(a.first, u);
    assert.equal(a.t, S.titles.hub, u + ': no typed arrow'); assert.ok(a.h >= 44, `${u}: ${a.h}px`); assert.ok(a.w > 10, u);
  }
  assert.deepEqual(p.errors, []);
});

test('VIS-06 (owner 2026-12-23, «اعملهم»): the exam — its title over one short line, the bar of the grades, the «صحيح» badge under the question', async () => {
  const { p } = await page();
  await p.goto(BASE + 'exam/?id=baqarah-1'); await settle(p);
  const idx = JSON.parse(fs.readFileSync(path.join(DIST, 'data/exams/index.json'), 'utf8')), e = idx.exams.find(x => x.id === 'baqarah-1');
  assert.deepEqual(await p.$$eval('#head > *', a => a.slice(0, 2).map(x => x.tagName + ':' + x.textContent)), [`H1:${e.title}`, `SPAN:${e.card}`], 'the long line above the title is gone');
  const start = p.locator('.btn.show[data-round]').first(); if (await start.count()) { await start.click(); await settle(p); }
  const q = p.locator('article.q').first();
  await q.locator('.grade .g.ok').click(); await p.waitForTimeout(200);
  const q1 = p.locator('article.q').first();
  const badge = await q1.evaluate(el => { const b = el.querySelector('.gradetag'), pr = el.querySelector('.prompt'); return b && { t: b.textContent, ok: b.classList.contains('ok'), icon: b.querySelector('use')?.getAttribute('href'), below: !pr || b.getBoundingClientRect().top >= pr.getBoundingClientRect().bottom, bg: getComputedStyle(b).backgroundColor }; });
  assert.ok(badge, 'a badge'); assert.equal(badge.t, S.grades.ok); assert.ok(badge.ok && badge.below); assert.match(badge.icon, /#i-test$/);
  assert.equal(badge.bg, 'rgb(227, 238, 231)', 'on the soft green');
  // the score line keeps its words and draws a bar: ok / mid / bad over the exam's questions
  const sc = await p.$eval('#score', el => ({ t: el.textContent, w: [...el.querySelectorAll('.stack-bar > i')].map(i => [i.className, i.style.getPropertyValue('--w')]) }));
  assert.match(sc.t, /✓ ١ – متردد ٠ – ✗ ٠ – من ٦٥ سؤالًا/);
  assert.deepEqual(sc.w.map(([c]) => c), ['ok', 'mid', 'bad']); assert.ok(Math.abs(parseFloat(sc.w[0][1]) - 100 / 65) < 0.01, sc.w[0][1]); assert.equal(parseFloat(sc.w[1][1]), 0);
  assert.ok(await p.$eval('#score .stack-bar', b => b.getBoundingClientRect().width > 40));
  assert.ok(await overflow(p) <= 0); assert.deepEqual(p.errors, []);
});

// ---------- added by the tester (2026-12-23) ----------
test('VIS-04: a range kept before its name was (no «t») has no second line; a page that opens a juz\' names the new juz\'; more than two runs end in «…»; nothing moves', async () => {
  const { ctx, p } = await page();
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  const T = today(), pages = [50, 51, 52, 100, 101, 300];
  const plan = planStart({ preset: 'normal', min: 40, nw: 2, sday: 6, partner: false, anchor: null, groups: [{ pair: 1, pages }], mist: [], next: 401 }, T);
  for (const q of pages) Object.assign(plan.pages[q], { t: 'near', S: 3, last: T - 10, learned: T - 40, n: 3, prov: false, hist: ['ok'] });
  const prefs = { m: 'minshawi', sel: {}, recent: [{ m: 'minshawi', u: 'P', a: 2, b: 3 }], loop: true, rate: 1, tune: {}, pos: null, text: false };
  await p.goto(FBASE + 'config.json');
  await p.evaluate(kvs => new Promise((res, rej) => { const r = indexedDB.open('khayrukum', 1);
    r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); const ev = db.createObjectStore('events', { keyPath: 'id' }); ev.createIndex('t', 't'); ev.createIndex('qid', 'qid'); ev.createIndex('src', 'src'); };
    r.onerror = () => rej(r.error); r.onsuccess = () => { const db = r.result, tx = db.transaction('kv', 'readwrite'); for (const [k, v] of Object.entries(kvs)) tx.objectStore('kv').put(v, k); tx.oncomplete = () => { db.close(); res(); }; }; }),
    { 'ui:mushaf': { p: 22 }, 'plan:hifz': plan, 'range:prefs': prefs });
  await p.goto(FBASE); await settle(p);
  const rows = await p.$$eval('#contRow a.card', a => a.map(c => ({ b: c.querySelector('.t b').textContent, s: c.querySelector('.t .s')?.textContent ?? null })));
  assert.equal(rows[0].b, SH.contPlan('ص ٥٠–٥٢، ١٠٠–١٠١…'));
  assert.equal(rows[1].s, SH.contWhere('البقرة', '١٤٢', '٢'));
  assert.deepEqual(rows[2], { b: SH.contRange, s: null });
  assert.ok(await shift(p) <= 0.05, `layout shift ${await shift(p)}`); assert.deepEqual(p.errors, []);
});

test('VIS-06: the grade badge in the random quiz', async () => {
  const { p } = await page();
  await p.goto(BASE + 'random/'); await settle(p);
  // the set is random: a multiple-choice question (no grade row) is graded by the choice tapped (seen failing on a full run)
  await p.waitForSelector('#rq .grade .g.ok, #rq .choice');
  if (await p.locator('#rq .grade .g.ok').count()) await p.click('#rq .grade .g.ok'); else await p.locator('#rq .choice').first().click();
  await p.waitForTimeout(300);
  const g = await p.$eval('#rq', a => /\br-(ok|mid|bad)\b/.exec(a.className)?.[1]); assert.ok(g, 'graded');
  assert.equal(await p.textContent(`#rq .gradetag.${g}`), S.grades[g]);
  assert.deepEqual(p.errors, []);
});

test('VIS-06: the «أكمل بعد الآية» card of «اختبار أي مدى» shows the badge too', async () => {
  const { p } = await page();
  await p.goto(BASE + 'quiz/?by=page&from=3&to=3'); await settle(p);
  // the verse indexes of the set are random: take the first card by its id, so that it is the same one after the redraw
  await p.locator('#main article.q button.show').first().waitFor(); const id = await p.locator('#main article.q:has(button.show)').first().getAttribute('id');
  await p.click(`#${id} button.show`); await p.click(`#${id} .g.ok`); await p.waitForTimeout(300);
  assert.equal(await p.locator(`#${id} .grade`).count(), 1);
  assert.equal(await p.locator(`#${id} .gradetag.ok`).count(), 1, 'the badge');
});

test('VIS-07, NFR-FEEL-03: every control of the range picker stays under the finger without the browser\'s scroll anchoring (Safari)', async () => {
  const { p } = await page();
  await p.goto(FBASE + 'range/?m=quran&u=P&a=1&b=1'); await p.waitForSelector('#pp'); await p.waitForTimeout(300);
  // Safari has no scroll anchoring: Chromium's would hide the defect (0–1 px)
  await p.evaluate(() => { document.documentElement.style.overflowAnchor = 'none'; document.body.style.overflowAnchor = 'none'; });
  await p.click('#pickBtn'); await p.waitForTimeout(1500);
  const top = sel => p.$eval(sel, e => e.getBoundingClientRect().top);
  const held = async (sel, act, what) => {
    const y0 = await top(sel), t0 = await p.textContent('#pickT'); await act(); await p.waitForTimeout(700);
    assert.notEqual(await p.textContent('#pickT'), t0, what + ': the range changed');
    const dy = await top(sel) - y0; assert.ok(Math.abs(dy) <= 2, `${what} moved by ${Math.round(dy)} px`);
  };
  await held('#shNext', () => p.click('#shNext'), '«المدى التالي»');
  await held('#shPrev', () => p.click('#shPrev'), '«المدى السابق»');
  await held('#rTo', () => p.selectOption('#rTo', '2'), '«إلى»');
  await held('#rFrom', () => p.selectOption('#rFrom', '1'), '«من»');
  await held('[data-unit="Q"]', () => p.click('[data-unit="Q"]'), 'the unit chip (drawn again itself)');
  await held('[data-unit="P"]', () => p.click('[data-unit="P"]'), 'the unit chip, back');
  assert.deepEqual(p.errors, []);
});

test('VIS-07: «اختبرني» is not offered for a range that wraps past the end (RNG-16), and comes back for an ordered one', async () => {
  const { p } = await page();
  await p.goto(FBASE + 'range/?m=quran'); await p.waitForSelector('#pp'); await p.waitForTimeout(300);
  await p.selectOption('#rFrom', '2'); await p.selectOption('#rTo', '1');
  assert.match(await p.textContent('#sum'), new RegExp(SR.wrap), 'a closed loop');
  assert.equal(await p.locator('#toTest').isHidden(), true, 'no one span of pages stands for it');
  await p.selectOption('#rTo', '3');
  assert.equal(await p.getAttribute('#toTest', 'href'), '/quiz/?by=page&from=3&to=4'.replace(/^\//, new URL(FBASE).pathname));
});

test('VIS-04 (review 2026-12-23): «آخر ما استمعت إليه» names what its tap opens — the range chosen last, not the one heard last', async () => {
  const { p } = await page();
  await p.goto(FBASE + 'range/?m=quran&u=P&a=2&b=3'); await p.waitForSelector('#pp');
  await p.click('#pp'); await p.waitForFunction(() => document.querySelector('#pp').dataset.s === 'pause', null, { timeout: 15000 }); await p.click('#pp');
  // the Tuhfa, opened from its card and not played: the tap on the hub opens it (range/?resume=1)
  await p.goto(FBASE + 'range/?m=tuhfa'); await p.waitForSelector('#pp'); await p.waitForTimeout(500);
  const tuhfa = await p.textContent('#pickT');
  await p.goto(FBASE); await settle(p);
  const row = p.locator('#contRow a.card[href$="range/?resume=1"]');
  assert.equal(await row.locator('.t .s').textContent(), tuhfa + S.listen.looping);
  await row.click(); await p.waitForSelector('#pp'); await p.waitForTimeout(500);
  assert.equal(await p.textContent('#pickT'), tuhfa, 'the tap opens the range named');
  assert.deepEqual(p.errors, []);
});

test('VIS-07 (review 2026-12-23): pinned at the foot of the screen the player is whole — rounded, over the home bar\'s inset — and a toast rises over it', async () => {
  const { p } = await page();
  await p.setViewportSize({ width: 390, height: 664 });
  await p.goto(FBASE + 'range/?m=quran&u=P&a=1&b=2'); await p.waitForSelector('#pp'); await p.waitForTimeout(300);
  // RNG-46: with no text above it, the player fits in its place on a phone; something tall above it stands for a long
  // range name or a large type size
  await p.evaluate(() => { document.querySelector('.pick').style.marginBlockEnd = '420px'; scrollTo(0, 0); }); await p.waitForTimeout(300);
  const pin = () => p.evaluate(() => { const nb = document.querySelector('.nowbar'), r = nb.getBoundingClientRect(), cs = getComputedStyle(nb.querySelector('.now'));
    return { on: nb.classList.contains('pin'), bottom: r.bottom, h: r.height, radius: cs.borderEndStartRadius, bh: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bh')), pad: getComputedStyle(document.querySelector('#units [data-unit]')).scrollMarginBlockEnd, inBar: getComputedStyle(document.querySelector('.nowbar button')).scrollMarginBlockEnd }; });
  const a = await pin();
  assert.ok(a.on && a.bottom <= 664 && a.radius !== '0px', JSON.stringify(a));
  assert.ok(Math.abs(a.bh - a.h) < 1, 'its height lifts the toasts'); assert.equal(a.pad, a.bh + 'px', 'and keeps a focused control clear of it'); assert.equal(a.inBar, '0px', 'not the controls inside the bar (focusing them must not scroll the page)');
  await p.evaluate(u => import(u).then(m => m.toast('—')), new URL('assets/js/core/ui.js', FBASE).href);
  const t = await p.$eval('.toast', e => e.getBoundingClientRect().bottom), pp = await p.$eval('#pp', e => e.getBoundingClientRect().top);
  assert.ok(t <= pp, `the toast (${t}) stays over the play button (${pp})`);
  // in its own place (not pinned at the foot): no lift, the card's own shape
  await p.evaluate(() => document.querySelector('.opts').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400);
  const b = await pin(); assert.ok(!b.on && b.bh === 0, JSON.stringify(b));
  assert.deepEqual(p.errors, []);
});
