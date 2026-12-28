// TST-121 (e2e): «المقدمة الجزرية» on the site (LIC-34, HUB-16, MTN-10) — its page `matn/?m=jazariyya` at phone width:
// the text byte for byte, its chapters, «قيد المراجعة», the line of the second edition under a bayt, offline, no
// sideways scroll at 390 and 320 px, the type size beside the Tuhfa's. Needs dist/ (npm run build) or KH_DIST.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { M } from '../../site/assets/js/core/strings.matn.ar.js';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { SH } from '../../site/assets/js/core/strings.hub.ar.js';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { AD } from '../../site/assets/js/core/strings.admin.ar.js';
import { paginate } from '../../site/assets/js/core/matn-logic.js';
import { SR } from '../../site/assets/js/core/strings.range.ar.js';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const SHJ = json(path.join(ROOT, 'site/data/jazariyya/sharh.json')), V = json(path.join(ROOT, 'data/source/poems/jazariyya/variants.json'));
const T = json(path.join(ROOT, 'site/data/jazariyya/abyat.json')), TU = json(path.join(ROOT, 'site/data/tuhfa/abyat.json')), PAGES = paginate(T);
const AR = '٠١٢٣٤٥٦٧٨٩', n = k => String(k).replace(/\d/g, d => AR[d]);
const U = 'matn/?m=jazariyya', NAME = 'متن المقدمة الجزرية', ED = 'دار المغني';
// the review state as the data has it now: the tests hold before and after the owner has read the text
const PENDING = Object.keys(T.abyat).map(Number).filter(b => T.review[b] && T.review[b] !== 'verified'), ALL = PENDING.length === 109;
const LINES = Object.keys(T.abyat).map(Number).flatMap(b => (T.added?.[b] ? [[b, M.added(ED)]] : (T.variants?.[b] || []).map(v => [b, M.variant(v.text, v.at, ED)])));
let browser, srv, BASE; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); });
async function page(width = 390, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, ...opts }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text()); });
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(300));
const noSideScroll = async (p, what) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal scroll: ' + what);
// the page shown: its abyat as [number, صدر, عجز], and the line under each bayt that has one
const shown = p => p.$$eval('.mt-pg:not(.alt) .mt-b', xs => xs.map(x => [+x.dataset.b, ...[...x.querySelectorAll('.h')].map(h => h.textContent)]));
const lines = p => p.$$eval('.mt-pg:not(.alt) [data-nb]', xs => xs.map(x => { let y = x.previousElementSibling; while (y && !y.dataset.b) y = y.previousElementSibling; return [+x.dataset.nb, x.textContent, y?.dataset.b]; }));

test('LIC-34, MTN-10: the whole poem page by page — 109 abyat byte for byte, the first and the last where they belong, the chapters in the select', async () => {
  const { p } = await page();
  await p.goto(BASE + U); await settle(p);
  assert.equal(await p.title(), NAME); assert.equal(await p.textContent('h1'), NAME); assert.ok(p.url().endsWith(U));
  assert.equal(await p.textContent('.mt-t b'), 'المقدمة الجزرية'); assert.equal(await p.textContent('.mt-t .muted'), 'للإمام ابن الجزري');
  assert.deepEqual(await p.$$eval('#mtCh option', xs => xs.map(x => x.textContent)), T.chapters.map(c => M.chOpt(n(c.n), c.name)), 'all 18 chapters, by the names the other books agree on');
  assert.equal(await p.locator('#mtCh option').count(), 18);
  const all = [], heads = [];
  for (let k = 1; k <= PAGES.length; k++) {
    assert.equal(await p.textContent('#mtInfo'), M.oneShort(n(k)));
    all.push(...await shown(p)); heads.push(...await p.$$eval('.mt-pg:not(.alt) .mt-h', xs => xs.map(x => x.textContent)));
    assert.ok(await p.evaluate(() => { const r = document.querySelector('.mt-pg:not(.alt) .rows'); return r.scrollHeight <= r.clientHeight + 1; }), `page ${k}: the rows fit the page`);
    await noSideScroll(p, 'page ' + k);
    if (k < PAGES.length) { await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, M.oneShort(n(k))); }
  }
  assert.equal(await p.isDisabled('#mtNext'), true, 'the last page');
  assert.deepEqual(all, Object.entries(T.abyat).map(([k, b]) => [+k, ...b]), 'every bayt once, in order, as the data has it');
  assert.equal(all.length, 109); assert.deepEqual(all[0], [1, ...T.abyat[1]]); assert.deepEqual(all.at(-1), [109, ...T.abyat[109]]);
  assert.deepEqual(heads, T.chapters.map(c => c.name));
  // EX-43: its exam is linked by the poem's short name; no recitation, so no link to one
  assert.deepEqual(await p.$$eval('#main nav.go a', xs => xs.map(x => [x.textContent, new URL(x.href).pathname + new URL(x.href).search])), [[M.goTest('الجزرية'), '/exam/?id=jazariyya']]);
  assert.ok(!(await p.textContent('#main')).includes(TU.abyat[1][0]), 'nothing of the Tuhfa');
  // the chapter select goes to the chapter
  await p.selectOption('#mtCh', '9'); await p.waitForTimeout(200);
  assert.ok((await shown(p)).some(b => b[0] === T.chapters[8].from), 'the page that holds the first bayt of chapter 9');
  assert.deepEqual(p.errors, []);
});

