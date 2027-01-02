// REC-04…06: «سمّع الإجابة» on an exam card, with Chromium's fake microphone and a stand-in for the speech worker
// (the model itself is not in the test build; tools/asr/node-check.mjs checks it). The stand-in "hears" the answer
// with one word left out.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { SREC } from '../../site/assets/js/core/strings.rec.ar.js';
import { n } from '../../site/assets/js/core/fmt.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const plain = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا');
const MARK = /^[\u06D6-\u06ED\u200C\u200D]+$/u;
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'), REC = process.env.KH_DIST ? DIST.replace(/\/?$/, '-rec') : path.join(ROOT, 'dist-rec');   // KH_DIST: a scratch build, its copy beside it
let browser, srv, srvR, BASE, BASER, heard = '';
before(async () => {
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  // a copy of the build with a speech model announced and a stand-in worker that "hears" `heard`
  const verse = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/002.json'), 'utf8')).ayat[3].split(' ').filter(t => !MARK.test(t));
  heard = verse.filter((_, i) => i !== 2).map(plain).join(' ');
  fs.rmSync(REC, { recursive: true, force: true }); fs.cpSync(DIST, REC, { recursive: true });
  fs.writeFileSync(path.join(REC, 'data/asr.json'), JSON.stringify({ model: 'test', bytes: 1000 }));
  fs.writeFileSync(path.join(REC, 'assets/js/rec/worker.js'), `self.onmessage = ({ data: m }) => {
    if (m.type === 'load') { self.postMessage({ type: 'progress', loaded: 500, total: 1000 }); setTimeout(() => self.postMessage({ type: 'ready' }), 300); }
    // a whole page of the plan (PLN-21) is "heard" as written; an answer with one word left out
    const plain = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا');
    if (m.type === 'start') self.W = m.words; if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: self.W && self.W.length !== ${verse.length} ? self.W.map(plain).join(' ') : ${JSON.stringify(heard)}, ms: 5 });
  };`);
  srvR = createServer(REC); await new Promise(r => srvR.listen(0, r)); BASER = `http://localhost:${srvR.address().port}/`;
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
});
after(async () => { await browser?.close(); srv?.close(); srvR?.close(); fs.rmSync(REC, { recursive: true, force: true }); });


