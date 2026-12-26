// TST-101 (NFR-FEEL §7.0, NFR-PERF-06; owner 2026-12-12: «اختبر كل خطوة في الصفحة و كل نقلة»): every control of
// «متن التحفة», «المصحف» and «المدى» is used in turn at phone width with 4× CPU throttling, and each action must
//   - answer within 200 ms (Event Timing: input to next paint, NFR-FEEL-02),
//   - move nothing that was on the screen (layout shift ≤ 0.01, NFR-FEEL-03) — except where the reader changes the
//     layout himself (full screen on/off) or opens a section that grows downwards below the finger,
//   - throw no error, and
//   - keep the reader's place across reload and offline (NFR-FEEL-04).
// «المصحف» gets a stand-in font (its page fonts are not in Git); «المدى» runs on the synthetic tones of
// tests/lib/media-fixture.mjs, so this runs everywhere. «التسميع الحر» has its own test (free.test.mjs).
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite, ROOT } from '../lib/media-fixture.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'); // KH_DIST: a scratch build
const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
const PAINT = process.env.CI ? 300 : 200, SHIFT = 0.01; // NFR-FEEL-02: INP ≤ 200; a shared CI runner gets a margin
let srvD, srvM, site, BASED, BASEM, browser; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srvD = createServer(DIST); await new Promise(r => srvD.listen(0, r)); BASED = `http://localhost:${srvD.address().port}/`;
  site = makeSite(); srvM = createServer(site.dir); await new Promise(r => srvM.listen(0, r)); BASEM = `http://localhost:${srvM.address().port}/`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srvD?.close(); srvM?.close(); site?.cleanup(); });

async function walker(base, { sw = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: sw ? 'allow' : 'block' }); open.add(ctx);
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__ev = []; window.__ls = [];
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (/click|pointer|key|change|input/.test(e.name)) window.__ev.push(e.duration); }).observe({ type: 'event', durationThreshold: 16, buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__ls.push(e.value); (window.__lsw ||= []).push(e.value.toFixed(3) + ' ' + e.sources.map(x => (x.node?.id || x.node?.className || x.node?.nodeName || '?') + '@' + Math.round(x.previousRect.y) + '→' + Math.round(x.currentRect.y)).join(',')); } }).observe({ type: 'layout-shift', buffered: true });
  });
  await p.goto(base);
  if (sw) await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 45000 });
  await p.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const log = [];
  /** one action; `grows`: a section opened below the finger may push what is under it (not a shift of what is read) */
  // `still`: what the reader pressed must stay under the finger (checked by its place on the screen, for a change above it
  // that the page corrects by scrolling)
  // `load`: a page opened or reloaded is held to NFR-PERF-01 (CLS ≤ 0.05); a tap to 0.01
  async function act(label, f, { check, grows = false, still, load = false } = {}) {
    await p.evaluate(() => { window.__ev = []; window.__ls = []; window.__lsw = []; });
    const y0 = still && await p.$eval(still, x => x.getBoundingClientRect().top);
    await f(); await p.waitForTimeout(600);
    if (still) { const y1 = await p.$eval(still, x => x.getBoundingClientRect().top); assert.ok(Math.abs(y1 - y0) <= 2, `${label}: what was pressed moved ${Math.round(y1 - y0)} px`); grows = true; }
    if (check) assert.equal(await check(), true, `${label}: check`);
    const m = await p.evaluate(() => ({ ev: Math.round(Math.max(0, ...window.__ev)), ls: window.__ls.reduce((a, x) => a + x, 0), w: (window.__lsw || []).join('; ') }));
    log.push(`${label}: ${m.ev} ms, shift ${m.ls.toFixed(3)}`);
    assert.ok(m.ev <= PAINT, `${label}: ${m.ev} ms from input to paint (≤ ${PAINT} at 4×)`);
    if (!grows) assert.ok(m.ls <= (load ? 0.05 : SHIFT), `${label}: layout shift ${m.ls.toFixed(3)} (${m.w})`);   // what moved, for a failure on CI
    assert.deepEqual(errs.splice(0), [], `${label}: errors`);
  }
  return { ctx, p, act, log };
}
const txt = (p, s) => p.$eval(s, x => x.textContent);
const val = (p, s) => p.$eval(s, x => x.value);