test('LIC-34: under a bayt where دار المغني has another word, one line with that word; under the two added abyat, where they come from', async () => {
  const { p } = await page();
  await p.goto(BASE + U + '&b=27'); await settle(p);
  let ls = await lines(p);
  assert.deepEqual(ls.find(l => l[0] === 27), [27, M.variant(T.variants[27][0].text, T.variants[27][0].at, ED), '27'], 'right under bayt 27');
  assert.equal(M.variant('x', 'y', ED), 'في طبعة دار المغني: «x» بدل «y»');
  assert.ok(T.abyat[27][1].includes(T.variants[27][0].at), 'the word it stands for is the word of the bayt above it, as written there');
  // every line of the poem: the abyat whose other word the source review kept, and the 2 added
  const got = [];
  await p.goto(BASE + U + '&b=1'); await settle(p);
  await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
  for (let k = 1; k <= PAGES.length; k++) { got.push(...await lines(p)); if (k < PAGES.length) { const was = await p.textContent('#mtInfo'); await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, was); } }
  assert.deepEqual(got, LINES.map(([b, t]) => [b, t, String(b)])); assert.equal(got.length, V.variants.length + 2, 'the other words that are shown, each on its line, and the two added abyat'); assert.equal(got.length, 14);
  // a reading the source review dropped (verdict b) is on no page
  for (const d of V.dropped) assert.ok(!got.some(l => l[0] === d.bayt && l[1].includes(`«${d.text}»`)), `bayt ${d.bayt}: «${d.text}» is not shown`);
  assert.deepEqual(got.filter(l => [8, 58, 63, 68, 82, 92, 94].includes(l[0])), [], 'no line under the abyat whose other word was dropped');
  assert.deepEqual(got.filter(l => l[1] === M.added(ED)).map(l => l[0]), [107, 109]);
  assert.deepEqual(got.filter(l => l[0] === 93).map(l => l[1]), [M.variant(T.variants[93][0].text, T.variants[93][0].at, ED)], 'bayt 93 keeps the line of its second hemistich only'); assert.equal(T.variants[93][0].h, 2);
  assert.equal(M.added(ED), 'ليس في نص الطبعة المعتمدة؛ وهو في طبعة دار المغني وبعض الشروح');
  assert.ok(!got.some(l => l[1].includes('ووزنزهم')), 'the typing slip of bayt 93 is not shown as a reading');
  // the last two pages hold the two added abyat: the line is small, in one row, inside the page; the two abyat are set like any other
  ls = await p.$$eval('.mt-pg:not(.alt) [data-nb]', xs => xs.map(x => { const r = x.getBoundingClientRect(), pg = x.closest('.mt-pg').getBoundingClientRect(), b = x.previousElementSibling.getBoundingClientRect(); return { px: parseFloat(getComputedStyle(x).fontSize), rows: x.getClientRects().length, in: r.left >= pg.left && r.right <= pg.right && x.scrollWidth <= x.clientWidth, under: r.top >= b.bottom - 1, bayt: parseFloat(getComputedStyle(x.previousElementSibling).fontSize) }; }));
  assert.ok(ls.length >= 1, 'the line of 109 at least (the last page holds what is left after the page of 104–108)');
  for (const l of ls) { assert.ok(l.px >= 11, `the line is readable: ${l.px}px`); assert.ok(l.px < l.bayt, 'and smaller than the poem'); assert.ok(l.in && l.under, JSON.stringify(l)); }
  const last2 = [...await shown(p)]; await p.click('#mtPrev'); await p.waitForTimeout(250); last2.unshift(...await shown(p));
  assert.deepEqual(last2.filter(b => b[0] === 107 || b[0] === 109).map(b => b.slice(1)), [T.abyat[107], T.abyat[109]]);
  assert.deepEqual(p.errors, []);
});

test('DATA-17, LIC-34: what the owner has not read yet says «قيد المراجعة» without a tap — above the text, on a tapped bayt, on the listening page\'s text', async t => {
  if (!PENDING.length) return t.skip('every bayt is verified');
  const { p } = await page();
  await p.addInitScript(() => { window.__ls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__ls.push(e.value); }).observe({ type: 'layout-shift', buffered: true }); });
  await p.goto(BASE + U); await settle(p);
  // above the text, seen with it: the whole poem, or its abyat by number
  // the whole poem; a partly verified poem (runs or a count) is the case of the test further down
  if (ALL) assert.equal(await p.textContent('#mtRev'), M.pendingAll);
  else assert.match(await p.textContent('#mtRev'), /^قيد المراجعة: /);
  assert.equal(M.pendingAll, 'نص هذا المتن قيد المراجعة');
  assert.notEqual(await p.$eval('#mtRev', x => getComputedStyle(x).whiteSpace), 'nowrap', 'the line may wrap');
  const pos = await p.evaluate(() => { const r = document.querySelector('#mtRev').getBoundingClientRect(), s = document.querySelector('#mtSp').getBoundingClientRect(), c = document.querySelector('#mtCh').getBoundingClientRect(); return { above: r.bottom <= s.top + 1, below: r.top >= c.bottom - 1, seen: r.top >= 0 && r.bottom <= innerHeight, in: r.left >= 0 && r.right <= innerWidth }; });
  assert.deepEqual(pos, { above: true, below: true, seen: true, in: true }, 'between the chapter select and the page, on the first screen');
  const cls = await p.evaluate(() => window.__ls.reduce((a, b) => a + b, 0)); assert.ok(cls <= 0.05, `nothing moves when it is drawn: CLS ${cls}`);
  for (const b of PENDING.filter(x => x <= 8).slice(0, 2)) {
    await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
    await p.click(`.mt-b[data-b="${b}"]`); await p.waitForFunction(b => document.querySelector('#mtBox')?.textContent.includes(b), M.bayt(n(b)));
    const box = await p.textContent('#mtBox');
    assert.ok(box.includes(S.reviewNote), `bayt ${b}: ${box}`); assert.equal(S.reviewNote, 'قيد المراجعة');
    assert.ok(box.includes(T.abyat[b][0]) && box.includes(T.abyat[b][1])); assert.ok(box.includes(S.oursNote), 'its explanation is ours, and says so beside «قيد المراجعة» (CNT-06)');
  }
  // the Tuhfa has nothing pending: no line above its text, and its page is where it was
  await p.goto(BASE + 'matn/'); await settle(p);
  assert.equal(await p.locator('#mtRev').count(), Object.values(TU.review).some(v => v !== 'verified') ? 1 : 0);
  await p.click('.mt-b[data-b="1"]'); await p.waitForSelector('#mtBox');
  assert.equal((await p.textContent('#mtBox .muted')).includes(S.reviewNote), !!TU.review[1] && TU.review[1] !== 'verified');
  // «range/?m=jazariyya»: no recitation — its text, every bayt marked (MAT-06)
  await p.goto(BASE + 'range/?m=jazariyya'); await settle(p);
  const fold = 'details[data-read="jazariyya"]';
  assert.equal(await p.getAttribute(fold, 'open'), ''); assert.equal(await p.locator(fold + ' .tx').count(), 109);
  assert.deepEqual(await p.$$eval(fold + ' .tx', xs => xs.map((x, i) => (x.querySelector('.review') ? i + 1 : 0)).filter(Boolean)), PENDING, 'the mark on the pending abyat, and only them');
  assert.deepEqual(await p.$$eval(fold + ' .tx', xs => [xs[0], xs.at(-1)].map(x => [...x.querySelectorAll('.h')].map(h => (h.querySelector('.review') ? h.firstChild.textContent.replace(/ $/, '') : h.firstChild.textContent)))), [T.abyat[1], T.abyat[109]]);
  assert.deepEqual(await p.$$eval(fold + ' .tx-h', xs => xs.map(x => x.textContent)), T.chapters.map(c => c.name));
  await noSideScroll(p, 'the listening page');
  // it has no recitation at all (`audio: false`): the other listening pages do not speak of it
  for (const u of ['range/', 'range/?m=quran', 'range/?m=tuhfa']) { await p.goto(BASE + u); await settle(p); assert.equal(await p.locator(fold).count(), 0, u); assert.ok(!(await p.textContent('#main')).includes('المقدمة الجزرية'), u); }
  assert.deepEqual(p.errors, []);
});

