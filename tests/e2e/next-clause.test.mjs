// TST-158 (QZ-23, EX-44): «أكمل بعد الآية» shows a whole clause; «اكشف الإجابة» shows the asked verse whole, then the
// answer — on «اختبار أي مدى», the exam, the random exam and the review of due questions. 390×844.
// Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { span, verses } from '../../site/assets/js/core/span-logic.js';
import { loadTanzil, resolve } from '../lib/tanzil.mjs';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let axeSource = null; try { axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* not installed */ }
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const tz = loadTanzil();
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'));
const meta = json('data/quran/meta.json');
let browser, srv, BASE, src; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  src = sourceOf(DIST);
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); });

async function page(scheme = 'light') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', colorScheme: scheme }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return p;
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const go = async (p, u) => { await p.goto(BASE + u); await settle(p); };
const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
const events = p => p.evaluate(async () => (await (await import('/assets/js/core/store.js')).events()).filter(e => !e.deleted));
const seed = async (p, o, ev = []) => {
  await go(p, 'about/');
  await p.evaluate(async ([o, ev]) => { const st = await import('/assets/js/core/store.js'); for (const [k, v] of Object.entries(o)) await st.set(k, v); if (ev.length) await st.putEvents(ev); }, [o, ev]);
};
const set = ids => ({ set: ids, idx: 0, grades: ids.map(() => null), session: 's-test', startedAt: Date.now(), done: false, updatedAt: Date.now() });

// what is drawn, read back as Tanzil words: without «…», the verse numbers and spaces
const squash = t => t.replace(/[…\s]|﴿[^﴾]*﴾/g, '');
const words = refs => squash(refs.map(r => resolve(r, tz).map(x => x.text).join(' ')).join(' '));
const shown = async loc => squash(src(await loc.textContent()));
const dots = async loc => (await loc.textContent()).includes('…');

