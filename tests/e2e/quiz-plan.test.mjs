// QZ-15…QZ-17: today's pages of «خطة الحفظ» as spans, «كمّل من حيث وقفت», and the review asking the verses of
// «اختبار أي مدى». Needs dist/ (npm run build).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { n } from '../../site/assets/js/core/fmt.js';
import { QZ } from '../../site/assets/js/core/strings.quiz.ar.js';
import { SH } from '../../site/assets/js/core/strings.hub.ar.js';
import { start as planStart, today, plan as planOf, rollDay } from '../../site/assets/js/core/hifz-logic.js';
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
const suraText = s => json('data/quran/' + String(s).padStart(3, '0') + '.json').ayat;
const MARKS = /[ۖ-ۭ]/g;
const squash = t => t.replace(MARKS, '').replace(/\s+/g, '');
const words = (s, a) => suraText(s)[a - 1].split(' ').filter(t => t && !/^[ۖ-ۭ]+$/.test(t));

const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
const events = p => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('events').objectStore('events').getAll(); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }));
async function page() {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
// seed IndexedDB (same stores and indexes as core/store.js) from a plain page of the same origin, before the app loads
async function seed(p, { kvs = {}, evs = [] }) {
  await p.goto(BASE + 'config.json');
  await p.evaluate(({ kvs, evs }) => new Promise((res, rej) => {
    const r = indexedDB.open('khayrukum', 1);
    r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); const ev = db.createObjectStore('events', { keyPath: 'id' }); ev.createIndex('t', 't'); ev.createIndex('qid', 'qid'); ev.createIndex('src', 'src'); };
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const db = r.result, tx = db.transaction(['kv', 'events'], 'readwrite'); for (const [k, v] of Object.entries(kvs)) tx.objectStore('kv').put(v, k); for (const e of evs) tx.objectStore('events').put(e); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); };
  }), { kvs, evs });
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const AR = '٠١٢٣٤٥٦٧٨٩';
const num = s => +[...s].map(c => (AR.includes(c) ? AR.indexOf(c) : c)).join('');
const nums = s => (s.match(/[٠-٩0-9]+/g) || []).map(num);
const open = async (p, q = '') => { await p.goto(BASE + 'quiz/' + (q ? '?' + q : '')); await settle(p); await p.waitForSelector('#qs article.q'); };
const ids = p => p.$$eval('#qs article.q', a => a.map(x => x.id || x.dataset.card));
const counter = async p => nums(await p.locator('#qs > .row').last().locator('span').textContent());
const pick = async (p, sel, v) => { await p.selectOption(sel, String(v)); await p.waitForTimeout(450); };
const until = (p, fn, arg, timeout = 5000) => p.waitForFunction(fn, arg, { timeout });

