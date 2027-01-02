// QZ-12: the four drill rounds of «اختبار أي مدى» (quiz/): which number, order the verses, page map, random verse.
// Needs dist/ (npm run build).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { QZ } from '../../site/assets/js/core/strings.quiz.ar.js';
import { n } from '../../site/assets/js/core/fmt.js';
import { span, verses, unitOf } from '../../site/assets/js/core/span-logic.js';
import { pageOf } from '../../site/assets/js/core/pages.js';
import { SPAN, windows } from '../../site/assets/js/types/order-verses.js';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');   // KH_DIST: a scratch build
const src = t => (drawn ||= sourceOf(DIST))(t); let drawn;
let browser, srv, BASE;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST, { cacheControl: 'max-age=600' }); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); });

const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', p), 'utf8'));
const meta = json('data/quran/meta.json');
const E = S.exam;
const ayatCache = {};
const ayat = s => (ayatCache[s] ||= json(`data/quran/${String(s).padStart(3, '0')}.json`).ayat);
const listOf = ([k, a, b]) => { const sp = span(meta, k, a, b); return verses(meta, sp.from, sp.to); };
const suraName = s => meta.suras[s - 1].name;
const label = v => QZ.verse(suraName(v[0]), n(v[1]));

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
const openQ = async (p, q = '') => { await p.goto(BASE + 'quiz/' + (q ? '?' + q : '')); await settle(p); await p.waitForSelector('#rounds .rt'); };
const openSpan = (p, [k, a, b]) => openQ(p, `by=${k}&from=${a}&to=${b}`);
const tabIds = p => p.$$eval('#rounds .rt', b => b.map(x => x.id.slice(4)));
const goTab = async (p, t) => { await p.click('#tab-' + t); await p.waitForTimeout(150); };
const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const txt = async (p, sel) => (await p.locator(sel).first().textContent()).trim();
const count = (p, sel) => p.locator(sel).count();
const CARD = 'article.q.drill';
const waitCard = p => p.waitForSelector(CARD);
const reload = async p => { await p.waitForTimeout(300); await openQ(p); };

// text comparison: whitespace removed; when the page decorates the text, pause marks (U+06D6..U+06ED) are dropped too
const ws = s => s.replace(/\s+/g, '');
const loose = s => s.replace(/[\sۖ-ۭ]/g, '');
const same = (a, b) => { a = src(a); return ws(a) === ws(b) || loose(a) === loose(b); };   // `a` is as drawn
// which verse of `list` (of the sura named `suraN`, when known) has this text
function identify(text, list, suraN) {
  const c = list.filter(v => (suraN == null || v[0] === suraN) && same(text, ayat(v[0])[v[1] - 1]));
  assert.equal(c.length, 1, `exactly one verse of the span matches the card text (found ${c.length}): ${JSON.stringify(c)}`);
  return c[0];
}
const suraOfTag = tag => meta.suras.find(s => s.name === tag.trim())?.n;

const leftOf = async p => { const t = await txt(p, CARD + ' .qn'); const k = nums(t)[0]; assert.equal(t, E.drillInBatch(n(k)), 'the counter reads «left in this batch»'); return k; };
const startScreen = async (p, r, N, size) => {
  assert.equal(await count(p, CARD), 0, r + ': no card before the start button');
  assert.equal(await count(p, 'div.q.drill'), 1, r + ': a start screen');
  assert.equal(await txt(p, '[data-act="dmore"]'), E.drillStart(n(Math.min(size, N))), r + ': start button text');
};
const startBatch = async p => { await p.click('[data-act="dmore"]'); await waitCard(p); };

