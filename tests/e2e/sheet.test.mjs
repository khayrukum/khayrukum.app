// TST-144 (owner 2026-12-27 14:49 Cairo: «في المصحف و التحفة لما ادوس على ايه او بيت الشرح بيفتح عايز لما ادوس في اي
// مكان يقفل»; MSH-24, MTN-12): while a verse's tafsir or a bayt's sharh is open, a tap anywhere outside it closes it
// and does nothing else; Escape and «×» close it; a turn away closes it. a–d, f, g: «المصحف» (e, the result of
// «التسميع الحر», is in free.test.mjs); h–n: a matn's page. Real touches (CDP). «المصحف» gets a stand-in font.
// Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { M } from '../../site/assets/js/core/strings.matn.ar.js';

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

async function page(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' }); open.add(ctx);
  await ctx.route('**/config.json', async r => { try { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; await r.fulfill({ json: x }); } catch { /* closed */ } });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  // (no full screen for elements, as iPhone Safari: «ملء الشاشة» is then the layout alone)
  await p.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; });
  p.cdp = await ctx.newCDPSession(p);
  return p;
}
async function drag(p, [x0, y0], [x1, y1]) {
  const pt = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1 }], N = 6;
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
  for (let i = 1; i <= N; i++) { await p.waitForTimeout(20); await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * i / N) }); }
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(300);
}
/** The middle of the first element of `sel` that nothing covers (scrolled to, if it has to be). */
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
  assert.ok(at, 'nothing to tap: ' + sel);
  return at;
};
const tap = async (p, sel) => { const at = await point(p, sel); await drag(p, at, at); };
const cls = (p, c) => p.evaluate(x => document.body.classList.contains(x), c);
const SIZES = [[390, 844, false], [390, 844, true], [844, 390, false]];
const name = (W, H, full) => `${W}×${H}${full ? ', «ملء الشاشة»' : ''}`;

// ---------- «المصحف» (MSH-24) ----------
async function mushaf(W, H, full, n = 604) {
  const p = await page(W, H); p.asked = [];
  p.on('request', r => { const m = /tafsir\/.*?(\d{3})\.json/.exec(r.url()); if (m) p.asked.push(+m[1]); });
  await p.goto(BASE + 'mushaf/?p=' + n); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForTimeout(500);
  await p.locator('.swh').click({ timeout: 1000 }).catch(() => {});
  if (full) { await p.click('#muFull'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); }
  // (this build has no recitation: the reciter's sign is stood in for, and its presses counted)
  await p.evaluate(() => { const b = document.querySelector('#muPlay'); b.hidden = false; b.textContent = '▶'; window.__played = 0; b.onclick = () => window.__played++; });
  return p;
}
const word = (s) => `.mt-pg .w[data-v^="${s}:"]`;
const shut = p => p.$eval('#muTaf', x => x.hidden);
const openAt = async (p, s = 112) => { await tap(p, word(s)); await p.waitForSelector('#muTaf:not([hidden])'); await p.waitForTimeout(200); };
const isShut = async (p, why) => { assert.equal(await shut(p), true, why); assert.equal(await cls(p, 'mu-open'), false, why); assert.equal(await p.locator('.w.on').count(), 0, why); };
const pg = p => p.$eval('#muPg', x => x.value);
const faces = p => p.evaluate(() => [...document.querySelectorAll('.mt-pg .mu-ln')].filter(x => x.offsetParent).map(x => { const b = x.getBoundingClientRect(); return [b.left, b.width, b.height].map(Math.round).join(); }));

