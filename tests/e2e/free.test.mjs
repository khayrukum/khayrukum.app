// FRE-01…06: «التسميع الحر» on «المصحف», with Chromium's fake microphone and a stand-in for the speech worker (the model
// itself is not in the test build). The stand-in "hears" pieces of Quran text, written plain, at chosen moments; the texts
// are built here from data/quran/find.json (Tanzil), never typed.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { start as planStart, today } from '../../site/assets/js/core/hifz-logic.js';
import { gradeOf } from '../../site/assets/js/core/free-logic.js';
import { gradeOfPage } from '../../site/assets/js/core/recite-page.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');   // KH_DIST: a scratch build
const COPY = fs.mkdtempSync(path.join(os.tmpdir(), 'khayrukum-free-e2e-'));
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'));
const FIND = json('data/quran/find.json'), META = json('data/quran/meta.json');
const ISTI = 'اعوذ بالله من الشيطان الرجيم';
const vw = (s, a) => FIND.suras[s - 1].split('|')[a - 1].split(' ');
const vt = (s, a) => vw(s, a).join(' ');
const pgOf = (s, a) => { let p = 1; META.pages.forEach((x, i) => { if (x[0] < s || (x[0] === s && x[1] <= a)) p = i + 1; }); return p; };
const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
const FREE = 'تسميع حر', STOP = 'انتهيت', AGAIN = 'سمّع مرة أخرى', NOTE = 'يُحفظ في «اختبار أي مدى» والسجل تقدير كل آية قُرئت كاملة';

let srvC, srvD, BASEC, BASED, browser, browserDeny; const open = new Set();
// pieces: [{ at: number of pcm blocks heard so far (about 85 ms each), text, lost: the model failed on it (REC-28) }]
// end: 'error' — the last call fails
const workerSrc = (pieces, end = 'heard') => `const P = ${JSON.stringify(pieces)}; let id = 0, n = 0;
self.onmessage = ({ data: m }) => {
  if (m.type === 'load') self.postMessage({ type: 'ready' });
  else if (m.type === 'start') { id = m.id; n = 0; }
  else if (m.type === 'pcm') { n++; for (const p of P) if (p.at === n) self.postMessage({ type: 'part', id, marks: '', known: [], text: p.text || '', lost: p.lost }); }
  else if (m.type === 'end') self.postMessage({ type: '${end}', id: m.id, message: 'out of memory', text: '', ms: 5 });
};`;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srvD = createServer(DIST); await new Promise(r => srvD.listen(0, r)); BASED = `http://localhost:${srvD.address().port}/`;
  fs.cpSync(DIST, COPY, { recursive: true });
  fs.writeFileSync(path.join(COPY, 'data/asr.json'), JSON.stringify({ model: 'test', bytes: 1000 }));
  fs.writeFileSync(path.join(COPY, 'assets/js/rec/worker.js'), workerSrc([]));
  const cfg = JSON.parse(fs.readFileSync(path.join(COPY, 'config.json'), 'utf8')); cfg.mushaf = { ...(cfg.mushaf || {}), enabled: true };
  fs.writeFileSync(path.join(COPY, 'config.json'), JSON.stringify(cfg));
  srvC = createServer(COPY); await new Promise(r => srvC.listen(0, r)); BASEC = `http://localhost:${srvC.address().port}/`;
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  browserDeny = await chromium.launch({ args: ['--use-fake-device-for-media-stream'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); await browserDeny?.close(); srvC?.close(); srvD?.close(); fs.rmSync(COPY, { recursive: true, force: true }); });

// a mushaf page with the stand-in worker hearing `pieces`; `seed` runs in the page before anything else (IndexedDB)
async function mk(pieces, { br = browser, mic = true, seed = null, url = BASEC, touch = false, end } = {}) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block', ...(mic ? { permissions: ['microphone'] } : {}) }); open.add(ctx);
  await ctx.route('**/assets/js/rec/worker.js', r => r.fulfill({ body: workerSrc(pieces, end), contentType: 'text/javascript', headers: { 'Cross-Origin-Embedder-Policy': 'require-corp' } })); // a worker of an isolated page must carry COEP (REC-16)
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { ...(x.mushaf || {}), enabled: true }; r.fulfill({ json: x }); });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  if (seed) await p.addInitScript(seed.fn, seed.arg);
  return { ctx, p, url };
}
const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
const events = p => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('events').objectStore('events').getAll(); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }));
const colour = p => p.evaluate(() => [...document.querySelectorAll('.mt-pg:not(.alt) .w')].map(w => { const c = getComputedStyle(w).color; return { v: w.dataset.v, i: +w.dataset.i, n: +w.dataset.n || 1, cls: w.className, c, clear: /^rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)$/.test(c) || c === 'transparent' }; }));
const items = (all, v) => all.filter(x => x.v === v);
const status = p => p.textContent('#muFrS');
// MSH-22: the button is the sign of a microphone with its name («تسميع حر», «سمّع مرة أخرى»); while reciting it is the word «انتهيت»
const name = p => p.$eval('#muFree', x => x.getAttribute('aria-label') || x.textContent.trim());
// an assertion that records its failure and lets the test go on, so that one defect does not hide the ones after it;
// the test fails at the end when any was recorded
const soft = (F, name, fn) => { try { fn(); } catch (e) { F.push(name + ': ' + String(e.message).split('\n').slice(0, 2).join(' ').slice(0, 600)); } };
const sheetOpen = p => p.locator('#muTaf').isVisible();

