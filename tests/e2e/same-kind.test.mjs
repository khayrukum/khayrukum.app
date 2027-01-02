// TST-146 (NFR-FEEL-11; owner 2026-12-27 14:49 Cairo: «خليك دايما كونسيستنت»): «المصحف» and a matn's page are one kind.
// One table of gestures and layout facts, run by the same code on `mushaf/` and on `matn/` (both poems), upright
// (390×844) and sideways (844×390). Each row must give what is expected AND the same on both pages. A new row is added
// whenever one of the two pages gets a gesture or a layout rule. Recorded exceptions, not rows here: (1) the matn has
// no «تسميع حر» and no «تلاوة» sign; (2) the result of «التسميع الحر» closes by its button only; (3) the retry tap of
// OFF-05b. (A fourth, where the matn's sharh stood outside «ملء الشاشة», is gone: owner 2026-12-27 20:26,
// «خليها متسقة» — it is the sheet of the tafsir.)
// Real touches (CDP). «المصحف» gets a stand-in font. Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
let browser, srv, BASE; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); });

// ---------- the two pages, by what differs in their names only ----------
const MUSHAF = {
  kind: '«المصحف»', url: 'mushaf/', ready: '.mt-pg .w', p: 'mu', sheet: '#muTaf', x: '#muTafX',
  item: '.mt-pg:not(.alt) .w[data-v="1:1"]', other: '.mt-pg:not(.alt) .w[data-v="1:6"]',
  isOpen: () => !document.querySelector('#muTaf').hidden,
  chip: () => document.querySelector('#muInfo').textContent,
  page: () => +document.querySelector('.mt-pg:not(.alt)').dataset.p,
};
const matnOf = url => ({
  kind: url, url, ready: '.mt-b', p: 'mt', sheet: '#mtSh', x: '#mtShX',
  item: '.mt-pg:not(.alt) .mt-b[data-b="1"]', other: '.mt-pg:not(.alt) .mt-b[data-b="3"]',
  isOpen: () => !!document.querySelector('#mtBox') && !document.querySelector('#mtSh').hidden,
  chip: () => document.querySelector('#mtInfo').textContent,
  page: () => +document.querySelector('.mt-pg:not(.alt)').dataset.p,
});

async function visit(K, W, H) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' }); open.add(ctx);
  await ctx.route('**/config.json', async r => { try { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; await r.fulfill({ json: x }); } catch { /* closed */ } });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.W = W; p.H = H; p.K = K;
  await p.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; });
  p.cdp = await ctx.newCDPSession(p);
  await p.goto(BASE); await p.waitForSelector('#main a');
  await fresh(p);
  return p;
}
async function fresh(p) {
  await p.goto(BASE + p.K.url); await p.waitForSelector(p.K.ready, { state: 'attached' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.locator('.swh').click({ timeout: 500 }).catch(() => {});
}
async function drag(p, [x0, y0], [x1, y1]) {
  const pt = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1 }], N = 6;
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
  for (let i = 1; i <= N; i++) { await p.waitForTimeout(20); await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * i / N) }); }
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(350);
}
const point = async (p, sel) => {
  const at = await p.evaluate(sel => {
    const all = [...document.querySelectorAll(sel)].filter(x => x.getClientRects().length);
    for (const scroll of [false, true]) for (const x of all) {
      if (scroll) x.scrollIntoView({ block: 'center' });
      const b = x.getBoundingClientRect(), c = [b.left + b.width / 2, b.top + b.height / 2], e = document.elementFromPoint(...c);
      if (e && x.contains(e)) return c;
    }
    return null;
  }, sel);
  assert.ok(at, `${p.K.kind}: nothing to tap: ${sel}`);
  return at;
};
const tap = async (p, sel) => { const at = await point(p, sel); await drag(p, at, at); };
/** A tap at a place that may be covered by nothing tappable: the middle of the box, whatever is there. */
const tapAt = async (p, sel) => { const at = await p.$eval(sel, x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); await drag(p, at, at); };
const isOpen = p => p.evaluate(p.K.isOpen);
const chip = p => p.evaluate(p.K.chip);
const first = p => p.evaluate(p.K.page);
const marked = p => p.evaluate(() => document.querySelectorAll('.w.on, .mt-b[aria-pressed=true]').length > 0);
const openIt = async p => { if (await isOpen(p)) return; await tap(p, p.K.item); await p.waitForFunction(p.K.isOpen); await p.waitForTimeout(300); };
/** The page button lies under its page's sheet (upright outside «ملء الشاشة», on both pages alike: a row for that stands
 * in UPRIGHT). Such a row has nothing to tap there; «ملء الشاشة» and sideways have the buttons clear. */