for (const [W, H, full] of SIZES) {
  test(`TST-144 a, f, g (MSH-24): «المصحف» ${name(W, H, full)} — a tap on the paper or on the same verse closes the tafsir and nothing more, a tap on another verse changes the sheet to it; a tap inside it closes nothing`, async () => {
    const p = await mushaf(W, H, full), at = name(W, H, full), f0 = await faces(p);
    await openAt(p);
    await tap(p, '#muTaf p[aria-live]'); assert.equal(await shut(p), false, at + ': a tap on the sheet\'s text closes nothing');
    await tap(p, '.mt-pg .ph'); await isShut(p, at + ': the paper');
    assert.equal(await cls(p, 'mt-idle'), false, at + ': the controls are shown after the closing tap');
    assert.deepEqual(await faces(p), f0, at + ': the faces do not move (NFR-FEEL-03)');
    await openAt(p); p.asked.length = 0;
    // owner 2026-12-27 21:30 Cairo, on the trial: «لما ادوس على ايه او بيت بتقفل الشرح ليه؟ المفروض يغير الشرح للبيت الجديد ميقفلش الشرح خالص»
    await tap(p, word(113)); await p.waitForTimeout(300);
    assert.deepEqual([await shut(p), await p.$$eval('.w.on', xs => [...new Set(xs.map(x => x.dataset.v.split(':')[0]))])], [false, ['113']], at + ': another verse — the sheet stays and is that verse\'s');
    assert.match(await p.textContent('#muTaf b'), /الفلق/, at + ': the sheet\'s head names the new verse\'s sura');
    await tap(p, '.mt-pg .ph'); await isShut(p, at + ': the paper, after the change');
    await openAt(p); await tap(p, '.mt-pg .w.on'); await isShut(p, at + ': the same verse');
    assert.equal(await pg(p), '٦٠٤'); assert.deepEqual(p.errors, []);
  });

  test(`TST-144 b, c (MSH-24): «المصحف» ${name(W, H, full)} — a tap on a button or a link only closes, the next one acts; a swipe turns the page as ever`, async () => {
    const p = await mushaf(W, H, full), at = name(W, H, full), url = p.url();
    const same = async why => { await isShut(p, why); assert.equal(await pg(p), '٦٠٤', why); assert.equal(p.url(), url, why); assert.equal(await p.evaluate(() => window.__played), 0, why); };
    await openAt(p); await tap(p, '#muPrev'); await same(at + ': the page button');
    await openAt(p); await tap(p, '#muPlay'); await same(at + ': the reciter\'s sign');
    await tap(p, '#muPlay'); assert.equal(await p.evaluate(() => window.__played), 1, at + ': the second tap plays');
    await p.evaluate(() => { window.__played = 0; });
    const link = W > H ? '#muHome' : full ? null : '#muGo a';
    if (link) { await openAt(p); await tap(p, link); await same(at + ': ' + link); }
    await openAt(p); await tap(p, '#muPrev'); await same(at);
    await tap(p, '#muPrev'); await p.waitForFunction(() => document.querySelector('#muPg').value !== '٦٠٤');
    await tap(p, '#muNext'); await p.waitForFunction(() => document.querySelector('.mt-pg[data-p="604"] .w'));
    // a swipe (the finger to the left: the page before) turns, and the verse that left closes its sheet
    await openAt(p);
    const [x, y] = await point(p, '.mt-pg:not(.alt) .ph'), was = await pg(p);
    await drag(p, [x + 60, y], [x - 90, y + 4]); await p.waitForFunction(o => document.querySelector('#muPg').value !== o, was);
    await p.waitForTimeout(300); await isShut(p, at + ': the swipe');
    if (link) { await tap(p, link); await p.waitForURL(u => u.href !== url); }
    assert.deepEqual(p.errors, []);
  });

  test(`TST-144 d (MSH-24): «المصحف» ${name(W, H, full)} — Escape and «×» close; the focus goes to the faces; the keyboard\'s Enter on a button does what the button does`, async () => {
    const p = await mushaf(W, H, full), at = name(W, H, full), focus = () => p.evaluate(() => document.activeElement.id);
    await openAt(p); await p.keyboard.press('Escape'); await isShut(p, at + ': Escape');
    await openAt(p); const y = await p.evaluate(() => scrollY); await tap(p, '#muTafX'); await isShut(p, at + ': «×»');
    assert.equal(await focus(), 'muSp', at + ': the focus is on the faces\' place'); assert.equal(await p.evaluate(() => scrollY), y, at + ': nothing scrolls');
    // (focusable only while it has the focus: a tap on the paper must not take it)
    await p.evaluate(() => document.activeElement.blur()); assert.equal(await p.$eval('#muSp', x => x.hasAttribute('tabindex')), false);
    await openAt(p); await p.focus('#muPrev'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelector('#muPg').value !== '٦٠٤'); await p.waitForTimeout(300);
    await isShut(p, at + ': the page turned by Enter');
    assert.deepEqual(p.errors, []);
  });
}

