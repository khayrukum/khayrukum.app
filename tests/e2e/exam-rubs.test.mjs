// EX-40: exam split by rub' (exam/?id=…&rub=N), shared grades, home-page rub' chips. Needs dist/ (npm run build).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { suraRubs, answerNumbers, normalizeExam } from '../../site/assets/js/core/content.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');   // (a scratch build: never into dist/ while tests may run)
let browser, srv, BASE;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST, { cacheControl: 'max-age=600' }); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); });

const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', p), 'utf8'));
const index = json('data/exams/index.json'), meta = json('data/quran/meta.json'), rt = json('data/round-types.json');
const entry = id => index.exams.find(e => e.id === id);
const quranWithRubs = index.exams.filter(e => e.status === 'published' && e.kind === 'quran' && (e.rubs || []).length > 1);
const E1 = entry('baqarah-1');
const exam1 = normalizeExam(json('data/exams/' + E1.file), rt, E1);
const gradableType = t => !!rt.types.find(x => x.id === t)?.gradable?.exam;
const rubQs = n => { const r = suraRubs(meta, E1.sura).find(x => x.n === n); return exam1.questions.filter(q => { const v = answerNumbers(q), a = v.find(x => x >= E1.range[0] && x <= E1.range[1]) ?? (v[0] < E1.range[0] ? E1.range[0] : E1.range[1]); return a >= r.from && a <= r.to; }); };
const expected = n => rubQs(n).filter(q => gradableType(q.type)).length;
const wholeTotal = exam1.questions.filter(q => gradableType(q.type)).length;

const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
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
// GEN-11: a total of one or two is said by the word alone
const scoreOf = async p => nums((await p.textContent('#score')).replace('سؤال واحد', '١').replace('سؤالين', '٢'));   // [ok, mid, bad, total]
const open = async (p, q) => { await p.goto(BASE + 'exam/?' + q); await settle(p); };

test('data sanity: baqarah-1 rub totals are positive and add up (computed in Node)', () => {
  assert.ok(expected(1) > 0 && expected(2) > 0);
  assert.equal(expected(1) + expected(2), wholeTotal);
});