test('REC-04…06: recite an answer: the words are marked, the grade is set from them and can be changed, all kept after a reload', async () => {
  const verse = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/002.json'), 'utf8')).ayat[3].split(' ').filter(t => !MARK.test(t));
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await card.locator('[data-rec]').click();
  await card.locator('[data-rec].on').waitFor(); assert.match(await card.locator('#recMsg').textContent(), /أستمع/);
  await p.waitForTimeout(1200);
  await card.locator('[data-rec]').click();
  await card.locator('.rec-w').waitFor({ timeout: 10000 }).catch(async e => { console.log('CARD', await card.innerHTML(), errors); throw e; });
  const marks = await card.locator('.rec-w .rw').evaluateAll(x => x.map(e => e.className.split(' ')[1]));
  assert.equal(marks.length, verse.length); assert.equal(marks[2], 'm', 'the word left out'); assert.equal(marks.filter(c => c !== 'o').length, 1);
  assert.equal(await card.locator('[data-v="mid"]').getAttribute('aria-pressed'), 'true', 'one word missing: متردد');
  assert.equal(await card.locator('[data-open]').getAttribute('aria-expanded'), 'true', 'the answer is shown');
  await card.locator('[data-v="ok"]').click();
  assert.equal(await card.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true', 'the reader can change it');
  await p.waitForTimeout(500);
  await p.reload(); await p.waitForLoadState('networkidle');
  const card2 = p.locator('#q-baqarah-1_next_01');
  await card2.locator('[data-up]').click(); // EX-46: a graded card is drawn folded
  assert.equal(await card2.locator('.rec-w .rw.m').count(), 1); assert.equal(await card2.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true');
  assert.match(await card2.locator('[data-rec]').textContent(), /مرة أخرى/);
  // the word the model got wrong is set right by a tap (missing → right): the grade follows, and is kept
  for (let i = 0; i < 1; i++) await card2.locator('.rec-w .rw.m').click();
  assert.equal(await card2.locator('.rec-w .rw.m').count(), 0, 'one tap moves «missing» on to «right»');
  await p.waitForTimeout(400); await p.reload(); await p.waitForLoadState('networkidle');
  const card3 = p.locator('#q-baqarah-1_next_01');
  await card3.locator('[data-up]').click();
  assert.equal(await card3.locator('.rec-w .rw.m').count(), 0); assert.equal(await card3.locator('.rec-w .rw').count(), verse.length);
  assert.equal(await card3.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true', 'all right after the correction: صحيح');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('REC-05 (owner report 2026-12-02): a failed check is told on the card, and the questions stay — also after a reload', async () => {
  const W = path.join(REC, 'assets/js/rec/worker.js'), keep = fs.readFileSync(W, 'utf8');
  fs.writeFileSync(W, `self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') self.W = m.words; if (m.type === 'end') self.postMessage({ type: 'error', id: m.id, message: 'boom' });
  };`);
  try {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
    await p.click('#tab-pages'); const card = p.locator('[id^="q-"]').first(); const id = await card.getAttribute('id');
    await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200);
    await card.locator('[data-rec]').click();
    await card.locator('[role="alert"]').waitFor({ timeout: 10000 });
    assert.match(await card.locator('[role="alert"]').textContent(), /تعذّر التصحيح/);
    assert.ok(await p.locator('[id^="q-"]').count() > 1, 'the other questions are still there');
    await p.waitForTimeout(500); await p.reload(); await p.waitForLoadState('networkidle'); await p.click('#tab-pages');
    await p.locator('#' + id).waitFor(); assert.match(await p.locator('#' + id + ' [data-rec]').textContent(), /سمّع/);
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { fs.writeFileSync(W, keep); }
});

test('REC-04 (owner request 2026-12-02): the random exam has «سمّع الإجابة» too — a Quran answer is checked, its grade set and kept with the set', async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASER + 'random/'); await p.waitForSelector('#rq');
  let found = false;
  for (let i = 0; i < 15 && !found; i++) {
    found = await p.locator('#rq [data-rec]').count() > 0 && (await p.locator('#rq .qtag').first().textContent()).length > 0;
    if (!found) { const nx = p.locator('#next'); if (!(await nx.count())) break; await nx.click(); }
  }
  assert.ok(found, 'a Quran question with a recitable answer in the set');
  const kind = await p.locator('#rq .qtag').first().textContent(); assert.doesNotMatch(kind, /تحفة/);
  await p.click('#rq [data-rec]'); await p.locator('#rq [data-rec].on').waitFor(); await p.waitForTimeout(1200);
  await p.click('#rq [data-rec]');
  await p.locator('#rq .rec-w').waitFor({ timeout: 10000 });
  // the stand-in model hears 2:4 whatever the question: a grade is set from the marks, or — when most words are
  // missing — none, with the note that little was heard
  if (await p.locator('#rq [role="alert"]').count()) assert.match(await p.locator('#rq [role="alert"]').textContent(), /لم أسمع إلا/);
  else { assert.equal(await p.locator('#rq .g[aria-pressed="true"]').count(), 1, 'a grade is set from the marks'); assert.equal(await p.locator('#reveal').getAttribute('aria-expanded'), 'true', 'the answer is shown'); }
  const n = await p.locator('#rq .rec-w .rw').count();
  await p.waitForTimeout(400); await p.reload(); await p.waitForSelector('#rq');
  assert.equal(await p.locator('#rq .rec-w .rw').count(), n, 'kept with the set');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('REC-05 (owner report 2026-12-02, «سمعتُ: والمؤمنين»): when little of the answer is heard, the marks are shown and no grade is set', async () => {
  const W = path.join(REC, 'assets/js/rec/worker.js'), keep = fs.readFileSync(W, 'utf8');
  fs.writeFileSync(W, `self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') self.W = m.words; if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: 'والمؤمنين', ms: 5 });
  };`);
  try {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
    await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
    await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200);
    await card.locator('[data-rec]').click();
    await card.locator('.rec-w').waitFor({ timeout: 10000 });
    assert.match(await card.locator('[role="alert"]').textContent(), /لم أسمع إلا جزءًا قليلًا/);
    assert.equal(await card.locator('[data-v][aria-pressed="true"]').count(), 0, 'no grade');
    assert.equal(await card.locator('.rec-key .rw').count(), 4, 'the legend in the marks\' colours');
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { fs.writeFileSync(W, keep); }
});

test('REC-05 second opinion (owner 2026-12-02, «لو قرأت بشكل مش واضح بيطلع غلط»): a word the model finds likely in the known text is let off as «near»', async () => {
  const W = path.join(REC, 'assets/js/rec/worker.js'), keep = fs.readFileSync(W, 'utf8');
  // hears the verse without its third word, but — asked about the known text — finds that word likely (mean −0.4)
  fs.writeFileSync(W, `self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') self.W = m.words; if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: ${JSON.stringify(heard)}, known: self.W.map((_, i) => i === 2 ? [-1.1, -0.4] : [-0.1, -0.05]), ms: 5 });
  };`);
  try {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
    await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
    await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200);
    await card.locator('[data-rec]').click();
    await card.locator('.rec-w').waitFor({ timeout: 10000 });
    const marks = await card.locator('.rec-w .rw').evaluateAll(x => x.map(e => e.className.split(' ')[1]));
    assert.equal(marks[2], 'n', 'let off as near'); assert.equal(marks.filter(c => c !== 'o').length, 1);
    assert.equal(await card.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true', 'one near word: صحيح');
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { fs.writeFileSync(W, keep); }
});

test('REC-08 (owner 2026-12-08, «ليه مش بيظهر كلمة كلمة»): the words recited so far are marked while the recitation goes on; the sound reaches the worker as it comes', async () => {
  const W = path.join(REC, 'assets/js/rec/worker.js'), keep = fs.readFileSync(W, 'utf8');
  // after the first sound: four words judged, the third let off by the second opinion; at the end the whole verse
  fs.writeFileSync(W, `let n = 0; self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') { self.W = m.words; self.rate = m.rate; }
    if (m.type === 'pcm' && ++n === 3) self.postMessage({ type: 'part', id: m.id, marks: 'oowm', known: [null, null, [-1.1, -0.4], [-9, -8]] });
    if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: ${JSON.stringify(heard)} + ' ' + n + ' ' + self.rate, ms: 5 });
  };`);
  try {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
    await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
    await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor();
    await card.locator('#recLive .rw').first().waitFor({ timeout: 5000 });
    assert.deepEqual(await card.locator('#recLive .rw').evaluateAll(x => x.map(e => e.className.split(' ')[1])), ['o', 'o', 'n', 'm'], 'only the words recited so far, the second opinion applied');
    assert.equal(await card.locator('[data-rec].on').count(), 1, 'still recording'); assert.equal(await card.locator('#recLive button').count(), 0, 'not yet to be changed by a tap');
    const box = await card.boundingBox(); await p.waitForTimeout(1000);
    await card.locator('[data-rec]').click();
    await card.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 });
    assert.equal((await card.locator('.rec-w .rw').count()) > 4, true, 'then the whole answer');
    const said = await card.locator('.rec-w ~ p.muted').last().textContent(); const [blocks, rate] = said.trim().split(' ').slice(-2).map(Number);
    assert.ok(blocks >= 3 && rate >= 8000, 'the samples were sent while recording, at the microphone\'s own rate: ' + said);
    assert.ok(Math.abs((await card.boundingBox()).y - box.y) < 2, 'the card does not jump (NFR-FEEL)');
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { fs.writeFileSync(W, keep); }
});

test('REC-09 (owner 2026-12-09, «مش لازم ادوس انتهيت»): when the marks reach the last word the recitation ends by itself; fewer marks do not end it', async () => {
  const W = path.join(REC, 'assets/js/rec/worker.js'), keep = fs.readFileSync(W, 'utf8');
  fs.writeFileSync(W, `let n = 0; self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') { self.W = m.words; n = 0; }
    if (m.type === 'pcm') { n++;
      if (n === 3) self.postMessage({ type: 'part', id: m.id, marks: 'o'.repeat(self.W.length - 1), known: new Array(self.W.length - 1).fill(null) });
      // a stumble: a repeated word paired with the last word as «wrong» reaches the full length, and is not the end
      if (n === 5) self.postMessage({ type: 'part', id: m.id, marks: 'o'.repeat(self.W.length - 1) + 'w', known: new Array(self.W.length).fill(null) });
      if (n === 45) self.postMessage({ type: 'part', id: m.id, marks: 'o'.repeat(self.W.length), known: new Array(self.W.length).fill(null) }); } // well after the page's «still recording» look, on a busy machine too
    if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: ${JSON.stringify(heard)}, ms: 5 });
  };`);
  try {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
    await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
    await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor();
    await card.locator('#recLive .rw').first().waitFor({ timeout: 5000 });
    const part = await card.locator('#recLive .rw').count(); assert.ok(part > 0);
    await p.waitForTimeout(700);
    assert.equal(await card.locator('[data-rec].on').count(), 1, 'fewer marks than words, then a last word marked wrong: still recording');
    assert.equal(await card.locator('.rec-w button.rw').count(), 0, 'no result yet');
    // no second click: the sixteenth block brings marks for every word
    await card.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 });
    const marks = await card.locator('.rec-w .rw').evaluateAll(x => x.map(e => e.className.split(' ')[1]));
    const verse = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/002.json'), 'utf8')).ayat[3].split(' ').filter(t => !MARK.test(t));
    assert.equal(marks.length, verse.length, 'one mark per word');
    assert.equal(await card.locator('.rec-w button.rw').count(), verse.length);
    assert.equal(await card.locator('[data-rec].on').count(), 0, 'the button is no longer on');
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { fs.writeFileSync(W, keep); }
});

test('REC-10a (owner 2026-12-09): a tap while the microphone is still opening gives the attempt up; the microphone that opens later is closed', async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); let calls = 0;
    navigator.mediaDevices.getUserMedia = async c => { const s = await orig(c); if (++calls > 1) return s; await new Promise(r => setTimeout(r, 1500)); window.__late = s; return s; };
  });
  await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await card.locator('[data-rec]').click(); await p.waitForTimeout(200);
  await card.locator('[data-rec]').click();
  await p.waitForTimeout(100);
  assert.equal(await card.locator('[data-rec].on').count(), 0, 'back to the idle button');
  assert.equal(await card.locator('[role=alert]').count(), 0, 'no error text');
  await p.waitForTimeout(2000);
  assert.ok(await p.evaluate(() => !!window.__late), 'the first microphone did open late');
  assert.deepEqual(await p.evaluate(() => window.__late.getTracks().map(t => t.readyState)).then(a => [...new Set(a)]), ['ended'], 'its tracks were stopped');
  assert.equal(await card.locator('[data-rec].on').count(), 0, 'still idle');
  assert.equal(await card.locator('[role=alert]').count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('REC-10b / REC-13: once the microphone was allowed, a request that does not answer in 8 s says so and is NOT made again (a second request would be outside the tap); the late stream is closed', { timeout: 90000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.__calls = 0;
    navigator.mediaDevices.getUserMedia = c => {
      const k = ++window.__calls;
      if (k !== 2) return orig(c);
      return new Promise((ok, no) => setTimeout(() => orig(c).then(s => { window.__late = s; ok(s); }, no), 11000));
    };
  });
  await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor();
  await p.waitForTimeout(1200);
  await card.locator('[data-rec]').click();
  await card.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 });
  assert.equal(await p.evaluate(() => window.__calls), 1);
  await card.locator('[data-rec]').click(); // call 2 hangs
  await card.locator('[role=alert]').waitFor({ timeout: 12000 });
  assert.match(await card.locator('[role=alert]').innerText(), /تعذّر فتح الميكروفون\. أعد المحاولة\./);
  assert.equal(await p.evaluate(() => window.__calls), 2, 'not asked a second time by itself');
  assert.equal(await card.locator('[data-rec].on').count(), 0, 'the card is back to its button');
  for (let i = 0; i < 60 && !(await p.evaluate(() => !!window.__late)); i++) await p.waitForTimeout(100);
  await p.waitForTimeout(300);
  assert.deepEqual(await p.evaluate(() => window.__late.getTracks().map(t => t.readyState)), ['ended'], 'the microphone that opened late is closed');
  // the next tap asks again, and records
  await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor();
  assert.equal(await p.evaluate(() => window.__calls), 3);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('REC-01: without a speech model in the build there is no microphone button', async () => {
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  await p.goto(BASE + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle'); await p.click('#tab-next');
  assert.equal(await p.locator('[data-rec]').count(), 0);
  await ctx.close();
});

test('REC-12 (owner 2026-12-09, «الايات تطلع لفوق»): while a whole page is recited the page follows: «انتهيت» and the last words marked stay in view', async () => {
  const W = path.join(REC, 'assets/js/rec/worker.js'), keep = fs.readFileSync(W, 'utf8');
  // after the third block of sound: every word but the last three is marked (a long page: the card grows well past the screen)
  fs.writeFileSync(W, `let n = 0; self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') { self.W = m.words; n = 0; }
    if (m.type === 'pcm' && ++n === 3) self.postMessage({ type: 'part', id: m.id, marks: 'o'.repeat(self.W.length - 3), known: new Array(self.W.length - 3).fill(null) });
    if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: '', ms: 5 });
  };`);
  try {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 640 }, permissions: ['microphone'] });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASER + 'plan/'); await p.waitForLoadState('networkidle');
    await p.click('[data-quick="s2"]'); await p.click('[data-act="begin"]'); await p.waitForSelector('.q.hz [data-rec]');
    const card = p.locator('.q.hz:has([data-sec="far"])').first(); const id = await card.getAttribute('id');
    await card.locator('[data-rec]').click(); const mic = p.locator(`#${id} [data-rec].on`); await mic.waitFor();
    await p.locator(`#${id} #recLive .rw`).nth(20).waitFor({ timeout: 5000 });
    await p.waitForFunction(() => { const r = document.querySelector('.mic.on').getBoundingClientRect(), b = document.querySelector('.hz-bar').getBoundingClientRect(); return r.top >= 0 && r.bottom <= b.top + 1; }, null, { timeout: 5000 }).catch(() => {});
    const b = await mic.boundingBox(), bar = await p.locator('.hz-bar').boundingBox(); assert.ok(bar, 'the plan has its bottom bar');
    assert.ok(await p.evaluate(() => scrollY > 0), 'the page moved');
    assert.ok(b.y >= 0 && b.y + b.height <= bar.y + 1, '«انتهيت» is in view, above the bottom bar: ' + JSON.stringify(b) + ' bar ' + JSON.stringify(bar));
    const last = await p.locator(`#${id} #recLive .rw`).last().boundingBox();
    assert.ok(last.y >= 0 && last.y + last.height <= 640, 'the last word marked is in view');
    assert.equal(await mic.count(), 1, 'still recording');
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { fs.writeFileSync(W, keep); }
});

