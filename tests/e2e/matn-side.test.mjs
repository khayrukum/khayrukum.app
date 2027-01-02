// TST-145 (owner 2026-12-27 14:49 Cairo: «و بالعرض اعرض الصفحتين كاملين زي ماعملنا في المصحف... خليك دايما
// كونسيستنت»): MTN-13 — a matn's page on a phone held sideways shows its two pages whole, as «المصحف» does (MSH-21,
// MSH-22 (b)): fitted to the height, always in the layout of «ملء الشاشة», round signs beside them; the layout follows
// the phone, the reader's choice, page, open sharh and history do not. Both poems, and a made-up one with an odd number
// of pages. Real touches (CDP). Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const FX = path.join(ROOT, 'tests/fixtures/poem');
const json = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const POEMS = ['matn/', 'matn/?m=jazariyya'];
let browser, srv, BASE, TMP, T; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-side-e2e-')); fs.cpSync(FX, TMP, { recursive: true });
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/import-poem.mjs'), 'fx', '--root', TMP], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  T = json(path.join(TMP, 'site/data/fx/abyat.json'));
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); if (TMP) fs.rmSync(TMP, { recursive: true, force: true }); });

/** `fx`: the fixture poem in the site's data, its abyat repeated to `fx` of them in one chapter. */
async function page(width, height, { touch = true, inset = null, fx = 0, on = browser } = {}) {
  const ctx = await on.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block', reducedMotion: 'reduce' }); open.add(ctx);
  if (fx) {
    const line = json(path.join(FX, 'site/data/poems.json')).poems[0], one = Object.values(T.abyat);
    const data = fx === true ? T : { ...T, review: {}, variants: {}, abyat: Object.fromEntries(Array.from({ length: fx }, (_, i) => [i + 1, one[i % one.length]])), chapters: [{ ...T.chapters[0], n: 1, from: 1, to: fx }] };
    await ctx.route('**/data/poems.json*', async r => { const j = await (await r.fetch()).json(); j.poems.push({ ...line, sharh: false }); r.fulfill({ json: j }); });
    await ctx.route('**/data/fx/abyat.json*', r => r.fulfill({ json: data }));
  }
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  p.cdp = await ctx.newCDPSession(p); p.inset = { left: 0, right: 0, top: 0, bottom: 0 };
  if (inset) { await p.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: inset }); p.inset = { ...p.inset, ...inset }; }
  await p.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; });
  await p.addInitScript(() => { window.__ls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__ls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  return p;
}
const go = async (p, u) => { await p.goto(BASE + u); await p.waitForSelector('.mt-b'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); await p.locator('.swh').click({ timeout: 500 }).catch(() => {}); };
async function drag(p, [x0, y0], [x1, y1]) {
  const pt = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1 }], N = 6;
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
  for (let i = 1; i <= N; i++) { await p.waitForTimeout(20); await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * i / N) }); }
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(300);
}
const mid = (p, s) => p.$eval(s, x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
const tap = async (p, s) => { const at = await mid(p, s); await drag(p, at, at); };
const cls = (p, c) => p.evaluate(x => document.body.classList.contains(x), c);
const idle = p => p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 });
const boxes = p => p.evaluate(() => {
  const r = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const sp = document.querySelector('.mt-sp'), shown = [...sp.querySelectorAll('.mt-pg')].filter(x => x.getClientRects().length);
  return {
    W: document.documentElement.clientWidth, H: innerHeight, pgs: shown.map(r), n: shown.map(x => +x.dataset.p || 0), qf: parseFloat(sp.style.getPropertyValue('--qf')),
    out: shown.flatMap(x => { const g = x.getBoundingClientRect(); return [...x.querySelectorAll('.rows > *, .ph, .mt-pg > .small')].filter(e => { const b = e.getBoundingClientRect(); return b.top < g.top - 0.5 || b.bottom > g.bottom + 0.5 || b.left < g.left - 0.5 || b.right > g.right + 0.5; }).map(e => x.dataset.p + ':' + e.textContent.slice(0, 20)); }),
    cut: [...sp.querySelectorAll('.h')].filter(h => h.scrollWidth > h.clientWidth + 1).length, tall: sp.scrollHeight - sp.clientHeight, doc: document.documentElement.scrollHeight - innerHeight,
    notes: [...sp.querySelectorAll('[data-nb]')].filter(x => x.getClientRects().length).map(x => parseFloat(getComputedStyle(x).fontSize)), wide: [sp.scrollWidth - sp.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth], y: scrollY,
  };
});
function whole(b, at, inset) {
  const lo = inset.left, hi = b.W - inset.right, top = inset.top, foot = b.H - inset.bottom;
  assert.equal(b.pgs.length, 2, at + ': two pages');
  for (const g of b.pgs) {
    assert.ok(g.l >= lo - 0.5 && g.r <= hi + 0.5 && g.t >= top - 0.5 && g.b <= foot + 0.5, `${at}: the page ${JSON.stringify(g)} is whole`);
    assert.ok(Math.abs(g.w / g.h - 0.64) < 0.01, `${at}: ratio ${(g.w / g.h).toFixed(3)}`);
    assert.ok(Math.abs(g.h - (foot - top)) < 1, `${at}: as high as the view (${g.h} of ${foot - top})`);
  }
  assert.ok(Math.abs(b.pgs[0].h - b.pgs[1].h) < 0.6 && Math.abs(b.pgs[0].l - b.pgs[1].r) < 1, at + ': equal, and they meet');
  assert.deepEqual(b.out, [], at + ': every row is inside its page'); assert.equal(b.cut, 0, at + ': no hemistich is cut');
  assert.ok(b.tall <= 0 && b.wide.every(x => x <= 0) && b.y === 0, `${at}: nothing scrolls (${b.tall}, ${b.wide}, ${b.y})`);
  assert.ok(b.qf >= 8, `${at}: type ${b.qf}`);
  assert.ok(b.doc <= 0, `${at}: the document is ${b.doc}px taller than the screen`);
  assert.ok(b.notes.every(s => s < b.qf), `${at}: the edition's notes (${b.notes}) are smaller than the poem (${b.qf})`);
}
const state = p => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('ui:matn'); g.onsuccess = () => { q.result.close(); const f = document.querySelector('#mtFull'), v = g.result?.value ?? g.result; res({
  imm: document.body.classList.contains('mt-imm'), btn: f.hidden ? null : f.getAttribute('aria-label'), entry: !!history.state?.imm, len: history.length, saved: v ? [v.p, !!v.imm] : null,
  pages: [...document.querySelectorAll('.mt-pg[data-p]')].filter(x => x.getClientRects().length).map(x => +x.dataset.p),
}); }; }; }));
const turn = async (p, W, H) => { await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(500); };

