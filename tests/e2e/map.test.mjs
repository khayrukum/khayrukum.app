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
import { M as MT } from '../../site/assets/js/core/strings.matn.ar.js';
import { SR } from '../../site/assets/js/core/strings.range.ar.js';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'); // KH_DIST: a scratch build
const CFG = JSON.parse(fs.readFileSync(path.join(DIST, 'config.json'), 'utf8'));
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
// HUB-16: the poems and their hub sections, as the build has them; the fixture poem of TST-120 as a second poem
const POEMS = json(path.join(DIST, 'data/poems.json')), INDEX = json(path.join(DIST, 'data/exams/index.json')), FX = path.join(ROOT, 'tests/fixtures/poem');
const matnOf = id => (id === 'tuhfa' ? 'matn/' : 'matn/?m=' + id);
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
  assert.deepEqual(heads, [SH.secToday, SH.secQuran, ...POEMS.groups.map(g => g.title), SH.secMine], 'nothing to continue on a first visit: ' + heads);
  assert.equal(POEMS.groups[0].title, 'متون التجويد');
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
  assert.deepEqual(await hrefs(p, '#main a.btn'), ['quiz/', 'exam/?id=tuhfa', 'exam/?id=jazariyya']);   // (EX-43: every poem's exam)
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

// ---------- HUB-16: the poems on the hub (owner 2026-12-25, picture Q6-hub: «B قسم «متون التجويد»») ----------
/** The poems' sections of the hub as drawn: [{ title, items: ['H3:…' | 'A:<address>|<card title>|<second line>' | 'SOON:…'] }]. */
const poemSecs = (p, titles) => p.$$eval('#main section.sec', (ss, titles) => ss.filter(s => titles.includes(s.querySelector('h2').textContent.trim())).map(s => ({
  title: s.querySelector('h2').textContent.trim(), gold: [...s.querySelectorAll('.ic')].every(i => i.classList.contains('g')),
  items: [...s.querySelectorAll('h3, a.card, .soon')].map(x => (x.tagName === 'H3' ? 'H3:' + x.textContent : x.tagName === 'A' ? `A:${new URL(x.href).pathname.replace(/^\/+/, '') + new URL(x.href).search}|${x.querySelector('.t b').textContent}|${x.querySelector('.t .s').textContent}` : 'SOON:' + x.textContent))
})), titles);
/** What HUB-16 says the section of group `g` holds, from the data: each poem's matn card, its exam card(s), its listening card when `heard` has it. */
function wantSec(g, poems, exams, heard, audioOn) {
  const ps = poems.filter(x => x.group === g.id), items = [];
  for (const pm of ps) {
    if (ps.length > 1) items.push('H3:' + pm.title);
    items.push(`A:${matnOf(pm.id)}|${SH.matnOf(pm.title)}|${pm.sharh ? SH.matnSub : SH.matnSubPlain}`);
    const ex = exams.filter(e => (e.kind === 'poem' ? e.poem : e.kind === 'tuhfa' ? 'tuhfa' : null) === pm.id);
    for (const e of ex.filter(e => e.status === 'published')) items.push(`A:exam/?id=${e.id}|${e.title}|${e.card + (e.audio ? (audioOn ? SH.tuhfaAudioTail : SH.tuhfaNoAudioTail) : '')}`);
    if (heard.includes(pm.id)) items.push(`A:range/?m=${pm.id}|${SH.listenOf(pm.short)}|${SH.tuhfaListenSub}`);
    for (const e of ex.filter(e => e.status === 'soon')) items.push('SOON:' + SH.next(e.card));
  }
  return { title: g.title, gold: true, items };
}
const heardIn = dir => (json(path.join(dir, 'config.json')).audio?.enabled ? json(path.join(dir, 'data/audio/index.json')).collections.filter(c => c.type === 'poem').map(c => c.id) : []);