// ---------- a matn's page (MTN-12) ----------
async function matn(W, H, full, url = 'matn/') {
  const p = await page(W, H);
  await p.goto(BASE + url); await p.waitForSelector('.mt-b'); await p.waitForTimeout(400);
  await p.locator('.swh').click({ timeout: 1000 }).catch(() => {});
  if (full) { await p.click('#mtFull'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); }
  return p;
}
const BAYT = b => `.mt-b[data-b="${b}"]`;
const pressed = p => p.$$eval('.mt-b[aria-pressed=true]', xs => xs.map(x => +x.dataset.b));
const openBayt = async (p, b = 2) => { await tap(p, BAYT(b)); await p.waitForSelector('#mtBox'); await p.waitForTimeout(200); };
const noBox = async (p, why) => { assert.equal(await p.locator('#mtBox').count(), 0, why); assert.deepEqual(await pressed(p), [], why); assert.equal(await cls(p, 'mu-open'), false, why); };   // (the class of «المصحف»'s sheet: the matn's is the same sheet since 2026-12-27)
const info = p => p.textContent('#mtInfo');

for (const url of ['matn/', 'matn/?m=jazariyya']) for (const [W, H, full] of SIZES) {
  const at = `${url} ${name(W, H, full)}`;
  test(`TST-144 h, i (MTN-12): ${at} — a tap on the paper, the same bayt, a button or a link closes the sharh and nothing more; another bayt changes the sharh to it`, async () => {
    const p = await matn(W, H, full, url), here = p.url(), i0 = await info(p);
    await openBayt(p);
    await tap(p, '#mtBox .frag'); assert.equal(await p.locator('#mtBox').count(), 1, at + ': a tap inside closes nothing');
    await tap(p, '.mt-pg:not(.alt) .ph'); await noBox(p, at + ': the paper');
    await openBayt(p); await tap(p, BAYT(3)); await p.waitForTimeout(300);
    assert.deepEqual([await p.locator('#mtBox').count(), await pressed(p), await cls(p, 'mu-open')], [1, [3], true], at + ': another bayt — the sheet stays and is that bayt\'s');
    assert.match(await p.textContent('#mtSh'), /البيت ٣/, at + ': the sheet names bayt 3');
    await tap(p, '.mt-pg:not(.alt) .ph'); await noBox(p, at + ': the paper, after the change');
    await openBayt(p); await tap(p, BAYT(2)); await noBox(p, at + ': the same bayt');
    await openBayt(p); await tap(p, '#mtNext'); await noBox(p, at + ': the page button'); assert.equal(await info(p), i0, at + ': no page turned');
    const link = full || W > H ? null : '#main nav.go a';   // (sideways the links are reached upright, MTN-13)
    if (link) { await openBayt(p); await tap(p, link); await noBox(p, at + ': the link'); assert.equal(p.url(), here, at + ': not followed'); }
    if (!full && W < H) { await openBayt(p); await tap(p, '#mtCh'); await noBox(p, at + ': the chapter list'); await p.keyboard.press('Escape'); assert.equal(await info(p), i0); }
    // the second tap acts
    await tap(p, '#mtNext'); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, i0);
    if (link) { await tap(p, link); await p.waitForURL(u => u.href !== here); }
    assert.deepEqual(p.errors, []);
  });

  test(`TST-144 j–m (MTN-12): ${at} — a swipe turns and closes; Escape and «×» close, and the focus goes back to the bayt; the keyboard keeps its own ways`, async () => {
    const p = await matn(W, H, full, url), focused = () => p.evaluate(() => +(document.activeElement.dataset.b || 0));
    await openBayt(p); await p.keyboard.press('Escape'); await noBox(p, at + ': Escape');
    await openBayt(p);
    const x = await p.$eval('#mtShX', e => { const b = e.getBoundingClientRect(); return [b.width, b.height, e.getAttribute('aria-label'), e.textContent]; });
    assert.ok(x[0] >= 44 && x[1] >= 44, `${at}: «×» is ${x[0]}×${x[1]}`); assert.deepEqual(x.slice(2), [M.shClose, M.x]); assert.equal(M.shClose, 'إغلاق الشرح');
    await tap(p, '#mtShX'); await noBox(p, at + ': «×»'); assert.equal(await focused(), 2, at + ': the focus is on the bayt');
    // the keyboard: Enter opens a bayt, Enter on another switches (no pointer made that click), Escape from inside returns
    await p.focus(BAYT(2)); await p.keyboard.press('Enter'); await p.focus(BAYT(3)); await p.keyboard.press('Enter'); assert.deepEqual(await pressed(p), [3], at);
    await p.focus('#mtShX'); await p.keyboard.press('Escape'); await noBox(p, at); assert.equal(await focused(), 3);
    await openBayt(p); const i0 = await info(p);
    const [sx, sy] = await point(p, '.mt-pg:not(.alt) .ph');
    await drag(p, [sx - 70, sy], [sx + 90, sy + 4]); await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, i0);
    await noBox(p, at + ': the swipe');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), at + ': nothing scrolls sideways');
    assert.deepEqual(p.errors, []);
  });
}