test('FRE-01: «تسميع حر» is under the pages where the voice check is, and nowhere in a build without the model', async () => {
  const { p } = await mk([]);
  await p.goto(BASEC + 'mushaf/?p=5'); await p.waitForSelector('.mt-pg:not(.alt) .w');
  await p.waitForSelector('#muFree', { state: 'visible', timeout: 5000 });
  assert.equal(await name(p), FREE);
  // MSH-22: it is one of the signs of the strip at the foot (no bar of its own at the top), named for a screen reader and a pointer
  assert.deepEqual(await p.$eval('#muFree', x => [x.closest('.mt-nav') !== null, x.title, x.querySelector('svg use')?.getAttribute('href').split('#')[1], x.querySelector('svg').getAttribute('aria-hidden'), document.querySelector('#muFr')]), [true, FREE, 'i-mic', 'true', null]);
  assert.equal(await p.locator('#muFrS').isHidden(), true, 'no status line while there is nothing to say');
  // (NFR-A11Y: it is in the page all the same — not `hidden`, empty, 0 px — so that a screen reader announces what it says later)
  assert.deepEqual(await p.$eval('#muFrS', x => [x.getAttribute('role'), x.hidden, getComputedStyle(x).display !== 'none', x.textContent, x.getBoundingClientRect().height]), ['status', false, true, '', 0]);
  assert.ok(!(await p.evaluate(() => document.body.classList.contains('mu-free'))));
  assert.deepEqual(p.errors, []);
  // the plain build: no data/asr.json, so no row
  const b = await mk([], { url: BASED });
  await b.p.goto(BASED + 'mushaf/?p=5'); await b.p.waitForSelector('.mt-pg:not(.alt) .w'); await b.p.waitForTimeout(800);
  assert.equal(await b.p.locator('#muFree').isHidden(), true);
  assert.deepEqual(b.p.errors, []);
});

test('FRE-02/03/04/05: the place is found, the page turned to it, the words appear with their marks, the result sheet and what is kept', async () => {
  const F = [], w255 = vw(2, 255), w256 = vw(2, 256), drop = 10, w256x = w256.filter((_, i) => i !== drop);
  const { p } = await mk([{ at: 8, text: ISTI + ' ' + w255.join(' ') }, { at: 40, text: w256x.join(' ') }]);
  await p.goto(BASEC + 'mushaf/?p=5'); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
  await p.click('#muFree');
  assert.ok(await p.evaluate(() => document.body.classList.contains('mu-free')), 'body.mu-free');
  assert.equal(await name(p), STOP);
  // MSH-22: while reciting the strip is the status line over the controls — «→», the meter, «انتهيت», «ملء الشاشة», «←» — and no more
  { const st = await p.evaluate(() => { const r = x => x.getBoundingClientRect(), nav = document.querySelector('.mt-nav'), s = document.querySelector('#muFrS'), on = [...nav.children].filter(x => x.id && !x.hidden && getComputedStyle(x).display !== 'none');   // (not the first visit's hint, MSH-19)
      return { h: r(nav).height, says: s.textContent.length > 3 && !s.hidden, above: on.filter(x => x !== s).every(x => r(x).top >= r(s).bottom - 0.5), ids: on.map(x => x.id).join(' '), stop: [r(document.querySelector('#muFree')).height, getComputedStyle(document.querySelector('#muFree')).backgroundColor] }; });
    assert.ok(st.h <= 68 && st.says && st.above, 'the strip while reciting: ' + JSON.stringify(st)); assert.equal(st.ids, 'muPrev muFrS muFrM muFree muFull muNext'); assert.ok(st.stop[0] >= 44 && st.stop[1] !== 'rgba(0, 0, 0, 0)', '«انتهيت» is a filled button of 44 px'); }
  // the level meter shows that the microphone hears (owner 2026-12-10: «مفيش حاجة تبين ان الصوت شغال»): visible, with a track, and it moves
  { const m = await p.locator('#muFrM').boundingBox(); assert.ok(m && m.width >= 40 && m.height >= 4, 'the meter is drawn: ' + JSON.stringify(m)); }
  await p.waitForFunction(() => document.querySelector('#muFrL').getBoundingClientRect().width > 2, null, { timeout: 5000 });
  // FRE-05: the reciter's player is hidden while the mode is on (also when something would show it)
  assert.equal(await p.locator('#muPlay').isVisible(), false, '#muPlay not visible while mu-free');
  assert.equal(await p.evaluate(() => { const b = document.querySelector('#muPlay'); b.hidden = false; return getComputedStyle(b).display; }), 'none', '#muPlay has display:none while mu-free even when not [hidden]');
  { const all = await colour(p); assert.ok(all.length > 20); assert.ok(all.every(x => x.clear), 'every word transparent before anything is heard: ' + JSON.stringify(all.filter(x => !x.clear).slice(0, 3))); }
  // piece 1
  const pg = pgOf(2, 255); assert.equal(pg, 42);
  await p.waitForFunction(() => document.body.classList.contains('mu-at'), null, { timeout: 15000 }).catch(async e => { console.log('STATUS', await status(p), p.errors); throw e; });
  await p.waitForFunction(q => document.querySelector('.mt-pg:not(.alt)')?.dataset.p === String(q), pg, { timeout: 5000 });
  assert.equal(await p.getAttribute('.mt-pg:not(.alt)', 'data-p'), String(pg));
  assert.match(await status(p), /البقرة/);
  let all = await colour(p);
  const it255 = items(all, '2:255').filter(x => x.i + x.n - 1 <= w255.length);
  assert.ok(it255.length >= 40, 'the word items of 2:255: ' + it255.length);
  soft(F, 'FRE-03 2:255 words', () => assert.ok(it255.every(x => / fo\b/.test(x.cls) && !x.clear), 'every word of 2:255 right (class fo) and shown; observed ' + it255.filter(x => / fo\b/.test(x.cls)).length + ' of ' + it255.length + ' with fo, ' + it255.filter(x => x.clear).length + ' still transparent'));
  // FRE-08: the verses of the page before where he began are shown, unjudged; those after still hidden
  for (const v of ['2:253', '2:254']) { const it = items(all, v); assert.ok(it.length > 0); assert.ok(it.every(x => !x.clear && / fb\b/.test(x.cls) && !/ f[onwm]\b/.test(x.cls)), v + ' shown before the start, unmarked'); }
  { const it = items(all, '2:256'); assert.ok(it.length > 0); assert.ok(it.every(x => x.clear && !/ f[onwmb]\b/.test(x.cls)), '2:256 (not yet recited) still hidden'); }
  // a tap while reciting picks nothing and opens no tafsir
  await p.locator('.mt-pg:not(.alt) .w[data-v="2:254"]').first().click();
  assert.equal(await sheetOpen(p), false, 'no tafsir sheet while reciting');
  assert.equal(await p.locator('.w.on').count(), 0, 'nothing marked');
  // piece 2: one word left out
  await p.waitForSelector('.w[data-v="2:256"].fm', { timeout: 15000 });
  all = await colour(p);
  const it256 = items(all, '2:256').filter(x => x.i + x.n - 1 <= w256.length);
  assert.equal(it256.length, w256.length, 'items of 2:256 (one per word)');
  assert.deepEqual(it256.filter(x => / fm\b/.test(x.cls)).map(x => x.i), [drop + 1], 'the word left out is «not recited»');
  soft(F, 'FRE-03 2:256 words', () => assert.ok(it256.filter(x => x.i !== drop + 1).every(x => / fo\b/.test(x.cls)), 'the others of 2:256 right (fo); observed ' + it256.filter(x => x.i !== drop + 1 && / fo\b/.test(x.cls)).length + ' of ' + (it256.length - 1) + ' with fo'));
  // the end-of-verse number glyph is no word: observe what it took (it must not carry the next verse's mark)
  // «انتهيت»
  const exp = { a: gradeOf('o'.repeat(w255.length)), b: gradeOf('o'.repeat(drop) + 'm' + 'o'.repeat(w256.length - drop - 1)) };
  assert.deepEqual([exp.a, exp.b], ['ok', 'mid']);
  await p.click('#muFree');
  await p.waitForSelector('#muTaf:not([hidden])', { timeout: 15000 });
  const sheet = p.locator('#muTaf'); const txt = (await sheet.textContent()).replace(/\s+/g, ' ');
  assert.ok(txt.includes('نتيجة التسميع الحر'), txt);
  assert.deepEqual(await sheet.locator('[data-fv]').evaluateAll(x => x.map(e => e.dataset.fv)), ['2:255', '2:256'], 'verses recited whole only');
  assert.ok(txt.includes('الآيات المكتملة: ٢ – صحيح ١، متردد ١، خطأ ٠'), 'the counts: ' + txt);
  assert.ok(txt.includes(NOTE), 'the note: ' + txt);
  // TST-144 e (MSH-24): the result is not a verse's sheet: a tap outside it leaves it («تم» closes it, NFR-FEEL-04)
  await p.locator('.mt-pg:not(.alt) .ph').click();
  assert.equal(await sheetOpen(p), true, 'the result stays on a tap outside it');
  // kept (FRE-05): every verse recited whole, under the verse before it — also the first of the stretch (owner 2026-12-12):
  // 2:255 under «2:254», 2:256 under «2:255»; two history events
  await p.waitForFunction(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('quiz:g'); g.onsuccess = () => { q.result.close(); res(!!g.result && Object.keys(g.result).length >= 2); }; }; }), null, { timeout: 5000 });
  assert.deepEqual(await kv(p, 'quiz:g'), { '2:254': exp.a, '2:255': exp.b });
  let ev = (await events(p)).filter(e => !e.deleted);
  assert.deepEqual(ev.map(e => [e.qid, e.g, e.tool, e.src, e.type]).sort(), [['q/2:254/next', exp.a, 'exam', 'quran', 'next'], ['q/2:255/next', exp.b, 'exam', 'quran', 'next']]);
  const sess1 = ev[0].session; assert.ok(typeof sess1 === 'string' && sess1.length > 3, 'session id: ' + sess1);
  // «سمّع مرة أخرى»: a second recitation of the same → the same qid in a session of its own is a new event
  assert.equal(await name(p), AGAIN);
  await p.click('#muFree');
  assert.equal(await sheet.isHidden(), true, 'the sheet is hidden when it starts again');
  assert.equal(await name(p), STOP);
  await p.waitForTimeout(6000); // the second piece comes after about 40 blocks (3.5 s), whatever the first run left on the page
  await p.waitForSelector('.w[data-v="2:256"].fm', { timeout: 15000 });
  await p.click('#muFree');
  await p.waitForSelector('#muTaf:not([hidden])', { timeout: 15000 });
  ev = (await events(p)).filter(e => !e.deleted && e.qid === 'q/2:255/next');
  soft(F, 'second recitation: two events for q/2:255/next', () => assert.equal(ev.length, 2, JSON.stringify(ev.map(e => [e.qid, e.session, e.g]))));
  soft(F, 'second recitation: sessions differ', () => assert.equal(new Set(ev.map(e => e.session)).size, ev.length, JSON.stringify(ev.map(e => e.session))));
  assert.deepEqual(await kv(p, 'quiz:g'), { '2:254': exp.a, '2:255': exp.b });
  // a tap on a verse turns to its page
  await sheet.locator('[data-fv="2:256"]').click();
  await p.waitForTimeout(300);
  assert.equal(await p.getAttribute('.mt-pg:not(.alt)', 'data-p'), String(pgOf(2, 256)));
  assert.equal(await sheet.isVisible(), true, 'the sheet stays');
  // «تم»
  await p.click('#muFrX');
  assert.equal(await sheet.isHidden(), true);
  assert.ok(!(await p.evaluate(() => document.body.classList.contains('mu-free'))), 'mu-free gone');
  assert.equal(await name(p), FREE);
  all = await colour(p); assert.ok(all.every(x => !x.clear), 'the words are visible again');
  soft(F, 'page errors', () => assert.ok(!p.errors.length, JSON.stringify(p.errors)));
  assert.deepEqual(F, []);
});

