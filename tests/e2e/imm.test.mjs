// TST-131 (owner 2026-12-26; 17:59, a screenshot of his phone held sideways: «ينفع المصحف يملا الشاشة بالعرض؟ ولما
// اسوايب مايظهرش الزراير؟»; 18:25, on the first answer: «انا عايز اشوف المصحف كله في الشاشة»; 18:27, between two
// pictures: «بالعرض يبان الصفحتين كلهم»; 19:24, told that outside «ملء الشاشة» he had to scroll to them: «هو فعلا خارج
// ملء الشاشة مش يوزر فريندلي اوي»): MSH-21 — on a phone held sideways the two faces are shown whole, fitted to the
// height of the view, always in the layout of «ملء الشاشة» (nothing scrolls; the bars come on a tap); the layout
// follows the phone, the reader's choice, his page, his marked verse and the history do not; a short wide window with
// a mouse keeps the page and gets the same fit; upright and on a tablet or a desktop nothing changes. MSH-17 amended —
// in «ملء الشاشة» a swipe that turns the page leaves the bars hidden; a tap brings them back and does nothing else; the
// same in «متن تحفة الأطفال».
// TST-132 (owner 2026-12-26, 19:26 Cairo, his phone held sideways: «و الزراير كبيرة و فوق و تحت»; 20:05, on the picture
// of proposal C: «ج حلوة بالعرض»; 20:07, on one strip at the foot everywhere else: «٢. تمام و ممكن بالايكونز برضه»):
// MSH-22 — sideways the controls are round signs beside the pages and nothing lies over a page, with the way to the
// hub among them; everywhere else one slim strip at the foot, in «المصحف» and in «متن تحفة الأطفال»; every sign has its
// name, and means the same thing in both layouts.
// «المصحف» gets a stand-in font (its page fonts are not in Git). Touches are real ones (CDP), so the browser pans,
// cancels the pointer and makes the click itself. Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');   // KH_DIST: a scratch build
const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
let browser, srv, BASE; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); });

/** A page at `viewport`; `touch`: a phone; `inset`: the phone's own margins (the notch), where the browser can stand in for them. */
async function page(viewport, { touch = false, inset = null, noFs = false, fakeFs = false } = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' }); open.add(ctx);
  await ctx.route('**/config.json', async r => { try { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; await r.fulfill({ json: x }); } catch { /* closed */ } });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  p.cdp = await ctx.newCDPSession(p); p.inset = { left: 0, right: 0, top: 0, bottom: 0 };
  // (a browser that cannot stand in for the margins fails the test: without them it would pass having checked nothing of them)
  if (inset) { await p.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: inset }); p.inset = { ...p.inset, ...inset }; }
  // `noFs`: a browser with no full screen for elements (iPhone Safari) — and the test's window can then be turned while «ملء الشاشة» is chosen
  if (noFs) await p.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; });
  // `fakeFs`: a stand-in for the browser's full screen (Android Chrome), which the reader can leave by the system's own gesture: `__leaveFs()`
  if (fakeFs) await p.addInitScript(() => { let el = null; const ch = () => document.dispatchEvent(new Event('fullscreenchange'));
    Element.prototype.requestFullscreen = function () { el = this; ch(); return Promise.resolve(); }; Document.prototype.exitFullscreen = function () { el = null; ch(); return Promise.resolve(); };
    Object.defineProperty(Document.prototype, 'fullscreenElement', { get: () => el }); window.__leaveFs = () => { el = null; ch(); }; });
  await p.addInitScript(() => { window.__ls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__ls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  return p;
}
const cls = (p, c) => p.evaluate(x => document.body.classList.contains(x), c);
const idle = p => p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 });
/** One finger from a to b in `ms`, as the phone sends it. */
async function drag(p, [x0, y0], [x1, y1], ms = 160) {
  const pt = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1 }], N = 8;
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
  for (let i = 1; i <= N; i++) { await p.waitForTimeout(ms / N); await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * i / N) }); }
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(350);
}
const tap = (p, x, y, ms = 60) => drag(p, [x, y], [x, y], ms);
/** A place on the faces that is no word and no button (between two lines), about `fy` of the way down the view: where a swipe begins. */
const bare = (p, x, fy = 0.5) => p.evaluate(([x, fy]) => {
  for (let d = 0; d < 120; d++) for (const y of [innerHeight * fy + d, innerHeight * fy - d]) { const e = document.elementFromPoint(x, y); if (e?.closest('.mt-pg') && !e.closest('button, a, .w, [data-b], [data-bayt]')) return [x, Math.round(y)]; }
  throw new Error('no bare place at ' + x);
}, [x, fy]);
const mushaf = async (p, n = 42) => { await p.goto(BASE + 'mushaf/?p=' + n); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForTimeout(500); };
/** What the faces take of the screen. */
const boxes = p => p.evaluate(() => {
  const r = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const sp = document.querySelector('.mt-sp'), pgs = [...sp.querySelectorAll('.mt-pg')].filter(x => x.offsetParent), fr = pgs.map(x => r(x.querySelector('.mu-ln')));
  const note = sp.querySelector('.mu-r'), ln = note?.closest('.mu-l'), rows = pgs.flatMap(x => [...x.querySelectorAll('.mu-ln > *')]);
  return {
    W: document.documentElement.clientWidth, H: innerHeight, sp: r(sp), pgs: pgs.map(r), fr, lines: pgs.map(x => x.querySelectorAll('.mu-ln > *').length),
    parts: pgs.map(x => [...x.children].map(r)), rows: rows.map(r), wide: Math.max(...rows.map(x => { const b = x.getBoundingClientRect(); return Math.max(0, ...[...x.querySelectorAll('.w')].map(w => { const c = w.getBoundingClientRect(); return Math.max(b.left - c.left, c.right - b.right); })); })), qf: parseFloat(sp.style.getPropertyValue('--qf')),
    over: [document.documentElement.scrollWidth - document.documentElement.clientWidth, sp.scrollWidth - sp.clientWidth], tall: [document.documentElement.scrollHeight - innerHeight, sp.scrollHeight - sp.clientHeight],
    mid: (() => { const b = sp.getBoundingClientRect(), c = getComputedStyle(sp); return (b.left + parseFloat(c.paddingLeft) + b.right - parseFloat(c.paddingRight)) / 2; })(),
    note: note && r(note), noteAt: note ? pgs.indexOf(note.closest('.mt-pg')) : -1, words: ln ? [...ln.querySelectorAll('.w')].map(r) : [], font: note && parseFloat(getComputedStyle(note).fontSize),
    inline: [sp.style.blockSize, sp.style.paddingLeft, sp.style.paddingRight, sp.style.marginLeft, ...pgs.flatMap(x => [x.style.maxInlineSize, x.style.paddingInline, x.style.aspectRatio]), note ? note.style.inlineSize : ''].join(''),
    pad: pgs.map(x => { const c = getComputedStyle(x); return [parseFloat(c.paddingLeft), parseFloat(c.paddingRight), parseFloat(getComputedStyle(document.documentElement).fontSize)]; }),
    y: scrollY, top: sp.scrollTop,
  };
});
const full = async p => { await p.click('#muFull'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); await idle(p); await p.waitForTimeout(400); };
/** MSH-21: the two faces whole inside the usable view — head, frame, 15 lines, the line under it — in the print's proportions. */
function whole(b, at, inset) {
  const lo = inset.left, hi = b.W - inset.right, top = inset.top, foot = b.H - inset.bottom, inside = x => x.l >= lo - 0.5 && x.r <= hi + 0.5 && x.t >= top - 0.5 && x.b <= foot + 0.5;
  assert.equal(b.pgs.length, 2, at + ': two faces'); assert.deepEqual(b.lines, [15, 15], at + ': 15 lines a face');
  b.pgs.forEach((g, i) => {
    assert.ok(inside(g), `${at}: face ${i} (${JSON.stringify(g)}) is whole inside ${lo}–${hi} × ${top}–${foot}`);
    assert.equal(b.parts[i].length, 3, at + ': the head, the frame, the page-number line'); assert.ok(b.parts[i].every(x => x.h > 0 && inside(x) && x.t >= g.t - 0.5 && x.b <= g.b + 0.5), `${at}: every part of face ${i} is inside it and in view`);
    assert.ok(Math.abs(g.w / g.h - 0.64) < 0.006, `${at}: the page keeps its proportion (${(g.w / g.h).toFixed(3)})`);
    assert.ok(g.h >= foot - top - 0.5 || g.w >= (hi - lo) / 2 - 0.5, `${at}: the page is as high as the view allows (${g.h} of ${foot - top})`);
  });
  assert.ok(b.rows.length === 30 && b.rows.every(inside) && b.rows.every((x, i) => x.t >= b.fr[i < 15 ? 0 : 1].t - 0.5 && x.b <= b.fr[i < 15 ? 0 : 1].b + 0.5), at + ': each of the 30 lines is in view, inside its frame');
  assert.ok(b.wide <= 0.5, `${at}: the words of the widest line are inside it (${b.wide})`);
  assert.ok(Math.abs(b.pgs[0].l - b.pgs[1].r) < 1 && Math.abs((b.pgs[1].l + b.pgs[0].r) / 2 - b.mid) < 1, `${at}: the two faces meet in the middle of their place (${b.pgs[1].l}–${b.pgs[0].r}, middle ${b.mid})`);
  assert.deepEqual(b.over.map(x => x <= 0), [true, true], at + ': nothing scrolls sideways');
  // MSH-05: the rub' note of page 42 stands in the outer margin, outside the frame, whole, over no word
  const f = b.fr[b.noteAt];
  assert.ok(b.note && inside(b.note) && b.note.w >= 20 && b.font >= 6.9, `${at}: the rub' note is whole and readable (${JSON.stringify(b.note)}, ${b.font} px)`);
  assert.ok(b.note.r <= f.l + 0.5 || b.note.l >= f.r - 0.5, `${at}: the note is outside the frame (${b.note.l}–${b.note.r}, frame ${f.l}–${f.r})`);
  assert.ok(b.words.length > 0 && b.words.every(w => w.r <= b.note.l + 0.5 || w.l >= b.note.r - 0.5), at + ': the note covers no word');
}