test('QZ-15 (owner 2026-12-12, «زود»): today\'s pages of «خطة الحفظ» are spans in one tap; the plan is not changed', async () => {
  const T = today();
  const pg = [49, 50, 51, 52, 60, 100, 101, 102, 110, 199, 200];
  const s = planStart({ preset: 'normal', min: 40, nw: 2, sday: 6, partner: false, anchor: null, groups: [{ pair: 1, pages: pg, str: 'weak' }], mist: [], next: 201 }, T);
  for (const p of [50, 51, 52, 60]) Object.assign(s.pages[p], { t: 'near', S: 3, last: T - 10, learned: T - 40, n: 3, prov: false, hist: ['ok'] }); // near pages due today
  for (const p of [100, 101, 102, 110]) Object.assign(s.pages[p], { t: 'far', S: 3, last: T - 40, C: 30, prov: true }); // far pages due today
  Object.assign(s.pages[49], { t: 'new', last: T - 1, learned: T - 1, hist: [], prov: false }); s.day.mor = [49]; // yesterday's page: morning recall
  for (const p of [199, 200]) Object.assign(s.pages[p], { t: 'new', last: T, learned: T, hist: [], prov: false }); s.cur = 200; // learnt today
  // the expected chips, from the site's own logic
  const c = structuredClone(s); rollDay(c, T); const pl = planOf(c, T);
  const runs = ps => { const r = []; for (const p of [...new Set(ps)].sort((x, y) => x - y)) { const x = r.at(-1); if (x && x[1] === p - 1) x[1] = p; else r.push([p, p]); } return r; };
  const label = { new: 'الجديد', near: 'القريب', far: 'البعيد' };
  const sec = { new: [c.cur, ...pl.learnedToday].filter(Boolean), near: [...pl.morning, ...pl.near], far: pl.far };
  const want = []; for (const k of ['new', 'near', 'far']) for (const [a, b] of runs(sec[k])) want.push({ k, a, b, text: `${label[k]}: ص ${n(a)}${b !== a ? '–' + n(b) : ''}` });
  for (const k of ['new', 'near', 'far']) assert.ok(want.some(w => w.k === k), 'the plan gives a list for ' + k + ': ' + JSON.stringify(pl));
  assert.ok(want.some(w => w.b > w.a) && want.some(w => w.a === w.b), 'runs and single pages both present: ' + JSON.stringify(want));

  const { ctx, p } = await page(); await seed(p, { kvs: { 'plan:hifz': s } });
  await open(p);
  assert.equal(await p.locator('#qzToday').isVisible(), true);
  const texts = (await p.$$eval('#qzToday button[data-today]', b => b.map(x => x.textContent.trim())));
  assert.deepEqual(texts, want.map(w => w.text), 'the chips of #qzToday: ' + JSON.stringify(texts));
  assert.equal(await p.locator('#qzToday button[aria-pressed="true"]').count(), 0, 'none is the span shown at first');
  // a tap: the span by page
  const i = want.findIndex(w => w.k === 'near'), w = want[i];
  await p.click(`#qzToday [data-today="${i}"]`); await p.waitForTimeout(600); await p.waitForSelector('#qs article.q');
  assert.deepEqual(await p.$$eval('button.chip[data-kind][aria-pressed="true"]', b => b.map(x => x.dataset.kind)), ['page']);
  assert.equal(await p.inputValue('#qzA'), String(w.a)); assert.equal(await p.inputValue('#qzB'), String(w.b));
  assert.equal(await p.getAttribute(`#qzToday [data-today="${i}"]`, 'aria-pressed'), 'true');
  assert.equal(await p.locator('#qzToday button[aria-pressed="true"]').count(), 1);
  assert.ok((await ids(p)).length > 0, 'cards drawn for the new span');
  // the single page too
  const j = want.findIndex(x => x.k === 'new'), w2 = want[j];
  await p.click(`#qzToday [data-today="${j}"]`); await p.waitForTimeout(600); await p.waitForSelector('#qs article.q');
  assert.equal(await p.inputValue('#qzA'), String(w2.a)); assert.equal(await p.inputValue('#qzB'), String(w2.b));
  assert.equal(await p.getAttribute(`#qzToday [data-today="${j}"]`, 'aria-pressed'), 'true');
  assert.equal(await p.getAttribute(`#qzToday [data-today="${i}"]`, 'aria-pressed'), 'false');
  assert.deepEqual(JSON.parse(JSON.stringify(await kv(p, 'plan:hifz'))), JSON.parse(JSON.stringify(s)), 'plan:hifz is unchanged');
  assert.deepEqual(p.errors, []); await ctx.close();
  // no plan: nothing offered
  const f = await page(); await open(f.p);
  assert.equal(await f.p.locator('#qzToday').isHidden(), true);
  assert.deepEqual(f.p.errors, []); await f.ctx.close();
});