// «خطة الحفظ» with page PG in it, written before the page's own script runs
function planSeed(PG) {
  const T = today(), state = planStart({ groups: [{ pages: [PG], str: 'strong' }], preset: 'normal', min: 40, nw: 2, sday: 0, partner: false, anchor: null }, T);
  const seed = { arg: state, fn: st => { const r = indexedDB.open('khayrukum', 1); r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); const ev = db.createObjectStore('events', { keyPath: 'id' }); ev.createIndex('t', 't'); ev.createIndex('qid', 'qid'); ev.createIndex('src', 'src'); }; r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'plan:hifz'); tx.oncomplete = () => r.result.close(); }; } };
  return seed;
}

test('FRE-05 plan: every verse of a page of «خطة الحفظ» recited → a review by voice, the page graded in the plan', async () => {
  const F = [], PG = 604, vs = []; // the verses of the page, from the metadata
  for (let s = 112; s <= 114; s++) for (let a = 1; a <= META.suras[s - 1].ayas; a++) vs.push([s, a]);
  assert.deepEqual(META.pages[PG - 1], [112, 1]);
  const seed = planSeed(PG);
  const bySura = s => vs.filter(v => v[0] === s).map(v => vt(v[0], v[1])).join(' ');
  const { p } = await mk([{ at: 8, text: ISTI + ' ' + bySura(112) }, { at: 30, text: bySura(113) }, { at: 52, text: bySura(114) }], { seed });
  await p.goto(BASEC + 'mushaf/?p=' + PG); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
  assert.ok(await kv(p, 'plan:hifz'), 'the plan is seeded');
  await p.click('#muFree');
  await p.waitForFunction(() => document.querySelector('#muFrS').textContent.includes('الناس'), null, { timeout: 20000 }).catch(async e => { console.log('STATUS', await status(p), await colour(p).then(a => a.map(x => x.cls.slice(-3)).join('|')), p.errors); throw e; });
  await p.click('#muFree');
  await p.waitForSelector('#muTaf:not([hidden])', { timeout: 15000 });
  const txt = (await p.textContent('#muTaf')).replace(/\s+/g, ' ');
  assert.deepEqual(await p.locator('#muTaf [data-fv]').evaluateAll(x => x.map(e => e.dataset.fv)), vs.map(v => v.join(':')), 'all 15 verses of the page listed');
  // the page's own grade (PLN-21 gradeOfPage of all its marks, not a verse's rule), named in the sheet
  const NW = vs.reduce((n, v) => n + vw(v[0], v[1]).length, 0), PGRADE = gradeOfPage('o'.repeat(NW)), LABEL = { ok: 'متقن', mid: 'متردد', bad: 'ضعيف' }[PGRADE];
  soft(F, 'the sheet names the page with its grade', () => assert.ok(txt.includes(`حُسبت مراجعةً بالصوت في خطة الحفظ: ص ٦٠٤ (${LABEL})`), 'expected «ص ٦٠٤ (' + LABEL + ')»; ' + txt));
  await p.waitForFunction(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('plan:hifz'); g.onsuccess = () => { q.result.close(); res(g.result?.day?.g?.[604] != null); }; }; }), null, { timeout: 5000 });
  const st = await kv(p, 'plan:hifz');
  assert.ok(st.day.g[PG], 'day.g[604] set: ' + JSON.stringify(st.day.g));
  soft(F, 'day.g[604] is gradeOfPage of the page\'s marks', () => assert.equal(st.day.g[PG], PGRADE));
  // quiz:g: the grade of every verse of the page, the first one recited (112:1) too, under the verse BEFORE it (across suras: «111:5» for 112:1, «112:4» for 113:1)
  const keys = ['111:5', ...vs.slice(0, -1).map(v => v.join(':'))], q = await kv(p, 'quiz:g');
  assert.equal(keys.length, 15); assert.ok(keys.includes('111:5') && keys.includes('112:4') && keys.includes('113:5') && !keys.includes('114:6'));
  assert.deepEqual(Object.keys(q || {}).sort(), keys.slice().sort(), 'quiz:g keys');
  soft(F, 'quiz:g grades of whole clean verses', () => assert.ok(Object.values(q).every(g => g === 'ok'), JSON.stringify(q)));
  const ev = (await events(p)).filter(x => !x.deleted);
  assert.deepEqual(ev.map(x => x.qid).sort(), keys.map(k => `q/${k}/next`).sort(), 'one history event per kept verse');
  assert.equal(new Set(ev.map(x => x.session)).size, 1, 'all events of a recitation share one session id: ' + JSON.stringify([...new Set(ev.map(x => x.session))]));
  const e = st.log.filter(x => x.p === PG).at(-1);
  assert.equal(e?.src, 'voice'); assert.equal(e.g, st.day.g[PG]); assert.equal(e.w, 1);
  soft(F, 'page errors', () => assert.ok(!p.errors.length, JSON.stringify(p.errors)));
  assert.deepEqual(F, []);
});