test('TST-144 n (MTN-12, OFF-05b): the box of a sharh that did not come keeps its retry tap on its own bayt; a tap on another bayt changes it, every other tap closes it; «×» fits at 320 px', async () => {
  for (const W of [320, 390]) {
    const p = await page(W, 844); let asked = 0;
    await p.context().route('**/data/jazariyya/sharh.json', r => { asked++; return r.abort(); });
    await p.goto(BASE + 'matn/?m=jazariyya'); await p.waitForSelector('.mt-b'); await p.waitForTimeout(400); await p.locator('.swh').click({ timeout: 1000 }).catch(() => {});
    await openBayt(p); await p.waitForSelector('#mtNoSh');
    const was = asked; await tap(p, BAYT(2)); await p.waitForTimeout(300);
    assert.ok(asked > was, 'asked again'); assert.equal(await p.locator('#mtBox').count(), 1, 'the box stays'); assert.deepEqual(await pressed(p), [2]);
    assert.ok(await p.evaluate(w => document.documentElement.scrollWidth <= w, W), 'no sideways scroll at ' + W);
    await tap(p, BAYT(3)); await p.waitForTimeout(300); assert.deepEqual([await p.locator('#mtBox').count(), await pressed(p)], [1, [3]], 'another bayt changes the box to it');
    await tap(p, '.mt-pg:not(.alt) .ph'); await noBox(p, 'the paper');
    await openBayt(p); await tap(p, '.mt-pg:not(.alt) .ph'); await noBox(p, 'the paper');
    assert.deepEqual(p.errors, []);
  }
});