test('QZ-16: «تابِع من حيث توقفت» brings a span back with its round and its place', async () => {
  const { ctx, p } = await page(); await open(p, 'by=rub&from=1&to=1');
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  assert.equal(await p.locator('#qzRecent').isHidden(), true, 'nothing left yet');
  const total = (await counter(p)).at(-1);
  await p.click('[data-act="more"]'); await p.waitForTimeout(400);
  const noted = await ids(p); assert.ok(noted.length > 0);
  assert.deepEqual(await counter(p), [Math.min(total, 16), total], 'the counter moved by a batch');
  await pick(p, '#qzA', 3); await p.waitForSelector('#qs article.q');
  assert.equal(await p.locator('#qzRecent').isVisible(), true);
  // folded under the picker, above the rounds: it never moves the «من» being used
  { const r = await p.locator('#qzRecent').boundingBox(), a = await p.locator('#qzA').boundingBox(), rt = await p.locator('#rounds').boundingBox(); assert.ok(r.y > a.y && r.y < rt.y, 'between the picker and the rounds'); }
  assert.equal(await p.locator('#qzRecent details').getAttribute('open'), null, 'folded');
  assert.ok((await p.textContent('#qzRecent summary')).includes(QZ.resume(n(1))));
  await p.click('#qzRecent summary'); await p.waitForTimeout(300); // (the state is written when the fold changes)
  assert.equal(await p.locator('#qzRecent [data-recent]').count(), 1);
  const t = (await p.textContent('#qzRecent [data-recent="0"]')).replace(/\s+/g, ' ');
  assert.ok(t.includes('الربع ١'), 'span: ' + t);
  assert.ok(t.includes('أكمل بعد الآية'), 'round: ' + t);
  const place = QZ.left(n(Math.min(total, 16)), n(total));
  assert.ok(t.includes(place), `place «${place}» in «${t}»`);
  // saved: after a reload the list is still there
  await p.reload(); await settle(p); await p.waitForSelector('#qs article.q');
  assert.equal(await p.inputValue('#qzA'), '3');
  assert.equal(await p.locator('#qzRecent details').getAttribute('open'), '', 'left open: open after a reload');
  assert.equal(await p.locator('#qzRecent [data-recent]').count(), 1, 'the list after a reload');
  assert.ok((await p.textContent('#qzRecent [data-recent="0"]')).includes(place));
  // back to it
  await p.click('#qzRecent [data-recent="0"]'); await p.waitForTimeout(700); await p.waitForSelector('#qs article.q');
  assert.equal(await p.inputValue('#qzA'), '1'); assert.equal(await p.inputValue('#qzB'), '1');
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  assert.deepEqual(await ids(p), noted, 'the same cards as when left');
  assert.equal(await p.locator('#qzRecent').isHidden(), true, 'rub 3 had nothing done, and the span shown is not listed');
  // chosen again through the picker, a listed span keeps its place too
  await p.click('[data-act="more"]'); await p.waitForTimeout(300); const noted1 = await ids(p);
  await pick(p, '#qzA', 4); await p.waitForSelector('#qs article.q'); await pick(p, '#qzA', 1); await p.waitForSelector('#qs article.q');
  assert.deepEqual(await ids(p), noted1, 'the picker brings back the place');
  assert.deepEqual(p.errors, []); await ctx.close();
  // a span without progress is not kept
  const f = await page(); await open(f.p);
  await pick(f.p, '#qzA', 2); await pick(f.p, '#qzA', 3);
  assert.equal(await f.p.locator('#qzRecent').isHidden(), true, 'no progress, not listed');
  assert.deepEqual(f.p.errors, []); await f.ctx.close();
});