test('FRE-05: a verse skipped whole (2:255, then 2:257) shows «لم تُقرأ» and gets no grade; nothing is kept', async () => {
  const F = [];
  assert.deepEqual([pgOf(2, 255), pgOf(2, 256), pgOf(2, 257)], [42, 42, 43]);
  const { p } = await mk([{ at: 8, text: ISTI + ' ' + vt(2, 255) }, { at: 40, text: vt(2, 257) }]);
  await p.goto(BASEC + 'mushaf/?p=42'); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
  await p.click('#muFree');
  await p.waitForFunction(() => { const s = document.querySelector('#muFrS').textContent; return /البقرة/.test(s) && document.querySelector('.w[data-v="2:257"].fo') && true; }, null, { timeout: 20000 }).catch(async e => { console.log('STATUS', await status(p), p.errors); throw e; });
  await p.click('#muFree');
  await p.waitForSelector('#muTaf:not([hidden])', { timeout: 15000 });
  const sheet = p.locator('#muTaf'), txt = (await sheet.textContent()).replace(/\s+/g, ' ');
  assert.deepEqual(await sheet.locator('[data-fv]').evaluateAll(x => x.map(e => e.dataset.fv)), ['2:255', '2:256', '2:257']);
  const b = sheet.locator('[data-fv="2:256"]'); assert.ok((await b.textContent()).includes('لم تُقرأ'), 'the button of 2:256: ' + await b.textContent());
  assert.ok(!(await b.textContent()).includes('متقن') && !(await b.textContent()).includes('خطأ'), 'no grade on the skipped verse');
  assert.ok(/ skip\b/.test(await b.getAttribute('class') + ' '), 'class skip: ' + await b.getAttribute('class'));
  for (const v of ['2:255', '2:257']) assert.ok(!(await sheet.locator(`[data-fv="${v}"]`).textContent()).includes('لم تُقرأ'), v);
  assert.ok(txt.includes('الآيات المكتملة: ٢ – صحيح ٢، متردد ٠، خطأ ٠'), 'the counts (the skipped verse is not counted): ' + txt);
  assert.ok(txt.includes('لم تُقرأ ١'), 'the sheet counts the verse not recited: ' + txt);
  // the two verses recited whole are kept, each under the verse before it; the skipped verse gives no grade
  await p.waitForFunction(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('quiz:g'); g.onsuccess = () => { q.result.close(); res(!!g.result && Object.keys(g.result).length >= 2); }; }; }), null, { timeout: 5000 });
  assert.deepEqual(Object.keys((await kv(p, 'quiz:g')) || {}).sort(), ['2:254', '2:256'], 'quiz:g: 2:255 under 2:254, 2:257 under 2:256, nothing for the skipped 2:256');
  assert.deepEqual((await events(p)).filter(e => !e.deleted).map(e => e.qid).sort(), ['q/2:254/next', 'q/2:256/next'], 'two history events');
  soft(F, 'page errors', () => assert.ok(!p.errors.length, JSON.stringify(p.errors)));
  assert.deepEqual(F, []);
});