test('LIC-34, MTN-04: at 390 and 320 px nothing passes the screen, and the type is not more than a tenth smaller than the Tuhfa\'s', async () => {
  for (const width of [390, 320]) {
    const { p } = await page(width);
    const size = async u => { await p.goto(BASE + u); await settle(p); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); return p.evaluate(() => parseFloat(document.querySelector('#mtSp').style.getPropertyValue('--qf'))); };
    const tu = await size('matn/'), jz = await size(U);
    console.log(`# matn type size at ${width}px: Tuhfa ${tu.toFixed(2)}px, Jazariyya ${jz.toFixed(2)}px (${((1 - jz / tu) * 100).toFixed(1)}% smaller)`);
    assert.ok(jz >= tu * 0.9, `${width}px: ${jz}px against the Tuhfa's ${tu}px (plan, step 3: more than 10 % smaller needs a change)`);
    for (let k = 1; k <= PAGES.length; k++) {
      await noSideScroll(p, `${width}px page ${k}`);
      assert.ok(await p.$$eval('.mt-pg:not(.alt) .mt-b .h, .mt-pg:not(.alt) [data-nb]', xs => xs.every(x => { const r = x.getBoundingClientRect(), pg = x.closest('.mt-pg').getBoundingClientRect(); return r.left >= pg.left - 0.5 && r.right <= pg.right + 0.5 && x.scrollWidth <= x.clientWidth + 1 && r.height <= parseFloat(getComputedStyle(x).lineHeight) * 1.3; })), `${width}px page ${k}: every hemistich and line inside the page, one line high`);
      if (k < PAGES.length) { const was = await p.textContent('#mtInfo'); await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, was); }
    }
    assert.deepEqual(p.errors, []);
  }
});

test('LIC-34, OFF-02a, MTN-08: after one visit the poem opens offline, a reload keeps the page, and the hub still lists it', async () => {
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  for (const f of ['data/poems.json', 'data/jazariyya/abyat.json']) assert.ok(sw.includes(`"${f}"`), f + ' is in the precache list');
  const { ctx, p } = await page();
  await p.goto(BASE); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await ctx.setOffline(true);
  await p.goto(BASE + U); await p.waitForSelector('.mt-b');
  assert.equal(await p.title(), NAME); assert.deepEqual((await shown(p))[0], [1, ...T.abyat[1]]);
  await p.click('#mtNext'); await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent === t, M.oneShort('٣'));
  await p.waitForTimeout(400);   // the place is written
  await p.reload(); await p.waitForSelector('.mt-pg:not(.alt) .mt-b');
  assert.equal(await p.textContent('#mtInfo'), M.oneShort('٣'), 'the page left, after a reload offline'); assert.ok(p.url().endsWith(U));
  assert.deepEqual((await lines(p)).map(l => l[0]), [27], 'with its line');
  // its place is its own: the Tuhfa opens at its first page
  await p.goto(BASE + 'matn/'); await p.waitForSelector('.mt-b'); assert.equal(await p.textContent('#mtInfo'), M.oneShort('١')); assert.equal(await p.title(), M.pageTitle);
  await p.goto(BASE); await p.waitForSelector('#main a.card');
  assert.equal(await p.textContent('#main a.card[href$="matn/?m=jazariyya"] .t b'), NAME);
  assert.deepEqual(real(p.errors), [], 'nothing but the browser\'s own line for the sharh it could not fetch offline (OFF-05b: never read on this device)');
});

test('HUB-16, LIC-34: the hub — «متون التجويد» holds the Tuhfa and then the Jazariyya, each under its title; the Jazariyya has its matn and its exam, no listening card', async () => {
  for (const [width, scheme] of [[390, 'light'], [320, 'dark']]) {
    const { p } = await page(width, { colorScheme: scheme });
    await p.goto(BASE); await settle(p);
    const sec = p.locator('#main section.sec', { has: p.locator('h2', { hasText: 'متون التجويد' }) }); assert.equal(await sec.count(), 1);
    const items = await sec.locator('h3, a.card').evaluateAll(xs => xs.map(x => (x.tagName === 'H3' ? x.textContent : new URL(x.href).pathname.replace(/^\/+/, '') + new URL(x.href).search + '|' + x.querySelector('.t b').textContent)));
    assert.equal(items[0], 'تحفة الأطفال'); assert.equal(items[1], 'matn/|متن تحفة الأطفال'); assert.equal(items[2], 'exam/?id=tuhfa|اختبار تحفة الأطفال');
    assert.deepEqual(items.slice(-3), ['المقدمة الجزرية', `${U}|${NAME}`, 'exam/?id=jazariyya|اختبار المقدمة الجزرية'], 'after the Tuhfa: its title, then its matn and (EX-43) its exam — ' + items.join(' / '));
    assert.equal(await p.textContent(`#main a.card[href$="${U}"] .t .s`), SH.matnSub, 'it has its sharh (CNT-06), and the card says so as the Tuhfa\'s does');
    assert.equal(await p.locator('a[href*="range/?m=jazariyya"]').count(), 0, 'no listening card: it has no recitation');
    await noSideScroll(p, `hub ${width}px ${scheme}`);
    // one tap, and the same name
    await p.click(`#main a.card[href$="${U}"]`); await p.waitForSelector('.mt-b'); assert.equal(await p.textContent('h1'), NAME);
    assert.deepEqual(p.errors, []);
  }
});