// ---------- both pages: what is not a tap, and the taps after ----------
for (const [kind, make, item, box, strip] of [['«المصحف»', mushaf, word(112), '#muTaf', '.mt-nav'], ['matn', matn, BAYT(2), '#mtSh', '.mt-nav']]) {
  const isOpen = p => p.$eval(kind === 'matn' ? '#mtBox' : '#muTaf', x => !x.hidden).catch(() => false);
  const open1 = async p => { await tap(p, item); await p.waitForFunction(k => k ? document.querySelector('#mtBox') : !document.querySelector('#muTaf').hidden, kind === 'matn'); await p.waitForTimeout(250); };

  test(`TST-144 (MSH-24, MTN-12): ${kind} — a drag is not a tap (outside or inside the sheet), a shaky tap is one; «ملء الشاشة»: then the bars fade and the next tap only brings them back`, async () => {
    const p = await make(390, 844, true);
    await open1(p);
    await drag(p, [100, 260], [104, 140]); assert.equal(await isOpen(p), true, 'a vertical drag on the page');
    await drag(p, [100, 260], [130, 262]); assert.equal(await isOpen(p), true, 'a sideways drag too short to turn');
    const [x, y] = await point(p, box);
    await drag(p, [x, y + 60], [x + 2, y - 40]); assert.equal(await isOpen(p), true, 'a scroll inside the sheet');
    await drag(p, [5, 200], [11, 205]); assert.equal(await isOpen(p), false, 'a tap that moved a little');
    assert.equal(await cls(p, 'mt-imm'), true, 'still «ملء الشاشة»');
    await p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 });
    await drag(p, [5, 200], [5, 200]); assert.equal(await cls(p, 'mt-idle'), false, 'the waking tap'); assert.equal(await isOpen(p), false);
    assert.equal(await p.locator(strip).count(), 1);
    assert.deepEqual(p.errors, []);
  });

  test(`TST-144 (MSH-24, MTN-12): ${kind} — a click no pointer made on «الصفحة التالية» turns the page with the sheet open`, async () => {
    const p = await make(390, 844, false), next = kind === 'matn' ? '#mtNext' : '#muPrev', chip = kind === 'matn' ? '#mtInfo' : '#muPg';
    const read = () => p.$eval(chip, x => x.value || x.textContent), was = await read();
    await open1(p);
    await p.focus(next); await p.keyboard.press('Enter');
    await p.waitForFunction(([c, o]) => { const e = document.querySelector(c); return (e.value || e.textContent) !== o; }, [chip, was]); await p.waitForTimeout(300);
    assert.equal(await isOpen(p), false, 'the sheet left with its page');
    assert.deepEqual(p.errors, []);
  });
}

// ---------- fixes after review (MSH-24, MTN-12) ----------
const vis = (p, sel) => p.evaluate(s => { const x = [...document.querySelectorAll(s)].find(e => e.getClientRects().length); const b = x.getBoundingClientRect(); return { t: b.top, b: b.bottom, H: innerHeight, y: scrollY }; }, sel);