test('FRE-06: nothing heard that has a place → a plain message, no sheet, the mushaf shown again; a refused microphone says so', async () => {
  const F = [], bas = 'بسم الله الرحمن الرحيم';
  const { p } = await mk([{ at: 8, text: bas }, { at: 20, text: bas }]);
  await p.goto(BASEC + 'mushaf/?p=5'); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
  await p.click('#muFree');
  await p.waitForTimeout(2800);
  await p.click('#muFree');
  await p.waitForFunction(() => document.querySelector('#muFrS').textContent.includes('لم أتعرّف موضع ما قرأت'), null, { timeout: 15000 }).catch(async e => { console.log('STATUS', await status(p)); throw e; });
  assert.ok((await status(p)).includes('لم أتعرّف موضع ما قرأت'));
  assert.equal(await p.locator('#muTaf').isHidden(), true, 'no sheet');
  assert.ok(!(await p.evaluate(() => document.body.classList.contains('mu-free'))));
  assert.equal(await name(p), FREE);
  assert.ok((await colour(p)).every(x => !x.clear), 'the words are visible again');
  soft(F, 'page errors (none heard)', () => assert.ok(!p.errors.length, JSON.stringify(p.errors)));
  // a microphone that is not allowed
  const d = await mk([], { br: browserDeny, mic: false });
  await d.p.goto(BASEC + 'mushaf/?p=5'); await d.p.waitForSelector('.mt-pg:not(.alt) .w'); await d.p.waitForSelector('#muFree', { state: 'visible' });
  await d.p.click('#muFree');
  await d.p.waitForFunction(() => /لم يُسمح بالميكروفون|تعذّر فتح الميكروفون/.test(document.querySelector('#muFrS').textContent), null, { timeout: 15000 }).catch(async e => { console.log('STATUS', await status(d.p), d.p.errors); throw e; });
  assert.match(await status(d.p), /(لم يُسمح بالميكروفون|تعذّر فتح الميكروفون)[^(]*\(\w+Error/); // REC-13: the refusal says what the browser said (here it has no microphone to give)
  assert.ok(!(await d.p.evaluate(() => document.body.classList.contains('mu-free'))), 'mushaf shown again');
  assert.equal(await name(d.p), FREE);
  assert.ok((await colour(d.p)).every(x => !x.clear), 'the words are visible again');
  soft(F, 'page errors (refused microphone)', () => assert.ok(!d.p.errors.length, JSON.stringify(d.p.errors)));
  assert.deepEqual(F, []);
});

test('MSH-21 with FRE-03: the phone turned sideways and back while reciting — the recitation goes on, the marks, the status and the bars stay', async () => {
  const { p } = await mk([{ at: 8, text: ISTI + ' ' + vw(2, 255).join(' ') }], { touch: true });
  await p.goto(BASEC + 'mushaf/?p=42'); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
  await p.click('#muFree'); await p.waitForFunction(() => document.body.classList.contains('mu-at'), null, { timeout: 15000 });
  await p.waitForFunction(() => document.querySelectorAll('.mt-pg[data-p="42"] .w.fo').length > 20);
  const now = () => p.evaluate(() => ({ marks: [...document.querySelectorAll('.mt-pg[data-p="42"] .w')].map(w => w.className.replace(/ ?\bon\b/, '')).join('|'), free: document.body.classList.contains('mu-free'), imm: document.body.classList.contains('mt-imm'), idle: document.body.classList.contains('mt-idle'), btn: document.querySelector('#muFree').textContent.trim(), says: document.querySelector('#muFrS').textContent, meter: !document.querySelector('#muFrM').hidden, sheet: !document.querySelector('#muTaf').hidden }));
  const a = await now(); assert.deepEqual([a.free, a.imm, a.btn, a.meter, a.sheet], [true, false, STOP, true, false]); assert.match(a.says, /البقرة/);
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(3500);
  const b = await now(); assert.deepEqual(b, { ...a, imm: true }, 'sideways: the layout only');
  assert.ok(await p.locator('#muFree').isVisible() && await p.evaluate(() => { const r = document.querySelector('#muFree').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e?.id === 'muFree'; }), '«انتهيت» is in view and can be tapped (the bars stay while reciting, MSH-17)');
  // MSH-22: sideways the controls stand beside the pages — «انتهيت», the meter and the status over no page, the strip 0 px high, and no room taken from the faces for it
  assert.deepEqual(await p.evaluate(() => { const r = x => x.getBoundingClientRect(), pgs = [...document.querySelectorAll('.mt-pg')].map(r), l = Math.min(...pgs.map(x => x.left)), rt = Math.max(...pgs.map(x => x.right));
    const beside = s => { const c = r(document.querySelector(s)); return c.width > 0 && (c.right <= l + 0.5 || c.left >= rt - 0.5) && c.top >= 0 && c.bottom <= innerHeight; };
    return [beside('#muFree'), beside('#muFrM'), beside('#muFrS'), r(document.querySelector('.mt-nav')).height, document.body.style.getPropertyValue('--nb'), pgs.length, pgs.every(g => Math.abs(g.height - innerHeight) < 1)]; }), [true, true, true, 0, '', 2, true], 'the controls are beside the faces, which keep the whole height');
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(600);
  assert.deepEqual(await now(), a, 'upright again: as it was');
  assert.equal(await p.getAttribute('.mt-pg:not(.alt)', 'data-p'), '42');
  assert.deepEqual(p.errors, []);
});

// MSH-22 (reviewer 2026-12-26): sideways the status and the page's chip have the same place — one of them is shown
test('MSH-22 with FRE-06: sideways 667×375 — after a refused microphone and after «nothing recognised» the message stands where the page chip stood, alone, whole on the screen and under the page button', async () => {
  const look = p => p.evaluate(() => { const r = x => { const e = document.querySelector(x), b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, shown: !e.hidden && getComputedStyle(e).display !== 'none' && b.height > 0 }; }, s = document.querySelector('#muFrS'), c = getComputedStyle(s);
    const S = r('#muFrS'), others = ['#muInfo', '#muPrev', '#muHome', '#muNext', '#muFree', '#muFrM', '#muPlay'].map(x => [x, r(x)]).filter(x => x[1].shown), pgs = [...document.querySelectorAll('.mt-pg .mu-ln')].map(x => x.getBoundingClientRect());
    const mid = document.elementFromPoint((S.l + S.r) / 2, (S.t + S.b) / 2);
    return { text: s.textContent, S, chip: r('#muInfo').shown, touches: others.filter(([, o]) => S.l < o.r && S.r > o.l && S.t < o.b && S.b > o.t).map(x => x[0]), prevB: r('#muPrev').b, on: S.l >= 0 && S.r <= innerWidth && S.t >= 0 && S.b <= innerHeight, overPage: pgs.some(g => S.l < g.right && S.r > g.left), seen: mid === s, more: s.scrollHeight - s.clientHeight, scrolls: c.overflowY, live: s.getAttribute('role'), W: innerWidth, H: innerHeight }; });
  const check = (v, at) => {
    assert.deepEqual([v.W, v.H], [667, 375]); assert.ok(v.S.shown && v.seen, `${at}: the message is shown (${JSON.stringify(v.S)})`);
    assert.equal(v.chip, false, at + ': the page chip is not drawn under it'); assert.deepEqual(v.touches, [], at + ': it touches no control');
    assert.ok(v.on && !v.overPage, `${at}: whole on the screen, over no page (${JSON.stringify(v.S)})`);
    assert.ok(v.S.t >= v.prevB + 4, `${at}: under the page button (${v.S.t} ≥ ${v.prevB})`);
    assert.ok(v.more <= 1 || v.scrolls === 'auto', `${at}: what does not fit is scrolled to, not lost (${v.more} px more, overflow ${v.scrolls})`);
  };
  // 1. a refused microphone: a long message, with what the browser said
  const d = await mk([], { br: browserDeny, mic: false, touch: true }); await d.p.setViewportSize({ width: 667, height: 375 });
  await d.p.goto(BASEC + 'mushaf/?p=42'); await d.p.waitForSelector('.mt-pg .w', { state: 'attached' }); await d.p.waitForSelector('#muFree', { state: 'visible' });
  assert.equal(await d.p.evaluate(() => document.body.classList.contains('mt-imm')), true, 'sideways: the layout of «ملء الشاشة»');
  const chip0 = await d.p.$eval('#muInfo', x => { const b = x.getBoundingClientRect(); return [b.right, b.bottom, x.textContent]; });
  await d.p.click('#muFree');
  await d.p.waitForFunction(() => /لم يُسمح بالميكروفون|تعذّر فتح الميكروفون/.test(document.querySelector('#muFrS').textContent) && !document.body.classList.contains('mu-free'), null, { timeout: 15000 });
  const a = await look(d.p); assert.ok(a.text.length > 40, `a long message (${a.text.length} letters)`); check(a, 'a refused microphone');
  assert.ok(Math.abs(a.S.r - chip0[0]) < 1 && Math.abs(a.S.b - chip0[1]) < 1, 'it stands where the chip stood');
  if (a.more > 1) { await d.p.$eval('#muFrS', x => { x.scrollTop = 1e4; }); assert.ok(await d.p.$eval('#muFrS', x => x.scrollTop > 0 && x.scrollTop + x.clientHeight >= x.scrollHeight - 1), 'its end can be scrolled to'); }
  // upright: the message is the line above the strip's controls, and the page's words are between the buttons again
  await d.p.setViewportSize({ width: 375, height: 667 }); await d.p.waitForTimeout(600);
  const u = await d.p.evaluate(() => { const r = x => document.querySelector(x).getBoundingClientRect(), s = document.querySelector('#muFrS'); return { chip: getComputedStyle(document.querySelector('#muInfo')).display !== 'none' && r('#muInfo').height > 0, above: r('#muFrS').bottom <= r('#muInfo').top + 0.5 && r('#muFrS').bottom <= r('#muPrev').top + 0.5, whole: s.scrollHeight <= s.clientHeight + 1 && r('#muFrS').top >= 0, style: s.getAttribute('style') || '' }; });
  assert.deepEqual(u, { chip: true, above: true, whole: true, style: '' }, 'upright: both, the message above');
  // the page turned: the failure is over with the page it was said on (the reviewer's note, 2026-12-26) — nothing left over the chip
  await d.p.setViewportSize({ width: 844, height: 390 }); await d.p.waitForTimeout(600);
  await d.p.click('#muNext'); await d.p.waitForFunction(() => document.querySelector('.mt-pg')?.dataset.p === '43' || document.querySelector('.mt-pg')?.dataset.p === '44');
  assert.deepEqual(await d.p.evaluate(() => [document.querySelector('#muFrS').textContent, document.querySelector('#muInfo').getBoundingClientRect().height > 0]), ['', true], 'a page turned: the message is gone, the page is said again');
  assert.deepEqual(d.p.errors, []);
  // 2. nothing recognised: a short message, the same place
  const bas = 'بسم الله الرحمن الرحيم', { p } = await mk([{ at: 8, text: bas }, { at: 20, text: bas }], { touch: true }); await p.setViewportSize({ width: 667, height: 375 });
  await p.goto(BASEC + 'mushaf/?p=42'); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForSelector('#muFree', { state: 'visible' });
  await p.click('#muFree'); await p.waitForTimeout(2800); await p.click('#muFree');
  await p.waitForFunction(() => document.querySelector('#muFrS').textContent.includes('لم أتعرّف موضع ما قرأت') && !document.body.classList.contains('mu-free'), null, { timeout: 15000 });
  check(await look(p), 'nothing recognised');
  // «تسميع حر» again: the message gives way to the status of listening, in the same place; the chip stays away while reciting
  await p.click('#muFree'); await p.waitForFunction(() => document.body.classList.contains('mu-free') && !document.querySelector('#muFrS').textContent.includes('لم أتعرّف'));
  const l = await look(p); assert.equal(l.chip, false); assert.ok(l.S.shown && l.on);
  assert.deepEqual(p.errors, []);
});

// ---------- FRE-09 (REC-28; TST-154): a piece the model failed on — its words «لم تُسمَع», no grade for their verse ----------
const UNHEARD = 'لم تُسمَع', LINE = 'لم يُسمع جزء', SOME = 'لم يُسمع جزء من تلاوتك.', line = k => `${LINE} (كلماته: ${ar(k)}). أعد تسميعه.`;
const ar = k => String(k).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const gradeKeys = async p => Object.keys((await kv(p, 'quiz:g')) || {}).sort();
const kept = p => p.waitForFunction(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('quiz:g'); g.onsuccess = () => { q.result.close(); res(!!g.result && Object.keys(g.result).length >= 1); }; }; }), null, { timeout: 5000 });
const qids = async p => (await events(p)).filter(e => !e.deleted).map(e => e.qid).sort();
// every text the status line has said
const listen = p => p.evaluate(() => { window.said = []; new MutationObserver(() => window.said.push(document.querySelector('#muFrS').textContent)).observe(document.querySelector('#muFrS'), { childList: true, characterData: true, subtree: true }); });
async function recite(pieces, pg, until, opt) {
  const m = await mk(pieces, opt), { p } = m;
  await p.goto(BASEC + 'mushaf/?p=' + pg); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' }); await listen(p);
  await p.click('#muFree');
  await p.waitForSelector(until, { state: 'attached', timeout: 20000 }).catch(async e => { console.log('STATUS', await status(p), p.errors); throw e; });
  await p.waitForTimeout(opt?.wait || 1200);   // (the pieces after the one waited for, when they add nothing to see)
  await p.click('#muFree');
  await p.waitForSelector('#muTaf:not([hidden])', { timeout: 15000 });
  return m;
}
const words = async (p, v) => (await colour(p)).filter(x => x.v === v);
const faces = p => p.$$eval('.mt-pg', x => x.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }));
// the sheet as the reader has it: inside the screen, nothing wider than the screen
const fitsIn = p => p.evaluate(() => { const r = document.querySelector('#muTaf').getBoundingClientRect(); return r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && r.height > 80 && document.documentElement.scrollWidth <= innerWidth; });
const MIDDLE = [{ at: 8, text: ISTI + ' ' + vt(2, 255) }, { at: 35, lost: true }, { at: 62, text: vt(2, 257) }];
async function checkMiddle(p) {
  const sheet = p.locator('#muTaf'), n256 = vw(2, 256).length;
  assert.equal((await sheet.locator('[role=alert]').textContent()).trim(), line(n256));
  const b = sheet.locator('[data-fv="2:256"]');
  assert.ok((await b.textContent()).endsWith('– ' + UNHEARD), await b.textContent());
  assert.match(await b.getAttribute('class'), /\bg skip\b/);
  assert.ok((await sheet.textContent()).includes('الآيات المكتملة: ٢ – صحيح ٢، متردد ٠، خطأ ٠'));
  assert.ok(!(await sheet.textContent()).includes('لم تُقرأ'), 'nothing is called not recited');
  // keys: the verse before each graded one — 2:255 under 2:254, 2:257 under 2:256; nothing for 2:256 itself (under 2:255)
  await kept(p);
  assert.deepEqual(await gradeKeys(p), ['2:254', '2:256']);
  assert.deepEqual(await qids(p), ['q/2:254/next', 'q/2:256/next']);
  await b.click(); await p.waitForFunction(q => document.querySelector('.mt-pg:not(.alt)')?.dataset.p === String(q), pgOf(2, 256));
  const w = await words(p, '2:256');
  assert.ok(w.length === n256 && w.every(x => / fb fu\b/.test(x.cls) && !x.clear), 'shown, light: ' + w.map(x => x.cls).join('|'));
  assert.equal(await p.locator('.mt-pg .w.fm, .mt-pg .w.fw').count(), 0, 'no word of it is missing or wrong');
  assert.equal(await p.$eval('.w[data-v="2:256"]', x => getComputedStyle(x).opacity), '0.5');
}