/** Where the reader is: the layout, the button, the history, what is saved (`ui:mushaf`). */
const state = p => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('ui:mushaf'); g.onsuccess = () => { q.result.close(); const f = document.querySelector('#muFull'), v = g.result?.value ?? g.result; res({
  imm: document.body.classList.contains('mt-imm'), btn: f.hidden ? null : f.getAttribute('aria-label'), entry: !!history.state?.imm, len: history.length, real: !!document.fullscreenElement, saved: v ? [v.p, !!v.imm] : null,
  pages: [...document.querySelectorAll('.mt-pg')].filter(x => x.offsetParent).map(x => +x.dataset.p), y: scrollY, pg: document.querySelector('#muPg').value,
}); }; }; }));
/** Turns the phone; every frame from then on is looked at: the layout is the one of the phone's position, and sideways no face passes the view. */
async function turn(p, W, H) {
  await p.evaluate(() => { window.__bad = []; if (window.__watch) return; window.__watch = 1; const q = matchMedia('(min-aspect-ratio:11/10) and (max-height:31.24em) and (pointer:coarse)'); const f = () => { const side = q.matches, b = document.body.classList; if (side && !b.contains('mt-imm')) window.__bad.push('sideways without the layout'); if (side) for (const g of document.querySelectorAll('.mt-pg')) { const r = g.getBoundingClientRect(); if (!b.contains('mu-open') && !b.contains('mu-free') && (r.bottom > innerHeight + 1 || r.top < -1)) window.__bad.push(`face ${g.dataset.p} ${Math.round(r.top)}–${Math.round(r.bottom)} of ${innerHeight}`); } requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(450);
  assert.deepEqual(await p.evaluate(() => window.__bad.slice(0, 3)), [], `turned to ${W}×${H}: no frame with the other position's layout`);
}
const seen = (p, s) => p.$eval(s, x => { const b = x.getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!e && (x.contains(e) || e.contains(x)) && getComputedStyle(x).visibility !== 'hidden'; });

for (const [W, H] of [[568, 320], [667, 375], [740, 360], [844, 390], [915, 412]]) {
  test(`TST-131 a (MSH-21): a phone held sideways, ${W}×${H} — the page opens with its two faces whole in the view, in the layout of «ملء الشاشة»`, async () => {
    const p = await page({ width: W, height: H }, { touch: true, inset: { left: 44, right: 0, top: 0, bottom: 21 } });
    await mushaf(p);
    assert.ok(await p.evaluate(() => window.__ls) <= 0.05, 'opening moves nothing (NFR-PERF-01)');
    // (owner 2026-12-26, 19:24: «هو فعلا خارج ملء الشاشة مش يوزر فريندلي اوي») no state outside «ملء الشاشة» sideways: the
    // layout is on without a tap — and without a history entry, the browser's own full screen, or a saved choice
    const at = `${W}×${H}`, s0 = await state(p);
    assert.deepEqual([s0.imm, s0.btn, s0.entry, s0.real, s0.saved], [true, null, false, false, [42, false]], at + ': the layout is on, «ملء الشاشة» is not offered, nothing is chosen for the reader');
    assert.equal(await cls(p, 'mt-idle'), false, at + ': the bars are shown as the page opens (the way on is seen)');
    await idle(p); await p.waitForTimeout(400);
    // the bars hidden: both faces whole between the phone's margins, nothing to scroll
    const b = await boxes(p); whole(b, at, p.inset);
    assert.ok(b.tall[1] <= 0, `${at}: the faces' place has nothing to scroll (${b.tall[1]})`);
    assert.ok(Math.abs(b.mid - (p.inset.left + W - p.inset.right) / 2) < 1, at + ': centred between the phone\'s own margins');
    assert.equal(await p.evaluate(() => getComputedStyle(document.body).overflowY), 'hidden', at + ': the document does not scroll');
    // (the faces' place covers the screen before the faces come and while a turn is drawn: NFR-FEEL-03)
    assert.deepEqual(await p.evaluate(() => { const sp = document.querySelector('.mt-sp'), keep = [...sp.childNodes]; sp.replaceChildren(); const r = sp.getBoundingClientRect(); sp.append(...keep); return [r.left, r.top, r.width, r.height]; }), [0, 0, W, H], at + ': the empty place is the screen');
    const [vx, vy] = await bare(p, W / 2 + 60, 0.7);
    await drag(p, [vx, vy], [vx + 4, vy - 150], 300);            // a finger moved up: nothing moves, the bars stay hidden
    const d = await boxes(p); assert.deepEqual([d.y, d.top, d.pgs[0].t, await cls(p, 'mt-idle')], [0, 0, b.pgs[0].t, true], at + ': a finger moved up moves nothing');
    // the bars come over the faces and go again: no face moves, no type changes (NFR-FEEL-03)
    const head = await p.$eval('.mt-pg .ph', x => { const c = x.getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height / 2]; });
    await tap(p, ...head); assert.equal(await cls(p, 'mt-idle'), false);
    const s = await boxes(p); assert.deepEqual([s.pgs, s.fr, s.qf, s.tall[1] <= 0, s.y], [b.pgs, b.fr, b.qf, true, 0], at + ': the faces are where they were with the bars shown');
    // the way on is beside the pages: the two page buttons and the hub's (MSH-22), inside the phone's margins; «ملء الشاشة» is not there (nothing to go back to)
    for (const id of ['#muPrev', '#muNext', '#muHome']) assert.ok(await seen(p, id) && await p.$eval(id, (x, i) => { const c = x.getBoundingClientRect(); return c.left >= i.left && c.right <= innerWidth - i.right && c.bottom <= innerHeight - i.bottom + 0.5; }, p.inset), `${at}: ${id} is shown, inside the margins`);
    assert.equal(await p.locator('#muFull').isVisible(), false);
    // turned upright, the phone has its one page back as it was, with the page's header (nothing of the sideways layout is left)
    await turn(p, H, W);
    const u = await boxes(p), su = await state(p); assert.equal(u.pgs.length, 1); assert.equal(u.inline, '', 'upright again: nothing set by hand');
    assert.deepEqual([su.imm, su.btn, su.entry, su.saved, su.len], [false, 'ملء الشاشة', false, [42, false], s0.len], at + ': upright — the ordinary page, the button back, nothing saved or added to the history by the turn');
    assert.ok(await seen(p, '#homelink a'), at + ': upright, the way back to the hub is in view');
    assert.deepEqual(p.errors, []);
  });
}

test('TST-131 a2 (MSH-21): a short wide window with a mouse, 1280×480 and 1024×480 — the whole-spread fit, and no layout it did not ask for; a near-square one has its faces centred', async () => {
  for (const [W, H] of [[1280, 480], [1024, 480]]) {
    const p = await page({ width: W, height: H }); await mushaf(p);
    // (a mouse: «ملء الشاشة» stays the reader's choice — the header, the pickers and the links are there)
    const s0 = await state(p); assert.deepEqual([s0.imm, s0.btn, s0.entry], [false, 'ملء الشاشة', false], `${W}×${H}: not put into «ملء الشاشة»`);
    const o0 = await boxes(p); assert.ok(Math.abs(o0.sp.h - H) < 0.6, `${W}×${H}: the faces' place is as high as the window`);
    assert.ok(Math.abs(await p.evaluate(() => { const sp = document.querySelector('.mt-sp'), keep = [...sp.childNodes]; sp.replaceChildren(); const h = sp.getBoundingClientRect().height; sp.append(...keep); return h; }) - o0.sp.h) < 0.6, `${W}×${H}: the empty place has the faces' height`);
    await p.evaluate(() => document.querySelector('.mt-sp').scrollIntoView()); await p.waitForTimeout(200);
    const o = await boxes(p); whole(o, `${W}×${H}`, p.inset);
    await p.evaluate(() => scrollTo(0, 0));
    // entering «ملء الشاشة» sets the faces' room in the same task as the click (no frame with the room of the other state)
    const now = await p.evaluate(() => { const sp = document.querySelector('.mt-sp'); document.querySelector('#muFull').click(); return [sp.style.blockSize, sp.scrollHeight - sp.clientHeight, document.body.classList.contains('mt-imm')]; });
    assert.deepEqual(now, ['', 0, true], `${W}×${H}: the room is set as «ملء الشاشة» is entered`);
    await idle(p); await p.waitForTimeout(400);
    const b = await boxes(p); whole(b, `${W}×${H}, «ملء الشاشة»`, p.inset); assert.ok(b.tall[1] <= 0 && b.y === 0);
    assert.ok(Math.abs(b.pgs[0].h - o.pgs[0].h) < 0.6 && Math.abs(b.qf - o.qf) < 0.1, `${W}×${H}: the faces and the type are the size they had outside`);
    await p.evaluate(() => document.querySelector('#muFull').click()); await p.waitForFunction(() => !document.body.classList.contains('mt-imm') && !document.fullscreenElement);
    assert.equal((await boxes(p)).inline, o0.inline, 'out of «ملء الشاشة»: the room it had before');
    assert.deepEqual(p.errors, []);
  }
  // near-square and short (540×480): two faces of 0.64 cannot be as high as the window — they keep their proportion and stand in the middle of their place
  for (const touch of [false, true]) {
    const p = await page({ width: 540, height: 480 }, { touch }); await mushaf(p);
    if (!touch) { await p.evaluate(() => document.querySelector('.mt-sp').scrollIntoView()); await p.waitForTimeout(200); } else await idle(p);
    const b = await boxes(p), at = `540×480${touch ? ', a touch screen' : ''}`;
    assert.equal(await cls(p, 'mt-imm'), touch, at); assert.equal(b.pgs.length, 2);
    b.pgs.forEach((g, i) => {
      assert.ok(Math.abs(g.w / g.h - 0.64) < 0.006, `${at}: face ${i} keeps its proportion (${(g.w / g.h).toFixed(3)})`);
      assert.ok(g.h < 479 && Math.abs((g.t + g.b) / 2 - (b.sp.t + b.sp.b) / 2) < 1, `${at}: face ${i} (${g.t}–${g.b}) stands in the middle of its place (${b.sp.t}–${b.sp.b})`);
      assert.ok(g.t >= -0.5 && g.b <= 480.5, `${at}: face ${i} is whole in the window`);
    });
    assert.ok(b.wide <= 0.5 && b.over.every(x => x <= 0), at + ': the lines fit, nothing scrolls sideways');
    assert.deepEqual(p.errors, []);
  }
});

test('TST-131 b (MSH-21, MSH-03): upright 390×844 and a desktop 1440×900 are as they were', async () => {
  // the faces' boxes of the build before this change (v1 at ac67cb5, the stand-in font), page 42
  const WAS = { '390x844': { pgs: [[16, 358]], fr: [[66, 289]] }, '1440x900': { pgs: [[720, 429], [291, 429]], fr: [[744, 343], [353, 343]] } };
  for (const [W, H] of [[390, 844], [1440, 900]]) {
    const p = await page({ width: W, height: H }, { touch: W < 500 }); await mushaf(p);
    for (const full of [false, true]) {
      if (full) { await p.click('#muFull'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); await p.waitForTimeout(400); }
      const b = await boxes(p), at = `${W}×${H}${full ? ', «ملء الشاشة»' : ''}`;
      assert.equal(b.inline, '', at + ': nothing of the sideways layout is set');
      // the outer margin keeps the rub' note's room: an eighth of the page, 3.1rem at least (MSH-05)
      b.pgs.forEach((g, i) => { const [pl, pr, rem] = b.pad[i], outer = Math.max(pl, pr); assert.ok(Math.abs(outer - Math.max(g.w * 0.125, 3.1 * rem)) < 1, `${at}: the outer margin is ${outer} px`); });
      if (!full) {
        const was = WAS[`${W}x${H}`];
        assert.deepEqual(b.pgs.map(g => [g.l, g.w].map(Math.round)), was.pgs.map(g => g.map(Math.round)), at + ': the faces are where they were');
        b.fr.forEach((g, i) => assert.ok(Math.abs(g.l - was.fr[i][0]) < 1 && Math.abs(g.w - was.fr[i][1]) < 1, `${at}: the frame ${g.l}, ${g.w} is where it was (${was.fr[i]})`));
        // a page turned leaves the document where the reader had it (as on the build before: 140 → 140)
        await p.evaluate(() => { document.scrollingElement.scrollTop = 140; }); await p.click('#muNext'); await p.waitForFunction(() => document.querySelector('.mt-pg').dataset.p !== '41' && document.querySelector('.mt-pg').dataset.p !== '42'); await p.waitForTimeout(200);
        assert.equal(await p.evaluate(() => scrollY), 140, at + ': a turn keeps the place'); assert.equal((await boxes(p)).inline, ''); await p.click('#muPrev'); await p.waitForTimeout(300); await p.evaluate(() => scrollTo(0, 0));
      }
      assert.deepEqual(b.over.map(x => x <= 0), [true, true]);
    }
    assert.deepEqual(p.errors, []);
  }
});

test('TST-131 c (MSH-17): «المصحف», a phone held sideways in «ملء الشاشة» — a swipe turns the page with the bars still hidden; a tap brings them back and does nothing else', async () => {
  const p = await page({ width: 844, height: 390 }, { touch: true }); await mushaf(p, 41);
  await idle(p);                                                // (sideways the layout of «ملء الشاشة» is on by itself, MSH-21)
  const pg = () => p.$eval('#muPg', x => x.value), top = () => p.$eval('.mt-sp', x => x.scrollTop), box = () => p.$eval('.mt-pg', x => { const b = x.getBoundingClientRect(); return [b.left, b.width, b.height].map(Math.round).join(); });
  const hidden = await box(), p0 = await pg();
  const [sx, sy] = await bare(p, 330);
  await drag(p, [sx, sy], [sx + 220, sy + 5]);                 // finger to the right: the next two faces
  await p.waitForFunction(o => document.querySelector('#muPg').value !== o, p0, { timeout: 3000 });
  assert.equal(await cls(p, 'mt-idle'), true, 'a swipe that turns the page leaves the bars hidden');
  assert.equal(await p.$eval('.mt-nav', x => getComputedStyle(x).opacity), '0');
  const p1 = await pg();
  await drag(p, [sx + 220, sy], [sx, sy - 5]); await p.waitForFunction(o => document.querySelector('#muPg').value !== o, p1, { timeout: 3000 });
  assert.equal(await pg(), p0, 'and back'); assert.equal(await cls(p, 'mt-idle'), true);
  const [vx, vy] = await bare(p, 480, 0.75);
  await drag(p, [vx, vy], [vx + 4, vy - 180], 300);            // a finger moved up: the faces are whole, nothing scrolls
  assert.equal(await cls(p, 'mt-idle'), true, 'a finger moved up leaves the bars hidden'); assert.equal(await pg(), p0); assert.equal(await top(), 0);
  // a tap on the paper beside the words (the page's head): the bars, and nothing else
  const head = await p.$eval('.mt-pg .ph', x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await tap(p, ...head);
  assert.equal(await cls(p, 'mt-idle'), false, 'a tap brings the bars back');
  assert.equal(await pg(), p0, 'the tap turns no page'); assert.equal(await p.$eval('#muTaf', x => x.hidden), true, 'and opens nothing'); assert.equal(await top(), 0);
  assert.equal(await box(), hidden, 'the faces do not move when the bars come (NFR-FEEL-03)');
  assert.equal(await p.$eval('#muNext', x => { const b = x.getBoundingClientRect(); return b.bottom <= innerHeight && getComputedStyle(x.parentElement).opacity === '1'; }), true, 'the page buttons are back');
  // while they are shown a swipe still turns the page; they go again when left alone
  await drag(p, [330, 150], [550, 150]); await p.waitForFunction(o => document.querySelector('#muPg').value !== o, p0, { timeout: 3000 });
  await idle(p);
  // a press held long is no tap; a key brings them back (keyboard access)
  await tap(p, ...head, 900); assert.equal(await cls(p, 'mt-idle'), true, 'a long press is not a tap');
  await p.keyboard.press('Tab'); assert.equal(await cls(p, 'mt-idle'), false, 'a key brings the bars back');
  await p.evaluate(() => document.activeElement.blur()); await idle(p);
  // a tap on a word does what it does (MSH-15) and the bars come after it, and stay with the sheet
  const w = await p.$eval('.mt-pg .mu-l:nth-child(3) .w:nth-child(3)', x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await tap(p, ...w); await p.waitForSelector('#muTaf:not([hidden])');
  assert.equal(await cls(p, 'mt-idle'), false, 'the bars come with the word\'s sheet'); await p.waitForTimeout(3400); assert.equal(await cls(p, 'mt-idle'), false, 'and stay while it is open');
  assert.deepEqual(p.errors, []);
});

test('TST-131 d (MSH-17): upright 390×844 — the same in «المصحف» and in «متن تحفة الأطفال»', async () => {
  for (const [url, ready, btn, where, acts, sheet] of [['mushaf/?p=42', '.mt-pg .w', '#muFull', '#muInfo', '.mt-pg:not(.alt) .ph', '#muTaf:not([hidden])'], ['matn/', '.mt-b', '#mtFull', '#mtInfo', '.mt-pg:not(.alt) .ph', '#mtSh:not(:empty)']]) {
    const p = await page({ width: 390, height: 844 }, { touch: true });
    await p.goto(BASE + url); await p.waitForSelector(ready, { state: 'attached' }); await p.waitForTimeout(500);
    await p.locator('.swh').click().catch(() => {});            // (the hint of MSH-19 is put away)
    await p.click(btn); await idle(p);
    const info = () => p.$eval(where, x => x.textContent), i0 = await info();
    const [sx, sy] = await bare(p, 90);
    await drag(p, [sx, sy], [sx + 210, sy + 10]); await p.waitForFunction(([s, o]) => document.querySelector(s).textContent !== o, [where, i0], { timeout: 3000 });
    assert.equal(await cls(p, 'mt-idle'), true, url + ': a swipe turns the page with the bars hidden');
    const i1 = await info();
    const [vx, vy] = await bare(p, 200, 0.7);
    await drag(p, [vx, vy], [vx + 5, vy - 300], 300); await p.waitForTimeout(300);
    assert.equal(await cls(p, 'mt-idle'), true, url + ': a finger moved up or down leaves the bars hidden'); assert.equal(await info(), i1);
    const at = await p.$eval(acts, x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await tap(p, ...at);
    assert.equal(await cls(p, 'mt-idle'), false, url + ': a tap brings the bars back'); assert.equal(await info(), i1, url + ': and turns no page');
    assert.equal(await p.locator(sheet).count(), 0, url + ': and opens nothing');
    await idle(p);
    // a tap on a word / a bayt does what it does; the bars come after it
    const on = await p.$eval(url.startsWith('matn') ? '.mt-pg:not(.alt) .mt-b' : '.mt-pg:not(.alt) .mu-l:nth-child(4) .w:nth-child(2)', x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await tap(p, ...on); await p.waitForSelector(sheet); assert.equal(await cls(p, 'mt-idle'), false, url + ': the bars come with what the tap opened');
    assert.deepEqual(p.errors, []);
  }
});

test('TST-131 e (MSH-17): what is a tap — a second finger, a pointer that moved more than 20 px, a click with no pointer; the waking tap reaches nothing else', async () => {
  const p = await page({ width: 844, height: 390 }, { touch: true }); await mushaf(p, 41);
  await idle(p);                                                // (sideways the layout of «ملء الشاشة» is on by itself, MSH-21)
  const mid = s => p.$eval(s, x => { const b = x.getBoundingClientRect(); return [Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)]; });
  const [hx, hy] = await mid('.mt-pg .ph'), pg0 = await p.$eval('#muPg', x => x.value);
  // every click on its way down, and what the faces' own listeners hear of it
  await p.evaluate(() => { window.__ck = []; window.__sp = 0; addEventListener('click', e => window.__ck.push(e), true); document.querySelector('.mt-sp').addEventListener('click', () => window.__sp++); });
  const clicks = () => p.evaluate(() => [window.__ck.length, window.__ck.filter(e => e.defaultPrevented).length, window.__sp]);
  // two fingers down and up: no tap
  const T = (type, pts) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await T('touchStart', [[hx, hy]]); await p.waitForTimeout(30); await T('touchStart', [[hx, hy], [hx + 90, hy + 40]]); await p.waitForTimeout(40); await T('touchEnd', [[hx, hy]]); await T('touchEnd', []); await p.waitForTimeout(400);
  assert.equal(await cls(p, 'mt-idle'), true, 'a second finger: not a tap, the bars stay hidden');
  // a pointer that goes up more than 20 px from where it went down is no tap, though the browser makes a click of it (a mouse)
  await p.mouse.move(hx, hy); await p.mouse.down(); await p.mouse.move(hx + 24, hy, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(200);
  assert.equal((await clicks())[0], 1, 'the browser made a click of it'); assert.equal(await cls(p, 'mt-idle'), true, '24 px: not a tap');
  await p.evaluate(() => getSelection().removeAllRanges());      // (the drag before selected the head's text: the next press would drag it)
  await p.mouse.move(hx, hy); await p.mouse.down(); await p.mouse.move(hx + 16, hy, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(200);
  assert.equal(await cls(p, 'mt-idle'), false, '16 px: a tap, the bars are back');
  // that tap was stopped on its way: prevented, and never heard by the faces (it selects no word and opens nothing)
  assert.deepEqual(await clicks(), [2, 1, 1], 'the waking tap is prevented and reaches no listener of the page; the one that was no tap is left alone');
  assert.equal(await p.$eval('#muPg', x => x.value), pg0); assert.equal(await p.$eval('#muTaf', x => x.hidden), true);
  await idle(p);
  // a screen reader's activation: a click with no pointer before it (detail 0) wakes them, and is the waking tap
  await p.evaluate(() => document.querySelector('.mt-pg .ph').click());
  assert.equal(await cls(p, 'mt-idle'), false, 'a click with no pointer brings the bars back'); assert.deepEqual(await clicks(), [3, 2, 1]);
  await idle(p);
  // on a word it does what a tap on the word does, and the bars come after it
  await p.evaluate(() => document.querySelector('.mt-pg .mu-l:nth-child(3) .w:nth-child(3)').click()); await p.waitForSelector('#muTaf:not([hidden])');
  await p.waitForFunction(() => !document.body.classList.contains('mt-idle')); assert.deepEqual(await clicks(), [4, 2, 2]);
  assert.deepEqual(p.errors, []);
});

test('TST-131 f (MSH-21): upright → sideways → upright — the layout follows the phone, the reader\'s choice and place are his', async () => {
  const p = await page({ width: 390, height: 844 }, { touch: true, noFs: true }); await p.goto(BASE); await mushaf(p);
  await p.locator('.swh').click().catch(() => {});
  const s0 = await state(p);
  assert.deepEqual([s0.imm, s0.btn, s0.pages, s0.saved], [false, 'ملء الشاشة', [42], [42, false]]);
  // sideways: the two faces whole, at once; nothing is saved, nothing added to the history, no browser full screen
  await turn(p, 844, 390);
  const s1 = await state(p); assert.deepEqual([s1.imm, s1.btn, s1.pages, s1.saved, s1.entry, s1.len, s1.real], [true, null, [41, 42], [42, false], false, s0.len, false], 'sideways');
  assert.equal(await cls(p, 'mt-idle'), false, 'the bars are shown at the turn'); await idle(p); whole(await boxes(p), 'turned sideways', p.inset);
  // upright again: what he had — the ordinary page with its header, at page 42
  await turn(p, 390, 844);
  const s2 = await state(p); assert.deepEqual(s2, s0, 'upright again: as before the turn');
  assert.ok(await seen(p, '#homelink a') && await seen(p, '.mt-pg:not(.alt) .ph'), 'the way back and the page are in view');
  assert.equal((await boxes(p)).inline, ''); assert.equal(await cls(p, 'mt-idle'), false, 'no hidden bars outside «ملء الشاشة»');
  await p.waitForTimeout(3400); assert.equal(await cls(p, 'mt-idle'), false);
  // he chooses «ملء الشاشة» upright: it is his sideways too, and still his when the phone is upright again
  await p.click('#muFull'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); await p.waitForTimeout(300);
  const s3 = await state(p); assert.deepEqual([s3.btn, s3.saved, s3.entry, s3.len], ['صغّر العرض', [42, true], true, s0.len + 1]);
  await turn(p, 844, 390);
  const s4 = await state(p); assert.deepEqual([s4.imm, s4.btn, s4.saved, s4.entry, s4.len, s4.pages], [true, null, [42, true], true, s3.len, [41, 42]], 'sideways with his choice: the same layout, his entry untouched');
  await idle(p); whole(await boxes(p), 'sideways, chosen', p.inset);
  await turn(p, 390, 844);
  const s5 = await state(p); assert.deepEqual([s5.imm, s5.btn, s5.saved, s5.entry, s5.len, s5.pages], [true, 'صغّر العرض', [42, true], true, s3.len, [42]], 'upright again: «ملء الشاشة», as he chose');
  await p.click('#muFull'); await p.waitForFunction(() => !document.body.classList.contains('mt-imm') && !history.state?.imm);
  assert.deepEqual((await state(p)).saved, [42, false]);
  // a reload while sideways opens the same faces in the same layout, and still chooses nothing for him
  await turn(p, 844, 390); await p.reload(); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForTimeout(500);
  const s6 = await state(p); assert.deepEqual([s6.imm, s6.btn, s6.saved, s6.entry, s6.pages], [true, null, [42, false], false, [41, 42]]);
  assert.deepEqual(p.errors, []);
});

test('TST-131 g (MSH-21, MSH-15): the tafsir sheet and the marked verse through the turns; a verse marked on the other face is the page shown upright', async () => {
  const p = await page({ width: 390, height: 844 }, { touch: true }); await mushaf(p);
  await p.locator('.swh').click().catch(() => {});
  const mid = s => p.$eval(s, x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  const sheet = () => p.evaluate(() => { const t = document.querySelector('#muTaf'), on = [...document.querySelectorAll('.w.on')].filter(x => x.offsetParent), r = on[0]?.getBoundingClientRect(), s = t.getBoundingClientRect(), top = document.querySelector('.mu-fr')?.getBoundingClientRect(); return { open: !t.hidden, title: t.querySelector('b')?.textContent, v: on[0]?.dataset.v, clear: !!r && r.bottom <= s.top + 0.5 && r.top >= -0.5, info: document.querySelector('#muInfo').textContent, cls: document.body.className.split(' ').filter(x => /^(mu-open|mt-imm|mt-idle)$/.test(x)).sort().join(' ') }; });
  await tap(p, ...await mid('.mt-pg:not(.alt) .mu-l:nth-child(12) .w:nth-child(2)')); await p.waitForSelector('#muTaf:not([hidden])'); await p.waitForTimeout(500);
  const a = await sheet(); assert.ok(a.open && a.v && a.clear && a.cls === 'mu-open', JSON.stringify(a));
  // sideways: the sheet, its verse and the marked words are as they were; the verse is clear of the sheet; the bars stay with it
  await turn(p, 844, 390); await p.waitForTimeout(400);
  const b = await sheet(); assert.deepEqual([b.open, b.title, b.v, b.info, b.clear, b.cls], [true, a.title, a.v, a.info, true, 'mt-imm mu-open'], 'sideways: ' + JSON.stringify(b));
  assert.ok(await seen(p, '#muTafX') && await seen(p, '#muNext'), 'the sheet\'s «×» and the page buttons are in view');
  // MSH-22: sideways the sheet stands at the foot of the screen, between the two sides — over no control
  assert.deepEqual(await p.evaluate(() => { const t = document.querySelector('#muTaf').getBoundingClientRect(); return [Math.abs(t.bottom - innerHeight) < 1, [...document.querySelectorAll('.mt-nav > *')].filter(x => !x.hidden && getComputedStyle(x).display !== 'none').filter(x => { const c = x.getBoundingClientRect(); return c.left < t.right && c.right > t.left && c.top < t.bottom && c.bottom > t.top; }).map(x => x.id)]; }), [true, []], 'the sheet is at the foot and covers no control');
  await p.waitForTimeout(3300); assert.equal(await cls(p, 'mt-idle'), false, 'the bars stay while the sheet is open (MSH-17)');
  const fb = await boxes(p); assert.ok(Math.abs(fb.pgs[0].w / fb.pgs[0].h - 0.64) < 0.006 && fb.pgs[0].h > 380, 'the faces keep their size; they scroll between the bars');
  // upright: still open, the verse still marked and clear of the sheet
  await turn(p, 390, 844); await p.waitForTimeout(400);
  const c = await sheet(); assert.deepEqual([c.open, c.title, c.v, c.info, c.clear, c.cls], [true, a.title, a.v, a.info, true, 'mu-open'], 'upright again: ' + JSON.stringify(c));
  // sideways, the sheet closed and a verse of the other face (page 41) tapped: upright, that face is the one shown
  await turn(p, 844, 390); await tap(p, ...await mid('#muTafX')); await p.waitForSelector('#muTaf', { state: 'hidden' }); await idle(p);
  assert.deepEqual((await state(p)).pages, [41, 42]); whole(await boxes(p), 'sideways, the sheet closed', p.inset);
  await tap(p, ...await mid('.mt-pg[data-p="41"] .mu-l:nth-child(3) .w:nth-child(3)')); await p.waitForSelector('#muTaf:not([hidden])'); await p.waitForTimeout(400);
  const d = await sheet(), sd = await state(p); assert.ok(d.open && d.clear, JSON.stringify(d)); assert.deepEqual([sd.saved, sd.pg], [[41, false], '٤١'], 'the face tapped is his page');
  await turn(p, 390, 844); await p.waitForTimeout(400);
  const e = await sheet(), se = await state(p); assert.deepEqual([e.open, e.v, e.title, e.clear, se.pages], [true, d.v, d.title, true, [41]], 'upright: page 41 with its marked verse and the sheet');
  assert.deepEqual(p.errors, []);
});

test('TST-131 h (MSH-21, MSH-03): a page turned sideways — by the bar\'s button and by a swipe; the next faces are whole too, and are the ones a reload opens', async () => {
  const p = await page({ width: 844, height: 390 }, { touch: true }); await mushaf(p); await idle(p);
  const mid = s => p.$eval(s, x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  const fits = async at => { const b = await boxes(p); assert.equal(b.pgs.length, 2, at); assert.deepEqual(b.lines, [15, 15], at); assert.ok(b.pgs.every(g => g.t >= -0.5 && g.b <= 390.5 && g.l >= -0.5 && g.r <= 844.5 && Math.abs(g.w / g.h - 0.64) < 0.006), at + ': both faces whole'); assert.ok(b.wide <= 0.5 && b.tall[1] <= 0 && b.y === 0 && b.top === 0, at + ': the lines fit, nothing scrolls'); return b; };
  const b0 = await fits('pages 41–42');
  await tap(p, ...await mid('.mt-pg .ph')); assert.equal(await cls(p, 'mt-idle'), false);       // the bars
  await tap(p, ...await mid('#muNext')); await p.waitForFunction(() => document.querySelector('.mt-pg')?.dataset.p === '43'); await p.waitForTimeout(300);
  const b1 = await fits('pages 43–44'); assert.deepEqual(b1.pgs.map(g => [g.l, g.t, g.w, g.h]), b0.pgs.map(g => [g.l, g.t, g.w, g.h]), 'the faces stand where the ones before stood');
  assert.deepEqual((await state(p)).saved, [43, false]);
  await idle(p); const [sx, sy] = await bare(p, 330);
  await drag(p, [sx, sy], [sx + 220, sy + 5]); await p.waitForFunction(() => document.querySelector('.mt-pg')?.dataset.p === '45', null, { timeout: 3000 });
  assert.equal(await cls(p, 'mt-idle'), true, 'the swipe leaves the bars hidden'); await p.waitForTimeout(300); await fits('pages 45–46');
  await p.waitForFunction(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('ui:mushaf'); g.onsuccess = () => { q.result.close(); res((g.result?.value ?? g.result)?.p === 45); }; }; }));
  await p.reload(); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForTimeout(500);
  const s = await state(p); assert.deepEqual([s.imm, s.pages, s.saved, s.entry], [true, [45, 46], [45, false], false]); await fits('pages 45–46 after a reload');
  // the first faces: «→» has nowhere to go, upright or sideways
  await p.goto(BASE + 'mushaf/?p=2'); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForTimeout(400);
  assert.deepEqual(await p.evaluate(() => [document.querySelector('#muPrev').disabled, document.querySelector('#muNext').disabled]), [true, false]);
  await turn(p, 390, 844); assert.deepEqual(await p.evaluate(() => [document.querySelector('#muPrev').disabled, document.querySelector('#muNext').disabled]), [false, false], 'upright on page 2: page 1 is behind it');
  assert.deepEqual(p.errors, []);
});

test('TST-131 i (MSH-21, MSH-18): «رجوع» — sideways it leaves the page, whatever was chosen upright; upright it closes «ملء الشاشة» first, as before', async () => {
  const hub = p => p.waitForURL(BASE, { timeout: 5000 });
  const come = async (W, H, o = { noFs: true }) => { const p = await page({ width: W, height: H }, { touch: true, ...o }); await p.goto(BASE); await p.waitForSelector('#main a'); await mushaf(p); await p.locator('.swh').click().catch(() => {}); return p; };
  // 1. opened sideways, nothing chosen: one «رجوع» and he is where he came from
  { const p = await come(844, 390); const s = await state(p); assert.deepEqual([s.imm, s.entry], [true, false]);
    await p.goBack(); await hub(p); assert.deepEqual(p.errors, []); }
  // 2. upright → sideways → (a verse tapped) → «رجوع»: the same; the turns and the sheet added nothing to the history
  { const p = await come(390, 844), l0 = (await state(p)).len; await turn(p, 844, 390); await turn(p, 390, 844); await turn(p, 844, 390);
    await p.evaluate(() => document.querySelector('.mt-pg .mu-l:nth-child(3) .w:nth-child(3)').click()); await p.waitForSelector('#muTaf:not([hidden])');
    assert.equal((await state(p)).len, l0); await p.goBack(); await hub(p); assert.deepEqual(p.errors, []); }
  // 3. «ملء الشاشة» chosen upright, then sideways: «رجوع» leaves the page (there is nothing smaller to go back to) and his choice is kept for the next visit
  { const p = await come(390, 844); await p.click('#muFull'); await p.waitForFunction(() => history.state?.imm); await turn(p, 844, 390);
    const s = await state(p); assert.deepEqual([s.imm, s.entry, s.saved], [true, true, [42, true]]);
    await p.goBack(); await hub(p);
    await p.setViewportSize({ width: 390, height: 844 }); await p.goto(BASE + 'mushaf/'); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForTimeout(400);
    const r = await state(p); assert.deepEqual([r.imm, r.btn, r.saved, r.pages], [true, 'صغّر العرض', [42, true], [42]], 'the next visit, upright: «ملء الشاشة» as he chose, page 42');
    assert.deepEqual(p.errors, []); }
  // 4. chosen upright, sideways and upright again: «رجوع» closes «ملء الشاشة» and stays on the page (MSH-18); the next one leaves
  { const p = await come(390, 844); await p.click('#muFull'); await p.waitForFunction(() => history.state?.imm); await turn(p, 844, 390); await turn(p, 390, 844);
    await p.goBack(); await p.waitForFunction(() => !document.body.classList.contains('mt-imm'));
    const s = await state(p); assert.ok(p.url().includes('/mushaf/')); assert.deepEqual([s.imm, s.btn, s.entry, s.saved], [false, 'ملء الشاشة', false, [42, false]]);
    // (and sideways after that: the layout, with no entry — the page's own taking back of its entry was not read as a «رجوع»)
    await turn(p, 844, 390); assert.deepEqual([(await state(p)).imm, (await state(p)).entry, p.url().includes('/mushaf/')], [true, false, true]);
    await p.goBack(); await hub(p); assert.deepEqual(p.errors, []); }
  // 5. the button «صغّر العرض» upright takes its entry back by itself; sideways afterwards nothing is left of it and the page stays
  { const p = await come(390, 844); await p.click('#muFull'); await p.waitForFunction(() => history.state?.imm); await p.click('#muFull'); await p.waitForFunction(() => !history.state?.imm);
    await turn(p, 844, 390); await p.waitForTimeout(300); const s = await state(p); assert.deepEqual([s.imm, s.entry, s.saved, p.url().includes('/mushaf/')], [true, false, [42, false], true]);
    assert.deepEqual(p.errors, []); }
  // 6. the browser's own full screen (entered upright by his tap) left sideways by the system's gesture: his choice ends, its entry is
  //    taken back by the page — which is not a «رجوع»: he stays on the page, in the sideways layout; the turn itself asked for no full screen
  { const p = await come(390, 844, { fakeFs: true }); await p.click('#muFull'); await p.waitForFunction(() => history.state?.imm && document.fullscreenElement);
    await turn(p, 844, 390); assert.equal((await state(p)).real, true);
    await p.evaluate(() => window.__leaveFs()); await p.waitForFunction(() => !history.state?.imm); await p.waitForTimeout(500);
    const s = await state(p); assert.deepEqual([p.url().includes('/mushaf/'), s.imm, s.entry, s.saved, s.real], [true, true, false, [42, false], false], 'still on the page');
    await turn(p, 390, 844); const u = await state(p); assert.deepEqual([u.imm, u.btn, u.real], [false, 'ملء الشاشة', false]);
    await turn(p, 844, 390); assert.equal((await state(p)).real, false, 'turning the phone asks for no full screen');
    await p.goBack(); await hub(p); assert.deepEqual(p.errors, []); }
});

// ---------- TST-132 (MSH-22): the controls ----------
/** The controls as drawn: every child of the strip that is shown, with its box, its name and its sign. */
const controls = (p, nav = '.mt-nav') => p.evaluate(nav => [...document.querySelector(nav).children].filter(x => !x.hidden && getComputedStyle(x).display !== 'none' && x.getBoundingClientRect().height > 0).map(x => { const b = x.getBoundingClientRect(), c = getComputedStyle(x), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  return { id: x.id, tag: x.tagName, l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height, name: x.getAttribute('aria-label'), title: x.getAttribute('title'), sign: x.querySelector('svg[aria-hidden=true] use')?.getAttribute('href').split('#')[1] || null, text: x.textContent.trim(), fixed: c.position === 'fixed', hit: !!e && (x.contains(e) || e.contains(x)) }; }), nav);
/** The microphone and the reciter are not in the test build: their buttons are shown as the trial phone shows them. */
const withAll = p => p.evaluate(() => { for (const id of ['muFree', 'muPlay']) { const x = document.querySelector('#' + id); x.hidden = false; if (!x.firstChild) { x.innerHTML = document.querySelector('#muNext').innerHTML; x.setAttribute('aria-label', 'تلاوة'); x.title = 'تلاوة'; } } });
const NAMES = { muHome: 'خيركم من تعلّمه', muPrev: 'الصفحة السابقة', muNext: 'الصفحة التالية', muFree: 'تسميع حر', muPlay: 'تلاوة' };
const cut = (a, b, pad = 0) => a.l < b.r + pad && a.r > b.l - pad && a.t < b.b + pad && a.b > b.t - pad;

for (const [W, H, inset] of [[844, 390, { left: 47, right: 47, top: 0, bottom: 21 }], [844, 390, null], [667, 375, null], [568, 320, { left: 44, right: 0, top: 0, bottom: 0 }], [915, 412, { left: 0, right: 48, top: 0, bottom: 0 }]]) {
  test(`TST-132 a (MSH-22): a phone held sideways, ${W}×${H}${inset ? ' with the phone\'s margins' : ''} — round signs beside the pages, nothing over a page's frame, each 44 px, inside the margins`, async () => {
    const p = await page({ width: W, height: H }, { touch: true, inset }); await mushaf(p); await withAll(p); await p.waitForTimeout(100);
    const at = `${W}×${H}`, b = await boxes(p), cs = await controls(p), by = Object.fromEntries(cs.map(c => [c.id, c])), btns = cs.filter(c => c.tag !== 'SPAN' && c.tag !== 'DIV');
    assert.equal(await cls(p, 'mt-idle'), false, at + ': shown as the page opens');
    assert.deepEqual(cs.map(c => c.id), ['muHome', 'muPrev', 'muInfo', 'muFree', 'muNext', 'muPlay'], at + ': the controls, in the order of their places');
    assert.equal(await p.$eval('.mt-nav', x => x.getBoundingClientRect().height), 0, at + ': no strip');
    // the frame with its rules (the outer one is drawn 0.5 rem outside the box) and the rub' note
    for (const c of cs) {
      b.fr.forEach((f, i) => assert.ok(!cut(c, f, 8.5), `${at}: ${c.id} (${Math.round(c.l)}–${Math.round(c.r)} × ${Math.round(c.t)}–${Math.round(c.b)}) is clear of the frame of face ${i} (${Math.round(f.l)}–${Math.round(f.r)})`));
      assert.ok(!cut(c, b.note), `${at}: ${c.id} is clear of the rub' note`);
      assert.ok(b.rows.every(r => !cut(c, r)), `${at}: ${c.id} is over no line of the Quran`);
      assert.ok(c.fixed && c.hit && c.l >= p.inset.left - 0.5 && c.r <= W - p.inset.right + 0.5 && c.t >= p.inset.top - 0.5 && c.b <= H - p.inset.bottom + 0.5, `${at}: ${c.id} is whole inside the phone's margins and can be tapped`);
      for (const d of cs) if (d !== c) assert.ok(!cut(c, d), `${at}: ${c.id} and ${d.id} do not touch`);
    }
    for (const c of btns) {
      assert.ok(c.w >= 43.9 && c.h >= 43.9, `${at}: ${c.id} is ${c.w}×${c.h}`);
      assert.deepEqual([c.name, c.title, c.text, !!c.sign], [NAMES[c.id], NAMES[c.id], '', true], `${at}: ${c.id} is a sign with its name`);
    }
    // the places: the hub and the page before on the right (the page reads from the right), the page after on the left, each pair level
    assert.ok(by.muHome.l > W / 2 && by.muPrev.l > W / 2 && by.muInfo.l > W / 2 && by.muFree.r < W / 2 && by.muNext.r < W / 2 && by.muPlay.r < W / 2, at + ': the sides');
    assert.ok(Math.abs(by.muPrev.t - by.muNext.t) < 0.5 && Math.abs((by.muPrev.t + by.muPrev.b) / 2 - H / 2) < 1 && by.muHome.b < by.muPrev.t && by.muInfo.t > by.muPrev.b && by.muFree.b < by.muNext.t && by.muPlay.t > by.muNext.b, at + ': the page buttons at mid height, the others above and below');
    assert.match(by.muInfo.text, /^ص ٤١–٤٢$/); assert.ok(by.muInfo.b - by.muInfo.t <= 44.5, at + ': the page is a chip of its words');
    // shown or hidden, the faces are the same (nothing was over them to begin with)
    await idle(p); await p.waitForTimeout(400); const h = await boxes(p); assert.deepEqual([h.pgs, h.fr, h.qf], [b.pgs, b.fr, b.qf], at + ': the faces do not move when the controls go');
    whole(h, at, p.inset);
    assert.equal(await p.$eval('#muHome', x => getComputedStyle(x.parentElement).opacity + getComputedStyle(x.parentElement).pointerEvents), '0none', at + ': hidden, they take no tap');
    assert.deepEqual(p.errors, []);
  });
}

test('TST-132 b (MSH-22, NFR-A11Y): sideways — the keyboard reaches every control in the order of its place and keeps them shown; the hub\'s sign leads to the hub', async () => {
  const p = await page({ width: 844, height: 390 }, { touch: true }); await p.goto(BASE); await p.waitForSelector('#main a'); await mushaf(p); await withAll(p); await idle(p);
  // from the last thing before them, Tab by Tab
  await p.evaluate(() => document.querySelector('#muHome').focus()); assert.equal(await cls(p, 'mt-idle'), false, 'a focus brings them back');
  const seen = [await p.evaluate(() => document.activeElement.id)];
  for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); seen.push(await p.evaluate(() => document.activeElement.id)); }
  assert.deepEqual(seen, ['muHome', 'muPrev', 'muFree', 'muNext', 'muPlay'], 'the right side from the top, then the left');
  assert.ok(await p.$eval('#muPlay', x => x.matches(':focus-visible') && parseFloat(getComputedStyle(x).outlineWidth) >= 2), 'the focus is drawn');
  await p.waitForTimeout(3400); assert.equal(await cls(p, 'mt-idle'), false, 'a control reached by the keyboard keeps them shown');
  // «←» by the keyboard turns the page; the chip says where the reader is
  await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelector('.mt-pg')?.dataset.p === '43');
  assert.equal(await p.textContent('#muInfo'), 'ص ٤٣–٤٤'); assert.equal(await p.evaluate(() => document.activeElement.id), 'muNext', 'the focus stays on the button');
  // the hub: a link, named as the header's link is (one name per thing, NFR-FEEL-09), not «→» (the page before, here)
  assert.deepEqual(await p.$eval('#muHome', x => [x.tagName, x.getAttribute('aria-label'), x.querySelector('use').getAttribute('href').split('#')[1], new URL(x.href).pathname]), ['A', 'خيركم من تعلّمه', 'i-home', '/']);
  assert.equal(await p.$eval('#homelink a', x => x.textContent.trim()), 'خيركم من تعلّمه');
  const at = await p.$eval('#muHome', x => { const b = x.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await tap(p, ...at); await p.waitForURL(BASE, { timeout: 5000 }); await p.waitForSelector('#main a');
  // «رجوع» from the hub is back on the faces he left
  await p.goBack(); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForTimeout(400);
  assert.deepEqual((await state(p)).pages, [43, 44]);
  assert.deepEqual(p.errors, []);
});

test('TST-132 c (MSH-22, NFR-FEEL-09): upright 390×844 — one strip of 45 px at the foot, in and out of «ملء الشاشة»; the 15 lines are above it; the same sign means the same thing sideways', async () => {
  const inset = { left: 0, right: 0, top: 47, bottom: 34 };
  const p = await page({ width: 390, height: 844 }, { touch: true, inset, noFs: true }); await mushaf(p); await withAll(p); await p.locator('.swh').click().catch(() => {});
  const SIGN = {};
  for (const full of [false, true]) {
    if (full) { await p.click('#muFull'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); await p.waitForTimeout(400); }
    const at = full ? '«ملء الشاشة»' : 'the ordinary page', cs = await controls(p), nav = await p.$eval('.mt-nav', x => { const b = x.getBoundingClientRect(); return { t: b.top, b: b.bottom, h: b.height, pos: getComputedStyle(x).position }; });
    assert.equal(await p.locator('#muFr, .mu-fr').count(), 0, at + ': no bar at the top');
    assert.deepEqual(cs.map(c => c.id), ['muPrev', 'muInfo', 'muFree', 'muPlay', 'muFull', 'muNext'], at + ': the controls, from the right');
    assert.ok(Math.abs(nav.h - (45 + inset.bottom)) < 0.6 && Math.abs(nav.b - 844) < 0.6, `${at}: the strip is 44 px, a hairline and the phone's foot margin (${nav.h}), at the foot`);
    assert.equal(nav.pos, full ? 'fixed' : 'sticky');
    for (const c of cs) {
      assert.ok(c.t >= nav.t - 0.5 && c.b <= 844 - inset.bottom + 0.5 && c.l >= -0.5 && c.r <= 390.5 && c.hit, `${at}: ${c.id} is in the strip, above the phone's foot margin`);
      if (c.id === 'muInfo') { assert.equal(c.text, 'ص ٤٢', at + ': the page is said by its number alone (owner 2026-12-27), whole'); assert.ok(await p.$eval('#muInfo', x => x.scrollHeight <= x.clientHeight + 1 && x.scrollWidth <= x.clientWidth + 1), at + ': and not cut'); continue; }
      assert.ok(c.w >= 43.9 && c.h >= 43.9, `${at}: ${c.id} is ${c.w}×${c.h}`);
      const name = c.id === 'muFull' ? (full ? 'صغّر العرض' : 'ملء الشاشة') : NAMES[c.id];
      assert.deepEqual([c.name, c.title, c.text, !!c.sign], [name, name, '', true], `${at}: ${c.id} is a sign with its name`);
      SIGN[c.id + (c.id === 'muFull' ? full : '')] = c.sign;
    }
    assert.deepEqual(cs.map(c => Math.round(c.r)), [...cs.map(c => Math.round(c.r))].sort((a, b) => b - a), at + ': in a row, the page before first (from the right)');
    if (full) {
      // (owner 2026-12-26: «و الزراير كبيرة و فوق و تحت») with the strip shown the page is whole above it: head, 15 lines, the frame's lower rule
      const b = await boxes(p); assert.equal(b.pgs.length, 1); assert.deepEqual(b.lines, [15]);
      assert.ok(b.rows.every(r => r.b <= nav.t + 0.5 && r.t >= inset.top - 0.5), `${at}: the 15 lines are above the strip (${Math.max(...b.rows.map(r => r.b))} ≤ ${nav.t})`);
      // (what the strip covers is the line under the frame — the page number «٤٢», which the strip itself says — and the frame's outer rule)
      assert.ok(b.fr[0].b <= nav.t + 0.5 && b.parts[0][0].t >= inset.top - 0.5, `${at}: the frame and the page's head are clear of the strip (${b.fr[0].b} ≤ ${nav.t})`);
      await idle(p); await p.waitForTimeout(400); const h = await boxes(p); assert.deepEqual([h.pgs, h.fr, h.qf], [b.pgs, b.fr, b.qf], at + ': the page does not move when the strip goes');
    }
  }
  assert.deepEqual([SIGN.muFullfalse, SIGN.muFulltrue, SIGN.muPrev, SIGN.muNext, SIGN.muFree], ['i-full', 'i-shrink', 'i-back', 'i-fwd', 'i-mic']);
  // sideways: the same controls carry the same signs and names
  await turn(p, 844, 390); const side = Object.fromEntries((await controls(p)).map(c => [c.id, c]));
  for (const id of ['muPrev', 'muNext', 'muFree', 'muPlay']) assert.deepEqual([side[id].sign, side[id].name], [id === 'muPlay' ? 'i-fwd' : SIGN[id], NAMES[id]], id + ': one sign, one name, in both layouts');
  assert.equal(await p.$eval('.mt-nav', x => [...x.children].filter(c => !c.hidden && c.offsetHeight).map(c => c.id).join(' ')), 'muHome muPrev muInfo muFree muNext muPlay');
  await turn(p, 390, 844);
  assert.equal(await p.$eval('.mt-nav', x => [...x.children].filter(c => !c.hidden && c.offsetHeight).map(c => c.id).join(' ')), 'muPrev muInfo muFree muPlay muFull muNext', 'upright again: the strip\'s order');
  assert.equal(await p.$eval('#muTaf', x => x.getAttribute('style') || ''), '', 'and nothing of the sideways sheet is left');
  assert.deepEqual(p.errors, []);
});

test('TST-132 d (MSH-22, NFR-FEEL-03): sideways with the phone\'s foot margin — the faces do not move when «التسميع الحر» or a sheet keeps the controls; the sheet stands between the two sides', async () => {
  const inset = { left: 47, right: 47, top: 0, bottom: 21 };
  const p = await page({ width: 844, height: 390 }, { touch: true, inset }); await mushaf(p); await withAll(p); await idle(p); await p.waitForTimeout(300);
  const b0 = await boxes(p);
  // «التسميع الحر» on (its class, as the page sets it): the controls stay, the strip is 0 px high and no room is written for it
  await p.evaluate(() => { document.body.classList.add('mu-free'); const s = document.querySelector('#muFrS'); s.textContent = 'أستمع… اقرأ من أي موضع.'; document.querySelector('#muFrM').hidden = false; }); await p.waitForTimeout(400);
  const b1 = await boxes(p); assert.deepEqual([b1.pgs, b1.fr, b1.qf, b1.top], [b0.pgs, b0.fr, b0.qf, 0], 'reciting: the faces are where they were');
  assert.deepEqual(await p.evaluate(() => [document.body.style.getPropertyValue('--nb'), document.body.style.getPropertyValue('--bb'), document.body.classList.contains('mt-idle')]), ['', '0px', false]);
  const cs = await controls(p); assert.deepEqual(cs.map(c => c.id), ['muHome', 'muPrev', 'muFrS', 'muFrM', 'muFree', 'muNext'], 'reciting: the page\'s chip and the reciter give way to the status and the meter');
  for (const c of cs) { b1.fr.forEach(f => assert.ok(!cut(c, f, 8.5), `reciting: ${c.id} is clear of the frames`)); assert.ok(c.l >= inset.left - 0.5 && c.r <= 844 - inset.right + 0.5 && c.b <= 390 - inset.bottom + 0.5, `reciting: ${c.id} is inside the margins`); for (const d of cs) if (d !== c) assert.ok(!cut(c, d), `reciting: ${c.id} and ${d.id} do not touch`); }
  await p.evaluate(() => { document.body.classList.remove('mu-free'); const s = document.querySelector('#muFrS'); s.textContent = ''; document.querySelector('#muFrM').hidden = true; }); await idle(p);
  // a verse tapped: its sheet is at the foot, between the sides, inside the foot margin; every control is beside it
  const w = await p.$eval('.mt-pg[data-p="42"] .mu-l:nth-child(4) .w:nth-child(2)', x => { const c = x.getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height / 2]; });
  await tap(p, ...w); await p.waitForSelector('#muTaf:not([hidden])'); await p.waitForTimeout(500);
  const t = await p.$eval('#muTaf', x => { const c = x.getBoundingClientRect(), s = getComputedStyle(x); return { l: c.left, r: c.right, t: c.top, b: c.bottom, pad: parseFloat(s.paddingBottom) }; });
  assert.ok(Math.abs(t.b - 390) < 1 && t.pad >= inset.bottom + 9, `the sheet stands on the screen's foot, its text above the foot margin (${JSON.stringify(t)})`);
  for (const c of await controls(p)) assert.ok(!cut(c, t) && c.hit, `the sheet open: ${c.id} is beside it and can be tapped`);
  assert.ok(t.r - t.l >= 300, `the sheet is wide enough to read (${t.r - t.l})`);
  const b2 = await boxes(p); assert.deepEqual([b2.pgs.map(g => [g.l, g.w, g.h]), b2.qf], [b0.pgs.map(g => [g.l, g.w, g.h]), b0.qf], 'the sheet open: the faces keep their size and place across (they scroll under it)');
  assert.deepEqual(p.errors, []);
});

test('TST-132 e (MSH-22): «متن تحفة الأطفال» — the strip of signs upright, the signs beside the pages sideways (MTN-13); it turns the page, enters and leaves «ملء الشاشة» as before', async () => {
  // upright, outside and in «ملء الشاشة»
  const p = await page({ width: 390, height: 844 }, { touch: true, noFs: true }); await p.goto(BASE + 'matn/'); await p.waitForSelector('.mt-b'); await p.waitForTimeout(400); await p.locator('.swh').click().catch(() => {});
  for (const full of [false, true]) {
    const at = full ? '390×844, «ملء الشاشة»' : '390×844';
    if (full) { await p.click('#mtFull'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); await p.waitForTimeout(300); }
    const cs = await controls(p), h = await p.$eval('.mt-nav', x => x.getBoundingClientRect().height);
    assert.deepEqual(cs.map(c => [c.id, c.name, c.sign, c.tag === 'SPAN' ? '' : c.text, c.fixed]), [['mtPrev', 'الصفحة السابقة', 'i-back', '', false], ['mtInfo', null, null, '', false], ['mtFull', full ? 'صغّر العرض' : 'ملء الشاشة', full ? 'i-shrink' : 'i-full', '', false], ['mtNext', 'الصفحة التالية', 'i-fwd', '', false]], `${at}: three signs with their names and the page in words — a strip`);
    assert.ok(Math.abs(h - 45) < 0.6, `${at}: the strip is 45 px (${h})`);
    for (const c of cs) if (c.tag !== 'SPAN') { assert.ok(c.w >= 43.9 && c.h >= 43.9, `${at}: ${c.id} is ${c.w}×${c.h}`); assert.equal(c.title, c.name); }
    assert.equal(cs[1].text, 'ص ١');
    // (owner 2026-12-27: «اه شيلها من التحفة») the number alone under each page; the side is in the page's name, for a screen reader
    assert.deepEqual(await p.$$eval('.mt-pg > :last-child', ls => ls.map(x => x.textContent.trim())), ['١', '٢'], at);
    assert.deepEqual(await p.$$eval('.mt-pg', ls => ls.map(x => x.getAttribute('aria-label'))), ['صفحة ١ – الوجه الأيمن', 'صفحة ٢ – الوجه الأيسر'], at);
  }
  // in «ملء الشاشة»: the page after and back by the signs, by a swipe's own keys, and out by the sign
  assert.deepEqual(await p.evaluate(() => [document.querySelector('#mtPrev').disabled, document.querySelector('#mtNext').disabled]), [true, false]);
  await p.click('#mtNext'); assert.equal(await p.textContent('#mtInfo'), 'ص ٢');
  await p.click('#mtPrev'); assert.equal(await p.textContent('#mtInfo'), 'ص ١');
  await idle(p); await p.waitForTimeout(400); assert.equal(await p.$eval('.mt-nav', x => getComputedStyle(x).opacity), '0');
  await p.keyboard.press('Tab'); assert.equal(await cls(p, 'mt-idle'), false, 'a key brings the strip back');
  await p.click('#mtFull'); await p.waitForFunction(() => !document.body.classList.contains('mt-imm') && !history.state?.imm);
  assert.equal(await p.getAttribute('#mtFull', 'aria-label'), 'ملء الشاشة');
  assert.deepEqual(p.errors, []);
  // sideways (MTN-13, TST-145): as «المصحف» — no strip, the signs beside the pages, no «ملء الشاشة»
  const side = await page({ width: 844, height: 390 }, { touch: true, noFs: true }); await side.goto(BASE + 'matn/'); await side.waitForSelector('.mt-b'); await side.waitForTimeout(400);
  const cs = await controls(side);
  assert.deepEqual(cs.map(c => [c.id, c.name, c.sign, c.tag === 'SPAN' ? '' : c.text, c.fixed]), [['mtHome', 'خيركم من تعلّمه', 'i-home', '', true], ['mtPrev', 'الصفحة السابقة', 'i-back', '', true], ['mtInfo', null, null, '', true], ['mtNext', 'الصفحة التالية', 'i-fwd', '', true]]);
  assert.equal(await side.$eval('.mt-nav', x => x.getBoundingClientRect().height), 0); assert.equal(cs[2].text, 'ص ١–٢');
  assert.deepEqual(await side.$$eval('.mt-pg > :last-child', ls => ls.map(x => x.textContent.trim())), ['١', '٢']);
  assert.deepEqual(await side.$$eval('.mt-pg', ls => ls.map(x => x.getAttribute('aria-label'))), ['صفحة ١ – الوجه الأيمن', 'صفحة ٢ – الوجه الأيسر']);
  await side.click('#mtNext'); assert.equal(await side.textContent('#mtInfo'), 'ص ٣–٤'); await side.click('#mtPrev'); assert.equal(await side.textContent('#mtInfo'), 'ص ١–٢');
  await idle(side); await side.waitForTimeout(400); assert.equal(await side.$eval('.mt-nav', x => getComputedStyle(x).opacity), '0');
  await side.keyboard.press('Tab'); assert.equal(await cls(side, 'mt-idle'), false, 'a key brings the signs back');
  assert.deepEqual(side.errors, []);
});

test('TST-132 f (MSH-21, MSH-22): the ordinary page upright is where the reader had scrolled it to after a turn sideways and back; a short wide window with a mouse, in «ملء الشاشة», has the signs beside the pages with «صغّر العرض» among them', async () => {
  const p = await page({ width: 390, height: 844 }, { touch: true, noFs: true }); await mushaf(p); await p.locator('.swh').click().catch(() => {});
  const max = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight); assert.ok(max >= 60, `the page scrolls upright (${max})`);
  const y = Math.min(max, 150); await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(250); assert.equal(await p.evaluate(() => scrollY), y);
  await turn(p, 844, 390); await idle(p); whole(await boxes(p), 'sideways', p.inset);
  await turn(p, 390, 844); assert.equal(await p.evaluate(() => scrollY), y, 'upright again: scrolled where he had it');
  await turn(p, 844, 390); await turn(p, 390, 844); assert.equal(await p.evaluate(() => scrollY), y, 'and after a second turn');
  assert.deepEqual(p.errors, []);
  // a mouse, 1280×480: «ملء الشاشة» is his choice; in it the controls are beside the pages, and the way out of it is one of them
  const q = await page({ width: 1280, height: 480 }, { noFs: true }); await mushaf(q); await withAll(q);
  assert.ok(await q.$eval('.mt-nav', x => x.getBoundingClientRect().height) >= 44, 'outside «ملء الشاشة»: the strip under the pages');
  assert.equal(await q.locator('#muHome').isVisible(), false, 'outside «ملء الشاشة» the header has the way to the hub');
  await q.click('#muFull'); await q.waitForFunction(() => document.body.classList.contains('mt-imm')); await q.waitForTimeout(300);
  const b = await boxes(q), cs = await controls(q);
  assert.deepEqual(cs.map(c => [c.id, c.fixed]), [['muHome', true], ['muFull', true], ['muPrev', true], ['muInfo', true], ['muFree', true], ['muNext', true], ['muPlay', true]]);
  assert.deepEqual([cs[1].name, cs[1].sign], ['صغّر العرض', 'i-shrink']);
  for (const c of cs) { b.fr.forEach(f => assert.ok(!cut(c, f, 9.5), `1280×480: ${c.id} is clear of the frames`)); assert.ok(c.hit && c.l >= 0 && c.r <= 1280 && c.t >= 0 && c.b <= 480); for (const d of cs) if (d !== c) assert.ok(!cut(c, d), `1280×480: ${c.id} and ${d.id} do not touch`); }
  await q.click('#muFull'); await q.waitForFunction(() => !document.body.classList.contains('mt-imm'));
  assert.equal(await q.$eval('.mt-nav', x => [...x.children].filter(c => !c.hidden && c.offsetHeight).map(c => c.id).join(' ')), 'muPrev muInfo muFree muPlay muFull muNext'); assert.equal(await q.getAttribute('#muFull', 'aria-label'), 'ملء الشاشة');
  assert.deepEqual(q.errors, []);
});

// ---------- TST-132 g–j: the reviewer's round of 2026-12-26 ----------
test('TST-132 g (MSH-22, NFR-A11Y): the keyboard\'s focus is kept when the controls change places — «ملء الشاشة» entered and left by the keyboard in a short wide window, and a window resized', async () => {
  const p = await page({ width: 1280, height: 480 }, { noFs: true }); await mushaf(p); await withAll(p);
  const at = () => p.evaluate(() => [document.activeElement?.id || document.activeElement?.tagName, document.activeElement?.matches?.(':focus-visible')]);
  // Tab to «ملء الشاشة», Enter: the controls go beside the pages (the button itself is moved in the document)
  await p.focus('#muPrev'); for (let i = 0; i < 6 && (await at())[0] !== 'muFull'; i++) await p.keyboard.press('Tab');
  assert.deepEqual(await at(), ['muFull', true]);
  await p.keyboard.press('Enter'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); await p.waitForTimeout(300);
  assert.equal((await controls(p))[0].fixed, true, 'the controls are beside the pages');
  assert.deepEqual(await at(), ['muFull', true], 'in «ملء الشاشة»: the focus is on the button that was pressed, and is drawn');
  assert.equal(await p.getAttribute('#muFull', 'aria-label'), 'صغّر العرض');
  await p.waitForTimeout(3400); assert.equal(await cls(p, 'mt-idle'), false, 'and the controls stay while the keyboard is on one');
  // Enter again: back in the strip, the focus still on it; Tab goes on from there in the strip's order
  await p.keyboard.press('Enter'); await p.waitForFunction(() => !document.body.classList.contains('mt-imm')); await p.waitForTimeout(300);
  assert.deepEqual(await at(), ['muFull', true], 'out of «ملء الشاشة»: the focus is where it was');
  await p.keyboard.press('Tab'); assert.equal((await at())[0], 'muNext', 'Tab goes on in the strip\'s order');
  // a resize that moves the controls (in «ملء الشاشة», 1280×480 → 1280×900 → 1280×480): the focused button keeps the focus
  await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.body.classList.contains('mt-imm')); await p.waitForTimeout(300);
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); const on = (await at())[0]; assert.ok(['muPrev', 'muFree', 'muNext', 'muPlay'].includes(on), on);
  for (const [W, H, fixed] of [[1280, 900, false], [1280, 480, true]]) {
    await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(500);
    assert.equal((await controls(p)).find(c => c.id === 'muNext').fixed, fixed, `${W}×${H}: the controls are ${fixed ? 'beside the pages' : 'a strip'}`);
    assert.deepEqual(await at(), [on, true], `${W}×${H}: the focus stays on ${on}`);
  }
  // a phone turned while a button has the focus
  const q = await page({ width: 390, height: 844 }, { touch: true, noFs: true }); await mushaf(q); await withAll(q); await q.locator('.swh').click().catch(() => {});
  await q.focus('#muNext'); await turn(q, 844, 390); assert.equal(await q.evaluate(() => document.activeElement.id), 'muNext', 'sideways: the focus is kept');
  await turn(q, 390, 844); assert.equal(await q.evaluate(() => document.activeElement.id), 'muNext', 'upright again: kept');
  assert.deepEqual([p.errors, q.errors], [[], []]);
});

test('TST-132 h (MSH-22, NFR-A11Y): the status line is in the page from the start — not `hidden`, empty, taking no room — so that what it says later is announced', async () => {
  for (const [W, H] of [[390, 844], [844, 390], [1280, 900]]) {
    const p = await page({ width: W, height: H }, { touch: W < 1000 }); await mushaf(p); await withAll(p);
    const s = await p.$eval('#muFrS', x => { const b = x.getBoundingClientRect(), c = getComputedStyle(x); return { role: x.getAttribute('role'), hidden: x.hidden, aria: x.getAttribute('aria-hidden'), display: c.display, vis: c.visibility, text: x.textContent, h: b.height, border: parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth), inNav: !!x.closest('.mt-nav') }; });
    assert.deepEqual([s.role, s.hidden, s.aria, s.display !== 'none', s.vis, s.text, s.inNav], ['status', false, null, true, 'visible', '', true], `${W}×${H}: in the page and in the accessibility tree, with nothing to say`);
    assert.deepEqual([s.h, s.border], [0, 0], `${W}×${H}: nothing of it is drawn`);
    // the strip is as high with it as without it, and the chip of the page is where it is without it
    const box = () => p.evaluate(() => { const r = x => { const b = document.querySelector(x).getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }; return [r('.mt-nav'), r('#muInfo'), r('#muPrev'), r('#muNext')]; });
    const a = await box(); await p.evaluate(() => { document.querySelector('#muFrS').style.display = 'none'; }); assert.deepEqual(await box(), a, `${W}×${H}: it takes no room`);
    // the accessibility tree has it as a status (Chromium's own tree)
    await p.evaluate(() => { document.querySelector('#muFrS').style.display = ''; });
    const { nodes } = await p.cdp.send('Accessibility.getFullAXTree'); assert.ok(nodes.some(n => n.role?.value === 'status' && !n.ignored), `${W}×${H}: a status in the accessibility tree`);
    assert.deepEqual(p.errors, []);
  }
});