// the samples of the plan that a page reaches: asked verse → the refs shown
const SAMPLES = [
  [2, '2:2', ['2:2']], [3, '2:6', ['2:6']], [29, '2:187', ['2:187:-7']], [48, '2:282', ['2:282:-6']],
  [49, '2:286', ['2:286:-6']], [1, '1:3', ['1:2', '1:3']], [20, '2:134', ['2:133:-15', '2:134']]
];
/** The card of a verse in «اختبار أي مدى»'s made round of one page: its index in the span's list. */
async function quizCard(p, pg, key) {
  await go(p, `quiz/?by=page&from=${pg}&to=${pg}`); await p.waitForSelector('#qs article.q');
  const sp = span(meta, 'page', pg, pg), i = verses(meta, sp.from, sp.to).findIndex(v => v.join(':') === key);
  assert.ok(i >= 0, key);
  for (let k = 0; k < 40 && !(await p.locator('#q-' + i).count()); k++) await p.locator('#qs [data-act="more"]').click();
  return p.locator('#q-' + i);
}
// «أكمل» is dealt at random, the unanswered first (QZ-22): where the scroll is measured the card must not be dealt last —
// at the page's end «الإجابة» can only come as high as the page goes. The page's other verses answered, it comes first
async function quizFirst(p, pg, key) {
  const sp = span(meta, 'page', pg, pg);
  await seed(p, { 'quiz:g': Object.fromEntries(verses(meta, sp.from, sp.to).map(v => [v.join(':'), 'ok']).filter(([k]) => k !== key)) });
  return quizCard(p, pg, key);
}
const examCard = async (p, qid) => {
  await go(p, 'exam/?id=baqarah-1'); await p.click('#tab-next');
  if (await p.locator('[data-sort="1"][aria-pressed="false"]').count()) await p.click('[data-sort="1"]');
  return p.locator('#q-' + qid.replace(/\//g, '_'));
};
const rnd = async (p, ids, key = 'random/') => { await seed(p, { 'random:current': set(ids) }); await go(p, key); await p.waitForSelector('#rq'); return p.locator('#rq'); };
const due = async (p, qid) => {
  const t = Date.now() - 5 * 864e5;
  await seed(p, {}, [{ id: 'old-1', t, updatedAt: t, dev: 'd', session: 's-old', tool: 'exam', src: 'quran', type: 'next', qid, g: 'bad', deleted: false, snap: { ask: 'a', prompt: 'p', answerRefs: ['2:188'], answer: 'x', unit: '' } }]);
  await go(p, 'random/?due=1'); await p.waitForSelector('#rq'); return p.locator('#rq');
};
const reveal = c => c.locator('[data-open], #reveal').first();
/** Until the page has stopped scrolling. */
const still = p => p.evaluate(() => new Promise(res => { let y = scrollY, k = 0; const t = () => { if (scrollY !== y) { y = scrollY; k = 0; } if (++k > 20) res(); else requestAnimationFrame(t); }; setTimeout(t, 100); }));
/** Where «الإجابة» and the first line of the answer stand, in shares of the screen. */
const answerAt = c => c.evaluate(el => { const h = el.querySelectorAll('.ans-h')[1].getBoundingClientRect(), l = el.querySelectorAll('.al .frag')[1].getClientRects()[0]; return { top: h.top / innerHeight, line: l.bottom / innerHeight }; });
const inSight = async (c, what) => { const a = await answerAt(c); assert.ok(a.top > 0.2 && a.top < 0.45 && a.line <= 1, `${what}: ${JSON.stringify(a)}`); return a; };

test('TST-158 a / QZ-23: «اختبار أي مدى» shows the clause; «…» only before a part of a verse', async () => {
  const p = await page();
  for (const [pg, key, refs] of SAMPLES) {
    const c = await quizCard(p, pg, key);
    assert.equal(await shown(c.locator('.prompt')), words(refs), key);
    assert.equal(await dots(c.locator('.prompt')), refs[0].split(':').length > 2, key + ' «…»');
  }
  assert.deepEqual(p.errors, []);
});

test('TST-158 b, c / QZ-23: the exam, the random exam and the review show the same words', async () => {
  const p = await page();
  assert.equal(await shown((await examCard(p, 'baqarah-1/next/02')).locator('.prompt')), words(['2:8']), 'written 2:8:-5 is shown whole');
  assert.equal(await shown(p.locator('#q-baqarah-1_next_03 .prompt')), words(['2:10:-6']), 'written 2:10:-6 unchanged');
  for (const [qid, refs] of [['q/2:187/next', ['2:187:-7']], ['q/2:2/next', ['2:2']], ['q/1:3/next', ['1:2', '1:3']], ['baqarah-1/next/02', ['2:8']], ['baqarah-1/next/03', ['2:10:-6']]]) {
    const c = await rnd(await page(), [qid]);
    assert.equal(await shown(c.locator('.prompt')), words(refs), 'random ' + qid);
  }
  assert.equal(await shown((await due(await page(), 'q/2:187/next')).locator('.prompt')), words(['2:187:-7']), 'review');
});

/** EX-44: reveal on a card; the asked verse whole under «الآية كاملة», then «الإجابة»; nothing above moves. */
async function checkReveal(p, c, asked, next, what, moves = false) {
  const btn = reveal(c); await btn.scrollIntoViewIfNeeded();
  // (the answer must fit under the button where the page is not to scroll; VIS-08 put the cards further apart)
  if (!moves) await c.evaluate(el => scrollBy(0, el.getBoundingClientRect().top - 200));
  const tops = () => c.evaluate(el => [el, el.querySelector('.qtop, .qtags'), el.querySelector('.prompt')].map(x => Math.round(x.getBoundingClientRect().top + scrollY)));
  const was = await tops(), at = await btn.evaluate(b => b.getBoundingClientRect().top + scrollY);
  const y = await p.evaluate(() => scrollY);
  await btn.click(); await c.locator('.ans').waitFor(); await still(p);
  if (moves) await inSight(c, what); else assert.equal(await p.evaluate(() => scrollY), y, what + ': the page does not scroll');
  assert.deepEqual(await tops(), was, what + ': nothing above moves');
  assert.deepEqual(await c.locator('.ans > .ans-h').allTextContents(), [S.exam.askedH, S.exam.answerH], what);
  assert.deepEqual(await c.locator('.ans > .ans-h, .ans > .al').evaluateAll(x => x.map(e => e.className)), ['ans-h', 'al', 'ans-h', 'al'], what);
  const lines = c.locator('.ans > .al');
  for (const [j, ref] of [[0, asked], [1, next]]) {
    assert.equal(await shown(lines.nth(j).locator('.tx')), words([ref]), `${what}: ${ref}`);
    assert.equal((await lines.nth(j).locator('.ref').textContent()).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim(), ref.split(':')[1], what + ': the number');
  }
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, what + ': no sideways scroll');
  assert.deepEqual(await c.evaluate(el => [...el.querySelectorAll('*')].filter(x => /auto|scroll/.test(getComputedStyle(x).overflowY) && x.scrollHeight > x.clientHeight).map(x => x.className)), [], what + ': the page scrolls, not the card');
  return { at };
}

test('TST-158 d, e / EX-44: every card that asks it reveals alike', async () => {
  let p = await page();
  const q = await quizFirst(p, 29, '2:187'), { at } = await checkReveal(p, q, '2:187', '2:188', 'quiz', true);
  assert.ok(Math.abs(await q.locator('.ans').evaluate(e => e.getBoundingClientRect().top + scrollY) - at) < 24, 'the answer begins where the button was');
  p = await page(); await checkReveal(p, await examCard(p, 'baqarah-1/next/02'), '2:8', '2:9', 'exam');
  p = await page(); await checkReveal(p, await rnd(p, ['q/2:187/next']), '2:187', '2:188', 'random', true);
  p = await page(); await checkReveal(p, await rnd(p, ['baqarah-1/next/02']), '2:8', '2:9', 'random, written');
  p = await page(); await checkReveal(p, await due(p, 'q/2:187/next'), '2:187', '2:188', 'review', true);
  p = await page(); const last = await quizFirst(p, 49, '2:286'); await checkReveal(p, last, '2:286', '3:1', 'last verse of a sura', true);
  assert.ok((await last.locator('.ans').textContent()).includes(S.exam.newSura(meta.suras[2].name)));
});

test('TST-158 e / EX-44: 2:282 revealed is taller than the screen; the grades are reached by scrolling the page', async () => {
  const p = await page(), c = await quizCard(p, 48, '2:282');
  await checkReveal(p, c, '2:282', '2:283', '2:282', true);
  assert.ok((await c.boundingBox()).height > 844);
  await c.locator('[data-v="ok"]').click();
  assert.equal(await c.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true');
});

test('TST-158 f / QZ-23: ids, grades and «سجلي» are as before', async () => {
  const p = await page(), c = await quizCard(p, 29, '2:187');
  await reveal(c).click(); await c.locator('[data-v="ok"]').click(); await p.waitForTimeout(500);
  assert.deepEqual(await kv(p, 'quiz:g'), { '2:187': 'ok' });
  const ev = await events(p);
  assert.equal(ev.length, 1); assert.equal(ev[0].qid, 'q/2:187/next'); assert.deepEqual(ev[0].snap.answerRefs, ['2:188']);
  assert.equal(squash(ev[0].snap.prompt), words(['2:187:-3']), 'the snapshot keeps the least words');

  // a profile written before
  const o = await page(), t = Date.now() - 5 * 864e5;
  await seed(o, { 'quiz:g': { '2:187': 'mid' }, 'exam:baqarah-1': { grades: { 'baqarah-1/next/02': 'bad' }, open: { 'baqarah-1/next/02': true }, round: 'next', updatedAt: t } },
    [{ id: 'old-2', t, updatedAt: t, dev: 'd', session: 's-old', tool: 'exam', src: 'quran', type: 'next', qid: 'q/2:187/next', g: 'mid', deleted: false, snap: { ask: 'سؤال', prompt: 'OLD-PROMPT', answerRefs: ['2:188'], answer: 'OLD-ANSWER', unit: '' } }]);
  const card = await quizCard(o, 29, '2:187');
  await card.locator('[data-up]').click(); // EX-46: a graded card is drawn folded
  assert.equal(await card.locator('[data-v="mid"]').getAttribute('aria-pressed'), 'true');
  const e = await examCard(o, 'baqarah-1/next/02');
  assert.equal(await e.locator('.ans').count(), 0, 'EX-46: folded');
  await e.locator('[data-up]').click();
  assert.equal(await e.locator('[data-v="bad"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await e.locator('.ans > .ans-h').count(), 2, 'the card left open is open, with both verses');
  await go(o, 'history/');
  assert.match(await o.locator('body').innerText(), /OLD-PROMPT[\s\S]*OLD-ANSWER/);
});

test('TST-158 / NFR-A11Y-01: axe on a revealed card, light and dark', { skip: !axeSource && 'axe-core not installed' }, async () => {
  for (const scheme of ['light', 'dark']) {
    const p = await page(scheme), c = await quizCard(p, 29, '2:187');
    await reveal(c).click(); await c.locator('.ans').waitFor(); await p.waitForTimeout(300);
    await p.evaluate(axeSource);
    const v = await p.evaluate(async () => (await window.axe.run(document)).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id));
    assert.deepEqual(v, [], scheme);
  }
});

// The reader's finger is on «اكشف الإجابة»: a short verse moves nothing; a long one takes the page down to «الإجابة»;
// «أخفِ» gives the card and its place back.
test('TST-158 e / EX-44: «أخفِ» restores the card and its place, after a reveal that moved the page and one that did not', async () => {
  for (const [what, open, moves] of [['random', p => rnd(p, ['q/2:187/next']), true], ['review', p => due(p, 'q/2:187/next'), true], ['exam', p => examCard(p, 'baqarah-1/next/02'), false]]) {
    const p = await page(), c = await open(p);
    await reveal(c).scrollIntoViewIfNeeded(); if (!moves) await c.evaluate(el => scrollBy(0, el.getBoundingClientRect().top - 200)); await p.waitForTimeout(400);
    const was = await c.innerHTML(), y = await p.evaluate(() => scrollY);
    await reveal(c).click(); await c.locator('.ans').waitFor(); await still(p);
    assert.equal(await p.evaluate(() => scrollY) > y, moves, what + ': the page moves only for a long verse');
    await tap(c); await c.locator('.ans').waitFor({ state: 'detached' }); await still(p);
    assert.equal(await c.innerHTML(), was, what + ': «أخفِ» restores');
    assert.equal(await p.evaluate(() => scrollY), y, what + ': «أخفِ» gives the place back');
  }
});

// the exams' written questions ask neither 2:282 nor 2:187: their longest asked verse here is 2:26
const LONG = [
  ['quiz 2:282', p => quizCard(p, 48, '2:282')], ['quiz 2:187', p => quizFirst(p, 29, '2:187')], ['exam 2:26', p => examCard(p, 'baqarah-1/next/07')],
  ['random 2:282', p => rnd(p, ['q/2:282/next'])], ['random 2:187', p => rnd(p, ['q/2:187/next'])],
  ['review 2:282', p => due(p, 'q/2:282/next')], ['review 2:187', p => due(p, 'q/2:187/next')]
];
/** The button under the finger near the foot of the screen, then the tap (by the DOM: nothing else scrolls). */
async function tapLow(p, c) {
  await reveal(c).evaluate(b => scrollBy(0, b.getBoundingClientRect().bottom - (innerHeight - 20))); await p.waitForTimeout(200);
  const top = await c.evaluate(e => e.getBoundingClientRect().top);
  await tap(c); await c.locator('.ans').waitFor();
  return top;
}

test('TST-158 / EX-44: a long verse — the page goes down until «الإجابة» shows; the same place with reduced motion; «أخفِ» returns', async () => {
  for (const [what, open] of LONG) {
    const ends = [];
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const p = await page(); await p.emulateMedia({ reducedMotion });
      const c = await open(p), top = await tapLow(p, c);
      const at = reducedMotion === 'reduce' ? await answerAt(c) : null; // at once
      await still(p); ends.push(await inSight(c, what));
      if (at) assert.ok(Math.abs(at.top - ends.at(-1).top) < 0.005, what + ': without motion');
      if (await c.locator('[data-open], #reveal').count()) { // «اختبار أي مدى» has no «أخفِ»
        await tap(c); await c.locator('.ans').waitFor({ state: 'detached' }); await still(p);
        assert.ok(Math.abs(await topOf(c) - top) < 2, `${what}: back, ${await topOf(c)} was ${top}`);
      }
      assert.deepEqual(p.errors, [], what);
    }
    assert.ok(Math.abs(ends[0].top - ends[1].top) < 0.005, what + ': the same end ' + JSON.stringify(ends));
  }
});

test('TST-158 / EX-44: «أخفِ» while the page is still going to the answer gives the card its place back', async () => {
  for (const ms of [40, 120, 300]) {
    const p = await page(), c = await rnd(p, ['q/2:282/next']), b = c.locator('#reveal');
    await b.evaluate(b => scrollBy(0, b.getBoundingClientRect().bottom - (innerHeight - 20))); await p.waitForTimeout(200);
    const top = await topOf(c);
    await b.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(ms); await p.keyboard.press('Enter'); // mid-way
    await c.locator('.ans').waitFor({ state: 'detached' }); await still(p);
    assert.ok(Math.abs(await topOf(c) - top) < 2, `after ${ms} ms: ${await topOf(c)} was ${top}`);
  }
});

test('TST-158 / EX-44: a card found open at load does not scroll', async () => {
  // (QZ-24, EX-46: a graded card is folded at load; a revealed one not yet graded is found open)
  const q = await page(); const c = await quizCard(q, 48, '2:282'); await reveal(c).click(); await c.locator('.ans').waitFor(); await q.waitForTimeout(400);
  await q.evaluate(() => scrollTo(0, 0)); await q.reload(); await settle(q); await q.locator('#qs article.q .ans').waitFor(); await still(q);
  assert.equal(await q.evaluate(() => scrollY), 0, 'quiz');
  const e = await page(); await seed(e, { 'exam:baqarah-1': { grades: {}, open: { 'baqarah-1/next/07': true }, round: 'next', updatedAt: Date.now() } });
  await go(e, 'exam/?id=baqarah-1'); await e.locator('#q-baqarah-1_next_07 .ans').waitFor(); await still(e);
  assert.equal(await e.evaluate(() => scrollY), 0, 'exam');
});

// a build with a speech model announced and a stand-in worker that "hears" the words it was asked to check
// (as tests/e2e/quiz-voice.test.mjs)
const WORKER = `self.onmessage = ({ data: m }) => {
  if (m.type === 'load') self.postMessage({ type: 'ready' });
  if (m.type === 'start') self.W = m.words;
  if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: self.W.map(w => w.replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g, '').replace(/\\u0671/g, '\\u0627')).join(' '), ms: 5 });
};`;

// a copy of the build with that worker, answering after `ms`
async function withSpeech(ms, fn) {
  const REC = DIST.replace(/\/?$/, '-rec-clause');
  fs.rmSync(REC, { recursive: true, force: true }); fs.cpSync(DIST, REC, { recursive: true });
  fs.writeFileSync(path.join(REC, 'data/asr.json'), JSON.stringify({ model: 'test', bytes: 1000 }));
  fs.writeFileSync(path.join(REC, 'assets/js/rec/worker.js'), ms ? WORKER.replace("if (m.type === 'end') ", `if (m.type === 'end') setTimeout(() => `).replace("ms: 5 });", `ms: 5 }), ${ms});`) : WORKER);
  const s2 = createServer(REC); await new Promise(r => s2.listen(0, r));
  const main = BASE; BASE = `http://localhost:${s2.address().port}/`;
  try { await fn(); } finally { BASE = main; s2.close(); fs.rmSync(REC, { recursive: true, force: true }); }
}
const record = async (p, c) => {
  await c.locator('[data-rec]').click(); await c.locator('[data-rec].on').waitFor();
  await p.waitForTimeout(1200);
  await c.locator('[data-rec]').click();
};
const marked = (p, c) => c.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 }).then(() => p.waitForTimeout(900));
const speaking = async go2 => { const p = await page(); await p.context().grantPermissions(['microphone']); return [p, await go2(p)]; };