test('PLN-21: a whole page of the plan recited by voice: every word marked, «متقن» set as a full-weight grade', async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASER + 'plan/'); await p.waitForLoadState('networkidle');
  await p.click('[data-quick="s2"]'); await p.click('[data-act="begin"]'); await p.waitForSelector('.q.hz [data-rec]');
  const card = p.locator('.q.hz:has([data-sec="far"])').first(); const id = await card.getAttribute('id');
  assert.match(await card.locator('[data-rec]').textContent(), /سمّع الصفحة بصوتك/);
  await card.locator('[data-rec]').click(); await p.locator(`#${id} [data-rec].on`).waitFor();
  await p.waitForTimeout(1200); await p.locator(`#${id} [data-rec]`).click();
  await p.locator(`#${id} .rec-w`).waitFor({ timeout: 10000 });
  const marks = await p.locator(`#${id} .rec-w .rw`).evaluateAll(x => x.map(e => e.className.split(' ')[1]));
  assert.ok(marks.length > 20 && marks.every(c => c === 'o'), 'every word of the page right: ' + marks.join(''));
  assert.equal(await p.locator(`#${id} .g.ok`).getAttribute('aria-pressed'), 'true');
  const st = await p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('plan:hifz'); g.onsuccess = () => res(g.result); }; }));
  const pg = id.slice(3); assert.equal(st.log.at(-1).src, 'voice'); assert.equal(st.log.at(-1).w, 1); assert.equal(st.pages[pg].ext, true);
  assert.deepEqual(errors, []);
  await ctx.close();
});