test('TST-132 i (MSH-22): the words between the buttons are never cut — a marked verse with a long name on a phone of 320 px with every button, upright and sideways', async () => {
  // (verses at the end of their suras: the longest labels the page makes — a long name, three figures for the verse and the page)
  const META = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/meta.json'), 'utf8')), ar = n => String(n).replace(/\d/g, d => String.fromCharCode(0x660 + +d));
  const pgOf = (s, a) => { let p = 1; META.pages.forEach((x, i) => { if (x[0] < s || (x[0] === s && x[1] <= a)) p = i + 1; }); return p; };
  const longest = [...META.suras].sort((a, b) => b.name.length - a.name.length)[0];
  const cases = [[26, 227], [37, 182], [7, 206], [3, 200], [2, 286], [longest.n, longest.ayas]]; let shortened = 0;
  for (const [W, H] of [[320, 568], [360, 640], [390, 844], [568, 320]]) {
    const p = await page({ width: W, height: H }, { touch: true, noFs: true });
    for (const [s, a] of cases) {
      const pg = pgOf(s, a), name = META.suras[s - 1].name;
      await mushaf(p, pg); await withAll(p); await p.evaluate(() => document.querySelector('.swh')?.click()); await p.waitForTimeout(150);
      await p.evaluate(v => [...document.querySelectorAll(`.w[data-v="${v}"]`)].find(x => x.offsetParent).click(), s + ':' + a); await p.waitForSelector('#muTaf:not([hidden])');
      const i = await p.$eval('#muInfo', x => { const b = x.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(x); const t = r.getBoundingClientRect(); return { text: x.textContent, cutY: Math.max(0, x.scrollHeight - x.clientHeight - parseFloat(getComputedStyle(x).paddingBottom)), cutX: x.scrollWidth - x.clientWidth, in: t.left >= b.left - 0.5 && t.right <= b.right + 0.5, on: b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, w: b.width }; });
      const at = `${W}×${H}, ${s}:${a}`, whole = `${name} ${ar(a)} – ص ${ar(pg)}`, short = `${name} ${ar(a)}`;
      assert.ok([whole, short].includes(i.text), `${at}: «${i.text}» is the verse with its page, or the verse`);
      assert.ok(i.cutY <= 1 && i.cutX <= 1 && i.in && i.on, `${at}: «${i.text}» is whole in its place (${JSON.stringify(i)})`);
      // (said short only where the whole would not fit: the whole label put back is cut)
      if (i.text === short) { shortened++; assert.ok(await p.$eval('#muInfo', (x, t) => { const k = x.textContent; x.textContent = t; const cut = x.scrollHeight > x.clientHeight + 1 + parseFloat(getComputedStyle(x).paddingBottom); x.textContent = k; return cut; }, whole), `${at}: the whole label would have been cut`); }
      await p.keyboard.press('Escape');
    }
    // with no verse marked: the page in words, whole
    await p.waitForTimeout(100); const pg = pgOf(...cases.at(-1)), words = await p.$eval('#muInfo', x => [x.textContent, x.scrollHeight <= x.clientHeight + 1 + parseFloat(getComputedStyle(x).paddingBottom) && x.scrollWidth <= x.clientWidth + 1]);
    assert.ok(words[1], `${W}×${H}: the page in words («${words[0]}») is whole`);
    if (W > H) assert.match(words[0], new RegExp(`^ص .*${ar(pg)}`)); else assert.equal(words[0], `ص ${ar(pg)}`, `${W}×${H}: the page by its number alone`);
    assert.deepEqual(p.errors, []);
  }
  assert.ok(shortened > 0, 'the narrow phone met a label too long for its two lines (the case this test is for)');
});