for (const url of POEMS) for (const [W, H, inset] of [[844, 390, { left: 44, right: 44, top: 0, bottom: 21 }], [915, 412, null], [667, 375, null], [932, 430, null]]) {
  test(`TST-145 a, b (MTN-13): ${url} ${W}×${H} — two whole pages on every spread, nothing scrolls, round signs beside them`, async () => {
    const p = await page(W, H, { inset }); await go(p, url); const at = `${url} ${W}×${H}`;
    assert.ok(await p.evaluate(() => window.__ls) <= 0.05, at + ': opening moves nothing');
    const s = await state(p); assert.deepEqual([s.imm, s.btn, s.entry, s.pages], [true, null, false, [1, 2]], at);
    assert.equal(await p.locator('#mtFull').isVisible(), false);
    assert.equal(await p.locator('#mtRev').evaluateAll(xs => xs.filter(x => x.getClientRects().length).length), 0, at + ': the review line is not laid out');
    const b = await boxes(p); whole(b, at, p.inset);
    const cs = await p.$$eval('.mt-nav > *', xs => xs.filter(x => !x.hidden).map(x => { const b = x.getBoundingClientRect(); return { id: x.id, l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height, name: x.getAttribute('aria-label'), text: x.textContent.trim(), fixed: getComputedStyle(x).position === 'fixed' }; }));
    assert.deepEqual(cs.map(c => c.id), ['mtHome', 'mtPrev', 'mtInfo', 'mtNext'], at);
    for (const c of cs) {
      assert.ok(c.fixed && c.l >= p.inset.left - 0.5 && c.r <= W - p.inset.right + 0.5 && c.t >= -0.5 && c.b <= H - p.inset.bottom + 0.5, `${at}: ${c.id} is inside the margins ${JSON.stringify(c)}`);
      assert.ok(b.pgs.every(g => c.r <= g.l + 0.5 || c.l >= g.r - 0.5), `${at}: ${c.id} is over no page`);
      if (c.id !== 'mtInfo') assert.ok(c.w >= 43.9 && c.h >= 43.9, `${at}: ${c.id} ${c.w}×${c.h}`);
    }
    assert.deepEqual(cs.map(c => c.name), ['خيركم من تعلّمه', 'الصفحة السابقة', null, 'الصفحة التالية']);
    assert.equal(cs[2].text, 'ص ١–٢'); assert.ok(cs[0].l > W / 2 && cs[1].l > W / 2 && cs[3].r < W / 2, at + ': the page after on the left');
    // every spread, by the button
    for (let k = 0; k < 8 && !await p.$eval('#mtNext', x => x.disabled); k++) {
      await p.evaluate(() => document.querySelector('#mtNext').click()); await p.waitForTimeout(150); whole(await boxes(p), `${at}, spread ${k + 2}`, p.inset);
    }
    assert.deepEqual(p.errors, []);
  });
}