test('TST-158 / EX-44: after a recitation the word marks are on the screen', () => withSpeech(0, async () => {
  for (const [what, go2] of [['quiz', p => quizCard(p, 29, '2:187')], ['random', p => rnd(p, ['q/2:187/next'])], ['exam', p => examCard(p, 'baqarah-1/next/02')]]) {
    const [p, c] = await speaking(go2);
    await record(p, c); await marked(p, c);
    const r = await c.locator('.rec-w').first().evaluate(e => { const b = e.getBoundingClientRect(); return [b.top, b.bottom, innerHeight]; });
    assert.ok(r[0] >= 0 && r[1] <= r[2] + 1, `${what}: the marks are on the screen ${JSON.stringify(r)}`);
    assert.deepEqual(p.errors, [], what);
  }
}));

// «أخفِ» and «اكشف» by the DOM: the test's own scrolling must not come into what is measured
const tap = c => c.locator('[data-open], #reveal').first().evaluate(b => b.click());
const topOf = c => c.evaluate(e => e.getBoundingClientRect().top);
const place = (c, y) => c.evaluate((e, y) => scrollBy(0, e.getBoundingClientRect().top - y), y);

test('TST-158 / EX-44: reciting a long verse scrolls once, to the marks', () => withSpeech(0, async () => {
  const [p, c] = await speaking(p => quizCard(p, 48, '2:282'));
  await c.locator('[data-rec]').click(); await c.locator('[data-rec].on').waitFor();
  await p.waitForTimeout(1200); await still(p);
  await p.evaluate(() => {
    window.moved = [];
    const by = window.scrollBy.bind(window), into = Element.prototype.scrollIntoView;
    window.scrollBy = (...a) => { window.moved.push('by'); by(...a); };
    Element.prototype.scrollIntoView = function (o) { window.moved.push(this.className.split(' ')[0]); into.call(this, o); };
  });
  await c.locator('[data-rec]').evaluate(b => b.click()); await marked(p, c); await still(p);
  assert.deepEqual(await p.evaluate(() => window.moved), ['rw'], 'the marks rule alone');
  const r = await c.locator('.rec-w').first().evaluate(e => { const b = e.getBoundingClientRect(); return [b.bottom, innerHeight]; });
  assert.ok(r[0] > 0 && r[0] <= r[1] + 1, 'the end of the marks is on the screen ' + JSON.stringify(r));
}));