// TST-133 (owner 2026-12-26 Cairo, his phone held sideways: 23:11 «يحتاج اليك دي مقسومة اتنين .. خليها ايكونات احسن بدل
// الكلام»; 23:13 «كمان الفراغ الكبير حوالين الصفحتين ده ممكن يقل ولا بلاش؟»; lines of his page crossed their frame):
// MSH-10 the plan's strength is a sign that cannot break; MSH-21 the frames have the height, both alike, and the type is
// fitted again when the page's font comes late, when another font arrives and when the view changes.
/** The plan of the pages shown: the right face weak, the left one in «القريب» (or the given entries). */
const seedPlan = async (p, entries) => {
  await p.goto(BASE + 'privacy/');
  await p.evaluate(async e => { const s = await import('/assets/js/core/store.js'), L = await import('/assets/js/core/hifz-logic.js'), T = L.today(), pages = {};
    for (const [n, t, st, ago = 0] of e) pages[n] = { t, S: st, D: 5, last: T - ago };
    await s.set('plan:hifz', { v: 1, pages, day: { d: T, k: {} }, at: Date.now() }); }, entries);
};
/** Every line's words are inside the line, and no line has more to scroll than its box (the rub' note, which hangs
 *  outside its line, is scrollable room of that line's own: its words are what is looked at). */