test('EX-40 / QZ-14: the home page no longer lists the Quran exams; the address of a rub\' view still opens it', async () => {
  assert.ok(quranWithRubs.length >= 1);
  const { ctx, p } = await page();
  // QZ-14 (2026-12-09): the home page lists no Quran exam any more — «اختبار أي مدى» holds them — and their addresses,
  // with or without a rub', still open
  await p.goto(BASE); await settle(p);
  assert.equal(await p.locator('li.rubs').count(), 0); assert.equal(await p.locator('a[href*="exam/?id=baqarah"]').count(), 0);
  assert.equal(await p.locator('a.card[href$="quiz/"]').count(), 1);
  const first = quranWithRubs[0];
  await p.goto(BASE + `exam/?id=${first.id}&rub=${first.rubs[1]}`); await settle(p);
  assert.ok(p.url().endsWith(`exam/?id=${first.id}&rub=${first.rubs[1]}`), p.url());
  assert.equal(await p.textContent('#title'), S.exam.rubTitle(String(first.rubs[1]).replace(/\d/g, d => AR[d])));
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('EX-40 counts: rub views count only their own questions and add up to the whole exam', async () => {
  const { ctx, p } = await page();
  const totals = [];
  for (const n of [1, 2]) {
    await open(p, `id=baqarah-1&rub=${n}`);
    const t = (await scoreOf(p)).at(-1);
    assert.equal(t, expected(n), `rub ${n} total`);
    assert.equal(await p.textContent('#title'), S.exam.rubTitle(String(n).replace(/\d/g, d => AR[d])));
    assert.match(p.url(), new RegExp(`id=baqarah-1&rub=${n}$`), 'id and rub kept in the address');
    totals.push(t);
  }
  await open(p, 'id=baqarah-1');
  const whole = (await scoreOf(p)).at(-1);
  assert.equal(whole, wholeTotal); assert.equal(totals[0] + totals[1], whole);
  assert.equal(await p.textContent('#title'), E1.title);
  // every other exam too: look-alikes that begin in an earlier exam and bridges are not dropped by the rub' views
  for (const e of index.exams.filter(x => x.kind === 'quran' && x.status === 'published' && x.rubs?.length > 1 && x.id !== 'baqarah-1')) {
    let sum = 0; for (const r of e.rubs) { await open(p, `id=${e.id}&rub=${r}`); sum += (await scoreOf(p)).at(-1); }
    await open(p, `id=${e.id}`); assert.equal(sum, (await scoreOf(p)).at(-1), e.id + ': the rub\'s add up to the whole exam');
  }
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('EX-40 shared grades: a grade given in rub 2 counts in the whole exam and not in rub 1; both store keys exist', async () => {
  const { ctx, p } = await page();
  await open(p, 'id=baqarah-1&rub=2');
  await p.click('#tab-next');
  const okBtn = p.locator('button.g.ok').first();
  const qid = await okBtn.getAttribute('data-g');
  assert.ok(rubQs(2).some(q => q.id === qid), 'graded question belongs to rub 2');
  await okBtn.click(); await p.waitForTimeout(400);
  assert.deepEqual((await scoreOf(p)).slice(0, 3), [1, 0, 0], 'rub 2 line');

  await open(p, 'id=baqarah-1');
  assert.deepEqual(await scoreOf(p), [1, 0, 0, wholeTotal], 'whole exam shows the grade');
  await open(p, 'id=baqarah-1&rub=1');
  assert.deepEqual(await scoreOf(p), [0, 0, 0, expected(1)], 'rub 1 shows none');
  await open(p, 'id=baqarah-1&rub=2');
  assert.deepEqual((await scoreOf(p)).slice(0, 3), [1, 0, 0], 'rub 2 still shows it after reload');

  const whole = await kv(p, 'exam:baqarah-1'), r2 = await kv(p, 'exam:baqarah-1:r2');
  assert.equal(whole?.grades?.[qid], 'ok', 'whole exam state holds the grade');
  assert.ok(r2, 'rub 2 state saved under its own key');
  assert.deepEqual((await kv(p, 'exam:baqarah-1:r1'))?.grades || {}, {}, 'rub 1 was only visited, nothing graded');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('EX-40 reset inside a rub view removes only that rub\'s grades from the whole exam', async () => {
  const { ctx, p } = await page();
  await open(p, 'id=baqarah-1&rub=1'); await p.click('#tab-next');
  await p.locator('button.g.ok').first().click(); await p.waitForTimeout(300);
  const q1 = await p.locator('button.g.ok').first().getAttribute('data-g');
  await open(p, 'id=baqarah-1&rub=2'); await p.click('#tab-next');
  await p.locator('button.g.ok').first().click(); await p.waitForTimeout(300);
  await open(p, 'id=baqarah-1');
  assert.deepEqual((await scoreOf(p)).slice(0, 3), [2, 0, 0]);
  await open(p, 'id=baqarah-1&rub=2');
  await p.click('#resetBtn'); await p.waitForTimeout(200);
  const confirm = p.locator('#resetBox button').first(); await confirm.click(); await p.waitForTimeout(500);
  assert.deepEqual((await scoreOf(p)).slice(0, 3), [0, 0, 0], 'rub 2 cleared');
  const whole = await kv(p, 'exam:baqarah-1');
  assert.deepEqual(Object.keys(whole.grades), [q1], 'only rub 1 grade left in the whole exam');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('EX-40 invalid rub values show the whole exam', async () => {
  const { ctx, p } = await page();
  for (const bad of ['7', 'abc', '3']) {   // 3 is a real rub' of the sura but not one of baqarah-1
    await open(p, 'id=baqarah-1&rub=' + bad);
    assert.equal((await scoreOf(p)).at(-1), wholeTotal, 'rub=' + bad + ': whole total');
    assert.equal(await p.textContent('#title'), E1.title, 'rub=' + bad + ': whole title');
  }
  assert.deepEqual(p.errors, []);
  await ctx.close();
});
