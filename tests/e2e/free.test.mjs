// FRE-01…06: «التسميع الحر» on «المصحف», with Chromium's fake microphone and a stand-in for the speech worker (the model
// itself is not in the test build). The stand-in "hears" pieces of Quran text, written plain, at chosen moments; the texts
// are built here from data/quran/find.json (Tanzil), never typed.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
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
// pieces: [{ at: number of pcm blocks heard so far (about 85 ms each), text }]
const workerSrc = pieces => `const P = ${JSON.stringify(pieces)}; let id = 0, n = 0;
self.onmessage = ({ data: m }) => {
  if (m.type === 'load') self.postMessage({ type: 'ready' });
  else if (m.type === 'start') { id = m.id; n = 0; }
  else if (m.type === 'pcm') { n++; for (const p of P) if (p.at === n) self.postMessage({ type: 'part', id, marks: '', known: [], text: p.text }); }
  else if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: '', ms: 5 });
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
async function mk(pieces, { br = browser, mic = true, seed = null, url = BASEC } = {}) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...(mic ? { permissions: ['microphone'] } : {}) }); open.add(ctx);
  await ctx.route('**/assets/js/rec/worker.js', r => r.fulfill({ body: workerSrc(pieces), contentType: 'text/javascript', headers: { 'Cross-Origin-Embedder-Policy': 'require-corp' } })); // a worker of an isolated page must carry COEP (REC-16)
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
// an assertion that records its failure and lets the test go on, so that one defect does not hide the ones after it;
// the test fails at the end when any was recorded
const soft = (F, name, fn) => { try { fn(); } catch (e) { F.push(name + ': ' + String(e.message).split('\n').slice(0, 2).join(' ').slice(0, 600)); } };
const sheetOpen = p => p.locator('#muTaf').isVisible();

test('FRE-01: «تسميع حر» is under the pages where the voice check is, and nowhere in a build without the model', async () => {
  const { p } = await mk([]);
  await p.goto(BASEC + 'mushaf/?p=5'); await p.waitForSelector('.mt-pg:not(.alt) .w');
  await p.waitForSelector('#muFree', { state: 'visible', timeout: 5000 });
  assert.equal((await p.textContent('#muFree')).trim(), FREE);
  assert.equal(await p.locator('#muFr').isVisible(), true);
  assert.ok(!(await p.evaluate(() => document.body.classList.contains('mu-free'))));
  assert.deepEqual(p.errors, []);
  // the plain build: no data/asr.json, so no row
  const b = await mk([], { url: BASED });
  await b.p.goto(BASED + 'mushaf/?p=5'); await b.p.waitForSelector('.mt-pg:not(.alt) .w'); await b.p.waitForTimeout(800);
  assert.equal(await b.p.locator('#muFr').isHidden(), true, 'the row stays hidden without the model');
  assert.equal(await b.p.locator('#muFree').isHidden(), true);
  assert.deepEqual(b.p.errors, []);
});

test('FRE-02/03/04/05: the place is found, the page turned to it, the words appear with their marks, the result sheet and what is kept', async () => {
  const F = [], w255 = vw(2, 255), w256 = vw(2, 256), drop = 10, w256x = w256.filter((_, i) => i !== drop);
  const { p } = await mk([{ at: 8, text: ISTI + ' ' + w255.join(' ') }, { at: 40, text: w256x.join(' ') }]);
  await p.goto(BASEC + 'mushaf/?p=5'); await p.waitForSelector('.mt-pg:not(.alt) .w'); await p.waitForSelector('#muFree', { state: 'visible' });
  await p.click('#muFree');
  assert.ok(await p.evaluate(() => document.body.classList.contains('mu-free')), 'body.mu-free');
  assert.equal((await p.textContent('#muFree')).trim(), STOP);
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
  // kept (FRE-05): every verse recited whole, under the verse before it — also the first of the stretch (owner 2026-12-12):
  // 2:255 under «2:254», 2:256 under «2:255»; two history events
  await p.waitForFunction(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('quiz:g'); g.onsuccess = () => { q.result.close(); res(!!g.result && Object.keys(g.result).length >= 2); }; }; }), null, { timeout: 5000 });
  assert.deepEqual(await kv(p, 'quiz:g'), { '2:254': exp.a, '2:255': exp.b });
  let ev = (await events(p)).filter(e => !e.deleted);
  assert.deepEqual(ev.map(e => [e.qid, e.g, e.tool, e.src, e.type]).sort(), [['q/2:254/next', exp.a, 'exam', 'quran', 'next'], ['q/2:255/next', exp.b, 'exam', 'quran', 'next']]);
  const sess1 = ev[0].session; assert.ok(typeof sess1 === 'string' && sess1.length > 3, 'session id: ' + sess1);
  // «سمّع مرة أخرى»: a second recitation of the same → the same qid in a session of its own is a new event
  assert.equal((await p.textContent('#muFree')).trim(), AGAIN);
  await p.click('#muFree');
  assert.equal(await sheet.isHidden(), true, 'the sheet is hidden when it starts again');
  assert.equal((await p.textContent('#muFree')).trim(), STOP);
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
  assert.equal((await p.textContent('#muFree')).trim(), FREE);
  all = await colour(p); assert.ok(all.every(x => !x.clear), 'the words are visible again');
  soft(F, 'page errors', () => assert.ok(!p.errors.length, JSON.stringify(p.errors)));
  assert.deepEqual(F, []);
});

test('FRE-05 plan: every verse of a page of «خطة الحفظ» recited → a review by voice, the page graded in the plan', async () => {
  const F = [], PG = 604, vs = []; // the verses of the page, from the metadata
  for (let s = 112; s <= 114; s++) for (let a = 1; a <= META.suras[s - 1].ayas; a++) vs.push([s, a]);
  assert.deepEqual(META.pages[PG - 1], [112, 1]);
  const T = today(), state = planStart({ groups: [{ pages: [PG], str: 'strong' }], preset: 'normal', min: 40, nw: 2, sday: 0, partner: false, anchor: null }, T);
  const seed = { arg: state, fn: st => { const r = indexedDB.open('khayrukum', 1); r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); const ev = db.createObjectStore('events', { keyPath: 'id' }); ev.createIndex('t', 't'); ev.createIndex('qid', 'qid'); ev.createIndex('src', 'src'); }; r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'plan:hifz'); tx.oncomplete = () => r.result.close(); }; } };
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
  assert.equal((await p.textContent('#muFree')).trim(), FREE);
  assert.ok((await colour(p)).every(x => !x.clear), 'the words are visible again');
  soft(F, 'page errors (none heard)', () => assert.ok(!p.errors.length, JSON.stringify(p.errors)));
  // a microphone that is not allowed
  const d = await mk([], { br: browserDeny, mic: false });
  await d.p.goto(BASEC + 'mushaf/?p=5'); await d.p.waitForSelector('.mt-pg:not(.alt) .w'); await d.p.waitForSelector('#muFree', { state: 'visible' });
  await d.p.click('#muFree');
  await d.p.waitForFunction(() => /لم يُسمح بالميكروفون|تعذّر فتح الميكروفون/.test(document.querySelector('#muFrS').textContent), null, { timeout: 15000 }).catch(async e => { console.log('STATUS', await status(d.p), d.p.errors); throw e; });
  assert.match(await status(d.p), /(لم يُسمح بالميكروفون|تعذّر فتح الميكروفون)[^(]*\(\w+Error/); // REC-13: the refusal says what the browser said (here it has no microphone to give)
  assert.ok(!(await d.p.evaluate(() => document.body.classList.contains('mu-free'))), 'mushaf shown again');
  assert.equal((await d.p.textContent('#muFree')).trim(), FREE);
  assert.ok((await colour(d.p)).every(x => !x.clear), 'the words are visible again');
  soft(F, 'page errors (refused microphone)', () => assert.ok(!d.p.errors.length, JSON.stringify(d.p.errors)));
  assert.deepEqual(F, []);
});