const fits = p => p.evaluate(() => Math.max(...[...document.querySelectorAll('.mu-l')].filter(x => x.offsetParent).flatMap(l => { const b = l.getBoundingClientRect(); return [l.querySelector('.mu-r') ? -1 : l.scrollWidth - l.clientWidth - 1, ...[...l.querySelectorAll('.w')].map(w => { const c = w.getBoundingClientRect(); return Math.max(b.left - c.left, c.right - b.right) - 0.5; })]; })));

for (const [W, H] of [[780, 330], [844, 390], [667, 375]]) {
  test(`TST-133 a (MSH-21, MSH-10): sideways ${W}×${H} with the phone's foot margin — both frames alike and at least four fifths of the view high, the line under each one line with its sign`, async () => {
    const inset = { left: 0, right: 0, top: 0, bottom: H === 330 ? 0 : 21 };
    const p = await page({ width: W, height: H }, { touch: true, inset });
    await seedPlan(p, [[41, 'far', 1, 30], [42, 'near', 1]]); await mushaf(p, 41); await idle(p); await p.waitForTimeout(300);
    const b = await boxes(p); whole(b, `${W}×${H}`, p.inset);
    assert.ok(Math.abs(b.fr[0].h - b.fr[1].h) < 0.5 && Math.abs(b.fr[0].t - b.fr[1].t) < 0.5, `the two frames are alike (${b.fr[0].h}, ${b.fr[1].h})`);
    const share = b.fr[0].h / (H - inset.bottom); assert.ok(share >= 0.8, `the frame has ${(share * 100).toFixed(0)} % of the view's height`);
    // the frame's outer rules (.5rem round it) stay clear of the head and of the line under it
    b.parts.forEach(([hd, fr, ft]) => assert.ok(fr.t - hd.b >= 9 && ft.t - fr.b >= 9, `the frame's rules are clear (${(fr.t - hd.b).toFixed(1)}, ${(ft.t - fr.b).toFixed(1)})`));
    const signs = await p.$$eval('.mt-pg > :last-child', ls => ls.map(x => { const s = x.querySelector('.mu-pl'), r = s.getBoundingClientRect(), t = document.createRange(); t.setStart(x, 0); t.setEnd(x.firstChild, x.firstChild.length); const a = t.getBoundingClientRect();
      return { h: x.getBoundingClientRect().height, text: s.textContent, role: s.getAttribute('role'), label: s.getAttribute('aria-label'), title: s.title, cls: s.className, side: r.width >= 11 && Math.abs(r.width - r.height) < 0.5, line: r.top < a.bottom && r.bottom > a.top }; }));
    assert.deepEqual(signs.map(s => [s.label, s.title, s.role, s.text, s.cls]), [['يحتاج إليك', 'يحتاج إليك', 'img', '', 'mu-pl hz-weak'], ['القريب', 'القريب', 'img', '', 'mu-pl hz-near']]);
    assert.ok(signs.every(s => s.side && s.line && s.h < 24), `one line each: ${JSON.stringify(signs)}`);
    // (owner 2026-12-27: «وجه ايمن و ايسر دي مش مهمه اوي») the number alone under each face; the side is in the face's name, for a screen reader
    assert.deepEqual(await p.$$eval('.mt-pg > :last-child', ls => ls.map(x => x.textContent.trim())), ['٤١', '٤٢']);
    const names = await p.$$eval('.mt-pg', ls => ls.map(x => x.getAttribute('aria-label')));
    assert.ok(names[0].includes('الوجه الأيمن') && names[1].includes('الوجه الأيسر'), `${names}`);
    assert.deepEqual(p.errors, []);
  });
}

