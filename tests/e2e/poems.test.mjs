// TST-120 (e2e): a poem is data (MAT-08, DATA-67, MTN-10). The Tuhfa's pages are what they were — `matn/`,
// `matn/?m=tuhfa` and an unknown `m` draw the same page — and a second poem needs no code: the fixture poem `fx`
// (tests/fixtures/poem/, never shipped) is put before the pages as data only (its files answered by the test in place
// of the server) and its matn, sharh, exam, random-exam range and text on the listening page work.
// Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { M } from '../../site/assets/js/core/strings.matn.ar.js';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { SRND as RS } from '../../site/assets/js/core/strings.random.ar.js';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'); // KH_DIST: a scratch build
const FX = path.join(ROOT, 'tests/fixtures/poem');
// HUB-16: is the Tuhfa's recitation in this build?
const HEARD = JSON.parse(fs.readFileSync(path.join(DIST, 'config.json'), 'utf8')).audio?.enabled && JSON.parse(fs.readFileSync(path.join(DIST, 'data/audio/index.json'), 'utf8')).collections.some(c => c.id === 'tuhfa');
const json = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const TU = json(path.join(ROOT, 'site/data/tuhfa/abyat.json')), TUSH = json(path.join(ROOT, 'site/data/tuhfa/sharh.json')), FXEXAM = json(path.join(FX, 'site/data/exams/fx.json'));
const AR = '٠١٢٣٤٥٦٧٨٩', num = t => +[...t].filter(c => AR.includes(c)).map(c => AR.indexOf(c)).join('');   // «بيت ١٢» → 12
let browser, srv, BASE, TMP, T, SH; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  // the fixture poem through the two importers, in a temporary folder laid out like the repository
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-poem-e2e-')); fs.cpSync(FX, TMP, { recursive: true });
  for (const t of ['import-poem.mjs', 'import-poem-sharh.mjs']) { const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', t), 'fx', '--root', TMP], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  T = json(path.join(TMP, 'site/data/fx/abyat.json')); SH = json(path.join(TMP, 'site/data/fx/sharh.json'));
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); if (TMP) fs.rmSync(TMP, { recursive: true, force: true }); });

/** A page at phone width; `fx`: the fixture poem is in the site's data (no worker may answer in the test's place). */
async function page({ fx = false, width = 390 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, ...(fx ? { serviceWorkers: 'block' } : {}) }); open.add(ctx);
  if (fx) {
    const line = json(path.join(FX, 'site/data/poems.json')).poems[0], entry = json(path.join(FX, 'site/data/exams/index-entry.json'));
    await ctx.route('**/data/poems.json*', async r => { const j = await (await r.fetch()).json(); j.poems.push(line); r.fulfill({ json: j }); });
    await ctx.route('**/data/exams/index.json*', async r => { const j = await (await r.fetch()).json(); j.exams.push(entry); r.fulfill({ json: j }); });
    await ctx.route('**/data/fx/abyat.json*', r => r.fulfill({ json: T }));
    await ctx.route('**/data/fx/sharh.json*', r => r.fulfill({ json: SH }));
    await ctx.route('**/data/exams/fx.json*', r => r.fulfill({ json: json(path.join(FX, 'site/data/exams/fx.json')) }));
  }
  // `errors`: everything; `thrown`: uncaught errors and rejections only (a test that fails a request on purpose reads these)
  const p = await ctx.newPage(); p.errors = []; p.thrown = [];
  p.on('pageerror', e => { p.errors.push(e.message); p.thrown.push(e.message); }); p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text()); });
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(300));
const kv = (p, k) => p.evaluate(async k => (await import('/assets/js/core/store.js')).get(k), k);
const noSideScroll = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal scroll');
// what the reader sees and where the page says it is (without the swipe hint, shown on the first visit only)
const subject = p => p.getAttribute('#notes a[href^="mailto:"]', 'href').then(h => new URL(h).searchParams.get('subject'));   // GEN-08: the correction mail
// the abyat (as [n, [صدر, عجز]]) of which `text` holds a whole hemistich
const baytsIn = (text, abyat) => Object.entries(abyat).filter(([, b]) => b.some(h => text.includes(h))).map(([k]) => +k);
const view = p => p.evaluate(() => { const a = document.querySelector('#app').cloneNode(true); a.querySelector('.swh')?.remove(); return { title: document.title, canonical: document.querySelector('link[rel=canonical]').href, search: location.search, app: a.innerHTML }; });

