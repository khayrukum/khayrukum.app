// QZ-11: the written questions and look-alike notes of the exams inside «اختبار أي مدى» (quiz/); QZ-19: the outlines of
// every sura that has them (data/outlines/). Needs dist/ (npm run build), or KH_DIST=<a build>.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { QZ } from '../../site/assets/js/core/strings.quiz.ar.js';
import { n } from '../../site/assets/js/core/fmt.js';
import { span, verses, ord, unitOf, surasOf } from '../../site/assets/js/core/span-logic.js';
import { answerNumbers, normalizeExam } from '../../site/assets/js/core/content.js';
import { parseRef } from '../../site/assets/js/core/refs.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
let browser, srv, BASE;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST, { cacheControl: 'max-age=600' }); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); });

const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', p), 'utf8'));
const OI = json('data/outlines/index.json').suras, OUTL = Object.fromEntries(OI.map(s => [s, json(`data/outlines/${String(s).padStart(3, '0')}.json`)]));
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
function model(kind, a, b, outl = OUTL) {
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
    const o = outl[s]; if (!o) continue;
    const n0 = sums.length;
    for (const x of o.sections) {
      const items = x.items.filter(it => { const v = ord(meta, s, parseRef(it.range).aya); return v >= A && v <= Z; });
      if (items.length) sums.push({ kind: 'outline', sura: s, sec: x, items, ours: x.review === 'unreviewed', k: ord(meta, s, x.from) });
    }
    // the aim only above sections that are shown (QZ-19)
    if (o.aim && sums.length > n0) sums.push({ kind: 'aim', sura: s, aim: o.aim, k: ord(meta, s, 1) - 0.5 });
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
const goTab = async (p, t) => { await p.click('#tab-' + t); await p.waitForTimeout(150); };
const cardCount = p => p.locator('#qs article.q').count();
const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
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
  assert.equal(await p.getAttribute(`[data-g="${q.id}"][data-v="ok"]`, 'aria-pressed'), 'true');
  // back in the quiz: re-grade, then clear by tapping the same grade
  await openSpan(p, ['rub', 1, 2]); await goTab(p, type);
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
  assert.equal(await p.getAttribute(`#w-${i2} [data-v="mid"]`, 'aria-pressed'), 'true');
  assert.match(await p.getAttribute('#w-' + i2, 'class'), /\br-mid\b/);
  assert.equal(await p.locator('#qs [aria-pressed="true"]').count(), 1, 'exactly one pressed grade');
  assert.equal((await p.textContent(`#tab-${type} .c`)).trim(), `${n(1)}/${n(m2.by[type].length)}`);
  await openSpan(p, ['rub', 1, 2]); await goTab(p, type);
  const i12 = model('rub', 1, 2).by[type].indexOf(q);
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
  assert.equal(await p.locator('#qs .q.sum').count(), m.cards.length, 'blocks');
  assert.deepEqual(await p.$$eval('#qs .q.sum', b => b.map(x => x.querySelectorAll('li').length)), m.cards.map(b => b.items.length), 'items per block');
  // QZ-19: an outline section is headed by its rub', sura and verses
  assert.equal(await p.textContent('#qs .q.sum h3'), QZ.sec(n(2), meta.suras[1].name, n(26), n(43), ''));
  const refs = await p.$$eval('#qs .q.sum', b => b.map(x => [...x.querySelectorAll('li .ref')].map(r => r.textContent)));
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
  assert.deepEqual(await p.$$eval('#qs .q.sum', b => b.map(x => x.querySelectorAll('li').length)), model('rub', 5, 5).cards.map(b => b.items.length));
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 g: spans outside the exams show only the generated tabs', async () => {
  const { ctx, p } = await page(); await openSpan(p, ['rub', 1, 1]); await goTab(p, 'pages');
  await openSpan(p, ['sura', 36, 36]);
  assert.deepEqual(await tabIds(p), ['next', ...GEN]);
  assert.equal(await p.locator('#rounds .c').count(), 0);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true', 'a saved written round falls back to «next»');
  assert.ok(await cardCount(p) > 0);
  for (const t of ['letters', 'hide']) { await goTab(p, t); assert.ok(await cardCount(p) > 0, t); }
  for (const sp of [['sura', 3, 3], ['sura', 114, 114], ['rub', 21, 21], ['juz', 30, 30]]) {
    await openSpan(p, sp);
    assert.deepEqual(await tabIds(p), ['next', ...GEN], sp.join('/'));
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

// ---------- QZ-19, CNT-04, CNT-02: the outlines of any sura (fixtures for the suras not written yet) ----------
// Outline files of suras 78–80 and an index that also names sura 3, whose file cannot be read. The fixtures are Latin
// placeholders: no Quran text and no outline wording is invented here. The worker is blocked so the routes answer.
const fx = (s, aim) => {
  const last = meta.suras[s - 1].ayas, cuts = [1, ...meta.rubs.filter(r => r.sura === s && r.aya > 1).map(r => r.aya)], sections = [];
  cuts.forEach((c, i) => { const to = (cuts[i + 1] || last + 1) - 1, items = [];
    for (let a = c; a <= to; a += 5) items.push({ range: `${s}:${a}-${Math.min(to, a + 4)}`, text: `fixture ${s}:${a}` });
    sections.push({ from: c, to, rub: meta.rubs.filter(r => r.sura < s || (r.sura === s && r.aya <= c)).at(-1).n, title: '', review: 'unreviewed', items }); });
  return { schema: 'outline', version: '0.0.1-fixture', by: 'ours', sura: s, ...(aim ? { aim } : {}), sections };
};
const FX = { 78: fx(78, { text: 'fixture aim of sura 78', book: 'masaid', src: 'https://shamela.ws/book/1404/900' }),
  79: fx(79, { text: 'fixture aim of sura 79 [[q:94:1:1-2]]', book: 'basair', src: 'https://shamela.ws/book/9856/600', ayat: { '94:1': json('data/quran/094.json').ayat[0] } }), 80: fx(80) };
async function fxPage() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/data/outlines/index.json', r => r.fulfill({ json: { schema: 'outline-index', version: '0', suras: [...OI, 3, 78, 79, 80].sort((a, b) => a - b) } }));
  await ctx.route(/\/data\/outlines\/0(78|79|80)\.json$/, r => r.fulfill({ json: FX[+r.request().url().match(/(\d{3})\.json$/)[1]] }));
  await ctx.route('**/data/outlines/003.json', r => r.abort());
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
const OUTL_FX = { ...OUTL, ...FX };
// what #qs shows, in order: «aim:<sura>» for an aim line, «<heading>|<items>» for a card
const shown = p => p.$$eval('#qs > *', els => els.filter(e => e.matches('.aim, .q.sum')).map(e => e.matches('.aim') ? 'aim' : e.querySelector('h3').textContent + '|' + e.querySelectorAll('li').length));
const want = m => m.sums.map(b => (b.kind === 'aim' ? 'aim' : b.kind === 'outline' ? QZ.sec(OUTL_FX[b.sura].sections.length === 1 ? '' : n(b.sec.rub), meta.suras[b.sura - 1].name, n(b.sec.from), n(b.sec.to), b.sec.title) + '|' + b.items.length : (b.title || S.exam.lookalikes) + '|' + b.items.length));

test('QZ-19, CNT-04: a sura with an aim shows it once, its book linking to the Shamela page, also on a span that holds only the middle of the sura', async () => {
  const { ctx, p } = await fxPage();
  const pg = meta.pages.findIndex(([s, a]) => s === 78 && a > 1) + 1; // a page that starts inside sura 78
  await openSpan(p, ['page', pg, pg]);
  const m = model('page', pg, pg, OUTL_FX);
  assert.equal((await tabIds(p))[0], 'summary', 'the tab exists outside al-Baqarah');
  assert.equal((await tabText(p, 'summary')).trim(), QZ.rounds.summary, 'and keeps its one name (NFR-FEEL-09) with no exam in the span');
  await goTab(p, 'summary');
  // the page holds the end of sura 78 and the start of 79: one aim line for each, 78's first
  assert.equal(await p.locator('#qs .aim').count(), m.sums.filter(b => b.kind === 'aim').length);
  assert.equal((await p.locator('#qs .aim').first().textContent()).trim(), `${QZ.aim(meta.suras[77].name, QZ.books.masaid[0])} «fixture aim of sura 78» – ${QZ.books.masaid[1]}`);
  // the link is a tap target of 24 px at least (NFR-A11Y-02)
  assert.ok((await p.locator('#qs .aim a').first().boundingBox()).height >= 24);
  assert.equal(await p.locator('#qs .aim a').first().getAttribute('href'), FX[78].aim.src);
  assert.equal(await p.locator('#qs .aim a').first().getAttribute('rel'), 'noopener');
  assert.deepEqual(await shown(p), want(m));
  // only the items that start in the page; a sura of one section is headed by its name
  const lo = m.sp.from[0] === 78 ? m.sp.from[1] : 1, hi = m.sp.to[0] === 78 ? m.sp.to[1] : 40;
  const refs = await p.locator('#qs .q.sum').first().locator('li .ref').allTextContents();
  assert.ok(refs.length > 0 && refs.every(r => nums(r)[0] >= lo && nums(r)[0] <= hi), `items start in ${lo}–${hi}: ${refs}`);
  assert.ok(refs.length < FX[78].sections[0].items.length, 'not the whole sura');
  assert.equal(await p.locator('#qs .q.sum h3').first().textContent(), QZ.sec('', meta.suras[77].name, n(1), n(40), ''));
  // the note says the aim is quoted, the rest ours, and stands apart from the aim line
  assert.equal((await p.textContent('#qs [role="note"]')).trim(), QZ.oursAim);
  assert.equal(await p.locator('#qs .aim [role="note"], #qs [role="note"] .aim').count(), 0);
  assert.ok(await noSideways(p));
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-19: a span of three suras shows each aim above its own sections, and nothing for a sura without one', async () => {
  const { ctx, p } = await fxPage();
  await openSpan(p, ['sura', 78, 80]); await goTab(p, 'summary');
  const m = model('sura', 78, 80, OUTL_FX), got = await shown(p);
  assert.deepEqual(got, want(m));
  assert.equal(got.filter(x => x === 'aim').length, 2, 'two aims');
  assert.equal(got[0], 'aim'); assert.ok(got.indexOf('aim', 1) === 1 + FX[78].sections.length, 'the second aim right after the first sura\'s sections');
  assert.deepEqual(await p.$$eval('#qs .aim a', a => a.map(x => [x.textContent, x.getAttribute('href')])), [[QZ.books.masaid[1], FX[78].aim.src], [QZ.books.basair[1], FX[79].aim.src]]);
  // CNT-04, rule 4: an author's quotation is a reference, resolved from the verses the aim carries (sura 94 is not loaded)
  assert.equal(await p.textContent('#qs .aim .qf'), json('data/quran/094.json').ayat[0].split(' ').slice(0, 2).join(' '));
  assert.equal(await p.locator('#qs .aim .muted').count(), 0, 'no unresolved reference');
  assert.equal(await p.locator('#qs p:empty').count(), 0, 'no empty line for sura 80');
  assert.equal(await p.locator('#qs .q.sum').count(), FX[78].sections.length + FX[79].sections.length + FX[80].sections.length);
  // «ابدأ الاختبار» still leads on
  await p.click('[data-go="next"]'); await p.waitForTimeout(200);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-19, QZ-18: a sura whose outline file cannot be read, or that has none, opens without the tab and without an error', async () => {
  const { ctx, p } = await fxPage();
  for (const sp of [['sura', 3, 3], ['sura', 36, 36]]) {
    await openSpan(p, sp);
    assert.deepEqual(await tabIds(p), ['next', ...GEN], sp.join('/'));
    assert.ok(await cardCount(p) > 0, sp.join('/') + ': the quiz opens');
  }
  // a span of many suras reads each file on its own: 78 and 79 show their aims, the rest show nothing and block nothing
  await openSpan(p, ['juz', 30, 30]); await goTab(p, 'summary');
  assert.equal(await p.locator('#qs .aim').count(), 2);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('CNT-02: a corrected point shows «المصدر» with its link (rub\' 15 of al-Baqarah)', async () => {
  const withSrc = OUTL[2].sections.flatMap(x => x.items.filter(it => it.src).map(it => [x.rub, it]));
  assert.ok(withSrc.length >= 1);
  const { ctx, p } = await page();
  for (const [r, it] of withSrc) {
    await openSpan(p, ['rub', r, r]); await goTab(p, 'summary');
    const li = p.locator('#qs .q.sum li', { has: p.locator(`a[href="${it.src[0][1]}"]`) });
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
  assert.equal(await p.locator('#qs .q.sum').count(), model('rub', 3, 3).cards.length);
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
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-19: outlines that arrive late never show under the span chosen meanwhile', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/data/outlines/002.json', async r => { await new Promise(x => setTimeout(x, 2500)); await r.continue(); });
  const p = await ctx.newPage();
  await openQ(p, 'by=sura&from=1&to=1');
  await p.selectOption('#qzA', '2'); await p.waitForTimeout(700);
  await p.selectOption('#qzA', '3'); await p.waitForTimeout(3500);
  if (await p.locator('#tab-summary').count()) await goTab(p, 'summary');
  const heads = await p.locator('#qs .q.sum h3').allTextContents();
  await ctx.close();
  assert.deepEqual(heads, [], 'Al-Imran has no outlines');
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
  assert.equal(await p.locator('#qs .aim').count(), 0, 'not yet');
  const x0 = (await p.locator('#tab-next').boundingBox()).x;
  await p.focus('[data-go="next"]');
  await p.waitForSelector('#qs .aim', { timeout: 6000 });
  assert.ok(Date.now() - t0 >= 3500, 'the content came with the file');
  assert.equal(await p.locator('#qs [role="status"]').count(), 0, 'and the loading line went');
  assert.equal((await p.locator('#tab-next').boundingBox()).x, x0, 'the row of tabs did not move');
  assert.equal(await p.evaluate(() => document.activeElement?.dataset.go), 'next', 'the focus stayed on «ابدأ الاختبار»');
  assert.ok(await noSideways(p));
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-19: a round saved as «قبل أن تبدأ» opens on it while the file loads; the tab goes only when nothing belongs to the span', async () => {
  const { ctx, p } = await fxPage();
  await openSpan(p, ['sura', 78, 78]); await goTab(p, 'summary');
  await ctx.route('**/data/outlines/078.json', async r => { await new Promise(x => setTimeout(x, 2500)); await r.fulfill({ json: FX[78] }); });
  await p.reload(); await p.waitForSelector('#rounds .rt', { timeout: 2000 });
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true', 'still on the saved round');
  assert.equal((await p.textContent('#qs [role="status"]')).trim(), QZ.loading);
  await p.waitForSelector('#qs .aim', { timeout: 5000 });
  assert.equal(await p.getAttribute('#tab-summary', 'aria-selected'), 'true');
  // sura 3 is in the index, its file cannot be read: the tab is there, then goes, the focus moved to the round shown
  await ctx.route('**/data/outlines/003.json', async r => { await new Promise(x => setTimeout(x, 1000)); await r.abort(); });
  await p.selectOption('#qzA', '3');
  await p.waitForSelector('#tab-summary[aria-selected="true"]', { timeout: 1500 });
  await p.focus('#tab-summary');
  await p.waitForSelector('#tab-summary', { state: 'detached', timeout: 4000 });
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'tab-next', 'the focus is kept on the row of tabs');
  assert.ok(await cardCount(p) > 0, 'the round shown is drawn');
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
  const aim = OUTL[2].aim, src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/source/outlines/aims-biqai.json'), 'utf8')).aims[1];
  assert.equal(aim.src, src.url);
  assert.ok(src.text.endsWith(aim.text.slice(0, -1)) && aim.text.endsWith('\u2026') && !/^\u0648?\u0627?\u0644?\u0645\u0642\u0635\u0648\u062F/.test(aim.text), aim.text);
  const { ctx, p } = await page();
  await openSpan(p, ['rub', 9, 9]); await goTab(p, 'summary');
  assert.equal((await p.locator('#qs .aim').textContent()).trim(), `${QZ.aim(meta.suras[1].name, QZ.books.masaid[0])} «${aim.text}» – ${QZ.books.masaid[1]}`);
  assert.equal(await p.getAttribute('#qs .aim a', 'href'), src.url);
  const src15 = p.locator('#qs .sum li a');
  if (await src15.count()) assert.ok((await src15.first().boundingBox()).height >= 24, '«المصدر» link: 24 px');
  assert.deepEqual(p.errors, []); await ctx.close();
});