test('HUB-16: the hub draws the poems from data — one section per group, each poem\'s matn, exam and (only with its recitation in the build) listening card', async () => {
  const { p } = await page(); await p.goto(BASE); await settle(p);
  const heard = heardIn(DIST);
  assert.deepEqual(await poemSecs(p, POEMS.groups.map(g => g.title)), POEMS.groups.map(g => wantSec(g, POEMS.poems, INDEX.exams, heard, !!CFG.audio?.enabled)));
  // the Tuhfa is the first poem of the first section, and nothing of it is named in the code: its words are its line's
  const tu = POEMS.poems[0]; assert.equal(tu.id, 'tuhfa'); assert.equal(tu.group, POEMS.groups[0].id);
  assert.equal(await p.textContent(`a.card[href$="/matn/"] .t b`), 'متن تحفة الأطفال'); assert.equal(await p.textContent(`a.card[href$="exam/?id=tuhfa"] .t b`), 'اختبار تحفة الأطفال');
  // the same build with audio (the media fixture): the Tuhfa's recitation is there, so is its card — after its exam's
  const f = await page(); await f.p.goto(FBASE); await settle(f.p);
  const fh = heardIn(site.dir), fp = json(path.join(site.dir, 'data/poems.json')), fi = json(path.join(site.dir, 'data/exams/index.json'));
  assert.ok(fh.includes('tuhfa'), 'the fixture holds the Tuhfa\'s recitation');
  const got = await poemSecs(f.p, fp.groups.map(g => g.title));
  assert.deepEqual(got, fp.groups.map(g => wantSec(g, fp.poems, fi.exams, fh, true)));
  assert.ok(got[0].items.includes(`A:range/?m=tuhfa|الاستماع إلى التحفة|${SH.tuhfaListenSub}`), got[0].items.join('\n'));
  assert.deepEqual(p.errors, []); assert.deepEqual(f.p.errors, []);
});

test('HUB-16, NFR-FEEL-09: one name per poem — the card, the page\'s title and its <h1> say the same words; every poem\'s matn and exam are one tap from the hub', async () => {
  const { p } = await page();
  for (const pm of POEMS.poems) {
    await p.goto(BASE); await settle(p);
    const card = p.locator(`#main a.card[href$="/${matnOf(pm.id)}"]`); assert.equal(await card.count(), 1, pm.id + ': one matn card');
    const name = await card.locator('.t b').textContent(); assert.equal(name, MT.titleOf(pm.title));
    await card.click(); await p.waitForSelector('.mt-b');                                       // one tap
    assert.equal(await p.title(), name, pm.id + ': the page title is the card\'s name'); assert.equal(await p.textContent('h1'), name, pm.id + ': and so is its <h1>');
    assert.equal(await p.textContent('.mt-t b'), pm.title); assert.equal(await p.textContent('.mt-t .muted'), pm.by);
    assert.equal(await p.textContent('.mt-pg .ph span:last-child'), pm.title, 'the head of each page names the poem as its hub section does');
    // its exam: named on the hub as the exam page names itself, and linked from the matn by the poem's short name
    const ex = INDEX.exams.find(e => e.id === pm.id && e.status === 'published');
    assert.equal(!!ex, pm.exam, pm.id + ': `exam` of poems.json says whether it has one');
    assert.deepEqual(await p.$$eval('#main nav.go a:not([data-k="listen"])', a => a.map(x => x.textContent)), ex ? [MT.goTest(pm.short)] : [], pm.id + ': «اختبار …» only with an exam');
    await p.goto(BASE); await settle(p);
    assert.equal(await p.locator(`#main a.card[href$="exam/?id=${pm.id}"]`).count(), ex ? 1 : 0);
    if (ex) { const en = await p.textContent(`#main a.card[href$="exam/?id=${pm.id}"] .t b`); await p.click(`#main a.card[href$="exam/?id=${pm.id}"]`); await p.waitForSelector('.rt'); assert.equal(await p.textContent('h1'), en, pm.id + ': the exam\'s <h1> is its card\'s name'); assert.equal(en, ex.title); }
    // no listening card or link for a poem whose recitation is not in the build
    if (!heardIn(DIST).includes(pm.id)) { assert.equal(await p.locator(`a[href*="range/?m=${pm.id}"]`).count(), 0, pm.id + ': no listening card'); await p.goto(BASE + matnOf(pm.id)); await p.waitForSelector('.mt-b'); assert.equal(await p.locator('#main nav.go [data-k="listen"]').count(), 0, pm.id + ': no listening link on its matn'); }
  }
  assert.deepEqual(p.errors, []);
});