test('TST-101 a: «متن التحفة» — every control, no shift, fast, place kept across reload and offline', async () => {
  const { ctx, p, act } = await walker(BASED);
  await act('open', () => p.goto(BASED + 'matn/').then(() => p.waitForSelector('.mt-b')), { load: true });
  let info = await txt(p, '#mtInfo');
  const moved = async () => { const x = await txt(p, '#mtInfo'); const ok = x !== info; info = x; return ok; };
  for (let i = 0; i < 3; i++) await act('next ' + i, () => p.click('#mtNext'), { check: moved });
  for (let i = 0; i < 2; i++) await act('prev ' + i, () => p.click('#mtPrev'), { check: moved });
  await act('chapter', () => p.selectOption('#mtCh', '5'), { check: moved });
  await act('bayt → sharh', () => p.locator('.mt-pg:visible .mt-b').first().click(), { check: async () => !!(await p.$('#mtBox')), grows: true });
  await act('bayt again → closed', () => p.locator('.mt-pg:visible .mt-b[aria-pressed=true]').first().click(), { check: async () => !(await p.$('#mtBox')), grows: true });
  await act('full screen on', () => p.click('#mtFull'), { check: () => p.evaluate(() => document.body.classList.contains('mt-imm')), grows: true });
  await act('next in full screen', () => p.click('#mtNext'), { check: moved });
  await act('full screen off', () => p.click('#mtFull'), { grows: true });
  await act('key ←', () => p.keyboard.press('ArrowLeft'), { check: moved });
  await act('reload', () => p.reload().then(() => p.waitForSelector('.mt-b')), { load: true, check: async () => (await txt(p, '#mtInfo')) === info });
  await ctx.setOffline(true);
  await act('reload offline', () => p.reload().then(() => p.waitForSelector('.mt-b')), { load: true, check: async () => (await txt(p, '#mtInfo')) === info });
});