test('TST-133 b (MSH-10, NFR-A11Y): the three levels — full, half, low: apart without their colours, and 3:1 against the paper, light and dark', async () => {
  for (const scheme of ['light', 'dark']) {
    const p = await page({ width: 390, height: 844 }, { touch: true }); await p.emulateMedia({ colorScheme: scheme });
    const look = [];
    for (const [s, ago, pg] of [[900, 0, 41], [10, 14, 43], [1, 30, 45]]) {
      await seedPlan(p, [[pg, 'far', s, ago]]); await mushaf(p, pg);
      look.push(await p.$eval('.mt-pg:not(.alt) .mu-pl', x => { const c = getComputedStyle(x), paper = getComputedStyle(x.closest('.mt-pg')), rgb = v => v.match(/\d+/g).slice(0, 3).map(Number), lum = v => rgb(v).map(n => n / 255).map(n => (n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)).reduce((a, n, i) => a + n * [0.2126, 0.7152, 0.0722][i], 0);
        const bg = paper.backgroundImage.match(/rgb\([^)]*\)/)[0], [hi, lo] = [lum(c.borderTopColor), lum(bg)].sort((a, b) => b - a);
        return { k: x.className.split('hz-')[1], fill: c.backgroundImage === 'none' ? 'full' : c.backgroundImage.match(/(\d+)%/)[1], ratio: (hi + 0.05) / (lo + 0.05) }; }));
    }
    assert.deepEqual(look.map(x => [x.k, x.fill]), [['strong', 'full'], ['mid', '50'], ['weak', '25']], scheme);
    assert.ok(look.every(x => x.ratio >= 3), `${scheme}: ${look.map(x => x.ratio.toFixed(2))}`);
    assert.deepEqual(p.errors, []);
  }
});