for (const url of POEMS) {
  test(`TST-145 b, c (MTN-13, MSH-17): ${url} — the signs fade and a tap brings them back and turns nothing; a swipe turns two pages; the hub's sign and «رجوع»`, async () => {
    const p = await page(844, 390); await p.goto(BASE); await p.waitForSelector('#main a'); await go(p, url);
    const info = () => p.textContent('#mtInfo'); await idle(p);
    await tap(p, '.mt-pg .ph'); assert.equal(await cls(p, 'mt-idle'), false); assert.equal(await info(), 'ص ١–٢'); await idle(p);
    await drag(p, [300, 200], [520, 204]); await p.waitForFunction(() => document.querySelector('#mtInfo').textContent === 'ص ٣–٤');
    assert.equal(await cls(p, 'mt-idle'), true, 'the swipe leaves them hidden');
    await tap(p, '.mt-pg .ph'); await tap(p, '#mtHome'); await p.waitForURL(BASE); await p.goBack(); await p.waitForSelector('.mt-b'); await p.waitForTimeout(500);
    assert.deepEqual((await state(p)).pages, [3, 4]); assert.deepEqual(p.errors, []);
  });

  test(`TST-145 d (MTN-13): ${url} — upright → sideways → upright: the page, the sharh, the choice, the history and the scroll are the reader's`, async () => {
    const p = await page(390, 844); await p.goto(BASE); await p.waitForSelector('#main a'); await go(p, url);
    await p.evaluate(() => scrollTo({ top: 150, behavior: 'instant' })); await p.waitForTimeout(150);
    const s0 = await state(p);
    await turn(p, 844, 390); const s1 = await state(p);
    assert.deepEqual([s1.imm, s1.btn, s1.entry, s1.len, s1.saved, s1.pages], [true, null, false, s0.len, s0.saved, [1, 2]]);
    await turn(p, 390, 844); assert.deepEqual(await state(p), s0); assert.equal(await p.evaluate(() => scrollY), 150, 'the place is given back');
    assert.equal((await boxes(p)).pgs.length, 1);
    assert.equal(await p.$eval('.mt-pg', x => x.style.maxInlineSize + x.style.padding + x.style.minBlockSize), '', 'nothing of the sideways layout is left');
    // with a sharh open, both ways
    await tap(p, '.mt-pg:not(.alt) .mt-b[data-b="3"]'); await p.waitForSelector('#mtBox');
    for (const [W, H] of [[844, 390], [390, 844]]) {
      await turn(p, W, H);
      assert.equal(await p.locator('#mtBox').count(), 1); assert.equal(await p.$eval('.mt-b[data-b="3"]', x => x.getAttribute('aria-pressed')), 'true');
      const [bt, bb, top] = await p.evaluate(() => { const b = document.querySelector('.mt-b[data-b="3"]').getBoundingClientRect(), s = document.querySelector('#mtSh').getBoundingClientRect(); return [b.top, b.bottom, getComputedStyle(document.querySelector('#mtSh')).position === 'fixed' ? s.top : innerHeight]; });
      assert.ok(bt >= -0.5 && bb <= top + 0.5, `${W}×${H}: the bayt is in view and clear of the sharh (${bt}–${bb} / ${top})`);
    }
    // «ملء الشاشة» chosen upright stays chosen through the turns
    await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('#mtFull').click()); await p.waitForFunction(() => history.state?.imm); await p.waitForTimeout(300);
    const s3 = await state(p); await turn(p, 844, 390); const s4 = await state(p);
    assert.deepEqual([s4.imm, s4.btn, s4.entry, s4.len, s4.saved], [true, null, true, s3.len, s3.saved]);
    await turn(p, 390, 844); assert.deepEqual(await state(p), s3);
    // «رجوع» sideways leaves the page
    await turn(p, 844, 390); await p.goBack(); await p.waitForURL(BASE, { timeout: 5000 });
    assert.deepEqual(p.errors, []);
  });

  test(`TST-145 e (MTN-13, MTN-12): ${url} — sideways the sharh stands between the signs, the pages scroll under it, the bayt stays clear, a tap outside closes and the whole spread is back`, async () => {
    for (const [W, H] of [[844, 390], [667, 375]]) {
      const p = await page(W, H); await go(p, url); const at = `${url} ${W}×${H}`, was = await boxes(p);
      const last = await p.$$eval('.mt-pg[data-p="1"] .mt-b', xs => +xs.at(-1).dataset.b);
      await tap(p, `.mt-b[data-b="${last}"]`); await p.waitForSelector('#mtBox'); await p.waitForTimeout(500);
      const m = await p.evaluate(b => { const r = x => x.getBoundingClientRect(), s = r(document.querySelector('#mtSh')); return { over: [...document.querySelectorAll('.mt-nav > *')].filter(x => !x.hidden).filter(x => { const c = r(x); return c.left < s.right && c.right > s.left && c.top < s.bottom && c.bottom > s.top; }).map(x => x.id), foot: Math.round(s.bottom), top: s.top, bayt: r(document.querySelector(`.mt-b[data-b="${b}"]`)).bottom, x: r(document.querySelector('#mtShX')).height }; }, last);
      assert.deepEqual([m.over, m.foot], [[], H], at + ': at the foot, over no sign');
      const edge = await p.$eval('#mtSh', x => { const b = x.getBoundingClientRect(); return [b.left, b.right, b.height]; });
      assert.ok(edge[0] <= Math.min(...was.pgs.map(g => g.l)) + 0.5 && edge[1] >= Math.max(...was.pgs.map(g => g.r)) - 0.5 && Math.abs(edge[2] - 0.4 * H) < 1, `${at}: the sharh covers the two pages' width, 40vh high (${edge})`); assert.ok(m.bayt <= m.top + 0.5 && m.x >= 44, `${at}: the bayt (${m.bayt}) is clear of the sharh (${m.top})`);
      await tap(p, '#mtNext'); assert.equal(await p.locator('#mtBox').count(), 0, at);   // on a sign, which the closing tap does not press: a tap on a bayt would change the sharh to it (owner 2026-12-27 21:30), and the pages' heads have scrolled away await p.waitForTimeout(200);
      const z = await boxes(p); whole(z, at + ', closed', p.inset); assert.deepEqual(z.pgs, was.pgs);
      assert.equal(await p.$eval('#mtSh', x => x.getClientRects().length), 0, at + ': nothing of the box is left');
      assert.deepEqual(p.errors, []);
    }
  });
}