test('TST-144 (MSH-24, MTN-12): a tap on a disabled page button closes the sheet — first and last page, upright, sideways, «ملء الشاشة»', async () => {
  let tried = 0;
  for (const [W, H, full] of SIZES) for (const [n, id] of [[604, '#muNext'], [1, '#muPrev']]) {
    const p = await mushaf(W, H, full, n), at = `${name(W, H, full)} ${id}`;
    await openAt(p, n === 1 ? 1 : 112); assert.equal(await p.$eval(id, x => x.disabled), true, at);
    const c = await p.$eval(id, x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    if (await p.evaluate(c => !!document.elementFromPoint(...c).closest('#muTaf'), c)) continue;   // (upright the sheet itself lies over the strip)
    await drag(p, c, c); await isShut(p, at); tried++;
  }
  for (const [W, H, full] of SIZES) {
    const p = await matn(W, H, full), at = `matn ${name(W, H, full)}`;
    await openBayt(p); assert.equal(await p.$eval('#mtPrev', x => x.disabled), true, at);
    const c = await p.$eval('#mtPrev', x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    // (the matn's sharh is the tafsir's sheet since 2026-12-27: upright it lies over the strip too)
    if (await p.evaluate(c => !!document.elementFromPoint(...c).closest('#mtSh'), c)) continue;
    await drag(p, c, c); await noBox(p, at); tried++;
  }
  assert.ok(tried >= 6, 'cases where the button can be tapped: ' + tried);
});

test('TST-144 (MSH-24, MTN-12): a mouse that selects the sheet\'s text and is let go outside closes nothing', async () => {
  for (const [kind, make, open1, box] of [['«المصحف»', () => mushaf(390, 844, false), openAt, '#muTaf p[aria-live]'], ['matn', () => matn(390, 844, false), openBayt, '#mtBox .frag']]) {
    const p = await make(); await open1(p);
    const [x, y] = await point(p, box);
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(8, 90, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(250);
    assert.equal(await p.locator(kind === 'matn' ? '#mtBox' : '#muTaf:not([hidden])').count(), 1, kind);
  }
});

test('TST-144 (MTN-12, MSH-03): matn — the face of the bayt tapped is the reader\'s page, so a turn of the phone keeps its sharh', async () => {
  for (const [from, to] of [[[844, 390], [390, 844]], [[390, 844], [844, 390]]]) {
    const p = await matn(...from, false);
    // the left face of the first spread is page 2 (sideways); upright, the next page button leads there
    if (from[0] === 390) { await tap(p, '#mtNext'); await p.waitForFunction(() => document.querySelector('.mt-pg:not(.alt)').dataset.p === '2'); }
    const b = await p.$eval('.mt-pg[data-p="2"] .mt-b', x => +x.dataset.b);
    await openBayt(p, b);
    await p.setViewportSize({ width: to[0], height: to[1] }); await p.waitForTimeout(600);
    assert.deepEqual(await pressed(p), [b], `${from} → ${to}`); assert.equal(await p.locator('#mtBox').count(), 1);
    assert.equal(await p.locator('.mt-pg[data-p="2"]').isVisible(), true);
    await p.setViewportSize({ width: from[0], height: from[1] }); await p.waitForTimeout(600);
    assert.deepEqual(await pressed(p), [b], 'and back'); assert.deepEqual(p.errors, []);
  }
});

// (until 2026-12-27 the room a sheet took was kept after it closed; the owner: «لما بدوس فا اي مكان عشان الشرح يقفل
// بيحصل كده» — an empty half of a screen. Now the page goes back to how it was, TST-144 q; here only: in view)
test('TST-144 (NFR-FEEL; MSH-24, MTN-12): closing leaves the verse or bayt in view', async () => {
  // the Tuhfa's bayt 8, read through its sharh to the foot, then a tap in the margin
  {
    const p = await matn(390, 844, false); await openBayt(p, 8);
    await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await p.waitForTimeout(200);
    await drag(p, [6, 300], [6, 300]); await noBox(p, 'the margin');
    const v = await vis(p, BAYT(8)); assert.ok(v.t >= -0.5 && v.b <= v.H - 44, 'bayt 8 is in view: ' + JSON.stringify(v));
  }
  for (const [W, H, full] of SIZES) for (const [kind, make, open1, item] of [['matn', () => matn(W, H, full), p => openBayt(p, 8), BAYT(8)], ['«المصحف»', () => mushaf(W, H, full), p => openAt(p, 114), word(114)]]) {
    if (W > H) continue;   // (sideways the two faces are whole and closing gives back the spread: TST-144 a, TST-145 e)
    const p = await make(), at = `${kind} ${name(W, H, full)}`; await open1(p); await p.waitForTimeout(600);
    // as far down as still shows it whole
    await p.evaluate(s => { const x = [...document.querySelectorAll(s)].find(e => e.getClientRects().length), sp = document.querySelector('.mt-sp'), own = getComputedStyle(sp).position === 'fixed'; (own ? sp : window).scrollBy({ top: x.getBoundingClientRect().top - 40, behavior: 'instant' }); }, item);
    await p.waitForTimeout(200);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    const z = await vis(p, item);
    assert.ok(z.t >= -0.5 && z.b <= z.H, `${at}: in view (${JSON.stringify(z)})`);
    assert.deepEqual(p.errors, []);
  }
});

// TST-144 q (owner 2026-12-27, his phone: after the closing tap the lower half of the screen was empty — no link, no
// strip): after a close by any means the page is as it was before the sheet opened
const shape = (p, item) => p.evaluate(s => {
  const x = [...document.querySelectorAll(s)].find(e => e.getClientRects().length).getBoundingClientRect(), n = document.querySelector('.mt-nav').getBoundingClientRect();
  const app = document.querySelector('#app'), f = document.querySelector('#footer').getBoundingClientRect(), d = document.documentElement;
  return { h: d.scrollHeight, y: scrollY, nav: [Math.round(n.top), Math.round(n.bottom)], navSeen: n.top >= 0 && n.bottom <= innerHeight + 0.5,
    blank: Math.round(d.scrollHeight - scrollY - f.bottom - parseFloat(getComputedStyle(app).paddingBottom)), seen: x.top >= -0.5 && x.top < innerHeight };
}, item);
for (const [kind, make, item, x] of [
  ['matn', () => matn(390, 844, false), BAYT(3), '#mtShX'],
  ['matn jazariyya', () => matn(390, 844, false, 'matn/?m=jazariyya'), BAYT(3), '#mtShX'],
  ['«المصحف»', () => mushaf(390, 844, false), word(112), '#muTafX'],
]) {
  test(`TST-144 q (MSH-24, MTN-12, NFR-FEEL): ${kind} — closed by a tap outside, «×» or Escape, the page is as before: no blank left, the strip and the links in place`, async () => {
    const p = await make(), sheet = kind.startsWith('matn') ? '#mtSh' : '#muTaf';
    for (const how of ['tap', 'x', 'Escape']) for (const [from, while_] of [[0, 0], [0, 250], [120, 250], [120, -120]]) {
      const why = `${kind}, ${how}, scrolled ${from} before and ${while_} while open`;
      await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), from); await p.waitForTimeout(100);
      const at = await point(p, item), was = await shape(p, item);
      await drag(p, at, at); await p.waitForSelector(sheet + ':not([hidden])'); await p.waitForTimeout(250);
      const h = await p.evaluate(() => document.documentElement.scrollHeight);
      assert.ok(h > was.h && h <= was.h + 0.42 * 844 + 2, `${why}: while open longer only by the room under the sheet (${was.h} → ${h})`);
      await p.evaluate(d => scrollBy({ top: d, behavior: 'instant' }), while_); await p.waitForTimeout(100);
      if (how === 'tap') await drag(p, [6, 120], [6, 120]); else if (how === 'x') await tap(p, x); else await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
      assert.equal(await p.locator(sheet + ':not([hidden])').count(), 0, why);
      assert.deepEqual(await shape(p, item), was, why);
      assert.ok(was.blank <= 8 && was.seen && was.navSeen, `${why}: ${JSON.stringify(was)}`);
    }
    assert.deepEqual(p.errors, []);
  });
}

test('TST-144 d (MSH-24, NFR-A11Y): the faces\' place that takes the focus after «×» is a named group, only while it has it', async () => {
  const p = await mushaf(390, 844, false);
  await openAt(p); await tap(p, '#muTafX');
  const a = () => p.$eval('#muSp', x => [x.getAttribute('tabindex'), x.getAttribute('role'), x.getAttribute('aria-label')]);
  assert.deepEqual(await a(), ['-1', 'group', 'صفحات المصحف']);
  await p.evaluate(() => document.activeElement.blur()); assert.deepEqual(await a(), [null, null, null]);
});

test('TST-144 (MSH-24, MTN-12): «×» stands beside the title of its sheet and stays while the sharh scrolls; 44 px to the finger', async () => {
  for (const [W, H, full] of SIZES) {
    const p = await matn(W, H, full), at = name(W, H, full); await openBayt(p, 8); await p.waitForTimeout(600);
    const q = () => p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), x = r('#mtShX'), f = r('#mtBox b'), sh = r('#mtSh'), e = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2); return { x: [x.left, x.top, x.width, x.height, x.bottom], f: [f.top, f.bottom], sh: [sh.top, sh.bottom], hit: e?.closest('#mtShX') != null, text: (() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('#mtBox b')); return Math.min(...[...g.getClientRects()].map(c => c.left)); })() }; });
    const a = await q();   // (the title and «×» in one row, as the tafsir's: the matn's sheet is that sheet since 2026-12-27)
    assert.ok(a.x[2] >= 44 && a.x[3] >= 44, at); assert.ok(a.x[1] < a.f[1] && a.x[4] > a.f[0], `${at}: beside the title ${JSON.stringify(a)}`);
    assert.ok(a.text >= a.x[0] + a.x[2] - 0.5, `${at}: over none of its words`);
    await p.evaluate(() => { const sh = document.querySelector('#mtSh'); if (getComputedStyle(sh).position === 'fixed') sh.scrollTop = 120; else scrollBy({ top: document.querySelector('#mtShX').getBoundingClientRect().top + 120, behavior: 'instant' }); });
    await p.waitForTimeout(200); const b = await q();
    assert.ok(b.hit && b.x[1] >= b.sh[0] - 1 && b.x[1] >= -0.5 && b.x[1] <= Math.max(b.sh[0], 0) + 20, `${at}: still at the top of the sheet ${JSON.stringify(b)}`);
  }
});

