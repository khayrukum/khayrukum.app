// TST-118: the page «عن السورة» `/sura/?s=<1…114>` (SUR-01…06, OFF-34, DATA-66) — owner 2026-12-24: «كمان صفحة «عن
// السورة»», and his answers with pictures the same day: the facts line «ومعاه ترتيب النزول», the outlines «مطوية».
// TST-119: the links to it (MSH-20 «C الاتنين»: the row under the mushaf page and the tapped verse's sheet; RNG-47
// «أيوه، زرار تالت»: the player; QZ-21: the end of a sura's fold in «قبل أن تبدأ»; HUB-15: one name everywhere).
// (TST-117 is kept for the collaborator's pull request #17.)
// Needs dist/ (npm run build), or KH_DIST=<a build>; the player runs on the media fixture (a copy of the site with audio).
// No line of «المختصر» and no fact is typed here: they are read from the stored sources.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { QZ } from '../../site/assets/js/core/strings.quiz.ar.js';
import { SU } from '../../site/assets/js/core/strings.sura.ar.js';
import { SR } from '../../site/assets/js/core/strings.range.ar.js';
import { MU } from '../../site/assets/js/core/strings.mushaf.ar.js';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { n } from '../../site/assets/js/core/fmt.js';
import { pageOf } from '../../site/assets/js/core/pages.js';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let axeSource = null; try { axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* not installed */ }
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const CFG = JSON.parse(fs.readFileSync(path.join(DIST, 'config.json'), 'utf8'));
const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', p), 'utf8'));
const meta = json('data/quran/meta.json'), SI = json('data/sura-info.json'), OI = json('data/outlines/index.json').suras;
const MOKH = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/source/mokhtasar/aims.json'), 'utf8'));
// Tanzil's metadata, read here by its rows' text (the importer runs the file): [start, ayas, order, rukus, name, …, type]
const TANZIL = [...fs.readFileSync(path.join(ROOT, 'data/source/quran-data.js'), 'utf8').split('QuranData.Sura')[1].split('];')[0]
  .matchAll(/^\s*\[(\d+), (\d+), (\d+), (\d+), '[^']+', "[^"]+", '[^']+', '(Meccan|Medinan)'\]/gm)].map(m => ({ ayas: +m[2], order: +m[3], type: m[5] }));
const name = s => meta.suras[s - 1].name;
const mokhLine = s => `${QZ.aimM} ${MOKH.aims[s - 1].text}${QZ.mokh} – ${MOKH.publisher} – QuranEnc.com – ${QZ.ver(MOKH.version)}`;
const biqaiLine = s => `${QZ.aim(name(s), QZ.books.masaid[0])} «${SI.suras[s - 1].biqai.text}» – ${QZ.books.masaid[1]}`;
const factsLine = s => SU.facts(SU.type[TANZIL[s - 1].type.toLowerCase()], n(TANZIL[s - 1].ayas), n(TANZIL[s - 1].order));
const AIM_M = '#suBody .aim:has(a[href^="https://quranenc.com/"])', AIM_B = '#suBody .aim:has(a[href^="https://shamela.ws/"])';