test('REC-11 (owner 2026-12-09, «التصحيح بيفضل مفتوح»): the result folds on a tap in another card without moving what was tapped; opens by its line, stays open in its own card and after a reload', async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01'), second = p.locator('[id^="q-baqarah-1_next_"]').nth(1);
  const det = card.locator('details.rec-d');
  // 1. recite, wait for the result: open, with the marks
  await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200);
  await card.locator('[data-rec]').click();
  await card.locator('details.rec-d[open] .rec-w button.rw').first().waitFor({ timeout: 10000 });
  // 2. a tap inside its own card leaves it open
  await card.locator('[data-v="ok"]').click();
  assert.equal(await det.getAttribute('open') !== null, true, 'a grade tap in its own card leaves the result open');
  await card.locator('[data-v="ok"]').click(); // taken back: a graded card would fold whole (EX-46, TST-160 h); here only the result folds
  // 3. a tap in the next question folds it, in place
  const target = second.locator('[data-open]').first(); await target.scrollIntoViewIfNeeded();
  const top = (await second.boundingBox()).y; await second.click({ position: { x: 6, y: 6 } }); // on the card itself: «أظهر الإجابة» moves the page by its own focus
  assert.equal(await det.getAttribute('open'), null, 'folded by a tap in another card');
  assert.ok(await card.locator('.rec-w .rw').count() > 0, 'nothing deleted');
  assert.equal(await card.locator('[data-rec]').isVisible(), true, '«سمّع مرة أخرى» stays visible');
  assert.ok(Math.abs((await second.boundingBox()).y - top) < 2, 'the card that was tapped did not move: ' + top + ' → ' + (await second.boundingBox()).y);
  // 4. the reader's choice: open by the line, kept over a re-render; folded by the line, kept too
  await det.locator('> summary').click();
  assert.notEqual(await det.getAttribute('open'), null, 'opened by its line');
  await card.locator('[data-v="mid"]').click();
  assert.notEqual(await det.getAttribute('open'), null, 'still open after a re-render of the card');
  await det.locator('> summary').click();
  assert.equal(await det.getAttribute('open'), null, 'folded by its line');
  await card.locator('[data-v="ok"]').click();
  assert.equal(await det.getAttribute('open'), null, 'stays folded after a re-render of the card');
  // 5. after a reload a stored result is open
  await p.waitForTimeout(500); await p.reload(); await p.waitForLoadState('networkidle'); await p.locator('#q-baqarah-1_next_01 [data-up]').click(); await p.locator('#q-baqarah-1_next_01 details.rec-d').waitFor(); // the round is kept (EX-17); a tap on a tab would fold it
  assert.notEqual(await p.locator('#q-baqarah-1_next_01 details.rec-d').getAttribute('open'), null, 'open again after a reload');
  assert.deepEqual(errors, []);
  await ctx.close();
});