test('TST-144 g (MSH-17, MSH-24): after the closing tap in «ملء الشاشة» the controls are shown, then fade', async () => {
  for (const make of [mushaf, matn]) {
    const p = await make(390, 844, true);
    if (make === mushaf) await openAt(p); else await openBayt(p);
    await p.waitForTimeout(3500); assert.equal(await cls(p, 'mt-idle'), false, 'they stay with the sheet');
    await drag(p, [5, 200], [5, 200]); assert.equal(await cls(p, 'mt-idle'), false);
    await p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 });
  }
});

test('TST-144 c (MSH-24): sideways — a turn that keeps the verse in view keeps its sheet (the last spread, and the phone turned)', async () => {
  const p = await mushaf(844, 390, false, 603);
  await openAt(p); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(500);
  assert.equal(await shut(p), false, 'the same spread is still shown');
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); assert.equal(await shut(p), false);
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500); assert.equal(await shut(p), false);
  assert.deepEqual(p.errors, []);
});

// A phone browser's bar comes or goes during a scroll: the height alone changes, and nothing may move (NFR-FEEL)
for (const [kind, open, sheet] of [
  ['«المصحف»', async () => { const p = await mushaf(390, 844, false, 1); await openAt(p, 1); return p; }, '#muTaf:not([hidden])'],
  ['matn', async () => { const p = await matn(390, 844, false); await openBayt(p); return p; }, '#mtBox'],
  ['matn jazariyya', async () => { const p = await matn(390, 844, false, 'matn/?m=jazariyya'); await openBayt(p); return p; }, '#mtBox'],
]) {
  test(`TST-144 o (MSH-24, MTN-12): ${kind} — a resize of the height alone, the page scrolled to its foot with a sheet open, moves nothing`, async () => {
    const p = await open();
    await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await p.waitForTimeout(200);
    const y = await p.evaluate(() => scrollY);
    for (const height of [780, 844]) {
      await p.setViewportSize({ width: 390, height }); await p.waitForTimeout(500);
      const now = await p.evaluate(() => scrollY);
      // (taller again, the view may reach past the page's end: the browser itself then brings it back to the end)
      const end = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      assert.ok(Math.abs(now - Math.min(y, end)) <= 1, `${kind} at ${height}: scrollY ${now}, was ${y}`);
      assert.equal(await p.locator(sheet).count(), 1, `${kind} at ${height}: the sheet is still open`);
    }
    assert.deepEqual(p.errors, []);
  });
}

for (const url of ['matn/', 'matn/?m=jazariyya']) for (const [W, H, full] of SIZES) {
  test(`TST-144 p (MTN-12, NFR-FEEL-11): ${url} ${name(W, H, full)} — the strip's words name the bayt while its sharh is open, and go back; upright the strip stays at the foot`, async () => {
    const p = await matn(W, H, full, url), was = await info(p);
    const foot = () => p.$eval('.mt-nav', x => Math.round(innerHeight - x.getBoundingClientRect().bottom));
    if (W < H) assert.equal(await foot(), 0, 'as the page opens');
    await openBayt(p); await p.waitForTimeout(300);
    assert.match(await info(p), /^البيت ٢( – ص ١)?$/);
    if (W < H) assert.equal(await foot(), 0, 'the sharh open');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    assert.equal(await info(p), was);
    assert.deepEqual(p.errors, []);
  });
}
