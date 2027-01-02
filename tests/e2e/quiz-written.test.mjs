// QZ-11: the written questions and look-alike notes of the exams inside «اختبار أي مدى» (quiz/); QZ-19: the outlines of
// every sura that has them (data/outlines/); QZ-21 (TST-115): the aims of every sura (data/sura-info.json), outlines or
// not. Needs dist/ (npm run build), or KH_DIST=<a build>.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { QZ } from '../../site/assets/js/core/strings.quiz.ar.js';
import { n, fullDate } from '../../site/assets/js/core/fmt.js';
import { span, verses, ord, unitOf, surasOf } from '../../site/assets/js/core/span-logic.js';
import { answerNumbers, normalizeExam } from '../../site/assets/js/core/content.js';
import { parseRef } from '../../site/assets/js/core/refs.js';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const src = t => (drawn ||= sourceOf(DIST))(t); let drawn;
let browser, srv, BASE;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST, { cacheControl: 'max-age=600' }); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); });

const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', p), 'utf8'));
const OI = json('data/outlines/index.json').suras, OUTL = Object.fromEntries(OI.map(s => [s, json(`data/outlines/${String(s).padStart(3, '0')}.json`)]));
// QZ-21, DATA-65: «من مقاصد السورة» of «المختصر» and al-Biqa'i's sentence, for all 114 suras
const SI = json('data/sura-info.json'), MOKH = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/source/mokhtasar/aims.json'), 'utf8'));
const meta = json('data/quran/meta.json'), K = json('data/quran/next-prompts.json').k, rt = json('data/round-types.json'), index = json('data/exams/index.json');
const WRITTEN = ['pages', 'topic-end', 'repeated-word', 'lookalikes', 'mid-verse', 'chain'];
// after the written rounds: the generated ones (QZ-12 added the drills; every span used here has four verses or more)
const GEN = ['rand', 'which', 'letters', 'hide', 'order', 'pmap'];
const EX = index.exams.filter(e => e.kind === 'quran' && e.status === 'published' && e.sura && e.file)
  .map(e => ({ e, ex: normalizeExam(json('data/exams/' + e.file), rt, e) }));
const exOf = id => EX.find(x => x.e.id === id);
const ALL_WRITTEN = EX.reduce((s, { ex }) => s + ex.questions.filter(q => WRITTEN.includes(q.type)).length, 0);
const nextOf = ([s, a]) => (a < meta.suras[s - 1].ayas ? [s, a + 1] : s < 114 ? [s + 1, 1] : null);
const eligible = list => list.filter(v => K[v[0]][v[1] - 1] > 0 && nextOf(v));
const gradableExam = t => !!rt.types.find(x => x.id === t)?.gradable?.exam;

// the expected content of a span, computed in Node from the exam files (QZ-11 a, b) and the outline files (QZ-19)
function model(kind, a, b, outl = OUTL, si = SI) {
  const sp = span(meta, kind, a, b), A = ord(meta, ...sp.from), Z = ord(meta, ...sp.to);
  const by = Object.fromEntries(WRITTEN.map(t => [t, []])), sums = [];
  for (const { e, ex } of EX) {
    const [lo, hi] = e.range;
    if (ord(meta, e.sura, hi) < A || ord(meta, e.sura, lo) > Z) continue;
    const held = v => { const o = ord(meta, e.sura, v); return o >= A && o <= Z; };
    for (const q of ex.questions) {
      if (!WRITTEN.includes(q.type)) continue;
      const v = answerNumbers(q), at = v.find(x => x >= lo && x <= hi) ?? (v[0] < lo ? lo : hi);
      if (held(at)) by[q.type].push(q);
    }
    for (const bl of ex.summary || []) {
      const items = bl.kind === 'lookalikes' ? bl.items.filter(it => it.refs.some(r => { const p = parseRef(r); return p.sura === e.sura && held(p.aya); })) : [];
      if (items.length) sums.push({ kind: bl.kind, items, ours: ex.review === 'unreviewed', k: ord(meta, e.sura, hi) + 0.5 });
    }
  }
  for (const s of surasOf(meta, sp.from, sp.to)) {
    // QZ-21: every sura of the span has its aims, whatever part of it the span holds and outlines or not
    if (si) sums.push({ kind: 'aim', sura: s, aim: si.suras[s - 1], k: ord(meta, s, 1) - 0.5 });
    const o = outl[s]; if (!o) continue;
    for (const x of o.sections) {
      const items = x.items.filter(it => { const v = ord(meta, s, parseRef(it.range).aya); return v >= A && v <= Z; });
      if (items.length) sums.push({ kind: 'outline', sura: s, sec: x, items, ours: x.review === 'unreviewed', k: ord(meta, s, x.from) });
    }
  }
  sums.sort((x, y) => x.k - y.k);
  const tabs = [sums.length ? 'summary' : '', 'next', ...WRITTEN.filter(t => by[t].length), ...GEN].filter(Boolean);
  return { sp, by, sums, cards: sums.filter(x => x.kind !== 'aim'), tabs, total: WRITTEN.reduce((s, t) => s + by[t].length, 0) };
}
const roundTitle = id => { for (const { ex } of EX) { const r = ex.rounds.find(x => x.id === id); if (r) return r.title; } return id; };

