// QZ-13: the voice check (REC-01…08) and the answer in the reciter's voice (EX-11) on «اختبار أي مدى» (quiz/), as on the exam page.
// Needs dist/ (npm run build). Three sites are served:
//   BASE  = dist/ itself: no speech model, no recitation audio
//   BASER = a copy of dist/ with a speech model announced and a stand-in speech worker (as tests/e2e/recite.test.mjs)
//   BASEA = the media fixture (tests/lib/media-fixture.mjs: synthetic tones for 1:1–7 and 2:1–25) with the same stand-in model
// The stand-in worker "hears" exactly the words the page asks for (optionally with one word replaced), so what is expected
// is always computed in Node from the Tanzil files and the exam data; no Quran text is typed here.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite, VERSE, LEAD, PAUSE } from '../lib/media-fixture.mjs';
import { SREC, SANS } from '../../site/assets/js/core/strings.rec.ar.js';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { QZ } from '../../site/assets/js/core/strings.quiz.ar.js';
import { span, verses, ord } from '../../site/assets/js/core/span-logic.js';
import { answerNumbers, normalizeExam } from '../../site/assets/js/core/content.js';
import { refText } from '../../site/assets/js/core/render.js';
import { tokens, isMarkToken } from '../../site/assets/js/core/refs.js';
import { gradeOf } from '../../site/assets/js/core/recite.js';
import { n } from '../../site/assets/js/core/fmt.js';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'), REC = process.env.KH_DIST ? DIST.replace(/\/?$/, '-rec-quiz') : path.join(ROOT, 'dist-rec-quiz');   // KH_DIST: a scratch build, its copy beside it
let browser, srv, srvR, srvA, site, BASE, BASER, BASEA; const open = new Set();

const plain = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا');
// the stand-in speech worker: "hears" the words it was asked to check; `wrongAt` >= 0 puts in place of that word the first word
// of `pool` that is not the expected one
const workerSrc = (wrongAt = -1, pool = []) => `self.onmessage = ({ data: m }) => {
  if (m.type === 'load') self.postMessage({ type: 'ready' });
  if (m.type === 'start') self.W = m.words;
  if (m.type === 'end') {
    const plain = w => w.replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g, '').replace(/ٱ/g, 'ا');
    const t = self.W.map(plain); if (${wrongAt} >= 0) t[${wrongAt}] = ${JSON.stringify(pool)}.find(w => w !== t[${wrongAt}]);
    self.postMessage({ type: 'heard', id: m.id, text: t.join(' '), ms: 5 });
  }
};`;
const WORKER = 'assets/js/rec/worker.js';

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  // a copy of the build with a speech model announced and a stand-in worker
  fs.rmSync(REC, { recursive: true, force: true }); fs.cpSync(DIST, REC, { recursive: true });
  fs.writeFileSync(path.join(REC, 'data/asr.json'), JSON.stringify({ model: 'test', bytes: 1000 }));
  fs.writeFileSync(path.join(REC, WORKER), workerSrc());
  srvR = createServer(REC); await new Promise(r => srvR.listen(0, r)); BASER = `http://localhost:${srvR.address().port}/`;
  // the media fixture (recitation audio) with the same speech model
  site = makeSite();
  fs.writeFileSync(path.join(site.dir, 'data/asr.json'), JSON.stringify({ model: 'test', bytes: 1000 }));
  fs.writeFileSync(path.join(site.dir, WORKER), workerSrc());
  srvA = createServer(site.dir); await new Promise(r => srvA.listen(0, r)); BASEA = `http://localhost:${srvA.address().port}/`;
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); srvR?.close(); srvA?.close(); site?.cleanup(); fs.rmSync(REC, { recursive: true, force: true }); });