test('TST-101 b: «المصحف» — turns, sura/juz/page, tafsir sheet, full screen; a page from the link is left for the place reached', async () => {
  // no worker: the stand-in config and font must reach the page (CI has no page fonts); offline is walked in (a)
  const { p, act } = await walker(BASED, { sw: false });
  await act('open ?p=42', () => p.goto(BASED + 'mushaf/?p=42').then(() => p.waitForSelector('.mt-pg .w', { state: 'attached' })), { load: true });
  let pg = await val(p, '#muPg');
  const moved = async () => { await p.waitForFunction(o => document.querySelector('#muPg').value !== o, pg, { timeout: 3000 }).catch(() => {}); const x = await val(p, '#muPg'); const ok = x !== pg; pg = x; return ok; };
  for (let i = 0; i < 3; i++) await act('next ' + i, () => p.click('#muNext'), { check: moved });
  for (let i = 0; i < 2; i++) await act('prev ' + i, () => p.click('#muPrev'), { check: moved });
  await act('sura 3', () => p.selectOption('#muSu', '3'), { check: async () => (await val(p, '#muPg')) === '٥٠' });
  await act('juz 3', () => p.selectOption('#muJz', '3'), { check: async () => (await val(p, '#muPg')) === '٤٢' });
  await act('page 45', async () => { await p.fill('#muPg', '45'); await p.press('#muPg', 'Enter'); }, { check: async () => (await txt(p, '#muInfo')).includes('٤٥') });
  await act('verse → tafsir', () => p.locator('.mt-pg .w').filter({ visible: true }).nth(20).click(), { check: () => p.waitForSelector('#muTaf:not([hidden])', { timeout: 3000 }).then(() => true) });
  await p.waitForFunction(() => document.querySelector('#muTaf').textContent.trim().length > 40, null, { timeout: 5000 });
  await act('tafsir ✕', () => p.click('#muTafX'), { check: () => p.$eval('#muTaf', x => x.hidden) });
  assert.ok(await p.$eval('#app', x => parseFloat(getComputedStyle(x).paddingBlockEnd) < 100), 'the room made for the sheet goes with it');
  await act('verse, Escape', async () => { await p.locator('.mt-pg .w').filter({ visible: true }).nth(5).click(); await p.waitForTimeout(300); await p.keyboard.press('Escape'); }, { check: () => p.$eval('#muTaf', x => x.hidden) });
  await act('verse, then next closes it', async () => { await p.locator('.mt-pg .w').filter({ visible: true }).nth(5).click(); await p.waitForTimeout(300); await p.click('#muNext'); }, { check: () => p.$eval('#muTaf', x => x.hidden) });
  pg = await val(p, '#muPg');
  await act('full screen on', () => p.click('#muFull'), { grows: true });
  await act('next in full screen', () => p.click('#muNext'), { check: moved });
  // MSH-17 (owner 2026-12-21): the page takes the whole screen; the bars lie over it and fade when left alone, and a
  // tap beside the text brings them back without doing anything else
  const g = await p.evaluate(() => { const pg = [...document.querySelectorAll('.mt-pg')].find(x => x.offsetParent).getBoundingClientRect(); return [pg.top, pg.bottom, pg.height, innerHeight]; });
  assert.ok(g[0] >= -1 && g[1] <= g[3] + 1 && g[2] > g[3] * 0.85, `full screen: the page ${g[0]}–${g[1]} fills the screen (${g[3]})`);
  await p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 });
  assert.equal(await p.$eval('.mt-nav', x => getComputedStyle(x).pointerEvents), 'none', 'the bars are gone');
  const pg0 = await val(p, '#muPg');
  await p.mouse.click(5, 300); await p.waitForTimeout(200);
  assert.ok(!(await p.evaluate(() => document.body.classList.contains('mt-idle'))), 'a tap brings the bars back');
  assert.equal(await val(p, '#muPg'), pg0, 'and does nothing else');
  await act('full screen off', () => p.click('#muFull'), { grows: true });
  await act('key ←', () => p.keyboard.press('ArrowLeft'), { check: moved });
  assert.ok(!new URL(p.url()).searchParams.has('p'), 'the page from the link is dropped from the address');
  await act('reload', () => p.reload().then(() => p.waitForSelector('.mt-pg .w', { state: 'attached' })), { load: true, check: async () => (await val(p, '#muPg')) === pg });
});