test('MTN-10: «matn/», «matn/?m=tuhfa» and an unknown poem draw the same page of the Tuhfa, at its own address', async () => {
  const { p } = await page();
  await p.goto(BASE + 'matn/'); await settle(p);
  const plain = await view(p);
  assert.equal(plain.title, M.pageTitle); assert.equal(await p.textContent('#title'), M.pageTitle); assert.equal(plain.search, '');
  assert.equal(await p.locator('.mt-pg:not(.alt) .mt-b').count(), 9, 'page 1 of the Tuhfa: its title, two chapter titles and nine abyat');
  for (const u of ['matn/?m=tuhfa', 'matn/?m=no-such-poem', 'matn/?m=%3Cb%3E']) {
    await p.goto(BASE + u); await settle(p);
    assert.deepEqual(await view(p), plain, u + ' is the Tuhfa\'s page, and the address loses the parameter');
  }
  // a bayt and its sharh, the same in the three
  await p.click('.mt-b[data-b="3"]'); await p.waitForSelector('#mtBox p:nth-of-type(3)'); const a = await p.innerHTML('#mtBox');
  assert.ok((await p.textContent('#mtBox')).includes(TUSH.abyat[3].m) && (await p.textContent('#mtBox .frag')).includes(TU.abyat[3][0]), 'bayt 3 of the Tuhfa and our explanation of it');
  await p.goto(BASE + 'matn/'); await settle(p); await p.click('.mt-b[data-b="3"]'); await p.waitForSelector('#mtBox p:nth-of-type(3)');
  assert.equal(await p.innerHTML('#mtBox'), a);
  // the links of the page are the Tuhfa's, as they were
  assert.deepEqual(await p.$$eval('#main nav.go a', xs => xs.map(x => [x.textContent, new URL(x.href).pathname + new URL(x.href).search])), [[M.goTest('التحفة'), '/exam/?id=tuhfa'], ...(HEARD ? [[M.goListen('التحفة'), '/range/?m=tuhfa']] : [])], 'its exam, and its listening page when the build holds its recitation (HUB-16)');
  assert.equal(M.goTest('التحفة'), 'اختبار التحفة'); assert.equal(M.goListen('التحفة'), '▶ الاستماع إلى التحفة'); assert.equal(M.titleOf('تحفة الأطفال'), M.pageTitle);
  // the place is kept where it always was
  await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
  await p.click('#mtNext'); await p.waitForTimeout(200);
  assert.equal((await kv(p, 'ui:matn')).p, 2); assert.equal(await kv(p, 'ui:matn:tuhfa') ?? null, null);
  await p.goto(BASE + 'matn/?m=tuhfa'); await settle(p);
  assert.equal(await p.textContent('#mtInfo'), M.oneShort('٢'), 'the saved page, by either address');
  assert.equal(await p.locator('.mt-pg:not(.alt) .mt-b').first().getAttribute('data-b'), '10', 'page 2 starts at bayt 10');
  assert.equal(await subject(p), 'ملاحظة على نص التحفة', 'the footer\'s mail names the Tuhfa, from the data');
  await noSideScroll(p);
  assert.deepEqual(p.errors, []);
});