// ---- what is expected, computed from the data files
const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', p), 'utf8'));
const meta = json('data/quran/meta.json'), K = json('data/quran/next-prompts.json').k, rt = json('data/round-types.json'), index = json('data/exams/index.json');
const WRITTEN = ['pages', 'topic-end', 'repeated-word', 'lookalikes', 'mid-verse', 'chain'];
const EX = index.exams.filter(e => e.kind === 'quran' && e.status === 'published' && e.sura && e.file).map(e => ({ e, ex: normalizeExam(json('data/exams/' + e.file), rt, e) }));
const suraText = s => json('data/quran/' + String(s).padStart(3, '0') + '.json').ayat;
const corpus = { verse: (s, a) => suraText(s)[a - 1], bayt: () => undefined, review: () => undefined, chapters: [] };
const vk = v => v[0] + ':' + v[1];
const nextOf = ([s, a]) => (a < meta.suras[s - 1].ayas ? [s, a + 1] : s < 114 ? [s + 1, 1] : null);
const listOf = (kind, a, b) => { const c = span(meta, kind, a, b); return verses(meta, c.from, c.to); };
/** The words a question is recited with: as rec-card.js `words` (Tanzil text, no pause signs), or null when the answer is not text. */
function qWords(q) {
  const refs = it => (it.chain ? it.chain.flatMap(refs) : it.ref ? [it.ref] : it.refs || null);
  const all = (q.answer || []).map(refs); if (!all.length || all.some(x => !x || x.some(r => r == null || /^t:/.test(r)))) return null;
  return all.flat().flatMap(r => tokens(refText(r, corpus)).filter(t => !isMarkToken(t)));
}
/** The written questions of the exams that the span holds, per round, in the page's order (as loadWritten in quiz.js). */
function writtenOf(kind, a, b, round) {
  const c = span(meta, kind, a, b), A = ord(meta, ...c.from), Z = ord(meta, ...c.to), out = [];
  for (const { e, ex } of EX) {
    const [lo, hi] = e.range; if (ord(meta, e.sura, hi) < A || ord(meta, e.sura, lo) > Z) continue;
    for (const q of ex.questions) {
      if (q.type !== round) continue;
      const v = answerNumbers(q), at = v.find(x => x >= lo && x <= hi) ?? (v[0] < lo ? lo : hi), o = ord(meta, e.sura, at);
      if (o >= A && o <= Z) out.push({ ...q, exam: e.id });
    }
  }
  return out;
}
/** Words of 114:1, to put in the place of a word recited wrong. */
const POOL = tokens(refText('114:1', corpus)).filter(t => !isMarkToken(t)).map(plain);
const cycle = { o: 'n', n: 'w', w: 'm', m: 'o' };