test('LIC-34: «عن التطبيق» names both editions of the Jazariyya, with their Shamela pages; the owner\'s page lists the 21 abyat to check first', async () => {
  const { ctx, p } = await page(390, { serviceWorkers: 'block' });   // (the config of this test must reach the page)
  await p.goto(BASE + 'about/'); await settle(p);
  const A = P.about, E = T.source.edition, box = p.locator('.src', { has: p.locator('h3', { hasText: A.poemH }) }), text = await box.textContent();
  assert.ok(text.includes(A.poem('المقدمة الجزرية', 'للإمام ابن الجزري'))); assert.ok(text.includes(ALL ? A.reviewAll : PENDING.length ? A.reviewPending(PENDING.map(n).join('، ')) : ''), 'its review status, as the data has it');
  assert.ok(text.includes(A.edition(E.editor, E.print, E.year))); assert.ok(text.includes(E.editor) && text.includes('الطبعة الثانية')); assert.ok(text.includes(A.rights(E.rights)));
  assert.ok(text.includes(A.edition2('١٠٧، ١٠٩', E.second.publisher, E.second.print, E.second.year))); assert.ok(text.includes('دار المغني للنشر والتوزيع') && text.includes('الطبعة الأولى') && text.includes('١٤٢٢ هـ'));
  // the added abyat: where they are found, and the page their vocalised words are from — said as it is
  assert.equal(A.edition2('١٠٧، ١٠٩', 'س', 'ط', 'ع'), 'الأبيات ١٠٧، ١٠٩ ليست في نص الطبعة المعتمدة؛ وهي في طبعة س (ط، ع) وفي بعض الشروح. وما ذُكر تحت بعض الأبيات من ألفاظ أخرى فمن تلك الطبعة.');
  assert.ok(text.includes(A.addedFrom(E.addedFrom.title))); assert.equal(A.addedFrom('ك'), 'وكُتبت الأبيات المزيدة هنا مشكولةً كما في «ك».'); assert.ok(text.includes('فتح رب البرية'));
  assert.deepEqual(await box.locator('a').evaluateAll(a => a.map(x => [x.href, x.textContent])), [['https://shamela.ws/book/581', A.editionLink], ['https://shamela.ws/book/12093', A.editionLink], ['https://shamela.ws/book/21580/85', A.pageLink]]);
  // «الطريق»: the Jazariyya has its text, its sharh and (EX-43) its exam
  assert.ok((await p.textContent('#main')).includes('ثم أُضيف نص «المقدمة الجزرية» مع الشرح والاختبار، ويُضاف إليه تباعًا: بقية السور، ومتون أخرى'));
  assert.ok(text.includes('منظومة «تحفة الأطفال» للشيخ سليمان الجمزوري رحمه الله.') && !text.includes('null') && !text.includes('undefined'));
  await noSideScroll(p, 'about');
  // /admin/ (no password in this build's config: the page opens)
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); delete x.admin; r.fulfill({ json: x }); });
  await p.goto(BASE + 'admin/'); await p.waitForSelector('[data-text="jazariyya"]');
  const sec = p.locator('[data-text="jazariyya"]'), first = json(path.join(ROOT, 'site/data/review.json')).poems[0].first;
  assert.equal(await sec.locator('h2').textContent(), AD.secM('المقدمة الجزرية'));
  assert.deepEqual(await sec.locator('[data-id]').evaluateAll(xs => xs.map(x => x.dataset.id)), first.map(b => `matn jazariyya ${b}`)); assert.equal(first.length, 21);
  const row = sec.locator('[data-id="matn jazariyya 27"]');
  assert.ok((await row.textContent()).includes(T.abyat[27][1]) && (await row.textContent()).includes(M.variant(T.variants[27][0].text, T.variants[27][0].at, ED)));
  assert.ok((await sec.locator('[data-id="matn jazariyya 109"]').textContent()).includes(M.added(ED))); assert.ok((await sec.locator('[data-id="matn jazariyya 109"]').textContent()).includes(T.abyat[109][1]));
  // a bayt whose other word was dropped is still listed (he confirms it against the print), with no line of another word
  assert.equal(await sec.locator('[data-id="matn jazariyya 8"] p.muted').count(), 0); assert.ok(!(await sec.locator('[data-id="matn jazariyya 8"]').textContent()).includes(M.variant('', '', ED).slice(0, 14)));
  assert.ok((await sec.locator('p.muted.small').first().textContent()).includes('لا بالمطبوع'), 'the section says what the notes are: a check against online copies, not the print'); assert.equal(await sec.locator('p.muted.small').first().textContent(), AD.secMsub);
  // the notes for the owner — the source review's, one beside each of the 21 abyat and nowhere else
  const RN = json(path.join(ROOT, 'site/data/review.json')).poems[0].notes;
  assert.deepEqual(Object.keys(RN).map(Number), first);
  assert.deepEqual(await sec.locator('[data-id]:has([data-rn])').evaluateAll(xs => xs.map(x => [x.dataset.id, x.querySelector('[data-rn]').textContent])), Object.entries(RN).map(([b, t]) => [`matn jazariyya ${b}`, t]));
  assert.ok((await row.locator('a').getAttribute('href')).endsWith('matn/?m=jazariyya&b=27'));
  await row.locator('[data-v="ok"]').click(); assert.equal(await row.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true');
  await row.locator('a').click(); await p.waitForSelector('.mt-b[data-b="27"][aria-pressed="true"]');
  // the Tuhfa's sharh rows keep their ids (the owner's marks are kept under them)
  await p.goto(BASE + 'admin/'); await p.waitForSelector('[data-id="sharh 3"]'); assert.equal(await p.locator('[data-id^="sharh "]:not([data-id^="sharh jazariyya "])').count(), 61);
  // CNT-06, ADM: the Jazariyya's sharh is listed for his review as the Tuhfa's is — a section, a row per bayt, each opening its bayt
  const ss = p.locator('section.stack', { has: p.locator('h2', { hasText: AD.secS('الجزرية') }) }); assert.equal(await ss.count(), 1); assert.equal(AD.secS('الجزرية'), 'شرح أبيات الجزرية');
  assert.deepEqual(await ss.locator('[data-id]').evaluateAll(xs => xs.map(x => x.dataset.id)), Object.keys(T.abyat).map(b => `sharh jazariyya ${b}`));
  assert.ok((await ss.locator('[data-id="sharh jazariyya 53"] a').getAttribute('href')).endsWith('matn/?m=jazariyya&b=53'));
  await ss.locator('[data-id="sharh jazariyya 53"] [data-v="note"]').click(); assert.equal(await ss.locator('[data-id="sharh jazariyya 53"] [data-v="note"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await p.locator('[data-id="sharh 53"] [data-v="note"]').getAttribute('aria-pressed'), 'false', 'a mark on the Jazariyya\'s bayt 53 is not the Tuhfa\'s');
  assert.equal(await p.locator('[data-id="matn jazariyya 27"] [data-v="ok"]').getAttribute('aria-pressed'), 'true', 'the mark is kept');
  assert.deepEqual(p.errors, []);
});

// ---------- found by the tester of steps 2–3 (fixed in the fix round) ----------
test('LIC-34, DATA-17: «قيد المراجعة» after a hemistich leaves the poem\'s last letter in its final form (listening page text, «وضع العرض», an answer)', async t => {
  if (!PENDING.length) return t.skip('every bayt is verified');
  const { p } = await page();
  await p.goto(BASE + 'range/?m=jazariyya'); await settle(p);
  const joined = await p.$$eval('details[data-read="jazariyya"] .tx .review', xs => xs.filter(x => getComputedStyle(x).display === 'inline' && !/[\s\u200C]$/.test(x.previousSibling?.textContent || '')).length);
  assert.equal(joined, 0, `${joined} rows where the mark is joined to the last letter`);
  // the text itself is untouched: the hemistich is the data's, the space is between it and the mark
  assert.equal(await p.$eval(`details[data-read="jazariyya"] .tx:nth-of-type(${PENDING[0]}) .h + .h`, h => h.firstChild.textContent), T.abyat[PENDING[0]][1] + ' ');
  // the same pattern in the code of «وضع العرض» and of an exam's answer
  for (const f of ['core/stage.js', 'core/render.js', 'core/materials/poem.js']) assert.ok(!/[^ `]<span class="review">/.test(fs.readFileSync(path.join(ROOT, 'site/assets/js', f), 'utf8').replace(/`<span class="review">/g, '')), f + ': the mark never follows the text with no break');
});