// a second poem in «متون التجويد» and a third in a section of its own, as data only (the fixture poem of TST-120)
async function withPoems(base, { width = 390, scheme = 'light' } = {}) {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-hub-')); fs.cpSync(FX, TMP, { recursive: true });
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/import-poem.mjs'), 'fx', '--root', TMP], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  const T = json(path.join(TMP, 'site/data/fx/abyat.json')); fs.rmSync(TMP, { recursive: true, force: true });
  const line = json(path.join(FX, 'site/data/poems.json')).poems[0], entry = json(path.join(FX, 'site/data/exams/index-entry.json'));
  const third = { id: 'fx-nahw', group: 'nahw', title: 'نظم التجربة الثاني', short: 'النظم الثاني', by: 'نص للاختبار فقط', exam: false, sharh: false };
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, serviceWorkers: 'block' }); open.add(ctx);
  await ctx.route('**/data/poems.json*', async r => { const j = await (await r.fetch()).json(); j.poems.push({ ...line, sharh: false }, third); j.groups.push({ id: 'nahw', title: 'متون النحو' }); r.fulfill({ json: j }); });
  await ctx.route('**/data/exams/index.json*', async r => { const j = await (await r.fetch()).json(); j.exams.push(entry); r.fulfill({ json: j }); });
  await ctx.route('**/data/fx/abyat.json*', r => r.fulfill({ json: T })); await ctx.route('**/data/fx-nahw/abyat.json*', r => r.fulfill({ json: { ...T, id: 'fx-nahw', title: third.title, short: third.short } }));
  await ctx.route('**/data/exams/fx.json*', r => r.fulfill({ json: json(path.join(FX, 'site/data/exams/fx.json')) }));
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(() => { window.__ls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__ls.push(e.value); }).observe({ type: 'layout-shift', buffered: true }); });
  const src = json(path.join(base === FBASE ? site.dir : DIST, 'data/poems.json'));
  return { ctx, p, T, line: { ...line, sharh: false }, entry, third, poems: [...src.poems, { ...line, sharh: false }, third], groups: [...src.groups, { id: 'nahw', title: 'متون النحو' }] };
}