const under = (p, id) => p.evaluate(([id, s]) => { const b = document.querySelector(id).getBoundingClientRect(); return !!document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest(s); }, [id, p.K.sheet]);
const UNDER = 'under the sheet';
const state = async p => ({ open: await isOpen(p), marked: await marked(p) });
const SHUT = { open: false, marked: false };
const swipe = async (p, dx) => { const y = p.H / 3, x = p.W / 2 - dx / 2; await drag(p, [x, y], [x + dx, y + 3]); await p.waitForTimeout(300); };
const form = s => s.replace(/[٠-٩]+/g, 'N');

// ---------- the table: [row, what to do and read, what is expected (null: only the same on both)] ----------
const ROWS = [
  ['a tap on a verse / bayt opens its sheet and marks it', async p => { await openIt(p); return state(p); }, { open: true, marked: true }],
  ['a tap inside the sheet closes nothing', async p => { await openIt(p); await tap(p, p.K.sheet + ' p'); return state(p); }, { open: true, marked: true }],
  ['a tap on the paper closes, and turns nothing', async p => { await openIt(p); const a = await first(p); await tap(p, '.mt-pg:not(.alt) .ph'); return { ...await state(p), turned: await first(p) !== a }; }, { ...SHUT, turned: false }],
  ['the same verse / bayt again closes', async p => { await openIt(p); await tap(p, p.K.item); return state(p); }, SHUT],
  ['another verse / bayt changes the sheet to it: open, that one marked, the first not', async p => { await openIt(p); await tap(p, p.K.other); await p.waitForTimeout(300); return { ...await state(p), on: await p.evaluate(([a, b]) => [a, b].map(s => { const x = document.querySelector(s); return x.classList.contains('on') || x.getAttribute('aria-pressed') === 'true'; }), [p.K.item, p.K.other]) }; }, { open: true, marked: true, on: [false, true] }],
  ['Escape closes', async p => { await openIt(p); await p.keyboard.press('Escape'); await p.waitForTimeout(250); return state(p); }, SHUT],
  ['«×»: named, 44 px, at the top of the sheet on the same side', async p => {
    await openIt(p);
    const x = await p.evaluate(([s, x]) => { const a = document.querySelector(x).getBoundingClientRect(), b = document.querySelector(s).getBoundingClientRect(); return { big: a.width >= 43.9 && a.height >= 43.9, side: a.left + a.width / 2 < b.left + b.width / 2 ? 'left' : 'right', top: a.top - b.top < 24, named: /^إغلاق /.test(document.querySelector(x).getAttribute('aria-label') || '') }; }, [p.K.sheet, p.K.x]);
    await tap(p, p.K.x); return { ...x, ...await state(p) };
  }, { big: true, side: 'left', top: true, named: true, ...SHUT }],
  ['a tap on «الصفحة التالية» only closes; the next one turns', async p => {
    await fresh(p); await openIt(p); const a = await first(p); if (await under(p, `#${p.K.p}Next`)) return UNDER;
    await tapAt(p, `#${p.K.p}Next`);
    const one = { ...await state(p), turned: await first(p) !== a }; await tapAt(p, `#${p.K.p}Next`); await p.waitForTimeout(400);
    const two = await first(p) > a; await tapAt(p, `#${p.K.p}Prev`); await p.waitForTimeout(400);
    return { one, two };
  }, { one: { ...SHUT, turned: false }, two: true }],
  ['a tap on the disabled «الصفحة السابقة» closes', async p => { await fresh(p); await openIt(p); const off = await p.$eval(`#${p.K.p}Prev`, x => x.disabled); if (await under(p, `#${p.K.p}Prev`)) return UNDER; await tapAt(p, `#${p.K.p}Prev`); return { off, ...await state(p) }; }, { off: true, ...SHUT }],
  ['the chip\'s words', async p => { await fresh(p); return form(await chip(p)); }, null],
  ['the chip\'s words with a sheet open', async p => { await openIt(p); const c = await chip(p); await p.keyboard.press('Escape'); await p.waitForTimeout(200); return /^ص [٠-٩]/.test(c) ? 'the page' : 'the item is named'; }, null],
  ['a swipe to the right goes forward and closes; to the left goes back', async p => {
    await fresh(p); const a = await first(p); await openIt(p); await swipe(p, 160); const b = await first(p), s = await state(p);
    await swipe(p, -160); return { forward: b > a, back: await first(p) === a, ...s };
  }, { forward: true, back: true, ...SHUT }],
  ['the arrow keys: left forward, right back', async p => {
    await fresh(p); const a = await first(p); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400); const b = await first(p);
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400); return { forward: b > a, back: await first(p) === a };
  }, { forward: true, back: true }],
  ['the page is kept over a reload', async p => {
    await fresh(p); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(500); const a = await first(p); await fresh(p); const kept = await first(p) === a;
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500); return kept;
  }, true],
  ['«رجوع» with a sheet open leaves the page', async p => { await p.goto(BASE); await p.waitForSelector('#main a'); await fresh(p); await openIt(p); await p.goBack(); await p.waitForTimeout(600); const left = p.url() === BASE; await fresh(p); return left; }, true],
  ['nothing scrolls sideways', async p => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true],
];