test('HUB-16, NFR-FEEL-09: while the text is still on its way, the Jazariyya\'s page does not call itself by the Tuhfa\'s name — nor if it never comes; the Tuhfa\'s page is as it was', async () => {
  const { ctx, p } = await page(390, { serviceWorkers: 'block' });
  await p.addInitScript(() => { window.__ls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__ls.push(e.value); }).observe({ type: 'layout-shift', buffered: true }); window.__names = []; (function f() { const h = document.getElementById('title'); if (h) window.__names.push(h.textContent); window.__names.push(document.title); requestAnimationFrame(f); })(); });   // what every frame shows
  let release; let held = new Promise(r => { release = r; });
  const gate = async r => { await held; await r.continue(); }; await ctx.route('**/data/**', gate);
  await p.goto(BASE + U, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  const seen = [await p.title(), await p.textContent('h1')];
  assert.deepEqual(seen, ['متن', 'متن'], 'while loading: the page\'s kind, no poem\'s name');
  const h0 = await p.$eval('#head', h => h.getBoundingClientRect().height);
  release(); await p.waitForSelector('.mt-b');
  assert.equal(await p.title(), NAME); assert.equal(await p.textContent('h1'), NAME);
  assert.ok(!(await p.evaluate(() => window.__names)).some(x => x.includes('تحفة')), 'in no frame that was painted');
  assert.equal(await p.$eval('#head', h => h.getBoundingClientRect().height), h0, 'the heading keeps its line');
  const cls = await p.evaluate(() => window.__ls.reduce((a, b) => a + b, 0)); assert.ok(cls <= 0.05, `CLS ${cls}`);
  // the list never arrives: the error, and still no other poem's name
  await ctx.unroute('**/data/**', gate); const down = r => r.abort(); await ctx.route('**/data/poems.json*', down);
  await p.goto(BASE + U); await p.waitForSelector('#main .banner.warn');
  assert.deepEqual([await p.title(), await p.textContent('h1')], ['متن', 'متن']);
  await ctx.unroute('**/data/poems.json*', down);
  // the Tuhfa: `matn/` and `?m=tuhfa` show its name from the first byte, as they always did; an unknown poem ends on it
  held = new Promise(r => { release = r; }); await ctx.route('**/data/**', gate);
  for (const u of ['matn/', 'matn/?m=tuhfa']) { await p.goto(BASE + u, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(300); assert.deepEqual([await p.title(), await p.textContent('h1')], [M.pageTitle, M.pageTitle], u + ' while loading'); assert.ok((await p.evaluate(() => window.__names)).filter(Boolean).every(x => x === 'متن تحفة الأطفال'), u); }
  release(); await p.waitForSelector('.mt-b'); assert.equal(await p.textContent('h1'), M.pageTitle);
  assert.match(fs.readFileSync(path.join(DIST, 'matn/index.html'), 'utf8'), /<title>متن تحفة الأطفال<\/title>[\s\S]*<h1 id="title">متن تحفة الأطفال<\/h1>/, 'the static page is the Tuhfa\'s, unchanged');
});

test('MTN-03: the chapter picked stays in the select — every one of the 18, and of the Tuhfa\'s 10 — and its first bayt is on the page shown', async () => {
  const { p } = await page();
  for (const [u, X] of [[U, T], ['matn/', TU]]) {
    await p.goto(BASE + u); await settle(p);
    for (const c of X.chapters) {
      await p.selectOption('#mtCh', String(c.n)); await p.waitForFunction(b => !!document.querySelector(`.mt-pg:not(.alt) .mt-b[data-b="${b}"]`), c.from);
      assert.equal(await p.inputValue('#mtCh'), String(c.n), `${u}: chapter ${c.n} stays picked`);
      assert.ok((await p.$$eval('.mt-pg:not(.alt) .mt-h', xs => xs.map(x => x.textContent))).includes(c.name), `${u}: the heading of chapter ${c.n} is on the page`);
    }
    // a page turn: the select follows the page again (the chapter of its first bayt)
    await p.selectOption('#mtCh', '2'); await p.waitForTimeout(100); const was = await p.textContent('#mtInfo'); await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, was);
    const first = +(await p.getAttribute('.mt-pg:not(.alt) .mt-b', 'data-b'));
    assert.equal(await p.inputValue('#mtCh'), String(X.chapters.find(c => first >= c.from && first <= c.to).n), u + ': after a turn');
    // and the pick survives a redraw of the same page (a resize)
    await p.selectOption('#mtCh', String(X.chapters.at(-1).n)); await p.setViewportSize({ width: 380, height: 844 }); await p.waitForTimeout(350);
    assert.equal(await p.inputValue('#mtCh'), String(X.chapters.at(-1).n)); await p.setViewportSize({ width: 390, height: 844 });
  }
  assert.deepEqual(p.errors, []);
});

test('MAT-06a: «range/?m=jazariyya» — a matn with no recitation: its text under its own name, said plainly, with the way back to its matn; no player, no «لم يُضَف صوتها»', async () => {
  for (const width of [390, 320]) {
    const { p } = await page(width);
    await p.goto(BASE + 'range/?m=jazariyya'); await settle(p);
    assert.equal(await p.textContent('h1'), SR.readT('المقدمة الجزرية')); assert.equal(await p.title(), 'نص المقدمة الجزرية');
    assert.equal(await p.textContent('#noRec'), SR.noRecitation);
    assert.deepEqual(await p.$$eval('#main a.btn', a => a.map(x => [x.textContent, new URL(x.href).pathname + new URL(x.href).search])), [[NAME, '/' + U]]);
    assert.equal(await p.locator('#pp, #none, #matSoon, [data-mat], .nowbar').count(), 0, 'no player and no word of a recitation to come');
    assert.ok(!(await p.textContent('#app')).includes(SR.matSoon('').slice(0, 12)), 'not «لم يُضَف صوتها…»');
    assert.deepEqual(await p.$$eval('details[data-read]', d => d.map(x => [x.dataset.read, x.open])), [['jazariyya', true]], 'its text, open, and no other material\'s');
    // GEN-08: the note of a poem's text, and the correction mail named by this poem
    assert.ok((await p.textContent('#notes')).includes(S.notes.tuhfa)); assert.equal(new URL(await p.getAttribute('#notes a[href^="mailto:"]', 'href')).searchParams.get('subject'), 'ملاحظة على نص الجزرية');
    await noSideScroll(p, 'range ' + width);
    await p.click('#main a.btn'); await p.waitForSelector('.mt-b'); assert.equal(await p.textContent('h1'), NAME);
    assert.deepEqual(p.errors, []);
  }
});