test('TST-158 / EX-44: a place remembered is used once — a card opened by reciting is not thrown back to it', () => withSpeech(0, async () => {
  const [p, c] = await speaking(p => examCard(p, 'baqarah-1/next/02'));
  await place(c, 220); await tap(c); await tap(c);
  await place(c, 20); await record(p, c); await marked(p, c);
  assert.equal(await c.locator('.ans').count(), 1, 'opened by the grade');
  await place(c, 10); await p.waitForTimeout(100);
  await tap(c); await p.waitForTimeout(300);
  assert.ok(Math.abs(await topOf(c) - 10) < 2, `the page stays with the card: ${await topOf(c)}`);
}));

test('TST-158 / EX-44: a reader who scrolled away while the recitation was checked is not pulled back', () => withSpeech(1500, async () => {
  const [p, c] = await speaking(p => examCard(p, 'baqarah-1/next/02'));
  await record(p, c);
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const y = await p.evaluate(() => scrollY);
  assert.ok((await c.locator('[data-rec]').boundingBox()).y < 0, 'the card is left');
  await marked(p, c);
  assert.equal(await p.evaluate(() => scrollY), y, 'the page does not move');
}));

test('TST-158 / EX-44: «أخفِ» keeps the card in place after an earlier card was opened', async () => {
  const p = await page(), c = await examCard(p, 'baqarah-1/next/03'), first = p.locator('#q-baqarah-1_next_01');
  await place(c, 200); const t = await topOf(c);
  await tap(c); await tap(first); await first.locator('.ans').waitFor();
  await place(c, t);
  await tap(c); await p.waitForTimeout(300);
  assert.equal(await c.locator('.ans').count(), 0);
  assert.ok(Math.abs(await topOf(c) - t) < 2, `${await topOf(c)} was ${t}`);
});

test('TST-158 / QZ-04: «أول سورة …» when the answer begins the next sura, on every card', async () => {
  for (const [qid, sura] of [['q/113:5/next', 114], ['q/2:286/next', 3]]) {
    const c = await rnd(await page(), [qid]);
    await reveal(c).click(); await c.locator('.ans').waitFor();
    assert.ok((await c.locator('.ans').textContent()).includes(S.exam.newSura(meta.suras[sura - 1].name)), 'random ' + qid);
  }
  const p = await page(), c = await rnd(p, ['q/2:187/next']);
  await reveal(c).click(); await c.locator('.ans').waitFor();
  assert.equal(await c.locator('.ans > .muted').count(), 0, 'not inside a sura');
});