for (const [width, scheme] of [[390, 'light'], [320, 'dark']]) {
  test(`HUB-16: a second poem stands in the same section under its own title, a poem of another group gets its own section — data only (${width} px, ${scheme})`, async () => {
    const x = await withPoems(BASE, { width, scheme }), { p } = x;
    await p.goto(BASE); await settle(p);
    const heads = await p.$$eval('#main section.sec > h2', h => h.map(y => y.textContent.trim()));
    assert.deepEqual(heads, [SH.secToday, SH.secQuran, 'متون التجويد', 'متون النحو', SH.secMine], 'the groups in their order, between the Quran and «سجلّك»');
    const exams = [...INDEX.exams, x.entry], heard = heardIn(DIST);
    const secs = await poemSecs(p, ['متون التجويد', 'متون النحو']);
    assert.deepEqual(secs, x.groups.map(g => wantSec(g, x.poems, exams, heard, !!CFG.audio?.enabled)));
    // as the owner's picture: «متون التجويد» → the Tuhfa's title and cards, then the second poem's; «متون النحو» → its one poem's card, no second heading
    const taj = secs[0].items, k = taj.indexOf('H3:' + x.line.title);
    assert.equal(taj[0], 'H3:تحفة الأطفال'); assert.ok(k > 1, 'the added poem after those of the list: ' + taj.join(' / '));
    assert.deepEqual(taj.filter(t => t.startsWith('H3:')), [...POEMS.poems.filter(q => q.group === 'tajweed').map(q => 'H3:' + q.title), 'H3:' + x.line.title], 'the poems of the group in list order, each under its title');
    assert.deepEqual(taj.slice(k + 1), [`A:matn/?m=fx|متن ${x.line.title}|${SH.matnSubPlain}`, `A:exam/?id=fx|${x.entry.title}|${x.entry.card}`], 'its matn card and its exam card; no listening card: it has no recitation');
    assert.deepEqual(secs[1].items, [`A:matn/?m=fx-nahw|متن ${x.third.title}|${SH.matnSubPlain}`], 'no exam card without an exam');
    // the look: the titles of the poems are headings of the section, level 3, at the cards' edge; nothing passes the screen
    const h3 = await p.$$eval('#main section.sec h3', (hs, W) => hs.map(h => { const r = h.getBoundingClientRect(), c = h.parentElement.querySelector('a.card').getBoundingClientRect(); return { in: r.left >= 0 && r.right <= W, edge: Math.abs(r.right - c.right) < 1, h: r.height }; }), width);
    assert.equal(h3.length, POEMS.poems.filter(q => q.group === 'tajweed').length + 1); for (const h of h3) assert.ok(h.in && h.edge && h.h > 0, JSON.stringify(h));
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal scroll');
    assert.ok(await p.$$eval('#main a.card', (a, W) => a.every(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= W && r.height >= 44; }), width), 'every card inside the screen, a touch target');
    const cls = await p.evaluate(() => window.__ls.reduce((a, b) => a + b, 0)); assert.ok(cls <= 0.05, `hub CLS ${cls}`);
    // two taps at most from the hub to the second poem's matn and to its exam; the names agree
    await p.click('#main a.card[href$="matn/?m=fx"]'); await p.waitForSelector('.mt-b');
    assert.equal(await p.title(), 'متن ' + x.line.title); assert.equal(await p.textContent('h1'), 'متن ' + x.line.title);
    assert.equal(await p.locator('#main nav.go [data-k="listen"]').count(), 0);
    await p.click('#main nav.go a'); await p.waitForSelector('.rt'); assert.ok(p.url().endsWith('exam/?id=fx')); assert.equal(await p.textContent('h1'), x.entry.title);
    await p.goto(BASE); await settle(p); await p.click('#main a.card[href$="exam/?id=fx"]'); await p.waitForSelector('.rt'); assert.equal(await p.textContent('h1'), x.entry.title);
    assert.deepEqual(p.errors, []);
  });
}

test('HUB-16: in a build with audio — the Tuhfa keeps its listening card and its page\'s name; a poem without a recitation has no card and no link', async () => {
  const x = await withPoems(FBASE), { p } = x;
  await p.goto(FBASE); await settle(p);
  const cards = await hrefs(p, '#main section.sec a.card');
  assert.ok(cards.includes('range/?m=tuhfa')); assert.ok(!cards.some(u => u.startsWith('range/?m=fx')), cards.join(' '));
  // the Tuhfa: the card's name is the page's title and <h1>
  const name = await p.textContent('#main a.card[href$="range/?m=tuhfa"] .t b'); assert.equal(name, SR.titleOf('التحفة')); assert.equal(name, 'الاستماع إلى التحفة');
  await p.click('#main a.card[href$="range/?m=tuhfa"]'); await p.waitForSelector('#rFrom option', { state: 'attached' });
  assert.equal(await p.textContent('h1'), name); assert.equal(await p.title(), name);
  // its matn leads to it; the second poem's matn does not
  await p.goto(FBASE + 'matn/'); await p.waitForSelector('.mt-b');
  assert.deepEqual(await hrefs(p, '#main nav.go [data-k="listen"]'), ['range/?m=tuhfa']); assert.equal(await p.textContent('#main nav.go [data-k="listen"]'), MT.goListen('التحفة'));
  await p.goto(FBASE + 'matn/?m=fx'); await p.waitForSelector('.mt-b');
  assert.equal(await p.locator('#main nav.go [data-k="listen"]').count(), 0); assert.equal(await p.locator('#main nav.go a').count(), 1);
  assert.deepEqual(p.errors, []);
});