// ---- page helpers
const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
async function kvWait(p, key, ok, ms = 5000) { const t = Date.now(); let v; do { v = await kv(p, key); if (v && ok(v)) return v; await p.waitForTimeout(100); } while (Date.now() - t < ms); assert.fail(`the saved state «${key}» never became right: ${JSON.stringify(v)?.slice(0, 300)}`); }
async function page(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'], ...opts }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const openQuiz = async (p, base, q = '') => { await p.goto(base + 'quiz/' + (q ? '?' + q : '')); await settle(p); await p.waitForSelector('#qs article.q'); };
const marksOf = loc => loc.locator('.rec-w .rw').evaluateAll(x => x.map(e => e.className.split(' ')[1]).join(''));
/** Record (the fake microphone) and stop: the check is done when the word buttons are there. */
async function recite(p, card) {
  await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor();
  await p.waitForTimeout(1200);
  await card.locator('[data-rec]').click();
  await card.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 });
}
async function withWorker(dir, src, fn) {
  const W = path.join(dir, WORKER), keep = fs.readFileSync(W, 'utf8');
  fs.writeFileSync(W, src);
  try { await fn(); } finally { fs.writeFileSync(W, keep); }
}
/** The first «أكمل» card of the page: its index in the span's list. */
// (The deck is shuffled: `ok(i)` picks the first card it fits — QZ-13 c needs a next verse of three words or more;
// on CI the first card was a short one on 4 runs of 5, 2026-12-12/13.)
const firstCard = async (p, ok = () => true) => {
  const cards = p.locator('#qs article[id^="q-"]'); await cards.first().waitFor();
  const N = await cards.count();
  for (let k = 0; k < N; k++) { const card = cards.nth(k), i = +(await card.getAttribute('id')).slice(2); if (ok(i)) return { card, i }; }
  assert.fail('no card fits');
};
const exId = id => id.replace(/\//g, '_');

// ---- 1. «أكمل بعد الآية»

test('QZ-13 a: with a speech model every «أكمل» card has the microphone before the answer is shown', async () => {
  const { p } = await page();
  await openQuiz(p, BASER);
  const list = listOf('rub', 1, 1), cards = p.locator('#qs article[id^="q-"]'), N = await cards.count();
  assert.ok(N > 1, 'several cards');
  for (let k = 0; k < N; k++) {
    const c = cards.nth(k), i = +(await c.getAttribute('id')).slice(2), want = `q/${vk(list[i])}/next`;
    assert.equal(await c.locator('[data-rec]').count(), 1, `card ${i}: one microphone`);
    assert.equal(await c.locator('[data-rec]').getAttribute('data-rec'), want);
    assert.equal(await c.locator('.ans').count(), 0, 'the answer is not shown yet');
    assert.equal(await c.locator('[data-open]').count(), 1, 'the reveal button is there');
    assert.match(await c.locator('[data-rec]').textContent(), new RegExp(SREC.go));
  }
  assert.deepEqual(p.errors, []);
});

test('QZ-13 b: reciting the next verse right marks every word right, shows the answer, grades ok, and all is kept after a reload', async () => {
  const { p } = await page();
  await openQuiz(p, BASER);
  const list = listOf('rub', 1, 1), { card, i } = await firstCard(p), v = list[i], id = `q/${vk(v)}/next`;
  const words = qWords({ answer: [{ ref: vk(nextOf(v)) }] });
  await recite(p, card);
  assert.equal(await marksOf(card), 'o'.repeat(words.length), 'every word right');
  assert.deepEqual((await card.locator('.rec-w .rw').allTextContents()).map(sourceOf(DIST)), words, 'the words are the next verse');
  assert.equal(await card.locator('.ans').count(), 1, 'the answer is revealed');
  assert.equal(await card.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true');
  assert.match(await card.getAttribute('class'), /\br-ok\b/);
  assert.equal((await kvWait(p, 'quiz:g', g => g[vk(v)] === 'ok'))[vk(v)], 'ok');
  assert.equal((await kvWait(p, 'quiz', s => s.rec?.[id]?.s)).rec[id].s, 'o'.repeat(words.length), 'the marks are kept in the page state');
  await p.reload(); await settle(p);
  const c2 = p.locator('#q-' + i);
  await c2.locator('[data-up]').click(); // EX-46: a graded card is drawn folded
  assert.equal(await marksOf(c2), 'o'.repeat(words.length), 'the marks survive a reload');
  assert.equal(await c2.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true');
  assert.match(await c2.locator('[data-rec]').textContent(), new RegExp(SREC.again));
  assert.deepEqual(p.errors, []);
});

test('QZ-13 c: a word recited wrong is marked, the grade is not ok, a tap on the word changes its mark and the grade follows', async () => {
  const list = listOf('rub', 1, 1);
  await withWorker(REC, workerSrc(1, POOL), async () => {
    const { p } = await page();
    await openQuiz(p, BASER);
    // three words or more, and the word put in place of the second must not read like it (2:11 and 2:13 «قيل» ≈ «قل»
    // of 114:1, letters of length not counted: graded right — CI 2026-12-20)
    const sk = w => w.replace(/[اويى]/g, '');
    const long = i => { const w = qWords({ answer: [{ ref: vk(nextOf(list[i])) }] }); if (w.length < 3) return false; const t = plain(w[1]); return sk(t) !== sk(POOL.find(x => x !== t)); };
    const { card: c, i } = await firstCard(p, long), v = list[i], id = `q/${vk(v)}/next`;
    const words = qWords({ answer: [{ ref: vk(nextOf(v)) }] }); assert.ok(words.length >= 3);
    await recite(p, c);
    let marks = await marksOf(c);
    assert.equal(marks.length, words.length);
    assert.ok(marks.includes('w'), 'a word is marked wrong: ' + marks);
    assert.notEqual(marks[1], 'o');
    assert.equal(await c.locator('.ans').count(), 1, 'the answer is shown');
    let want = gradeOf(marks); assert.notEqual(want, 'ok', 'not graded ok: ' + marks);
    assert.equal(await c.locator(`[data-v="${want}"]`).getAttribute('aria-pressed'), 'true');
    assert.equal(await c.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'false');
    assert.equal((await kvWait(p, 'quiz:g', g => g[vk(v)] === want))[vk(v)], want);
    // tap the marked word until all is right: each tap moves its mark on (o → n → w → m → o) and the grade follows the rule
    for (let guard = 0; guard < 8 && /[^o]/.test(marks); guard++) {
      const at = [...marks].findIndex(x => x !== 'o'); const next = marks.slice(0, at) + cycle[marks[at]] + marks.slice(at + 1);
      await p.locator(`#q-${i} [data-rw="${at}"]`).click();
      marks = await marksOf(p.locator('#q-' + i)); assert.equal(marks, next, 'a tap moves the mark on');
      want = gradeOf(marks);
      assert.equal(await p.locator(`#q-${i} [data-v="${want}"]`).getAttribute('aria-pressed'), 'true', `grade follows the marks ${marks}`);
      assert.equal((await kvWait(p, 'quiz:g', g => g[vk(v)] === want))[vk(v)], want);
      assert.equal((await kvWait(p, 'quiz', s => s.rec?.[id]?.s === marks)).rec[id].s, marks, 'the marks are kept');
    }
    assert.equal(marks, 'o'.repeat(words.length)); assert.equal(want, 'ok');
    assert.match(await p.locator('#q-' + i).getAttribute('class'), /\br-ok\b/);
    assert.deepEqual(p.errors, []);
  });
});

// QZ-22: the rounds come shuffled; a test that finds a card by its place in the exams' own order chooses «بالترتيب» first
const inOrder = async p => { if (await p.locator('[data-sort="1"][aria-pressed="false"]').count()) { await p.click('[data-sort="1"]'); await p.waitForTimeout(150); } };
test('REC-28: a part not heard on a card of this page: the same marks and line, no grade (NFR-FEEL-11)', async () => {
  await withWorker(REC, `self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') self.W = m.words;
    if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: self.W.slice(1).map(w => w.replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g, '').replace(/ٱ/g, 'ا')).join(' '), lost: [0], ms: 5 });
  };`, async () => {
    const { p } = await page();
    await openQuiz(p, BASER);
    const { card } = await firstCard(p);
    await recite(p, card);
    assert.match(await marksOf(card), /^uo*$/);
    assert.match(await card.locator('.rec-w .rw.u').getAttribute('aria-label'), new RegExp(SREC.legend[4] + '$'));
    assert.equal(await card.locator('[role="alert"]').textContent(), SREC.lost(n(1)));
    assert.equal(await card.locator('[data-v][aria-pressed="true"]').count(), 0, 'no grade');
    assert.equal(await card.locator('.rec-key .rw').count(), 5);
    assert.deepEqual(p.errors, []);
  });
});

// ---- 2. written questions

test('QZ-13 d: a written question whose answer is text has the microphone; a right recitation grades it in the exam\'s own state, and the exam page shows it', async () => {
  const { p } = await page();
  await openQuiz(p, BASER, 'by=rub&from=1&to=1');
  const qs = writtenOf('rub', 1, 1, 'topic-end'); assert.ok(qs.length > 0, 'the span holds «topic-end» questions');
  const q = qs[0], words = qWords(q); assert.ok(words, 'its answer is text');
  await p.click('#tab-topic-end'); await inOrder(p);
  const card = p.locator('#w-0');
  assert.equal(await card.locator('[data-rec]').getAttribute('data-rec'), q.id);
  await recite(p, card);
  assert.equal(await marksOf(card), 'o'.repeat(words.length));
  assert.equal(await card.locator('[data-wg][data-v="ok"]').getAttribute('aria-pressed'), 'true');
  assert.match(await card.getAttribute('class'), /\br-ok\b/);
  assert.equal(await card.locator('.ans').count(), 1, 'the answer is shown');
  const st = await kvWait(p, 'exam:' + q.exam, s => s.grades?.[q.id] === 'ok' && s.rec?.[q.id]?.s);
  assert.equal(st.grades[q.id], 'ok'); assert.equal(st.rec[q.id].s, 'o'.repeat(words.length));
  assert.equal(((await kv(p, 'quiz')) || {}).rec?.[q.id], undefined, 'not kept twice: the exam state owns it');
  // the exam page shows the same question graded, with its marks
  await p.goto(BASER + 'exam/?id=' + q.exam); await settle(p); await p.click('#tab-topic-end'); await inOrder(p);
  const e = p.locator('#q-' + exId(q.id));
  await e.locator('[data-up]').click(); // EX-46: folded, being graded
  assert.equal(await e.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true', 'graded on the exam page');
  assert.equal(await marksOf(e), 'o'.repeat(words.length), 'its marks on the exam page');
  assert.deepEqual(p.errors, []);
});

test('QZ-13 e: a written question recited wrong: the grade follows the marks and a tap on a word, in the exam\'s state', async () => {
  const { p } = await page();
  await openQuiz(p, BASER, 'by=rub&from=1&to=1');
  const q = writtenOf('rub', 1, 1, 'topic-end')[0], words = qWords(q); assert.ok(words.length >= 3);
  await withWorker(REC, workerSrc(1, POOL), async () => {
    await p.reload(); await settle(p); await p.click('#tab-topic-end'); await inOrder(p);
    const card = p.locator('#w-0'); await recite(p, card);
    let marks = await marksOf(card); assert.ok(marks.includes('w'), 'a word is wrong: ' + marks);
    let want = gradeOf(marks); assert.notEqual(want, 'ok');
    await kvWait(p, 'exam:' + q.exam, s => s.grades?.[q.id] === want);
    for (let guard = 0; guard < 8 && /[^o]/.test(marks); guard++) {
      const at = [...marks].findIndex(x => x !== 'o'); await p.locator(`#w-0 [data-rw="${at}"]`).click();
      marks = await marksOf(p.locator('#w-0')); want = gradeOf(marks);
      assert.equal(await p.locator(`#w-0 [data-wg][data-v="${want}"]`).getAttribute('aria-pressed'), 'true', 'grade follows ' + marks);
      const st = await kvWait(p, 'exam:' + q.exam, s => s.grades?.[q.id] === want && s.rec?.[q.id]?.s === marks);
      assert.equal(st.rec[q.id].s, marks);
    }
    assert.equal(want, 'ok');
    assert.deepEqual(p.errors, []);
  });
});

test('QZ-13 f: in every written round the microphone is there exactly where the answer is Quran text', async () => {
  const { p } = await page();
  await openQuiz(p, BASER, 'by=rub&from=1&to=1');
  let none = 0, some = 0;
  for (const r of WRITTEN) {
    const qs = writtenOf('rub', 1, 1, r); if (!qs.length) { assert.equal(await p.locator('#tab-' + r).count(), 0, r + ': no tab for no question'); continue; }
    await p.click('#tab-' + r); await inOrder(p);
    const got = await p.$$eval('#qs article.q', cs => cs.map(c => c.querySelector('[data-rec]')?.dataset.rec ?? null));
    const want = qs.map(q => (qWords(q) ? q.id : null));
    assert.deepEqual(got, want, r); none += want.filter(x => !x).length; some += want.filter(Boolean).length;
  }
  assert.ok(some > 0); console.log(`# written cards with a microphone: ${some}, without (answer is not text): ${none}`);
  assert.deepEqual(p.errors, []);
});

// ---- 3. cancelling

test('QZ-13 g: changing the round, the unit or the span while recording cancels it; the microphone can be used again', async () => {
  const { p } = await page();
  await openQuiz(p, BASER);
  const idle = async what => {
    await p.waitForTimeout(400);
    assert.equal(await p.locator('.mic.on').count(), 0, what + ': no microphone left on');
    assert.equal(await p.locator('#recMsg').count(), 0, what + ': no «listening» message left');
  };
  const start = async () => { const c = p.locator('#qs article[id^="q-"]').first(); await c.locator('[data-rec]').click(); await c.locator('[data-rec].on').waitFor(); await p.waitForTimeout(500); };
  await start(); await p.click('#tab-topic-end'); await inOrder(p); await idle('round changed');
  await p.click('#tab-next'); await start(); await p.selectOption('#qzA', '2'); await idle('span changed (from)');
  await p.waitForSelector('#qs article[id^="q-"]'); await start(); await p.click('[data-kind="page"]'); await idle('unit changed');
  // the tab is clicked at once, before the microphone has opened
  await p.waitForSelector('#qs article[id^="q-"]'); const c0 = p.locator('#qs article[id^="q-"]').first();
  await c0.locator('[data-rec]').click(); await p.click('#tab-which'); await p.waitForTimeout(1500); await idle('round changed at once');
  await p.click('#tab-next');
  // and it can be used again
  const { card } = await firstCard(p);
  await recite(p, card);
  assert.ok(/^[onwm]+$/.test(await marksOf(card)), 'a check is done after the cancelled ones');
  assert.deepEqual(p.errors, []);
});

// ---- 4. no speech model

test('QZ-13 h: without a speech model there is no microphone anywhere on the page', async () => {
  const { p } = await page();
  await openQuiz(p, BASE);
  assert.equal(await p.locator('[data-rec]').count(), 0); assert.equal(await p.locator('.rec').count(), 0);
  await p.locator('#qs [data-open]').first().click();
  assert.equal(await p.locator('#qs .ans').count(), 1, 'a card is revealed');
  assert.equal(await p.locator('[data-rec]').count(), 0, 'not after the reveal');
  await p.goto(BASE + 'quiz/?by=rub&from=1&to=1'); await settle(p);
  for (const r of WRITTEN.filter(r => writtenOf('rub', 1, 1, r).length)) {
    await p.click('#tab-' + r); assert.equal(await p.locator('[data-rec]').count(), 0, r);
    await p.locator('#qs [data-wopen]').first().click(); assert.equal(await p.locator('[data-rec]').count(), 0, r + ' revealed');
  }
  assert.deepEqual(p.errors, []);
});

// ---- 5. the answer in the reciter's voice

const seqKeys = [...Array.from({ length: 7 }, (_, a) => `1:${a + 1}`), 'bas2', ...Array.from({ length: 5 }, (_, a) => `2:${a + 1}`)];
/** Where verse 2:a starts in its fixture part (f1: 1:1–7, basmala, 2:1–5; f2: 2:6–25). */
const startOf = a => LEAD + VERSE * (a <= 5 ? seqKeys.indexOf('2:' + a) : a - 6);
const playingNow = p => p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.currentTime > 0; }, null, { timeout: 15000 });
const paused = p => p.waitForFunction(() => { const a = document.querySelector('audio'); return !a || a.paused; }, null, { timeout: 5000 });

test('QZ-13 i: after the reveal the answer can be heard in the reciter\'s voice: start, stop, and a round change stops it', async () => {
  const { p } = await page();
  await openQuiz(p, BASEA);
  const list = listOf('rub', 1, 1);
  // a card whose next verse is recorded in the fixture (2:2…2:25)
  let found = null;
  for (let t = 0; t < 4 && !found; t++) {
    for (const c of await p.locator('#qs article[id^="q-"]').all()) { const i = +(await c.getAttribute('id')).slice(2); if (list[i][0] === 2 && list[i][1] <= 24) { found = i; break; } /* a verse of al-Baqarah: the first rub' begins with the Fatiha, whose times `startOf` does not give */ }
    if (found == null && await p.locator('[data-act="more"]').count()) { await p.click('[data-act="more"]'); await p.waitForTimeout(200); }
  }
  assert.notEqual(found, null, 'a card with a recorded answer');
  const v = list[found], nx = nextOf(v), id = `q/${vk(v)}/next`, card = p.locator('#q-' + found);
  assert.equal(await card.locator('[data-ans]').count(), 0, 'not before the reveal');
  await card.locator('[data-open]').click();
  const btn = p.locator(`[data-ans="${id}"]`);
  assert.equal(await btn.count(), 1); assert.equal(await btn.getAttribute('aria-pressed'), 'false'); assert.equal((await btn.textContent()).trim(), SANS.listen);
  await btn.click(); await playingNow(p); await p.waitForTimeout(600);
  const s = startOf(nx[1]), t = await p.evaluate(() => document.querySelector('audio').currentTime);
  assert.ok(t > s - PAUSE - 0.1 && t < s + VERSE, `plays ${vk(nx)} (from ${s - PAUSE}), at ${t}`);
  assert.equal(await btn.getAttribute('aria-pressed'), 'true'); assert.equal((await btn.textContent()).trim(), S.exam.stop);
  await btn.click(); await paused(p);
  assert.equal(await btn.getAttribute('aria-pressed'), 'false', 'pressed again: stopped'); assert.equal((await btn.textContent()).trim(), SANS.listen);
  // started again, a change of round stops it
  await btn.click(); await playingNow(p);
  await p.click('#tab-which'); await paused(p);
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('audio')].every(a => a.paused)), true, 'stopped by the round change');
  await p.click('#tab-next');
  assert.equal(await p.locator('[data-ans][aria-pressed="true"]').count(), 0, 'no button shows «playing» afterwards');
  assert.deepEqual(p.errors, []);
});