test('MTN-10, MAT-08: a second poem is data — its matn page, its sharh, its own saved place', async () => {
  const { p } = await page({ fx: true });
  await p.goto(BASE + 'matn/'); await settle(p); await p.click('#mtNext'); await p.waitForTimeout(200);   // the Tuhfa at page 2
  await p.goto(BASE + 'matn/?m=fx'); await settle(p);
  const name = M.titleOf(T.title);
  assert.equal(await p.title(), name); assert.equal(await p.textContent('#title'), name);
  assert.ok(p.url().endsWith('matn/?m=fx'), 'the address keeps the poem'); assert.ok((await p.getAttribute('link[rel=canonical]', 'href')).endsWith('/matn/?m=fx'));
  assert.equal(await p.textContent('.mt-t b'), T.title); assert.equal(await p.textContent('.mt-t .muted'), T.by);
  assert.deepEqual(await p.$$eval('.mt-b', xs => xs.map(x => [...x.querySelectorAll('.h')].map(h => h.textContent))), Object.values(T.abyat), 'the five abyat, byte for byte');
  assert.deepEqual(await p.$$eval('.mt-h', xs => xs.map(x => x.textContent)), T.chapters.map(c => c.name));
  assert.deepEqual(await p.$$eval('#mtCh option', xs => xs.map(x => x.textContent)), T.chapters.map(c => M.chOpt(AR[c.n], c.name)), 'its own chapters in the select');
  assert.equal(await subject(p), 'ملاحظة على نص ' + T.short, 'the footer\'s mail names this poem, not the Tuhfa');
  assert.ok(!(await p.textContent('#main')).includes('الجمزوري'), 'nothing of the Tuhfa on the page');
  assert.deepEqual(await p.$$eval('#main nav.go a', xs => xs.map(x => [x.textContent, new URL(x.href).pathname + new URL(x.href).search])), [[M.goTest(T.short), '/exam/?id=fx']], 'its own exam, named by its short name; no listening link: it has no recitation (HUB-16)');
  // bayt 1: our explanation, marked ours, the example in the Quran font, its source
  await p.click('.mt-b[data-b="1"]'); await p.waitForSelector('#mtBox .st-ex');
  const box = await p.textContent('#mtBox');
  assert.ok(box.includes(SH.abyat[1].m)); assert.ok(box.includes(S.oursNote)); assert.ok(!box.includes(S.reviewNote));
  assert.equal(sourceOf(DIST)(await p.textContent('#mtBox .st-ex .qf')), SH.abyat[1].ex[0].w);
  assert.equal(await p.getAttribute('#mtBox a[target=_blank]', 'href'), 'https://shamela.ws/book/581/51');
  await p.waitForTimeout(700);   // the glide
  assert.ok(await p.evaluate(() => { const r = document.querySelector('#mtBox').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'the sharh is in view (MTN-09)');
  // bayt 4 is under review in this poem (bayt 4 of the Tuhfa is not)
  await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
  await p.click('.mt-b[data-b="4"]'); await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), SH.abyat[4].m);
  assert.ok((await p.textContent('#mtBox')).includes(S.reviewNote)); assert.ok((await p.textContent('#mtBox .frag')).includes(T.abyat[4][0]), 'the box is bayt 4 of this poem');
  await noSideScroll(p);
  // «?b=» opens the bayt; the place is this poem's own, and the Tuhfa's is untouched
  await p.goto(BASE + 'matn/?m=fx&b=5'); await settle(p);
  assert.equal(await p.getAttribute('.mt-b[data-b="5"]', 'aria-pressed'), 'true'); assert.ok(p.url().endsWith('matn/?m=fx'), '`b` is used once, `m` stays');
  assert.equal((await kv(p, 'ui:matn:fx')).p, 1); assert.equal((await kv(p, 'ui:matn')).p, 2);
  await p.goto(BASE + 'matn/'); await settle(p);
  assert.equal(await p.title(), M.pageTitle); assert.equal(await p.textContent('#mtInfo'), M.oneShort('٢'));
  assert.deepEqual(p.errors, []);
  // narrower phone
  const n = await page({ fx: true, width: 320 }); await n.p.goto(BASE + 'matn/?m=fx'); await settle(n.p); assert.equal(await n.p.locator('.mt-b').count(), 5); await noSideScroll(n.p); assert.deepEqual(n.p.errors, []);
});