// ---- «ما رقمها؟»
async function whichCard(p, list) {
  const tag = await txt(p, CARD + ' .qtag'), sura = suraOfTag(tag);
  assert.ok(sura, 'the tag is a sura name: ' + tag);
  const v = identify(await p.locator(CARD + ' .prompt').first().textContent(), list, sura);
  const picks = await p.$$eval(CARD + ' button.choice[data-pick]', b => b.map(x => +x.dataset.pick));
  return { v, picks, tag };
}
function checkChoices({ v, picks }, list) {
  const same_ = list.filter(x => x[0] === v[0]).map(x => x[1]), lo = same_[0], hi = same_.at(-1);
  assert.equal(picks.length, Math.min(4, hi - lo + 1), 'up to four choices');
  assert.deepEqual(picks, [...picks].sort((a, b) => a - b), 'choices ascending');
  assert.ok(picks.includes(v[1]), 'the real number is among the choices');
  assert.ok(picks.every(c => c >= lo && c <= hi && same_.includes(c)), `choices ${picks} stay inside ${lo}..${hi} of sura ${v[0]}`);
  assert.equal(new Set(picks).size, picks.length, 'no duplicate choices');
}
// answer the current card (right or with the first wrong choice), check the feedback, press next
async function whichAnswer(p, list, right, next = true) {
  const before = await leftOf(p), card = await whichCard(p, list), { v, picks } = card;
  checkChoices(card, list);
  assert.ok(!/[٠-٩]/.test(await p.locator(CARD + ' .prompt').first().textContent()), 'the prompt does not show the verse number');
  assert.equal(await count(p, CARD + ' .drill-fb'), 0, 'no feedback before the answer');
  const pick = right ? v[1] : picks.find(x => x !== v[1]);
  await p.click(`${CARD} button.choice[data-pick="${pick}"]`);
  assert.equal(await count(p, CARD + ' button.choice:not([disabled])'), 0, 'choices disabled after the answer');
  assert.deepEqual(await p.$$eval(CARD + ' button.choice.right', b => b.map(x => +x.dataset.pick)), [v[1]], 'the right choice is marked');
  assert.deepEqual(await p.$$eval(CARD + ' button.choice.wrong', b => b.map(x => +x.dataset.pick)), right ? [] : [pick], 'a wrong pick is marked');
  assert.equal(await txt(p, CARD + ' .drill-fb .bignum'), n(v[1]));
  assert.equal(await txt(p, CARD + ' .drill-fb p'), right ? E.drillRight : E.drillWrong(n(v[1])));
  assert.equal(await count(p, CARD + '.r-' + (right ? 'ok' : 'bad')), 1);
  assert.equal(await count(p, '[data-act="dnext"]'), 1);
  assert.equal(await leftOf(p), before, 'the counter does not move before next');
  if (next) await p.click('[data-act="dnext"]');
  return { v, before, right };
}
// play cards until the batch ends; wrongAt = presentation numbers answered wrongly
async function playWhich(p, list, wrongAt = []) {
  const log = [];
  while (await count(p, CARD)) {
    assert.ok(log.length < 40, 'the batch ends');
    const r = await whichAnswer(p, list, !wrongAt.includes(log.length)); r.after = (await count(p, CARD)) ? await leftOf(p) : 0; log.push(r);
  }
  return log;
}

const P3 = ['page', 3, 3], P34 = ['page', 3, 4];

test('data sanity: spans used by the drill tests (computed in Node)', () => {
  const l3 = listOf(P3), l34 = listOf(P34);
  assert.deepEqual([l3.length, l3[0], l3.at(-1)], [11, [2, 6], [2, 16]]);
  assert.equal(l34.length, 19);
  assert.deepEqual([...new Set(l34.map(v => pageOf(meta, ...v).page))], [3, 4]);
  for (const s of [103, 108, 110]) assert.equal(meta.suras[s - 1].ayas, 3);
  assert.equal(meta.suras[111].ayas, 4);
  const rub = listOf(['rub', 1, 1]);
  assert.deepEqual([...new Set(rub.map(v => v[0]))], [1, 2]);
  assert.equal(windows(0, 10).length, 3);
});