// ---- REC-28 (TST-153): a part of the recitation that could not be heard: its words «لم تُسمَع», no grade
/** A stand-in that hears every word but the run it loses; `at`: source of n → the indexes lost. */
const lostWorker = at => `self.onmessage = ({ data: m }) => {
  if (m.type === 'load') self.postMessage({ type: 'ready' });
  if (m.type === 'start') self.W = m.words;
  if (m.type === 'end') { const plain = w => w.replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g, '').replace(/ٱ/g, 'ا'); const lost = (${at})(self.W.length);
    self.postMessage({ type: 'heard', id: m.id, text: self.W.filter((_, i) => !lost.includes(i)).map(plain).join(' '), lost, holes: [self.W.map((_, i) => i).filter(i => i < lost[0]).length], ms: 5 }); }
};`;
const withWorker = async (src, fn) => { const W = path.join(REC, 'assets/js/rec/worker.js'), keep = fs.readFileSync(W, 'utf8'); fs.writeFileSync(W, src); try { await fn(); } finally { fs.writeFileSync(W, keep); } };
const open = async url => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASER + url); await p.waitForLoadState('networkidle'); return { ctx, p, errors };
};
const speak = async (p, card) => { await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200); await card.locator('[data-rec]').click(); await card.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 }); };
const marksOf = card => card.locator('.rec-w .rw').evaluateAll(x => x.map(e => e.className.split(' ')[1]).join(''));
const events = p => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('events').objectStore('events').getAll(); g.onsuccess = () => { q.result.close(); res(g.result.length); }; }; }));