/** Three frames on: a fit that was asked for is made at the next one. */
const frames = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));

test('TST-133 c (MSH-21): a font that arrives after the fit, the faces\' box changed with no window resize, and a shorter view — no line passes its box (780×330, 390×844)', async () => {
  for (const [W, H] of [[780, 330], [390, 844]]) {
    const p = await page({ width: W, height: H }, { touch: true }); await mushaf(p, 41);
    assert.ok(await fits(p) <= 0, `${W}×${H}: as opened (${await fits(p)})`);
    // words wider than they were measured, as when a font arrives after the fit: the page is fitted again, once for the two events
    await p.evaluate(() => { for (const w of document.querySelectorAll('.mu-l .w')) w.style.paddingInline = '.3em'; });
    assert.ok(await fits(p) > 0, 'the change is one that overflows');
    await p.evaluate(() => { document.fonts.dispatchEvent(new Event('loadingdone')); document.fonts.dispatchEvent(new Event('loadingdone')); }); await frames(p);
    assert.ok(await fits(p) <= 0, `${W}×${H}: after another font (${await fits(p)})`);
    // the faces' box alone (no window resize, no font): the ResizeObserver is what sees it
    const before = await p.evaluate(() => { window.__rs = 0; addEventListener('resize', () => window.__rs++); // (a rule added through the style sheet itself: the site's policy refuses a <style> element)
      const s = [...document.styleSheets].find(x => x.href?.includes('app.css')); s.insertRule('.mt-sp.mu{padding-inline:30%!important}', s.cssRules.length);
      // (read at once, before the observer is told: how far the words pass their lines)
      return Math.max(...[...document.querySelectorAll('.mu-l')].filter(x => x.offsetParent).flatMap(l => { const b = l.getBoundingClientRect(); return [...l.querySelectorAll('.w')].map(w => { const c = w.getBoundingClientRect(); return Math.max(b.left - c.left, c.right - b.right); }); })); });
    await frames(p); await p.waitForTimeout(100);
    assert.ok(before > 1, `${W}×${H}: the narrower faces overflow until fitted (${before})`);
    assert.ok(await fits(p) <= 0, `${W}×${H}: after the faces' box changed (${await fits(p)})`);
    assert.equal(await p.evaluate(() => window.__rs), 0, 'no window resize');
    await p.setViewportSize({ width: W, height: H - 40 }); await p.waitForTimeout(400);
    assert.ok(await fits(p) <= 0, `${W}×${H - 40}: after the view shrank (${await fits(p)})`);
    assert.deepEqual(p.errors, []);
  }
});

