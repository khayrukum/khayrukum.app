// TST-126…128 (plan docs/plans/2026-12-25-random-whole-quran.md; owner 2026-12-25: «فين باقي المصحف؟ ليه بقرة بس؟»):
// the random exam asks the Quran over any span of the mushaf — the control and what was saved before it (RND-16),
// the texts read for the questions drawn and the three offline cases (RND-17), «سجلي», the review and the backup
// (RND-18, HIS-12, QZ-17). At 390 px. Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { SRND as R } from '../../site/assets/js/core/strings.random.ar.js';
import { QZ } from '../../site/assets/js/core/strings.quiz.ar.js';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { n } from '../../site/assets/js/core/fmt.js';
import { KINDS, span, unitOf } from '../../site/assets/js/core/span-logic.js';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');   // KH_DIST: a scratch build
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'));
const META = json('data/quran/meta.json'), PRE = new Set(json('data/quran/source.json').precache);
const QIDS = json('data/exams/index.json').exams.filter(e => e.kind === 'quran' && e.status === 'published').map(e => e.id);
let browser, srv, BASE; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); });

// `sw`: with the service worker (the offline cases); without it the page talks to the server directly
async function page({ sw = false, width = 390 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: sw ? 'allow' : 'block' }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.suras = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('request', r => { const m = /data\/quran\/(\d{3})\.json/.exec(r.url()); if (m) p.suras.push(+m[1]); });
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
const seed = async (p, o, ev = []) => {
  await p.goto(BASE + 'about/'); await settle(p);
  await p.evaluate(async ([o, ev]) => { const st = await import('/assets/js/core/store.js'); for (const [k, v] of Object.entries(o)) await st.set(k, v); if (ev.length) await st.putEvents(ev); }, [o, ev]);
};
const ctl = async p => { if (await p.locator('#ctl:not([open]) > summary').count()) { await p.click('#ctl > summary'); await p.waitForTimeout(100); } };
const go = async (p, u = 'random/') => { await p.goto(BASE + u); await settle(p); };
const quranOnly = async p => { await ctl(p); for (const s of await p.$$eval('[data-src][aria-pressed="true"]', xs => xs.map(x => x.dataset.src))) if (s !== 'quran') { await p.click(`[data-src="${s}"]`); await p.waitForTimeout(80); } };
const newSet = async p => { await ctl(p); await p.click('#newSet'); await p.waitForSelector('#rq'); await p.waitForTimeout(200); return (await kv(p, 'random:current')).set; };
const withSw = async p => { await go(p, ''); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 }); await p.waitForTimeout(1500); };
const sideways = p => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const QV = /^q\/(\d+):(\d+)\/(next|which-number|random-number)$/;
const name = s => META.suras[s - 1].name;
const cur0 = (set, extra = {}) => ({ set, idx: 0, grades: set.map(() => null), session: 's-test', startedAt: Date.now(), done: false, updatedAt: Date.now(), ...extra });

test('TST-126 a / RND-16: a new reader — «القرآن الكريم» chosen beside the poems, «بالسورة» البقرة, the span\'s line, a set drawn; the picker is that of «اختبار أي مدى», word for word', async () => {
  const { p } = await page(); await go(p); await p.waitForSelector('#rq');
  assert.equal((await kv(p, 'random:current')).set.length, 15, 'a set is drawn by itself');
  await ctl(p);
  assert.deepEqual(await p.$$eval('[data-src]', xs => xs.map(x => [x.dataset.src, x.getAttribute('aria-pressed')])), [['quran', 'true'], ['tuhfa', 'true'], ['jazariyya', 'true']]);
  assert.equal((await p.textContent('[data-src="quran"]')).trim(), R.quran);
  assert.equal(await p.locator('[data-src^="baqarah"], [data-quick="quran2"], #from-quran2, #to-quran2').count(), 0, 'the ten chips, the verse selects and the rub\' chips are gone');
  assert.deepEqual(await p.$$eval('[data-kind][aria-pressed="true"]', xs => xs.map(x => x.dataset.kind)), ['sura']);
  assert.equal(await p.$eval('#rnA', s => s.selectedOptions[0].textContent), QZ.unit.sura(n(2), name(2))); assert.equal(await p.inputValue('#rnB'), '2');
  assert.equal(await p.textContent('#rnSpan'), QZ.span(n(286), QZ.verse(name(2), n(1)), QZ.verse(name(2), n(286))));
  assert.equal(await p.textContent('#rnSpan'), '٢٨٦ آية – من البقرة ١ إلى البقرة ٢٨٦');
  assert.match(await p.textContent('#ctl > summary'), /٢ – البقرة – /, 'the folded settings name the span');
  // the link to the same span of «اختبار أي مدى» (NFR-FEEL-09: related pages linked)
  assert.equal(await p.$eval('#ctl a[href*="quiz/"]', a => a.textContent + '|' + new URL(a.href).search), R.quizLink + '|?by=sura&from=2&to=2');
  assert.equal(await sideways(p), false);
  // kinds, options and labels: one by one against the other page
  const seen = {};
  for (const k of KINDS) { await p.click(`[data-kind="${k}"]`); await p.waitForTimeout(120); seen[k] = { chip: await p.textContent(`[data-kind="${k}"]`), a: await p.$$eval('#rnA option', o => o.map(x => x.value + '|' + x.textContent)), b: await p.$$eval('#rnB option', o => o.map(x => x.value + '|' + x.textContent)), fields: await p.$$eval('#ctl .field label', l => l.map(x => x.textContent)), group: await p.getAttribute('#ctl .chips[role="group"]', 'aria-label') }; assert.equal(await p.evaluate(() => document.activeElement?.dataset.kind), k, 'the focus stays on the kind pressed'); }
  await go(p, 'quiz/'); await p.waitForSelector('#qs article.q');
  for (const k of KINDS) {
    await p.click(`[data-kind="${k}"]`); await p.waitForTimeout(300);
    const q = { chip: await p.textContent(`[data-kind="${k}"]`), a: await p.$$eval('#qzA option', o => o.map(x => x.value + '|' + x.textContent)), b: await p.$$eval('#qzB option', o => o.map(x => x.value + '|' + x.textContent)), fields: await p.$$eval('.field label', l => l.map(x => x.textContent)), group: await p.getAttribute('.chips[role="group"]', 'aria-label') };
    assert.deepEqual(seen[k], q, k); assert.equal(q.a.length, { rub: 240, page: 604, sura: 114, juz: 30 }[k]);
  }
  assert.deepEqual(p.errors, []);
});