test('QZ-17: the review asks «أكمل بعد الآية» and «ما رقمها؟» of a verse by its verse, any sura; its grade reaches «اختبار أي مدى»; the home page count matches', async () => {
  const K = json('data/quran/next-prompts.json').k;
  assert.ok(K[36][11] > 0 && K[36][19] > 0);
  const t = Date.now() - 2 * 86400000;
  const ev = (qid, type) => ({ id: 'seed-' + type + qid, t, updatedAt: t, dev: 'seed', session: 'seed-s', tool: 'random', src: 'quran', type, qid, g: 'bad', deleted: false });
  const evs = [ev('q/36:12/next', 'next'), ev('q/67:3/which-number', 'which-number'), ev('q/36:20/page-map', 'page-map')];

  // home page before answering: two due, not three
  const h0 = await page(); await seed(h0.p, { evs });
  await h0.p.goto(BASE); await settle(h0.p);
  await until(h0.p, () => { const e = document.querySelector('[data-prg="due"]'); return e && !e.hidden && e.textContent.trim(); });
  assert.equal((await h0.p.textContent('[data-prg="due"]')).trim(), SH.dueCount(n(2)), 'home page: due count');
  assert.deepEqual(h0.p.errors, []); await h0.ctx.close();

  const { ctx, p } = await page(); await seed(p, { evs });
  await p.goto(BASE + 'random/?due=1'); await settle(p); await p.waitForSelector('#rq');
  assert.equal(await p.locator('.pdots i').count(), 2, 'the set holds exactly two questions');
  assert.deepEqual(nums(await p.textContent('#rq .qn')), [1, 2]);
  const tags = (await p.$$eval('#rq .qtag', x => x.map(y => y.textContent.trim())));
  assert.equal(tags[0], 'سورة يس', 'the source tag names the verse\'s sura (RND-16)'); assert.equal(tags[1], QZ.rounds.next);
  const last3 = squash(words(36, 12).slice(-3).join(' '));
  assert.ok(squash(src(await p.textContent('#rq .prompt'))).includes(last3), 'the prompt shows the end of 36:12');
  assert.equal(await p.locator('#rq .ans').count(), 0);
  await p.click('#reveal'); await p.waitForTimeout(200);
  const ans = squash(src(await p.textContent('#rq .ans')));
  assert.ok(ans.includes(squash(words(36, 13).join(' '))), 'the answer shows 36:13: ' + ans.slice(0, 80));
  await p.click('[data-g="ok"]'); await p.waitForTimeout(500);
  await until(p, () => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('quiz:g'); g.onsuccess = () => { q.result.close(); res(g.result?.['36:12'] === 'ok'); }; }; }));
  assert.equal((await kv(p, 'quiz:g'))['36:12'], 'ok');
  let all = await events(p);
  const e1 = all.find(e => e.qid === 'q/36:12/next' && e.tool === 'review');
  assert.ok(e1, 'a review event for q/36:12/next: ' + JSON.stringify(all.map(e => [e.qid, e.tool, e.g])));
  assert.equal(e1.g, 'ok');
  // the second: «ما رقمها؟» of 67:3
  await p.click('#next'); await p.waitForTimeout(400);
  const tags2 = (await p.$$eval('#rq .qtag', x => x.map(y => y.textContent.trim())));
  assert.equal(tags2[0], 'سورة الملك'); assert.equal(tags2[1], QZ.rounds.which);
  assert.ok(squash(src(await p.textContent('#rq .prompt'))).includes(squash(words(67, 3).join(' '))), 'the prompt shows 67:3');
  const picks = await p.$$eval('[data-pick]', b => b.map(x => +x.dataset.pick));
  assert.ok(picks.includes(3), 'the choices hold 3: ' + picks);
  await p.click('[data-pick="3"]'); await p.waitForTimeout(500);
  await until(p, () => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('events').objectStore('events').getAll(); g.onsuccess = () => { q.result.close(); res(g.result.some(e => e.qid === 'q/67:3/which-number' && e.tool === 'review' && e.g === 'ok')); }; }; }));
  all = await events(p);
  assert.ok(all.some(e => e.qid === 'q/67:3/which-number' && e.tool === 'review' && e.g === 'ok'));
  assert.deepEqual(p.errors, []);
  // the home page afterwards: nothing due now (the page-map question is not counted), later is said
  await p.goto(BASE); await settle(p);
  await until(p, () => { const e = document.querySelector('[data-prg="due"]'); return e && !e.hidden && e.textContent.trim(); });
  const card = (await p.textContent('[data-prg="due"]')).trim();
  assert.ok(!card.includes('مستحقّة اليوم'), 'no count of due questions: ' + card);
  assert.ok(card.startsWith('لا شيء مستحقّ الآن'), 'says nothing is due now, later: ' + card);
  assert.deepEqual(p.errors, []); await ctx.close();
});