test('DATA-17: a partly verified poem at 320 px — the pending abyat as runs, a count beyond three runs; the line wraps, nothing passes the screen, the page keeps its place', async () => {
  const cases = [
    [b => b !== 58 && b !== 100, M.pendingSome('١–٥٧، ٥٩–٩٩، ١٠١–١٠٩')],                      // three runs
    [b => b === 7, M.pendingSome('٧')],
    [b => b % 2 === 1, M.pendingCount('٥٥')],                                                   // 55 runs: the count
    [b => ![10, 20, 30].includes(b), M.pendingCount('١٠٦')]                                     // four runs
  ];
  assert.equal(M.pendingCount('٥٥'), 'قيد المراجعة: ٥٥ من أبيات هذا المتن');
  for (const [isPending, want] of cases) {
    const { ctx, p } = await page(320, { serviceWorkers: 'block' });
    const X = { ...T, review: Object.fromEntries(Object.keys(T.abyat).map(b => [b, isPending(+b) ? 'pending' : 'verified'])) };
    await ctx.route('**/data/jazariyya/abyat.json*', r => r.fulfill({ json: X }));
    await p.goto(BASE + U); await settle(p);
    assert.equal(await p.textContent('#mtRev'), want);
    const m = await p.evaluate(() => { const x = document.querySelector('#mtRev'), r = x.getBoundingClientRect(), pg = document.querySelector('.mt-pg:not(.alt)').getBoundingClientRect(), rows = document.querySelector('.mt-pg:not(.alt) .rows'); return { in: r.left >= 0 && r.right <= innerWidth && x.scrollWidth <= x.clientWidth + 1, lines: Math.round(r.height / parseFloat(getComputedStyle(x).lineHeight)), ratio: pg.width / pg.height, fit: rows.scrollHeight <= rows.clientHeight + 1, above: r.bottom <= pg.top + 1 }; });
    assert.ok(m.in, want + ': inside the screen'); assert.ok(m.lines <= 2, `${want}: ${m.lines} lines`); assert.ok(m.above && m.fit && Math.abs(m.ratio - 0.64) < 0.01, 'the page is whole, under the line: ' + JSON.stringify(m));
    await noSideScroll(p, want);
    assert.deepEqual(p.errors, []);
  }
});

// ---------- TST-122 (e2e): the sharh of the Jazariyya (CNT-06) and what the source review changed ----------
test('CNT-06, MTN-09: tap bayt 1 and the first bayt of every chapter — our explanation, its mark, its examples in the Quran font, its source links; the box comes into view; nothing is clipped at 390 and 320 px', async () => {
  const picks = [...new Set([1, ...T.chapters.map(c => c.from), 53, 10, 107])];   // 53: the longest explanation; 10: three sources; 107: an added bayt
  assert.equal(picks.length, 21);
  for (const width of [390, 320]) {
    const { p } = await page(width);
    await p.goto(BASE + U); await settle(p); await p.evaluate(() => document.fonts.ready);
    // the font of a Quran example in the Tuhfa's box: the Jazariyya's examples are set in the same one
    await p.goto(BASE + 'matn/?b=6'); await p.waitForSelector('#mtBox .st-ex .qf'); const quranFont = await p.$eval('#mtBox .st-ex .qf', x => getComputedStyle(x).fontFamily); assert.match(quranFont, sourceOf(DIST)('\u06E1') === '\u0652' ? /^"KFGQPC Hafs"/ : /^"Amiri Quran"/);
    await p.goto(BASE + U); await settle(p);
    for (const b of picks) {
      const e = SHJ.abyat[b];
      if (!(await p.locator(`.mt-pg:not(.alt) .mt-b[data-b="${b}"]`).count())) { await p.selectOption('#mtCh', String(T.chapters.find(c => b >= c.from && b <= c.to).n)); await p.waitForTimeout(150); while (!(await p.locator(`.mt-pg:not(.alt) .mt-b[data-b="${b}"]`).count())) { const was = await p.textContent('#mtInfo'); await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, was); } }
      await p.evaluate(() => scrollTo(0, 0));
      await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
      await p.click(`.mt-pg:not(.alt) .mt-b[data-b="${b}"]`); await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), e.m);
      const box = p.locator('#mtBox');
      assert.equal(await box.locator('.frag').textContent(), T.abyat[b][0] + M.star + T.abyat[b][1], `bayt ${b}: the bayt itself heads the box`);
      assert.equal(await box.locator('p.muted.small').first().textContent(), S.reviewNote + M.sep + S.oursNote, `bayt ${b}: the marks`);
      assert.equal(await box.locator('b').textContent(), M.shOf(n(b)), `bayt ${b}: named at the head of the sheet`);
      assert.equal(await box.locator('p:nth-of-type(3)').textContent(), e.m, `bayt ${b}: the explanation, as the data has it`);
      assert.deepEqual(await box.locator('a[target=_blank]').evaluateAll(xs => xs.map(x => [x.textContent, x.href, x.rel])), e.src.map(([t, u]) => [t, u, 'noopener']), `bayt ${b}: its source links`);
      assert.deepEqual((await box.locator('.st-ex li').evaluateAll(xs => xs.map(x => [x.querySelector('.qf').textContent, getComputedStyle(x.querySelector('.qf')).fontFamily]))).map(([t, f]) => [sourceOf(DIST)(t), f]), (e.ex || []).map(x => [x.w, quranFont]), `bayt ${b}: its examples, the Tanzil words in the Quran font`);
      for (const x of e.ex || []) assert.ok((await box.textContent()).includes(x.note), `bayt ${b}: the note of ${x.ref}`);
      // MTN-09: the sharh is on the screen. Since 2026-12-27 it is the sheet of the tafsir (owner: «خليها متسقة»): fixed at
      // the foot and scrolled inside itself to its end, not laid out in the page
      await p.waitForFunction(() => { const r = document.querySelector('#mtBox').getBoundingClientRect(); return r.top >= -1 && r.top < innerHeight - 40; }, null, { timeout: 5000 });
      const m = await p.evaluate(() => { const box = document.querySelector('#mtBox'), r = box.getBoundingClientRect(); return { side: document.documentElement.scrollWidth <= innerWidth, inside: r.left >= 0 && r.right <= innerWidth, clipped: [box, ...box.querySelectorAll('*:not(#mtMk *)')].filter(x => { const q = x.getBoundingClientRect(), o = getComputedStyle(x); return q.left < r.left - 0.5 || q.right > r.right + 0.5 || x.scrollWidth > x.clientWidth + 1 || (o.overflowY !== 'visible' && x.scrollHeight > x.clientHeight + 1); }).map(x => x.tagName), whole: (sh => sh.scrollHeight >= box.offsetHeight && getComputedStyle(sh).overflowY === 'auto')(document.querySelector('#mtSh')) }; });
      assert.deepEqual(m, { side: true, inside: true, clipped: [], whole: true }, `${width}px bayt ${b}`);
    }
    // with the box open, the lines under the abyat of that page still read: one row each, inside the page, under their bayt
    await p.goto(BASE + U + '&b=107'); await settle(p); await p.waitForSelector('#mtBox p:nth-of-type(3)');
    const ls = await p.$$eval('.mt-pg:not(.alt) [data-nb]', xs => xs.map(x => { const r = x.getBoundingClientRect(), pg = x.closest('.mt-pg').getBoundingClientRect(), b = x.previousElementSibling.getBoundingClientRect(), box = document.querySelector('#mtSh').getBoundingClientRect(), more = document.documentElement.scrollHeight - innerHeight - scrollY; return { b: +x.dataset.nb, t: x.textContent, px: parseFloat(getComputedStyle(x).fontSize), rows: x.getClientRects().length, in: r.left >= pg.left && r.right <= pg.right && x.scrollWidth <= x.clientWidth, under: r.top >= b.bottom - 1, clear: r.bottom - more <= box.top + 1 };   /* (the page scrolls it clear of the sheet) */ }));
    // (which abyat share the page of 107 is `paginate`'s to say — MTN-11 moved the last page — and their lines are LINES')
    const on107 = PAGES.find(pg => pg.some(x => x[0] === 'b' && x[1] === 107)).filter(x => x[0] === 'b').map(x => x[1]), want107 = LINES.filter(([b]) => on107.includes(b));
    assert.ok(want107.length >= 2 && want107.some(([b]) => b === 107), 'the page of 107 has more than its own line');
    assert.deepEqual(ls.map(l => [l.b, l.t]), want107); assert.equal(ls.find(l => l.b === 107).t, M.added(ED));
    for (const l of ls) assert.ok(l.px >= 11 && l.rows === 1 && l.in && l.under && l.clear, `${width}px: ${JSON.stringify(l)}`);
    assert.equal(await p.getAttribute('.mt-b[data-b="107"]', 'aria-pressed'), 'true');
    assert.deepEqual(p.errors, []);
  }
});