// TST-134 (MSH-05; owner 2026-12-27 01:00 Cairo, on three boards of the rub' note: «خلاص خليها ا لو هتبقى شكلها مظبوط دايما»):
// the star, then the words in two lines, in the outer margin — and it is right on every page that has one
const RUBS = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/mushaf/index.json'), 'utf8')).rub;
const AR = x => String(x).replace(/\d/g, d => String.fromCharCode(0x660 + +d));
const QUARTER = ['', 'ربع', 'نصف', 'ثلاثة أرباع'];
/** The two visible lines and the spoken name of rub' r. */
const noteOf = r => { const h = Math.ceil(r / 4), q = (r - 1) % 4;
  return { lines: q ? [QUARTER[q], 'الحزب ' + AR(h)] : ['الحزب', AR(h)], name: `${q ? QUARTER[q] : 'أول'} الحزب ${AR(h)}` }; };
/** To page `pg` without loading again, then the measure of its note. */
async function measureNote(p, pg) {
  await p.evaluate(v => { const e = document.querySelector('#muPg'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, String(pg));
  await p.waitForSelector(`.mt-pg[data-p="${pg}"]:not(.alt) .mu-r`, { state: 'attached' }); await frames(p);
  return p.evaluate(pg => {
    const sec = document.querySelector(`.mt-pg[data-p="${pg}"]`), right = sec.classList.contains('r'), m = sec.querySelector('.mu-r'), c = m.getBoundingClientRect(), s = sec.getBoundingClientRect();
    const fb = sec.querySelector('.mu-ln').getBoundingClientRect(), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), bw = parseFloat(getComputedStyle(m).borderLeftWidth), rg = document.createRange();
    const ks = [...m.children].map(k => { rg.selectNodeContents(k); return { r: rg.getBoundingClientRect() }; }), outer = right ? fb.right + 0.5 * rem : fb.left - 0.5 * rem;
    return { right, star: m.children[0].textContent, lines: [...m.children].slice(1).map(k => k.textContent), name: m.title, label: sec.getAttribute('aria-label'),
      clear: right ? c.left - outer : outer - c.right, inPaper: right ? s.right - c.right : c.left - s.left, inScreen: Math.min(c.left, document.documentElement.clientWidth - c.right),
      spill: Math.max(...ks.map(k => Math.max(c.left + bw - k.r.left, k.r.right - c.right + bw))), one: ks.slice(1).every((k, i) => k.r.height < parseFloat(getComputedStyle(m.children[i + 1]).fontSize) * 2.4),
      off: Math.max(...ks.map(k => Math.abs((k.r.left + k.r.right - c.left - c.right) / 2))), order: ks.every((k, i) => !i || k.r.top + k.r.height / 2 > ks[i - 1].r.top + ks[i - 1].r.height / 2),
      word: Math.min(...[...sec.querySelectorAll('.w, .mu-h')].map(w => { const b = w.getBoundingClientRect(); return Math.max(b.left - c.right, c.left - b.right, b.top - c.bottom, c.top - b.bottom); })),
      font: Math.min(...[...m.children].map(k => parseFloat(getComputedStyle(k).fontSize))) };
  }, pg);
}
function rightNote(m, r, at) {
  const w = noteOf(r), say = `${at}: ${JSON.stringify(m)}`;
  assert.deepEqual([m.star, m.lines, m.name], ['۞', w.lines, w.name], say);
  assert.ok(m.label.endsWith(' – ' + w.name), `${at}: the page's name ends with the note's (${m.label})`);
  assert.ok(m.clear >= 1.5 && m.inPaper >= 0 && m.inScreen >= 0 && m.word >= 0, `${at}: in the outer margin, clear of the frame's rule, over no word — ${say}`);
  assert.ok(m.spill <= 0 && m.one && m.order && m.off <= 1 && m.font >= 7, `${at}: whole words, centred under the star, legible — ${say}`);
}
// every kind of note with the longest number, the start of a hizb, the first and the last line of a frame, both sides
const pick = f => RUBS.find(f), SOME = [...new Set([RUBS[0], pick(x => x[2] === 237), pick(x => x[2] === 238), pick(x => x[2] === 239), pick(x => x[2] === 240),
  pick(x => x[1] <= 1 && x[0] % 2), pick(x => x[1] <= 1 && !(x[0] % 2)), pick(x => x[1] >= 14), pick(x => x[2] % 4 === 0 && x[0] % 2), pick(x => x[2] % 4 === 0 && !(x[0] % 2))].filter(Boolean))];

test('TST-134 a (MSH-05): sideways 780×330 — every one of the 240 notes: two lines under the star, clear of the frame, in the paper, over no word', async () => {
  const p = await page({ width: 780, height: 330 }, { touch: true }); await mushaf(p, 1);
  assert.equal(RUBS.length, 240);
  for (const [pg, , r] of RUBS) rightNote(await measureNote(p, pg), r, `page ${pg}`);
  assert.deepEqual(p.errors, []);
});

for (const [W, H, touch] of [[568, 320, true], [667, 375, true], [844, 390, true], [390, 844, true], [320, 568, true], [820, 1180, true], [1440, 900, false], [1280, 480, false]]) {
  test(`TST-134 b (MSH-05): ${W}×${H} — the longest numbers, the start of a hizb, the top and foot of a frame, both sides, light and dark`, async () => {
    const p = await page({ width: W, height: H }, { touch }); await mushaf(p, 1);
    const sides = new Set();
    for (const [pg, , r] of SOME) { const m = await measureNote(p, pg); rightNote(m, r, `${W}×${H} page ${pg}`); sides.add(m.right); }
    assert.equal(sides.size, 2, 'a right-hand and a left-hand page');
    for (const colorScheme of ['light', 'dark']) {
      await p.emulateMedia({ colorScheme }); await frames(p);
      const ratio = await p.$eval('.mu-r', m => {
        const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const lum = col => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = col; cv.fillRect(0, 0, 1, 1); const v = [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
        const bg = lum(getComputedStyle(m).backgroundColor);
        return Math.min(...[...m.children].slice(1).map(k => { const f = lum(getComputedStyle(k).color); return (Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05); }));
      });
      assert.ok(ratio >= 4.5, `${colorScheme}: ${ratio.toFixed(2)}:1`);
    }
    assert.deepEqual(p.errors, []);
  });
}
