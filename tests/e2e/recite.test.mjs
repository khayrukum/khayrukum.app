// REC-04…06: «سمّع الإجابة» on an exam card, with Chromium's fake microphone and a stand-in for the speech worker
// (the model itself is not in the test build; tools/asr/node-check.mjs checks it). The stand-in "hears" the answer
// with one word left out.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const plain = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا');
const MARK = /^[\u06D6-\u06ED\u200C\u200D]+$/u;
const DIST = path.join(ROOT, 'dist'), REC = path.join(ROOT, 'dist-rec');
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
  assert.equal(await card2.locator('.rec-w .rw.m').count(), 1); assert.equal(await card2.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true');
  assert.match(await card2.locator('[data-rec]').textContent(), /مرة أخرى/);
  // the word the model got wrong is set right by a tap (missing → right): the grade follows, and is kept
  for (let i = 0; i < 1; i++) await card2.locator('.rec-w .rw.m').click();
  assert.equal(await card2.locator('.rec-w .rw.m').count(), 0, 'one tap moves «missing» on to «right»');
  await p.waitForTimeout(400); await p.reload(); await p.waitForLoadState('networkidle');
  const card3 = p.locator('#q-baqarah-1_next_01');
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

test('REC-01: without a speech model in the build there is no microphone button', async () => {
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  await p.goto(BASE + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle'); await p.click('#tab-next');
  assert.equal(await p.locator('[data-rec]').count(), 0);
  await ctx.close();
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