const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
const events = p => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('events').objectStore('events').getAll(); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }));
async function page() {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const AR = '٠١٢٣٤٥٦٧٨٩';
const num = s => +[...s].map(c => (AR.includes(c) ? AR.indexOf(c) : c)).join('');
const nums = s => (s.match(/[٠-٩0-9]+/g) || []).map(num);
// not the helper of quiz.test.mjs: a saved summary round has no article.q to wait for
const openQ = async (p, q = '') => { await p.goto(BASE + 'quiz/' + (q ? '?' + q : '')); await settle(p); await p.waitForSelector('#rounds .rt'); };
const openSpan = (p, [k, a, b]) => openQ(p, `by=${k}&from=${a}&to=${b}`);
const tabIds = p => p.$$eval('#rounds .rt', b => b.map(x => x.id.slice(4)));
const tabText = (p, t) => p.textContent('#tab-' + t);
const counterOf = async (p, t) => (await p.locator(`#tab-${t} .c`).count()) ? nums(await p.textContent(`#tab-${t} .c`)) : null;
// QZ-22: the rounds come shuffled; a test that finds a card by its place in the exams' own order chooses «بالترتيب» first
const inOrder = async p => { if (await p.locator('[data-sort="1"][aria-pressed="false"]').count()) { await p.click('[data-sort="1"]'); await p.waitForTimeout(150); } };
const goTab = async (p, t) => { await p.click('#tab-' + t); await p.waitForTimeout(150); await inOrder(p); };
const cardCount = p => p.locator('#qs article.q').count();
const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
// QZ-20: «قبل أن تبدأ» is folds (a sura, its sections inside); a card is a fold that holds its list itself, headed by
// its summary. All are closed until opened: what must be seen or tapped is opened first.
const CARD = '#qs details:has(> ul)', HEAD = CARD + ' > summary';
// QZ-21: a sura's two aim lines — «من مقاصد السورة» of «المختصر» (its credit links to QuranEnc.com), then al-Biqa'i's
// (its book links to Shamela); how many of each a span's model has
const AIM_M = '#qs .aim:has(a[href^="https://quranenc.com/"])', AIM_B = '#qs .aim:has(a[href^="https://shamela.ws/"])';
const aimsOf = m => m.sums.filter(b => b.kind === 'aim'), biqaiOf = m => aimsOf(m).filter(b => b.aim.biqai);
const mokhLine = s => `${QZ.aimM} ${MOKH.aims[s - 1].text}${QZ.mokh} – ${MOKH.publisher} – QuranEnc.com – ${QZ.ver(MOKH.version)}`;
const openAll = async p => { await p.$$eval('#qs details', ds => ds.forEach(d => { d.open = true; })); await p.waitForTimeout(100); };
const examGrade = async (p, id, qid, type, v) => {
  await p.goto(BASE + 'exam/?id=' + id); await settle(p);
  await p.click('#tab-' + type); await p.waitForTimeout(200);
  await p.click(`[data-g="${qid}"][data-v="${v}"]`); await p.waitForTimeout(400);
};

test('data sanity: the published Quran exams of al-Baqarah (ten since EX-41), written questions exist (computed in Node)', () => {
  assert.equal(EX.length, 10);
  assert.ok(ALL_WRITTEN > 0);
  const m = model('sura', 2, 2);
  assert.equal(m.total, ALL_WRITTEN, 'every written question belongs to a verse of its own exam');
  assert.deepEqual(model('rub', 2, 2).sp, { from: [2, 26], to: [2, 43] });
});

test('QZ-11 b: tabs, order, titles, counters and card ids follow the span', async () => {
  const SPANS = [['rub', 1, 2], ['rub', 2, 2], ['rub', 3, 3], ['rub', 8, 8], ['rub', 9, 9], ['page', 2, 2], ['page', 3, 4], ['juz', 1, 1], ['juz', 2, 2], ['sura', 2, 2], ['sura', 1, 1], ['sura', 1, 3]];
  const { ctx, p } = await page();
  for (const sp of SPANS) {
    const m = model(...sp), tag = sp.join('/');
    await openSpan(p, sp);
    assert.deepEqual(await tabIds(p), m.tabs, tag + ': tab ids and order');
    assert.ok(await p.locator('#rounds .rt[aria-selected="true"]').count() === 1, tag + ': one tab selected');
    for (const t of m.tabs) {
      if (WRITTEN.includes(t)) {
        assert.equal((await p.textContent(`#tab-${t} .c`)).trim(), `${n(0)}/${n(m.by[t].length)}`, `${tag} ${t}: counter in Arabic-Indic digits`);
        assert.ok((await tabText(p, t)).startsWith(roundTitle(t)), `${tag} ${t}: tab carries the exam's own round title`);
      } else assert.equal(await p.locator(`#tab-${t} .c`).count(), 0, `${tag} ${t}: generated tab has no counter`);
    }
    assert.equal((await tabText(p, 'next')).trim(), QZ.rounds.next);
    for (const t of m.tabs.filter(x => WRITTEN.includes(x))) {
      await goTab(p, t);
      assert.equal(await p.getAttribute('#tab-' + t, 'aria-selected'), 'true');
      assert.equal(await cardCount(p), m.by[t].length, `${tag} ${t}: cards`);
      assert.deepEqual(await p.$$eval('#qs article.q', a => a.map(x => x.id)), m.by[t].map((_, i) => 'w-' + i), `${tag} ${t}: card ids`);
    }
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 c: every written card has a reveal toggle and three grades; reveal and hide', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['rub', 1, 2]);
  const m = model('rub', 1, 2);
  for (const t of m.tabs.filter(x => WRITTEN.includes(x))) {
    await goTab(p, t);
    const k = m.by[t].length;
    assert.equal(await p.locator('#qs [data-wopen]').count(), k, t + ': one toggle per card');
    assert.equal(await p.locator('#qs [data-wg]').count(), 3 * k, t + ': three grade buttons per card');
    assert.deepEqual(await p.$$eval('#w-0 [data-wg]', b => b.map(x => x.dataset.v)), ['ok', 'mid', 'bad']);
    assert.equal(await p.locator('#qs .ans').count(), 0, t + ': nothing revealed at first');
  }
  await goTab(p, m.tabs.find(x => WRITTEN.includes(x)));
  const tg = p.locator('#w-0 [data-wopen="0"]');
  assert.equal(await tg.getAttribute('aria-expanded'), 'false');
  await tg.click(); await p.waitForTimeout(200);
  assert.equal(await p.locator('#w-0 .ans').count(), 1);
  assert.equal(await p.getAttribute('#w-0 [data-wopen="0"]', 'aria-expanded'), 'true');
  assert.equal(await p.locator('#w-1 .ans').count(), 0, 'only the tapped card opens');
  assert.equal((await p.textContent('#w-0 [data-wopen="0"]')).trim(), S.exam.hide);
  await p.click('#w-0 [data-wopen="0"]'); await p.waitForTimeout(200);
  assert.equal(await p.locator('#w-0 .ans').count(), 0);
  assert.equal(await p.getAttribute('#w-0 [data-wopen="0"]', 'aria-expanded'), 'false');
  assert.equal((await p.textContent('#w-0 [data-wopen="0"]')).trim(), S.exam.reveal);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 d: a grade in the quiz is the exam\'s grade (store key, history event, clear, exam page)', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['rub', 1, 2]);
  const m = model('rub', 1, 2), type = 'lookalikes', qs = m.by[type], i = 2, q = qs[i];
  assert.ok(q && qs.length > 3, 'enough lookalikes questions');
  await goTab(p, type);
  await p.click(`#w-${i} [data-wg="${i}"][data-v="ok"]`); await p.waitForTimeout(500);
  assert.equal(await p.getAttribute(`#w-${i} [data-v="ok"]`, 'aria-pressed'), 'true');
  assert.match(await p.getAttribute('#w-' + i, 'class'), /\br-ok\b/);
  assert.equal((await p.textContent(`#tab-${type} .c`)).trim(), `${n(1)}/${n(qs.length)}`);
  assert.equal((await kv(p, 'exam:' + q.src))?.grades?.[q.id], 'ok', 'written into exam:<id>');
  let ev = (await events(p)).filter(e => e.qid === q.id && !e.deleted);
  assert.equal(ev.length, 1, 'one live history event');
  assert.equal(ev[0].g, 'ok'); assert.equal(ev[0].src, q.src); assert.equal(ev[0].tool, 'exam'); assert.equal(ev[0].type, type);
  // same session: tapping the same grade clears it and tombstones its event; tapping again grades once more
  await p.click(`#w-${i} [data-v="ok"]`); await p.waitForTimeout(400);
  assert.equal((await kv(p, 'exam:' + q.src)).grades[q.id], undefined);
  assert.ok((await events(p)).filter(e => e.qid === q.id).every(e => e.deleted), 'event tombstoned in its own session');
  await p.click(`#w-${i} [data-v="ok"]`); await p.waitForTimeout(400);
  assert.equal((await kv(p, 'exam:' + q.src)).grades[q.id], 'ok');
  // the exam page shows it
  await p.goto(BASE + 'exam/?id=' + q.src); await settle(p);
  const sc = nums(await p.textContent('#score'));
  assert.deepEqual(sc, [1, 0, 0, exOf(q.src).ex.questions.filter(x => gradableExam(x.type)).length], 'exam score line');
  await p.click('#tab-' + type); await p.waitForTimeout(200);
  await p.click(`[data-q="${q.id}"] [data-up]`); // EX-46: a graded card is drawn folded
  assert.equal(await p.getAttribute(`[data-g="${q.id}"][data-v="ok"]`, 'aria-pressed'), 'true');
  // back in the quiz: re-grade, then clear by tapping the same grade
  await openSpan(p, ['rub', 1, 2]); await goTab(p, type);
  await p.click(`#w-${i} [data-up]`);
  assert.equal(await p.getAttribute(`#w-${i} [data-v="ok"]`, 'aria-pressed'), 'true', 'restored after reload');
  await p.click(`#w-${i} [data-v="bad"]`); await p.waitForTimeout(400);
  assert.equal(await p.getAttribute(`#w-${i} [data-v="bad"]`, 'aria-pressed'), 'true');
  assert.equal(await p.getAttribute(`#w-${i} [data-v="ok"]`, 'aria-pressed'), 'false');
  assert.equal((await kv(p, 'exam:' + q.src)).grades[q.id], 'bad');
  await p.click(`#w-${i} [data-v="bad"]`); await p.waitForTimeout(400);
  assert.equal(await p.getAttribute(`#w-${i} [data-v="bad"]`, 'aria-pressed'), 'false');
  assert.equal(await p.locator(`#w-${i}.r-bad, #w-${i}.r-ok, #w-${i}.r-mid`).count(), 0, 'no grade class left');
  assert.equal((await p.textContent(`#tab-${type} .c`)).trim(), `${n(0)}/${n(qs.length)}`);
  assert.equal((await kv(p, 'exam:' + q.src)).grades[q.id], undefined, 'cleared in the exam state');
  // history keeps the earlier session's event; only this session's («bad») event is tombstoned
  ev = (await events(p)).filter(e => e.qid === q.id && e.g === 'bad');
  assert.ok(ev.length === 1 && ev[0].deleted, 'the event of this session is tombstoned');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 d: a grade given on the exam page appears in the right round and only in spans holding its verse', async () => {
  const { ctx, p } = await page();
  const m2 = model('rub', 2, 2), m1 = model('rub', 1, 1), type = 'lookalikes';
  const q = m2.by[type][0], i2 = m2.by[type].indexOf(q);
  assert.ok(q && !m1.by[type].includes(q), 'a lookalikes question that belongs to rub 2 only');
  await examGrade(p, q.src, q.id, type, 'mid');
  await openSpan(p, ['rub', 2, 2]); await goTab(p, type);
  await p.click(`#w-${i2} [data-up]`); // EX-46
  assert.equal(await p.getAttribute(`#w-${i2} [data-v="mid"]`, 'aria-pressed'), 'true');
  assert.match(await p.getAttribute('#w-' + i2, 'class'), /\br-mid\b/);
  assert.equal(await p.locator('#qs .g[aria-pressed="true"]').count(), 1, 'exactly one pressed grade');
  assert.equal((await p.textContent(`#tab-${type} .c`)).trim(), `${n(1)}/${n(m2.by[type].length)}`);
  await openSpan(p, ['rub', 1, 2]); await goTab(p, type);
  const i12 = model('rub', 1, 2).by[type].indexOf(q);
  await p.click(`#w-${i12} [data-up]`);
  assert.equal(await p.getAttribute(`#w-${i12} [data-v="mid"]`, 'aria-pressed'), 'true', 'also in the wider span');
  if (m1.by[type].length) {
    await openSpan(p, ['rub', 1, 1]);
    assert.equal((await p.textContent(`#tab-${type} .c`)).trim(), `${n(0)}/${n(m1.by[type].length)}`, 'not counted in rub 1');
  }
  // and one in every other written type, graded on the exam page, is found at its index
  for (const t of WRITTEN.filter(x => x !== type && model('rub', 1, 2).by[x].length)) {
    const qq = model('rub', 1, 2).by[t][0];
    await examGrade(p, qq.src, qq.id, t, 'bad');
    await openSpan(p, ['rub', 1, 2]); await goTab(p, t);
    await p.click('#w-0 [data-up]');
    assert.equal(await p.getAttribute('#w-0 [data-v="bad"]', 'aria-pressed'), 'true', t + ': graded on the exam page');
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 e: a graded written «next» moves once to the verse before its answer; an existing verse grade stays', async () => {
  const e1 = exOf('baqarah-1').ex, nq = e1.questions.find(q => q.id === 'baqarah-1/next/01');
  const av = answerNumbers(nq)[0], vb = av - 1, key = '2:' + vb;
  assert.ok(av > 1 && K[2][vb - 1] > 0, 'the verse before the answer can be asked');
  const r = unitOf(meta, 'rub', 2, av), sp = span(meta, 'rub', r, r), l = verses(meta, sp.from, sp.to), t = eligible(l).length;
  assert.ok(l.some(v => v[0] === 2 && v[1] === vb), 'span holds the verse');
  {
    const { ctx, p } = await page();
    await examGrade(p, 'baqarah-1', nq.id, 'next', 'ok');
    assert.equal((await kv(p, 'exam:baqarah-1')).grades[nq.id], 'ok');
    await openSpan(p, ['rub', r, r]);
    assert.equal((await kv(p, 'quiz:g'))?.[key], 'ok', 'moved to ' + key);
    assert.equal((await p.textContent('#qzTally')).trim(), QZ.tally(n(1), n(t), n(1), n(0), n(0)));
    assert.equal((await kv(p, 'exam:baqarah-1')).grades[nq.id], 'ok', 'the exam keeps its own grade');
    // once: a second visit, also by a wider span, changes nothing and counts it once
    await openSpan(p, ['sura', 2, 2]);
    assert.deepEqual(await kv(p, 'quiz:g'), { [key]: 'ok' });
    assert.equal(nums(await p.textContent('#qzTally'))[0], 1);
    await openSpan(p, ['rub', r, r]);
    assert.equal((await p.textContent('#qzTally')).trim(), QZ.tally(n(1), n(t), n(1), n(0), n(0)));
    assert.deepEqual(p.errors, []); await ctx.close();
  }
  {
    // a verse grade given in the quiz first is not overwritten
    const { ctx, p } = await page(); await openSpan(p, ['rub', r, r]);
    const idx = l.findIndex(v => v[0] === 2 && v[1] === vb);
    for (let k = 0; k < 40 && !(await p.locator('#q-' + idx).count()); k++) {
      if (!(await p.locator('[data-act="more"]').count())) break;
      await p.click('[data-act="more"]'); await p.waitForTimeout(250);
    }
    assert.equal(await p.locator('#q-' + idx).count(), 1, 'card of the verse found');
    await p.click(`#q-${idx} [data-open]`); await p.waitForTimeout(150);
    await p.click(`#q-${idx} [data-v="bad"]`); await p.waitForTimeout(400);
    assert.equal((await kv(p, 'quiz:g'))[key], 'bad');
    await examGrade(p, 'baqarah-1', nq.id, 'next', 'ok');
    await openSpan(p, ['rub', r, r]);
    assert.equal((await kv(p, 'quiz:g'))[key], 'bad', 'verse grade stays');
    assert.equal((await p.textContent('#qzTally')).trim(), QZ.tally(n(1), n(t), n(0), n(0), n(1)));
    assert.deepEqual(p.errors, []); await ctx.close();
  }
});

test('QZ-11 f: summary round for rub 2 holds only items of the span; «start» goes to «complete after the verse»', async () => {
  const m = model('rub', 2, 2), lo = m.sp.from[1], hi = m.sp.to[1];
  assert.ok(m.sums.length >= 1);
  const { ctx, p } = await page(); await openSpan(p, ['rub', 2, 2]);
  assert.equal((await tabIds(p))[0], 'summary');
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'false');
  await goTab(p, 'summary');
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true');
  assert.equal(await p.locator(CARD).count(), m.cards.length, 'blocks');
  assert.deepEqual(await p.$$eval(CARD, b => b.map(x => x.querySelectorAll('li').length)), m.cards.map(b => b.items.length), 'items per block');
  // QZ-19: an outline section is headed by its rub', sura and verses
  assert.equal(await p.textContent(HEAD), QZ.sec(n(2), meta.suras[1].name, n(26), n(43), ''));
  const refs = await p.$$eval(CARD, b => b.map(x => [...x.querySelectorAll('li .ref')].map(r => r.textContent)));
  m.cards.forEach((b, k) => refs[k].forEach(r => {
    const v = nums(r);
    if (b.kind === 'outline') assert.ok(v.every(x => x >= lo && x <= hi), `outline item ${r} lies inside ${lo}-${hi}`);
    else assert.ok(v.some(x => x >= lo && x <= hi), `lookalikes item ${r} has a verse inside ${lo}-${hi}`);
  }));
  // owner 2026-12-23, answer 6: rub's 1–4 are marked «ours, not reviewed» like the rest (it was «no note» before)
  assert.equal(await p.locator('#qs [role="note"]').count(), 1, 'rub\' 2: the «ours» note');
  // al-Baqarah has an aim (CNT-04): the note says it is quoted, not ours
  const note = mm => (mm.sums.some(b => b.kind === 'aim') ? QZ.oursAim : S.exam.oursSummary);
  assert.equal((await p.textContent('#qs [role="note"]')).trim(), note(m));
  assert.ok(await noSideways(p), 'no sideways scroll on the summary round');
  await p.click('[data-go="next"]'); await p.waitForTimeout(300);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'false');
  assert.ok(await p.locator('#qs article.q[id^="q-"]').count() > 0, 'the «next» cards are shown');
  // an unreviewed exam says its summary is ours
  await openSpan(p, ['rub', 5, 5]); await goTab(p, 'summary');
  assert.equal(await p.locator('#qs [role="note"]').count(), 1);
  assert.equal((await p.textContent('#qs [role="note"]')).trim(), note(model('rub', 5, 5)));
  assert.deepEqual(await p.$$eval(CARD, b => b.map(x => x.querySelectorAll('li').length)), model('rub', 5, 5).cards.map(b => b.items.length));
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 g: spans outside the exams show only «قبل أن تبدأ» (QZ-21) and the generated tabs', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['rub', 1, 1]); await goTab(p, 'pages');
  await openSpan(p, ['sura', 36, 36]);
  assert.deepEqual(await tabIds(p), ['summary', 'next', ...GEN]);
  assert.equal(await p.locator('#rounds .c').count(), 0);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true', 'a saved written round falls back to «next»');
  assert.ok(await cardCount(p) > 0);
  for (const t of ['letters', 'hide']) { await goTab(p, t); assert.ok(await cardCount(p) > 0, t); }
  // no written question and no look-alike outside the exams; «قبل أن تبدأ» is there for every span since QZ-21 (owner
  // 2026-12-24: every sura has its aim), whether the span's suras have outline files or not
  for (const sp of [['sura', 3, 3], ['sura', 114, 114], ['rub', 21, 21], ['juz', 30, 30], ['sura', 4, 4], ['sura', 36, 36], ['page', 440, 441], ['juz', 23, 23]]) {
    await openSpan(p, sp);
    assert.deepEqual(await tabIds(p), ['summary', 'next', ...GEN], sp.join('/'));
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 h: nothing lost, nothing twice: sura 2 shows every written question; the eight rubs add up', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['sura', 2, 2]);
  const m = model('sura', 2, 2);
  let cards = 0, counters = 0;
  for (const t of WRITTEN) {
    const want = EX.reduce((s, { ex }) => s + ex.questions.filter(q => q.type === t).length, 0);
    if (!want) continue;
    counters += (await counterOf(p, t))[1];
    await goTab(p, t); const c = await cardCount(p);
    assert.equal(c, want, t + ': cards equal the questions of that type in the four files');
    cards += c;
  }
  assert.equal(cards, ALL_WRITTEN); assert.equal(counters, ALL_WRITTEN); assert.equal(m.total, ALL_WRITTEN);
  let sum = 0;
  for (let k = 1; k <= 20; k++) { // (al-Baqarah is rub's 1–20: the exams after verse 141 came on 2026-12-09)
    await openSpan(p, ['rub', k, k]);
    const mk = model('rub', k, k); let tk = 0;
    for (const t of WRITTEN) { const c = await counterOf(p, t); tk += c ? c[1] : 0; if (!c) assert.equal(mk.by[t].length, 0, `rub ${k} ${t}`); }
    assert.equal(tk, mk.total, `rub ${k}: total`);
    sum += tk;
  }
  assert.equal(sum, ALL_WRITTEN, 'the rubs add up to the exams');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 i: no sideways scroll at 375 px on any written round and on the summary', async () => {
  const { ctx, p } = await page();
  for (const sp of [['rub', 1, 2], ['sura', 2, 2]]) {
    await openSpan(p, sp);
    const m = model(...sp);
    assert.ok(await noSideways(p), sp.join('/') + ': first view');
    for (const t of m.tabs.filter(x => WRITTEN.includes(x) || x === 'summary')) {
      await goTab(p, t);
      assert.ok(await noSideways(p), `${sp.join('/')} ${t}: closed cards`);
      if (t !== 'summary') {
        for (let i = 0; i < Math.min(3, m.by[t].length); i++) await p.click(`#w-${i} [data-wopen="${i}"]`);
        await p.waitForTimeout(200);
        assert.ok(await noSideways(p), `${sp.join('/')} ${t}: opened answers`);
      }
    }
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---------- QZ-19, CNT-04, CNT-02: the outlines of any sura (fixtures) ----------
// Every sura has its outline since 2026-12-24, so what the page does without one is tested on fixture routes: an index
// that does not name Ya-Sin (`NONE`; its file is never asked for), sura 3's file that cannot be read, and outline files
// of suras 78–80 that are Latin placeholders: no Quran text and no outline wording is invented here. The worker is
// blocked so the routes answer.
const NONE = 36, OI_FX = OI.filter(s => s !== NONE);
const noOutline = ctx => Promise.all([ctx.route('**/data/outlines/index.json', r => r.fulfill({ json: { schema: 'outline-index', version: '0', suras: OI_FX } })),
  ctx.route(`**/data/outlines/${String(NONE).padStart(3, '0')}.json`, r => r.abort())]);
const fx = s => {
  const last = meta.suras[s - 1].ayas, cuts = [1, ...meta.rubs.filter(r => r.sura === s && r.aya > 1).map(r => r.aya)], sections = [];
  cuts.forEach((c, i) => { const to = (cuts[i + 1] || last + 1) - 1, items = [];
    for (let a = c; a <= to; a += 5) items.push({ range: `${s}:${a}-${Math.min(to, a + 4)}`, text: `fixture ${s}:${a}` });
    sections.push({ from: c, to, rub: meta.rubs.filter(r => r.sura < s || (r.sura === s && r.aya <= c)).at(-1).n, title: '', review: 'unreviewed', items }); });
  return { schema: 'outline', version: '0.0.1-fixture', by: 'ours', sura: s, sections };
};
// Since QZ-21 the aims come from data/sura-info.json: the fixture is the real file with al-Biqa'i's sentence of sura 78
// and 79 replaced (79's from the fallback book, quoting a verse by reference) and sura 80's taken out.
const FXAIM = { 78: { text: 'fixture aim of sura 78', book: 'masaid', src: 'https://shamela.ws/book/1404/900' },
  79: { text: 'fixture aim of sura 79 [[q:94:1:1-2]]', book: 'basair', src: 'https://shamela.ws/book/9856/600', ayat: { '94:1': json('data/quran/094.json').ayat[0] } } };
const FX = { 78: fx(78), 79: fx(79), 80: fx(80) };
const SI_FX = structuredClone(SI); SI_FX.suras[77].biqai = FXAIM[78]; SI_FX.suras[78].biqai = FXAIM[79]; delete SI_FX.suras[79].biqai;
async function fxPage() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await noOutline(ctx);
  await ctx.route(/\/data\/outlines\/0(78|79|80)\.json$/, r => r.fulfill({ json: FX[+r.request().url().match(/(\d{3})\.json$/)[1]] }));
  await ctx.route('**/data/outlines/003.json', r => r.abort());
  await ctx.route('**/data/sura-info.json', r => r.fulfill({ json: SI_FX }));
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
const OUTL_FX = { ...OUTL, ...FX }; delete OUTL_FX[NONE];
const modelFx = (k, a, b) => model(k, a, b, OUTL_FX, SI_FX);
// what #qs shows, in order: «aimM» for a line of «المختصر», «aim» for al-Biqa'i's, «<heading>|<items>» for a card
// (a card's list, not the card: the aim lines of a sura of one card are inside it, above its list)
const shown = p => p.$$eval('#qs .aim, #qs details > ul', els => els.map(e => e.matches('.aim') ? (e.querySelector('a[href^="https://quranenc.com/"]') ? 'aimM' : 'aim') : e.parentElement.querySelector(':scope > summary').textContent + '|' + e.children.length));
const want = m => m.sums.flatMap(b => (b.kind === 'aim' ? ['aimM', ...(b.aim.biqai ? ['aim'] : [])] : b.kind === 'outline' ? QZ.sec(OUTL_FX[b.sura].sections.length === 1 ? '' : n(b.sec.rub), meta.suras[b.sura - 1].name, n(b.sec.from), n(b.sec.to), b.sec.title) + '|' + b.items.length : (b.title || S.exam.lookalikes) + '|' + b.items.length));

test('QZ-19, CNT-04: a sura with an aim shows it once, its book linking to the Shamela page, also on a span that holds only the middle of the sura', async () => {
  const { ctx, p } = await fxPage();
  const pg = meta.pages.findIndex(([s, a]) => s === 78 && a > 1) + 1; // a page that starts inside sura 78
  await openSpan(p, ['page', pg, pg]);
  const m = modelFx('page', pg, pg);
  assert.equal((await tabIds(p))[0], 'summary', 'the tab exists outside al-Baqarah');
  assert.equal((await tabText(p, 'summary')).trim(), QZ.rounds.summary, 'and keeps its one name (NFR-FEEL-09) with no exam in the span');
  await goTab(p, 'summary'); await openAll(p);
  // the page holds the end of sura 78 and the start of 79: one aim line for each, 78's first
  assert.equal(await p.locator(AIM_B).count(), biqaiOf(m).length); assert.equal(biqaiOf(m).length, 2);
  assert.equal(await p.locator(AIM_M).count(), 2, 'and one line of «المختصر» for each (QZ-21)');
  assert.equal((await p.locator(AIM_B).first().textContent()).trim(), `${QZ.aim(meta.suras[77].name, QZ.books.masaid[0])} «fixture aim of sura 78» – ${QZ.books.masaid[1]}`);
  // the link is a tap target of 24 px at least (NFR-A11Y-02)
  assert.ok((await p.locator(AIM_B + ' a').first().boundingBox()).height >= 24);
  assert.equal(await p.locator(AIM_B + ' a').first().getAttribute('href'), FXAIM[78].src);
  assert.equal(await p.locator(AIM_B + ' a').first().getAttribute('rel'), 'noopener');
  assert.deepEqual(await shown(p), want(m));
  // only the items that start in the page; a sura of one section is headed by its name
  const lo = m.sp.from[0] === 78 ? m.sp.from[1] : 1, hi = m.sp.to[0] === 78 ? m.sp.to[1] : 40;
  const refs = await p.locator(CARD).first().locator('li .ref').allTextContents();
  assert.ok(refs.length > 0 && refs.every(r => nums(r)[0] >= lo && nums(r)[0] <= hi), `items start in ${lo}–${hi}: ${refs}`);
  assert.ok(refs.length < FX[78].sections[0].items.length, 'not the whole sura');
  assert.equal(await p.locator(HEAD).first().textContent(), QZ.sec('', meta.suras[77].name, n(1), n(40), ''));
  // the note says the aim is quoted, the rest ours, and stands apart from the aim line
  assert.equal((await p.textContent('#qs [role="note"]')).trim(), QZ.oursAim);
  assert.equal(await p.locator('#qs .aim [role="note"], #qs [role="note"] .aim').count(), 0);
  assert.ok(await noSideways(p));
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-19, QZ-21: a span of three suras shows each sura\'s aims above its own sections; a sura without al-Biqa\'i\'s sentence shows the line of «المختصر» alone', async () => {
  const { ctx, p } = await fxPage();
  await openSpan(p, ['sura', 78, 80]); await goTab(p, 'summary');
  const m = modelFx('sura', 78, 80), got = await shown(p);
  assert.deepEqual(got, want(m));
  assert.equal(got.filter(x => x === 'aim').length, 2, 'two of al-Biqa\'i'); assert.equal(got.filter(x => x === 'aimM').length, 3, 'three of «المختصر»');
  assert.deepEqual(got.slice(0, 2), ['aimM', 'aim'], '«المختصر» first, then al-Biqa\'i');
  assert.equal(got.indexOf('aimM', 1), 2 + FX[78].sections.length, 'the second sura\'s aims right after the first sura\'s sections');
  assert.equal(got[got.lastIndexOf('aimM') + 1].includes('|'), true, 'sura 80: its sections come right after the line of «المختصر»');
  assert.deepEqual(await p.$$eval(AIM_B + ' a', a => a.map(x => [x.textContent, x.getAttribute('href')])), [[QZ.books.masaid[1], FXAIM[78].src], [QZ.books.basair[1], FXAIM[79].src]]);
  // CNT-04, rule 4: an author's quotation is a reference, resolved from the verses the aim carries (sura 94 is not loaded)
  assert.equal(src(await p.textContent('#qs .aim .qf')), json('data/quran/094.json').ayat[0].split(' ').slice(0, 2).join(' '));
  assert.equal(await p.locator('#qs .aim .muted').count(), 0, 'no unresolved reference');
  assert.equal(await p.locator('#qs p:empty').count(), 0, 'no empty line for sura 80');
  assert.equal(await p.locator(CARD).count(), FX[78].sections.length + FX[79].sections.length + FX[80].sections.length);
  // «ابدأ الاختبار» still leads on
  await p.click('[data-go="next"]'); await p.waitForTimeout(200);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-21, QZ-19, QZ-18: a sura whose outline file cannot be read, or that has none, still has its fold with its aims; nothing blocks and no error', async () => {
  const { ctx, p } = await fxPage();
  for (const sp of [['sura', 3, 3], ['sura', 36, 36]]) {
    await openSpan(p, sp);
    assert.deepEqual(await tabIds(p), ['summary', 'next', ...GEN], sp.join('/'));
    await goTab(p, 'next');
    assert.ok(await cardCount(p) > 0, sp.join('/') + ': the quiz opens');
    await goTab(p, 'summary'); await waitOutlines(p);
    assert.deepEqual(await folds(p), [['s' + sp[1], false, '']], sp.join('/') + ': one fold, closed');
    assert.equal(await p.locator(CARD).count(), 0, sp.join('/') + ': no list');
    assert.equal(await p.locator('#qs [role="note"]').count(), 0, sp.join('/') + ': nothing of ours is shown, so no «ours» note');
    await p.click(sumOf('s' + sp[1])); await p.waitForTimeout(150);
    assert.equal((await p.locator(AIM_M).textContent()).trim(), mokhLine(sp[1]), sp.join('/'));
    assert.equal(await p.locator(AIM_B + ':visible').count(), 1, sp.join('/'));
  }
  // a span of many suras reads each file on its own: every sura has its line of «المختصر»; 78 and 79 (fixtures) and
  // every other sura of the juz' al-Biqa'i's sentence, 80 (taken out of the fixture) none; nothing blocks
  await openSpan(p, ['juz', 30, 30]); await goTab(p, 'summary'); await waitOutlines(p);
  assert.equal(await p.locator(AIM_M).count(), 37);
  assert.equal(await p.locator(AIM_B).count(), 36);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('CNT-02: a corrected point shows «المصدر» with its link (rub\' 15 of al-Baqarah)', async () => {
  const withSrc = OUTL[2].sections.flatMap(x => x.items.filter(it => it.src).map(it => [x.rub, it]));
  assert.ok(withSrc.length >= 1);
  const { ctx, p } = await page();
  for (const [r, it] of withSrc) {
    await openSpan(p, ['rub', r, r]); await goTab(p, 'summary');
    const li = p.locator(CARD + ' li', { has: p.locator(`a[href="${it.src[0][1]}"]`) });
    assert.equal(await li.count(), 1, `rub ${r}: ${it.range}`);
    assert.match(await li.textContent(), new RegExp(`${S.source}: ${it.src[0][0]}`));
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('OFF-32: the outlines of a span read online are there offline after a reload', async () => {
  const { ctx, p } = await page();
  await openSpan(p, ['rub', 3, 3]);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await ctx.setOffline(true);
  await p.reload(); await settle(p); await p.waitForSelector('#rounds .rt');
  assert.equal((await tabIds(p))[0], 'summary');
  await goTab(p, 'summary');
  assert.equal(await p.locator(CARD).count(), model('rub', 3, 3).cards.length);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('LIC-32: «عن التطبيق» names the book the aims are copied from, with its Shamela card', async () => {
  const { ctx, p } = await page(); await p.goto(BASE + 'about/'); await settle(p);
  assert.equal(await p.locator('a[href="https://shamela.ws/book/1404"]').count(), 1);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('CNT-01 (owner 2026-12-23, answer 6): the exam pages of rub\'s 1–4 say their outlines are ours and not reviewed', async () => {
  const { ctx, p } = await page();
  for (const id of ['baqarah-1', 'baqarah-2']) {
    await p.goto(BASE + 'exam/?id=' + id); await settle(p);
    await p.click('#tab-summary'); await p.waitForTimeout(150);
    assert.equal((await p.textContent('#qs [role="note"]')).trim(), S.exam.oursSummary, id);
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---------- added by the tester ----------
test('OFF-32: «احفظ المصحف كله» reads the outline files of the index and its size counts them; the index and the precached suras\' outlines are precached', async () => {
  const { ctx, p } = await page(); await p.goto(BASE + 'settings/'); await settle(p);
  const pack = await p.evaluate(async () => (await import(new URL('../assets/js/core/offline-pack.js', location.href).href)).packFiles());
  const files = pack.files.map(u => new URL(u).pathname.slice(1));
  assert.deepEqual(files.filter(f => f.startsWith('data/outlines/')), OI.map(s => `data/outlines/${String(s).padStart(3, '0')}.json`));
  // the size the button shows counts them (it is taken before the build minifies JSON, so within 5 %)
  const real = files.reduce((a, f) => a + fs.statSync(path.join(DIST, f)).size, 0), outl = OI.reduce((a, s) => a + fs.statSync(path.join(DIST, `data/outlines/${String(s).padStart(3, '0')}.json`)).size, 0);
  assert.ok(Math.abs(pack.bytes - real) < real * 0.05 && outl > 0, `pack.bytes ${pack.bytes}, files ${real}`);
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  for (const f of ['data/outlines/index.json', 'data/outlines/002.json']) assert.ok(sw.includes(`"${f}"`), f + ' precached');
  // all 114 are written (2026-12-24): the precached suras' outlines and the index are in the list, no other
  const pre = json('data/quran/source.json').precache;
  assert.deepEqual(OI, Array.from({ length: 114 }, (_, i) => i + 1), 'every sura has an outline');
  assert.deepEqual(JSON.parse(/const PRECACHE = (\[.*?\]);/s.exec(sw)[1]).map(e => e.url).filter(u => u.startsWith('data/outlines/')).sort(),
    ['index.json', ...pre.map(x => String(x).padStart(3, '0') + '.json')].map(f => 'data/outlines/' + f).sort());
  assert.ok(pre.length < 114 && pre.length === 39);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-19: outlines that arrive late never show under the span chosen meanwhile', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await noOutline(ctx);   // Ya-Sin: a sura the index does not name
  await ctx.route('**/data/outlines/002.json', async r => { await new Promise(x => setTimeout(x, 2500)); await r.continue(); });
  const p = await ctx.newPage();
  await openQ(p, 'by=sura&from=1&to=1');
  await p.selectOption('#qzA', '2'); await p.waitForTimeout(700);
  await p.selectOption('#qzA', String(NONE)); await p.waitForTimeout(3500);
  if (await p.locator('#tab-summary').count()) await goTab(p, 'summary');
  const heads = await p.locator(HEAD).allTextContents();
  await ctx.close();
  assert.deepEqual(heads, [], 'Ya-Sin shows no outline, al-Baqarah\'s least of all');
});

test('QZ-19, QZ-18: no outline request holds the quiz: the tab is there at once with «جارٍ التحميل…», its content when the file arrives', async () => {
  const { ctx, p } = await fxPage();
  await ctx.route('**/data/outlines/079.json', () => {});   // never answered
  await ctx.route('**/data/outlines/078.json', async r => { await new Promise(x => setTimeout(x, 4000)); await r.fulfill({ json: FX[78] }); });
  await p.goto(BASE + 'quiz/?by=sura&from=79&to=79');
  await p.waitForSelector('#qs article.q', { timeout: 3500 });
  assert.deepEqual(await tabIds(p), ['summary', 'next', ...GEN], 'the rounds are drawn at once, the tab among them (the index names sura 79)');
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  await goTab(p, 'summary');
  assert.equal((await p.textContent('#qs [role="status"]')).trim(), QZ.loading, 'what has not come is said to be loading');
  const t0 = Date.now();
  await p.selectOption('#qzA', '78');
  await p.waitForSelector('#qs [role="status"]', { timeout: 1500 });
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true', 'the round the reader is on stays');
  assert.equal(await p.locator(CARD).count(), 0, 'not yet');
  // QZ-21: the sura's fold and its aims do not wait for the outline file
  assert.deepEqual(await folds(p), [['s78', false, '']]); assert.equal(await p.locator(AIM_M).count(), 1);
  const x0 = (await p.locator('#tab-next').boundingBox()).x;
  await p.focus('[data-go="next"]'); await p.waitForTimeout(100);
  const y0 = (await p.locator(sumOf('s78')).boundingBox()).y;
  await p.waitForSelector(CARD, { state: 'attached', timeout: 6000 });
  const y1 = (await p.locator(sumOf('s78')).boundingBox()).y;
  assert.ok(Math.abs(y1 - y0) <= 1, `the fold that was there did not move (${y0} → ${y1})`);
  assert.ok(Date.now() - t0 >= 3500, 'the content came with the file');
  assert.equal(await p.locator('#qs [role="status"]').count(), 0, 'and the loading line went');
  assert.equal((await p.locator('#tab-next').boundingBox()).x, x0, 'the row of tabs did not move');
  assert.equal(await p.evaluate(() => document.activeElement?.dataset.go), 'next', 'the focus stayed on «ابدأ الاختبار»');
  assert.ok(await noSideways(p));
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-19, QZ-21: a round saved as «قبل أن تبدأ» opens on it while the file loads; the tab stays when the outline file cannot be read (the aims are there)', async () => {
  const { ctx, p } = await fxPage();
  await openSpan(p, ['sura', 78, 78]); await goTab(p, 'summary');
  await ctx.route('**/data/outlines/078.json', async r => { await new Promise(x => setTimeout(x, 2500)); await r.fulfill({ json: FX[78] }); });
  await p.reload(); await p.waitForSelector('#rounds .rt', { timeout: 2000 });
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true', 'still on the saved round');
  assert.equal((await p.textContent('#qs [role="status"]')).trim(), QZ.loading);
  await p.waitForSelector(CARD, { state: 'attached', timeout: 5000 });
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true');
  // sura 3 is in the index, its file cannot be read: the tab and the sura's fold stay (QZ-21), the loading line goes,
  // the focus stays where it was
  await ctx.route('**/data/outlines/003.json', async r => { await new Promise(x => setTimeout(x, 1000)); await r.abort(); });
  await p.selectOption('#qzA', '3');
  await p.waitForSelector('#tab-summary[aria-selected="true"]', { timeout: 1500 });
  await p.focus('#tab-summary');
  assert.equal(await p.locator('#qs [role="status"]').count(), 1, 'the file is still awaited');
  await waitOutlines(p); await p.waitForTimeout(200);
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true', 'the tab stays');
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'tab-summary', 'the focus is kept');
  assert.deepEqual(await folds(p), [['s3', false, '']]); assert.equal(await p.locator(CARD).count(), 0);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-21, QZ-18: when the aims file cannot be read the quiz works as before it: no tab for a sura without outlines, the outlines alone for one that has them, a saved «قبل أن تبدأ» falls back, no error', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/data/sura-info.json', r => r.abort()); await noOutline(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await openSpan(p, ['sura', 78, 78]);
  assert.deepEqual(await tabIds(p), ['summary', 'next', ...GEN]);
  await goTab(p, 'summary'); await waitOutlines(p);
  assert.equal(await p.locator('#qs .aim').count(), 0, 'no aim line');
  assert.equal(await p.locator(CARD).count(), 1, 'the sura\'s outline');
  await p.selectOption('#qzA', String(NONE)); await p.waitForSelector('#qs article.q');
  assert.deepEqual(await tabIds(p), ['next', ...GEN], 'Ya-Sin: no outlines and no aims');
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true', 'the saved round falls back to «أكمل»');
  assert.ok(await cardCount(p) > 0);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-18, QZ-11: a failed text load of a span already left neither clears the quiz nor shows the offline message', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  // getJson asks a second time when the first fails: both answers come late, and both fail
  let failed = 0; await ctx.route('**/data/quran/003.json', async r => { await new Promise(x => setTimeout(x, 1500)); await r.abort(); failed++; });
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await openQ(p, 'by=sura&from=1&to=1');
  await p.selectOption('#qzA', '3'); await p.waitForTimeout(300);
  await p.selectOption('#qzA', '1'); await p.waitForSelector('#qs article.q');
  for (let t = 0; failed < 2 && t < 80; t++) await p.waitForTimeout(100);
  assert.equal(failed, 2, 'the requests for sura 3 have failed meanwhile'); await p.waitForTimeout(300);
  assert.equal(await p.locator('#qs [role="alert"]').count(), 0, 'no offline message');
  assert.ok(await cardCount(p) > 0, 'the quiz of al-Fatiha stays');
  assert.ok((await p.textContent('#qzSpan')).length > 0 && await p.locator('#rounds .rt').count() > 0, 'its span line and its rounds stay');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('CNT-04: al-Baqarah\'s aim is al-Biqa\'i\'s sentence without the book\'s lead words, cut with «…», under «مقصد سورة البقرة عند البقاعي»', async () => {
  // the sentence ships in data/sura-info.json only: the outline file no longer carries it (2026-12-24)
  assert.equal(OUTL[2].aim, undefined, 'no aim in the outline file');
  const aim = SI.suras[1].biqai, src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/source/outlines/aims-biqai.json'), 'utf8')).aims[1];
  assert.equal(aim.src, src.url);
  assert.ok(src.text.endsWith(aim.text.slice(0, -1)) && aim.text.endsWith('\u2026') && !/^\u0648?\u0627?\u0644?\u0645\u0642\u0635\u0648\u062F/.test(aim.text), aim.text);
  const { ctx, p } = await page();
  await openSpan(p, ['rub', 9, 9]); await goTab(p, 'summary'); await openAll(p);
  assert.equal((await p.locator(AIM_B).textContent()).trim(), `${QZ.aim(meta.suras[1].name, QZ.books.masaid[0])} «${aim.text}» – ${QZ.books.masaid[1]}`);
  assert.equal(await p.getAttribute(AIM_B + ' a', 'href'), src.url);
  const src15 = p.locator('#qs .sum li a');
  if (await src15.count()) assert.ok((await src15.first().boundingBox()).height >= 24, '«المصدر» link: 24 px');
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---------- QZ-20: «قبل أن تبدأ» folds (owner 2026-12-23, with pictures: «C مستويين», «B كله مقفول», «B أيوه، مطوية») ----------
const waitOutlines = p => p.waitForFunction(() => !document.querySelector('#qs [role="status"]'), null, { timeout: 8000 });
const folds = p => p.$$eval('#qs details[data-fold]', ds => ds.map(d => [d.dataset.fold, d.open, d.parentElement.closest('details')?.dataset.fold || '']));
const sumOf = k => `#qs details[data-fold="${k}"] > summary`;

test('QZ-20 a: all closed when the tab opens, a list of suras like a table of contents; closed folds hide the aims too', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['juz', 30, 30]); await goTab(p, 'summary'); await waitOutlines(p);
  const m = model('juz', 30, 30), suras = [...new Set(m.sums.map(b => b.sura))];
  const f = await folds(p);
  assert.equal(suras.length, 37, 'every sura of the juz\' (QZ-21)');
  assert.deepEqual(f.filter(x => !x[2]).map(x => x[0]), suras.map(s => 's' + s), 'one fold per sura, outlines or not, in order');
  assert.equal(f.filter(x => x[1]).length, 0, 'every fold closed');
  assert.equal(await p.locator('#qs .aim:visible, #qs li:visible').count(), 0, 'no aim line and no item shows');
  assert.equal(await p.locator('#qs .aim').count(), aimsOf(m).length + biqaiOf(m).length, 'the aims are there, inside their folds');
  // each closed fold is one row, its summary a touch target (2.75 rem)
  const hs = await p.$$eval('#qs > details', ds => ds.map(d => [d.getBoundingClientRect().height, d.querySelector('summary').getBoundingClientRect().height]));
  assert.ok(hs.every(([d, s]) => s >= 44 && d <= s + 16), JSON.stringify(hs));
  assert.equal(await p.textContent('#qs [data-folds]'), S.exam.openAll, 'more than three folds: the open-all button');
  // the headings: «سورة النبأ ١–٤٠» for a sura of one section
  assert.equal(await p.textContent(sumOf('s78')), QZ.sec('', meta.suras[77].name, n(1), n(40), ''));
  assert.ok(await noSideways(p));
  // rub' 2: one fold (a sura with one section in the span holds its list itself), closed, and fewer than four: no button
  await openSpan(p, ['rub', 2, 2]); await goTab(p, 'summary'); await waitOutlines(p);
  assert.equal(await p.locator('#qs [data-folds]').count(), 0);
  assert.equal(await p.locator('#qs details[open]').count(), 0);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-20 b: two levels — the sura, its aim and its sections inside; each fold remembered by itself, across reloads and spans', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['juz', 2, 2]); await goTab(p, 'summary'); await waitOutlines(p);
  const m = model('juz', 2, 2), secs = m.cards.filter(b => b.kind === 'outline');
  let f = await folds(p);
  assert.deepEqual(f.filter(x => !x[2]).map(x => x[0]), ['s2']);
  assert.equal(await p.textContent(sumOf('s2')), QZ.sec('', meta.suras[1].name, n(m.sp.from[1]), n(m.sp.to[1]), ''));
  assert.deepEqual(f.filter(x => x[2] === 's2').map(x => x[0]), m.cards.map(b => (b.kind === 'outline' ? '2:' + b.sec.from : 'l' + b.k)), 'its sections inside it');
  assert.ok(secs.length > 3);
  await p.click(sumOf('s2')); await p.waitForTimeout(150);
  assert.equal(await p.locator('#qs .aim:visible').count(), 2, 'the two aim lines show when the sura opens');
  assert.equal(await p.locator('#qs details[data-fold^="2:"][open]').count(), 0, 'its sections stay closed');
  const k = '2:' + secs[1].sec.from;
  await p.click(sumOf(k)); await p.waitForTimeout(400);
  assert.equal(await p.locator(`#qs details[data-fold="${k}"] li:visible`).count(), secs[1].items.length);
  assert.deepEqual((await kv(p, 'quiz')).fold, { s2: 1, [k]: 1 }, 'saved');
  await p.reload(); await settle(p); await waitOutlines(p);
  f = await folds(p);
  assert.deepEqual(f.filter(x => x[1]).map(x => x[0]).sort(), ['s2', k].sort(), 'open after a reload, the rest closed');
  // the rub' of that section: the sura's fold holds its list itself — and is that section's fold, one key per section in
  // every view (tester 2026-12-23), so it is open as the section was left
  await openSpan(p, ['rub', secs[1].sec.rub, secs[1].sec.rub]); await goTab(p, 'summary'); await waitOutlines(p);
  assert.equal(await p.textContent(HEAD), QZ.sec(n(secs[1].sec.rub), meta.suras[1].name, n(secs[1].sec.from), n(secs[1].sec.to), secs[1].sec.title));
  assert.deepEqual(await folds(p), [[k, true, '']]);
  await p.click(sumOf(k)); await p.waitForTimeout(400);
  // closed there, closed in every span that holds it; the sura's own fold keeps its state
  await openSpan(p, ['juz', 2, 2]); await goTab(p, 'summary'); await waitOutlines(p);
  f = await folds(p);
  assert.deepEqual(f.filter(x => x[1]).map(x => x[0]), ['s2']);
  // and the other way: the section opened inside its sura is open when its rub' is shown alone
  await p.click(sumOf(k)); await p.waitForTimeout(300);
  await openSpan(p, ['rub', secs[1].sec.rub, secs[1].sec.rub]); await goTab(p, 'summary'); await waitOutlines(p);
  assert.deepEqual(await folds(p), [[k, true, '']]);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-20 c: the keyboard — Enter and Space fold and unfold, the focus stays on the summary; nothing above a fold moves', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['juz', 2, 2]); await goTab(p, 'summary'); await waitOutlines(p);
  await p.focus(sumOf('s2'));
  await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  assert.equal(await p.getAttribute('#qs details[data-fold="s2"]', 'open'), '', 'Enter opens');
  assert.equal(await p.evaluate(() => document.activeElement.parentElement.dataset.fold), 's2');
  await p.keyboard.press('Space'); await p.waitForTimeout(150);
  assert.equal(await p.getAttribute('#qs details[data-fold="s2"]', 'open'), null, 'Space closes');
  assert.equal(await p.evaluate(() => document.activeElement.parentElement.dataset.fold), 's2', 'the focus stays');
  await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  // a section opens in place: the tabs, the note, the sura's heading and the sections before it do not move
  const ks = (await folds(p)).filter(x => x[2] === 's2').map(x => x[0]);
  const tops = () => p.evaluate(ks => [document.querySelector('#rounds'), document.querySelector('#qs [role="note"]'), document.querySelector('[data-fold="s2"] > summary'), ...ks.slice(0, 3).map(k => document.querySelector(`[data-fold="${k}"]`))].map(e => Math.round(e.getBoundingClientRect().top + scrollY)), ks);
  // (the row of tabs is sticky: the section is brought onto the screen first, so that the click does not scroll)
  await p.locator(sumOf(ks[2])).scrollIntoViewIfNeeded(); await p.waitForTimeout(100);
  const t0 = await tops(); await p.click(sumOf(ks[2])); await p.waitForTimeout(150);
  assert.deepEqual(await tops(), t0);
  assert.ok(await noSideways(p), 'no sideways scroll at 375 px with a section open');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-20 d: «افتح الكل / اطوِ الكل» opens every fold, both levels, then folds them all; its name follows the folds', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['juz', 2, 2]); await goTab(p, 'summary'); await waitOutlines(p);
  const all = (await folds(p)).map(x => x[0]);
  assert.equal(await p.textContent('#qs [data-folds]'), S.exam.openAll);
  await p.click('#qs [data-folds]'); await p.waitForTimeout(400);
  assert.equal(await p.locator('#qs details:not([open])').count(), 0, 'all open');
  assert.equal(await p.textContent('#qs [data-folds]'), S.exam.closeAll);
  assert.deepEqual(Object.keys((await kv(p, 'quiz')).fold).sort(), [...all].sort(), 'saved');
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true', 'the page stays on the round (the button is the folds\' only)');
  // one closed by hand: the button opens again
  await p.click(sumOf(all.at(-1))); await p.waitForTimeout(150);
  assert.equal(await p.textContent('#qs [data-folds]'), S.exam.openAll);
  await p.click('#qs [data-folds]'); await p.waitForTimeout(150);
  await p.click('#qs [data-folds]'); await p.waitForTimeout(400);
  assert.equal(await p.locator('#qs details[open]').count(), 0, 'all closed');
  assert.deepEqual((await kv(p, 'quiz')).fold, {});
  // «ابدأ الاختبار» leads on
  await p.click('[data-go="next"]'); await p.waitForTimeout(200);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-20 e: the exam page folds its «قبل أن تبدأ» the same way: closed, remembered per exam, «ابدأ الاختبار» under the list', async () => {
  const { ctx, p } = await page();
  const ex5 = exOf('baqarah-5').ex;
  await p.goto(BASE + 'exam/?id=baqarah-5'); await settle(p);
  const heads = ex5.summary.map(b => b.title || (b.kind === 'pageStarts' ? S.exam.pageStarts : S.exam[b.kind]));
  assert.deepEqual(await p.$$eval('#qs details[data-fold] > summary', s => s.map(x => x.textContent)), heads);
  assert.equal(await p.locator('#qs details[open]').count(), 0, 'all closed');
  assert.ok((await p.locator('#qs .btn.show[data-round]').boundingBox()).y < 800, '«ابدأ الاختبار» on the first screen at 375 × 800');
  await p.click('#qs details[data-fold="outline1"] > summary'); await p.waitForTimeout(400);
  assert.equal(await p.locator('#qs details[data-fold="outline1"] li:visible').count(), ex5.summary[1].items.length);
  await p.reload(); await settle(p);
  assert.deepEqual(await p.$$eval('#qs details[open]', d => d.map(x => x.dataset.fold)), ['outline1'], 'kept after a reload');
  assert.deepEqual((await kv(p, 'exam:baqarah-5')).fold, { outline1: 1 });
  await p.focus('#qs details[data-fold="outline0"] > summary'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  assert.equal(await p.getAttribute('#qs details[data-fold="outline0"]', 'open'), '', 'Enter opens');
  // the Tuhfa exam: its chapters, codes and look-alikes, three folds, no open-all button
  await p.goto(BASE + 'exam/?id=tuhfa'); await settle(p);
  assert.equal(await p.locator('#qs details[data-fold]').count(), 3);
  assert.equal(await p.locator('#qs [data-folds], #qs details[open]').count(), 0);
  assert.ok(await noSideways(p));
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---------- tester 2026-12-23: what QZ-20 a–e did not walk (320 px, offline, back / forward, the iPhone's screen) ----------
const offEdge = p => p.$$eval('#qs details *', els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length);
const opened = p => p.$$eval('#qs details[open]', d => d.map(x => x.dataset.fold).sort());

test('QZ-20 f: 320 px, every fold open: no sideways scroll and nothing past the edge, on the quiz and on the exam page', async () => {
  const { ctx, p } = await page(); await p.setViewportSize({ width: 320, height: 568 });
  for (const open of [() => openSpan(p, ['juz', 2, 2]).then(() => goTab(p, 'summary')).then(() => waitOutlines(p)), () => openSpan(p, ['juz', 30, 30]).then(() => goTab(p, 'summary')).then(() => waitOutlines(p)),
    () => p.goto(BASE + 'exam/?id=baqarah-5').then(() => settle(p)), () => p.goto(BASE + 'exam/?id=tuhfa').then(() => settle(p))]) {
    await open(); await openAll(p);
    assert.equal(await offEdge(p), 0, p.url()); assert.ok(await noSideways(p), p.url());
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-20 g, OFF-32: the folds work offline after the first visit, and are as they were left after back and forward', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['juz', 30, 30]);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await goTab(p, 'summary'); await waitOutlines(p);
  await p.click(sumOf('s78')); await p.waitForTimeout(300);
  await p.goto(BASE + 'exam/?id=tuhfa'); await settle(p);
  await p.goBack(); await settle(p); await waitOutlines(p);
  assert.deepEqual(await opened(p), ['s78'], 'back');
  await p.goForward(); await settle(p);
  await ctx.setOffline(true);
  await p.goBack(); await settle(p); await waitOutlines(p);
  assert.deepEqual(await opened(p), ['s78'], 'back, offline');
  await p.click(sumOf('s114')); await p.waitForTimeout(300);
  await p.reload(); await settle(p); await waitOutlines(p);
  assert.deepEqual(await opened(p), ['s114', 's78'], 'reload, offline');
  assert.equal(await p.locator('#qs details[data-fold="s114"] li:visible').count(), OUTL[114].sections[0].items.length);
  assert.deepEqual(p.errors, []); await ctx.close();
});

// tester and reviewer 2026-12-23: outline files that come late are drawn without moving what the reader sees — the row of
// «افتح الكل» is there while files are pending, a fold that comes above the screen's first fold is put above it with the
// page scrolled by as much, and the focus stays on «افتح الكل»
test('QZ-20 i: late outline files move nothing on the screen; «افتح الكل» keeps its row and the focus', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  // every file of the juz' comes late but the last two suras' (all 37 suras have one since 2026-12-24)
  await ctx.route(/\/data\/outlines\/(0[789]\d|10\d|11[0-2])\.json$/, async r => { await new Promise(x => setTimeout(x, 2500)); await r.continue(); });
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  // where the fold on the screen is at every frame (the list is drawn anew at each arrival, so Chrome's layout-shift entries
  // see only what lies outside it — the footer, pushed down in the page while the scroll keeps it in place)
  await p.addInitScript(() => { window.__y = []; const f = () => { const a = document.querySelector('#qs>[data-fold="s113"]>summary'); if (a && window.__on) window.__y.push(a.getBoundingClientRect().top); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.goto(BASE + 'quiz/?by=juz&from=30&to=30'); await p.waitForSelector('#rounds .rt');
  await goTab(p, 'summary'); await p.waitForSelector(sumOf('s113'));
  assert.equal(await p.locator('#qs [role="status"]').count(), 1, 'files still pending');
  // QZ-21: every sura's fold is there from the start (its aims are in one precached file); the lists come with the files
  const all30 = Array.from({ length: 37 }, (_, i) => 's' + (78 + i));
  assert.deepEqual((await folds(p)).map(x => x[0]), all30, 'every sura of the juz\' has its fold already');
  assert.deepEqual(await p.$$eval('#qs details:has(> ul)', d => d.map(x => x.dataset.fold)), ['s113', 's114'], 'two lists so far');
  assert.equal(await p.locator('#qs [data-folds]').count(), 1, 'the row of «افتح الكل» is kept while files are pending');
  await p.click(sumOf('s114')); await p.waitForTimeout(400);   // the reader opened one meanwhile (and the page has room to scroll)
  // (the list is long now: the focus is given without scrolling to the button, so that the fold stays on the screen)
  await p.evaluate(() => document.querySelector('#qs [data-folds]').focus({ preventScroll: true }));
  const top = () => p.$eval(sumOf('s113'), e => e.getBoundingClientRect().top), y0 = await top();
  assert.ok(y0 > 0 && y0 < 844, 'the fold is on the screen');
  await p.evaluate(() => { window.__on = 1; });
  await waitOutlines(p); await p.waitForTimeout(200);
  assert.deepEqual((await folds(p)).filter(x => !x[2]).map(x => x[0]), all30, 'the same folds, in order');
  // a sura of one section holds its list itself, one of several (العاديات) a fold per section
  assert.deepEqual(await p.$$eval('#qs details:has(> ul)', d => d.map(x => x.dataset.fold)), Array.from({ length: 37 }, (_, i) => 78 + i).flatMap(s => (OUTL[s].sections.length === 1 ? ['s' + s] : OUTL[s].sections.map(x => s + ':' + x.from))), 'every sura has its list');
  assert.ok(Math.abs((await top()) - y0) <= 1, `the fold that was on the screen stayed (${y0} → ${await top()})`);
  const ys = await p.evaluate(() => window.__y);
  assert.ok(ys.length > 10 && ys.every(y => Math.abs(y - y0) <= 1), `at every frame (${ys.length}): ${Math.min(...ys)}–${Math.max(...ys)}, was ${y0}`);
  assert.equal(await p.evaluate(() => document.activeElement?.hasAttribute('data-folds')), true, 'the focus stayed on «افتح الكل»');
  assert.equal(await p.textContent('#qs [data-folds]'), S.exam.openAll);
  assert.deepEqual(p.errors, []); await ctx.close();
});

// reviewer 2026-12-23: the row of «افتح الكل» is kept only while more than one outline file is coming (one rub' has no
// flash of it); and on the exam page the height a fold closed at the bottom left goes with a change of round
test('QZ-20 k (reviewer 2026-12-24): a fold opened while its file is coming stays open, and focused, when the file shows the span is one section of a long sura', async () => {
  // the second rub' of al-Nisa' is one section of a long sura with nothing else in «قبل أن تبدأ»: before the file the
  // fold is the sura's (`s4`), after it the section's (`4:<from>`)
  const sec = OUTL[4].sections[1], k = '4:' + sec.from, R = sec.rub;
  for (const open of [true, false]) {
    const { ctx, p } = await page();
    await ctx.route('**/data/outlines/004.json', async r => { await new Promise(x => setTimeout(x, 3000)); await r.continue(); });
    await p.goto(BASE + `quiz/?by=rub&from=${R}&to=${R}`); await p.waitForSelector('#tab-summary', { timeout: 2500 }); await goTab(p, 'summary');
    assert.deepEqual(await folds(p), [['s4', false, '']], 'the sura\'s fold is there before its file');
    assert.equal(await p.locator('#qs [role="status"]').count(), 1, 'the file is still awaited');
    if (open) { await p.focus(sumOf('s4')); await p.keyboard.press('Enter'); await p.waitForTimeout(100); assert.equal(await p.locator(AIM_M + ':visible').count(), 1, 'opened: its aims show'); }
    const y0 = (await p.locator(sumOf('s4')).boundingBox()).y;
    await p.waitForSelector(CARD, { state: 'attached', timeout: 6000 });
    assert.deepEqual(await folds(p), [[k, open, '']], open ? 'the same fold under its section\'s key, still open' : 'left closed, it stays closed');
    assert.ok(Math.abs((await p.locator(sumOf(k)).boundingBox()).y - y0) <= 1, 'its summary did not move');
    if (open) {
      assert.equal(await p.evaluate(() => document.activeElement?.parentElement?.dataset.fold), k, 'the focus stays on its summary');
      assert.equal(await p.locator(`#qs details[data-fold="${k}"] li:visible`).count(), sec.items.length, 'and its points show');
      // saved under the section's key: the same after a reload, and closing it is kept too
      await p.unroute('**/data/outlines/004.json'); await p.reload(); await p.waitForSelector(CARD, { state: 'attached' });
      assert.deepEqual(await folds(p), [[k, true, '']]);
      await p.click(sumOf(k)); await p.waitForTimeout(150); await p.reload(); await p.waitForSelector(CARD, { state: 'attached' });
      assert.deepEqual(await folds(p), [[k, false, '']], 'closed by the reader, it stays closed');
    }
    assert.deepEqual(p.errors, []); await ctx.close();
  }
});

test('QZ-20 j: one file pending, no row of «افتح الكل»; the exam page drops the kept height when the round changes', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/data/outlines/078.json', async r => { await new Promise(x => setTimeout(x, 1500)); await r.continue(); });
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(BASE + 'quiz/?by=sura&from=78&to=78'); await p.waitForSelector('#rounds .rt'); await goTab(p, 'summary');
  assert.equal(await p.locator('#qs [role="status"]').count(), 1, 'the file still pending');
  assert.equal(await p.locator('#qs [data-folds]').count(), 0, 'no row for one file');
  await waitOutlines(p);
  assert.equal(await p.locator('#qs [data-folds]').count(), 0);
  await p.goto(BASE + 'exam/?id=baqarah-5'); await settle(p);
  for (const k of await p.$$eval('#qs details[data-fold]', d => d.map(x => x.dataset.fold))) await p.click(sumOf(k));
  const last = (await p.$$eval('#qs details[data-fold]', d => d.map(x => x.dataset.fold))).at(-1);
  // near the bottom of the page, the last fold's summary on the screen: closing it makes the page shorter than the scroll
  await p.evaluate(k => { scrollTo(0, document.documentElement.scrollHeight); scrollBy(0, document.querySelector(`#qs details[data-fold="${k}"] > summary`).getBoundingClientRect().top - 100); }, last); await p.waitForTimeout(150);
  const y0 = await p.$eval(sumOf(last), e => e.getBoundingClientRect().top);
  await p.click(sumOf(last)); await p.waitForTimeout(150);
  assert.ok(Math.abs(await p.$eval(sumOf(last), e => e.getBoundingClientRect().top) - y0) <= 1, 'the summary closed at the bottom stayed');
  assert.notEqual(await p.$eval('#qs', e => e.style.minHeight), '', 'the page kept its height for it');
  const first = await p.getAttribute('#qs .btn.show[data-round]', 'data-round');
  await p.click('#tab-' + first); await p.waitForTimeout(300);
  assert.equal(await p.$eval('#qs', e => e.style.minHeight), '', 'another round: the kept height is gone');
  const gap = () => p.evaluate(() => Math.round(document.documentElement.scrollHeight - document.querySelector('#footer').getBoundingClientRect().bottom - scrollY));
  const g1 = await gap(); await p.reload(); await settle(p);
  assert.equal(await p.getAttribute('#tab-' + first, 'aria-selected'), 'true');
  assert.equal(g1, await gap(), 'no blank space under the round: as after a reload');
  assert.deepEqual(p.errors, []); await ctx.close();
});

// QZ-20 as amended (tester 2026-12-23: «on the first screen» was not true at 390 × 664): «ابدأ الاختبار» comes right under
// the closed list, at most 200 px below the first screen of an iPhone 13 in Safari; the first round's tab is on that screen
test('QZ-20 h: on an iPhone 13 in Safari (390 × 664) «ابدأ الاختبار» is a short scroll away at most, and the first round\'s tab on the first screen', async () => {
  const { ctx, p } = await page(); await p.setViewportSize({ width: 390, height: 664 });
  const ends = {};
  for (const { e } of [...EX, { e: { id: 'tuhfa' } }]) {
    await p.goto(BASE + 'exam/?id=' + e.id); await settle(p);
    const b = await p.locator('#qs .btn.show[data-round]').boundingBox(), last = await p.locator('#qs > details[data-fold]').last().boundingBox();
    ends[e.id] = Math.round(b.y + b.height);
    assert.ok(b.y + b.height <= 664 + 200, `${e.id}: ends at ${ends[e.id]}`);
    assert.ok(b.y - (last.y + last.height) < 60, `${e.id}: right under the list`);
    const t = await p.locator(`#tab-${await p.getAttribute('#qs .btn.show[data-round]', 'data-round')}`).boundingBox();
    assert.ok(t && t.y >= 0 && t.y + t.height <= 664, `${e.id}: the first round's tab on the first screen`);
  }
  assert.ok(ends.tuhfa <= 664, 'the Tuhfa exam: on the first screen');
  await ctx.close();
});

// ---------- QZ-21, OFF-33, LIC-33 (TST-115): «من مقاصد السورة» of «المختصر في التفسير» in every sura's fold ----------
// owner 2026-12-24: «المختصر في التفسير» (مركز تفسير), QuranEnc's edition — «تمام خدها و زودها عندك يلا»
test('QZ-21 a: النبأ — «من مقاصد السورة» first, as the source has it, with its credit (the work, مركز تفسير, QuranEnc.com as a link to the sura\'s page, the version), then al-Biqa\'i\'s sentence, then the list', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['sura', 78, 78]); await goTab(p, 'summary'); await waitOutlines(p);
  assert.deepEqual(await folds(p), [['s78', false, '']]);
  assert.equal(await p.locator('#qs .aim:visible').count(), 0, 'closed: no aim line shows');
  // the fold opens in place: nothing above it moves
  const tops = () => p.evaluate(() => ['#rounds', '#qs [role="note"]', '#qs [data-fold="s78"] > summary'].map(q => Math.round(document.querySelector(q).getBoundingClientRect().top + scrollY)));
  const t0 = await tops(); await p.click(sumOf('s78')); await p.waitForTimeout(200);
  assert.deepEqual(await tops(), t0);
  assert.deepEqual(await p.$$eval('#qs [data-fold="s78"] > :not(summary)', e => e.map(x => (x.matches('.aim') ? 'aim' : x.tagName))), ['aim', 'aim', 'UL', 'P']);   // the last: «عن السورة ←» (QZ-21, TST-119)
  const M = p.locator(AIM_M), txt = (await M.textContent()).trim();
  assert.equal(txt, mokhLine(78));
  assert.ok(txt.includes(MOKH.aims[77].text), 'the line of the source, whole');
  for (const w of ['مركز تفسير للدراسات القرآنية', 'QuranEnc.com', 'V1.0.0']) assert.ok(txt.includes(w), w);
  assert.equal(SI.mokhtasar.publisher, 'مركز تفسير للدراسات القرآنية');
  const a = M.locator('a');
  assert.equal(await a.textContent(), 'QuranEnc.com');
  assert.equal(await a.getAttribute('href'), 'https://quranenc.com/ar/browse/arabic_mokhtasar/78');
  assert.equal(await a.getAttribute('rel'), 'noopener'); assert.equal(await a.getAttribute('target'), '_blank');
  const bb = await a.boundingBox(); assert.ok(bb.height >= 24 && bb.width >= 24, 'a tap target (NFR-A11Y-02)');
  // then al-Biqa'i's, as before
  assert.equal((await p.locator(AIM_B).textContent()).trim(), `${QZ.aim(meta.suras[77].name, QZ.books.masaid[0])} «${SI.suras[77].biqai.text}» – ${QZ.books.masaid[1]}`);
  assert.equal((await p.textContent('#qs [role="note"]')).trim(), QZ.oursAim, 'the note says which lines are quoted');
  assert.ok(await noSideways(p), 'no sideways scroll at 375 px');
  // its state survives a reload (QZ-20)
  assert.deepEqual((await kv(p, 'quiz')).fold, { s78: 1 });
  await p.reload(); await settle(p); await waitOutlines(p);
  assert.deepEqual(await folds(p), [['s78', true, '']]);
  assert.equal(await p.locator(AIM_M + ':visible').count(), 1);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-21 b: a sura the index does not name (يس, a fixture) has its fold with the two lines and no list; the tab is there at once; state kept; 375 and 320 px', async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, serviceWorkers: 'block' }); await noOutline(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(BASE + 'quiz/?by=sura&from=36&to=36'); await p.waitForSelector('#rounds .rt');
  assert.deepEqual(await tabIds(p), ['summary', 'next', ...GEN], 'the tab is in the row when the rounds are first drawn');
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true', 'the quiz still opens on «أكمل»');
  const x0 = (await p.locator('#tab-next').boundingBox()).x; await settle(p);
  assert.equal((await p.locator('#tab-next').boundingBox()).x, x0, 'the row of tabs did not shift');
  await goTab(p, 'summary');
  assert.equal(await p.locator('#qs [role="status"]').count(), 0, 'nothing is awaited: no loading line');
  assert.deepEqual(await folds(p), [['s36', false, '']]);
  assert.equal(await p.textContent(sumOf('s36')), QZ.sec('', meta.suras[35].name, n(1), n(83), ''));
  assert.equal(await p.locator('#qs [data-folds]').count(), 0, 'one fold: no open-all button');
  assert.equal(await p.locator('#qs [role="note"]').count(), 0, 'nothing of ours: no «ours» note');
  await p.focus(sumOf('s36')); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  assert.deepEqual(await p.$$eval('#qs [data-fold="s36"] > :not(summary)', e => e.map(x => (x.matches('.aim') ? 'aim' : x.tagName))), ['aim', 'aim', 'P']);
  assert.equal((await p.locator(AIM_M).textContent()).trim(), mokhLine(36));
  assert.equal(await p.getAttribute(AIM_M + ' a', 'href'), 'https://quranenc.com/ar/browse/arabic_mokhtasar/36');
  assert.equal(await p.locator(AIM_B + ':visible').count(), 1);
  assert.ok(await noSideways(p));
  await p.setViewportSize({ width: 320, height: 568 }); await p.waitForTimeout(150);
  assert.equal(await offEdge(p), 0); assert.ok(await noSideways(p), '320 px');
  await p.setViewportSize({ width: 375, height: 800 });
  await p.reload(); await settle(p);
  assert.deepEqual(await folds(p), [['s36', true, '']], 'open after a reload');
  // «ابدأ الاختبار» leads on: no dead end
  await p.click('[data-go="next"]'); await p.waitForTimeout(200);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  // a span over suras with an outline and one without: a fold for each, in order
  await openSpan(p, ['sura', 35, 37]); await goTab(p, 'summary'); await waitOutlines(p);
  assert.deepEqual((await folds(p)).filter(x => !x[2]).map(x => x[0]), ['s35', 's36', 's37']);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-21 c, CNT-05: every sura of the Quran shows its line exactly as the stored source has it (the page\'s text against data/source/mokhtasar/aims.json)', async () => {
  const { ctx, p } = await page();
  const got = {};
  for (const j of [1, 30]) {
    await openSpan(p, ['juz', j, j]); await goTab(p, 'summary'); await waitOutlines(p); await openAll(p);
    for (const [k, t] of await p.$$eval('#qs > details[data-fold]', ds => ds.map(d => [d.dataset.fold, d.querySelector(':scope > .aim')?.firstChild?.textContent ?? '']))) got[k.slice(1)] = t;
  }
  // the page reads every line from the same file: the shipped file against the source is TST-114; here two juz's
  for (const s of [1, 2, ...Array.from({ length: 37 }, (_, i) => 78 + i)]) assert.equal(got[s], `${QZ.aimM} ${MOKH.aims[s - 1].text}`, `sura ${s}`);
  assert.equal(Object.keys(got).length, 39);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('OFF-33: the aims are precached — first visit, then offline, a sura never opened shows its aims', async () => {
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  assert.ok(sw.includes('"data/sura-info.json"'), 'data/sura-info.json is in the precache list');
  const pre = json('data/quran/source.json').precache, s = pre.find(x => x > 2 && OUTL[x].sections.length === 1);
  assert.ok(s, 'a precached sura of one section');
  const { ctx, p } = await page(); await openQ(p);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await p.waitForFunction(async () => (await caches.keys()).length > 0 && !!(await caches.match(new URL('../data/sura-info.json', location.href).href)), null, { timeout: 30000 });
  await ctx.setOffline(true);
  await openSpan(p, ['sura', s, s]);
  assert.deepEqual(await tabIds(p), ['summary', 'next', ...GEN]);
  await goTab(p, 'summary'); await p.click(sumOf('s' + s)); await p.waitForTimeout(150);
  assert.equal((await p.locator(AIM_M).textContent()).trim(), mokhLine(s));
  assert.equal(await p.locator(AIM_B + ':visible').count(), 1);
  // OFF-32: its outline is precached with it
  await p.waitForSelector(`#qs details[data-fold="s${s}"] > ul`, { state: 'attached', timeout: 8000 });
  assert.equal(await p.locator(`#qs details[data-fold="s${s}"] li:visible`).count(), OUTL[s].sections[0].items.length);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('LIC-33: «عن التطبيق» credits «المختصر» — the work, its publisher, QuranEnc.com with a link, the version, and that only the line «من مقاصد السورة» is shown, unchanged', async () => {
  const { ctx, p } = await page(); await p.goto(BASE + 'about/'); await settle(p);
  const a = p.locator('a[href="https://quranenc.com/ar/browse/arabic_mokhtasar"]');
  assert.equal(await a.count(), 1);
  const t = await a.locator('xpath=ancestor::div[contains(@class,"src")][1]').textContent();
  // GEN-03 (reviewer 2026-12-24): the date of the last update is written out with Arabic digits, not as the source's
  // «15/02/2017»; the version number stays as the source writes it (LIC-33: «ذكر رقم الإصدار»)
  const [d, mo, y] = MOKH.updated.split('/').map(Number), when = fullDate(new Date(y, mo - 1, d));
  assert.match(MOKH.updated, /^\d\d\/\d\d\/\d{4}$/); assert.ok(!/[0-9]/.test(when), when);
  for (const w of [MOKH.work, MOKH.publisher, 'QuranEnc.com', MOKH.version, when, 'من مقاصد السورة', 'دون تعديل أو إضافة أو حذف']) assert.ok(t.includes(w), w);
  assert.ok(!t.includes(MOKH.updated), 'no date in Latin digits');
  assert.deepEqual(t.match(/[0-9]+/g), ['1', '0', '0'], 'the only Latin digits are the version\'s');
  assert.ok(await noSideways(p));
  assert.deepEqual(p.errors, []); await ctx.close();
});