test('TST-126 b / RND-14, QZ-02, QZ-03: «بالجزء» ٣٠ — the count changes, every Quran question drawn is of suras 78–114; the kind keeps the place, «إلى» follows «من»; the focus stays, nothing above moves, nothing scrolls sideways (390 and 320 px)', async () => {
  for (const width of [390, 320]) {
    const { p } = await page({ width }); await go(p); await p.waitForSelector('#rq'); await ctl(p);
    const count = () => p.textContent('#ctl p.muted.small'), before = await count();
    // QZ-02: from Al-Baqarah, «بالجزء» is juz' 1 (it holds 2:1), «بالصفحة» from there is page 1 (juz' 1 starts at 1:1)
    await p.click('[data-kind="juz"]'); await p.waitForTimeout(120); assert.equal(await p.inputValue('#rnA'), '1'); assert.equal(await p.inputValue('#rnB'), '1');
    const box = async sel => JSON.stringify(await p.locator(sel).boundingBox()), above = ['#ctl > summary', '#ctl .chips >> nth=0', '[data-kind="juz"]', '#rnA', '#rnB', '#rnSpan'];
    const was = []; for (const s of above) was.push(await box(s));
    await p.focus('#rnA'); await p.selectOption('#rnA', '30'); await p.waitForTimeout(200);
    assert.equal(await p.inputValue('#rnB'), '30', '«إلى» follows «من»'); assert.equal(await p.evaluate(() => document.activeElement?.id), 'rnA', 'the focus stays on the select changed');
    const now = []; for (const s of above) now.push(await box(s)); assert.deepEqual(now, was, 'nothing above the count line moved');
    assert.equal(await p.textContent('#rnSpan'), QZ.span(n(564), QZ.verse(name(78), n(1)), QZ.verse(name(114), n(6))));
    assert.notEqual(await count(), before); assert.match(await count(), /[٠-٩]+$/);
    await p.selectOption('#rnA', '29'); await p.waitForTimeout(150); await p.selectOption('#rnB', '30'); await p.waitForTimeout(150); await p.selectOption('#rnA', '30'); await p.waitForTimeout(150);
    assert.equal(await p.inputValue('#rnB'), '30');
    assert.equal(await sideways(p), false, width + ' px: the settings open');
    assert.deepEqual((await kv(p, 'random:prefs')).span, { kind: 'juz', a: 30, b: 30 });
    for (let k = 0; k < 3; k++) {
      const set = await newSet(p), q = set.filter(id => !/^(tuhfa|jazariyya)\//.test(id));
      assert.equal(set.length, 15); assert.equal(q.length, 5, 'RND-13: a third for each material: ' + set.join(' '));
      for (const id of q) { const m = QV.exec(id); assert.ok(m && +m[1] >= 78, id); }
      assert.equal(new Set(q.map(id => unitOf(META, 'rub', +QV.exec(id)[1], +QV.exec(id)[2]))).size, 5, 'RND-15: five rub\'s');
      assert.equal(await sideways(p), false, width + ' px: a question');
    }
    // the source tag of a question made from a verse names its sura, not another page
    const tags = new Set();
    for (let i = 0; i < 15; i++) { const t = (await p.textContent('#rq .qtag')).trim(); tags.add(t.split(' ')[0]); if (/^سورة /.test(t)) assert.ok(META.suras.slice(77).some(s => t === R.sura(s.name)), t); assert.notEqual(t, QZ.pageTitle); if (await p.locator('#next').count()) await p.click('#next'); }
    assert.ok(tags.has('سورة'));
    assert.deepEqual(p.errors, []);
  }
});

test('TST-126 c / RND-16: a reader of the ten chips keeps what he chose — exams 1–2 (2:1–74) become the pages inside them (2…10), no verse he had not chosen; what is written back is what an older build reads; a poem\'s range is untouched', async () => {
  const { p } = await page();
  await seed(p, { 'random:prefs': { src: ['baqarah-1', 'baqarah-2', 'tuhfa'], n: 10, ranges: { quran2: [1, 74], tuhfa: [6, 16] }, updatedAt: 5 } });
  await go(p); await p.waitForSelector('#rq'); await ctl(p);
  assert.deepEqual(await p.$$eval('[data-src]', xs => xs.map(x => [x.dataset.src, x.getAttribute('aria-pressed')])), [['quran', 'true'], ['tuhfa', 'true'], ['jazariyya', 'false']]);
  assert.deepEqual(await p.$$eval('[data-kind][aria-pressed="true"]', xs => xs.map(x => x.dataset.kind)), ['page']);
  assert.equal(await p.inputValue('#rnA'), '2'); assert.equal(await p.inputValue('#rnB'), '10');
  assert.deepEqual(span(META, 'page', 2, 10), { from: [2, 1], to: [2, 69] });
  assert.equal(await p.textContent('#rnSpan'), '٦٩ آية – من البقرة ١ إلى البقرة ٦٩');
  const first = (await kv(p, 'random:current')).set; assert.equal(first.length, 10);
  for (const id of first) { const m = QV.exec(id); if (m) assert.ok(+m[1] === 2 && +m[2] <= 69, id); else assert.match(id, /^(baqarah-[12]|tuhfa)\//, id); }
  assert.deepEqual((await kv(p, 'random:prefs')).updatedAt, 5, 'nothing is rewritten before he changes something');
  await p.selectOption('#rnB', '11'); await p.waitForTimeout(200);
  const s = await kv(p, 'random:prefs');
  assert.deepEqual(s.span, { kind: 'page', a: 2, b: 11 }); assert.deepEqual(s.ranges.quran2, [1, 76], 'the span\'s part of Al-Baqarah'); assert.deepEqual(s.ranges.tuhfa, [6, 16]); assert.equal(s.n, 10);
  assert.deepEqual([...s.src].sort(), ['quran', 'tuhfa', ...QIDS].sort(), 'the Quran\'s exams are all named: an older build asks from them');
  // a span outside Al-Baqarah leaves `ranges.quran2` as it was; the Quran's chip off leaves no exam named
  await p.click('[data-kind="juz"]'); await p.waitForTimeout(120); await p.selectOption('#rnA', '30'); await p.waitForTimeout(200);
  assert.deepEqual((await kv(p, 'random:prefs')).ranges.quran2, [1, 141]);
  await p.click('[data-src="quran"]'); await p.waitForTimeout(150);
  assert.deepEqual((await kv(p, 'random:prefs')).src, ['tuhfa']); assert.equal(await p.locator('#rnA, [data-kind]').count(), 0, 'no picker without the Quran');
  assert.equal(await p.evaluate(() => document.activeElement?.dataset.src), 'quran', 'the focus stays on the chip');
  // RND-13 without the Quran: poems only
  const set = await newSet(p); assert.ok(set.every(id => id.startsWith('tuhfa/')), set.join(' '));
  await p.reload(); await settle(p); await ctl(p);
  assert.equal(await p.getAttribute('[data-src="quran"]', 'aria-pressed'), 'false'); assert.deepEqual((await kv(p, 'random:prefs')).span, { kind: 'juz', a: 30, b: 30 }, 'the span waits under the chip');
  await p.click('[data-src="quran"]'); await p.waitForTimeout(150); assert.equal(await p.inputValue('#rnA'), '30');
  assert.deepEqual(p.errors, []);
});

test('TST-126 d / RND-14: a tap on a grade draws the question only — the settings (and the count of the pool) are not built again', async () => {
  const { p } = await page(); await go(p); await p.waitForSelector('#rq'); await ctl(p);
  await p.click('[data-kind="juz"]'); await p.waitForTimeout(120); await p.selectOption('#rnB', '30'); await p.waitForTimeout(300);   // the whole mushaf
  assert.match(await p.textContent('#ctl p.muted.small'), /: ١٩[٠-٩]{3}$/);
  await quranOnly(p); await newSet(p); await ctl(p);
  await p.evaluate(() => { document.querySelector('#ctl').mark = 1; document.querySelector('#rnA').mark = 1; });
  for (let i = 0; i < 6; i++) {
    if (await p.locator('#rq .choice').count()) await p.locator('#rq .choice').first().click(); else { await p.click('#reveal'); await p.click('#rq .g.ok'); }
    await p.waitForTimeout(60); await p.click('#next'); await p.waitForTimeout(60);
  }
  assert.deepEqual(await p.evaluate(() => [document.querySelector('#ctl').mark, document.querySelector('#rnA').mark, document.querySelector('#ctl').open]), [1, 1, true], 'the same nodes, still open');
  assert.equal((await kv(p, 'random:current')).grades.filter(Boolean).length, 6);
  assert.deepEqual(p.errors, []);
});

test('TST-126 e / SET-04: the span goes out with a backup and comes back; a backup without it is accepted; a damaged span is refused', async () => {
  const { parseBackup } = await import('../../site/assets/js/core/backup.js');
  const bk = kvs => JSON.stringify({ format: 'khayrukum-backup', schema: 1, exportedAt: 1, appVersion: '1.0.0', device: null, kv: kvs, events: [] });
  const prefs = { src: ['quran', ...QIDS, 'tuhfa'], n: 15, ranges: { quran2: [1, 286], tuhfa: [1, 61] }, updatedAt: 9 };
  assert.equal(parseBackup(bk({ 'random:prefs': { ...prefs, span: { kind: 'juz', a: 30, b: 30 } } })).ok, true);
  assert.equal(parseBackup(bk({ 'random:prefs': prefs })).ok, true, 'as every backup made before today');
  for (const bad of [{ kind: 'verse', a: 1, b: 2 }, { kind: 'juz', a: '30', b: 30 }, 'juz', [1, 2]]) assert.equal(parseBackup(bk({ 'random:prefs': { ...prefs, span: bad } })).ok, false, JSON.stringify(bad));
  // in the browser: settings → export text → wipe → import → the span and the set in progress are back
  const { p } = await page(); await go(p); await p.waitForSelector('#rq'); await ctl(p);
  await p.click('[data-kind="sura"]'); await p.waitForTimeout(120); await p.selectOption('#rnA', '78'); await p.waitForTimeout(200); await quranOnly(p);
  const set = await newSet(p); await p.click('#next'); await p.waitForTimeout(200);
  const out = await p.evaluate(async () => { const st = await import('/assets/js/core/store.js'), b = await import('/assets/js/core/backup.js'); const kv = await st.allKv(), ev = await st.events(); const data = JSON.stringify({ format: 'khayrukum-backup', schema: 1, exportedAt: Date.now(), appVersion: '1.0.0', device: null, kv: Object.fromEntries(Object.entries(kv).filter(([k]) => /^random:/.test(k))), events: ev }); const r = b.parseBackup(data); await st.wipe(); return { data, ok: r.ok, errors: r.errors }; });
  assert.equal(out.ok, true, JSON.stringify(out.errors)); assert.deepEqual(JSON.parse(out.data).kv['random:prefs'].span, { kind: 'sura', a: 78, b: 78 });
  await go(p, 'settings/'); await p.click('#pasteBox > summary'); await p.fill('#paste', out.data); await p.click('#importText'); await p.click('#importYes'); await p.waitForSelector('#importBox .good');
  await go(p); await p.waitForSelector('#rq');
  assert.deepEqual((await kv(p, 'random:current')).set, set); assert.equal((await kv(p, 'random:current')).idx, 1); assert.match(await p.textContent('#rq .qn'), /٢ من ١٥/);
  await ctl(p); assert.equal(await p.inputValue('#rnA'), '78'); assert.deepEqual(await p.$$eval('[data-src][aria-pressed="true"]', xs => xs.map(x => x.dataset.src)), ['quran']);
  assert.deepEqual(p.errors, []);
});

test('TST-127 a / RND-17: only the suras of the questions drawn are read; the set is the same after a reload offline; «أكمل» graded here is the verse\'s grade in «اختبار أي مدى»; the next question comes into view', async () => {
  const { ctx, p } = await page({ sw: true }); await withSw(p);
  await go(p); await p.waitForSelector('#rq'); await ctl(p);
  await p.selectOption('#rnA', '4'); await p.waitForTimeout(300); await quranOnly(p);
  p.suras.length = 0; const set = await newSet(p);
  assert.equal(set.length, 15); for (const id of set) assert.match(id, /^q\/4:\d+\//, id);
  const last = set.some(id => id === 'q/4:176/next');
  assert.deepEqual([...new Set(p.suras)].sort(), last ? [4, 5] : [4], 'requests for sura files: ' + p.suras.join(' '));
  assert.equal(await p.locator('#ctl[open]').count(), 0, 'the settings fold when a set starts');
  // grade the first «أكمل» (or any first question), move on: the question is at the top of the screen
  let graded = null;
  for (let i = 0; i < 14; i++) {
    const id = set[i];
    if (/next$/.test(id) && !graded) { await p.click('#reveal'); await p.click('#rq .g.mid'); graded = id; }
    else if (await p.locator('#rq .choice').count()) await p.locator('#rq .choice').first().click(); else await p.click('#rq .g.ok');
    await p.waitForTimeout(80); await p.click('#next'); await p.waitForTimeout(120);
    const top = await p.evaluate(() => document.querySelector('#play').getBoundingClientRect().top), vis = await p.evaluate(() => { const r = document.querySelector('#rq').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; });
    /* (#play has a scroll margin of 8 px) */ assert.ok(Math.abs(top) < 9 || await p.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2), 'the question area is at the top: ' + top); assert.ok(vis, 'the next question is in view');
  }
  const cur = await kv(p, 'random:current');
  if (graded) assert.equal((await kv(p, 'quiz:g'))[QV.exec(graded)[1] + ':' + QV.exec(graded)[2]], 'mid');
  await ctx.setOffline(true); await p.reload(); await p.waitForSelector('#rq'); await p.waitForTimeout(300);
  const back = await kv(p, 'random:current'); assert.deepEqual(back.set, set); assert.deepEqual(back.grades, cur.grades); assert.equal(back.idx, 14);
  assert.match(await p.textContent('#rq .qn'), /١٥ من ١٥/); assert.match(await p.textContent('#play .banner'), /تابعتَ من حيث توقفت/);
  assert.ok((await p.textContent('#rq')).length > 40);
  // (that page reads the sura after the span too, for the answer to its last verse: online again)
  await ctx.setOffline(false);
  if (graded) { await go(p, `quiz/?by=sura&from=4&to=4`); await p.waitForSelector('#qs article.q'); assert.match(await p.textContent('#qzTally'), /متردد ١/, 'the verse\'s grade shows on the other page'); }
  assert.deepEqual(p.errors, []);
});

test('TST-127 b / RND-17: offline with a span never read — the message and «أعد المحاولة», the settings open, the set in progress kept; back online the new set comes by itself', async () => {
  const { ctx, p } = await page({ sw: true }); await withSw(p);
  await go(p); await p.waitForSelector('#rq'); await quranOnly(p);
  const old = await newSet(p); await p.click('#reveal').catch(() => {}); await ctl(p);
  await ctx.setOffline(true);
  await p.click('[data-kind="juz"]'); await p.waitForTimeout(120); await p.selectOption('#rnA', '5'); await p.waitForTimeout(250);
  assert.match(await p.textContent('#ctl p.muted.small'), /[٠-٩]+$/, 'the count needs no sura file');
  await p.click('#newSet'); await p.waitForSelector('#play [data-act="retry"]');
  const said = await p.textContent('#play .banner[role="alert"]'); assert.ok(said.startsWith(QZ.offline.replace('المدى', 'النطاق')) && /هذا النطاق/.test(said));
  assert.ok(!/مدى/.test(said + R.part + R.offQ + R.noQuran + R.cut('')), 'one word on this page: «نطاق»'); assert.equal((await p.textContent('[data-act="retry"]')).trim(), QZ.retry);
  assert.equal(await p.locator('#ctl[open]').count(), 1, 'the settings stay open: another span is one tap away');
  assert.deepEqual((await kv(p, 'random:current')).set, old, 'the set in progress is not lost'); assert.equal(await p.locator('#rq').count(), 1, 'and is still on the screen');
  await p.click('[data-act="retry"]'); await p.waitForTimeout(400); assert.equal(await p.locator('#play [data-act="retry"]').count(), 1, 'still offline: still said');
  await ctx.setOffline(false); await p.evaluate(() => dispatchEvent(new Event('online')));
  await p.waitForFunction(() => !document.querySelector('[data-act="retry"]') && document.querySelector('#rq'), null, { timeout: 15000 }); await p.waitForTimeout(300);
  const set = (await kv(p, 'random:current')).set; assert.equal(set.length, 15); assert.notDeepEqual(set, old);
  for (const id of set) { const m = QV.exec(id); assert.ok(m && unitOf(META, 'juz', +m[1], +m[2]) === 5, id); }
  assert.deepEqual(p.errors, []);
});

test('TST-127 c / RND-17: offline on a fresh install with the whole mushaf chosen — a full set from the suras on the device (1, 2, 78–114), and one line says why', async () => {
  const { ctx, p } = await page({ sw: true }); await withSw(p);
  await go(p); await p.waitForSelector('#rq'); await quranOnly(p);
  await p.click('[data-kind="juz"]'); await p.waitForTimeout(120); await p.selectOption('#rnB', '30'); await p.waitForTimeout(300);
  await ctx.setOffline(true);
  await p.click('#newSet'); await p.waitForFunction(() => document.querySelector('#rq') && !document.querySelector('#play [role="status"]'), null, { timeout: 30000 }); await p.waitForTimeout(300);
  const cur = await kv(p, 'random:current'); assert.equal(cur.set.length, 15); assert.equal(cur.part, 1);
  for (const id of cur.set) { const m = QV.exec(id); if (m) assert.ok(PRE.has(+m[1]), id + ' is of a sura on the device'); else assert.match(id, /^baqarah-\d+\//); }
  assert.equal(await p.textContent('#play [role="note"]'), R.part);
  // the line stays with the set (no jump when a grade is tapped), and after a reload
  const y = await p.evaluate(() => document.querySelector('#rq').getBoundingClientRect().top + scrollY);
  if (await p.locator('#rq .choice').count()) await p.locator('#rq .choice').first().click(); else await p.click('#rq .g.ok');
  await p.waitForTimeout(100); assert.equal(await p.evaluate(() => document.querySelector('#rq').getBoundingClientRect().top + scrollY), y); assert.equal(await p.locator('#play [role="note"]').count(), 1);
  await p.reload(); await p.waitForSelector('#rq'); assert.equal(await p.textContent('#play [role="note"]'), R.part);
  for (let i = 0; i < 14; i++) { assert.ok((await p.textContent('#rq')).length > 30); await p.click('#next'); await p.waitForTimeout(40); }
  assert.deepEqual(p.errors, []);
});

test('TST-127 d / RND-17: a set in progress whose sura is not on the device is kept — the message, «أعد المحاولة», and after the connection returns the same set, place and grades', async () => {
  const { ctx, p } = await page({ sw: true }); await withSw(p);
  // (q/4:12/random-number: a verse no exam cites, so its text is not in the exams' own extra.json — it needs sura 4)
  const set = ['q/4:10/next', 'q/4:12/random-number', 'q/2:5/which-number', 'baqarah-1/pages/01'];
  await seed(p, { 'random:current': cur0(set, { idx: 1, grades: ['bad', null, null, null] }) });
  await ctx.setOffline(true);
  await go(p).catch(() => {}); await p.waitForSelector('#play [data-act="retry"]');
  assert.ok((await p.textContent('#play .banner[role="alert"]')).includes(R.offQ)); assert.equal(await p.locator('#rq').count(), 0);
  assert.equal(await p.locator('#ctl[open]').count(), 0, 'the settings stay folded: the message is under them, on the screen'); assert.ok(await inView(p, '#play [data-act="retry"]'));
  // never a dead end (fix round): the place is said, «السابق» and «التالي» are there, and a question that can be read is shown
  assert.match(await p.textContent('#play .banner[role="alert"] .qn'), /٢ من ٤/); assert.equal(await p.locator('#play .roundnav #prev:not([disabled])').count(), 1);
  await p.click('#next'); await p.waitForSelector('#rq'); assert.match(await p.textContent('#rq .qn'), /٣ من ٤/); assert.equal(await p.locator('#play [data-act="retry"]').count(), 0);
  await p.click('#prev'); await p.waitForSelector('#play [data-act="retry"]'); assert.equal(await p.locator('#rq').count(), 0);
  await p.click('#prev'); await p.waitForTimeout(150); assert.match(await p.textContent('#play .banner[role="alert"] .qn'), /١ من ٤/); await p.click('#next'); await p.waitForTimeout(150);
  await p.click('[data-act="retry"]'); await p.waitForTimeout(400); assert.equal(await p.locator('#play [data-act="retry"]').count(), 1, 'still offline: still said');
  const kept = await kv(p, 'random:current'); assert.deepEqual(kept.set, set); assert.deepEqual(kept.grades, ['bad', null, null, null]); assert.equal(kept.idx, 1);
  await ctx.setOffline(false); await p.evaluate(() => dispatchEvent(new Event('online')));
  await p.waitForSelector('#rq', { timeout: 15000 }); await p.waitForTimeout(200);
  assert.match(await p.textContent('#rq .qn'), /٢ من ٤/); assert.equal((await p.textContent('#rq .ask')).trim(), R.askAya(n(12), name(4))); assert.equal((await p.textContent('#rq .qtag')).trim(), R.sura(name(4)));
  assert.match(await p.textContent('#play .banner'), /تابعتَ من حيث توقفت – ١ من ٤/);
  const now = await kv(p, 'random:current'); assert.deepEqual(now.set, set); assert.deepEqual(now.grades, ['bad', null, null, null]);
  // «رقم عشوائي» of another sura shows that sura's verse
  await p.click('#reveal'); const t4 = json('data/quran/004.json').ayat[11]; assert.ok((sourceOf(DIST)(await p.textContent('#rq .ans'))).replace(/\s/g, '').includes(t4.replace(/\s/g, '').slice(0, 30)));
  // a set that names a question that exists nowhere is still let go, as before (nothing can show it)
  await seed(p, { 'random:current': cur0(['gone/next/01', 'q/2:5/which-number']) }); await go(p); await p.waitForSelector('#rq');
  assert.equal((await kv(p, 'random:current')).set.length, 15);
  assert.deepEqual(p.errors, []);
});

test('TST-127 e / RND-14: the tip an exam wrote for «أكمل» after a verse shows with the generated question of that verse', async () => {
  const { p } = await page();
  await seed(p, { 'random:current': cur0(['q/2:18/next', 'q/2:54/next', 'q/2:19/next']) });
  await go(p); await p.waitForSelector('#rq'); await p.click('#reveal');
  const tip = json('data/exams/baqarah-1.json').questions.find(q => q.id === 'baqarah-1/next/05').tip;
  assert.ok(tip.startsWith('في السورة نفسها')); assert.ok((await p.textContent('#rq .ans .tip')).startsWith('في السورة نفسها (آية ١٧١)'));
  await p.click('#next'); await p.click('#reveal'); assert.equal(await p.locator('#rq .ans .tip').count(), 1);
  await p.click('#next'); await p.click('#reveal'); assert.equal(await p.locator('#rq .ans .tip').count(), 0, 'a verse without a written tip has none');
  assert.deepEqual(p.errors, []);
});

test('TST-128 a / RND-18, HIS-12, QZ-17: a missed «رقم عشوائي» of النساء ٣٦ — in «سجلي» with its verse and the link to its page, never «سؤال قديم»; back in «مراجعة الأخطاء» the next day, offline too; the home card counts it', async () => {
  const { ctx, p } = await page({ sw: true }); const DAY = 86400000, t0 = Date.now();
  await p.clock.install({ time: t0 }); await withSw(p);
  await seed(p, { 'random:current': cur0(['q/4:36/random-number', 'q/2:5/which-number']) });
  await go(p); await p.waitForSelector('#rq');
  assert.equal((await p.textContent('#rq .ask')).trim(), 'اقرأ الآية رقم ٣٦ من سورة النساء'); assert.equal((await p.textContent('#rq .bignum')).trim(), '٣٦');
  await p.click('#reveal'); await p.click('#rq .g.bad'); await p.waitForTimeout(400);
  const text = json('data/quran/004.json').ayat[35], squash = t => t.replace(/[\u06D6-\u06ED\s]/g, '');
  await go(p, 'history/');
  const rv = p.locator('.rv').first(), body = await rv.textContent();
  assert.equal((await rv.locator('.qtag').first().textContent()).trim(), P.history.anySpan); assert.ok(!body.includes(P.history.old), 'not «سؤال قديم»');
  assert.ok(squash(body).includes(squash(text).slice(0, 40)), 'the verse is shown: ' + body.slice(0, 200));
  const pg = unitOf(META, 'page', 4, 36); assert.equal((await rv.locator('a').textContent()).trim(), P.history.practice(n(pg))); assert.match(await rv.locator('a').getAttribute('href'), new RegExp(`quiz/\\?by=page&from=${pg}&to=${pg}`));
  // the next day: the home card counts it, the review asks it — offline (sura 4 was read once)
  await p.clock.setFixedTime(t0 + DAY + 3600000); await ctx.setOffline(true);
  await go(p, '').catch(() => {}); await p.waitForSelector('a[href$="random/?due=1"]'); assert.match(await p.textContent('a[href$="random/?due=1"]'), /١/);
  await go(p, 'random/?due=1').catch(() => {}); await p.waitForSelector('#rq');
  assert.deepEqual((await kv(p, 'review:current')).set, ['q/4:36/random-number']); assert.equal((await p.textContent('#rq .bignum')).trim(), '٣٦'); assert.equal((await p.textContent('#rq .qtag')).trim(), R.sura(name(4)));
  await p.click('#reveal'); assert.ok(squash(sourceOf(DIST)(await p.textContent('#rq .ans'))).includes(squash(text).slice(0, 40)));
  assert.deepEqual(p.errors, []);
});

test('TST-128 b / RND-18: ids made before today resolve for ever — a set in progress and events naming `baqarah-1/random-number/12`, `baqarah-1/which-number/7` and `baqarah-1/next/03` open and show', async () => {
  const { p } = await page(); const t = Date.now() - 3600000;
  const ev = (qid, type, g, snap) => ({ id: 'old-' + qid, t, updatedAt: t, dev: 'd', session: 's-old', tool: 'random', src: 'baqarah-1', type, qid, g, snap });
  const set = ['baqarah-1/random-number/12', 'baqarah-1/next/03', 'baqarah-1/which-number/7'];
  await seed(p, { 'random:current': cur0(set, { grades: ['bad', 'mid', null] }) }, [
    ev(set[0], 'random-number', 'bad', { ask: 'اقرأ الآية رقم ١٢ من سورة البقرة', prompt: '١٢', answerRefs: ['2:12'], answer: 'x', unit: 'آية' }),
    ev(set[1], 'next', 'mid', { ask: '', prompt: 'x', answerRefs: ['2:9'], answer: 'y', unit: 'آية' })]);
  await go(p); await p.waitForSelector('#rq');
  assert.deepEqual((await kv(p, 'random:current')).set, set, 'the set is kept as it was');
  assert.equal((await p.textContent('#rq .ask')).trim(), 'اقرأ الآية رقم ١٢ من سورة البقرة'); assert.equal((await p.textContent('#rq .bignum')).trim(), '١٢'); assert.match(await p.textContent('#rq .qtag'), /الربعان ١–٢/);
  await p.click('#reveal'); const t12 = json('data/quran/002.json').ayat[11]; assert.ok((sourceOf(DIST)(await p.textContent('#rq .ans'))).replace(/\s/g, '').includes(t12.replace(/\s/g, '').slice(0, 20)));
  await p.click('#next'); await p.waitForTimeout(100); assert.match(await p.textContent('#rq .qtag.alt'), /أكمل/); assert.ok((await p.textContent('#rq .prompt, #rq .pr, #rq')).length > 40);
  await p.click('#next'); await p.waitForTimeout(100); assert.equal(await p.locator('#rq .choice').count(), 4); assert.equal(await p.locator('#rq .choice').filter({ hasText: /^٧$/ }).count(), 1);
  await go(p, 'history/'); const all = await p.textContent('#main');
  assert.ok(!all.includes(P.history.old), 'none is «سؤال قديم»'); assert.equal(await p.locator('.rv').count(), 2);
  assert.ok((await p.locator('.rv').allTextContents()).map(sourceOf(DIST)).some(x => x.replace(/\s/g, '').includes(t12.replace(/\s/g, '').slice(0, 20))), 'the old «رقم عشوائي» shows its verse from the text');
  assert.equal(await p.locator('.rv a[href*="exam/?id=baqarah-1"]').count(), 1, 'the written question leads to its exam');
  await go(p, 'random/?due=1'); assert.deepEqual(p.errors, []);
});

// ---- the fix round of 2026-12-25 (reviewer B1, 3, 6; tester 1–4, 8, 11–14) ----
function inView(p, sel) { return p.$eval(sel, e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }); }

test('TST-126 f / RND-16: chips that were not in a row — the largest run is his span, no verse of an exam he had left out; one line says so once', async () => {
  const { p } = await page();
  await seed(p, { 'random:prefs': { src: ['baqarah-1', 'baqarah-10', 'tuhfa'], n: 10, ranges: { quran2: [1, 286], tuhfa: [1, 61] }, updatedAt: 5 } });
  await go(p); await p.waitForSelector('#rq');
  assert.equal(await p.textContent('#play > .banner'), R.cut('صفحة ٢ – البقرة إلى صفحة ٦')); assert.ok(await inView(p, '#play > .banner'), 'the line is on the screen');
  const s = await kv(p, 'random:prefs'); assert.deepEqual(s.span, { kind: 'page', a: 2, b: 6 }); assert.deepEqual(s.ranges.quran2, [1, 37]); assert.deepEqual(span(META, 'page', 2, 6), { from: [2, 1], to: [2, 37] });
  for (const id of (await kv(p, 'random:current')).set) { const m = QV.exec(id); if (m) assert.ok(+m[1] === 2 && +m[2] <= 37, id); else assert.match(id, /^(baqarah-1|tuhfa)\//, id); }
  await ctl(p); assert.equal(await p.textContent('#rnSpan'), '٣٧ آية – من البقرة ١ إلى البقرة ٣٧');
  // the line stays through a grade (nothing jumps), and is not said again
  const y = await p.evaluate(() => document.querySelector('#rq').getBoundingClientRect().top + scrollY);
  if (await p.locator('#rq .choice').count()) await p.locator('#rq .choice').first().click(); else await p.click('#rq .g.ok');
  await p.waitForTimeout(100); assert.equal(await p.evaluate(() => document.querySelector('#rq').getBoundingClientRect().top + scrollY), y); assert.equal(await p.locator('#play > .banner').count(), 1);
  await p.reload(); await p.waitForSelector('#rq'); assert.equal(await p.locator('#play > .banner:not([role])').filter({ hasText: 'اختيارك السابق' }).count(), 0, 'said once');
  assert.deepEqual((await kv(p, 'random:prefs')).span, { kind: 'page', a: 2, b: 6 });
  // chips in a row: no line
  await seed(p, { 'random:prefs': { src: ['baqarah-3', 'baqarah-4'], n: 10, ranges: { quran2: [1, 286] }, updatedAt: 5 }, 'random:current': null });
  await go(p); await p.waitForSelector('#rq'); assert.equal(await p.locator('#play > .banner').count(), 0); assert.equal((await kv(p, 'random:prefs')).updatedAt, 5);
  assert.deepEqual(p.errors, []);
});

test('TST-126 g / RND-16: the Quran not chosen — a saved verse range is not overwritten; an older build that turned every Quran chip off is obeyed; the link to «اختبار أي مدى» is a 44 px target; the folded line does not move the picker', async () => {
  const { p } = await page();
  await seed(p, { 'random:prefs': { src: ['tuhfa'], n: 10, ranges: { quran2: [5, 9], tuhfa: [1, 61] }, updatedAt: 5 } });
  await go(p); await p.waitForSelector('#rq'); await ctl(p);
  await p.click('[data-size="15"]'); await p.waitForTimeout(150);
  let s = await kv(p, 'random:prefs'); assert.deepEqual(s.ranges.quran2, [5, 9], 'left as he saved it'); assert.deepEqual(s.src, ['tuhfa']); assert.equal(s.n, 15);
  // this build wrote `quran` and the exams; an older build then turned every Quran chip off (it leaves `quran` and `w` as they are)
  await seed(p, { 'random:prefs': { src: ['quran', 'tuhfa'], n: 10, ranges: { quran2: [1, 286], tuhfa: [1, 61] }, span: { kind: 'sura', a: 2, b: 2 }, w: 5, updatedAt: 9 }, 'random:current': null });
  await go(p); await p.waitForSelector('#rq'); await ctl(p);
  assert.equal(await p.getAttribute('[data-src="quran"]', 'aria-pressed'), 'false', 'the Quran stays off'); assert.ok((await kv(p, 'random:current')).set.every(id => id.startsWith('tuhfa/')));
  // … and one chip left on there keeps it on; what this build wrote last is read as written
  for (const [src, w, on] of [[['quran', 'baqarah-4', 'tuhfa'], 5, 'true'], [['quran', ...QIDS, 'tuhfa'], 9, 'true'], [['quran', 'tuhfa'], 9, 'true'], [['tuhfa'], 9, 'false']]) {
    await seed(p, { 'random:prefs': { src, n: 10, ranges: { quran2: [1, 286], tuhfa: [1, 61] }, span: { kind: 'sura', a: 2, b: 2 }, w, updatedAt: 9 } });
    await go(p); await p.waitForSelector('#rq'); await ctl(p); assert.equal(await p.getAttribute('[data-src="quran"]', 'aria-pressed'), on, JSON.stringify([src, w]));
  }
  await p.click('[data-size="25"]'); await p.waitForTimeout(150); s = await kv(p, 'random:prefs'); assert.equal(s.w, s.updatedAt, 'written by this build');
  await p.click('[data-src="quran"]'); await p.waitForTimeout(150);
  // tester 12: the link is a button-sized target
  const box = await p.locator('#ctl a[href*="quiz/"]').boundingBox(); assert.ok(box.height >= 44 && box.width >= 44, JSON.stringify(box));
  // tester 13: with the settings open, a longer name of the span does not rewrite the folded line — nothing under the finger moves
  const sum = () => p.$eval('#ctl > summary', e => [e.textContent, e.getBoundingClientRect().height]), top = sel => p.$eval(sel, e => e.getBoundingClientRect().top + scrollY);
  const s0 = await sum(), k0 = await top('[data-kind="page"]');
  await p.click('[data-kind="page"]'); await p.waitForTimeout(120); assert.equal(await top('[data-kind="page"]'), k0);
  const a0 = await top('#rnA'); await p.selectOption('#rnA', '50'); await p.waitForTimeout(120); await p.selectOption('#rnB', '55'); await p.waitForTimeout(150);
  assert.deepEqual(await sum(), s0); assert.equal(await top('#rnA'), a0); assert.equal(await top('[data-kind="page"]'), k0);
  // folded: the line names what is chosen now
  await p.click('#ctl > summary'); await p.waitForTimeout(150); assert.match(await p.textContent('#ctl > summary'), /صفحة ٥٠ – .* إلى صفحة ٥٥/);
  assert.ok(!(await sideways(p))); assert.deepEqual(p.errors, []);
});

test('TST-127 f / RND-17: the poems chosen and nothing of the Quran\'s span on the device — the set says the Quran is missing, with «أعد المحاولة»; back online it is built again if he has not touched it, and never under his hands', async () => {
  const { ctx, p } = await page({ sw: true }); await withSw(p);
  await seed(p, { 'random:prefs': { src: ['quran', 'tuhfa'], n: 10, ranges: { tuhfa: [1, 61] }, span: { kind: 'juz', a: 5, b: 5 }, updatedAt: 1 } });
  await ctx.setOffline(true); await go(p).catch(() => {}); await p.waitForSelector('#rq');
  let c = await kv(p, 'random:current'); assert.equal(c.part, 2); assert.equal(c.set.length, 10); assert.ok(c.set.every(id => id.startsWith('tuhfa/')));
  assert.ok((await p.textContent('#play .banner[role="alert"]')).startsWith(R.noQuran)); assert.equal(await p.locator('#play [data-act="retry"]').count(), 1); assert.equal(await p.locator('#play [role="note"]').count(), 0, 'not the line of a part of the span');
  // he goes on with it: the connection coming back replaces nothing
  if (await p.locator('#rq .choice').count()) await p.locator('#rq .choice').first().click(); else await p.click('#rq .g.ok');
  await p.waitForTimeout(150); await ctx.setOffline(false); await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(2000);
  assert.deepEqual((await kv(p, 'random:current')).set, c.set); assert.equal(await p.locator('#play [data-act="retry"]').count(), 1, 'the offer stays');
  // «أعد المحاولة» is his tap: the set is built with the Quran, and the line goes
  await p.click('#play [data-act="retry"]'); await p.waitForFunction(() => document.querySelector('#rq') && !document.querySelector('#play [data-act="retry"]'), null, { timeout: 15000 }); await p.waitForTimeout(200);
  c = await kv(p, 'random:current'); assert.equal(c.part, undefined); assert.ok(c.set.some(id => QV.test(id)) && c.set.some(id => id.startsWith('tuhfa/')));
  // not touched: built again by itself when the connection returns (another span never read)
  await ctl(p); await ctx.setOffline(true); await p.selectOption('#rnA', '7'); await p.waitForTimeout(200); await p.click('#newSet'); await p.waitForSelector('#play .banner[role="alert"]'); await p.waitForTimeout(200);
  c = await kv(p, 'random:current'); assert.equal(c.part, 2);
  await ctx.setOffline(false); await p.evaluate(() => dispatchEvent(new Event('online')));
  await p.waitForFunction(() => document.querySelector('#rq') && !document.querySelector('#play [data-act="retry"]'), null, { timeout: 15000 }); await p.waitForTimeout(300);
  c = await kv(p, 'random:current'); assert.equal(c.part, undefined); assert.ok(c.set.some(id => { const m = QV.exec(id); return m && unitOf(META, 'juz', +m[1], +m[2]) === 7; }));
  assert.deepEqual(p.errors, []);
});

test('TST-127 g / RND-17: a slow or weak connection — the loading line is on the screen from the first paint; a span changed meanwhile is the one the set is built from; after a sura fails the set is dealt from the suras already read', async () => {
  const { p } = await page();
  await seed(p, { 'random:prefs': { src: ['quran'], n: 10, ranges: {}, span: { kind: 'sura', a: 4, b: 5 }, updatedAt: 1 } });
  let hold = true; const waiting = [];
  await p.route(/data\/quran\/\d{3}\.json/, r => { if (hold) waiting.push(r); else r.continue(); });
  await p.goto(BASE + 'random/'); await p.waitForSelector('#rnMsg[role="status"]');
  assert.equal(await p.textContent('#rnMsg'), QZ.loading); assert.ok(await inView(p, '#rnMsg'), 'no blank page under the title'); assert.equal(await p.locator('[data-src="quran"]').count(), 1, 'the settings are there meanwhile');
  // he changes the span while the texts are read: the set comes from the new one
  await p.selectOption('#rnA', '112'); await p.waitForTimeout(200);
  hold = false; for (const r of waiting) await r.continue().catch(() => {});
  await p.waitForSelector('#rq', { timeout: 15000 }); await p.waitForTimeout(300);
  const set = (await kv(p, 'random:current')).set; assert.ok(set.length && set.every(id => /^q\/112:/.test(id)), set.join(' ')); assert.equal(set.length, 4, 'four verses: four questions (RND-15)');
  assert.equal(await p.locator('#ctl[open]').count(), 1, 'the settings he was using stay open'); assert.equal(await p.evaluate(() => document.activeElement?.id), 'rnA');
  assert.deepEqual((await kv(p, 'random:prefs')).span, { kind: 'sura', a: 112, b: 112 });
  // three suras that cannot be read (67–69), the others can: one round of reading, then the set is dealt from what was read —
  // no sura is asked for after the first answer that was not asked for before it
  await p.unroute(/data\/quran\/\d{3}\.json/); await p.route(/data\/quran\/06[789]\.json/, r => r.abort());
  let round1 = 0; const done = r => { if (!round1 && /data\/quran\/\d{3}\.json/.test(r.url())) round1 = p.suras.length; }; p.on('requestfinished', done); p.on('requestfailed', done);
  await p.click('[data-kind="juz"]'); await p.waitForTimeout(150); await p.selectOption('#rnA', '29'); await p.waitForTimeout(200);
  p.suras.length = 0; await p.click('#newSet'); await p.waitForFunction(() => document.querySelector('#rq') && !document.querySelector('#rnMsg'), null, { timeout: 20000 }); await p.waitForTimeout(300);
  const c = await kv(p, 'random:current'), asked = [...p.suras], first = asked.slice(0, round1); assert.equal(c.set.length, 10); assert.equal(c.part, 1);
  assert.ok(round1 > 0 && first.some(s => s >= 67 && s <= 69), 'the first round asked for a sura that fails: ' + first.join(' '));
  assert.deepEqual(asked.slice(round1).filter(s => !first.includes(s)), [], 'no second round of reading — ' + asked.join(' '));
  for (const id of c.set) { const m = QV.exec(id); assert.ok(m && +m[1] > 69 && first.includes(+m[1]), id + ' is of a sura read in the first round'); }
  assert.equal(await p.textContent('#play [role="note"]'), R.part);
  assert.deepEqual(p.errors, []);
});