let browser, srv, BASE, site, fsrv, FBASE; const open = new Set();
before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST, { cacheControl: 'max-age=600' }); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  site = makeSite({});
  // RNG-17: a khatm du'a at the end of the fixture's second part (an extra of the recitation: not a verse of any sura)
  { const f = path.join(site.dir, 'data/audio/minshawi.json'), m = JSON.parse(fs.readFileSync(f, 'utf8')); m.items[1].extras = [{ id: 'dua-khatm', start: m.items[1].end, end: m.items[1].dur }]; fs.writeFileSync(f, JSON.stringify(m)); }
  fsrv = createServer(site.dir); await new Promise(r => fsrv.listen(0, r)); FBASE = `http://localhost:${fsrv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); fsrv?.close(); site?.cleanup(); });

async function page(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const openSura = async (p, s, base = BASE) => { await p.goto(base + 'sura/?s=' + s); await p.waitForSelector('#suFacts'); await settle(p); };
const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const offEdge = (p, sel) => p.$$eval(sel, els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length);
const where = p => p.evaluate(() => location.pathname.replace(/^\/+/, '') + location.search);
const hrefOf = async l => { const h = await l.getAttribute('href'); return h.replace(/^\/+/, ''); };
const folds = p => p.$$eval('#suOut details[data-fold]', ds => ds.map(d => [d.dataset.fold, d.open]));
const tops = (p, sels) => p.evaluate(q => q.map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round((r.top + scrollY) * 10) / 10, Math.round(r.height * 10) / 10]; }), sels);

// ---------- TST-118: the page ----------
test('DATA-66: the test reads 114 rows of Tanzil\'s metadata, and the shipped file holds them', () => {
  assert.equal(TANZIL.length, 114);
  SI.suras.forEach((x, i) => { assert.equal(x.type, TANZIL[i].type.toLowerCase(), `sura ${i + 1}`); assert.equal(x.order, TANZIL[i].order, `sura ${i + 1}`); assert.equal(meta.suras[i].ayas, TANZIL[i].ayas, `sura ${i + 1}`); });
});

test('SUR-01, SUR-02, SUR-03, SUR-06: النبأ — the title, the list of suras, the facts line, the two aim lines with their credits, the outline folded; the fold opens in place and is kept', async () => {
  assert.ok(OI.includes(78));
  const { p } = await page(); await openSura(p, 78);
  assert.equal(await p.locator('h1').count(), 1); assert.equal((await p.textContent('h1')).trim(), SU.pageTitle);
  assert.equal(await p.title(), SU.titleOf(name(78)));
  assert.equal(await where(p), 'sura/?s=78');
  assert.equal(await p.getAttribute('link[rel=canonical]', 'href'), 'https://khayrukum.app/sura/?s=78');
  assert.equal(await p.inputValue('#suSel'), '78'); assert.equal(await p.getAttribute('#suSel', 'aria-label'), SU.sel);
  assert.equal(await p.locator('#suSel option').count(), 114);
  assert.equal(await p.$eval('#suSel', e => e.selectedOptions[0].textContent), QZ.unit.sura(n(78), name(78)));
  assert.equal((await p.textContent('#suBody h2')).trim(), SU.h(name(78)));
  // SUR-06: «مكية – ٤٠ آية – ترتيبها في النزول ٨٠», computed here from Tanzil's file
  assert.equal((await p.textContent('#suFacts')).trim(), factsLine(78));
  assert.deepEqual([TANZIL[77].type, TANZIL[77].ayas, TANZIL[77].order], ['Meccan', 40, 80]);
  assert.ok(!/[0-9]/.test(await p.textContent('#suFacts')), 'Arabic digits (GEN-03)');
  // SUR-02: the same two lines as the fold of «قبل أن تبدأ», in the same order
  assert.deepEqual(await p.$$eval('#suBody > section.panel > *', e => e.map(x => (x.matches('.aim') ? 'aim' : x.id || x.tagName))), ['H2', 'suFacts', 'aim', 'aim']);
  const txt = (await p.locator(AIM_M).textContent()).trim();
  assert.equal(txt, mokhLine(78)); assert.ok(txt.includes(MOKH.aims[77].text));
  for (const w of ['مركز تفسير للدراسات القرآنية', 'QuranEnc.com', 'V1.0.0']) assert.ok(txt.includes(w), w);
  const a = p.locator(AIM_M + ' a');
  assert.equal(await a.getAttribute('href'), 'https://quranenc.com/ar/browse/arabic_mokhtasar/78');
  assert.equal(await a.getAttribute('rel'), 'noopener'); assert.equal(await a.getAttribute('target'), '_blank');
  assert.equal((await p.locator(AIM_B).textContent()).trim(), biqaiLine(78));
  assert.equal(await p.getAttribute(AIM_B + ' a', 'href'), SI.suras[77].biqai.src);
  // SUR-03: one section → one fold, closed, under the «ours» note; no open-all button for one fold
  assert.equal((await p.textContent('#suOut [role="note"]')).trim(), SU.ours);
  assert.deepEqual(await folds(p), [['s78', false]]);
  assert.equal((await p.textContent('#suOut summary')).trim(), QZ.sec('', name(78), n(1), n(40), ''));
  assert.equal(await p.locator('#suOut [data-folds]').count(), 0);
  assert.equal(await p.locator('#suOut li:visible').count(), 0);
  // it opens in place: nothing above it moves
  const above = ['#suSel', '#suBody > section.panel', '#suBody > nav.go', '#suOut [role="note"]', '#suOut summary'], t0 = await tops(p, above);
  await p.click('#suOut summary'); await p.waitForTimeout(200);
  assert.deepEqual(await tops(p, above), t0);
  assert.equal(await p.locator('#suOut li:visible').count(), json('data/outlines/078.json').sections[0].items.length);
  assert.deepEqual((await kv(p, 'sura:view')).fold, { s78: 1 }); assert.equal((await kv(p, 'sura:view')).s, 78);
  assert.ok(await noSideways(p)); assert.equal(await offEdge(p, '#main *'), 0);
  await p.setViewportSize({ width: 375, height: 800 }); await p.waitForTimeout(150); assert.ok(await noSideways(p), '375 px');
  await p.setViewportSize({ width: 320, height: 568 }); await p.waitForTimeout(150); assert.ok(await noSideways(p), '320 px'); assert.equal(await offEdge(p, '#main *'), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload(); await p.waitForSelector('#suOut details'); await settle(p);
  assert.deepEqual(await folds(p), [['s78', true]], 'open after a reload');
  // the home link above (IA-04), the footer below
  assert.equal(await p.locator('#homelink a').count(), 1); assert.equal(await p.locator('#footer nav a').count(), 3);
  assert.deepEqual(p.errors, []);
});

test('SUR-02, SUR-03: يس — a sura the index does not name (a fixture: every sura has an outline since 2026-12-24) shows the facts, both lines and the links, no heading of an outline and no empty box; its file is not asked for', async () => {
  assert.deepEqual(OI, Array.from({ length: 114 }, (_, i) => i + 1), 'every sura has an outline');
  const { ctx, p } = await page({ serviceWorkers: 'block' }); let asked = 0;
  await ctx.route('**/data/outlines/index.json', r => r.fulfill({ json: { schema: 'outline-index', version: '0', suras: OI.filter(s => s !== 36) } }));
  await ctx.route('**/data/outlines/036.json', r => { asked++; return r.abort(); });
  await openSura(p, 36);
  assert.equal(await p.title(), SU.titleOf(name(36)));
  assert.equal((await p.textContent('#suFacts')).trim(), factsLine(36));
  assert.equal((await p.locator(AIM_M).textContent()).trim(), mokhLine(36));
  assert.equal((await p.locator(AIM_B).textContent()).trim(), biqaiLine(36));
  assert.equal(await p.$eval('#suOut', e => e.childElementCount), 0);
  assert.equal(await p.$eval('#suOut', e => e.getBoundingClientRect().height), 0, 'no empty box');
  assert.equal(await p.locator('#main [role="note"], #main [role="status"]').count(), 0);
  assert.equal(await p.locator('#suBody nav.go a').count(), CFG.audio?.enabled ? 3 : 2);
  assert.equal(asked, 0, 'the file of a sura outside the index is not asked for');
  assert.deepEqual(p.errors, []);
});

test('SUR-02, SUR-06: every one of the 114 suras shows its facts and its line of «المختصر» as the sources have them', async () => {
  const { p } = await page(); await openSura(p, 1);
  for (let s = 1; s <= 114; s++) {
    await p.selectOption('#suSel', String(s));
    assert.equal((await p.textContent('#suFacts')).trim(), factsLine(s), `sura ${s}`);
    assert.equal(await p.$eval(AIM_M, e => e.firstChild.textContent), `${QZ.aimM} ${MOKH.aims[s - 1].text}`, `sura ${s}`);
    assert.equal(await p.locator(AIM_B).count(), 1, `sura ${s}`);
    assert.equal(await p.title(), SU.titleOf(name(s)));
  }
  assert.deepEqual(p.errors, []);
});

test('SUR-01: a missing or wrong `s` opens a real sura — الفاتحة on a first visit, then the sura last shown — and the address is made canonical', async () => {
  const { p } = await page();
  for (const q of ['?s=0', '?s=115', '?s=abc', '?s=2.5', '']) {
    await p.goto(BASE + 'sura/' + q); await p.waitForSelector('#suFacts');
    assert.equal(await where(p), 'sura/?s=1', q || 'no s'); assert.equal(await p.inputValue('#suSel'), '1');
    assert.equal((await p.textContent('#suBody h2')).trim(), SU.h(name(1)));
  }
  await openSura(p, 36);
  await p.goto(BASE + 'sura/'); await p.waitForSelector('#suFacts');
  assert.equal(await where(p), 'sura/?s=36', 'the sura last shown'); assert.equal(await p.inputValue('#suSel'), '36');
  await p.goto(BASE + 'sura/?s=999'); await p.waitForSelector('#suFacts'); assert.equal(await where(p), 'sura/?s=36');
  // a variant of the address (IA-01)
  await p.goto(BASE + 'sura/index.html?s=5&x=1'); await p.waitForSelector('#suFacts');
  assert.equal(await where(p), 'sura/?s=5'); assert.equal((await p.textContent('#suBody h2')).trim(), SU.h(name(5)));
  assert.deepEqual(p.errors, []);
});

test('SUR-01, SUR-03, SUR-05: the list changes the sura in place — no reload, the list stays under the finger and keeps the focus; البقرة is a fold per section, all closed, with «افتح الكل»; its quotations are Tanzil\'s words', async () => {
  const { p } = await page(); await openSura(p, 2);
  const o = json('data/outlines/002.json');
  assert.deepEqual(await folds(p), o.sections.map(x => ['2:' + x.from, false]));
  assert.equal((await p.textContent('#suOut summary')).trim(), QZ.sec(n(o.sections[0].rub), name(2), n(o.sections[0].from), n(o.sections[0].to), o.sections[0].title));
  assert.equal((await p.textContent('#suOut [data-folds]')).trim(), S.exam.openAll);
  await p.click('#suOut [data-folds]'); await p.waitForTimeout(200);
  assert.ok((await folds(p)).every(x => x[1])); assert.equal((await p.textContent('#suOut [data-folds]')).trim(), S.exam.closeAll);
  assert.equal(Object.keys((await kv(p, 'sura:view')).fold).length, o.sections.length);
  // rule 4: a quotation inside an item is the sura's own text, drawn by reference
  const q = await p.$$eval('#suOut li .qf', e => e.map(x => x.textContent));
  assert.ok(q.length > 0); const text = json('data/quran/002.json').ayat.join(' ');
  for (const t of q.map(sourceOf(DIST))) assert.ok(text.includes(t), t);
  assert.ok(!(await p.textContent('#suOut')).includes('[['), 'no unresolved reference');
  assert.ok(await noSideways(p)); assert.equal(await offEdge(p, '#suOut *'), 0);
  // scrolled a little, the list still in view; a short sura is chosen: the list does not move
  await p.evaluate(() => { window.__same = 1; scrollTo(0, 120); }); await p.focus('#suSel');
  const y0 = await p.$eval('#suSel', e => e.getBoundingClientRect().top);
  await p.selectOption('#suSel', '36'); await p.waitForTimeout(200);
  assert.ok(Math.abs(await p.$eval('#suSel', e => e.getBoundingClientRect().top) - y0) <= 0.5, 'the list stayed where it was');
  assert.equal(await p.evaluate(() => window.__same), 1, 'no reload');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'suSel');
  assert.equal(await where(p), 'sura/?s=36'); assert.equal(await p.title(), SU.titleOf(name(36)));
  assert.equal((await p.textContent('#suBody h2')).trim(), SU.h(name(36)));
  // يس has its own outline (all 114 since 2026-12-24): its folds, all closed — not البقرة's, left open
  await p.waitForSelector('#suOut details[data-fold^="36:"]');
  assert.deepEqual(await folds(p), json('data/outlines/036.json').sections.map(x => ['36:' + x.from, false]));
  assert.ok(Math.abs(await p.$eval('#suSel', e => e.getBoundingClientRect().top) - y0) <= 0.5, 'the list stayed where it was when the outline came');
  assert.equal((await kv(p, 'sura:view')).s, 36);
  // back to البقرة: its folds are as they were left
  await p.selectOption('#suSel', '2'); await p.waitForSelector('#suOut details');
  assert.ok((await folds(p)).every(x => x[1]));
  assert.deepEqual(p.errors, []);
});

test('SUR-04: the row leads to the same sura — «في المصحف» on its first page, «اختبرني» on the sura; «▶ اسمع» only in a build with audio', async () => {
  const { p } = await page(); await openSura(p, 78);
  const row = '#suBody nav.go';
  assert.equal(await p.getAttribute(row, 'aria-label'), S.go.label);
  const want = [['listen', 'range/?m=quran&u=S&a=78&b=78'], ['mushaf', 'mushaf/?p=' + pageOf(meta, 78, 1).page], ['test', 'quiz/?by=sura&from=78&to=78']].filter(x => CFG.audio?.enabled || x[0] !== 'listen');
  assert.equal(pageOf(meta, 78, 1).page, 582);
  assert.deepEqual(await p.$$eval(row + ' a', a => a.map(x => [x.dataset.k, x.getAttribute('href').replace(/^\/+/, ''), x.textContent.trim()])), want.map(([k, u]) => [k, u, S.go[k]]));
  await p.click(row + ' [data-k="test"]'); await p.waitForSelector('#rounds .rt');
  assert.equal(await p.getAttribute('[data-kind="sura"]', 'aria-pressed'), 'true'); assert.equal(await p.inputValue('#qzA'), '78'); assert.equal(await p.inputValue('#qzB'), '78');
  await p.goBack(); await p.waitForSelector('#suFacts'); assert.equal(await where(p), 'sura/?s=78', 'back: the same sura');
  if (CFG.mushaf?.enabled) {
    await p.click(row + ' [data-k="mushaf"]'); await p.waitForSelector('.mu-l .w', { state: 'attached' });
    assert.equal(await p.inputValue('#muPg'), n(582)); assert.equal(await p.inputValue('#muSu'), '78');
  }
  assert.deepEqual(p.errors, []);
});

test('SUR-04: with audio, «▶ اسمع» opens the player on the sura', async () => {
  const { p } = await page(); await openSura(p, 1, FBASE);
  const a = p.locator('#suBody nav.go a');
  assert.deepEqual(await a.evaluateAll(x => x.map(e => e.dataset.k)), ['listen', 'mushaf', 'test']);
  assert.equal(await hrefOf(a.first()), 'range/?m=quran&u=S&a=1&b=1');
  assert.equal(await offEdge(p, '#suBody nav.go a'), 0, 'the row of three fits at 390 px');
  await a.first().click(); await p.waitForSelector('#pickT'); await settle(p);
  assert.equal((await p.textContent('#pickT')).trim(), name(1));
  assert.deepEqual(p.errors, []);
});

test('SUR-05: the page is drawn at once; the outline comes after and goes under what is there — nothing above it moves', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });
  let let_go; const held = new Promise(r => { let_go = r; });
  await ctx.route('**/data/outlines/078.json', async r => { await held; r.continue(); });
  await p.goto(BASE + 'sura/?s=78'); await p.waitForSelector('#suFacts'); await p.waitForTimeout(300);
  assert.equal(await p.$eval('#suOut', e => e.childElementCount), 0, 'the outline is still coming');
  assert.equal(await p.locator(AIM_M).count(), 1, 'the two lines do not wait for it'); assert.equal(await p.locator('#suBody nav.go a').count(), CFG.audio?.enabled ? 3 : 2);
  const above = ['#homelink', 'h1', '#suSel', '#suBody > section.panel', '#suFacts', '#suBody > nav.go'], t0 = await tops(p, above);
  let_go(); await p.waitForSelector('#suOut details');
  assert.deepEqual(await tops(p, above), t0);
  assert.deepEqual(p.errors, []);
});

test('OFF-34: first visit, then offline — a sura never opened shows its facts, both lines and its links; an outline not on the device is said so, and comes by itself when the connection is back', async () => {
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  for (const f of ['sura/index.html', 'assets/js/pages/sura.js', 'assets/js/core/strings.sura.ar.js', 'data/sura-info.json', 'data/outlines/index.json']) assert.ok(sw.includes(`"${f}"`), f + ' is in the precache list');
  const pre = json('data/quran/source.json').precache, later = OI.find(s => !pre.includes(s));
  assert.ok(later, 'the test needs a sura with an outline that is not precached');
  const { ctx, p } = await page(); await p.goto(BASE); await settle(p);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await p.waitForFunction(async () => !!(await caches.match(new URL('sura/index.html', location.href).href)) && !!(await caches.match(new URL('data/sura-info.json', location.href).href)), null, { timeout: 30000 });
  await ctx.setOffline(true);
  await p.goto(BASE + 'sura/?s=36'); await p.waitForSelector('#suFacts');
  assert.equal((await p.textContent('#suFacts')).trim(), factsLine(36));
  assert.equal((await p.locator(AIM_M).textContent()).trim(), mokhLine(36)); assert.equal((await p.locator(AIM_B).textContent()).trim(), biqaiLine(36));
  // a precached sura with an outline: whole offline
  await p.selectOption('#suSel', '78'); await p.waitForSelector('#suOut details');
  // one whose outline was never read: the sentence in its place, the rest of the page works
  await p.selectOption('#suSel', String(later)); await p.waitForSelector('#suOut [role="status"]');
  assert.equal((await p.textContent('#suOut [role="status"]')).trim(), SU.offline); assert.equal(await p.locator('#suOut [data-retry]').count(), 1);
  assert.equal((await p.locator(AIM_M).textContent()).trim(), mokhLine(later)); assert.equal(await p.locator('#suOut details').count(), 0);
  assert.equal(await p.locator('#main [role="alert"]').count(), 0); assert.deepEqual(p.errors, []);
  // (measured from the top of the page's own content: the site's «offline» banner above it goes when the connection is back, OFF-24)
  const rel = async () => { const t = await tops(p, ['#main', '#suSel', '#suBody > section.panel', '#suBody > nav.go']); return t.slice(1).map(x => x[0] - t[0][0]); }, t0 = await rel();
  await ctx.setOffline(false); await p.waitForSelector('#suOut details', { timeout: 15000 });
  assert.equal(await p.locator('#suOut [role="status"]').count(), 0);
  (await rel()).forEach((y, i) => assert.ok(Math.abs(y - t0[i]) <= 0.5, `it fills in under what was there (${i}: ${t0[i]} → ${y})`));
  assert.deepEqual(p.errors, []);
});

test('OFF-34: an outline that cannot be read while online is said so without blaming the connection, and «أعد المحاولة» loads it', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });
  let fail = true; await ctx.route('**/data/outlines/078.json', r => (fail ? r.abort() : r.continue()));
  await p.goto(BASE + 'sura/?s=78'); await p.waitForSelector('#suOut [role="status"]');
  assert.equal((await p.textContent('#suOut [role="status"]')).trim(), SU.noOutline); assert.ok(!SU.noOutline.includes('الاتصال'));
  assert.equal((await p.textContent('#suOut [data-retry]')).trim(), QZ.retry);
  assert.equal((await p.locator(AIM_M).textContent()).trim(), mokhLine(78), 'the rest of the page is there');
  // still failing: the sentence and the button stay, the focus on the button
  await p.click('#suOut [data-retry]'); await p.waitForTimeout(300);
  assert.equal(await p.locator('#suOut [data-retry]').count(), 1); assert.equal(await p.evaluate(() => document.activeElement.matches('[data-retry]')), true);
  fail = false; await p.click('#suOut [data-retry]'); await p.waitForSelector('#suOut details');
  assert.equal(await p.locator('#suOut [role="status"], #suOut [data-retry]').count(), 0);
  assert.deepEqual(p.errors, []);
});

test('SUR-01: the sura shown is saved before its outline is awaited', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });
  await ctx.route('**/data/outlines/078.json', () => {});   // never answered
  await p.goto(BASE + 'sura/?s=78'); await p.waitForSelector('#suFacts'); await p.waitForTimeout(300);
  assert.equal((await kv(p, 'sura:view'))?.s, 78);
  assert.deepEqual(p.errors, []);
});

test('SUR-05: when the aims file cannot be read the page says so and offers to load again — no empty page, no error', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });
  await ctx.route('**/data/sura-info.json', r => r.abort());
  await p.goto(BASE + 'sura/?s=78'); await p.waitForSelector('#main [role="alert"]');
  assert.ok((await p.textContent('#main [role="alert"]')).includes(SU.failed)); assert.equal(await p.locator('#main [role="alert"] a').count(), 1);
  assert.deepEqual(p.errors, []);
});

test('SUR (NFR-A11Y-01/02): axe finds nothing serious on النبأ with its fold open and on البقرة, light and dark; one h1; targets of 24 px', { skip: !axeSource && 'axe-core not installed' }, async () => {
  const found = [];
  for (const scheme of ['light', 'dark']) {
    const { p } = await page({ viewport: { width: 375, height: 800 }, colorScheme: scheme });
    for (const s of [78, 2, 36]) {
      await openSura(p, s); if (s !== 36) { await p.click('#suOut summary'); await p.waitForTimeout(150); }
      await p.addScriptTag({ content: axeSource }).catch(async () => { await p.evaluate(axeSource); });
      const v = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map(x => ({ id: x.id, impact: x.impact, n: x.nodes.length, t: x.nodes[0]?.target })));
      v.filter(x => x.impact === 'serious' || x.impact === 'critical').forEach(x => found.push(`${scheme} ${s}: ${x.id} (${x.n}) ${JSON.stringify(x.t)}`));
      assert.equal(await p.locator('h1').count(), 1);
      const small = await p.$$eval('#main select, #main summary, #main a, #main button', e => e.filter(x => x.offsetParent !== null).map(x => x.getBoundingClientRect()).filter(r => r.width < 24 || r.height < 24).length);
      assert.equal(small, 0, `${scheme} ${s}: targets smaller than 24 px`);
    }
  }
  assert.deepEqual(found, []);
});

// ---------- TST-119: the links ----------
test('MSH-20: the row under the mushaf page ends with «عن السورة» of the page\'s sura; it opens the page, and «رجوع» returns to the same mushaf page', { skip: !CFG.mushaf?.enabled && 'no mushaf in this build' }, async () => {
  const { p } = await page(); await p.goto(BASE + 'mushaf/?p=582'); await p.waitForSelector('.mu-l .w', { state: 'attached' }); await settle(p);
  const a = p.locator('#muGo a');
  assert.deepEqual(await a.evaluateAll(x => x.map(e => e.dataset.k)), [...(CFG.audio?.enabled ? ['listen'] : []), 'test', 'about']);
  const l = p.locator('#muGo [data-k="about"]');
  assert.equal((await l.textContent()).trim(), S.go.about); assert.equal(await hrefOf(l), 'sura/?s=78');
  assert.equal(await l.getAttribute('aria-label'), S.go.aboutOf(name(78))); assert.ok(S.go.aboutOf(name(78)).startsWith(S.go.about), 'the visible name is in the spoken one');
  for (const w of [390, 375, 320]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(200); assert.equal(await offEdge(p, '#muGo a'), 0, `${w} px`); assert.ok(await noSideways(p), `${w} px`); }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
  await p.locator('.swh').click({ timeout: 1000 }).catch(() => {});
  await l.click(); await p.waitForSelector('#suFacts');
  assert.equal(await where(p), 'sura/?s=78'); assert.equal((await p.textContent('#suBody h2')).trim(), SU.h(name(78)));
  await p.goBack(); await p.waitForSelector('.mu-l .w', { state: 'attached' }); await settle(p);
  assert.equal(await p.inputValue('#muPg'), n(582), 'the same mushaf page');
  // hidden with the other links in «ملء الشاشة»
  await p.click('#muFull'); await p.waitForTimeout(300);
  assert.equal(await p.locator('#muGo a:visible').count(), 0);
  assert.deepEqual(p.errors, []);
});

test('MSH-20: on a page of three suras the link is the first sura\'s, then the tapped verse\'s — in the row and in the verse\'s sheet; it follows a page turn', { skip: !CFG.mushaf?.enabled && 'no mushaf in this build' }, async () => {
  const { p } = await page(); await p.goto(BASE + 'mushaf/?p=604'); await p.waitForSelector('.mu-l .w', { state: 'attached' }); await settle(p);
  await p.locator('.swh').click({ timeout: 1000 }).catch(() => {});
  const row = p.locator('#muGo [data-k="about"]'), sheet = p.locator('#muTaf [data-k="about"]');
  assert.equal(await hrefOf(row), 'sura/?s=112'); assert.equal(await row.getAttribute('aria-label'), S.go.aboutOf(name(112)));
  assert.equal(await sheet.count(), 0);
  await p.locator('.mt-pg[data-p="604"] .w[data-v="113:2"]').first().click(); await p.waitForTimeout(400);
  assert.equal(await hrefOf(row), 'sura/?s=113');
  assert.equal(await sheet.count(), 1); assert.equal((await sheet.textContent()).trim(), S.go.about);
  assert.equal(await hrefOf(sheet), 'sura/?s=113'); assert.equal(await sheet.getAttribute('aria-label'), S.go.aboutOf(name(113)));
  const bb = await sheet.boundingBox(), sh = await p.locator('#muTaf').boundingBox();
  assert.ok(bb.height >= 24 && bb.width >= 24 && bb.x >= 0 && bb.x + bb.width <= 390 && bb.width < sh.width / 2, 'a button at the start of the sheet, not stretched');
  // the sheet's text arriving does not move the link out of the sheet's flow: it is there once the tafsir is
  await p.waitForFunction(t => !document.querySelector('#muTaf p').textContent.includes(t), MU.tafLoading); assert.equal(await sheet.count(), 1);
  await sheet.click(); await p.waitForSelector('#suFacts'); assert.equal(await where(p), 'sura/?s=113');
  await p.goBack(); await p.waitForSelector('.mu-l .w', { state: 'attached' }); await settle(p);
  assert.equal(await p.inputValue('#muPg'), n(604), 'the same mushaf page');
  // the sheet closed (or never opened): the page's first sura again; a page turned: that page's
  if (await p.locator('#muTafX').count()) { await p.click('#muTafX'); await p.waitForTimeout(200); }
  assert.equal(await hrefOf(p.locator('#muGo [data-k="about"]')), 'sura/?s=112');
  await p.click('#muPrev'); await p.waitForFunction(v => document.querySelector('#muPg').value === v, n(603)); await settle(p);
  assert.equal(await hrefOf(p.locator('#muGo [data-k="about"]')), 'sura/?s=' + meta.pages[602][0]);
  assert.equal(meta.pages[602][0], 109);
  assert.deepEqual(p.errors, []);
});

// «المصحف» of the build with the fixture's recitation: the build's config says «audio», its audio data come from the media fixture
async function mushafWithAudio(opts = {}) {
  const { ctx, p } = await page({ serviceWorkers: 'block', ...opts });
  await ctx.route('**/config.json', r => r.fulfill({ json: { ...CFG, audio: { ...CFG.audio, enabled: true } } }));
  await ctx.route('**/data/audio/**', async r => { const u = new URL(r.request().url()); r.fulfill({ response: await ctx.request.get(FBASE + u.pathname.replace(/^\/+/, '')) }); });
  return { ctx, p };
}
test('MSH-20: a verse marked by the player\'s hand-over counts only while it is on a shown face — after a page turn the link is the new page\'s sura; the row of three links fits at 320 px', { skip: !CFG.mushaf?.enabled && 'no mushaf in this build' }, async () => {
  const { p } = await mushafWithAudio(); await p.goto(BASE + 'mushaf/?from=2:6&to=2:25&at=2:6'); await p.waitForSelector('.mu-l .w.on', { state: 'attached' }); await settle(p);
  await p.locator('.swh').click({ timeout: 1000 }).catch(() => {});
  assert.equal(await p.inputValue('#muPg'), n(3)); assert.equal(await p.locator('#muTaf').isHidden(), true, 'marked, no sheet');
  const about = () => hrefOf(p.locator('#muGo [data-k="about"]'));
  assert.equal(await about(), 'sura/?s=2');
  assert.deepEqual(await p.$$eval('#muGo a', x => x.map(e => e.dataset.k)), ['listen', 'test', 'about']);
  for (const w of [390, 375, 320]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(200); assert.equal(await offEdge(p, '#muGo a'), 0, `${w} px`); assert.ok(await noSideways(p), `${w} px`); }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
  for (const pg of [2, 1]) { await p.click('#muPrev'); await p.waitForFunction(v => document.querySelector('#muPg').value === v, n(pg)); }
  await settle(p);
  assert.equal(await p.locator('.w.on:visible').count(), 0, 'the marked verse is not on this page');
  assert.equal(await about(), 'sura/?s=1', 'the page\'s own sura, not the marked verse\'s');
  assert.equal(await p.getAttribute('#muGo [data-k="about"]', 'aria-label'), S.go.aboutOf(name(1)));
  // back on its page the marked verse counts again
  for (const pg of [2, 3]) { await p.click('#muNext'); await p.waitForFunction(v => document.querySelector('#muPg').value === v, n(pg)); }
  await settle(p); assert.equal(await about(), 'sura/?s=2');
  assert.deepEqual(p.errors, []);
});

test('MSH-20: two faces shown — the link is the first sura of the right face, whichever face the place is on', { skip: !CFG.mushaf?.enabled && 'no mushaf in this build' }, async () => {
  const { p } = await page({ viewport: { width: 1280, height: 800 } });
  await p.goto(BASE + 'mushaf/?p=604'); await p.waitForSelector('.mt-pg[data-p="603"] .w', { state: 'attached' }); await settle(p);
  assert.equal(await p.locator('.mt-pg:visible').count(), 2);
  assert.equal(await hrefOf(p.locator('#muGo [data-k="about"]')), 'sura/?s=' + meta.pages[602][0]);
  assert.deepEqual(p.errors, []);
});

test('RNG-47: the player has «عن السورة» for a Quran range — its first sura — beside «اختبرني»; none for the Tuhfa; it leaves the player and «رجوع» returns to the same range', async () => {
  const { p } = await page(); await p.goto(FBASE + 'range/?m=quran&u=P&a=1&b=1'); await p.waitForSelector('#toAbout'); await settle(p);
  const a = p.locator('#toAbout');
  assert.equal(await a.isVisible(), true); assert.equal((await a.textContent()).trim(), S.go.about); assert.equal(await hrefOf(a), 'sura/?s=1');
  assert.deepEqual(await p.$$eval('.tools > a', x => x.map(e => e.id)), ['toMushaf', 'toTest', 'toAbout']);
  // pages 3–4 are al-Baqarah
  await p.selectOption('#rFrom', { index: 2 }); await p.selectOption('#rTo', { index: 3 }); await p.waitForTimeout(300);
  assert.equal(await hrefOf(a), 'sura/?s=2'); const range = (await p.textContent('#pickT')).trim();
  // the row of three (the fixture has no mushaf: its link is shown here to measure the row) wraps and stays inside the card
  for (const w of [390, 375, 320]) {
    await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => { document.querySelector('#toMushaf').hidden = false; }); await p.waitForTimeout(200);
    assert.equal(await offEdge(p, '.tools > a'), 0, `${w} px`); assert.ok(await noSideways(p), `${w} px`);
    const small = await p.$$eval('.tools > a', e => e.map(x => x.getBoundingClientRect()).filter(r => r.height < 24 || r.width < 24).length); assert.equal(small, 0);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await a.click(); await p.waitForSelector('#suFacts'); assert.equal(await where(p), 'sura/?s=2');
  await p.goBack(); await p.waitForSelector('#pickT'); await settle(p);
  assert.equal((await p.textContent('#pickT')).trim(), range, 'the same range');
  // RNG-17: the khatm du'a is not of a sura — no «عن السورة» (and no «اختبرني») for it
  await p.goto(FBASE + 'range/?m=quran&u=P&a=1&b=1'); await p.waitForSelector('#toAbout'); await settle(p);
  const last = (await p.locator('#rFrom option').count()) - 1;
  assert.equal((await p.locator('#rFrom option').nth(last).textContent()).trim(), SR.extra['dua-khatm']);
  await p.selectOption('#rFrom', { index: last }); await p.waitForTimeout(300);
  assert.equal(await p.locator('#toAbout').isHidden(), true); assert.equal(await p.locator('#toTest').isHidden(), true);
  await p.selectOption('#rFrom', { index: 0 }); await p.waitForTimeout(300);
  assert.equal(await p.locator('#toAbout').isVisible(), true); assert.equal(await hrefOf(p.locator('#toAbout')), 'sura/?s=1');
  // the Tuhfa: no such link
  await p.goto(FBASE + 'range/?m=tuhfa'); await p.waitForSelector('#toTest'); await settle(p);
  assert.equal(await p.locator('#toAbout').isHidden(), true); assert.equal(await p.locator('#toTest').isVisible(), true);
  assert.deepEqual(p.errors, []);
});

test('QZ-21: every sura\'s fold in «قبل أن تبدأ» ends with «عن السورة ←», which opens that sura\'s page', async () => {
  const { p } = await page(); await p.goto(BASE + 'quiz/?by=sura&from=35&to=37'); await p.waitForSelector('#rounds .rt'); await settle(p);
  await p.click('#tab-summary'); await p.waitForTimeout(300);
  const links = await p.$$eval('#qs > details[data-fold]', ds => ds.map(d => { const a = d.lastElementChild.querySelector('a'); return [d.dataset.fold, a?.getAttribute('href').replace(/^\/+/, ''), a?.textContent.trim(), d.lastElementChild.tagName]; }));
  assert.deepEqual(links, [35, 36, 37].map(s => ['s' + s, 'sura/?s=' + s, QZ.about, 'P']));
  await p.click('#qs details[data-fold="s36"] > summary'); await p.waitForTimeout(150);
  const a = p.locator('#qs details[data-fold="s36"] > p:last-child a'); const bb = await a.boundingBox(); assert.ok(bb.height >= 24 && bb.width >= 24, 'a tap target');
  await a.click(); await p.waitForSelector('#suFacts'); assert.equal(await where(p), 'sura/?s=36');
  await p.goBack(); await p.waitForSelector('#rounds .rt'); await settle(p);
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true'); assert.equal(await p.$eval('#qs details[data-fold="s36"]', d => d.open), true, 'back: the fold as it was left');
  assert.deepEqual(p.errors, []);
});

test('HUB-15: one name — «عن السورة» is the page\'s title and the name of every link to it; the hub has no card for it; «عن التطبيق» says where the facts come from', async () => {
  assert.equal(S.go.about, SU.pageTitle); assert.ok(QZ.about.startsWith(SU.pageTitle));
  assert.match(fs.readFileSync(path.join(ROOT, 'site/sura/index.html'), 'utf8'), new RegExp(`<title>${SU.pageTitle}</title>[\\s\\S]*<h1 id="title">${SU.pageTitle}</h1>`));
  const { p } = await page(); await p.goto(BASE); await settle(p);
  assert.equal(await p.locator('#main a[href*="sura/"]').count(), 0, 'no hub card (owner 2026-12-24: «لأ»)');
  await p.goto(BASE + 'about/'); await settle(p);
  const t = await p.textContent('#main'); assert.ok(t.includes(P.about.suraFacts));
  for (const w of ['عن السورة', 'ترتيبها في النزول', 'مشروع تنزيل', 'أحد الترتيبات']) assert.ok(P.about.suraFacts.includes(w), w);
  assert.deepEqual(p.errors, []);
});