test('TST-101 c: «المدى» — choosing, playing, سابق/تالي, seek, loop, speed, «الترديد», fine-tune, «وضع العرض»; settings kept', async () => {
  const { p, act } = await walker(BASEM, { sw: false });
  // RNG-44: the material comes from the hub's card
  await act('open', () => p.goto(BASEM + 'range/?m=tuhfa').then(() => p.waitForSelector('#rFrom option', { state: 'attached' })).then(() => p.waitForLoadState('networkidle')).then(() => p.waitForTimeout(500)), { load: true, check: async () => (await p.$eval('#rFrom', x => x.options.length)) > 0 });
  const units = await p.$$eval('#units [data-unit]:not([disabled])', x => x.map(y => y.dataset.unit));
  // a unit with a group («بالآية»: the sura) opens its select under the chips pressed (RNG-44 put them higher on the screen)
  for (const u of [...units.slice(1), units[0]]) await act('unit ' + u, () => p.click(`#units [data-unit="${u}"]`), { still: `#units [data-unit="${u}"]` });
  await act('from', () => p.selectOption('#rFrom', { index: 1 }));
  const nTo = await p.$eval('#rTo', x => x.options.length);
  await act('to', () => p.selectOption('#rTo', { index: Math.min(4, nTo - 1) }));
  await act('next stretch', () => p.click('#shNext'));
  await act('previous stretch', () => p.click('#shPrev'));
  await act('play', () => p.click('#pp'), { check: () => p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.currentTime > 0.1; }, null, { timeout: 8000 }).then(() => true) });
  let t = await txt(p, '#nowT');
  const changed = async () => { await p.waitForTimeout(300); const x = await txt(p, '#nowT'); const ok = x !== t; t = x; return ok; };
  for (let i = 0; i < 2; i++) await act('تالي ' + i, () => p.click('#nextV'), { check: changed });
  await act('سابق', () => p.click('#prevV'), { check: changed });
  await act('+5 s', () => p.click('#fwd5'));
  await act('−5 s', () => p.click('#back5'), { check: () => p.evaluate(() => !document.querySelector('audio').paused) });
  const lp = await p.$eval('#loop', x => x.getAttribute('aria-pressed'));
  await act('loop', () => p.click('#loop'), { check: async () => (await p.$eval('#loop', x => x.getAttribute('aria-pressed'))) !== lp });
  // RNG-46: the lists of the speed and of «الترديد» lie over the player: opening one moves nothing
  await act('speed menu', () => p.click('#speedBtn'));
  await act('speed 1.25', () => p.click('#speeds [data-rate="1.25"]'), { check: () => p.evaluate(() => document.querySelector('audio').playbackRate === 1.25) });
  // (paused: a turn of «الترديد» while it plays opens the «دورك» row — a change of its own, not of the tap)
  await act('pause', () => p.click('#pp'), { check: () => p.evaluate(() => document.querySelector('audio').paused) });
  await act('«الترديد» menu', () => p.click('#echoBtn'), { check: () => p.isVisible('#echoes') });
  await act('«الترديد» ×1', () => p.click('#echoes [data-echo="1"]'), { check: async () => (await p.getAttribute('#echoBtn', 'aria-label')).endsWith('مهلة بقدر المقطع') && (await p.isHidden('#echoes')) });
  await act('«الترديد» off', () => p.click('#echoBtn').then(() => p.click('#echoes [data-echo="0"]')), { check: () => p.evaluate(() => !document.querySelector('#echoBtn').hasAttribute('data-on')) });
  await act('play again', () => p.click('#pp'), { check: () => p.waitForFunction(() => !document.querySelector('audio').paused, null, { timeout: 8000 }).then(() => true) });
  await act('fine-tune', () => p.click('#tune > summary'), { grows: true });
  await act('fine-tune +', () => p.click('[data-tune="s"][data-d="1"]'), { still: '[data-tune="s"][data-d="1"]' });
  await act('fine-tune reset', () => p.click('#tuneReset'), { still: '#tuneReset' });
  await act('«وضع العرض»', () => p.click('#stageBtn'), { check: async () => !!(await p.$('[data-st="close"]')) });
  await act('stage: next', () => p.click('[data-st="next"]'));
  await act('stage: pause', () => p.click('[data-st="toggle"]'));
  await act('stage: Escape', () => p.keyboard.press('Escape'), { check: async () => !(await p.$('[data-st="close"]:visible')) });
  const keep = async () => JSON.stringify([await val(p, '#rFrom'), await val(p, '#rTo'), await p.$eval('[data-rate][aria-pressed=true]', x => x.dataset.rate), await p.$eval('#loop', x => x.getAttribute('aria-pressed'))]);
  const before = await keep();
  await act('reload', () => p.reload().then(() => p.waitForSelector('#rFrom option', { state: 'attached' })), { load: true, check: async () => (await keep()) === before });
});