test('FRE-09: a piece lost in the middle — «لم تُسمَع», the line with the count, the other verses kept; the same sideways; «سمّع مرة أخرى»', async () => {
  const { p } = await recite(MIDDLE, 42, '.w[data-v="2:257"].fo');
  assert.ok((await p.evaluate(() => window.said)).includes('لم يُسمع آخر مقطع. أكمل.'), 'said while reciting');
  const at = await faces(p);
  assert.ok(await fitsIn(p));
  await checkMiddle(p);
  // turned sideways and back: the sheet, the marks; the faces as they were
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(600);
  assert.ok(await fitsIn(p), 'the sheet fits sideways');
  assert.ok((await p.textContent('#muTaf [role=alert]')).startsWith(LINE));
  assert.ok(await p.locator('.w[data-v="2:256"].fu').count());
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(600);
  assert.equal((await faces(p)).length, at.length);
  assert.equal(await name(p), AGAIN);
  await p.click('#muFree');
  assert.equal(await p.locator('#muTaf').isHidden(), true); assert.equal(await name(p), STOP);
  assert.equal(await p.locator('.w.fu').count(), 0, 'a new recitation: the marks of the last one are gone');
  assert.deepEqual(p.errors, []);
});

test('FRE-09: the first piece lost — the place from the next one, no word left «not heard»: the line without a count; nothing «لم تُقرأ»', async () => {
  const { p } = await recite([{ at: 8, lost: true }, { at: 35, text: vt(2, 256) }], 42, '.w[data-v="2:256"].fo');
  assert.equal((await p.textContent('#muTaf [role=alert]')).trim(), SOME);
  assert.equal(await p.locator('.w.fm, .w.fu, .w.fw').count(), 0);
  await kept(p); assert.deepEqual(await gradeKeys(p), ['2:255']);
  assert.deepEqual(p.errors, []);
});