test('TST-145 f (MTN-13): 1280×480 with a mouse — the header is kept, the pages are whole and equally high, «ملء الشاشة» is the reader\'s choice', async () => {
  for (const url of POEMS) {
    const p = await page(1280, 480, { touch: false }); await go(p, url);
    const s = await state(p); assert.deepEqual([s.imm, s.btn, s.entry], [false, 'ملء الشاشة', false]);
    assert.equal(await p.locator('#homelink a').isVisible(), true);   // (the h1 itself is hidden at 64em and more, as before)
    const b = await boxes(p); assert.equal(b.pgs.length, 2); for (const g of b.pgs) assert.ok(Math.abs(g.h - 480) < 1 && Math.abs(g.w / g.h - 0.64) < 0.01, JSON.stringify(g));
    assert.deepEqual([b.out, b.cut], [[], 0]); assert.deepEqual(p.errors, []);
  }
});

test('TST-145 g (MTN-13, MTN-03): upright 390×844 and a desktop 1440×900 — the pages and the type are as before', async () => {
  // measured on the build of v1 at 4653c74 (before MTN-13)
  const WAS = {
    'matn/ 390': [[[16, 185.8, 358, 559.4]], 13.48], 'matn/ 1440': [[[720, 159, 428.8, 670], [291.2, 159, 428.8, 670]], 11.55],
    'matn/?m=jazariyya 390': [[[16, 219.9, 358, 559.4]], 12.18], 'matn/?m=jazariyya 1440': [[[720, 201.6, 428.8, 670], [291.2, 201.6, 428.8, 670]], 10.44],
  };
  for (const url of POEMS) for (const [W, H] of [[390, 844], [1440, 900]]) {
    const p = await page(W, H, { touch: W < 500 }); await go(p, url); const b = await boxes(p), [pgs, qf] = WAS[`${url} ${W}`];
    assert.equal(b.pgs.length, pgs.length);
    b.pgs.forEach((g, i) => [g.l, g.t, g.w, g.h].forEach((v, k) => assert.ok(Math.abs(v - pgs[i][k]) < 1.5, `${url} ${W}: page ${i} ${[g.l, g.t, g.w, g.h]} was ${pgs[i]}`)));
    assert.ok(Math.abs(b.qf - qf) < 0.1, `${url} ${W}: type ${b.qf} was ${qf}`);
  }
});