test('TST-101 d, QZ-20: «قبل أن تبدأ» of «اختبار أي مدى» — a fold opens in place under the finger, fast at 4×, kept across reload', async () => {
  const { p, act, log } = await walker(BASED);
  const S_ = k => `#qs details[data-fold="${k}"] > summary`, isOpen = k => p.$eval(`#qs details[data-fold="${k}"]`, d => d.open);
  const ready = () => p.waitForFunction(() => document.querySelector('#qs details[data-fold]') && !document.querySelector('#qs [role="status"]'));
  // what is tapped is on the screen first (a click scrolls an element at the screen's edge into view, which `still` would count)
  const tap = async q => { await p.$eval(q, e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(100); };
  // the page's load too (tester 2026-12-23: it moved #qs by 0.054 at 390 × 844 — the lines under the picker and the row of
  // tabs now have their room before the span's text comes)
  await act('quiz page loaded', () => p.goto(BASED + 'quiz/?by=juz&from=30&to=30').then(() => p.waitForSelector('#tab-summary')), { load: true });
  assert.ok(+log.at(-1).split('shift ')[1] <= SHIFT, log.at(-1));
  await act('tab «قبل أن تبدأ»', () => p.click('#tab-summary').then(ready), { grows: true, check: async () => (await p.$$('#qs details[open]')).length === 0 });
  await tap(S_('s78')); await act('open a sura', () => p.click(S_('s78')), { still: S_('s78'), check: () => isOpen('s78') });
  await tap(S_('s78')); await act('close it', () => p.click(S_('s78')), { still: S_('s78'), check: async () => !(await isOpen('s78')) });
  await tap('#qs [data-folds]'); await act('open all', () => p.click('#qs [data-folds]'), { still: '#qs [data-folds]', check: async () => (await p.$$('#qs details:not([open])')).length === 0 });
  await tap('#qs [data-folds]'); await act('fold all', () => p.click('#qs [data-folds]'), { still: '#qs [data-folds]', check: async () => (await p.$$('#qs details[open]')).length === 0 });
  // tester 2026-12-23: a fold closed at the bottom of the page (which then grows shorter) stays under the finger
  await p.click('#qs [data-folds]'); await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(150);
  await act('close the last fold, at the bottom', () => p.click(S_('s114')), { still: S_('s114'), check: async () => !(await isOpen('s114')) });
  await act('open it again', () => p.click(S_('s114')), { still: S_('s114'), check: () => isOpen('s114') });
  // two levels: al-Baqarah's juz' 2, a section inside the sura
  await p.goto(BASED + 'quiz/?by=juz&from=2&to=2'); await ready(); await p.waitForTimeout(800);
  await tap(S_('s2')); await act('open the sura', () => p.click(S_('s2')), { still: S_('s2'), check: () => isOpen('s2') });
  await tap(S_('2:158')); await act('open a section', () => p.click(S_('2:158')), { still: S_('2:158'), check: () => isOpen('2:158') });
  await p.reload(); await ready();
  assert.ok((await isOpen('s2')) && (await isOpen('2:158')), 'kept across a reload');
  // QZ-20 (plan, step 3): a tap on a fold answers within 100 ms at 4× (the CI runner gets the page's margin)
  const ms = log.filter(l => /^(open a|close it|open the|open a section|open all|fold all)/.test(l)).map(l => +l.match(/: (\d+) ms/)[1]);
  assert.ok(ms.length === 6 && ms.every(x => x <= (process.env.CI ? PAINT : 100)), log.join('\n'));
});

test('REC-16: every page is cross-origin isolated (several cores for the speech model), also when served offline by the worker', async () => {
  const { ctx, p } = await walker(BASED);
  for (const u of ['', 'quiz/', 'mushaf/', 'range/']) {
    await p.goto(BASED + u); assert.equal(await p.evaluate(() => self.crossOriginIsolated), true, u + ' from the host');
  }
  assert.equal(await p.evaluate(() => typeof SharedArrayBuffer), 'function', 'shared memory, which the model needs for several cores');
  await ctx.setOffline(true);
  for (const u of ['', 'quiz/', 'mushaf/']) {
    await p.goto(BASED + u); assert.equal(await p.evaluate(() => self.crossOriginIsolated), true, u + ' from the worker, offline');
  }
});

test('REC-16: on a host that sends no headers (GitHub Pages), the worker isolates the pages it serves and the scripts of the speech worker', async () => {
  const bare = createServer(DIST, { bare: true }); await new Promise(r => bare.listen(0, r)); const B = `http://localhost:${bare.address().port}/`;
  try {
    const { p } = await walker(B);
    await p.goto(B + 'quiz/'); assert.equal(await p.evaluate(() => self.crossOriginIsolated), true, 'a page served by the worker');
    const h = await p.evaluate(async () => Object.fromEntries(await Promise.all(['assets/js/rec/worker.js', 'assets/asr/ort-wasm-simd-threaded.mjs'].map(async f => [f, (await fetch('../' + f)).headers.get('cross-origin-embedder-policy')]))));
    assert.deepEqual(Object.values(h), ['require-corp', 'require-corp'], JSON.stringify(h));
  } finally { bare.close(); }
});