test('tabs: rand, which and pmap for every span; order only from four verses on', async () => {
  const { ctx, p } = await page();
  for (const [sp, order] of [[P3, true], [['sura', 103, 103], false], [['sura', 108, 108], false], [['sura', 110, 110], false], [['sura', 112, 112], true], [['rub', 1, 1], true]]) {
    await openSpan(p, sp);
    const ids = await tabIds(p), tag = sp.join('/');
    for (const t of ['rand', 'which', 'pmap']) assert.ok(ids.includes(t), `${tag}: tab ${t}`);
    assert.equal(ids.includes('order'), order, `${tag}: tab order only when the span has ${SPAN}+ verses (${listOf(sp).length})`);
    assert.equal(await count(p, '#tab-order'), order ? 1 : 0);
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('A: «ما رقمها؟» start screen, one card at a time, feedback, a miss comes back, batch summary, all done, again', async () => {
  const list = listOf(P3), { ctx, p } = await page();
  await openSpan(p, P3); await goTab(p, 'which');
  await startScreen(p, 'which', list.length, 10);
  assert.equal(await txt(p, 'div.q.drill .muted'), E.drillLeft(n(11), n(11)));
  await startBatch(p);
  assert.equal(await count(p, CARD), 1, 'one card at a time');
  assert.equal(await leftOf(p), 10);
  const log = await playWhich(p, list, [0]);
  assert.equal(log.length, 11, '10 cards + the missed one back');
  assert.equal(new Set(log.slice(0, 10).map(x => x.v[1])).size, 10, 'ten distinct verses in the batch');
  assert.equal(log[0].right, false);
  assert.equal(log[0].after, 10, 'a wrong answer then next: the counter does not go down');
  for (const x of log.slice(1)) assert.equal(x.after, x.before - 1, 'a right answer then next: the counter goes down by one');
  assert.equal(log.at(-1).v[1], log[0].v[1], 'the missed verse came back later in the same batch');
  assert.equal(log.at(-1).before, 1, 'and it came back last');
  // batch summary
  assert.equal(await txt(p, 'div.q.drill .banner'), E.drillBatch(n(9), n(10)));
  assert.equal(await count(p, 'div.q.drill .banner.good'), 0, 'not all first tries right: no good banner');
  assert.equal(await txt(p, 'div.q.drill .muted'), E.drillLeft(n(1), n(11)));
  assert.equal(await count(p, '[data-act="again"]'), 0, 'not done yet');
  assert.equal(await txt(p, '[data-act="dmore"]'), E.drillMore(n(1)));
  // the last verse: the batch and the whole span are done
  await startBatch(p);
  const log2 = await playWhich(p, list);
  assert.equal(log2.length, 1);
  assert.ok(!log.slice(0, 10).some(x => x.v[1] === log2[0].v[1]), 'the eleventh verse is the one the first batch left out');
  assert.equal(await txt(p, 'div.q.drill .banner'), E.drillBatch(n(1), n(1)));
  assert.equal(await count(p, 'div.q.drill .banner.good'), 1);
  assert.equal(await txt(p, 'div.q.drill h3'), E.drillAll(n(10), n(11)));
  assert.equal(await txt(p, 'div.q.drill p.muted'), `${E.drillMissed} ${label(log[0].v)}`);
  assert.equal(await txt(p, '[data-act="again"]'), E.drillAgain);
  assert.equal(await count(p, '[data-act="dmore"]'), 0);
  // again restarts
  await p.click('[data-act="again"]');
  await startScreen(p, 'which', list.length, 10);
  assert.equal(await txt(p, 'div.q.drill .muted'), E.drillLeft(n(11), n(11)));
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('A: a span of fewer verses than a batch: start button counts the span; all-right run ends in drillAll', async () => {
  const sp = ['sura', 103, 103], list = listOf(sp), { ctx, p } = await page();
  await openSpan(p, sp); await goTab(p, 'which');
  await startScreen(p, 'which', 3, 10);
  assert.equal(await txt(p, '[data-act="dmore"]'), E.drillStart(n(3)));
  await startBatch(p);
  const log = await playWhich(p, list);
  assert.equal(log.length, 3);
  assert.equal(await txt(p, 'div.q.drill .banner'), E.drillBatch(n(3), n(3)));
  assert.equal(await count(p, 'div.q.drill .banner.good'), 1);
  assert.equal(await txt(p, 'div.q.drill h3'), E.drillAll(n(3), n(3)));
  assert.equal(await count(p, 'div.q.drill p.muted'), 0, 'nothing missed: no list of misses');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('B: history keeps the first try of a card only', async () => {
  const list = listOf(P3), { ctx, p } = await page();
  await openSpan(p, P3); await goTab(p, 'which'); await startBatch(p);
  const log = await playWhich(p, list, [0]);
  await p.waitForTimeout(400);
  const ev = (await events(p)).filter(e => e.type === 'which-number' && !e.deleted);
  assert.equal(ev.length, 10, 'one event per card, none for the second try');
  const missed = log[0].v, mine = ev.filter(e => e.qid === `q/${missed[0]}:${missed[1]}/which-number`);
  assert.equal(mine.length, 1, 'the missed card has one event although it was tried twice');
  assert.equal(mine[0].g, 'bad', 'it keeps the first try');
  assert.equal(mine[0].src, 'quran'); assert.equal(mine[0].tool, 'exam');
  assert.deepEqual(mine[0].snap.answerRefs, [`${missed[0]}:${missed[1]}`]);
  assert.equal(mine[0].snap.answer, n(missed[1]));
  assert.equal(mine[0].snap.ask, E.drillAskAya);
  for (const e of ev.filter(x => x !== mine[0])) { assert.equal(e.g, 'ok'); assert.equal(e.src, 'quran'); assert.equal(e.tool, 'exam'); }
  assert.deepEqual(new Set(ev.map(e => e.qid)).size, 10);
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---- «رتّب الآيات»
async function orderCard(p, list) {
  const shown = await p.$$eval(CARD + ' button.ord-i', b => b.map(x => +x.dataset.ord));
  assert.equal(shown.length, SPAN);
  const start = Math.min(...shown);
  assert.deepEqual([...shown].sort((a, b) => a - b), Array.from({ length: SPAN }, (_, k) => start + k), 'four consecutive list indexes');
  assert.notDeepEqual(shown, [...shown].sort((a, b) => a - b), 'shown out of order');
  assert.equal(await txt(p, CARD + ' .qtag'), QZ.group(label(list[start]), label(list[start + SPAN - 1])));
  return { shown, start };
}
async function orderPlay(p, list, ok) {
  const before = await leftOf(p), { shown, start } = await orderCard(p, list);
  const taps = ok ? [...shown].sort((a, b) => a - b) : shown;
  for (let k = 0; k < SPAN; k++) {
    assert.equal(await count(p, CARD + '.r-ok, ' + CARD + '.r-bad'), 0, 'not judged before the fourth tap');
    await p.click(`${CARD} button.ord-i[data-ord="${taps[k]}"]`);
  }
  const verdict = taps.every((x, k) => x === start + k) ? 'ok' : 'bad';
  assert.equal(await count(p, CARD + '.r-' + verdict), 1);
  assert.equal(await txt(p, CARD + ' .banner'), verdict === 'ok' ? E.orRight : E.orWrong);
  assert.equal(await count(p, CARD + ` .banner.${verdict === 'ok' ? 'good' : 'warn'}`), 1);
  assert.equal(await count(p, CARD + ' button.ord-i:not([disabled])'), 0, 'buttons disabled once judged');
  for (let k = 0; k < SPAN; k++) {
    const sel = `${CARD} button.ord-i[data-ord="${taps[k]}"]`;
    assert.equal(await txt(p, sel + ' .ord-n'), n(k + 1));
    assert.equal(await count(p, sel + (taps[k] === start + k ? '.right' : '.wrong')), 1, 'every button is right or wrong');
    assert.equal(await txt(p, sel + ' b.ord-r'), n(list[taps[k]][1]), 'verse numbers shown after judging');
  }
  assert.equal(await count(p, CARD + ' button.ord-i.right, ' + CARD + ' button.ord-i.wrong'), SPAN);
  assert.equal(await count(p, '[data-act="dundo"]'), 0, 'no undo after judging');
  assert.equal(await leftOf(p), before);
  await p.click('[data-act="dnext"]');
  return { start, verdict, before, after: (await count(p, CARD)) ? await leftOf(p) : 0 };
}

test('C: «رتّب الآيات» windows, taps, undo, right and wrong verdicts, a wrong group comes back', async () => {
  const list = listOf(P3), W = windows(0, list.length - 1), { ctx, p } = await page();
  await openSpan(p, P3); await goTab(p, 'order');
  await startScreen(p, 'order', W.length, 5);
  assert.equal(await txt(p, 'div.q.drill .muted'), E.orLeft(n(W.length), n(W.length)));
  assert.equal(await txt(p, '[data-act="dmore"]'), E.drillStart(n(W.length)));
  await startBatch(p);
  assert.equal(await leftOf(p), W.length);
  // taps number the buttons, undo removes the last tap
  const { shown } = await orderCard(p, list);
  assert.equal(await count(p, '[data-act="dundo"]'), 0, 'nothing to undo yet');
  await p.click(`${CARD} button.ord-i[data-ord="${shown[0]}"]`);
  await p.click(`${CARD} button.ord-i[data-ord="${shown[1]}"]`);
  assert.equal(await txt(p, `${CARD} [data-ord="${shown[0]}"] .ord-n`), n(1));
  assert.equal(await txt(p, `${CARD} [data-ord="${shown[1]}"] .ord-n`), n(2));
  assert.equal(await count(p, CARD + ' button.ord-i.on'), 2);
  await p.click('[data-act="dundo"]');
  assert.equal(await p.locator(`${CARD} [data-ord="${shown[1]}"] .ord-n`).textContent(), '');
  assert.equal(await txt(p, `${CARD} [data-ord="${shown[0]}"] .ord-n`), n(1));
  await p.click('[data-act="dundo"]');
  assert.equal(await count(p, CARD + ' button.ord-i.on'), 0);
  assert.equal(await count(p, '[data-act="dundo"]'), 0);
  // first group wrong (shown order), the rest right, the wrong one comes back
  const log = [], starts = new Set();
  while (await count(p, CARD)) {
    assert.ok(log.length < 12);
    starts.add((await orderCard(p, list)).start);
    log.push(await orderPlay(p, list, log.length !== 0));
  }
  assert.deepEqual([...starts].sort((a, b) => a - b), W, 'the groups are the windows over the span');
  assert.equal(log.length, W.length + 1);
  assert.equal(log[0].verdict, 'bad'); assert.equal(log[0].after, W.length, 'a wrong group does not lower the counter');
  assert.equal(log.at(-1).start, log[0].start, 'the wrong group came back');
  assert.ok(log.slice(1).every(x => x.verdict === 'ok' && x.after === x.before - 1));
  assert.equal(await txt(p, 'div.q.drill .banner'), E.orBatch(n(W.length - 1), n(W.length)));
  assert.equal(await txt(p, 'div.q.drill h3'), E.orAll(n(W.length - 1), n(W.length)));
  assert.equal(await txt(p, 'div.q.drill p.muted'), `${E.orMissed} ${label(list[log[0].start])}`);
  assert.equal(await count(p, '[data-act="again"]'), 1);
  // history: one event per group, first try only
  await p.waitForTimeout(400);
  const ev = (await events(p)).filter(e => e.type === 'order-verses' && !e.deleted);
  assert.equal(ev.length, W.length);
  const first = ev.find(e => e.qid === `q/${list[log[0].start][0]}:${list[log[0].start][1]}/order-verses`);
  assert.equal(first?.g, 'bad');
  assert.ok(ev.every(e => e.src === 'quran' && e.tool === 'exam'));
  await p.click('[data-act="again"]');
  await startScreen(p, 'order', W.length, 5);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('C: any wrong order is r-bad, and a span of exactly four verses has one window', async () => {
  const sp = ['sura', 112, 112], list = listOf(sp), { ctx, p } = await page();
  await openSpan(p, sp); await goTab(p, 'order');
  await startScreen(p, 'order', 1, 5);
  assert.equal(await txt(p, 'div.q.drill .muted'), E.orLeft(n(1), n(1)));
  await startBatch(p);
  // the reverse order is wrong; every ordering other than the right one is bad (checked on the first group)
  const { shown, start } = await orderCard(p, list);
  const rev = Array.from({ length: SPAN }, (_, k) => start + SPAN - 1 - k);
  for (const x of rev) await p.click(`${CARD} button.ord-i[data-ord="${x}"]`);
  assert.equal(await count(p, CARD + '.r-bad'), 1);
  assert.equal(await txt(p, CARD + ' .banner'), E.orWrong);
  assert.equal(await count(p, CARD + ' button.ord-i.right, ' + CARD + ' button.ord-i.wrong'), SPAN);
  assert.ok(shown.length === SPAN);
  await p.click('[data-act="dnext"]');
  assert.equal(await leftOf(p), 1, 'it comes back');
  const r = await orderPlay(p, list, true);
  assert.equal(r.verdict, 'ok');
  assert.equal(await txt(p, 'div.q.drill .banner'), E.orBatch(n(0), n(1)));
  assert.equal(await txt(p, 'div.q.drill h3'), E.orAll(n(0), n(1)));
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---- «خريطة الصفحة»
async function pmapCard(p, list) {
  const tag = await txt(p, CARD + ' .qtag'), sura = suraOfTag(tag);
  const v = identify(await p.locator(CARD + ' .prompt').first().textContent(), list, sura);
  const real = pageOf(meta, ...v);
  const pps = await p.$$eval(CARD + ' button.choice[data-pp]', b => b.map(x => +x.dataset.pp));
  const poss = await p.$$eval(CARD + ' button.choice[data-ppos]', b => b.map(x => x.dataset.ppos));
  assert.deepEqual(poss, ['first', 'mid', 'last']);
  assert.ok(pps.includes(real.page), 'the real page is among the page choices');
  assert.ok(pps.length >= 2 && pps.length <= 4);
  assert.deepEqual(pps, [...pps].sort((a, b) => a - b));
  assert.ok(pps.every(x => x >= Math.max(1, real.page - 3) && x <= Math.min(604, real.page + 3)), 'page choices near the real page');
  return { v, real, pps };
}
async function pmapPlay(p, list, pagePart, posPart) {
  const { v, real, pps } = await pmapCard(p, list);
  const pp = pagePart ? real.page : pps.find(x => x !== real.page), pos = posPart ? real.pos : ['first', 'mid', 'last'].find(x => x !== real.pos);
  const hit = (pagePart ? 1 : 0) + (posPart ? 1 : 0), verdict = hit === 2 ? 'ok' : hit ? 'mid' : 'bad';
  await p.click(`${CARD} button.choice[data-pp="${pp}"]`);
  assert.equal(await count(p, CARD + '.r-ok, ' + CARD + '.r-mid, ' + CARD + '.r-bad'), 0, 'page alone does not judge');
  assert.equal(await count(p, CARD + ' .banner'), 0);
  assert.equal(await count(p, '[data-act="dnext"]'), 0);
  assert.equal(await count(p, CARD + ` button[data-pp="${pp}"].on[aria-pressed="true"]`), 1, 'the picked page is marked');
  await p.click(`${CARD} button.choice[data-ppos="${pos}"]`);
  assert.equal(await count(p, CARD + '.r-' + verdict), 1, `verdict ${verdict}`);
  assert.equal(await txt(p, CARD + ' .banner'), E.pmAns(n(v[1]), n(real.page), E.pmPosL[real.pos]));
  assert.equal(await count(p, CARD + ` .banner.${verdict === 'ok' ? 'good' : 'warn'}`), 1);
  assert.equal(await count(p, CARD + ' button.choice:not([disabled])'), 0);
  assert.deepEqual(await p.$$eval(CARD + ' button.choice.right', b => b.map(x => x.dataset.pp ? +x.dataset.pp : x.dataset.ppos)), [real.page, real.pos]);
  const wrong = await p.$$eval(CARD + ' button.choice.wrong', b => b.map(x => x.dataset.pp ? +x.dataset.pp : x.dataset.ppos));
  assert.deepEqual(wrong, [...(pagePart ? [] : [pp]), ...(posPart ? [] : [pos])]);
  assert.equal(await count(p, '[data-act="dnext"]'), 1);
  await p.click('[data-act="dnext"]');
  return { v, real, verdict };
}

test('D: «خريطة الصفحة» nothing judged until both parts; ok / mid / mid / bad; banner; history', async () => {
  const list = listOf(P34), { ctx, p } = await page();
  await openSpan(p, P34); await goTab(p, 'pmap');
  await startScreen(p, 'pmap', list.length, 10);
  await startBatch(p);
  assert.equal(await leftOf(p), 10);
  // position first, then the page; and a change of mind before the second part
  {
    const { real, pps } = await pmapCard(p, list), other = pps.find(x => x !== real.page);
    await p.click(`${CARD} button[data-ppos="${real.pos}"]`);
    assert.equal(await count(p, CARD + '.r-ok, ' + CARD + '.r-mid, ' + CARD + '.r-bad'), 0, 'position alone does not judge');
    await p.click(`${CARD} button[data-pp="${other}"]`);
    assert.equal(await count(p, CARD + '.r-mid'), 1, 'wrong page + right position = mid');
    await p.click('[data-act="dnext"]');
  }
  const out = [];
  out.push(await pmapPlay(p, list, true, true));
  out.push(await pmapPlay(p, list, true, false));
  out.push(await pmapPlay(p, list, false, false));
  assert.deepEqual(out.map(x => x.verdict), ['ok', 'mid', 'bad']);
  assert.equal(await count(p, CARD), 1);
  // a page can be changed before the position is chosen
  {
    const { real, pps } = await pmapCard(p, list), wrongs = pps.filter(x => x !== real.page);
    await p.click(`${CARD} button[data-pp="${wrongs[0]}"]`);
    await p.click(`${CARD} button[data-pp="${real.page}"]`);
    assert.equal(await count(p, CARD + ' button[data-pp].on'), 1, 'only the last page pick is marked');
    assert.equal(await count(p, CARD + `.r-ok, ${CARD}.r-mid, ${CARD}.r-bad`), 0);
    await p.click(`${CARD} button[data-ppos="${real.pos}"]`);
    assert.equal(await count(p, CARD + '.r-ok'), 1, 'the changed page counts');
  }
  await p.waitForTimeout(400);
  const ev = (await events(p)).filter(e => e.type === 'page-map' && !e.deleted);
  assert.equal(ev.length, 5);
  for (const x of out) {
    const e = ev.find(y => y.qid === `q/${x.v[0]}:${x.v[1]}/page-map`);
    assert.equal(e?.g, x.verdict, 'history keeps ok / mid / bad as judged');
    assert.equal(e.snap.answer, E.pmAns(n(x.v[1]), n(x.real.page), E.pmPosL[x.real.pos]));
    assert.equal(e.src, 'quran'); assert.equal(e.tool, 'exam'); assert.equal(e.snap.ask, E.pmAsk);
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('D: a missed page-map card comes back, and a second try writes no second event', async () => {
  const sp = ['sura', 112, 112], list = listOf(sp), { ctx, p } = await page();
  await openSpan(p, sp); await goTab(p, 'pmap'); await startBatch(p);
  const first = await pmapPlay(p, list, false, false);
  const before = await leftOf(p);
  assert.equal(before, 4, 'a miss keeps the counter');
  let back = null;
  while (await count(p, CARD)) {
    const { v } = await pmapCard(p, list), isMissed = v[1] === first.v[1];
    const r = await pmapPlay(p, list, true, true);
    if (isMissed) back = r;
  }
  assert.ok(back, 'the missed card came back');
  assert.equal(await txt(p, 'div.q.drill .banner'), E.pmBatch(n(3), n(4)));
  await p.waitForTimeout(400);
  const ev = (await events(p)).filter(e => e.type === 'page-map' && e.qid === `q/${first.v[0]}:${first.v[1]}/page-map` && !e.deleted);
  assert.equal(ev.length, 1); assert.equal(ev[0].g, 'bad');
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---- «رقم عشوائي»
test('E: random verse: number, reading line, reveal, never the same twice in a row', async () => {
  const list = listOf(P3), { ctx, p } = await page();
  await openSpan(p, P3); await goTab(p, 'rand');
  assert.equal(await txt(p, '[data-act="roll"]'), E.randAya);
  assert.equal(await count(p, '#qs .bignum'), 0, 'no verse before the first roll');
  const seen = [];
  for (let k = 0; k < 10; k++) {
    await p.click('[data-act="roll"]');
    const a = num(await txt(p, '#qs .bignum')), v = list.find(x => x[1] === a);
    assert.ok(v, 'the number is a verse of the span');
    assert.equal(await txt(p, '#qs .bignum + .muted'), QZ.readIt(suraName(v[0]), n(a)));
    assert.equal(await count(p, '#qs .ans'), 0, 'the verse is hidden after a roll');
    assert.equal(await count(p, '[data-act="rshow"]'), 1);
    if (k) assert.notEqual(a, seen.at(-1), 'never the same verse twice in a row');
    seen.push(a);
  }
  assert.ok(new Set(seen).size > 1);
  const a = seen.at(-1), v = list.find(x => x[1] === a);
  await p.click('[data-act="rshow"]');
  assert.equal(await count(p, '[data-act="rshow"]'), 0);
  assert.equal(await txt(p, '#qs .ans .ref'), n(a));
  const shown = await p.locator('#qs .ans .tx').first().textContent();
  assert.ok(same(shown, ayat(v[0])[v[1] - 1]), 'the revealed text is the verse');
  assert.equal(num(await txt(p, '#qs .bignum')), a, 'revealing keeps the number');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('E: random verse across suras names the right sura', async () => {
  const sp = ['rub', 1, 1], list = listOf(sp), { ctx, p } = await page();
  await openSpan(p, sp); await goTab(p, 'rand');
  const suras = new Set();
  for (let k = 0; k < 30; k++) {
    await p.click('[data-act="roll"]');
    const a = num(await txt(p, '#qs .bignum')), line = await txt(p, '#qs .bignum + .muted');
    const cands = list.filter(x => x[1] === a && QZ.readIt(suraName(x[0]), n(a)) === line);
    assert.equal(cands.length, 1, 'the reading line names the sura of the rolled verse: ' + line);
    suras.add(cands[0][0]);
    await p.click('[data-act="rshow"]');
    assert.ok(same(await p.locator('#qs .ans .tx').first().textContent(), ayat(cands[0][0])[a - 1]));
  }
  assert.deepEqual([...suras].sort(), [1, 2], 'both suras come up in 30 rolls');
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---- persistence
test('F: round, batch place, picks mid-card and the roll survive a reload; a new span starts afresh, the old one comes back as it was (QZ-16); again restarts', async () => {
  const list = listOf(P3), { ctx, p } = await page();
  await openSpan(p, P3); await goTab(p, 'which'); await startBatch(p);
  await whichAnswer(p, list, false); await whichAnswer(p, list, true); await whichAnswer(p, list, true);
  assert.equal(await leftOf(p), 8);
  const here = await whichCard(p, list);
  await reload(p);
  assert.equal(await p.getAttribute('#tab-which', 'aria-selected'), 'true', 'the round is remembered');
  await waitCard(p);
  assert.equal(await leftOf(p), 8, 'the left counter survives');
  const again = await whichCard(p, list);
  assert.deepEqual(again.v, here.v); assert.deepEqual(again.picks, here.picks, 'same card, same choices');
  // a pick that was not yet followed by next
  const wrong = again.picks.find(x => x !== again.v[1]);
  await p.click(`${CARD} button[data-pick="${wrong}"]`);
  await reload(p); await waitCard(p);
  assert.equal(await count(p, CARD + ' button.choice.wrong'), 1, 'a judged card is still judged');
  assert.equal(await txt(p, CARD + ' .drill-fb .bignum'), n(again.v[1]));
  assert.equal(await count(p, '[data-act="dnext"]'), 1);
  assert.equal((await kv(p, 'quiz')).round, 'which');
  // changing the span starts afresh
  await p.selectOption('#qzA', '4'); await p.waitForTimeout(400);
  const l4 = listOf(['page', 4, 4]);
  assert.equal(await p.getAttribute('#tab-which', 'aria-selected'), 'true');
  await startScreen(p, 'which', l4.length, 10);
  // QZ-16 (owner 2026-12-12): coming back to the span brings its batch back, the judged card as it was (until then it
  // started afresh); «أعد» still starts it over
  await p.selectOption('#qzA', '3'); await p.waitForTimeout(400); await waitCard(p);
  assert.equal(await count(p, CARD + ' button.choice.wrong'), 1, 'the batch is kept (QZ-16)');
  // order: partial taps survive
  await goTab(p, 'order'); await startBatch(p);
  const { shown } = await orderCard(p, list);
  await p.click(`${CARD} [data-ord="${shown[2]}"]`); await p.click(`${CARD} [data-ord="${shown[0]}"]`);
  await reload(p); await waitCard(p);
  assert.equal(await p.getAttribute('#tab-order', 'aria-selected'), 'true');
  assert.equal(await txt(p, `${CARD} [data-ord="${shown[2]}"] .ord-n`), n(1));
  assert.equal(await txt(p, `${CARD} [data-ord="${shown[0]}"] .ord-n`), n(2));
  assert.deepEqual((await orderCard(p, list)).shown, shown, 'same shown order after a reload');
  // pmap: a page pick survives
  await goTab(p, 'pmap'); await startBatch(p);
  const pm = await pmapCard(p, list);
  await p.click(`${CARD} button[data-pp="${pm.real.page}"]`);
  await reload(p); await waitCard(p);
  assert.equal(await count(p, CARD + ` button[data-pp="${pm.real.page}"].on`), 1);
  // rand: the rolled verse and its reveal survive
  await goTab(p, 'rand'); await p.click('[data-act="roll"]'); await p.click('[data-act="rshow"]');
  const a = await txt(p, '#qs .bignum'), line = await txt(p, '#qs .bignum + .muted');
  await reload(p);
  assert.equal(await txt(p, '#qs .bignum'), a); assert.equal(await txt(p, '#qs .bignum + .muted'), line);
  assert.equal(await count(p, '#qs .ans'), 1);
  // again after finishing (a three-verse span)
  await openSpan(p, ['sura', 103, 103]); await goTab(p, 'which'); await startBatch(p);
  await playWhich(p, listOf(['sura', 103, 103]));
  assert.equal(await count(p, '[data-act="again"]'), 1);
  await p.click('[data-act="again"]');
  await startScreen(p, 'which', 3, 10);
  assert.equal(await txt(p, 'div.q.drill .muted'), E.drillLeft(n(3), n(3)));
  await startBatch(p);
  assert.equal(await leftOf(p), 3);
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---- across suras
test('G: a span across suras: choices and tag follow the card\'s own sura', async () => {
  const sp = ['rub', 1, 1], list = listOf(sp), { ctx, p } = await page();
  assert.deepEqual([...new Set(list.map(v => v[0]))], [1, 2]);
  await openSpan(p, sp); await goTab(p, 'which');
  await startScreen(p, 'which', list.length, 10);
  assert.equal(await txt(p, 'div.q.drill .muted'), E.drillLeft(n(list.length), n(list.length)));
  const suras = new Set(); let cards = 0, round = 0;
  while (await count(p, '[data-act="dmore"]')) {
    assert.ok(round++ < 6);
    const k = Math.min(10, list.length - cards);
    assert.equal(await txt(p, '[data-act="dmore"]'), cards ? E.drillMore(n(k)) : E.drillStart(n(k)));
    await startBatch(p);
    while (await count(p, CARD)) {
      const c = await whichCard(p, list); suras.add(c.v[0]);
      assert.equal(c.tag, suraName(c.v[0]), 'the tag is the sura of the verse');
      await whichAnswer(p, list, true); cards++;
    }
  }
  assert.equal(cards, list.length);
  assert.deepEqual([...suras].sort(), [1, 2]);
  assert.equal(await txt(p, 'div.q.drill h3'), E.drillAll(n(list.length), n(list.length)));
  assert.deepEqual(p.errors, []); await ctx.close();
});

// ---- layout
test('H: no sideways scroll at 375 px on any of the four rounds, mid-card, on the rub holding the longest verse', async () => {
  const pg = unitOf(meta, 'rub', 2, 282), sp = ['rub', pg, pg], list = listOf(sp), { ctx, p } = await page();
  await openSpan(p, sp);
  assert.ok(list.some(v => v[0] === 2 && v[1] === 282));
  assert.ok(await noSideways(p), 'start');
  await goTab(p, 'which'); assert.ok(await noSideways(p), 'which start screen'); await startBatch(p);
  assert.ok(await noSideways(p), 'which card'); await p.click(`${CARD} button.choice`); assert.ok(await noSideways(p), 'which judged');
  await goTab(p, 'order'); assert.ok(await noSideways(p), 'order start'); await startBatch(p);
  assert.ok(await noSideways(p), 'order card');
  const shown = (await orderCard(p, list)).shown;
  await p.click(`${CARD} [data-ord="${shown[0]}"]`); await p.click(`${CARD} [data-ord="${shown[1]}"]`);
  assert.ok(await noSideways(p), 'order mid-taps');
  for (const x of shown.slice(2)) await p.click(`${CARD} [data-ord="${x}"]`);
  assert.ok(await noSideways(p), 'order judged');
  await goTab(p, 'pmap'); assert.ok(await noSideways(p), 'pmap start'); await startBatch(p);
  assert.ok(await noSideways(p), 'pmap card');
  await p.click(`${CARD} button[data-ppos="mid"]`); assert.ok(await noSideways(p), 'pmap half');
  await p.click(`${CARD} button[data-pp]`); assert.ok(await noSideways(p), 'pmap judged');
  await goTab(p, 'rand'); await p.click('[data-act="roll"]'); assert.ok(await noSideways(p), 'rand rolled');
  await p.click('[data-act="rshow"]'); assert.ok(await noSideways(p), 'rand revealed');
  // the long verse itself
  for (let k = 0; k < 40; k++) { const a = num(await txt(p, '#qs .bignum')); if (a === 282) break; await p.click('[data-act="roll"]'); }
  assert.ok(await noSideways(p), 'rand any verse');
  assert.deepEqual(p.errors, []); await ctx.close();
});