test('TST-145 h (MTN-13): a poem of one page and one of three — the last page keeps its right-hand place beside an empty one', async () => {
  for (const [W, H] of [[844, 390], [1440, 900]]) {
    const p3 = await page(W, H, { fx: 30, touch: W < 1000 }); await go(p3, 'matn/?m=fx');
    const full = await boxes(p3); assert.deepEqual(full.n, [1, 2]);
    await p3.evaluate(() => document.querySelector('#mtNext').click()); await p3.waitForTimeout(300);
    const last = await boxes(p3); assert.deepEqual(last.n, [3, 0], `${W}: page 3 and the empty place`);
    assert.deepEqual(last.pgs, full.pgs, `${W}: the places are those of a full spread`);
    assert.deepEqual(await p3.$$eval('.mt-pg', xs => xs.map(x => [getComputedStyle(x).visibility, x.getAttribute('aria-hidden')])), [['visible', null], ['hidden', 'true']]);
    assert.equal(await p3.$eval('#mtNext', x => x.disabled), true); assert.equal(await p3.textContent('#mtInfo'), 'ص ٣');
    assert.deepEqual(p3.errors, []);
    const p1 = await page(W, H, { fx: true, touch: W < 1000 }); await go(p1, 'matn/?m=fx');
    const one = await boxes(p1); assert.deepEqual(one.n, [1, 0]); assert.ok(Math.abs(one.pgs[0].l - full.pgs[0].l) < 1 && Math.abs(one.pgs[0].w - full.pgs[0].w) < 1, `${W}: one page, at the right-hand place`);
    assert.deepEqual(p1.errors, []);
  }
  // upright, one page at a time: no empty place
  const p = await page(390, 844, { fx: 30 }); await go(p, 'matn/?m=fx');
  for (let i = 0; i < 2; i++) await p.evaluate(() => document.querySelector('#mtNext').click());
  await p.waitForTimeout(300); assert.deepEqual((await boxes(p)).n, [3]);
});

for (const [url, b] of [['matn/?b=8', 8], ['matn/?m=jazariyya&b=9', 9]]) for (const [W, H, full] of [[844, 390, false], [667, 375, false], [390, 844, true], [844, 390, true]]) {
  test(`TST-145 i (MTN-05, MTN-13): ${url} ${W}×${H}${full ? ', «ملء الشاشة» chosen' : ''} — a link to a bayt shows it clear of its sharh`, async () => {
    const p = await page(full ? 390 : W, full ? 844 : H); await p.goto(BASE); await p.waitForSelector('#main a');
    if (full) { await go(p, url.replace(/[?&]b=\d+$/, '')); await p.evaluate(() => document.querySelector('#mtFull').click()); await p.waitForTimeout(400); await p.setViewportSize({ width: W, height: H }); }
    await go(p, url); await p.waitForSelector('#mtBox'); await p.waitForTimeout(600);
    const [t, bottom, top] = await p.evaluate(b => { const r = document.querySelector(`.mt-b[data-b="${b}"]`).getBoundingClientRect(); return [r.top, r.bottom, document.querySelector('#mtSh').getBoundingClientRect().top]; }, b);
    assert.equal(await cls(p, 'mt-imm'), true);
    assert.ok(t >= -0.5 && bottom <= top + 0.5, `the bayt (${t}–${bottom}) is in view, above the sharh (${top})`);
    assert.deepEqual(p.errors, []);
  });
}