test('QZ-13 j: the last verse of the recorded part has no answer button (its answer is not recorded)', async () => {
  assert.ok(K[2][24] > 0, 'data: 2:25 is asked in «أكمل»');
  const { p } = await page();
  await openQuiz(p, BASEA);
  const list = listOf('rub', 1, 1), last = list.length - 1; assert.equal(vk(list[last]), '2:25');
  for (let t = 0; t < 5 && !(await p.locator('#q-' + last).count()); t++) { await p.click('[data-act="more"]'); await p.waitForTimeout(200); }
  const card = p.locator('#q-' + last); assert.equal(await card.count(), 1, 'the card of 2:25 is reached');
  await card.locator('[data-open]').click();
  assert.equal(await card.locator('.ans').count(), 1); assert.equal(await card.locator('[data-ans]').count(), 0, 'the next verse (2:26) is not in the fixture');
  assert.deepEqual(p.errors, []);
});

test('QZ-13 k: a revealed written question whose answer is recorded can be heard too', async () => {
  const { p } = await page();
  await openQuiz(p, BASEA, 'by=rub&from=1&to=1');
  const qs = writtenOf('rub', 1, 1, 'topic-end'), recorded = q => answerNumbers(q).every(a => a >= 1 && a <= 25);
  const j = qs.findIndex(recorded); assert.ok(j >= 0, 'a topic-end question inside the recorded verses'); const q = qs[j];
  await p.click('#tab-topic-end'); await inOrder(p);
  const card = p.locator('#w-' + j);
  assert.equal(await card.locator('[data-ans]').count(), 0, 'not before the reveal');
  await card.locator('[data-wopen]').click();
  const btn = p.locator(`[data-ans="${q.id}"]`); assert.equal(await btn.count(), 1);
  await btn.click(); await playingNow(p); await p.waitForSelector(`[data-ans="${q.id}"][aria-pressed="true"]`, { timeout: 5000 });
  await p.waitForTimeout(500);
  const a = answerNumbers(q)[0], s = startOf(a), t = await p.evaluate(() => document.querySelector('audio').currentTime);
  assert.ok(t > s - PAUSE - 0.1 && t < s + VERSE, `plays 2:${a} (from ${s - PAUSE}), at ${t}`);
  await btn.click(); await paused(p); assert.equal(await btn.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(p.errors, []);
});

test('QZ-13 l: on a site without recitation audio no answer button appears, with or without a speech model', async () => {
  for (const base of [BASE, BASER]) {
    const { p } = await page();
    await openQuiz(p, base);
    await p.locator('#qs [data-open]').first().click();
    assert.equal(await p.locator('#qs .ans').count(), 1); assert.equal(await p.locator('[data-ans]').count(), 0, base + ' next');
    await p.goto(base + 'quiz/?by=rub&from=1&to=1'); await settle(p); await p.click('#tab-topic-end'); await inOrder(p);
    await p.locator('#qs [data-wopen]').first().click();
    assert.equal(await p.locator('#qs .ans').count(), 1); assert.equal(await p.locator('[data-ans]').count(), 0, base + ' written');
    assert.deepEqual(p.errors, []);
  }
});

test('QZ-13 m: the voice check and the answer audio together: the revealed answer has both, and both work', async () => {
  const { p } = await page();
  await openQuiz(p, BASEA);
  const list = listOf('rub', 1, 1);
  let card = null;
  for (let t = 0; t < 4 && !card; t++) {
    for (const c of await p.locator('#qs article[id^="q-"]').all()) { const i = +(await c.getAttribute('id')).slice(2); if (list[i][0] === 2 && list[i][1] <= 24) { card = c; break; } }
    if (!card && await p.locator('[data-act="more"]').count()) { await p.click('[data-act="more"]'); await p.waitForTimeout(200); }
  }
  assert.ok(card);
  await recite(p, card);
  assert.equal(await card.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await card.locator('[data-ans]').count(), 1, 'the audio button appears after the check reveals the answer');
  await card.locator('[data-ans]').click(); await playingNow(p);
  await card.locator('[data-ans][aria-pressed="true"]').waitFor({ timeout: 5000 });
  assert.deepEqual(p.errors, []);
});