// OFF-05b: the Jazariyya's sharh is not precached (the full-audio precache had no room for it): it is read as the matn
// page opens and kept from then on
// (an async condition is polled inside the page: the answer of each try is awaited there)
const until = async (p, fn, arg, ms = 30000) => assert.ok(await p.evaluate(async ([src, arg, ms]) => { const f = (0, eval)('(' + src + ')'), end = Date.now() + ms; for (;;) { if (await f(arg)) return true; if (Date.now() > end) return false; await new Promise(r => setTimeout(r, 200)); } }, [fn.toString(), arg, ms]), 'in time: ' + fn.toString().slice(0, 90));
const inDataCache = p => until(p, async () => !!(await (await caches.open('khayr-data-v1')).match(new URL('../data/jazariyya/sharh.json', location.href).href)), null, 10000);
const real = errs => errs.filter(e => !/Failed to load resource|net::ERR_/.test(e));   // (a fetch refused offline is logged by the browser)
test('CNT-06, OFF-05b: the sharh is outside the precache and kept once read — open the matn online, go offline, tap a bayt: its explanation and examples; tapping it again closes the box', async () => {
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8'); assert.ok(!sw.includes('"data/jazariyya/sharh.json"'), 'not in the precache list'); assert.ok(sw.includes('"data/tuhfa/sharh.json"'), 'the Tuhfa\'s is, as before');
  assert.ok(fs.existsSync(path.join(DIST, 'data/jazariyya/sharh.json')));
  const { ctx, p } = await page();
  await p.goto(BASE); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await p.goto(BASE + U); await p.waitForSelector('.mt-b'); await inDataCache(p);   // read as the page opens: no tap yet
  assert.equal(await p.locator('#mtBox').count(), 0);
  await ctx.setOffline(true);
  const b = T.chapters[8].from;
  await p.goto(BASE + U + '&b=' + b); await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), SHJ.abyat[b].m);
  assert.equal(await p.locator('#mtBox .st-ex li').count(), (SHJ.abyat[b].ex || []).length); assert.ok((await p.textContent('#mtBox')).includes(S.oursNote)); assert.equal(await p.locator('#mtNoSh').count(), 0);
  const o = +(await p.$$eval('.mt-pg:not(.alt) .mt-b', (xs, b) => xs.map(x => x.dataset.b).find(k => +k !== b), b));   // another bayt of the page shown
  await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
  await p.click(`.mt-pg:not(.alt) .mt-b[data-b="${o}"]`); await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), SHJ.abyat[o].m);
  await p.evaluate(() => scrollTo(0, 0)); await p.click(`.mt-pg:not(.alt) .mt-b[data-b="${o}"]`); await p.waitForFunction(() => !document.querySelector('#mtBox'));
  // the Tuhfa's sharh is where it was: precached, offline without ever opening its page
  await p.goto(BASE + 'matn/?b=6'); await p.waitForSelector('#mtBox .st-ex li'); assert.ok((await p.textContent('#mtBox')).includes(S.oursNote));
  assert.deepEqual(real(p.errors), []);
});

test('CNT-06, OFF-05b: never opened and offline — a tapped bayt shows the bayt and says plainly that the sharh could not be loaded; no error, no dead end: with the network back, the next tap shows it', async () => {
  for (const width of [390, 320]) {
    const { ctx, p } = await page(width);
    await p.goto(BASE); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await ctx.setOffline(true);
    await p.goto(BASE + U); await p.waitForSelector('.mt-b');   // the text is precached
    await p.click('.mt-pg:not(.alt) .mt-b[data-b="2"]'); await p.waitForSelector('#mtNoSh');
    assert.equal(await p.textContent('#mtNoSh'), M.sharhFail); assert.equal(M.sharhFail, 'تعذّر تحميل الشرح. تحقّق من الاتصال، ثم المس البيت مرة أخرى.'); assert.equal(await p.getAttribute('#mtNoSh', 'role'), 'status');
    const box = await p.textContent('#mtBox'); assert.ok(box.includes(T.abyat[2][0]) && box.includes(M.bayt(n(2))) && box.includes(S.reviewNote)); assert.ok(!box.includes(S.oursNote), 'no mark of an explanation that is not shown');
    assert.equal(await p.locator('#main .banner.warn').count(), 0, 'the page itself is whole'); await noSideScroll(p, 'offline ' + width);
    assert.ok(await p.evaluate(() => { const r = document.querySelector('#mtNoSh').getBoundingClientRect(), bx = document.querySelector('#mtBox').getBoundingClientRect(); return r.left >= bx.left && r.right <= bx.right; }));
    // still offline: another tap asks again and says the same; the page turns as ever
    await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
    await p.evaluate(() => scrollTo(0, 0)); await p.click('.mt-pg:not(.alt) .mt-b[data-b="3"]'); await p.waitForFunction(t => document.querySelector('#mtBox .frag')?.textContent.includes(t), T.abyat[3][0]); await p.waitForSelector('#mtNoSh');
    await p.keyboard.press('Escape'); await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent === t, M.oneShort('٢'));
    // the network is back: the next tap brings the explanation (and it is kept: offline again, it is still there)
    await ctx.setOffline(false);
    const b = +(await p.getAttribute('.mt-pg:not(.alt) .mt-b', 'data-b'));
    await p.evaluate(() => scrollTo(0, 0)); await p.click(`.mt-pg:not(.alt) .mt-b[data-b="${b}"]`); await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), SHJ.abyat[b].m, { timeout: 10000 });
    assert.equal(await p.locator('#mtNoSh').count(), 0); await inDataCache(p);
    await ctx.setOffline(true); await p.reload(); await p.waitForSelector('.mt-pg:not(.alt) .mt-b');
    await p.locator('.mt-pg:not(.alt) .mt-b').first().click(); await p.waitForSelector('#mtBox p:nth-of-type(3)'); assert.equal(await p.locator('#mtNoSh').count(), 0);
    assert.deepEqual(real(p.errors), []);
  }
});