test('TST-145 j (DATA-17, MTN-13): where the line above the pages is not shown, each page with an unverified bayt says «قيد المراجعة» beside its number; upright it is said once, above', async () => {
  const marks = p => p.$$eval('.mt-pg:not([aria-hidden])', xs => xs.filter(x => x.getBoundingClientRect().width > 0).map(x => { const m = x.querySelector('.mt-rv'); return m && !m.hidden && m.getBoundingClientRect().width > 0 ? m.textContent : ''; }));
  const line = p => p.$eval('#mtRev', x => x.getBoundingClientRect().height > 0).catch(() => false);
  const side = await page(844, 390); await go(side, 'matn/?m=jazariyya');
  assert.deepEqual([await marks(side), await line(side)], [[' – قيد المراجعة', ' – قيد المراجعة'], false]);
  assert.ok(await side.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'nothing scrolls');
  await side.setViewportSize({ width: 390, height: 844 }); await side.waitForTimeout(500);
  assert.deepEqual([await marks(side), await line(side)], [[''], true], 'turned upright: the line above, not the mark');
  assert.deepEqual(side.errors, []);
  const up = await page(390, 844); await go(up, 'matn/?m=jazariyya');
  assert.deepEqual([await marks(up), await line(up)], [[''], true]);
  await up.evaluate(() => document.querySelector('#mtFull').click()); await up.waitForTimeout(400);
  assert.deepEqual([await marks(up), await line(up)], [[' – قيد المراجعة'], false], '«ملء الشاشة» upright');
  await up.evaluate(() => document.querySelector('#mtNext').click()); await up.waitForTimeout(300);
  assert.deepEqual(await marks(up), [' – قيد المراجعة'], 'after a turn');
  const tuhfa = await page(844, 390); await go(tuhfa, 'matn/');
  assert.deepEqual(await marks(tuhfa), ['', ''], 'a verified poem says nothing');
});

// TST-145 k (MTN-13; 2026-12-27): another machine's text rendering. On GitHub's runner the Tuhfa sideways had cut
// hemistichs that this container did not show: at 9 px a font's hinting sets a line some 5 % wider than the same line
// measured at 100 px and scaled down, and the fit had 2 % to spare. Two ways to see it anywhere: a browser with full
// hinting (the runner's widths), and the hemistichs alone drawn 3 % and 6 % wider than any measure made elsewhere
// (`font-size-adjust`; .4325 is Amiri's own x-height share, so .4455 and .4585 are those shares larger)
for (const [how, adjust, args] of [['full hinting', 0, ['--font-render-hinting=full']], ['3 % wider', 0.4455, []], ['6 % wider', 0.4585, []]]) {
  test(`TST-145 k (MTN-13): ${how} — no hemistich is wider than its place, on any spread of either poem`, async () => {
    const on = await chromium.launch({ args });
    try {
      for (const url of POEMS) for (const [W, H] of [[844, 390], [667, 375], [932, 430]]) {
        const p = await page(W, H, { on });
        if (adjust) await p.context().route('**/assets/css/app.css', async r => { const x = await r.fetch(); r.fulfill({ response: x, body: await x.text() + `.mt-b .h{font-size-adjust:${adjust}}` }); });
        await go(p, url); const at = `${how}, ${url} ${W}×${H}`;
        if (adjust) {
          const wider = await p.$eval('.mt-b .h', h => { const c = h.cloneNode(true); c.style.cssText = 'position:absolute;width:max-content;font-size:100px'; h.parentElement.append(c); const a = c.getBoundingClientRect().width; c.style.fontSizeAdjust = 'none'; const z = c.getBoundingClientRect().width; c.remove(); return a / z; });
          assert.ok(wider > (adjust > 0.45 ? 1.04 : 1.015),   // (how much the adjusted font widens differs by machine: 1.023 on the runner where 1.03 here)
             `${at}: the stand-in does widen (${wider.toFixed(3)})`);
        }
        for (let k = 1; k < 9; k++) {
          const b = await boxes(p); whole(b, `${at}, spread ${k}`, p.inset);
          const worst = await p.$$eval('.mt-b .h', hs => Math.max(...hs.filter(h => h.offsetParent).map(h => { h.style.textAlignLast = 'start'; const g = document.createRange(); g.selectNodeContents(h); const w = g.getBoundingClientRect().width - h.getBoundingClientRect().width; h.style.textAlignLast = ''; return w; })));
          assert.ok(worst <= 0.25, `${at}, spread ${k}: a hemistich is ${worst.toFixed(2)}px wider than its place`);
          if (await p.$eval('#mtNext', x => x.disabled)) break;
          await p.evaluate(() => document.querySelector('#mtNext').click()); await p.waitForTimeout(150);
        }
        assert.deepEqual(p.errors, []);
        await p.context().close();
      }
    } finally { await on.close(); }
  });
}