for (const [name, at] of [['the middle', 'n => [2, 3]'], ['the start', 'n => [0, 1]'], ['the end', 'n => [n - 2, n - 1]'], ['beside a word said twice', 'n => [4, 5, 6, 7]']]) test(`REC-28: a part not heard at ${name}: «لم تُسمَع», never «لم تُقرأ»; no grade and nothing in the history, also after a reload; heard by hand, the grade comes`, () => withWorker(lostWorker(at), async () => {
  const { ctx, p, errors } = await open('exam/?id=baqarah-1');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await speak(p, card);
  const marks = await marksOf(card), k = marks.split('u').length - 1;
  const gone = at.includes('[4') ? 4 : 2; assert.equal(k, gone, marks); assert.match(marks, /^[ou]+$/);
  assert.equal(marks.indexOf('u'), at.includes('n - 2') ? marks.length - 2 : at.includes('[0') ? 0 : at.includes('[4') ? 4 : 2);
  assert.match(await card.locator('.rec-w .rw.u').first().getAttribute('aria-label'), /: لم تُسمَع$/);
  assert.equal(await card.locator('.rec-key .rw').count(), 5); assert.equal(await card.locator('.rec-key .rw.u').textContent(), SREC.legend[4]);
  const line = SREC.lost(n(k));
  assert.equal(await card.locator('[role="alert"]').textContent(), line);
  assert.equal(await card.locator('[data-v][aria-pressed="true"]').count(), 0, 'no grade');
  const mic = await card.locator('[data-rec]').boundingBox(); assert.ok(mic.y >= 0 && mic.y + mic.height <= 844, '«سمّع مرة أخرى» is in view');
  assert.equal(await events(p), 0, 'nothing in the history');
  await p.waitForTimeout(500); await p.reload(); await p.waitForLoadState('networkidle');
  const c2 = p.locator('#q-baqarah-1_next_01'); await c2.locator('.rec-w .rw').first().waitFor();
  assert.equal(await marksOf(c2), marks, 'kept'); assert.equal(await c2.locator('[role="alert"]').textContent(), line);
  // tapped by the reader: right; the grade and the end of the line come with the last one
  const u = [...marks].flatMap((c, i) => (c === 'u' ? [i] : []));
  await c2.locator(`[data-rw="${u[0]}"]`).click();
  assert.equal(await c2.locator('[role="alert"]').textContent(), SREC.lost(n(gone - 1))); assert.equal(await c2.locator('[data-v][aria-pressed="true"]').count(), 0);
  for (const i of u.slice(1)) await c2.locator(`[data-rw="${i}"]`).click();
  await c2.locator('[data-v="ok"][aria-pressed="true"]').waitFor();
  assert.equal(await c2.locator('[role="alert"]').count(), 0); assert.equal(await marksOf(c2), 'o'.repeat(marks.length));
  assert.deepEqual(errors, []);
  await ctx.close();
}));