test('OFF-05b, OFF-10: a reader who has the build of de21a76 (the text, no sharh) takes this build — the update installs, and the sharh opened once online is there offline', async t => {
  const OLD = 'de21a76', git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'buffer', maxBuffer: 1 << 30 });
  if (git('cat-file', '-e', OLD + '^{commit}').status !== 0) return t.skip('commit ' + OLD + ' is not in this clone');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-old-'));
  let server, current;
  try {
    // that commit's tree, built by its own tools (nothing of the working tree is touched)
    const tar = git('archive', OLD, 'site', 'tools', 'data', 'schemas', 'package.json'); assert.equal(tar.status, 0);
    assert.equal(spawnSync('tar', ['-x', '-C', tmp], { input: tar.stdout }).status, 0);
    const b0 = spawnSync(process.execPath, ['tools/build.mjs', '--out', 'dist-old', '--audio', 'off', '--version', '9.0.1'], { cwd: tmp, encoding: 'utf8' }); assert.equal(b0.status, 0, b0.stdout + b0.stderr);
    const old = path.join(tmp, 'dist-old'); assert.ok(!fs.existsSync(path.join(old, 'data/jazariyya/sharh.json')), 'the old build has no sharh of the Jazariyya');
    const use = dir => { current = createServer(dir, { cacheControl: 'max-age=600' }).listeners('request')[0]; };
    server = http.createServer((req, res) => current(req, res)); await new Promise(r => server.listen(0, r)); const B = `http://localhost:${server.address().port}/`;
    use(old);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); open.add(ctx); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(B); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await p.goto(B + U); await p.waitForSelector('.mt-b'); await p.click('.mt-b[data-b="1"]'); await p.waitForSelector('#mtBox');
    assert.ok(!(await p.textContent('#mtBox')).includes(S.oursNote), 'the old build: the bayt, no explanation');
    const oldHash = JSON.parse(fs.readFileSync(path.join(old, 'build.json'), 'utf8')).hash, newHash = JSON.parse(fs.readFileSync(path.join(DIST, 'build.json'), 'utf8')).hash; assert.notEqual(oldHash, newHash);
    use(DIST);
    await p.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); });
    await until(p, async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r?.waiting && !r.installing; }, null, 60000);
    // «حدّث الآن» in the page's words: the waiting worker is told to take over (the page may already have told it)
    await p.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); reg.waiting?.postMessage({ type: 'SKIP_WAITING' }); }).catch(() => {});   // (the page reloads itself when the new worker takes over)
    await p.waitForTimeout(1500); await p.goto(B + U); await p.waitForSelector('.mt-b');
    await until(p, async want => { const ks = (await caches.keys()).filter(k => k.startsWith('khayr-app-')); return ks.length === 1 && ks[0] === want; }, 'khayr-app-' + newHash);   // one app cache: the new build's
    await p.reload(); await p.waitForSelector('.mt-b');
    await inDataCache(p);
    await ctx.setOffline(true);
    await p.reload(); await p.waitForSelector('.mt-pg:not(.alt) .mt-b'); await p.click('.mt-pg:not(.alt) .mt-b[data-b="1"]');
    await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), SHJ.abyat[1].m, ); assert.ok((await p.textContent('#mtBox')).includes(S.oursNote));
    assert.deepEqual(errs, []);
  } finally { server?.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('LIC-34: the chapters are the agreed headings — on the page, in the select and on the listening page\'s text; the longest name fits at 320 px', async () => {
  const { p } = await page();
  const names = T.chapters.map(c => c.name); assert.ok(!names.some(t => /[\[\]]/.test(t))); assert.equal(names.at(-1), 'خاتمة'); assert.equal(names[0], 'المقدمة'); assert.equal(names[9], 'باب النون والميم المشددتين والميم الساكنة'); assert.ok(!names.some(t => t.startsWith('فِي')), 'none of the edition\'s «في …» headings');
  await p.goto(BASE + U + '&b=109'); await settle(p);
  assert.ok(!(await p.textContent('#main')).includes('['), 'no bracket on the last page');
  assert.ok(!(await p.$$eval('#mtCh option', xs => xs.map(x => x.textContent).join(''))).includes('['));
  assert.deepEqual(await shown(p).then(x => x.at(-1)), [109, ...T.abyat[109]]);
  // the longest name (chapter 10) at 320 and 390 px: as a heading it is one line inside the page, the page's rows still fit; as the page's
  // running head (its short name, on the page whose first bayt is its own) it does not meet the poem's title; no sideways scroll
  for (const width of [320, 390]) {
    const { p: q } = await page(width); const c = T.chapters[9];
    await q.goto(BASE + U); await settle(q); await q.selectOption('#mtCh', '10'); await q.waitForFunction(b => !!document.querySelector(`.mt-pg:not(.alt) .mt-b[data-b="${b}"]`), c.from);
    assert.equal(await q.$eval('#mtCh', x => x.selectedOptions[0].textContent), M.chOpt(n(10), c.name));
    const h = await q.$$eval('.mt-pg:not(.alt) .mt-h', (xs, name) => { const x = xs.find(y => y.textContent === name), r = x.getBoundingClientRect(), pg = x.closest('.mt-pg').getBoundingClientRect(), rows = x.closest('.rows'); return { lines: Math.round(r.height / parseFloat(getComputedStyle(x).lineHeight)), in: r.left >= pg.left - 0.5 && r.right <= pg.right + 0.5 && x.scrollWidth <= x.clientWidth + 1, fit: rows.scrollHeight <= rows.clientHeight + 1 }; }, c.name);
    assert.deepEqual(h, { lines: 1, in: true, fit: true }, `${width}px: the heading of chapter 10`); await noSideScroll(q, `chapter 10 at ${width}px`);
    await q.goto(BASE + U + '&b=' + (c.from + 1)); await settle(q);
    const ph = await q.$eval('.mt-pg:not(.alt) .ph', x => { const [a, b] = [...x.children].map(y => y.getBoundingClientRect()); return { text: x.children[0].textContent, apart: a.right <= b.left || b.right <= a.left, lines: [...x.children].map(y => y.getClientRects().length) }; });
    assert.deepEqual(ph, { text: c.short, apart: true, lines: [1, 1] }, `${width}px: the running head`); await noSideScroll(q, `running head at ${width}px`);
    assert.deepEqual(q.errors, []);
  }
  await p.goto(BASE + 'range/?m=jazariyya'); await settle(p);
  assert.deepEqual(await p.$$eval('details[data-read="jazariyya"] .tx-h', xs => xs.map(x => x.textContent)), names);
  assert.deepEqual(p.errors, []);
});