test('FRE-09: the end fails after the place was found — the rest of the verse «لم تُسمَع», it has no grade, the line', async () => {
  const k = 5, w256 = vw(2, 256);
  const { p } = await recite([{ at: 8, text: ISTI + ' ' + vt(2, 255) }, { at: 35, text: w256.slice(0, k).join(' ') }], 42, '.w[data-v="2:256"].fo', { end: 'error' });
  assert.equal((await p.textContent('#muTaf [role=alert]')).trim(), line(w256.length - k));
  assert.ok((await p.textContent('#muTaf [data-fv="2:256"]')).endsWith('– ' + UNHEARD));
  assert.equal(await p.locator('.w.fm').count(), 0);
  assert.equal(await p.locator('.w[data-v="2:256"].fu').count(), w256.length - k);
  assert.equal(await p.locator('.w[data-v="2:256"].fo').count(), k);
  await kept(p); assert.deepEqual(await gradeKeys(p), ['2:254']);
  assert.deepEqual(p.errors, []);
});

test('FRE-09: the lost part recited again — every verse graded, so no line about it', async () => {
  const { p } = await recite([...MIDDLE, { at: 89, text: vt(2, 256) }, { at: 116, text: vt(2, 257) }], 42, '.w[data-v="2:256"].fo');
  await p.waitForSelector('#muTaf [data-fv="2:256"]');
  assert.equal(await p.locator('#muTaf [role=alert]').count(), 0, await p.textContent('#muTaf'));
  assert.equal(await p.locator('#muTaf [data-fv].skip').count(), 0);
  assert.equal(await p.locator('.w.fu').count(), 0);
  assert.deepEqual(p.errors, []);
});