test('REC-28: the end fails after marks had come: they stay, the rest is «لم تُسمَع», no grade; nothing jumps', () => withWorker(`let k = 0; self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') self.W = m.words;
    if (m.type === 'pcm' && ++k === 3) self.postMessage({ type: 'part', id: m.id, marks: 'ooo', known: [null, null, null] });
    if (m.type === 'end') self.postMessage({ type: 'error', id: m.id, message: 'boom' });
  };`, async () => {
  const { ctx, p, errors } = await open('exam/?id=baqarah-1');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await card.locator('[data-rec]').click(); await card.locator('#recLive .rw').first().waitFor({ timeout: 5000 });
  const y = (await card.boundingBox()).y;
  await card.locator('[data-rec]').click(); await card.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 });
  const marks = await marksOf(card);
  assert.equal(marks, 'ooo' + 'u'.repeat(marks.length - 3));
  assert.equal(await card.locator('[role="alert"]').textContent(), SREC.lost(n(marks.length - 3)));
  assert.equal(await card.locator('[data-v][aria-pressed="true"]').count(), 0);
  assert.ok(Math.abs((await card.boundingBox()).y - y) < 2, 'the card does not jump');
  assert.deepEqual(errors, []);
  await ctx.close();
}));

test('REC-28: an earlier grade is not shown as this try\'s when a part was not heard; it stays kept; a tap grades as ever', () => withWorker(`let k = 0; self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') self.W = m.words;
    if (m.type === 'end') { const lost = k++ ? [1, 2] : []; const plain = w => w.replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g, '').replace(/ٱ/g, 'ا');
      self.postMessage({ type: 'heard', id: m.id, text: self.W.filter((_, i) => !lost.includes(i)).map(plain).join(' '), lost, holes: lost.length ? [1] : [], ms: 5 }); }
  };`, async () => {
  const { ctx, p, errors } = await open('exam/?id=baqarah-1');
  await p.click('#tab-next'); const id = '#q-baqarah-1_next_01', card = p.locator(id), pressed = card.locator('[data-v][aria-pressed="true"]');
  await speak(p, card); await card.locator('[data-v="ok"][aria-pressed="true"]').waitFor();
  await speak(p, card); await card.locator('.rw.u').first().waitFor();
  assert.equal(await pressed.count(), 0, 'no grade pressed for this try');
  assert.doesNotMatch(await card.getAttribute('class'), /\br-/, 'no colour of the earlier grade'); assert.equal(await card.locator('.gradetag').count(), 0, 'nor its tag');
  await p.waitForTimeout(400); const n1 = await events(p);
  await p.reload(); await p.waitForLoadState('networkidle'); await card.locator('.rw.u').first().waitFor();
  assert.equal(await pressed.count(), 0, 'also after a reload'); assert.equal(await events(p), n1);
  // the stored grade was the same as the one tapped: it is given, not taken back
  await card.locator('[data-v="ok"]').click(); await card.locator('[data-v="ok"][aria-pressed="true"]').waitFor();
  assert.match(await card.getAttribute('class'), /\br-ok\b/); assert.equal(await card.locator('.gradetag').count(), 1);
  assert.equal(await card.locator('[role="alert"]').count(), 0);
  await card.locator('[data-v="ok"]').click(); await p.waitForTimeout(200); assert.equal(await pressed.count(), 0, 'a second tap takes it back, as ever');
  assert.deepEqual(errors, []);
  await ctx.close();
}));

test('REC-28: the last check fails after every word was marked: the grade from the marks, and no failure text beside it; no empty «سمعتُ:»', () => withWorker(`let k = 0; self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'start') self.W = m.words;
    if (m.type === 'pcm' && ++k === 3) self.postMessage({ type: 'part', id: m.id, marks: 'o'.repeat(self.W.length - 1) + 'w', known: [] });
    if (m.type === 'end') self.postMessage({ type: 'error', id: m.id, message: 'boom' });
  };`, async () => {
  const { ctx, p, errors } = await open('exam/?id=baqarah-1');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await card.locator('[data-rec]').click(); await card.locator('#recLive .rw').first().waitFor({ timeout: 5000 });
  await card.locator('[data-rec]').click(); await card.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 });
  assert.equal(await card.locator('[role="alert"]').count(), 0, 'no failure text beside a set grade');
  assert.equal(await card.locator('[data-v][aria-pressed="true"]').count(), 1, 'graded');
  assert.ok(!(await card.locator('.rec-d').textContent()).includes(SREC.heard));
  assert.deepEqual(errors, []);
  await ctx.close();
}));