test('HUB-16: «سجلي» with nothing in it leads to «اختبار أي مدى» and to the exam of every poem that has one, each by its own name', async () => {
  const { p } = await page(); await p.goto(BASE + 'history/'); await settle(p);
  const pe = INDEX.exams.filter(e => (e.kind === 'poem' || e.kind === 'tuhfa') && e.status === 'published');
  assert.deepEqual(await p.$$eval('#main .panel a.btn', a => a.map(y => [new URL(y.href).pathname.replace(/^\/+/, '') + new URL(y.href).search, y.textContent])), [['quiz/', P.history.goQuiz], ...pe.map(e => ['exam/?id=' + e.id, e.title])]);
  const x = await withPoems(BASE); await x.p.goto(BASE + 'history/'); await settle(x.p);
  assert.deepEqual(await hrefs(x.p, '#main .panel a.btn'), ['quiz/', ...pe.map(e => 'exam/?id=' + e.id), 'exam/?id=fx']);
  assert.equal(await x.p.textContent('#main .panel a.btn[href$="exam/?id=fx"]'), x.entry.title);
  assert.deepEqual(p.errors, []); assert.deepEqual(x.p.errors, []);
});

test('HUB-16, MAT-08: «عن التطبيق» names every poem of the list in its own words', async () => {
  const { p } = await page(); await p.goto(BASE + 'about/'); await settle(p);
  const A = P.about, box = p.locator('.src', { has: p.locator('h3', { hasText: A.poemH }) });
  assert.equal(A.poemH, 'متون التجويد'); assert.equal(await box.count(), 1);
  const text = await box.textContent();
  for (const pm of POEMS.poems) assert.ok(text.includes(A.poem(pm.title, pm.by)), pm.id + ': ' + A.poem(pm.title, pm.by));
  assert.ok(text.includes('منظومة «تحفة الأطفال» للشيخ سليمان الجمزوري رحمه الله.'), 'the Tuhfa\'s sentence is what it was');
  const feat = await p.textContent('.feat'); for (const pm of POEMS.poems) assert.ok(feat.includes(`«${pm.title}»`), pm.id + ' among what the app offers');
  // «الطريق»: the first poem, then the ones added since, by name — so «متون أخرى» is still what is to come
  const more = POEMS.poems.slice(1).map(q => `«${q.title}»`).join(' و');
  const rest = POEMS.poems.slice(1), has = rest.every(q => q.sharh) ? 1 + rest.every(q => q.exam) : 0;   // what the poems added since have by now (CNT-06)
  assert.ok((await p.textContent('#main')).includes(A.road(POEMS.poems[0].title, more, has)));
  assert.equal(A.road('أ', '«ب»'), 'يبدأ المحتوى بسورة البقرة ومنظومة «أ»، ثم أُضيف نص «ب»، ويُضاف إليه تباعًا: بقية السور، وشروح المتون واختباراتها، ومتون أخرى في التجويد والقراءات، وتلاوات ودروس مسجّلة، والتسميع الصوتي.');
  assert.equal(A.road('أ', '«ب»', 1), 'يبدأ المحتوى بسورة البقرة ومنظومة «أ»، ثم أُضيف نص «ب» مع الشرح، ويُضاف إليه تباعًا: بقية السور، واختبار ما أُضيف من المتون، ومتون أخرى في التجويد والقراءات، وتلاوات ودروس مسجّلة، والتسميع الصوتي.');
  assert.equal(A.road('أ', '«ب»', 2), 'يبدأ المحتوى بسورة البقرة ومنظومة «أ»، ثم أُضيف نص «ب» مع الشرح والاختبار، ويُضاف إليه تباعًا: بقية السور، ومتون أخرى في التجويد والقراءات، وتلاوات ودروس مسجّلة، والتسميع الصوتي.');
  assert.equal(A.road('تحفة الأطفال', ''), 'يبدأ المحتوى بسورة البقرة ومنظومة «تحفة الأطفال»، ويُضاف إليه تباعًا: بقية السور، ومتون أخرى في التجويد والقراءات، وتلاوات ودروس مسجّلة، والتسميع الصوتي.', 'with one poem the sentence is what it was');
  if (more) assert.ok((await p.textContent('#main')).includes(`ثم أُضيف نص ${more}`));
  assert.deepEqual(p.errors, []);
});