/** Where an open sheet stands, and how tall it may grow. */
const place = async p => p.$eval(p.K.sheet, x => { const b = x.getBoundingClientRect(), s = getComputedStyle(x); const long = document.createElement('div'); long.style.cssText = 'block-size:2000px;flex:none'; x.append(long); const tallest = Math.round(x.getBoundingClientRect().height); long.remove();
  return { position: s.position, left: Math.round(b.left), right: Math.round(b.right), bottom: Math.round(b.bottom), tallest, z: s.zIndex, padding: s.padding }; });

const UPRIGHT = [
  ['the sheet: fixed at the foot, the screen\'s width, 40 % of its height at most', async p => { await fresh(p); await openIt(p); await p.waitForTimeout(400); const m = await place(p); await p.keyboard.press('Escape'); return m; },
    { position: 'fixed', left: 0, right: 390, bottom: 844, tallest: 338, z: '42', padding: '9.6px 14.4px' }],
  ['the strip is under the open sheet', async p => { await fresh(p); await openIt(p); const u = [await under(p, `#${p.K.p}Next`), await under(p, `#${p.K.p}Full`)]; await p.keyboard.press('Escape'); return u; }, [true, true]],
  ['closed, the page is as before: its height, the scroll, the strip', async p => {
    await fresh(p); const read = () => p.evaluate(() => [document.documentElement.scrollHeight, scrollY, Math.round(document.querySelector('.mt-nav').getBoundingClientRect().top)]);
    const at = await point(p, p.K.item), a = await read(); await drag(p, at, at); await p.waitForTimeout(300); if (!await p.evaluate(p.K.isOpen)) return 'FAILED: the sheet did not open'; await p.evaluate(() => scrollBy(0, 200)); await drag(p, [6, 100], [6, 100]); await p.waitForTimeout(300);
    return isDeepStrictEqual(await read(), a);
  }, true],
  ['one strip at the foot, 45 px', async p => { await fresh(p); return p.$eval('.mt-nav', x => { const b = x.getBoundingClientRect(); return { h: Math.round(b.height), foot: Math.round(innerHeight - b.bottom) }; }); }, { h: 45, foot: 0 }],
  ['the strip\'s signs, in order (without «تلاوة» and «تسميع»)', async p => p.$$eval('.mt-nav > button, .mt-nav > a', xs => xs.filter(x => x.getClientRects().length && !/^mu(Play|Free)$/.test(x.id)).map(x => x.getAttribute('aria-label'))), ['الصفحة السابقة', 'ملء الشاشة', 'الصفحة التالية']],
  ['«ملء الشاشة»: in, the signs fade, a tap wakes them and turns nothing, «رجوع» out', async p => {
    await fresh(p); const a = await first(p); await tapAt(p, `#${p.K.p}Full`); await p.waitForTimeout(300);
    const inn = await p.evaluate(() => document.body.classList.contains('mt-imm'));
    const faded = await p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 }).then(() => true, () => false);
    await drag(p, [5, 200], [5, 200]); const woke = await p.evaluate(() => !document.body.classList.contains('mt-idle'));
    const turned = await first(p) !== a; await p.goBack(); await p.waitForTimeout(600);
    return { inn, faded, woke, turned, out: await p.evaluate(() => !document.body.classList.contains('mt-imm')), stayed: p.url().includes(p.K.url.split('?')[0]) };
  }, { inn: true, faded: true, woke: true, turned: false, out: true, stayed: true }],
  ['«ملء الشاشة»: a tap on «الصفحة التالية» with a sheet open only closes', async p => {
    await fresh(p); await tapAt(p, `#${p.K.p}Full`); await p.waitForTimeout(300); const a = await first(p); await openIt(p); await tapAt(p, `#${p.K.p}Next`);
    const r = { ...await state(p), turned: await first(p) !== a }; await tapAt(p, `#${p.K.p}Full`); await p.waitForTimeout(400); return r;
  }, { ...SHUT, turned: false }],
  ['«ملء الشاشة»: where the sheet stands (edges, foot, greatest height)', async p => {
    await fresh(p); await tapAt(p, `#${p.K.p}Full`); await p.waitForTimeout(300); await openIt(p); await p.waitForTimeout(400);
    const m = await place(p);
    await p.keyboard.press('Escape'); await tapAt(p, `#${p.K.p}Full`); await p.waitForTimeout(400); return m;
  }, null],
];

