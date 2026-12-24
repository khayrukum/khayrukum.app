// v3.0 (usability review 2026-12-22; owner: «في سهولة الاستخدام ان المستخدم يفهم الخريطة بسهوله»): the hub ordered by
// what the reader does (HUB-11), «تابِع» (HUB-12), the pages of one stretch leading to each other (HUB-13, HUB-14), the
// record's questions of «اختبار أي مدى» (HIS-12, HIS-13), «احفظ المصحف كله» (OFF-30, OFF-31) and a span that cannot be
// read offline (QZ-18). Needs dist/ (npm run build); HUB-14 runs on the media fixture (a copy of the site with audio).
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';
import { SH } from '../../site/assets/js/core/strings.hub.ar.js';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { start as planStart, today } from '../../site/assets/js/core/hifz-logic.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'); // KH_DIST: a scratch build
const CFG = JSON.parse(fs.readFileSync(path.join(DIST, 'config.json'), 'utf8'));
let browser, srv, BASE, site, fsrv, FBASE; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST, { cacheControl: 'max-age=600' }); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  site = makeSite({ husary: true }); fsrv = createServer(site.dir); await new Promise(r => fsrv.listen(0, r)); FBASE = `http://localhost:${fsrv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); fsrv?.close(); site?.cleanup(); });

async function page() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 664 } }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
async function seed(p, base, { kvs = {}, evs = [] }) {
  await p.goto(base + 'config.json');
  await p.evaluate(({ kvs, evs }) => new Promise((res, rej) => {
    const r = indexedDB.open('khayrukum', 1);
    r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); const ev = db.createObjectStore('events', { keyPath: 'id' }); ev.createIndex('t', 't'); ev.createIndex('qid', 'qid'); ev.createIndex('src', 'src'); };
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const db = r.result, tx = db.transaction(['kv', 'events'], 'readwrite'); for (const [k, v] of Object.entries(kvs)) tx.objectStore('kv').put(v, k); for (const e of evs) tx.objectStore('events').put(e); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); };
  }), { kvs, evs });
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const hrefs = (p, sel) => p.$$eval(sel, a => a.map(x => new URL(x.href).pathname.replace(/^\/+/, '') + new URL(x.href).search));
const L = a => a.filter(u => CFG.audio?.enabled || !u.startsWith('range/'));   // «▶ اسمع» only with audio (AUD-40)
const plan = () => {
  const T = today(), s = planStart({ preset: 'normal', min: 40, nw: 2, sday: 6, partner: false, anchor: null, groups: [{ pair: 1, pages: [50, 51, 52, 100, 101], str: 'weak' }], mist: [], next: 201 }, T);
  for (const p of [50, 51, 52]) Object.assign(s.pages[p], { t: 'near', S: 3, last: T - 10, learned: T - 40, n: 3, prov: false, hist: ['ok'] });
  for (const p of [100, 101]) Object.assign(s.pages[p], { t: 'far', S: 3, last: T - 40, C: 30, prov: true });
  return s;
};

test('HUB-11: the hub\'s sections, in the order of what the reader does; «مراجعة الأخطاء» is no longer «وِرد اليوم»', async () => {
  const { p } = await page(); await p.goto(BASE); await settle(p);
  const heads = await p.$$eval('#main section.sec:not([hidden]) > h2', h => h.map(x => x.textContent.trim()));
  assert.deepEqual(heads, [SH.secToday, SH.secQuran, SH.secTuhfa, SH.secMine], 'nothing to continue on a first visit: ' + heads);
  const cards = await hrefs(p, '#main section.sec a.card');
  assert.deepEqual(cards.slice(0, 3), ['plan/', 'random/?due=1', 'random/']);
  assert.ok(cards.includes('quiz/') && cards.includes('matn/') && cards.includes('exam/?id=tuhfa') && cards.at(-1) === 'history/', cards.join(' '));
  if (CFG.mushaf?.enabled) assert.equal(cards[3], 'mushaf/');
  assert.equal((await p.textContent('a[href$="random/?due=1"] b')).trim(), SH.due);
  assert.equal(SH.due, 'مراجعة الأخطاء'); assert.equal(S.titles.due, 'مراجعة الأخطاء');
  assert.deepEqual(p.errors, []);
});

test('HUB-12: «تابِع» lists today\'s pages of the plan and the mushaf page left, one tap each', async () => {
  const { p } = await page();
  await seed(p, BASE, { kvs: { 'plan:hifz': plan(), 'ui:mushaf': { p: 300 } } });
  await p.goto(BASE); await settle(p); await p.waitForSelector('#cont:not([hidden])');
  const links = await hrefs(p, '#contRow a');
  assert.deepEqual(links, ['plan/', ...(CFG.mushaf?.enabled ? ['mushaf/?p=300'] : [])]);
  // VIS-04 (owner 2026-12-23, «اعملهم»): the five pages named as their runs, the bar under them counts what is done
  assert.match(await p.textContent('#contRow'), /وِرد اليوم: ص ٥٠–٥٢، ١٠٠–١٠١أتممتَ ٠ من ٥/);
  if (CFG.mushaf?.enabled) assert.match(await p.textContent('#contRow'), /المصحف: الصفحة ٣٠٠/);
});

test('HUB-13: a page of «خطة الحفظ» leads to hearing it, reading it and being tested on it; «اختبار أي مدى» back to the first two', async () => {
  const { p } = await page();
  await seed(p, BASE, { kvs: { 'plan:hifz': plan() } });
  await p.goto(BASE + 'plan/'); await settle(p); await p.waitForSelector('#pc-50');
  assert.deepEqual(await hrefs(p, '#pc-50 nav.go a'), L(['range/?m=quran&u=P&a=50&b=50', 'mushaf/?p=50', 'quiz/?by=page&from=50&to=50']));
  // the stretch of «البعيد», as one range
  assert.ok((await hrefs(p, 'nav.go a')).includes('quiz/?by=page&from=100&to=101'), 'the far run 100–101');
  await p.click('#pc-50 nav.go a[href*="quiz/"]'); await p.waitForSelector('#qs article.q');
  assert.equal(await p.inputValue('#qzA'), '50');
  assert.deepEqual(await hrefs(p, '#qzGo a'), L(['range/?m=quran&u=P&a=50&b=50', 'mushaf/?p=50']));
  await p.goto(BASE + 'quiz/?by=juz&from=2&to=2'); await settle(p); await p.waitForSelector('#qs article.q');
  assert.deepEqual(await hrefs(p, '#qzGo a'), L(['range/?m=quran&u=P&a=22&b=41', 'mushaf/?p=22']), 'the juz\' as its pages');
  assert.deepEqual(p.errors, []);
});

test('HUB-14: «range/?m=quran&u=P&a=…&b=…» opens on that range of the reciter chosen, and keeps it', async () => {
  const { p } = await page();
  await seed(p, FBASE, { kvs: { 'ui:reciter': 'husary' } });
  await p.goto(FBASE + 'range/?m=quran&u=P&a=2&b=3'); await p.waitForSelector('#rFrom option', { state: 'attached' });
  assert.deepEqual(await p.$$eval('[data-mat][aria-pressed="true"]', b => b.map(x => x.dataset.mat)), ['husary']);
  assert.deepEqual(await p.$$eval('[data-unit][aria-pressed="true"]', b => b.map(x => x.dataset.unit)), ['P']);
  const sel = async id => p.$eval(id, s => s.options[s.selectedIndex].textContent);
  assert.match(await sel('#rFrom'), /^ص ٢ /); assert.match(await sel('#rTo'), /^ص ٣ /);
  await p.goto(FBASE + 'range/'); await p.waitForSelector('#rFrom option', { state: 'attached' });
  assert.match(await sel('#rFrom'), /^ص ٢ /, 'kept as the page\'s choice');
  // a range not in the material is left alone
  await p.goto(FBASE + 'range/?m=quran&u=P&a=900&b=901'); await p.waitForSelector('#rFrom option', { state: 'attached' });
  assert.match(await sel('#rFrom'), /^ص ٢ /); await p.getByText('هذا الموضع غير مسجَّل').waitFor();
  assert.deepEqual(p.errors, []);
});

test('RNG-43, RNG-44: «آخر ما استمعت إليه» shows the ranges of the material chosen only; the page offers the reciters, not the material', async () => {
  const { p } = await page();
  const recent = [{ m: 'tuhfa', u: 'B', a: 1, b: 2 }, { m: 'husary', u: 'P', a: 2, b: 2 }, { m: 'minshawi', u: 'P', a: 1, b: 2 }];
  await seed(p, FBASE, { kvs: { 'range:prefs': { m: 'tuhfa', sel: {}, recent, loop: true, rate: 1, tune: {}, pos: null, text: false } } });
  const shown = async () => { await p.waitForSelector('#rFrom option', { state: 'attached' }); return p.$$eval('#recentChips [data-recent]', b => b.map(x => +x.dataset.recent)); };
  await p.goto(FBASE + 'range/?m=tuhfa'); assert.deepEqual(await shown(), [0]);
  await p.goto(FBASE + 'range/?m=quran'); assert.deepEqual(await shown(), [1, 2], 'the Quran: every reciter');
  await p.click('[data-mat="minshawi"]'); await p.waitForTimeout(200);
  assert.deepEqual(await p.$$eval('#recentChips [data-recent]', b => b.map(x => +x.dataset.recent)), [1, 2], 'another reciter: the same Quran ranges');
  // RNG-44: with the Quran the chips are its reciters only, by name, under «القارئ»; with the Tuhfa there are none
  assert.deepEqual(await p.$$eval('[data-mat]:not([hidden])', b => b.map(x => x.textContent)), ['المنشاوي', 'الحصري']);
  assert.equal(await p.textContent('#matL'), 'القارئ');
  await p.goto(FBASE + 'range/?m=tuhfa'); await p.waitForSelector('#rFrom option', { state: 'attached' });
  assert.equal(await p.isHidden('#matG'), true); assert.equal(await p.textContent('#title'), 'الاستماع إلى التحفة');
  await p.reload(); await p.waitForSelector('#rFrom option', { state: 'attached' });
  assert.equal(await p.textContent('#title'), 'الاستماع إلى التحفة', 'a reload stays on the material the card chose');
  assert.deepEqual(p.errors, []);
});

test('HIS-12, HIS-13: a question of «اختبار أي مدى» is not «سؤال قديم» and leads to its page; the empty record leads somewhere', async () => {
  const { p } = await page(); await p.goto(BASE + 'history/'); await settle(p);
  assert.deepEqual(await hrefs(p, '#main a.btn'), ['quiz/', 'exam/?id=tuhfa']);
  const t = Date.now(), ev = { id: 'e1', t, qid: 'q/2:6/next', g: 'bad', tool: 'exam', src: 'quran', type: 'next', session: 's1', device: 'd', snap: { unit: 'آية', ask: 'أكمل بعد الآية', prompt: '…', answer: '…', answerRefs: ['2:7'] } };
  await seed(p, BASE, { evs: [ev] }); await p.goto(BASE + 'history/'); await settle(p);
  const rv = p.locator('.rv').first(); await rv.waitFor();
  assert.doesNotMatch(await rv.textContent(), new RegExp(P.history.old));
  assert.deepEqual(await hrefs(p, '.rv a'), ['quiz/?by=page&from=3&to=3'], 'verse 2:6 is on page 3');
  assert.match(await rv.textContent(), /اختبرني في الصفحة ٣/);
});

test('QZ-18: a span whose text is not on the device says so right under the picker, with nothing old above it; it loads when back online', async () => {
  const { ctx, p } = await page(); await p.goto(BASE + 'quiz/'); await settle(p); await p.waitForSelector('#qs article.q');
  await ctx.setOffline(true);
  await p.selectOption('#qzA', '41'); await p.waitForSelector('#qs [data-act="retry"]');
  for (const id of ['#qzSpan', '#qzTally', '#qzGo', '#rounds']) assert.equal((await p.textContent(id)).trim(), '', id + ' is cleared');
  await ctx.setOffline(false);   // (it fires «online»)
  await p.waitForSelector('#qs article.q'); assert.notEqual((await p.textContent('#qzSpan')).trim(), '');
});

test('OFF-30, OFF-31: «احفظ المصحف كله» keeps every sura (and page) on the device; then a new span opens offline', { timeout: 240000 }, async () => {
  const { ctx, p } = await page(); await p.goto(BASE + 'settings/'); await settle(p);
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await settle(p);
  const btn = p.locator('#packAll'); await btn.waitFor();
  const mb = (CFG.pack.bytes / 1048576).toFixed(0); assert.ok(CFG.pack.bytes > 1e6, 'the build counted the pack: ' + CFG.pack.bytes);
  assert.match(await btn.textContent(), /احفظ المصحف كله/);
  assert.ok((await btn.textContent()).includes('م.ب'), mb);
  await btn.click(); await p.waitForSelector('#packStop');
  await p.waitForFunction(() => /✓/.test(document.querySelector('#packBox')?.textContent || ''), null, { timeout: 200000 });
  assert.equal(await p.textContent('#packBox p'), P.settings.packDone);
  await ctx.setOffline(true);
  await p.goto(BASE + 'quiz/?by=rub&from=200&to=200'); await p.waitForSelector('#qs article.q', { timeout: 15000 });
  if (CFG.mushaf?.enabled) {
    await p.goto(BASE + 'mushaf/?p=500'); await p.waitForSelector('#muSp .w', { state: 'attached', timeout: 15000 });
    assert.equal(await p.locator('#muSp').getByText('تعذّر').count(), 0);
  }
  assert.match(await p.textContent('.banner.offline'), /يعمل ما حُفظ على جهازك/);
  assert.deepEqual(p.errors, []);
});