test('FRE-09: a loss at a verse end, and a far jump after a loss: the line without a count, nothing wrong, no «not heard»', async () => {
  const a = await recite([{ at: 8, text: ISTI + ' ' + vt(2, 255) }, { at: 35, lost: true }], 42, '.w[data-v="2:255"].fo', { wait: 4000 });
  assert.equal((await a.p.textContent('#muTaf [role=alert]')).trim(), SOME);
  assert.equal(await a.p.locator('.w.fu, .w.fm, .w.fw').count(), 0);
  const b = await recite([{ at: 8, text: ISTI + ' ' + [203, 204, 205].map(x => vt(2, x)).join(' ') }, { at: 35, lost: true }, { at: 62, text: [1, 2, 3].map(x => vt(67, x)).join(' ') }], 32, '.w[data-v="2:205"].fo', { wait: 6500 });
  assert.equal((await b.p.textContent('#muTaf [role=alert]')).trim(), SOME);
  assert.deepEqual(await b.p.locator('#muTaf [data-fv]').evaluateAll(x => x.map(e => e.dataset.fv)), ['2:203', '2:204', '2:205']);
  assert.equal(await b.p.locator('.w.fu, .w.fm, .w.fw').count(), 0);
  assert.deepEqual([...a.p.errors, ...b.p.errors], []);
});

test('FRE-09: every piece lost — «تعذّر التصحيح», the mushaf back, nothing kept', async () => {
  const { p } = await mk([{ at: 8, lost: true }, { at: 20, lost: true }], { end: 'error' });
  await p.goto(BASEC + 'mushaf/?p=42'); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
  await p.click('#muFree'); await p.waitForTimeout(2800); await p.click('#muFree');
  await p.waitForFunction(() => document.querySelector('#muFrS').textContent.startsWith('تعذّر التصحيح. أعد المحاولة.') && !document.body.classList.contains('mu-free'), null, { timeout: 15000 });
  assert.equal(await p.locator('#muTaf').isHidden(), true); assert.equal(await name(p), FREE);
  assert.ok((await colour(p)).every(x => !x.clear));
  assert.equal(await kv(p, 'quiz:g'), undefined); assert.deepEqual(await qids(p), []);
  assert.deepEqual(p.errors, []);
});

test('FRE-09 with PLN-21: a page of the plan recited but for one lost piece is not reviewed; its heard verses are kept', async () => {
  const PG = 604, sura = s => Array.from({ length: META.suras[s - 1].ayas }, (_, i) => vt(s, i + 1)).join(' ');
  const { p } = await recite([{ at: 8, text: ISTI + ' ' + sura(112) }, { at: 35, lost: true }, { at: 62, text: sura(114) }], PG, '.w[data-v="114:6"].fo', { seed: planSeed(PG) });
  const txt = await p.textContent('#muTaf');
  assert.ok(!txt.includes('حُسبت مراجعةً') && txt.includes(LINE), txt);
  assert.deepEqual(await p.locator('#muTaf [data-fv].skip').evaluateAll(x => x.map(e => e.dataset.fv)), Array.from({ length: META.suras[112].ayas }, (_, i) => '113:' + (i + 1)));
  await kept(p); await p.waitForTimeout(500);
  assert.equal((await qids(p)).length, META.suras[111].ayas + META.suras[113].ayas);
  const st = await kv(p, 'plan:hifz');
  assert.equal(st.day?.g?.[PG], undefined); assert.ok(!(st.log || []).some(x => x.p === PG && x.src === 'voice'));
  assert.deepEqual(p.errors, []);
});

test('FRE-09 offline: after one visit (the model stood in) the lost piece reads the same', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'khayrukum-free-off-')); let srv;
  try {
    fs.cpSync(COPY, dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets/js/rec/worker.js'), workerSrc(MIDDLE));
    fs.mkdirSync(path.join(dir, 'assets/mushaf'), { recursive: true });
    for (const f of ['bsml.ttf', 'surahs.ttf', ...[39, 40, 41, 42, 43, 44, 45].map(n => `p0${n}.woff2`)]) fs.writeFileSync(path.join(dir, 'assets/mushaf', f), stand);
    // the precache is checked by hash: the files stood in above are listed as they now are (and data/asr.json, which a
    // build with the model lists)
    const sha = f => createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex');
    fs.writeFileSync(path.join(dir, 'sw.js'), fs.readFileSync(path.join(dir, 'sw.js'), 'utf8').replace(/const PRECACHE = (\[.*?\]);/, (_, list) => {
      const all = JSON.parse(list).filter(e => e.url !== 'data/asr.json').concat({ url: 'data/asr.json' });
      return `const PRECACHE = ${JSON.stringify(all.map(e => ({ ...e, sha256: sha(e.url) })))};`;
    }));
    srv = createServer(dir); await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] }); open.add(ctx);
    const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
    await p.goto(base + 'mushaf/?p=42'); await p.evaluate(() => navigator.serviceWorker.ready);
    await p.reload(); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
    await p.waitForFunction(async () => !!(await caches.match(new URL('../data/quran/find.json', location.href).href)), null, { timeout: 15000 });
    await ctx.setOffline(true); await p.reload(); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
    await p.click('#muFree'); await p.waitForSelector('.w[data-v="2:257"].fo', { state: 'attached', timeout: 20000 });
    await p.click('#muFree'); await p.waitForSelector('#muTaf:not([hidden])', { timeout: 15000 });
    await checkMiddle(p);
    assert.deepEqual(p.errors, []);
  } finally { srv?.close(); srv?.closeAllConnections?.(); fs.rmSync(dir, { recursive: true, force: true }); }
});