const SIDEWAYS = [
  ['two whole pages, their boxes', async p => { await fresh(p); return p.$$eval('.mt-pg', xs => xs.filter(x => x.getClientRects().length).map(x => { const b = x.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); })); }, [[422, 0, 250, 390], [172, 0, 250, 390]]],
  ['nothing scrolls', async p => p.evaluate(() => { const s = document.querySelector('.mt-sp'); return s.scrollHeight <= s.clientHeight && document.documentElement.scrollHeight <= innerHeight; }), true],
  ['the same signs in the same places (without «تلاوة» and «تسميع»)', async p => p.evaluate(pre => ['Home', 'Prev', 'Next', 'Full'].map(k => { const x = document.querySelector('#' + pre + k); if (!x.getClientRects().length) return [k, 'not shown']; const b = x.getBoundingClientRect(); return [k, x.getAttribute('aria-label'), ...[b.left, b.top, b.width, b.height].map(Math.round)]; }), p.K.p), null],
  ['the chip\'s corner', async p => p.$eval(`#${p.K.p}Info`, x => { const b = x.getBoundingClientRect(); return [innerWidth - b.right, innerHeight - b.bottom].map(Math.round); }), null],
  ['the signs fade; a tap brings them back and turns nothing', async p => {
    await fresh(p); const a = await first(p);
    const faded = await p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 }).then(() => true, () => false);
    await tap(p, '.mt-pg:not(.alt) .ph'); return { faded, woke: await p.evaluate(() => !document.body.classList.contains('mt-idle')), turned: await first(p) !== a };
  }, { faded: true, woke: true, turned: false }],
  ['where the sheet stands (edges, foot, greatest height)', async p => {
    await fresh(p); await openIt(p); await p.waitForTimeout(400);
    const m = await place(p);
    await p.keyboard.press('Escape'); return m;
  }, null],
];