test('REC-28 / PLN-21: a page of the plan with a part not heard is not reviewed; its grade buttons still work', () => withWorker(lostWorker('n => Array.from({ length: 8 }, (_, i) => 10 + i)'), async () => {
  const { ctx, p, errors } = await open('plan/');
  await p.click('[data-quick="s2"]'); await p.click('[data-act="begin"]'); await p.waitForSelector('.q.hz [data-rec]');
  const card = p.locator('.q.hz:has([data-sec="far"])').first(), id = await card.getAttribute('id'), c = p.locator('#' + id);
  const state = () => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('plan:hifz'); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }));
  await p.waitForTimeout(300); const before = (await state()).log?.length || 0;
  await speak(p, c);
  assert.equal((await marksOf(c)).split('u').length - 1, 8);
  assert.equal(await c.locator('[role="alert"]').textContent(), SREC.lost(n(8)));
  assert.equal(await c.locator('.g[aria-pressed="true"]').count(), 0);
  await p.waitForTimeout(400); assert.equal((await state()).log?.length || 0, before, 'no review recorded');
  await c.locator('.g.ok').click(); await p.locator(`#${id} .g.ok[aria-pressed="true"]`).waitFor();
  assert.deepEqual(errors, []);
  await ctx.close();
}));

// After a try with a part not heard no grade button shows pressed, but today's grade is still kept.
// A press on that same grade must keep it (as on the exams and the quiz), not take the page's review back.
test('REC-28 / PLN-21: after a failed piece, pressing the grade already kept for the page keeps its review', () => withWorker(`let k = 0; self.onmessage = ({ data: m }) => {
  if (m.type === 'load') self.postMessage({ type: 'ready' });
  if (m.type === 'start') self.W = m.words;
  if (m.type === 'end') { const plain = w => w.replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g, '').replace(/ٱ/g, 'ا'); const lost = k++ ? Array.from({ length: 8 }, (_, i) => 10 + i) : [];
    self.postMessage({ type: 'heard', id: m.id, text: self.W.filter((_, i) => !lost.includes(i)).map(plain).join(' '), lost, holes: lost.length ? [10] : [], ms: 5 }); }
};`, async () => {
  const { ctx, p, errors } = await open('plan/');
  await p.click('[data-quick="s2"]'); await p.click('[data-act="begin"]'); await p.waitForSelector('.q.hz [data-rec]');
  const id = await p.locator('.q.hz:has([data-sec="far"])').first().getAttribute('id'), c = p.locator('#' + id);
  const state = () => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('plan:hifz'); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }));
  await speak(p, c); await p.locator(`#${id} .g.ok[aria-pressed="true"]`).waitFor(); await p.waitForTimeout(1700);
  const kept = await state();
  await speak(p, c); assert.equal(await c.locator('.g[aria-pressed="true"]').count(), 0);
  assert.doesNotMatch(await c.getAttribute('class'), /\br-/);
  await c.locator('.g.ok').click(); await p.waitForTimeout(500);
  const now = await state();
  assert.deepEqual(now.day.g, kept.day.g); assert.equal(now.log.length, kept.log.length, 'the review stays');
  assert.equal(await c.locator('.g.ok').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(errors, []);
  await ctx.close();
}));

test('REC-27 (review of PR #21, 2027-01-01): a piece stopped by the limit, the only one, says «تعذّر التصحيح. أعد المحاولة.» and nothing else — no English word after it', async () => {
  const W = path.join(REC, 'assets/js/rec/worker.js'), keep = fs.readFileSync(W, 'utf8');
  fs.writeFileSync(W, `self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'end') self.postMessage({ type: 'error', id: m.id, message: 'limit' });
  };`);
  try {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, permissions: ['microphone'] });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASER + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
    await p.click('#tab-pages'); const card = p.locator('[id^="q-"]').first();
    await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200);
    await card.locator('[data-rec]').click();
    await card.locator('[role="alert"]').waitFor({ timeout: 10000 });
    const said = (await card.locator('[role="alert"]').textContent()).trim();
    assert.equal(said, 'تعذّر التصحيح. أعد المحاولة.');
    assert.doesNotMatch(said, /[A-Za-z(]/);
    assert.deepEqual(errors, []); await ctx.close();
  } finally { fs.writeFileSync(W, keep); }
});
