// TST-121 (e2e): «المقدمة الجزرية» on the site (LIC-34, HUB-16, MTN-10) — its page `matn/?m=jazariyya` at phone width:
// the text byte for byte, its chapters, «قيد المراجعة», the line of the second edition under a bayt, offline, no
// sideways scroll at 390 and 320 px, the type size beside the Tuhfa's. Needs dist/ (npm run build) or KH_DIST.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { M } from '../../site/assets/js/core/strings.matn.ar.js';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { SH } from '../../site/assets/js/core/strings.hub.ar.js';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { AD } from '../../site/assets/js/core/strings.admin.ar.js';
import { paginate } from '../../site/assets/js/core/matn-logic.js';
import { SR } from '../../site/assets/js/core/strings.range.ar.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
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
  assert.deepEqual(await p.$$eval('#mtCh option', xs => xs.map(x => x.textContent)), T.chapters.map(c => M.chOpt(n(c.n), c.name)), 'all 18 chapters, as the edition heads them');
  assert.equal(await p.locator('#mtCh option').count(), 18);
  const all = [], heads = [];
  for (let k = 1; k <= PAGES.length; k++) {
    assert.equal(await p.textContent('#mtInfo'), M.one(n(k), k % 2 ? M.right : M.left));
    all.push(...await shown(p)); heads.push(...await p.$$eval('.mt-pg:not(.alt) .mt-h', xs => xs.map(x => x.textContent)));
    assert.ok(await p.evaluate(() => { const r = document.querySelector('.mt-pg:not(.alt) .rows'); return r.scrollHeight <= r.clientHeight + 1; }), `page ${k}: the rows fit the page`);
    await noSideScroll(p, 'page ' + k);
    if (k < PAGES.length) { await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, M.one(n(k), k % 2 ? M.right : M.left)); }
  }
  assert.equal(await p.isDisabled('#mtNext'), true, 'the last page');
  assert.deepEqual(all, Object.entries(T.abyat).map(([k, b]) => [+k, ...b]), 'every bayt once, in order, as the data has it');
  assert.equal(all.length, 109); assert.deepEqual(all[0], [1, ...T.abyat[1]]); assert.deepEqual(all.at(-1), [109, ...T.abyat[109]]);
  assert.deepEqual(heads, T.chapters.map(c => c.name));
  assert.equal(await p.locator('#main nav.go a').count(), 0, 'no exam and no recitation yet: no link to them');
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
  // every line of the poem: 19 abyat with a word (two words on two of them), 2 added
  const got = [];
  await p.goto(BASE + U + '&b=1'); await settle(p);
  for (let k = 1; k <= PAGES.length; k++) { got.push(...await lines(p)); if (k < PAGES.length) { const was = await p.textContent('#mtInfo'); await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, was); } }
  assert.deepEqual(got, LINES.map(([b, t]) => [b, t, String(b)])); assert.equal(got.length, 23, '21 other words, each on its line, and the two added abyat');
  assert.deepEqual(got.filter(l => l[1] === M.added(ED)).map(l => l[0]), [107, 109]);
  assert.deepEqual(got.filter(l => l[0] === 82).map(l => l[1]), T.variants[82].map(v => M.variant(v.text, v.at, ED)), 'two words on one bayt: two lines, each naming its word');
  assert.ok(!got.some(l => l[1].includes('ووزنزهم')), 'the typing slip of bayt 93 is not shown as a reading');
  // the last page holds both added abyat: the line is small, in one row, inside the page; the two abyat are set like any other
  ls = await p.$$eval('.mt-pg:not(.alt) [data-nb]', xs => xs.map(x => { const r = x.getBoundingClientRect(), pg = x.closest('.mt-pg').getBoundingClientRect(), b = x.previousElementSibling.getBoundingClientRect(); return { px: parseFloat(getComputedStyle(x).fontSize), rows: x.getClientRects().length, in: r.left >= pg.left && r.right <= pg.right && x.scrollWidth <= x.clientWidth, under: r.top >= b.bottom - 1, bayt: parseFloat(getComputedStyle(x.previousElementSibling).fontSize) }; }));
  assert.ok(ls.length >= 3, 'the lines of 107, 108 and 109 at least');
  for (const l of ls) { assert.ok(l.px >= 11, `the line is readable: ${l.px}px`); assert.ok(l.px < l.bayt, 'and smaller than the poem'); assert.ok(l.in && l.under, JSON.stringify(l)); }
  assert.deepEqual((await shown(p)).filter(b => b[0] === 107 || b[0] === 109).map(b => b.slice(1)), [T.abyat[107], T.abyat[109]]);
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
    await p.click(`.mt-b[data-b="${b}"]`); await p.waitForFunction(b => document.querySelector('#mtBox')?.textContent.includes(b), M.bayt(n(b)));
    const box = await p.textContent('#mtBox');
    assert.ok(box.includes(S.reviewNote), `bayt ${b}: ${box}`); assert.equal(S.reviewNote, 'قيد المراجعة');
    assert.ok(box.includes(T.abyat[b][0]) && box.includes(T.abyat[b][1])); assert.ok(!box.includes(S.oursNote), 'no sharh yet, so no mark of ours');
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
  await p.click('#mtNext'); await p.click('#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent === t, M.one('٣', M.right));
  await p.waitForTimeout(400);   // the place is written
  await p.reload(); await p.waitForSelector('.mt-pg:not(.alt) .mt-b');
  assert.equal(await p.textContent('#mtInfo'), M.one('٣', M.right), 'the page left, after a reload offline'); assert.ok(p.url().endsWith(U));
  assert.deepEqual((await lines(p)).map(l => l[0]), [27], 'with its line');
  // its place is its own: the Tuhfa opens at its first page
  await p.goto(BASE + 'matn/'); await p.waitForSelector('.mt-b'); assert.equal(await p.textContent('#mtInfo'), M.one('١', M.right)); assert.equal(await p.title(), M.pageTitle);
  await p.goto(BASE); await p.waitForSelector('#main a.card');
  assert.equal(await p.textContent('#main a.card[href$="matn/?m=jazariyya"] .t b'), NAME);
  assert.deepEqual(p.errors, []);
});