const seen = new Map();
async function run(K, W, H, rows) {
  const key = `${K.url} ${W}`;
  if (!seen.has(key)) {
    const p = await visit(K, W, H), got = [];
    for (const [name, act] of rows) got.push(await act(p).catch(e => 'FAILED: ' + e.message.split('\n')[0]));
    got.errors = p.errors; seen.set(key, got);
  }
  return seen.get(key);
}

for (const [W, H, more] of [[390, 844, UPRIGHT], [844, 390, SIDEWAYS]]) for (const url of ['matn/', 'matn/?m=jazariyya']) {
  test(`TST-146 (NFR-FEEL-11): «المصحف» and ${url} answer alike at ${W}×${H}`, async () => {
    const rows = [...ROWS, ...more];
    const a = await run(MUSHAF, W, H, rows), b = await run(matnOf(url), W, H, rows), wrong = [];
    rows.forEach(([name, , want], i) => {
      // a row that could not run is wrong; so is one where only one page's strip is under its sheet
      const got = [a[i], b[i]].filter(x => x !== UNDER), failed = got.some(x => typeof x === 'string' && x.startsWith('FAILED'));
      const bad = failed || (want !== null && got.some(x => !isDeepStrictEqual(x, want)));
      if (bad || !isDeepStrictEqual(a[i], b[i])) wrong.push(`${name}\n    «المصحف»: ${JSON.stringify(a[i])}\n    matn: ${JSON.stringify(b[i])}${want === null ? '' : `\n    expected: ${JSON.stringify(want)}`}`);
    });
    assert.equal(wrong.length, 0, `${wrong.length} of ${rows.length} rows:\n  ` + wrong.join('\n  '));
    assert.deepEqual([a.errors, b.errors], [[], []]);
  });
}

// TST-160 c (QZ-24, NFR-FEEL-11; owner 2027-01-01): the four cards that ask «أكمل بعد الآية» show and hide the answer by
// the same button: «اكشف الإجابة» / «أخفِ», with the same aria-expanded.
test('TST-160 c: «اختبار أي مدى», the exam, the random exam and the review have the same «اكشف الإجابة / أخفِ»', async () => {
  const set = { set: ['q/2:2/next'], idx: 0, grades: [null], session: 's-test', startedAt: Date.now(), done: false, updatedAt: Date.now() };
  const t = Date.now() - 5 * 864e5, ev = { id: 'old-1', t, updatedAt: t, dev: 'd', session: 's-old', tool: 'exam', src: 'quran', type: 'next', qid: 'q/2:2/next', g: 'bad', deleted: false, snap: { ask: 'a', prompt: 'p', answerRefs: ['2:3'], answer: 'x', unit: '' } };
  const got = {};
  for (const [what, url, card] of [['quiz', 'quiz/?by=page&from=2&to=2', '#qs > article.q'], ['exam', 'exam/?id=baqarah-1', '#qs > article.q'], ['random', 'random/', '#rq'], ['review', 'random/?due=1', '#rq']]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); open.add(ctx);
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASE + 'about/'); await p.waitForLoadState('networkidle');
    await p.evaluate(async ([set, ev, what]) => { const st = await import('/assets/js/core/store.js'); if (what === 'random') await st.set('random:current', set); if (what === 'review') await st.putEvents([ev]); }, [set, ev, what]);
    await p.goto(BASE + url); await p.waitForLoadState('networkidle'); if (what === 'exam') await p.click('#tab-next');
    const c = p.locator(card).first(), b = c.locator('[data-open], #reveal'); await b.waitFor();
    const look = async () => [(await b.textContent()).trim(), await b.getAttribute('aria-expanded')];
    const seen = [await look()]; await b.click(); await c.locator('.ans').waitFor(); seen.push(await look()); await b.click(); await c.locator('.ans').waitFor({ state: 'detached' }); seen.push(await look());
    got[what] = seen; assert.deepEqual(errors, [], what);
  }
  const want = [['اكشف الإجابة', 'false'], ['أخفِ', 'true'], ['اكشف الإجابة', 'false']];
  assert.deepEqual(got, { quiz: want, exam: want, random: want, review: want });
});