test('DATA-67, MAT-08: the exam of a second poem (`kind: "poem"`) asks from that poem, and the Tuhfa\'s exam is untouched', async () => {
  const { p } = await page({ fx: true });
  await p.goto(BASE + 'exam/?id=fx'); await settle(p);
  assert.equal(await p.textContent('#title'), 'اختبار منظومة التجربة');
  assert.ok((await p.textContent('#head')).includes(S.exam.usageTuhfa), 'the words of a matn exam');
  await p.click('.rt[data-round="next-bayt"]'); await p.waitForSelector('[data-open="fx/next-bayt/01"]');
  assert.ok((await p.textContent('#main')).includes(T.abyat[1][0]), 'the prompt is bayt 1 of the fixture');
  await p.click('[data-open="fx/next-bayt/01"]'); await p.waitForSelector('.ans');
  const ans = await p.textContent('.ans');
  assert.ok(ans.includes(T.abyat[2][0]) && ans.includes(T.abyat[2][1]), 'the answer is bayt 2 of the fixture');
  await p.click('.rt[data-round="complete-hemistich"]'); await p.waitForSelector('[data-open="fx/complete-hemistich/01"]'); await p.click('[data-open="fx/complete-hemistich/01"]'); await p.waitForSelector('.ans');
  assert.ok((await p.textContent('#main')).includes(T.abyat[3][1].split(' ').slice(0, 2).join(' ')), 'an inline [[m:fx:…]] of the tip is drawn from the poem');
  // the rounds the app makes from the text: each one asks a bayt of the fixture
  const round = async r => { await p.click(`.rt[data-round="${r}"]`); await p.waitForFunction(r => document.querySelector(`.rt[data-round="${r}"]`).getAttribute('aria-selected') === 'true', r); };
  const words = b => T.abyat[b].join(' ').split(' ');
  // «ما رقمه؟»: the bayt shown is the bayt of the number marked right, and the choices are numbers of this poem
  await round('which-number'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs article.drill .choice');
  const shown = baytsIn(await p.textContent('#qs article.drill'), T.abyat); assert.equal(shown.length, 1, 'one bayt of the fixture is shown');
  const picks = (await p.locator('#qs .choice').allInnerTexts()).map(num); assert.ok(picks.every(k => k >= 1 && k <= 5) && new Set(picks).size === picks.length, 'choices: ' + picks);
  await p.locator('#qs .choice').first().click(); await p.waitForSelector('#qs .choice.right');
  assert.equal(num(await p.locator('#qs .choice.right').innerText()), shown[0], 'the right number is that bayt\'s');
  // «أوائل الحروف»: one letter per word of the bayt named, and the whole bayt when shown
  await round('first-letters'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs article.drill button.fl');
  const fb = num(await p.locator('#qs .qtag').innerText()); assert.ok(fb >= 1 && fb <= 5);
  assert.equal(await p.locator('#qs button.fl').count(), words(fb).length, 'a letter for each word of bayt ' + fb);
  await p.click('[data-act="flAll"]'); await p.waitForTimeout(150);
  assert.deepEqual(baytsIn(await p.textContent('#qs article.drill'), T.abyat), [fb], 'shown whole, it is bayt ' + fb + ' of the fixture');
  // «الإخفاء التدريجي»: starts at the poem's first bayt, every word of it
  await round('progressive-hide'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs article.drill .hw-open');
  assert.equal(num(await p.locator('#qs .qtag').innerText()), 1);
  assert.deepEqual(await p.locator('#qs .hw-open').allInnerTexts(), words(1), 'the words of bayt 1 of the fixture');
  // «رتّب الأبيات»: four different abyat of the fixture
  await round('order-verses'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('.ord-i');
  const cards = await p.$$eval('.ord-t', xs => xs.map(x => x.textContent));
  const owners = cards.map(c => Object.entries(T.abyat).filter(([, b]) => b[0].startsWith(c.replace(' …', ''))).map(([k]) => k));
  assert.equal(cards.length, 4); assert.ok(owners.every(o => o.length === 1), 'each card opens one bayt of the fixture: ' + cards.join(' / ')); assert.equal(new Set(owners.flat()).size, 4, 'four different abyat');
  // «رقم عشوائي»: the number is one of this poem's, and the bayt shown is the bayt of that number
  await round('random-number'); await p.click('[data-act="roll"]'); await p.click('[data-act="randShow"]'); await p.waitForSelector('.ans');
  const rn = num(await p.textContent('.bignum'));
  assert.ok(rn >= 1 && rn <= 5, 'a number of the fixture: ' + rn); assert.deepEqual(baytsIn(await p.textContent('.ans'), T.abyat), [rn], 'the bayt of that number in this poem');
  assert.deepEqual(p.errors, []);
  // a grade on question 2 («بعد البيت ٤»): the record names the exam and shows the question again from this poem
  await round('next-bayt'); await p.click('[data-open="fx/next-bayt/02"]');
  const q2 = p.locator('article', { has: p.locator('[data-open="fx/next-bayt/02"]') }); await q2.locator('button.g.ok').click(); await p.waitForTimeout(300);
  await p.goto(BASE + 'history/'); await settle(p);
  const line = p.locator('.evline', { hasText: 'البيت التالي' }); assert.equal(await line.count(), 1, 'the one graded answer («ما رقمه؟» above has its own line)');
  const ev = await line.textContent();
  assert.ok(ev.includes('منظومة التجربة'), 'the exam\'s name in «سجلي»: ' + ev);
  assert.ok(ev.includes(T.abyat[4][0]) && !ev.includes(TU.abyat[4][0]), 'the question shown is bayt 4 of the fixture, not of the Tuhfa: ' + ev);
  assert.equal(await subject(p), 'ملاحظة على نص ' + T.short, 'one poem answered: the mail names it');
  // the Tuhfa's exam beside it: its own text, its own name in the mail
  await p.goto(BASE + 'exam/?id=tuhfa'); await settle(p); await p.click('.rt[data-round="next-bayt"]'); await p.waitForSelector('[data-open="tuhfa/next-bayt/01"]');
  const tm = await p.textContent('#main');
  assert.deepEqual(baytsIn(tm, T.abyat), [], 'nothing of the fixture in the Tuhfa\'s exam'); assert.ok(baytsIn(tm, TU.abyat).length > 0, 'its questions show abyat of the Tuhfa');
  assert.equal(await subject(p), 'ملاحظة على نص التحفة');
  await p.goto(BASE + 'exam/?id=fx'); await settle(p); assert.equal(await subject(p), 'ملاحظة على نص ' + T.short);
  assert.deepEqual(p.errors, []);
});

test('MAT-08: the random exam gives a second poem its own range and chapters, and asks only from the poems chosen', async () => {
  const { p } = await page({ fx: true });
  await p.goto(BASE + 'random/'); await settle(p);
  if (await p.locator('#ctl:not([open]) > summary').count()) await p.click('#ctl > summary');
  assert.equal(await p.locator('[data-src="fx"]').count(), 1, 'the poem\'s exam is a source');
  const main = await p.textContent('#main');
  assert.ok(main.includes(RS.rangePoem(T.title)), 'its range is named by its title'); assert.ok(main.includes(RS.rangePoem('تحفة الأطفال')), 'the Tuhfa\'s as before');
  assert.deepEqual(await p.$$eval('[data-quick="fx"]', xs => xs.map(x => [x.textContent, x.dataset.a, x.dataset.b])), [[RS.allTuhfa, '1', '5'], ['الأول', '1', '3'], ['الثاني', '4', '5']]);
  assert.equal(await p.locator('#from-fx option').count(), 5); assert.equal(await p.locator('#from-tuhfa option').count(), 61);
  // only the fixture chosen: every question is its own
  for (const s of await p.$$eval('[data-src][aria-pressed="true"]', xs => xs.map(x => x.dataset.src))) if (s !== 'fx') { await p.click(`[data-src="${s}"]`); await p.waitForTimeout(120); if (await p.locator('#ctl:not([open]) > summary').count()) await p.click('#ctl > summary'); }
  await p.click('#newSet'); await p.waitForSelector('#rq');
  const cur = await kv(p, 'random:current');
  assert.ok(cur.set.length >= 3 && cur.set.every(id => id.startsWith('fx/')), 'the set: ' + cur.set.join(' '));
  assert.equal(await subject(p), 'ملاحظة على نص المتن', 'two poems on the page: the mail names neither');
  // every question: the exam's name, and an answer that is the fixture's own — for a written question the abyat its
  // file names, for a generated one the bayt of its number
  const want = id => { const g = /^fx\/(random|which)-number\/(\d+)$/.exec(id); if (g) return { which: g[1] === 'which', b: [+g[2]] }; const q = FXEXAM.questions.find(x => x.id === id); assert.ok(q, 'a question of the fixture: ' + id); return { b: q.answer.map(a => +a.ref.split(':')[2]) }; };
  for (let i = 0; i < cur.set.length; i++) {
    const tag = await p.textContent('#rq .qtag'); assert.ok(tag.includes('منظومة التجربة'), tag);
    const w = want(cur.set[i]);
    if (w.which) {
      assert.deepEqual(baytsIn(await p.textContent('#rq .prompt'), T.abyat), w.b, cur.set[i] + ': the bayt asked');
      const picks = (await p.locator('#rq .choice').allInnerTexts()).map(num); assert.ok(picks.includes(w.b[0]) && picks.every(k => k >= 1 && k <= 5), 'choices inside the poem: ' + picks);
      await p.locator(`#rq .choice[data-pick="${w.b[0]}"]`).click(); await p.waitForTimeout(150);
    } else {
      assert.deepEqual(baytsIn(await p.textContent('#rq'), TU.abyat), [], cur.set[i] + ': nothing of the Tuhfa in the question');
      await p.click('#reveal'); await p.waitForSelector('#rq .ans');
      const got = baytsIn(await p.textContent('#rq .ans'), T.abyat); for (const k of w.b) assert.ok(got.includes(k), `${cur.set[i]}: the answer shows bayt ${k} of the fixture (shown: ${got})`);
      assert.deepEqual(baytsIn(await p.textContent('#rq .ans'), TU.abyat), [], 'and none of the Tuhfa');
    }
    if (i < cur.set.length - 1) { const was = await p.textContent('.qn'); await p.click('#next'); await p.waitForFunction(t => document.querySelector('.qn')?.textContent !== t, was); }
  }
  assert.equal((await kv(p, 'random:prefs')).ranges.fx.join('-'), '1-5'); assert.equal((await kv(p, 'random:prefs')).ranges.tuhfa.join('-'), '1-61');
  assert.deepEqual(p.errors, []);
});

test('MAT-06, MAT-08: the listening page shows the text of every poem of the list when its recitation is not in the build', async t => {
  if (json(path.join(DIST, 'build.json')).audio) return t.skip('a build with audio: the Tuhfa plays there (range.test.mjs)');
  const { p } = await page({ fx: true });
  await p.goto(BASE + 'range/?m=fx'); await settle(p);
  assert.deepEqual(await p.$$eval('details[data-read]', xs => xs.map(x => [x.dataset.read, x.open])), [...json(path.join(DIST, 'data/poems.json')).poems.filter(x => x.audio !== false).map(x => [x.id, false]), ['fx', true]], 'a fold per poem of the list that has a recitation somewhere, the one asked for open');
  const tx = await p.textContent('details[data-read="fx"]');
  assert.deepEqual(await p.$$eval('details[data-read="fx"] .tx', xs => xs.map(x => [...x.querySelectorAll('.h')].map(h => (h.querySelector('.review') ? h.firstChild.textContent.replace(/ $/, '') : h.firstChild.textContent)))), Object.values(T.abyat), 'its five abyat in order, byte for byte (one space parts the text from the mark that follows it)');
  assert.deepEqual(await p.$$eval('details[data-read="fx"] .tx-h', xs => xs.map(x => x.textContent)), T.chapters.map(c => c.name), 'under its own chapters');
  assert.deepEqual(await p.$$eval('details[data-read="fx"] .tx', xs => xs.map((x, i) => (x.querySelector('.review') ? i + 1 : 0)).filter(Boolean)), [4], 'bayt 4, and only it, says «قيد المراجعة»');
  assert.equal(await p.textContent('details[data-read="fx"] .review'), S.reviewNote); assert.ok(!tx.includes(TU.abyat[1][0]), 'the Tuhfa\'s text is in its own fold');
  await noSideScroll(p);
  assert.deepEqual(p.errors, []);
});

test('MTN-10: a backup made before poems were data is imported as it was — the place in the Tuhfa, its exam, its answers', async () => {
  const { p } = await page();
  const t = Date.now() - 86400000;
  const backup = {
    format: 'khayrukum-backup', schema: 1, exportedAt: t, appVersion: '1.0.0', device: { id: 'old-device', name: '' },
    kv: {
      'ui:matn': { p: 4, imm: false, updatedAt: t },
      'exam:tuhfa': { round: 'next-bayt', grades: { 'tuhfa/next-bayt/01': 'ok' }, open: {}, updatedAt: t },
      'random:prefs': { src: ['tuhfa'], n: 10, ranges: { quran2: [1, 43], tuhfa: [6, 16] }, updatedAt: t }
    },
    events: [{ id: 'old-1', t, updatedAt: t, dev: 'old-device', session: 's', tool: 'exam', src: 'tuhfa', type: 'next-bayt', qid: 'tuhfa/next-bayt/01', g: 'ok', snap: { ask: '', prompt: 'x', answerRefs: ['t:2'], answer: 'y', unit: 'بيت' } }]
  };
  await p.goto(BASE + 'settings/'); await settle(p);
  await p.click('#pasteBox > summary'); await p.fill('#paste', JSON.stringify(backup)); await p.click('#importText'); await p.click('#importYes'); await p.waitForSelector('#importBox .good');
  await p.goto(BASE + 'matn/'); await settle(p);
  assert.equal(await p.textContent('#mtInfo'), M.oneShort('٤'), 'the Tuhfa opens at the page of the backup');
  await p.goto(BASE + 'exam/?id=tuhfa'); await settle(p);
  assert.equal(await p.getAttribute('.rt[data-round="next-bayt"]', 'aria-selected'), 'true'); assert.match(await p.textContent('.rt[data-round="next-bayt"] .c'), /^١\//, 'one question of the round graded');
  await p.goto(BASE + 'random/'); await settle(p);
  const prefs = await kv(p, 'random:prefs'); assert.deepEqual(prefs.ranges.tuhfa, [6, 16]); assert.deepEqual(prefs.src, ['tuhfa']);
  await p.goto(BASE + 'history/'); await settle(p);
  assert.equal(await p.textContent('.tiles .tile b'), '١', 'the one answer of the backup');
  assert.equal(await p.locator('.evline').count(), 1); assert.match(await p.textContent('.evline'), /تحفة الأطفال – البيت التالي\s*x$/, 'the answer of the backup, under the Tuhfa\'s exam and its round, with the words kept in it');
  assert.deepEqual(p.errors, []);
});

test('TST-120, OFF-02a: data/poems.json and the Tuhfa\'s files are precached — after one visit the matn and its sharh open offline, by either address', async () => {
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  for (const f of ['data/poems.json', 'data/tuhfa/abyat.json', 'data/tuhfa/sharh.json', 'assets/js/core/load.js']) assert.ok(sw.includes(`"${f}"`), f + ' is in the precache list');
  const { ctx, p } = await page();
  await p.goto(BASE); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await ctx.setOffline(true);
  for (const u of ['matn/', 'matn/?m=tuhfa', 'matn/?m=no-such-poem']) {
    await p.goto(BASE + u); await p.waitForSelector('.mt-b');
    assert.equal(await p.title(), M.pageTitle, u);
    assert.deepEqual(await p.$$eval('.mt-pg:not(.alt) .mt-b', xs => xs.map(x => [...x.querySelectorAll('.h')].map(h => h.textContent))), Object.values(TU.abyat).slice(0, 9), u + ': page 1, offline');
    await p.click('.mt-b[data-b="3"]'); await p.waitForSelector('#mtBox p:nth-of-type(3)');
    assert.ok((await p.textContent('#mtBox')).includes(TUSH.abyat[3].m), u + ': the sharh of bayt 3, offline');
  }
  assert.deepEqual(p.errors, []);
});

test('MTN-10, MAT-08: a list of poems or a text that does not arrive — the usual words and «أعد المحاولة», never a blank page', async () => {
  const { ctx, p } = await page({ fx: true });
  const shown = async () => { await p.waitForSelector('#main .banner.warn'); assert.equal((await p.textContent('#main .banner.warn')).trim(), S.loadError); assert.equal(await p.textContent('#main a.btn[href=""]'), S.retry); assert.equal(await p.locator('.mt-b').count(), 0); assert.deepEqual(p.thrown, [], 'no uncaught error or rejection'); };
  for (const [u, file, back] of [['matn/', '**/data/poems.json*', 'matn/'], ['matn/', '**/data/tuhfa/abyat.json*', 'matn/'], ['matn/?m=fx', '**/data/poems.json*', 'matn/?m=fx'], ['matn/?m=fx&b=4', '**/data/fx/abyat.json*', 'matn/?m=fx&b=4']]) {
    const down = r => r.abort(); await ctx.route(file, down);
    await p.goto(BASE + u); await shown();
    assert.ok(p.url().endsWith(back), `${u} (${file}): the address is kept for the retry — ${p.url()}`);
    // the file is back: «أعد المحاولة» draws the page asked for
    await ctx.unroute(file, down);
    await p.click('#main a.btn[href=""]'); await p.waitForSelector('.mt-b');
    assert.equal(await p.textContent('.mt-t b'), u.includes('fx') ? T.title : TU.title, u);
    if (u.endsWith('b=4')) assert.equal(await p.getAttribute('.mt-b[data-b="4"]', 'aria-pressed'), 'true', 'and the bayt the link named');
    assert.deepEqual(p.thrown, []);
  }
  // the listening page: its poems come from the same list
  const down = r => r.abort(); await ctx.route('**/data/poems.json*', down);
  await p.goto(BASE + 'range/?m=tuhfa'); await p.waitForSelector('#main .banner.warn');
  assert.equal((await p.textContent('#main .banner.warn')).trim(), S.loadError); assert.equal(await p.textContent('#main a.btn[href=""]'), S.retry); assert.deepEqual(p.thrown, []);
  await ctx.unroute('**/data/poems.json*', down);
  await p.click('#main a.btn[href=""]'); await p.waitForSelector('details[data-read="tuhfa"], #units');
  assert.deepEqual(p.thrown, []);
});

test('MAT-08: the random exam when the text of a poem has not arrived — the page is drawn, the other sources work', async () => {
  const { ctx, p } = await page({ fx: true });
  await ctx.route('**/data/fx/abyat.json*', r => r.abort());   // (registered last: it answers before the fixture's own route)
  await p.goto(BASE + 'random/'); await settle(p);
  if (await p.locator('#ctl:not([open]) > summary').count()) await p.click('#ctl > summary');
  assert.deepEqual(p.thrown, [], 'no uncaught error');
  assert.equal(await p.locator('#main .banner.warn').count(), 0, 'not the error page: one missing poem does not take the page down');
  assert.equal(await p.locator('[data-src="fx"]').count(), 1); assert.equal(await p.locator('[data-src="tuhfa"]').count(), 1);
  // a poem without text has no range: no «من … إلى» for it and no chip; the Tuhfa's is whole
  assert.equal(await p.locator('#from-fx, #to-fx, [data-quick="fx"]').count(), 0);
  assert.equal((await kv(p, 'random:prefs'))?.ranges?.fx, undefined, 'and none is stored');
  assert.equal(await p.locator('#from-tuhfa option').count(), 61); assert.equal(await p.locator('[data-quick="tuhfa"]').count(), 11);
  const cur = await kv(p, 'random:current');
  assert.ok(cur.set.length > 0 && cur.set.every(id => !id.startsWith('fx/')), 'no question is drawn from the poem that is missing: ' + cur.set.join(' '));
  await p.waitForSelector('#rq .qtag'); assert.deepEqual(p.thrown, []);
});

test('MAT-08: a stored range that is no range (to < from), or of a family that has none now, is not used', async () => {
  const { p } = await page({ fx: true });
  await p.goto(BASE + 'config.json');
  await p.evaluate(async () => { const st = await import('/assets/js/core/store.js'); await st.ready?.(); await st.set('random:prefs', { src: ['tuhfa', 'fx'], n: 10, ranges: { tuhfa: [1, 0], fx: [4, 2], gone: [1, 9], quran2: [1, 43] } }); });
  await p.goto(BASE + 'random/'); await settle(p);
  if (await p.locator('#ctl:not([open]) > summary').count()) await p.click('#ctl > summary');
  assert.deepEqual(p.thrown, []); assert.equal(await p.locator('#main .banner.warn').count(), 0);
  assert.equal(await p.inputValue('#from-tuhfa'), '1'); assert.equal(await p.inputValue('#to-tuhfa'), '61', 'the Tuhfa\'s whole range in place of 1–0');
  assert.equal(await p.inputValue('#from-fx'), '1'); assert.equal(await p.inputValue('#to-fx'), '5');
  const cur = await kv(p, 'random:current'); assert.ok(cur.set.length > 0, 'a set is drawn');
  // and a new set is drawn inside the ranges shown
  await p.click('#newSet'); await p.waitForSelector('#rq'); const set = (await kv(p, 'random:current')).set;
  assert.ok(set.length > 0 && set.every(id => /^(tuhfa|fx)\//.test(id)), set.join(' '));
});