test('HUB-16, LIC-34: the hub — «متون التجويد» holds the Tuhfa and then the Jazariyya, each under its title; the Jazariyya has its matn card only', async () => {
  for (const [width, scheme] of [[390, 'light'], [320, 'dark']]) {
    const { p } = await page(width, { colorScheme: scheme });
    await p.goto(BASE); await settle(p);
    const sec = p.locator('#main section.sec', { has: p.locator('h2', { hasText: 'متون التجويد' }) }); assert.equal(await sec.count(), 1);
    const items = await sec.locator('h3, a.card').evaluateAll(xs => xs.map(x => (x.tagName === 'H3' ? x.textContent : new URL(x.href).pathname.replace(/^\/+/, '') + new URL(x.href).search + '|' + x.querySelector('.t b').textContent)));
    assert.equal(items[0], 'تحفة الأطفال'); assert.equal(items[1], 'matn/|متن تحفة الأطفال'); assert.equal(items[2], 'exam/?id=tuhfa|اختبار تحفة الأطفال');
    assert.deepEqual(items.slice(-2), ['المقدمة الجزرية', `${U}|${NAME}`], 'after the Tuhfa: its title, then its one card — ' + items.join(' / '));
    assert.equal(await p.textContent(`#main a.card[href$="${U}"] .t .s`), SH.matnSubPlain, 'it has no sharh yet, and the card does not promise one');
    assert.equal(await p.locator('a[href*="id=jazariyya"], a[href*="range/?m=jazariyya"]').count(), 0);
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
  assert.deepEqual(await box.locator('a').evaluateAll(a => a.map(x => x.href)), ['https://shamela.ws/book/581', 'https://shamela.ws/book/12093']);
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
  assert.ok((await sec.locator('[data-id="matn jazariyya 109"]').textContent()).includes(M.added(ED)));
  // the notes for the owner, each beside its bayt and nowhere else
  const RN = json(path.join(ROOT, 'site/data/review.json')).poems[0].notes;
  assert.deepEqual(Object.keys(RN).map(Number), [58, 93, 107, 109]);
  assert.deepEqual(await sec.locator('[data-id]:has([data-rn])').evaluateAll(xs => xs.map(x => [x.dataset.id, x.querySelector('[data-rn]').textContent])), Object.entries(RN).map(([b, t]) => [`matn jazariyya ${b}`, t]));
  assert.ok((await row.locator('a').getAttribute('href')).endsWith('matn/?m=jazariyya&b=27'));
  await row.locator('[data-v="ok"]').click(); assert.equal(await row.locator('[data-v="ok"]').getAttribute('aria-pressed'), 'true');
  await row.locator('a').click(); await p.waitForSelector('.mt-b[data-b="27"][aria-pressed="true"]');
  // the Tuhfa's sharh rows keep their ids (the owner's marks are kept under them)
  await p.goto(BASE + 'admin/'); await p.waitForSelector('[data-id="sharh 3"]'); assert.equal(await p.locator('[data-id^="sharh "]').count(), 61);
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
