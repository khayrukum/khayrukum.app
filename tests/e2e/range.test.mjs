// TST-71: «مشغّل المدى» (RNG-*) and «وضع العرض» (STG-*) end to end, on a throw-away copy of site/ with audio ON
// and synthetic tones (tests/lib/media-fixture.mjs): no recitation file is needed, so this runs everywhere.
// The fixture gives every verse 3 s: part f1 = 1:1–7, basmala, 2:1–5; part f2 = 2:6–25.
// Verse texts are compared with the site's Tanzil-derived files; no Quran text is typed here.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite, ROOT, VERSE, LEAD, PAUSE, BAYT, WORDS_1_2 } from '../lib/media-fixture.mjs';
import { SR } from '../../site/assets/js/core/strings.range.ar.js';
import { joinPauses } from '../../site/assets/js/core/refs.js';
import { sourceOf, drawnAs } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const POEMS = JSON.parse(fs.readFileSync(new URL('../../site/data/poems.json', import.meta.url), 'utf8')).poems;   // MAT-08
let axeSource = null; try { axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* not installed */ }
const q = n => JSON.parse(fs.readFileSync(path.join(ROOT, `site/data/quran/00${n}.json`), 'utf8'));
const Q1 = q(1), Q2 = q(2);
const abyat = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/tuhfa/abyat.json'), 'utf8')).abyat;
const SR_ECHO = SR.echoOpts, SHORT = SR.echoShort;
let site, srv, BASE, browser; const open = new Set();

before(async () => {
  site = makeSite();
  srv = createServer(site.dir); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); site?.cleanup(); });

// RNG-46: «الترديد» is a chip in the player; its modes are in the list it opens
const pickEcho = async (p, v) => { if (await p.isHidden('#echoes')) await p.click('#echoBtn'); await p.click(`#echoes [data-echo="${v}"]`); };
async function page(opts = {}, { fullscreen = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(fs => {
    window.__plays = []; window.__csp = []; window.__wake = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__plays.push(window.event ? window.event.type : null); return play.apply(this, arguments); };
    if (!fs) { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; } // iPhone Safari: no element full screen
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake.push('on'); const l = new EventTarget(); l.release = async () => { window.__wake.push('off'); }; return l; } } });
  }, fullscreen);
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(200));
const au = (p, fn, arg) => p.evaluate(`(${fn})(document.querySelector('audio'), ${JSON.stringify(arg ?? null)})`);
const playing = p => p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.readyState >= 2; }, null, { timeout: 15000 });
const prefs = p => p.evaluate(() => new Promise(res => { const r = indexedDB.open('khayrukum'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('range:prefs'); g.onsuccess = () => { r.result.close(); res(g.result); }; }; }));
const start = i => LEAD + VERSE * i; // start of the i-th entry of a fixture part
// the fixture is a copy of site/: its Quran face is site/config.json's trial one (DEP-12)
const src = sourceOf(path.join(ROOT, 'site')), drawn = drawnAs(path.join(ROOT, 'site'));
const stageText = async p => src(await p.$$eval('#stText .w:not(.vnum):not([hidden])', w => w.map(x => x.textContent.replace(/\u00A0/g, '')).join(' ')));
const nowT = (p, re) => p.waitForFunction(s => new RegExp(s).test(document.querySelector('#nowT').textContent), re.source, { timeout: 15000 });

test('RNG-01/03/04: the hub links to the page; only covered units are offered; «من … إلى» stays ordered; the choice survives a reload', async () => {
  const { p } = await page();
  await p.goto(BASE); await settle(p);
  const card = p.locator('a.card[href$="range/?m=quran"]');
  assert.match(await card.innerText(), /الاستماع والتكرار/); assert.doesNotMatch(await card.innerText(), /قريبًا/);
  assert.equal(await p.locator('a.card[href$="listen/"]').count(), 0, 'one listening card (MAT-01)');
  await card.click(); await settle(p);
  assert.equal(await p.locator('h1').innerText(), 'الاستماع والتكرار');
  assert.match(await p.locator('#head').innerText(), /تلاوة الشيخ محمد صديق المنشاوي/);
  assert.deepEqual(await p.$$eval('#rFrom option', o => o.map(x => x.textContent)), ['ص ١ – الفاتحة ١', 'ص ٢ – البقرة ١', 'ص ٣ – البقرة ٦', 'ص ٤ – البقرة ١٧'], 'pages 1–4 are covered; page 5 (2:25–29) is not');
  assert.match(await p.textContent('#sum'), /^عدد الصفحات: ١ – المدة ٠:٢[٠١] – الفاتحة ١ ← الفاتحة ٧$/);
  await p.selectOption('#rFrom', '2');
  assert.equal(await p.inputValue('#rTo'), '2', 'choosing «من» after «إلى» moves «إلى» with it');
  await p.selectOption('#rTo', '3'); await p.selectOption('#rTo', '1');
  assert.equal(await p.inputValue('#rFrom'), '2', 'choosing «إلى» before «من» keeps «من»: a closed loop (RNG-16)');
  assert.match(await p.textContent('#sum'), /^عدد الصفحات: ٤ – .* – البقرة ٦ ← البقرة ٥ – ↻ يدور من آخر القائمة إلى أولها$/);
  await p.selectOption('#rTo', '3'); await p.selectOption('#rFrom', '1');
  assert.equal(await p.inputValue('#rTo'), '1', 'RNG-04 (owner 2026-12-05): a new «من» sets «إلى» to the same');
  await p.click('[data-unit="Q"]');
  assert.deepEqual(await p.$$eval('#rFrom option', o => o.map(x => x.textContent)), ['الربع ١ – الفاتحة ١']);
  await p.click('[data-unit="A"]');
  assert.deepEqual(await p.$$eval('#rGroup option', o => o.map(x => x.textContent)), ['الفاتحة', 'البقرة']);
  await p.selectOption('#rGroup', '2');
  assert.equal(await p.locator('#rFrom option').count(), 25, 'Al-Baqarah offers its 25 covered verses only');
  // RNG-04 (owner 2026-12-05): each verse is listed with its opening words, from the Tanzil text
  const q2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/002.json'), 'utf8')).ayat;
  await p.waitForFunction(() => /–/.test(document.querySelector('#rFrom option').textContent), null, { timeout: 5000 });
  const o1 = await p.textContent('#rFrom option >> nth=1'); const w = q2[1].split(' ').filter(t => !/^[\u06D6-\u06ED]+$/u.test(t)).slice(0, 4).join(' ').replace(/\u0671/g, '\u0627').replace(/[\u06D6-\u06ED\u0670\u0640]/g, '');
  assert.equal(o1, `آية ٢ – ${w}…`);
  await p.selectOption('#rFrom', '2'); await p.selectOption('#rTo', '4');
  assert.match(await p.textContent('#sum'), /^عدد الآيات: ٣ – المدة ٠:٠[٨٩] – البقرة ٣ ← البقرة ٥$/);
  await p.click('#speedBtn'); await p.click('[data-rate="1.5"]'); await p.click('#loop');
  await p.waitForTimeout(300);
  const saved = await prefs(p);
  assert.deepEqual([saved.m, saved.sel.minshawi.unit, saved.sel.minshawi.A, saved.rate, saved.loop], ['minshawi', 'A', { sura: 2, from: 3, to: 5 }, 1.5, false]); // MAT-04: the choice is kept per material
  await p.reload(); await settle(p);
  assert.equal(await p.getAttribute('[data-unit="A"]', 'aria-pressed'), 'true');
  assert.deepEqual([await p.inputValue('#rGroup'), await p.inputValue('#rFrom'), await p.inputValue('#rTo'), await p.textContent('#speedBtn'), await p.getAttribute('#loop', 'aria-pressed')], ['2', '2', '4', '١٫٥×', 'false']);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'no horizontal scroll at 390 px');
  assert.deepEqual(await p.evaluate(() => window.__csp), []); assert.deepEqual(p.errors, []);
});

test('RNG-15/16/18/19: by sura; a closed loop plays to the end of the list and round from its start; last ranges and «المدى التالي»', async () => {
  const { p } = await page();
  await p.goto(BASE + 'range/'); await settle(p);
  assert.equal(await p.locator('#recent').isHidden(), true, 'nothing played yet');
  // by sura: only Al-Fatiha is complete in the fixture
  await p.click('[data-unit="S"]');
  assert.deepEqual(await p.$$eval('#rFrom option', o => o.map(x => x.textContent)), ['سورة الفاتحة']);
  assert.match(await p.textContent('#sum'), /^عدد السور: ١ – .* – الفاتحة ١ ← الفاتحة ٧$/);
  assert.deepEqual([await p.isDisabled('#shPrev'), await p.isDisabled('#shNext')], [true, true]);
  // closed loop by page: page 4, then round to page 1
  await p.click('[data-unit="P"]');
  await p.selectOption('#rFrom', '3'); await p.selectOption('#rTo', '0');
  assert.match(await p.textContent('#sum'), /^عدد الصفحات: ٢ – .* – البقرة ١٧ ← الفاتحة ٧ – ↻ يدور من آخر القائمة إلى أولها$/);
  await p.click('#pp'); await playing(p); await nowT(p, /البقرة – آية ١٧/);
  assert.match(await au(p, a => a.currentSrc), /f2\./);
  await au(p, (a, t) => { a.currentTime = t; }, start(19) - 1.2); // just before the end of 2:24
  await nowT(p, /الفاتحة – آية ١/);
  assert.match(await au(p, a => a.currentSrc), /f1\./, 'after the last page comes the first');
  assert.deepEqual(await p.$$eval('#recentChips .chip', c => c.map(x => x.textContent + '|' + x.getAttribute('aria-pressed'))), ['ص ٤ ← ص ١|true']);
  // «المدى التالي»: the same length, just after; and it is remembered because it is playing
  await p.selectOption('#rFrom', '0'); await p.selectOption('#rTo', '1');
  assert.deepEqual([await p.isDisabled('#shPrev'), await p.isDisabled('#shNext')], [true, false]);
  await p.click('#shNext');
  assert.deepEqual([await p.inputValue('#rFrom'), await p.inputValue('#rTo')], ['2', '3']);
  assert.equal(await p.isDisabled('#shNext'), true, 'the end of the covered pages');
  await playing(p); await nowT(p, /البقرة – آية ٦/);
  const chips = () => p.$$eval('#recentChips .chip', c => c.map(x => x.textContent));
  // a range chosen during playback is remembered once it has played for a moment; the steps of choosing are not
  await p.waitForFunction(() => document.querySelectorAll('#recentChips .chip').length === 2, null, { timeout: 8000 });
  assert.deepEqual(await chips(), ['ص ٣ ← ص ٤', 'ص ٤ ← ص ١']);
  await p.click('#pp'); await p.waitForFunction(() => document.querySelector('audio').paused);
  // a chip selects its range and plays it; the list survives a reload
  await p.click('#recentChips .chip:nth-child(2)'); await playing(p); await nowT(p, /البقرة – آية ١٧/);
  assert.deepEqual([await p.inputValue('#rFrom'), await p.inputValue('#rTo')], ['3', '0']);
  assert.deepEqual(await chips(), ['ص ٤ ← ص ١', 'ص ٣ ← ص ٤']);
  await p.click('#pp'); await p.waitForTimeout(400);
  await p.reload(); await settle(p);
  assert.deepEqual(await chips(), ['ص ٤ ← ص ١', 'ص ٣ ← ص ٤']);
  assert.deepEqual([await p.inputValue('#rFrom'), await p.inputValue('#rTo')], ['3', '0'], 'the loop is restored as it was');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'no horizontal scroll at 390 px');
  assert.deepEqual(p.errors, []);
});

test('RNG-05…08: a range plays as clips cut inside the pauses, crosses to the next part file, loops, and stops at the end without «كرّر»; one media element; play() inside the tap (AUD-03/05/35)', async () => {
  const { p } = await page();
  await p.goto(BASE + 'range/'); await settle(p);
  await p.selectOption('#rFrom', '1'); await p.selectOption('#rTo', '2'); // pages 2–3: 2:1–5 in f1, 2:6–16 in f2
  await p.click('#pp'); await playing(p);
  assert.equal((await p.evaluate(() => window.__plays))[0], 'click');
  assert.match(await au(p, a => a.currentSrc), /audio\/minshawi\/f1\.wav$/);
  const t0 = await au(p, a => a.currentTime);
  assert.ok(t0 >= start(7) - 0.31 && t0 < start(7) + 1.5, `starts 0.3 s before the basmala of Al-Baqarah (${t0})`);
  await nowT(p, /^يُقرأ الآن: بسملة سورة البقرة$/);
  await au(p, (a, t) => { a.currentTime = t; }, start(9) + 0.2);
  await nowT(p, /^يُقرأ الآن: سورة البقرة – آية ٢$/);
  assert.equal(await p.textContent('#nowS'), 'ص ٢ – يتكرر');
  assert.equal(await p.getAttribute('#pp', 'data-s'), 'pause'); // VIS-07: an icon, not a text glyph
  // near the end of the last verse in f1 → the next clip is in the other file, at 2:6 (its isti'adha skipped)
  await au(p, (a, t) => { a.currentTime = t; }, start(13) - 1.2);
  await p.waitForFunction(() => /f2\.wav$/.test(document.querySelector('audio').currentSrc), null, { timeout: 15000 }); await playing(p);
  const t1 = await au(p, a => a.currentTime);
  assert.ok(t1 >= start(0) - 0.31 && t1 < start(0) + 1.5, `the second clip starts just before 2:6 (${t1})`);
  await nowT(p, /آية ٦$/);
  assert.equal(await p.textContent('#nowS'), 'ص ٣ – يتكرر');
  const cur = await p.getAttribute('#seek', 'aria-valuenow'), max = await p.getAttribute('#seek', 'aria-valuemax');
  assert.ok(+cur >= 15 && +cur <= 18 && +max >= 48 && +max <= 50, `the bar shows the place in the whole range (${cur} of ${max})`);
  // the end of the range wraps to its start (loop is on by default)
  await au(p, (a, t) => { a.currentTime = t; }, start(11) - 1.3);
  await p.waitForFunction(() => /f1\.wav$/.test(document.querySelector('audio').currentSrc), null, { timeout: 15000 }); await playing(p);
  await nowT(p, /بسملة سورة البقرة$/);
  assert.equal(await p.locator('audio, video').count(), 1);
  // the clip ends on time: never more than 0.15 s past its end before the jump (precise stop)
  const over = await p.evaluate(async end => { const a = document.querySelector('audio'); a.currentTime = end - 1.2; let max = 0; const t0 = performance.now(); while (performance.now() - t0 < 2500 && /f1\.wav$/.test(a.currentSrc)) { max = Math.max(max, a.currentTime); await new Promise(r => setTimeout(r, 10)); } return max - end; }, start(13) - PAUSE); // f1 has nothing after 2:5: the clip ends where the recitation ends
  assert.ok(over < 0.15, `overshoot past the end of the clip: ${over.toFixed(3)} s`);
  // without «كرّر» the range stops at its end and offers ▶ again (no dead end)
  await playing(p); await p.click('#loop');
  await au(p, (a, t) => { a.currentTime = t; }, start(11) - 1.2);
  await p.waitForFunction(() => document.querySelector('audio').paused && document.querySelector('#pp').dataset.s === 'play', null, { timeout: 15000 });
  assert.equal(await p.textContent('#nowT'), 'اضغط زر التشغيل ليبدأ المدى');
  await p.click('#pp'); await playing(p);
  await nowT(p, /بسملة سورة البقرة$/);
  // seek across files with the keyboard and the ±5 buttons; previous / next verse
  await p.click('#pp');
  await p.focus('#seek'); await p.keyboard.press('End'); await p.waitForTimeout(400);
  assert.match(await au(p, a => a.currentSrc), /f2\.wav$/); assert.equal(await au(p, a => a.paused), true, 'seeking while paused stays paused');
  await p.keyboard.press('Home'); await p.waitForTimeout(400);
  assert.match(await au(p, a => a.currentSrc), /f1\.wav$/);
  await p.click('#nextV'); await p.click('#nextV'); await p.waitForTimeout(300);
  assert.match(await p.textContent('#nowT'), /^متوقف عند: سورة البقرة – آية ٢$/);
  await p.click('#prevV'); await p.waitForTimeout(300);
  assert.match(await p.textContent('#nowT'), /آية ١$/);
  assert.deepEqual(await p.evaluate(() => window.__csp), []); assert.deepEqual(p.errors, []);
});

test('RNG-09/10: ±1 s fine-tune is saved on the device and moves the range; the place in the range is resumed after a reload', async () => {
  const { p } = await page();
  await p.goto(BASE + 'range/'); await settle(p);
  await p.selectOption('#rFrom', '2'); await p.selectOption('#rTo', '2'); // page 3 = 2:6–16, starts at entry 0 of f2
  await p.click('#tune > summary');
  assert.equal(await p.textContent('#tv-s'), 'كما هي'); assert.equal(await p.isDisabled('#tuneReset'), true);
  await p.click('[data-tune="s"][data-d="-1"]'); await p.click('[data-tune="e"][data-d="1"]'); await p.click('[data-tune="e"][data-d="1"]');
  assert.equal(await p.textContent('#tv-s'), '−١ ث'); assert.equal(await p.textContent('#tv-e'), '+٢ ث');
  await p.waitForTimeout(300);
  assert.deepEqual((await prefs(p)).tune, { 'f2/2:6/s': -1, 'f2/2:17/e': 2 });
  await p.click('#pp'); await playing(p);
  const t0 = await au(p, a => a.currentTime);
  assert.ok(t0 < start(0) - 0.31 && t0 >= 0, `the range now starts a second earlier (${t0})`);
  await p.click('#pp'); await p.focus('#seek'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400);
  const at = +(await p.getAttribute('#seek', 'aria-valuenow'));
  await p.waitForTimeout(300);
  await p.reload(); await settle(p);
  assert.equal(await p.textContent('#tv-s'), '−١ ث');
  assert.ok(Math.abs(+(await p.getAttribute('#seek', 'aria-valuenow')) - at) <= 1, 'the bar shows where the reader stopped');
  assert.match(await p.textContent('#nowT'), /^متوقف عند: سورة البقرة – آية [٨٩]$/);
  await p.click('#pp'); await playing(p);
  assert.ok((await au(p, a => a.currentTime)) > start(2) - 2, 'playback resumes there, not at the start');
  await p.click('#pp'); await p.click('#tune > summary'); await p.click('#tuneReset');
  assert.equal(await p.textContent('#tv-e'), 'كما هي');
  assert.deepEqual(p.errors, []);
});

test('STG (Quran): opens over the page, shows the verse being recited from the site\'s text, follows the audio and the phrase, controls fade and return, Escape / back close it and return to the same place', async () => {
  const { p } = await page();
  await p.goto(BASE + 'range/'); await settle(p);
  await p.evaluate(() => window.scrollTo(0, 180)); const y0 = await p.evaluate(() => scrollY);
  await p.click('#stageBtn');
  const st = p.locator('#stage');
  assert.deepEqual([await st.getAttribute('role'), await st.getAttribute('aria-modal'), await st.getAttribute('aria-label')], ['dialog', 'true', 'وضع العرض']);
  const box = await st.boundingBox();
  assert.deepEqual([box.x, box.y, box.width, box.height], [0, 0, 390, 844], 'CSS full-viewport fallback when the browser has no element full screen');
  assert.equal(await p.evaluate(() => document.getElementById('app').inert), true);
  // idle: the first verse of the range, ready to play
  assert.equal(await stageText(p), Q1.ayat[0]);
  assert.equal(await p.textContent('#stCtx'), 'سورة الفاتحة'); assert.equal(await p.textContent('#stNum'), 'آية ١ – ص ١');
  assert.equal(await p.textContent('#stText .vnum'), '﴿١﴾');
  await p.click('[data-st="toggle"]'); await playing(p);
  assert.equal((await p.evaluate(() => window.__plays))[0], 'click');
  await p.waitForFunction(() => window.__wake.includes('on'), null, { timeout: 5000 });
  // follows the time: verse 5, first phrase then second phrase
  await au(p, (a, t) => { a.currentTime = t; }, start(4) + 0.1);
  await p.waitForFunction(() => document.querySelector('#stNum').textContent === 'آية ٥ – ص ١', null, { timeout: 5000 });
  assert.equal(await stageText(p), Q1.ayat[4]);
  const words = drawn(Q1.ayat[4]).split(' ');
  // STG-32: one word is marked, the one being heard: the first word of the first phrase, then a word of the second phrase, then its last word
  const half = Math.floor(words.length / 2); const onW = () => p.$$eval('#stText .w.on', w => w.map(x => x.textContent));
  assert.deepEqual(await onW(), [words[0]], 'the first word at the start of the verse');
  await au(p, (a, t) => { a.currentTime = t; }, start(4) + VERSE / 2 + 0.05);
  await p.waitForFunction(w => { const on = [...document.querySelectorAll('#stText .w.on')]; return on.length === 1 && on[0].textContent === w; }, words[half], { timeout: 5000 });
  await au(p, (a, t) => { a.currentTime = t; }, start(4) + VERSE - PAUSE - 0.05);
  await p.waitForFunction(w => { const on = [...document.querySelectorAll('#stText .w.on')]; return on.length === 1 && on[0].textContent === w; }, words[words.length - 1], { timeout: 5000 });
  // the text fits: no clipping, no scrolling, large type
  const fit = await p.evaluate(() => { const b = document.querySelector('#stBody'), t = document.querySelector('#stText'); return { ok: t.scrollHeight <= b.clientHeight + 1 && t.scrollWidth <= b.clientWidth + 1, px: parseFloat(getComputedStyle(t).fontSize), family: getComputedStyle(t).fontFamily }; });
  assert.ok(fit.ok && fit.px >= 40, `fits at ${fit.px}px`); assert.match(fit.family, drawn('\u0652') === '\u06E1' ? /^"KFGQPC Hafs"/ : /^"Amiri Quran"/);
  // NFR-TYP-07: the font's own line (2.45 em), so that marks never fall among the letters of the line above
  assert.ok(await p.evaluate(() => { const c = getComputedStyle(document.querySelector('#stText')); return parseFloat(c.lineHeight) / parseFloat(c.fontSize) >= 2.44; }), 'Quran line height');
  // next / previous verse; the basmala comes from the site's data
  await p.click('[data-st="next"]'); await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٦'), null, { timeout: 5000 });
  await p.keyboard.press('ArrowRight'); await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٥'), null, { timeout: 5000 });
  await p.keyboard.press('ArrowLeft'); await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٦'), null, { timeout: 5000 });
  // controls fade while playing and return on a tap; a faded control is not clickable
  await p.waitForFunction(() => document.querySelector('#stage').classList.contains('idle'), null, { timeout: 6000 });
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.st-ctl')).pointerEvents), 'none');
  assert.equal(await p.textContent('#stCtx'), 'سورة الفاتحة', 'the context stays');
  await p.mouse.click(195, 400);
  assert.equal(await st.evaluate(e => e.classList.contains('idle')), false);
  assert.equal(await au(p, a => a.paused), false, 'the tap that brings the controls back does not pause');
  // loop indicator and play/pause
  assert.equal(await p.getAttribute('[data-st="loop"]', 'aria-pressed'), 'true');
  await p.click('[data-st="loop"]'); assert.equal(await p.getAttribute('[data-st="loop"]', 'aria-pressed'), 'false'); await p.click('[data-st="loop"]');
  await p.focus('#stage'); await p.keyboard.press(' '); await p.waitForFunction(() => document.querySelector('audio').paused);
  await p.waitForFunction(() => document.querySelector('[data-st="toggle"]').textContent === '▶', null, { timeout: 5000 });
  await p.waitForFunction(() => window.__wake.includes('off'), null, { timeout: 5000 });
  if (axeSource) {
    await p.waitForFunction(() => getComputedStyle(document.querySelector('#stText')).opacity === '1', null, { timeout: 5000 }); // a verse that has just changed is still fading in
    await p.evaluate(axeSource);
    const v = await p.evaluate(async () => (await window.axe.run(document.getElementById('stage'), { resultTypes: ['violations'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ' ' + x.nodes[0].target));
    assert.deepEqual(v, [], 'axe: no serious violations in the view');
  }
  const small = await p.$$eval('#stage button', b => b.map(x => x.getBoundingClientRect()).filter(r => r.width > 0 && (r.width < 44 || r.height < 44)).length);
  assert.equal(small, 0, 'targets ≥ 44 px');
  // Escape closes; focus and scroll position are where they were
  const shown = (await p.textContent('#stNum')).split(' – ')[0]; // «آية N» (it kept playing while the controls faded)
  await p.keyboard.press('Escape'); await p.waitForSelector('#stage', { state: 'detached' });
  assert.deepEqual([await p.evaluate(() => document.activeElement.id), await p.evaluate(() => scrollY), await p.evaluate(() => document.getElementById('app').inert)], ['stageBtn', y0, false]);
  assert.equal(await p.textContent('#nowT'), 'متوقف عند: سورة الفاتحة – ' + shown, 'the page shows the same place');
  // the browser's back button closes it too, and stays on the page
  await p.click('#stageBtn'); await p.waitForSelector('#stage');
  await p.goBack(); await p.waitForSelector('#stage', { state: 'detached' });
  assert.match(p.url(), /\/range\/$/);
  assert.deepEqual(await p.evaluate(() => window.__csp), []); assert.deepEqual(p.errors, []);
});

test('STG-27/29: landscape and small screens — a verse too long for one screen is shown whole, never below the Quran minimum size, scrolls and keeps the phrase being recited in view; a pause mark stays with its word; real full screen where the browser has it', async () => {
  const { p } = await page({ viewport: { width: 360, height: 250 } }, { fullscreen: true }); // small enough that 2:25 needs more than one screen
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('[data-unit="A"]'); await p.selectOption('#rGroup', '2'); await p.selectOption('#rFrom', '24'); // 2:25
  await p.click('#stageBtn'); await p.waitForSelector('#stText.in');
  await p.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 }).catch(() => {});
  const fs1 = await p.evaluate(() => document.fullscreenElement?.id || null);
  const state = () => p.evaluate(() => {
    const b = document.querySelector('#stBody'), t = document.querySelector('#stText'), br = b.getBoundingClientRect();
    const on = [...t.querySelectorAll('.w.on')].map(x => x.getBoundingClientRect());
    return { scroll: b.classList.contains('scroll'), wide: t.scrollWidth <= b.clientWidth + 1, over: b.scrollHeight > b.clientHeight, top: b.scrollTop, px: parseFloat(getComputedStyle(t).fontSize),
      shown: [...t.querySelectorAll('.w:not(.vnum)')].map(x => x.textContent.replace(/\u00A0/g, '')), on: on.length, onIn: on.length > 0 && on[0].top >= br.top - 1 && on[0].top < br.bottom,
      loose: /(^|[ \u00A0])[\u06D6-\u06DC]/.test(t.textContent), marks: (t.textContent.match(/[\u06D6-\u06DC]/g) || []).length };
  });
  const a = await state();
  assert.ok(a.scroll && a.over && a.wide, 'the verse scrolls, nothing is cut sideways'); assert.ok(a.px >= 22 - 0.01, `Quran type stays ≥ 1.375 rem (${a.px}px)`);
  assert.equal(a.top, 0, 'it opens at the start of the verse');
  assert.equal(src(a.shown.join(' ')), joinPauses(Q2.ayat[24]), 'the whole verse is there');
  assert.ok(a.marks > 0 && !a.loose, 'DATA-68: every pause mark is part of its word, so it cannot leave it');
  // the second half of the verse comes into view once the recitation gets there
  await p.click('[data-st="toggle"]'); await playing(p);
  await au(p, (x, t) => { x.currentTime = t; }, start(19) + VERSE / 2 + 0.2);
  await p.waitForFunction(() => document.querySelector('#stBody').scrollTop > 20, null, { timeout: 5000 });
  await p.waitForTimeout(700);
  const b = await state();
  assert.ok(b.on > 0 && b.onIn, 'the phrase being recited is on the screen');
  if (fs1) { // real full screen: leaving it (the browser's Esc) closes the view
    assert.equal(fs1, 'stage');
    await p.evaluate(() => document.exitFullscreen()); await p.waitForSelector('#stage', { state: 'detached' });
  } else { await p.keyboard.press('Escape'); await p.waitForSelector('#stage', { state: 'detached' }); }
  assert.deepEqual(p.errors, []);
});

test('STG-25/26/28, RNG-20: a tap hides the controls at once (also when paused); a sideways swipe moves to the next / previous verse; «تسميع» blurs what has not been recited yet and is remembered; the player comes into view after «إلى»', async () => {
  const { p } = await page({ viewport: { width: 390, height: 600 } });
  await p.goto(BASE + 'range/'); await settle(p);
  // RNG-20
  await p.evaluate(() => window.scrollTo(0, 0));
  const vis = () => p.evaluate(() => { const r = document.querySelector('#pp').parentElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  if (!(await vis())) { await p.selectOption('#rTo', { index: 1 }); await p.waitForFunction(() => { const r = document.querySelector('#pp').parentElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, null, { timeout: 5000 }); await p.selectOption('#rTo', { index: 0 }); }
  await p.click('#stageBtn'); await p.waitForSelector('#stText.in');
  const st = p.locator('#stage'); const idle = () => st.evaluate(e => e.classList.contains('idle'));
  // STG-25: paused — a tap hides, a tap shows
  assert.equal(await idle(), false);
  await p.mouse.click(195, 300); assert.equal(await idle(), true, 'hidden at once while paused');
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.st-ctl')).pointerEvents), 'none');
  await p.mouse.click(195, 300); assert.equal(await idle(), false);
  // STG-26: swipe to the right = next verse, to the left = previous
  const swipe = async (x0, x1) => { await p.mouse.move(x0, 300); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, 302, { steps: 3 }); await p.mouse.move(x1, 304, { steps: 3 }); await p.mouse.up(); };
  await swipe(120, 280); await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٢'), null, { timeout: 5000 });
  assert.equal(await idle(), false, 'a swipe is not a tap');
  await swipe(280, 120); await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ١'), null, { timeout: 5000 });
  // STG-28: «تسميع»
  const memo = p.locator('[data-st="memo"]');
  assert.deepEqual([await memo.innerText(), await memo.getAttribute('aria-pressed')], ['تسميع', 'false']);
  assert.equal(await p.locator('#stText .w.hid').count(), 0);
  await p.waitForTimeout(400);   // the stage ignores a click for 350 ms after a swipe (core/stage.js); the test used to race it
  await memo.click(); assert.equal(await memo.getAttribute('aria-pressed'), 'true');
  const total = await p.locator('#stText .w:not(.vnum)').count();
  assert.equal(await p.locator('#stText .w.hid').count(), total, 'the whole verse is blurred before it is recited');
  await p.waitForTimeout(350); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#stText .w.hid')).color), 'rgba(0, 0, 0, 0)');
  await p.click('[data-st="toggle"]'); await playing(p);
  await au(p, (a, t) => { a.currentTime = t; }, start(4) + VERSE / 2 + 0.2); // verse 5, second phrase
  await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٥') && document.querySelectorAll('#stText .w.on').length > 0 && document.querySelectorAll('#stText .w:not(.hid):not(.vnum)').length > 0, null, { timeout: 5000 });
  const words = drawn(Q1.ayat[4]).split(' ');
  assert.deepEqual(await p.$$eval('#stText .w:not(.hid):not(.vnum)', w => w.map(x => x.textContent)), words.slice(0, Math.floor(words.length / 2)), 'what was recited is clear');
  assert.deepEqual(await p.$$eval('#stText .w.hid', w => w.map(x => x.textContent)), words.slice(Math.floor(words.length / 2)), 'the phrase being recited and the rest stay blurred');
  await p.click('[data-st="next"]'); await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٦'), null, { timeout: 5000 });
  assert.equal(await p.locator('#stText .w:not(.hid):not(.vnum)').count(), 0, 'a new verse arrives blurred');
  await p.keyboard.press('Escape'); await p.waitForSelector('#stage', { state: 'detached' });
  await p.reload(); await settle(p); await p.click('#stageBtn'); await p.waitForSelector('#stText.in');
  assert.equal(await p.getAttribute('[data-st="memo"]', 'aria-pressed'), 'true', 'remembered on the device');
  const small = await p.$$eval('#stage button', b => b.map(x => x.getBoundingClientRect()).filter(r => r.width > 0 && (r.width < 44 || r.height < 44)).length);
  assert.equal(small, 0, 'targets ≥ 44 px');
  assert.deepEqual(await p.evaluate(() => window.__csp), []); assert.deepEqual(p.errors, []);
});

test('AUD-38, RNG-21: a browser that still reports the old file\'s position after the source changes does not make the next clip end at once; two quick «التالي» move two verses', async () => {
  const { p } = await page();
  // Safari-like: after `src` changes, currentTime keeps the old value until the new file's metadata is loaded
  await p.addInitScript(() => {
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime'), s = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src'); const stale = new WeakMap();
    Object.defineProperty(HTMLMediaElement.prototype, 'src', { configurable: true, get() { return s.get.call(this); }, set(v) { const old = d.get.call(this); if (old > 0) { stale.set(this, old); this.addEventListener('loadedmetadata', () => stale.delete(this), { once: true }); } s.set.call(this, v); } });
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { configurable: true, get() { return stale.has(this) ? stale.get(this) : d.get.call(this); }, set(v) { d.set.call(this, v); } });
  });
  await p.route('**/audio/minshawi/f2.wav', async r => { await new Promise(z => setTimeout(z, 600)); r.continue(); }); // the next file takes a moment
  await p.goto(BASE + 'range/'); await settle(p);
  await p.selectOption('#rFrom', '1'); await p.selectOption('#rTo', '2'); // pages 2–3: the clip in f2 ends earlier in its file than the clip in f1
  await p.click('#pp'); await playing(p);
  await au(p, (a, t) => { a.currentTime = t; }, start(13) - 1.2);
  await p.waitForFunction(() => /f2\.wav$/.test(document.querySelector('audio').currentSrc), null, { timeout: 15000 });
  await p.waitForTimeout(2500);
  assert.match(await au(p, a => a.currentSrc), /f2\.wav$/, 'still in the second file: its clip was not skipped');
  const t = await au(p, a => a.currentTime); assert.ok(t > 0.3 && t < start(0) + 4, `playing from the start of the clip (${t})`);
  await nowT(p, /آية ٦$/);
  // RNG-21
  await p.click('#nextV'); await p.click('#nextV');
  await nowT(p, /آية ٨$/);
  await p.click('#prevV'); await p.click('#prevV');
  await nowT(p, /آية ٦$/);
  assert.deepEqual(p.errors, []);
});

test('STG-35 (owner request 2026-12-04): a bayt that states a rule has examples from the Quran, rendered from the Tanzil text with sura and verse', async () => {
  const sharh = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/tuhfa/sharh.json'), 'utf8')).abyat;
  const MARKS = /^[\u06D6-\u06ED]+$/u; const words = ref => { const [s, a, w] = ref.split(':'); const v = JSON.parse(fs.readFileSync(path.join(ROOT, `site/data/quran/${s.padStart(3, '0')}.json`), 'utf8')).ayat[a - 1].split(' ').filter(t => !MARKS.test(t)); const [f, t] = w.split('-').map(Number); return v.slice(f - 1, t || f).join(' '); };
  const { p } = await page({ viewport: { width: 390, height: 760 } });
  await p.goto(BASE + 'range/?m=tuhfa'); await settle(p);
  await p.click('[data-unit="B"]'); await p.selectOption('#rFrom', '7'); await p.selectOption('#rTo', '7'); // bayt 8
  await p.click('#stageBtn'); await p.waitForSelector('#stText.in'); assert.equal(await p.textContent('#stNum'), 'البيت ٨');
  await p.waitForFunction(() => !document.querySelector('[data-st="taf"]').hidden, null, { timeout: 5000 });
  if ((await p.getAttribute('[data-st="taf"]', 'aria-pressed')) !== 'true') await p.click('[data-st="taf"]');
  await p.waitForSelector('#stTaf .st-ex li');
  assert.equal(await p.locator('#stTaf .st-ex li').count(), sharh[8].ex.length);
  assert.equal(src(await p.textContent('#stTaf .st-ex li >> nth=0 >> .qf')), words(sharh[8].ex[0].ref));
  assert.match(await p.textContent('#stTaf .st-ex li >> nth=0 >> small'), /^البقرة ٦٢ – /);
  const box = await p.evaluate(() => { const f = document.querySelector('#stTaf'); return { h: f.getBoundingClientRect().height, vh: innerHeight, scroll: f.scrollHeight > f.clientHeight }; });
  assert.ok(box.h <= box.vh * 0.36 + 2, JSON.stringify(box));
  assert.deepEqual(p.errors, []);
});

test('STG-30/31, RNG-22, TAF-01/02: «التفسير الميسر» under the verse with its toggle, remembered; the tafsir is not in the precache; «?resume=1» opens on the last range with one large ▶', async () => {
  const taf = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/tafsir/muyassar/001.json'), 'utf8')).ayat;
  assert.equal(taf.length, Q1.ayat.length);
  const { p } = await page({ viewport: { width: 390, height: 700 } });
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('#stageBtn'); await p.waitForSelector('#stText.in');
  const tb = p.locator('[data-st="taf"]');
  await p.waitForFunction(() => !document.querySelector('[data-st="taf"]').hidden, null, { timeout: 5000 });
  assert.deepEqual([await tb.innerText(), await tb.getAttribute('aria-pressed')], ['التفسير', 'false']);
  assert.equal(await p.locator('#stTaf').isHidden(), true);
  const px0 = await p.$eval('#stText', e => parseFloat(getComputedStyle(e).fontSize));
  await tb.click();
  assert.equal(await tb.getAttribute('aria-pressed'), 'true');
  assert.equal(await p.textContent('#stTaf > div'), taf[0]);
  assert.match(await p.textContent('#stTaf small'), /^التفسير الميسر/);
  const lay = await p.evaluate(() => { const b = document.querySelector('#stBody'), t = document.querySelector('#stText'), f = document.querySelector('#stTaf').getBoundingClientRect(), r = b.getBoundingClientRect(); return { fits: b.classList.contains('scroll') || t.scrollHeight <= b.clientHeight + 1, below: f.top >= r.bottom - 1, h: f.height, vh: innerHeight, px: parseFloat(getComputedStyle(t).fontSize), tpx: parseFloat(getComputedStyle(document.querySelector('#stTaf')).fontSize) }; });
  assert.ok(lay.fits && lay.below, 'the verse is fitted in the space left, the tafsir is under it');
  assert.ok(lay.h <= lay.vh * 0.36 + 2 && lay.tpx >= 15 && lay.px >= 22 && lay.px <= px0 + 0.01, JSON.stringify(lay));
  await p.click('[data-st="next"]'); await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٢'), null, { timeout: 5000 });
  assert.equal(await p.textContent('#stTaf > div'), taf[1]);
  await tb.click(); assert.equal(await p.locator('#stTaf').isHidden(), true);
  await tb.click();
  await p.keyboard.press('Escape'); await p.waitForSelector('#stage', { state: 'detached' });
  await p.waitForFunction(() => new Promise(res => { const r = indexedDB.open('khayrukum'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('stage:prefs'); g.onsuccess = () => { r.result.close(); res(!!g.result?.taf); }; }; }), null, { timeout: 5000 }); // the choice has reached the device store
  // RNG-22 / STG-31
  await p.goto(BASE + 'range/?resume=1'); await settle(p);
  await p.waitForSelector('#stage.ready');
  assert.equal(new URL(p.url()).search, '', 'the mark is taken out of the address');
  assert.equal(await au(p, a => !a || a.paused), true, 'nothing plays before the tap');
  await p.waitForFunction(() => document.querySelector('[data-st="taf"]').getAttribute('aria-pressed') === 'true', null, { timeout: 5000 }); // the tafsir choice was remembered (read from the device store)
  const big = await p.locator('.st-big').boundingBox(); assert.ok(big.width >= 120 && Math.abs(big.x + big.width / 2 - 195) < 2, 'one large ▶ in the middle');
  await p.click('.st-big'); await playing(p);
  assert.equal(await p.locator('#stage').evaluate(e => e.classList.contains('ready')), false);
  assert.equal(await p.locator('.st-big').isVisible(), false);
  assert.deepEqual(await p.evaluate(() => window.__csp), []); assert.deepEqual(p.errors, []);
  // TAF-02: not precached by the build
  const pre = fs.readFileSync(path.join(process.env.KH_DIST || path.join(ROOT, 'dist'), 'sw.js'), 'utf8');   // KH_DIST: a scratch build
  assert.equal(/data\/tafsir\//.test(pre.slice(0, pre.indexOf('self.addEventListener'))), false, 'no tafsir file in the precache list');
});

test('MAT-01…05: one listening page for every material — the poem by chapter and by bayt, each material keeps its own choice, recent ranges across materials, the text in «وضع العرض» (RNG-46: no «نص المدى»), the old address lands here', async () => {
  const { p } = await page({ viewport: { width: 390, height: 800 } });
  await p.goto(BASE + 'range/'); await settle(p);
  const mats = () => p.$$eval('[data-mat]', b => b.map(x => [x.textContent, x.getAttribute('aria-pressed'), x.disabled]));
  // (a poem of data/poems.json that has no recitation is in the list too, not to be chosen — MAT-06; its chip is not shown: RNG-44)
  assert.deepEqual((await mats()).filter(m => !m[2]), [['تحفة الأطفال', 'false', false], ['القرآن الكريم', 'true', false]], 'the materials come from the data; a first visit starts with the Quran');
  assert.deepEqual((await mats()).filter(m => m[2]).map(m => m[0]), POEMS.filter(x => x.id !== 'tuhfa' && x.audio !== false).map(x => x.title), 'the poems whose recitation is not in the build — not those that have none at all (`audio: false`)');
  // RNG-44: the hub chose the material, so no choice of it is offered here (one recitation of the Quran: nothing at all)
  assert.equal(await p.isHidden('#matG'), true); assert.equal(await p.textContent('#title'), 'الاستماع والتكرار');
  const toMat = async id => { await p.goto(BASE + `range/?m=${id}`); await settle(p); };
  assert.deepEqual(await p.$$eval('[data-unit]', b => b.map(x => x.textContent)), ['بالصفحة', 'بالربع', 'بالسورة', 'بالآية']);
  await p.selectOption('#rFrom', '1'); // page 2
  // the poem: its own units, labels and words
  await toMat('tuhfa');
  assert.equal(await p.isHidden('#matG'), true); assert.equal(await p.textContent('#title'), 'الاستماع إلى التحفة');
  assert.deepEqual(await p.$$eval('[data-unit]', b => b.map(x => [x.textContent, x.getAttribute('aria-pressed')])), [['بالباب', 'true'], ['بالبيت', 'false']]);
  assert.equal(await p.locator('#groupBox').isHidden(), true);
  assert.equal(await p.locator('#rFrom option').count(), 10);
  assert.match(await p.textContent('#rFrom option >> nth=0'), /^١ – /);
  assert.match(await p.getAttribute('#nextV use', 'href'), /#i-next$/); assert.equal(await p.getAttribute('#nextV', 'aria-label'), 'البيت التالي'); // VIS-07: an icon, named for the material
  assert.match(await p.textContent('#credit'), /الشيخ أحمد مهدي/);
  assert.match(await p.textContent('#sum'), new RegExp(`^عدد الأبواب: ١ – المدة ٠:${String(Math.floor(1 + BAYT * 5 + 0.5)).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])}`)); // a chapter is its whole clip
  // by chapter: the second chapter follows from its own file
  await p.selectOption('#rTo', '1');
  await p.click('#pp'); await playing(p);
  assert.match(await au(p, a => a.currentSrc), /tuhfa\/c1\.wav/);
  await nowT(p, /– بيت ١$/);
  await au(p, (a, t) => { a.currentTime = t; }, 1 + BAYT * 5 - 0.4);
  await p.waitForFunction(() => /tuhfa\/c2\.wav/.test(document.querySelector('audio').currentSrc), null, { timeout: 8000 });
  await nowT(p, /– بيت ٦$/);
  // by bayt: from the start of the first bayt to the end of the last
  await p.click('[data-unit="B"]'); await p.selectOption('#rFrom', '1'); await p.selectOption('#rTo', '4'); // abyat 2–5
  await playing(p);
  const t0 = await au(p, a => a.currentTime); assert.ok(t0 >= 1 + BAYT - 0.05 && t0 < 1 + BAYT + 1.5, `starts at bayt 2 (${t0})`);
  assert.match(await p.textContent('#sum'), /^عدد الأبيات: ٤ – /);
  // RNG-46 (owner 2026-12-23): no «نص المدى» — the text of the range is read in «وضع العرض» (the Tuhfa has no mushaf)
  assert.equal(await p.locator('#textBox, #text').count(), 0);
  await nowT(p, /– بيت ٢$/); await p.click('#nextV'); await nowT(p, /– بيت ٣$/); await p.click('#nextV'); await nowT(p, /– بيت ٤$/);
  await p.click('#pp'); await p.waitForFunction(() => document.querySelector('audio').paused); // hold it on this bayt
  // «وضع العرض» on the bayt being heard
  await p.click('#stageBtn'); await p.waitForSelector('#stText.in');
  assert.deepEqual(await p.$$eval('#stText .bayt.both .h', h => h.map(x => x.textContent)), abyat[4]);
  assert.equal(await p.textContent('#stNum'), 'البيت ٤'); assert.match(await p.textContent('#stCtx'), /^تحفة الأطفال – الباب ١ – /);
  assert.equal(await p.locator('#stText .w.on').count(), 0, 'held at the start of the bayt, before its first word is heard: no word is marked yet (STG-32, owner 2026-12-05)');
  const fit = await p.evaluate(() => { const b = document.querySelector('#stBody'), t = document.querySelector('#stText'); return { ok: t.scrollHeight <= b.clientHeight + 1 && [...t.querySelectorAll('.h')].every(h => h.scrollWidth <= h.clientWidth + 1), px: parseFloat(getComputedStyle(t).fontSize), family: getComputedStyle(t).fontFamily }; });
  assert.ok(fit.ok && fit.px >= 24, `the bayt fits at ${fit.px}px`); assert.match(fit.family, /Amiri/);
  assert.equal(await p.locator('[data-st="memo"]').isHidden(), true);
  // STG-35: «الشرح» of the bayt — ours, said so — in the box of the tafsir
  const sharh = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/tuhfa/sharh.json'), 'utf8')).abyat;
  await p.waitForFunction(() => !document.querySelector('[data-st="taf"]').hidden, null, { timeout: 5000 });
  assert.equal(await p.textContent('[data-st="taf"]'), 'الشرح');
  await p.click('[data-st="taf"]'); assert.match(await p.textContent('#stTaf small'), /إعداد الموقع – لم يُراجَع بعد/);
  assert.equal(await p.textContent('#stTaf > div > p'), sharh[4].m);
  await p.click('[data-st="taf"]'); assert.equal(await p.locator('#stTaf').isHidden(), true);
  await p.click('[data-st="next"]'); await p.waitForFunction(() => document.querySelector('#stNum').textContent === 'البيت ٥', null, { timeout: 5000 });
  await p.click('[data-st="prev"]'); await p.waitForFunction(() => document.querySelector('#stNum').textContent === 'البيت ٤', null, { timeout: 5000 });
  await p.click('[data-st="toggle"]'); await playing(p); await p.waitForTimeout(2700); // heard long enough to count as a recent range (RNG-18)
  await p.click('[data-st="toggle"]'); await p.waitForFunction(() => document.querySelector('audio').paused);
  await p.click('[data-st="close"]'); await p.waitForSelector('#stage', { state: 'detached' });
  assert.equal(await p.evaluate(() => document.activeElement.id), 'stageBtn');
  assert.equal(await p.locator('audio, video').count(), 1);
  // MAT-04: back to the Quran, its own choice is still there; RNG-43: its recent ranges are the Quran's only
  await p.waitForTimeout(300);
  await toMat('minshawi');
  assert.match(await p.textContent('#rFrom option:checked'), /^ص ٢ /);
  assert.equal(await p.isHidden('#recent'), true, 'RNG-43: no Quran range was heard, so none is offered with the Quran');
  await toMat('tuhfa');
  assert.deepEqual(await p.$$eval('#recentChips button', b => b.map(x => x.textContent)), ['تحفة الأطفال – بيت ٢ ← بيت ٥', 'تحفة الأطفال – المقدمة ← أحكام النون الساكنة والتنوين']);
  await p.click('#recentChips button >> nth=0'); await playing(p);
  assert.deepEqual(await mats().then(m => m.map(x => x[1])), ['true', 'false'], 'the Tuhfa, and its recent range plays');
  assert.match(await p.textContent('#sum'), /^عدد الأبيات: ٤ – /);
  await p.click('#pp');
  // the choice and the material survive a reload
  await p.waitForTimeout(300); await p.reload(); await settle(p);
  assert.deepEqual(await mats().then(m => m.map(x => x[1])), ['true', 'false']);
  assert.equal(await p.getAttribute('[data-unit="B"]', 'aria-pressed'), 'true');
  assert.equal('text' in (await prefs(p)), false, 'RNG-46: no open state of a text box is kept');
  // the old address of the poem's page
  await toMat('minshawi'); await p.waitForTimeout(300);
  await p.goto(BASE + 'listen/'); await p.waitForURL(u => u.pathname.endsWith('/range/')); await settle(p);
  assert.deepEqual(await mats().then(m => m.map(x => x[1])), ['true', 'false'], '«/listen/» opens the page with the poem chosen');
  assert.deepEqual(await p.evaluate(() => window.__csp), []); assert.deepEqual(p.errors, []);
});

test('MAT-01, MAT-06: a material whose audio is not in the build (as tools/build.mjs leaves it: no manifest, not in the index) is listed but cannot be chosen, the page says so and its text can be read; preferences saved before materials are kept (MAT-04)', async () => {
  const { p } = await page(); const asked = [];
  await p.route('**/data/audio/index.json', async r => { const res = await r.fetch(); const j = await res.json(); j.collections = j.collections.filter(c => c.id !== 'tuhfa'); await r.fulfill({ response: res, json: j }); });
  await p.route('**/data/audio/tuhfa.json', r => { asked.push(r.request().url()); return r.fulfill({ status: 404, body: '' }); });
  // the old address of the Tuhfa page: its text is open and in view, under the player
  await p.goto(BASE + 'listen/'); await p.waitForURL(u => u.pathname.endsWith('/range/')); await settle(p);
  assert.equal(await p.textContent('details[data-read="tuhfa"][open] > summary'), 'نص تحفة الأطفال');
  assert.equal(await p.locator('details[data-read="tuhfa"] .tx').count(), 61); assert.equal(await p.locator('details[data-read="tuhfa"] .tx-h').count(), 10);
  assert.deepEqual(await p.$$eval('details[data-read]', d => d.map(x => x.dataset.read)), POEMS.filter(x => x.audio !== false).map(x => x.id), 'a fold for the text of every poem whose recitation is missing; a poem with none at all is read at its own address');
  assert.equal(await p.locator('details[data-read] button').count(), 0, 'nothing to play there');
  const box = await p.evaluate(() => { const s = document.querySelector('details[data-read] > summary').getBoundingClientRect(), n = document.querySelector('.nowbar').getBoundingClientRect(); return { top: s.top, under: n.bottom, h: innerHeight, w: [document.documentElement.scrollWidth, innerWidth] }; });
  assert.ok(box.top >= box.under - 1 && box.top < box.h, `the title of the text is visible under the player (${JSON.stringify(box)})`); assert.ok(box.w[0] <= box.w[1]);
  await p.goto(BASE + 'range/'); await settle(p);
  assert.equal(await p.locator('details[data-read][open]').count(), 0);
  // the shape of v2.5: one Quran choice at the top level
  await p.evaluate(() => new Promise((res, rej) => { const r = indexedDB.open('khayrukum'); r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ unit: 'A', A: { sura: 2, from: 3, to: 5 }, P: [1, 1], Q: [1, 1], S: [1, 1], recent: [{ u: 'P', a: 3, b: 4 }], loop: false, rate: 1.25, tune: {}, pos: null, text: true, updatedAt: 1 }, 'range:prefs'); tx.oncomplete = () => { r.result.close(); res(); }; tx.onerror = rej; }; }));
  await p.reload(); await settle(p);
  assert.deepEqual(await p.$$eval('[data-mat]', b => b.map(x => [x.textContent, x.getAttribute('aria-pressed'), x.disabled])), [['القرآن الكريم', 'true', false], ['تحفة الأطفال', 'false', true]]);
  assert.equal(await p.textContent('#matSoon'), 'لم يُضَف صوتها إلى الموقع بعد: تحفة الأطفال.');
  assert.equal(await p.getAttribute('[data-unit="A"]', 'aria-pressed'), 'true');
  assert.equal(await p.inputValue('#rGroup'), '2');
  assert.match(await p.textContent('#rFrom option:checked'), /^آية ٣( – .+…)?$/); assert.match(await p.textContent('#rTo option:checked'), /^آية ٥( – .+…)?$/);
  assert.equal(await p.getAttribute('#loop', 'aria-pressed'), 'false'); assert.match(await p.textContent('#speedBtn'), /١٫٢٥|1\.25/);
  assert.deepEqual(await p.$$eval('#recentChips button', b => b.map(x => x.textContent)), ['ص ٣ ← ص ٤']);
  // RNG-46: the open state of «نص المدى» that it kept goes with the next save, silently
  assert.equal(await p.locator('#textBox').count(), 0);
  await p.click('#loop'); await p.waitForTimeout(300); const kept = await prefs(p);
  assert.equal('text' in kept, false); assert.equal(kept.loop, true); assert.equal(kept.rate, 1.25);
  assert.deepEqual(asked, [], 'the manifest that is not in the build is never asked for');
  assert.deepEqual(p.errors, []);
});

test('STG-34: where word times were measured the marked word follows them, also back when the reciter repeats; the file is fetched only for a part that has one', async () => {
  const { p } = await page(); const asked = [];
  p.on('request', r => { if (/data\/audio\/words\//.test(r.url())) asked.push(r.url().split('/').pop()); });
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('#stageBtn'); await p.waitForSelector('#stText.in');
  await p.click('[data-st="toggle"]'); await playing(p);
  const words = drawn(Q1.ayat[1]).split(' ');
  const on = () => p.$$eval('#stText .w.on', w => w.map(x => x.textContent));
  for (const [d, w] of WORDS_1_2) {
    await au(p, (a, t) => { a.currentTime = t; }, start(1) + d + 0.15);
    await p.waitForFunction(x => { const o = [...document.querySelectorAll('#stText .w.on')]; return document.querySelector('#stNum').textContent.startsWith('آية ٢') && o.length === 1 && o[0].textContent === x; }, words[w - 1], { timeout: 5000 });
  }
  assert.deepEqual(await on(), [words[3]]);
  // a verse without measured times keeps the estimate (STG-32)
  await au(p, (a, t) => { a.currentTime = t; }, start(3) + 0.1);
  await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٤') && document.querySelectorAll('#stText .w.on').length === 1, null, { timeout: 5000 });
  assert.deepEqual(asked, ['f1.json'], 'only the part that has word times');
  assert.deepEqual(p.errors, []);
});

test('TST-21 on the listening page: speed applies at once, survives a file change and a reload (AUD-09); an early `ended` is recovered from a blob at the same place (AUD-07); the seek bar is a custom slider — a touch drag previews and seeks on release without scrolling, keys work in RTL (AUD-12)', async () => {
  const { ctx, p } = await page({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });
  await p.goto(BASE + 'range/'); await settle(p);
  assert.equal(await p.locator('input[type=range]').count(), 0);
  await p.selectOption('#rFrom', '1'); await p.selectOption('#rTo', '2'); // pages 2–3: two files
  await p.click('#pp'); await playing(p);
  assert.equal((await p.evaluate(() => window.__plays))[0], 'click', 'play() runs inside the tap (AUD-05)');
  assert.deepEqual(await au(p, a => [a.preload, a.hasAttribute('playsinline')]), ['auto', true]);
  await p.click('#speedBtn'); await p.click('[data-rate="1.5"]');
  assert.deepEqual(await au(p, a => [a.playbackRate, a.defaultPlaybackRate, a.preservesPitch]), [1.5, 1.5, true], 'applies immediately');
  await au(p, (a, t) => { a.currentTime = t; }, start(13) - 1);
  await p.waitForFunction(() => /f2\.wav$/.test(document.querySelector('audio').currentSrc) && !document.querySelector('audio').paused, null, { timeout: 8000 });
  await playing(p);
  assert.deepEqual(await au(p, a => [a.playbackRate, a.preservesPitch]), [1.5, true], 'kept after the file change');
  // AUD-07: `ended` far before the real end
  await p.waitForFunction(() => document.querySelector('audio').currentTime > 2, null, { timeout: 10000 });
  const pos = await au(p, a => { const t = a.currentTime; a.pause(); a.dispatchEvent(new Event('ended')); return t; });
  await p.waitForFunction(() => { const a = document.querySelector('audio'); return a.currentSrc.startsWith('blob:') && !a.paused && a.readyState >= 2 && !a.seeking && a.currentTime > 0.3; }, null, { timeout: 10000 });
  const now = await au(p, a => a.currentTime);
  assert.ok(now >= pos - 0.3 && now < pos + 4, `resumed near ${pos.toFixed(2)} s (now ${now.toFixed(2)} s)`);
  assert.equal(await au(p, a => a.playbackRate), 1.5);
  // AUD-12: the slider over the whole range
  await p.click('#speedBtn'); await p.click('[data-rate="1"]');
  assert.equal(await p.isHidden('#speeds'), true, 'RNG-46: the list closes on a choice');
  await p.click('#tune > summary'); // makes the page long enough to scroll past the bar
  await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(150);
  const y0 = await p.evaluate(() => scrollY); assert.ok(y0 > 0);
  // VIS-07 (2026-12-23): the text is above the player now, so the bar stays on screen at either edge
  const box = await p.locator('#seek').boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 844, `the now-playing bar stays visible (sticky), y=${box.y}`);
  const attrs = await p.$eval('#seek', e => ({ role: e.getAttribute('role'), min: e.getAttribute('aria-valuemin'), max: +e.getAttribute('aria-valuemax'), text: e.getAttribute('aria-valuetext'), ta: getComputedStyle(e).touchAction }));
  assert.equal(attrs.role, 'slider'); assert.equal(attrs.min, '0'); assert.ok(attrs.max > 40); assert.match(attrs.text, /^[٠-٩]+:[٠-٩]{2} من [٠-٩]+:[٠-٩]{2}$/); assert.equal(attrs.ta, 'none');
  const total = attrs.max; const val = () => p.$eval('#seek', e => +e.getAttribute('aria-valuenow'));
  const cdp = await ctx.newCDPSession(p); const yMid = box.y + box.height / 2, pt = (x, y) => [{ x, y, id: 1 }];
  const before = await val();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(box.x + box.width * 0.9, yMid) });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(box.x + box.width * (0.9 - i * 0.05), yMid + i * 12) }); // drag left and DOWN
  const mid = await val();
  assert.ok(Math.abs(mid - total * 0.5) < total * 0.12, `preview shows the dragged position (RTL: half-way ≈ ${Math.round(total * 0.5)} s, shown ${mid})`);
  const tDuring = await au(p, a => a.currentTime);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(400);
  const after = await val(), tAfter = await au(p, a => a.currentTime);
  assert.equal(await p.evaluate(() => scrollY), y0, 'the drag did not scroll the page');
  assert.ok(Math.abs(after - total * 0.5) < total * 0.12, `seek applied on release (${after} of ${total} s)`);
  assert.ok(Math.abs(mid - before) > 3 && Math.abs(tDuring - tAfter) > 2, `nothing moved while dragging, the audio moved on release (${before} → ${mid}; ${tDuring.toFixed(1)} → ${tAfter.toFixed(1)})`);
  // keys: ArrowLeft = +5 s, ArrowRight = −5 s, Home
  await p.click('#pp'); await p.waitForFunction(() => document.querySelector('audio').paused);
  await p.focus('#seek'); const k0 = await val();
  await p.keyboard.press('ArrowLeft'); const k1 = await val();
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); const k2 = await val();
  assert.ok(Math.abs(k1 - (k0 + 5)) <= 1 && Math.abs(k2 - (k0 - 5)) <= 1, `ArrowLeft +5 / ArrowRight −5: ${k0} → ${k1} → ${k2}`);
  await p.keyboard.press('Home'); assert.ok((await val()) <= 1);
  // persisted
  await p.click('#speedBtn'); await p.click('[data-rate="1.5"]'); await p.waitForTimeout(300);
  await p.reload(); await settle(p);
  assert.equal(await p.textContent('#speedBtn'), '١٫٥×');
  await p.click('#pp'); await playing(p);
  assert.equal(await au(p, a => a.playbackRate), 1.5, 'restored after a reload');
  assert.deepEqual(p.errors, []);
});

test('NFR-A11Y: the range page has no serious axe violations in both themes and no target under 24 px', { skip: !axeSource && 'axe-core not installed' }, async () => {
  for (const scheme of ['light', 'dark']) {
    const { p } = await page({ colorScheme: scheme, viewport: { width: 375, height: 800 } });
    await p.goto(BASE + 'range/'); await settle(p); await p.click('#tune > summary'); await p.click('#speedBtn');
    await p.evaluate(axeSource);
    const v = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ' ' + x.nodes[0].target));
    assert.deepEqual(v, [], scheme);
    const small = await p.evaluate(() => [...document.querySelectorAll('button, a[href], select, summary, [role=slider]')].filter(e => e.offsetParent !== null && !e.closest('p, .notes p')).map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && (r.width < 24 || r.height < 24)).length);
    assert.equal(small, 0);
  }
});

test('MSH-13 (owner 2026-12-07): the range goes on in «المصحف» — the link carries it, one tap plays, the verse heard is tinted', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });   // config, fonts and lines are stood in for below
  const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('#pp'); await playing(p); await au(p, a => { a.currentTime = 8.2; });
  await p.waitForFunction(() => /at=1:3/.test(document.querySelector('#toMushaf').href));
  assert.match(await p.getAttribute('#toMushaf', 'href'), /mushaf\/\?from=1:1&to=1:7&at=1:3&loop=1$/);
  await p.click('#toMushaf'); await p.waitForSelector('.mt-pg:not(.alt) .w.on');
  // the verse it was at is marked, and nothing sounds before the reader's tap
  assert.deepEqual(await p.evaluate(() => [...new Set([...document.querySelectorAll('.w.on')].map(x => x.dataset.v))]), ['1:3']);
  await p.waitForSelector('#muPlay.primary:not([hidden])');
  // MSH-22: the range handed over, still to be heard — the sign of «تلاوة» filled, named «أكمل التلاوة»
  assert.deepEqual(await p.$eval('#muPlay', x => [x.getAttribute('aria-label'), x.title, x.querySelector('svg use').getAttribute('href').split('#')[1], getComputedStyle(x).backgroundColor !== 'rgba(0, 0, 0, 0)']), ['أكمل التلاوة', 'أكمل التلاوة', 'i-play', true]);
  await p.click('#muPlay'); await playing(p);
  await p.waitForSelector('.w.hr');
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.w.hr')).display), 'inline', 'the tint does not move the words');
  assert.deepEqual(await p.evaluate(() => [...new Set([...document.querySelectorAll('.w.hr')].map(x => x.dataset.v))]), ['1:3'], 'it goes on from the verse heard');
  { const t = await au(p, a => a.currentTime); assert.ok(t >= 5, 'not from the start of the range: ' + t); }
  await au(p, a => { a.currentTime = 12.5; });
  await p.waitForFunction(() => { const x = document.querySelector('.w.hr'); return x && x.dataset.v !== '1:3'; }, null, { timeout: 5000 });
  await p.click('#muPlay'); await p.waitForFunction(() => document.querySelector('audio').paused);
  assert.deepEqual(p.errors, []);
});

test('MSH-22, MSH-21: the reciter\'s button is a sign with its name; the phone turned upright while a verse of the other face is recited shows that face', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block', viewport: { width: 844, height: 390 } });
  const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
  await p.goto(BASE + 'mushaf/?p=1'); await p.waitForSelector('.mt-pg .w', { state: 'attached' }); await p.waitForSelector('#muPlay:not([hidden])');
  const sign = () => p.$eval('#muPlay', x => [x.getAttribute('aria-label'), x.title, x.querySelector('svg[aria-hidden=true] use').getAttribute('href').split('#')[1], x.textContent.trim(), x.classList.contains('primary')]);
  assert.deepEqual(await sign(), ['تلاوة', 'تلاوة', 'i-play', '', false]);
  assert.deepEqual(await p.$$eval('.mt-pg', xs => xs.filter(x => x.offsetParent).map(x => x.dataset.p)), ['1', '2'], 'two faces; page 1 is the reader\'s');
  await p.click('#muPlay'); await playing(p);
  await p.waitForFunction(() => document.querySelector('#muPlay').getAttribute('aria-label') === 'إيقاف مؤقت'); assert.deepEqual(await sign(), ['إيقاف مؤقت', 'إيقاف مؤقت', 'i-pause', '', false]);
  // a verse of the left face (2:2, the tenth entry of the fixture's part) is being recited: nothing is turned, both faces are shown
  await au(p, (a, t) => { a.currentTime = t; }, start(9) + 0.6);
  await p.waitForFunction(() => { const x = document.querySelector('.w.hr, .w.hw'); return x && x.dataset.v === '2:2'; }, null, { timeout: 8000 });
  assert.equal(await p.$eval('#muPg', x => x.value), '١');
  // upright: the one face shown is the one being recited, with its pickers; the recitation goes on
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500);
  assert.deepEqual(await p.$$eval('.mt-pg', xs => xs.filter(x => x.offsetParent).map(x => x.dataset.p)), ['2'], 'upright: the face of the verse heard');
  assert.equal(await p.$eval('#muPg', x => x.value), '٢'); assert.equal(await au(p, a => a.paused), false);
  assert.ok(await p.$eval('.w[data-v="2:2"]', x => !!x.offsetParent), 'the verse heard is on the face shown');
  await p.click('#muPlay'); await p.waitForFunction(() => document.querySelector('audio').paused && document.querySelector('#muPlay').getAttribute('aria-label') === 'تلاوة'); assert.equal((await sign())[2], 'i-play');
  assert.deepEqual(p.errors, []);
});

test('MSH-14 (owner 2026-12-10, «تعلم كلمة كلمة»): in «المصحف» the word being heard is marked, as in «وضع العرض»', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });
  const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('#pp'); await playing(p); await au(p, a => { a.currentTime = 8.2; });
  await p.waitForFunction(() => /at=1:3/.test(document.querySelector('#toMushaf').href));
  await p.click('#toMushaf'); await p.waitForSelector('.mt-pg:not(.alt) .w.on');
  // every word of the page has its number in the verse; verse 1:2 has 1…4
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('.w')].every(x => /^\d+$/.test(x.dataset.i || ''))), true, 'every word has data-i');
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.w[data-v="1:2"]')].map(x => +x.dataset.i)), [1, 2, 3, 4]);
  await p.waitForSelector('#muPlay.primary:not([hidden])');
  await p.click('#muPlay'); await playing(p);
  const hw = () => p.evaluate(() => [...document.querySelectorAll('.w.hw')].map(x => [x.dataset.v, +x.dataset.i]));
  // inside verse 1:2 but before its first word sounds: no word; and once its word times are there, no tint under
  // the verse either (MSH-14a: the word alone marks it)
  await au(p, (a, t) => { a.currentTime = t; }, start(1) + 0.02);
  await p.waitForFunction(() => document.querySelectorAll('.w.hr').length === 0 && document.querySelectorAll('.w.hw').length === 0, null, { timeout: 5000 });
  assert.deepEqual(await hw(), [], 'no word before the first one sounds');
  // the word times, with the step back
  for (const [d, w] of WORDS_1_2) {
    await au(p, (a, t) => { a.currentTime = t; }, start(1) + d + 0.15);
    await p.waitForFunction(x => { const o = [...document.querySelectorAll('.w.hw')]; return o.length === 1 && o[0].dataset.v === '1:2' && +o[0].dataset.i === x; }, w, { timeout: 5000 });
    assert.equal(await p.locator('.w.hr').count(), 0, 'MSH-14a: no tint under a verse that has word times');
  }
  assert.deepEqual(await hw(), [['1:2', 4]]);
  // the marked word differs from the other words of its verse, and stays inline
  const st = await p.evaluate(() => { const h = document.querySelector('.w.hw'), r = document.querySelector('.w[data-v="1:2"]:not(.hw)'); return { hw: getComputedStyle(h).color, hr: getComputedStyle(r).color, d: getComputedStyle(h).display }; });
  assert.notEqual(st.hw, st.hr); assert.equal(st.d, 'inline');
  // a verse without word times: tinted, no word
  await au(p, (a, t) => { a.currentTime = t; }, 8.2);
  await p.waitForFunction(() => { const h = [...document.querySelectorAll('.w.hr')]; return h.length > 0 && h.every(x => x.dataset.v === '1:3'); }, null, { timeout: 5000 });
  assert.deepEqual(await hw(), []);
  await p.click('#muPlay'); await p.waitForFunction(() => document.querySelector('audio').paused);
  assert.deepEqual(p.errors, []);
});

test('MSH-14: an item of the print that stands for two words (2:181 «بعد ما») covers both numbers, and the words after it keep theirs', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });
  const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
  await p.goto(BASE + 'mushaf/?p=27'); await p.waitForSelector('.w[data-v="2:181"]');
  const got = await p.evaluate(() => [...document.querySelectorAll('.mt-pg:not(.alt) .w[data-v="2:181"]')].map(x => [+x.dataset.i, +x.dataset.n || 1]));
  // the verse has 14 words (Tanzil, pause marks apart); the third item holds words 3 and 4
  const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/002.json'), 'utf8')).ayat[180].split(' ').filter(w => !/^[ۖ-ۭ]+$/.test(w)).length;
  assert.deepEqual(got.slice(0, 4), [[1, 1], [2, 1], [3, 2], [5, 1]]);
  { const [i, c] = got.filter(([i]) => i <= words).at(-1); assert.equal(i + c - 1, words, 'the last word item ends at the verse\'s last word'); }
  // in the whole print: every verse's items tile its words (a number standing alone comes last and is no word)
  for (const f of fs.readdirSync(path.join(ROOT, 'site/data/mushaf')).filter(x => /^l\d+\.json$/.test(x))) {
    const count = {};
    for (const pg of JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/mushaf', f), 'utf8'))) for (const ln of pg) if (Array.isArray(ln)) for (const [s, a, , c = 1] of ln) count[s + ':' + a] = (count[s + ':' + a] || 0) + c;
    for (const [k, c] of Object.entries(count)) {
      const [s, a] = k.split(':').map(Number), q = (p.__q ||= {})[s] ||= JSON.parse(fs.readFileSync(path.join(ROOT, `site/data/quran/${String(s).padStart(3, '0')}.json`), 'utf8'));
      const w = q.ayat[a - 1].split(' ').filter(x => x && !/^[ۖ-ۭ]+$/.test(x)).length;
      assert.ok(c === w || c === w + 1, `${k}: ${c} items for ${w} words`);
    }
  }
  assert.deepEqual(p.errors, []);
});

test('MSH-15 (owner 2026-12-10, «نظهر التفسير تحت»): a tap on a verse shows its tafsir in a sheet, and the verse stays clear of it', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });
  const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
  await p.goto(BASE + 'mushaf/?p=2'); await p.waitForSelector('.w[data-v="2:3"]');
  const norm = s => s.replace(/\s+/g, ' ').trim();
  const taf = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/tafsir/muyassar/002.json'), 'utf8')).ayat;
  const sheet = p.locator('#muTaf');
  const geo = () => p.evaluate(() => { const s = document.querySelector('#muTaf').getBoundingClientRect(), w = document.querySelector('.w.on').getBoundingClientRect(); return { sTop: s.top, sBot: s.bottom, sH: s.height, wBot: w.bottom, vh: innerHeight }; });
  const clear = () => p.waitForFunction(() => { const s = document.querySelector('#muTaf').getBoundingClientRect(), w = document.querySelector('.w.on').getBoundingClientRect(); return w.bottom <= s.top; }, null, { timeout: 2000 });
  // 1
  assert.equal(await sheet.isHidden(), true);
  // 2
  await p.locator('.mt-pg:not(.alt) .w[data-v="2:3"]').first().click();
  await sheet.waitFor({ state: 'visible' });
  await p.waitForFunction(t => document.querySelector('#muTaf').textContent.replace(/\s+/g, ' ').includes(t), norm(taf[2]), { timeout: 3000 });
  const txt = norm(await sheet.textContent());
  assert.ok(txt.includes(norm(taf[2])), 'the tafsir of 2:3');
  assert.ok(txt.includes('التفسير الميسر'));
  assert.ok(await p.evaluate(() => document.body.classList.contains('mu-open')));
  // 3
  await clear();
  let g = await geo();
  assert.ok(Math.abs(g.sBot - g.vh) <= 2, `sheet bottom ${g.sBot} vs viewport ${g.vh}`);
  assert.ok(g.sH <= g.vh * 0.4 + 2, `sheet height ${g.sH} of ${g.vh}`);
  assert.ok(g.wBot <= g.sTop, `word bottom ${g.wBot} above sheet top ${g.sTop}`);
  // 4
  const last = await p.evaluate(() => { const ws = document.querySelectorAll('.mt-pg:not(.alt) .w'); return ws[ws.length - 1].dataset.v; });
  const [ls, la] = last.split(':').map(Number);
  assert.equal(ls, 2);
  // a tap on another verse changes the sheet to it (MSH-24 as the owner corrected it, 2026-12-27 21:30)
  await p.locator('.mt-pg:not(.alt) .w').last().click();
  await p.waitForFunction(t => document.querySelector('#muTaf').textContent.replace(/\s+/g, ' ').includes(t), norm(taf[la - 1]), { timeout: 3000 });
  assert.ok(norm(await sheet.textContent()).includes(norm(taf[la - 1])), `the tafsir of ${last}`);
  await clear();
  g = await geo(); assert.ok(g.wBot <= g.sTop, `last verse: word bottom ${g.wBot} above sheet top ${g.sTop}`);
  // 5: closed by a second tap or «×»: the sheet goes and the room under the page with it (owner 2026-12-12, NFR-FEEL-08)
  const open = () => p.evaluate(() => document.body.classList.contains('mu-open'));
  await p.locator('.mt-pg:not(.alt) .w').last().click();
  assert.equal(await sheet.isHidden(), true);
  assert.ok(!(await open()), 'the room under the page goes after the second tap');
  await p.locator('.mt-pg:not(.alt) .w[data-v="2:3"]').first().click();
  await sheet.waitFor({ state: 'visible' });
  await p.click('#muTafX');
  assert.equal(await sheet.isHidden(), true);
  assert.ok(!(await open()), 'the room under the page goes after «×»');
  assert.equal(await p.locator('.w.on').count(), 0);
  await p.click('#muNext'); await p.waitForSelector('.mt-pg:not(.alt)[data-p="3"]');
  // 5b: turning the page with the sheet open closes the sheet
  await p.locator('.mt-pg:not(.alt) .w').first().click();
  await sheet.waitFor({ state: 'visible' });
  // (turned by the arrow key: since MSH-24 a tap on «الصفحة التالية» with the sheet open only closes it)
  await p.keyboard.press('ArrowLeft'); await p.waitForSelector('.mt-pg:not(.alt)[data-p="4"]');
  // a turn inside a spread (3 → 4): the verse is on the hidden facing page only, the sheet closes
  assert.equal(await sheet.isHidden(), true, 'a page turn inside a spread closes the sheet');
  await p.locator('.mt-pg:not(.alt) .w').first().click(); // page 4
  await sheet.waitFor({ state: 'visible' });
  await p.keyboard.press('ArrowLeft'); await p.waitForSelector('.mt-pg:not(.alt)[data-p="5"]');
  assert.equal(await sheet.isHidden(), true, 'a page turn to another spread closes the sheet');
  assert.ok(!(await open()));
  // 5c: Escape closes it
  await p.locator('.mt-pg:not(.alt) .w').first().click();
  await sheet.waitFor({ state: 'visible' });
  await p.keyboard.press('Escape');
  assert.equal(await sheet.isHidden(), true, 'Escape closes the sheet');
  assert.equal(await p.locator('.w.on').count(), 0);
  // 6: the tafsir of sura 2 is cached in the page; a sura not yet loaded fails, and «أعد المحاولة» tries again
  const abort = r => r.abort();
  await ctx.route('**/data/tafsir/**', abort);
  await p.goto(BASE + 'mushaf/?p=50'); await p.waitForSelector('.mt-pg:not(.alt) .w');
  const w50 = p.locator('.mt-pg:not(.alt) .w').first(), v50 = await w50.getAttribute('data-v');
  await w50.click();
  await p.waitForFunction(() => document.querySelector('#muTaf').textContent.includes('تعذّر تحميل التفسير'), null, { timeout: 3000 });
  assert.ok((await sheet.textContent()).includes('تعذّر تحميل التفسير'));
  assert.match(await p.textContent('#muTafR'), /أعد المحاولة/);
  await ctx.unroute('**/data/tafsir/**', abort);
  await p.click('#muTafR');
  const [s50, a50] = v50.split(':').map(Number);
  const t50 = JSON.parse(fs.readFileSync(path.join(ROOT, `site/data/tafsir/muyassar/${String(s50).padStart(3, '0')}.json`), 'utf8')).ayat[a50 - 1];
  await p.waitForFunction(t => document.querySelector('#muTaf').textContent.replace(/\s+/g, ' ').includes(t), norm(t50), { timeout: 3000 });
  assert.equal(await p.locator('#muTafR').count(), 0, 'no retry button once the text is there');
  // 6b: a sura that had no tafsir before (30, page 404): the sheet shows exactly that verse's text
  await p.goto(BASE + 'mushaf/?p=404'); await p.waitForSelector('.mt-pg:not(.alt) .w');
  const w404 = p.locator('.mt-pg:not(.alt) .w[data-v^="30:"]').first(), v404 = await w404.getAttribute('data-v');
  const [s4, a4] = v404.split(':').map(Number); assert.equal(s4, 30);
  const t404 = norm(JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/tafsir/muyassar/030.json'), 'utf8')).ayat[a4 - 1]);
  await w404.click();
  await p.waitForFunction(t => document.querySelector('#muTaf p:not(.small)')?.textContent.replace(/\s+/g, ' ').trim() === t, t404, { timeout: 3000 });
  assert.equal(norm(await p.locator('#muTaf p[aria-live]').textContent()), t404, `the tafsir of ${v404}`);
  assert.deepEqual(p.errors, []);
  // 6c: «ملء الشاشة»: a word in the last line is scrolled clear of the sheet, and the sheet clear of the page buttons
  await p.click('#muTafX'); await p.click('#muFull');
  await p.waitForFunction(() => document.body.classList.contains('mt-imm'));
  await p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 }); // MSH-17: the bars gone, the last line is clear
  const lastLine = p.locator('.mt-pg:not(.alt) .mu-l').last();
  await lastLine.locator('.w').first().click();
  await sheet.waitFor({ state: 'visible' });
  await p.waitForFunction(() => { const s = document.querySelector('#muTaf').getBoundingClientRect(), w = document.querySelector('.w.on').getBoundingClientRect(); return w.bottom <= s.top; }, null, { timeout: 3000 }).catch(() => {});
  const fg = await p.evaluate(() => { const s = document.querySelector('#muTaf').getBoundingClientRect(), w = document.querySelector('.w.on').getBoundingClientRect(), n = document.querySelector('.mt-nav').getBoundingClientRect(); return { sTop: s.top, sBot: s.bottom, wBot: w.bottom, nTop: n.top }; });
  assert.ok(fg.wBot <= fg.sTop, `full screen: word bottom ${fg.wBot} above sheet top ${fg.sTop}`);
  assert.ok(fg.sBot <= fg.nTop + 1, `full screen: sheet bottom ${fg.sBot} above the page buttons ${fg.nTop}`);
  // 7
  assert.deepEqual(p.errors, []);
});

test('AUD-14 (owner request 2026-12-02): the lock screen and a car display show the opening words of the verse being recited, then its sura and number', async () => {
  const { p } = await page();
  await p.addInitScript(() => { window.__ps = []; const f = navigator.mediaSession.setPositionState?.bind(navigator.mediaSession); if (f) navigator.mediaSession.setPositionState = s => { window.__ps.push(s); return f(s); }; });
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('#pp'); await playing(p);
  const md = () => p.evaluate(() => { const m = navigator.mediaSession.metadata; return m && [m.title.replace(/ – يتكرر$/, ''), m.artist]; }); // the range repeats by default
  const plain = t => t.replace(/ٱ/g, 'ا').replace(/[ۖ-ٰۭـ]/g, '');
  const w = Q1.ayat[0].split(' ');
  await p.waitForFunction(() => /آية ١$/.test(navigator.mediaSession.metadata?.artist || ''), null, { timeout: 5000 });
  assert.deepEqual(await md(), [plain(w.slice(0, 4).join(' ')), 'سورة الفاتحة – آية ١']);
  await p.evaluate(() => { window.__m0 = navigator.mediaSession.metadata; });
  await au(p, a => { a.currentTime = 8.2; });
  await p.waitForFunction(() => /آية ٣$/.test(navigator.mediaSession.metadata?.artist || ''), null, { timeout: 5000 });
  assert.equal((await md())[0], plain(Q1.ayat[2]), 'a short verse whole, without «…»');
  // AUD-44: the words change in the same metadata object, so the picture is not sent again at every verse
  assert.equal(await p.evaluate(() => navigator.mediaSession.metadata === window.__m0), true);
  // AUD-43: the clock given to the system is the range's: its whole length, and the place in it
  const ps = await p.evaluate(() => ({ last: window.__ps.at(-1), dur: [...new Set(window.__ps.map(s => Math.round(s.duration)))], sum: document.querySelector('#sum').textContent }));
  assert.equal(ps.dur.length, 1, 'one length for the whole range: ' + ps.dur); assert.ok(ps.last.position >= 7 && ps.last.position <= ps.last.duration, JSON.stringify(ps.last));
  assert.deepEqual(p.errors, []);
});

test('RNG-08 (owner report 2026-12-02): after an interruption the system resumes the sound without a «playing» event — the page and «وضع العرض» still follow it', async () => {
  const { p } = await page();
  // iPhone-like: once paused, the element's next «playing» event never reaches the page
  await p.addInitScript(() => { addEventListener('playing', e => { if (window.__mute) e.stopImmediatePropagation(); }, true); });
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('#pp'); await playing(p); await nowT(p, /آية ١$/);
  await au(p, a => a.pause()); await p.click('#stageBtn'); await p.waitForSelector('#stText.in');
  await p.evaluate(() => { window.__mute = true; });
  await au(p, (a, t) => { a.currentTime = t; a.play(); }, 8.2); // resumed from the lock screen / the car, further on
  await nowT(p, /يُقرأ الآن: .*آية ٣$/);
  await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٣'), null, { timeout: 5000 });
  await p.waitForFunction(() => document.querySelector('#stNum').textContent.startsWith('آية ٤'), null, { timeout: 8000 });
  assert.deepEqual(p.errors, []);
});

test('REC-07 (owner request 2026-12-02): «استمع إلى الإجابة» plays the answer verse cut from its part', async () => {
  const { p } = await page();
  await p.goto(BASE + 'exam/?id=baqarah-1'); await p.waitForSelector('#tab-next');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await card.locator('[data-open]').click();
  const k = [...seqKeys()].indexOf('2:4'); const s = LEAD + VERSE * k;
  await card.locator('[data-ans]').click();
  await p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.currentTime > 0; }, null, { timeout: 10000 });
  await p.waitForTimeout(600);
  const t = await p.evaluate(() => document.querySelector('audio').currentTime);
  assert.ok(t > s - PAUSE - 0.1 && t < s + VERSE, `plays 2:4 (from ${s - PAUSE}), at ${t}`);
  assert.match(await card.locator('[data-ans]').textContent(), /إيقاف/);
  assert.deepEqual(p.errors, []);
});
function* seqKeys() { for (let a = 1; a <= 7; a++) yield `1:${a}`; yield 'bas2'; for (let a = 1; a <= 5; a++) yield `2:${a}`; }

test('REC-07 / AUD-06: on a server that ignores Range requests (the first visit on Cloudflare Pages) the answer still plays from its verse', async () => {
  const { p } = await page();
  // as an MP3, as on the site (a browser seeks differently in it), from a server that sends the whole file
  const mp3 = {};
  await p.route('**/audio/minshawi/*.wav*', async r => {
    const f = path.join(site.dir, new URL(r.request().url()).pathname);
    if (!mp3[f]) { const out = f + '.mp3'; require('node:child_process').execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-b:a', '64k', out]); mp3[f] = fs.readFileSync(out); }
    await r.fulfill({ status: 200, body: mp3[f], headers: { 'content-type': 'audio/mpeg', 'content-length': String(mp3[f].length) } });
  });
  await p.goto(BASE + 'exam/?id=baqarah-1'); await p.waitForSelector('#tab-next');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await card.locator('[data-open]').click();
  const k = [...seqKeys()].indexOf('2:4'); const s = LEAD + VERSE * k;
  await card.locator('[data-ans]').click();
  await p.waitForFunction(lo => { const a = document.querySelector('audio'); return a && !a.paused && a.currentTime > lo; }, s - PAUSE - 0.1, { timeout: 15000 });
  const t = await p.evaluate(() => document.querySelector('audio').currentTime);
  assert.ok(t < s + VERSE, `plays 2:4, at ${t}`);
  assert.equal(await p.evaluate(() => document.querySelector('audio').muted), false);
  assert.deepEqual(p.errors, []);
});

test('RNG-40 «الترديد»: the recitation stops where the reciter stopped, gives the reader the stretch\'s time, then goes on; «أكمل» goes on at once; by voice, the microphone hears the turn', async () => {
  const { p } = await page({ permissions: ['microphone'] });
  // a microphone that hears a quiet room (the test machine has none)
  await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination(); g.gain.value = 0; o.connect(g); g.connect(d); o.start(); window.__voice = v => { g.gain.value = v; }; return d.stream; }; });
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('[data-unit="S"]');
  await pickEcho(p, '1');
  assert.equal(await p.getAttribute('[data-echo="1"]', 'aria-pressed'), 'true');
  assert.deepEqual(await p.$eval('#echoBtn', b => [b.getAttribute('aria-label'), b.textContent, b.hasAttribute('data-on'), b.getAttribute('aria-expanded')]), ['الترديد: مهلة بقدر المقطع', 'مهلة', true, 'false'], 'RNG-46: the chip names the mode; the list closed');
  await p.click('#pp'); await playing(p);
  // the fixture's reciter pauses half-way through each verse (a phrase cue) and between verses
  const turnShown = () => p.waitForSelector('#turn:not([hidden])', { timeout: 12000 });
  await turnShown();
  const t1 = await au(p, a => a.currentTime);
  assert.equal(await au(p, a => a.paused), true, 'held for the reader');
  assert.equal(await p.textContent('#turnT'), 'دورك: ردِّد ما سمعته');
  // about the stretch just heard (at least 1.5 s), then on by itself
  await p.waitForSelector('#turn[hidden]', { state: 'attached', timeout: 6000 }); await playing(p);
  assert.ok(await au(p, a => a.currentTime) >= t1, 'on from where it stopped');
  // «أكمل»: on at once
  await turnShown(); const t2 = Date.now(); await p.click('#turnGo'); await playing(p);
  assert.ok(Date.now() - t2 < 1500, 'on at once');
  assert.equal(await p.locator('#turn').isHidden(), true);
  // kept as the reader's choice
  assert.equal((await prefs(p)).echo, '1');
  // «بلا توقف»: no turn
  await pickEcho(p, '0'); await playing(p);
  await p.waitForTimeout(4000);
  assert.equal(await p.locator('#turn').isHidden(), true); assert.equal(await au(p, a => a.paused), false);
  // by voice: the microphone opens on the tap; the turn says it goes on when the reader is silent; «أكمل» still works
  await pickEcho(p, 'v');
  await turnShown();
  assert.equal(await p.textContent('#turnT'), 'دورك: ردِّد، ويكمل حين تسكت');
  await p.waitForTimeout(3000); assert.equal(await au(p, a => a.paused), true, 'silence alone does not end the turn');
  // the reader repeats (a second of sound), then is silent: on by itself
  await p.evaluate(() => window.__voice(0.3)); await p.waitForTimeout(1000); await p.evaluate(() => window.__voice(0));
  await playing(p); assert.equal(await p.locator('#turn').isHidden(), true);
  // and «أكمل» still works
  await turnShown(); await p.click('#turnGo'); await playing(p);
  assert.deepEqual(p.errors, []);
});

test('RNG-41: by voice, a microphone the phone takes away (a car, a headset) is not opened again; the turn takes the stretch\'s time and the recitation goes on', async () => {
  const { p } = await page({ permissions: ['microphone'] });
  await p.addInitScript(() => {
    window.__asks = 0;
    // iPhone: leaving play-and-record pauses the recitation a moment later
    const sess = { t: 'auto', get type() { return this.t; }, set type(v) { const was = this.t; this.t = v; if (was === 'play-and-record' && v !== was) setTimeout(() => document.querySelector('audio')?.pause(), 600); } };
    Object.defineProperty(navigator, 'audioSession', { value: sess, configurable: true });
    navigator.mediaDevices.getUserMedia = async () => { window.__asks++; const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination(); g.gain.value = 0; o.connect(g); g.connect(d); o.start(); window.__track = d.stream.getAudioTracks()[0]; return d.stream; };
  });
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('[data-unit="S"]');
  await pickEcho(p, 'v');
  await p.click('#pp'); await playing(p);
  await p.waitForFunction(() => window.__track);
  // the car takes the line during the reader's turn: the track ends by itself; the recitation goes on, and stays on
  // although the audio session's change pauses it
  await p.waitForSelector('#turn:not([hidden])', { timeout: 12000 });
  await p.evaluate(() => window.__track.dispatchEvent(new Event('ended')));
  await p.waitForSelector('.toast:has-text("أُغلق الميكروفون")', { timeout: 3000 });
  // (the session's change pauses it 0.6 s after; still on 1.6 s later, or held for the next — timed — turn)
  const t0 = await au(p, x => x.currentTime); await p.waitForTimeout(2200);
  assert.ok(await au(p, x => x.currentTime) > t0 + 1 || !(await p.locator('#turn').isHidden()), 'on after the mic was lost in a turn');
  // the next turn is timed (not by voice), and ends by itself
  await p.waitForSelector('#turn:not([hidden])', { timeout: 12000 });
  assert.equal(await p.textContent('#turnT'), 'دورك: ردِّد ما سمعته');
  await p.waitForSelector('#turn[hidden]', { state: 'attached', timeout: 8000 }); await playing(p);
  // pausing and playing again, or choosing «بصوتك» again, does not open the microphone again
  await p.click('#pp'); await p.waitForTimeout(300); await p.click('#pp'); await playing(p);
  await pickEcho(p, '1'); await pickEcho(p, 'v'); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => window.__asks), 1, 'asked once');
  // a fresh page, the microphone open, during a turn by voice: «بمدة ثابتة» goes on at once and stays on
  await p.reload(); await settle(p); await pickEcho(p, 'v'); await p.click('#pp'); await playing(p);
  await p.waitForSelector('#turn:not([hidden])', { timeout: 12000 });
  await pickEcho(p, '1'); await playing(p); const t1 = await au(p, x => x.currentTime); await p.waitForTimeout(1500);
  assert.ok(await au(p, x => x.currentTime) > t1 + 0.8 || !(await p.locator('#turn').isHidden()), 'on after leaving «بصوتك» in a turn');
  // a fresh page, the microphone open: «بلا توقف» while playing closes it, and the recitation goes on
  await p.reload(); await settle(p); await pickEcho(p, 'v'); await p.click('#pp'); await playing(p);
  await p.waitForFunction(() => window.__track && window.__track.readyState === 'live');
  await pickEcho(p, '0'); const a = await au(p, x => x.currentTime); await p.waitForTimeout(2500);
  assert.equal(await au(p, x => x.paused), false, 'on after «بلا توقف»');
  assert.ok(await au(p, x => x.currentTime) > a + 1, 'still playing');
  assert.deepEqual(p.errors, []);
});

test('RNG-46 (owner 2026-12-23: «الترديد ممكن يتحط في المشغل ايكون واحدة زي السرعة»): «الترديد» is one chip in the player — its list opens over the player (nothing moves, the player keeps its height), a choice closes it and the chip names the mode; keys and Escape; «حتى أُنهي بصوتي» still runs a turn', async () => {
  const { p } = await page({ permissions: ['microphone'] });
  await p.addInitScript(() => {
    window.__ls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__ls.push(e.value); }).observe({ type: 'layout-shift', buffered: true });
    navigator.mediaDevices.getUserMedia = async () => { const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination(); g.gain.value = 0; o.connect(g); g.connect(d); o.start(); return d.stream; };
  });
  await p.goto(BASE + 'range/'); await settle(p);
  // the old panel under the range picker is gone; the chip sits in the player's row with «كرّر» and the speed
  assert.equal(await p.locator('section [data-echo], #textBox').count(), 0);
  assert.deepEqual(await p.$$eval('.nowbar .now .chips > .chip', c => c.map(x => x.id)), ['loop', 'speedBtn', 'echoBtn']);
  assert.match(await p.getAttribute('#echoBtn use', 'href'), /#i-echo$/);
  const geo = () => p.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); return { bar: document.querySelector('.nowbar').getBoundingClientRect().height, y: r('echoBtn').top, loop: r('loop').left, speed: [r('speedBtn').left, r('speedBtn').width], echo: [r('echoBtn').left, r('echoBtn').width], one: Math.abs(r('loop').top - r('echoBtn').top) < 1 }; });
  const g0 = await geo(); assert.ok(g0.one, 'one row');
  assert.deepEqual(await p.$eval('#echoBtn', b => [b.getAttribute('aria-label'), b.textContent, b.hasAttribute('data-on'), b.getAttribute('aria-expanded'), b.getAttribute('aria-controls')]), ['الترديد: بلا توقف', 'الترديد', false, 'false', 'echoes']);
  // opens over the player: inside its card, above the chip; nothing moved and the player is no taller
  await p.evaluate(() => { window.__ls = []; }); await p.click('#echoBtn');
  assert.equal(await p.getAttribute('#echoBtn', 'aria-expanded'), 'true');
  const box = await p.evaluate(() => { const l = document.getElementById('echoes').getBoundingClientRect(), c = document.querySelector('.nowbar .now').getBoundingClientRect(), b = document.getElementById('echoBtn').getBoundingClientRect(); return { inCard: l.top >= c.top && l.left >= c.left - 1 && l.right <= c.right + 1, above: l.bottom <= b.top, n: document.querySelectorAll('#echoes [data-echo]').length, on: document.querySelector('#echoes [aria-pressed=true]').dataset.echo }; });
  assert.deepEqual(box, { inCard: true, above: true, n: 5, on: '0' });
  assert.deepEqual(await geo(), g0, 'nothing moved, the player kept its height');
  // one list at a time: the speeds close it, and a tap elsewhere closes them
  await p.click('#speedBtn'); assert.deepEqual([await p.isHidden('#echoes'), await p.isHidden('#speeds'), await p.getAttribute('#echoBtn', 'aria-expanded')], [true, false, 'false']);
  await p.click('#loop'); assert.equal(await p.isHidden('#speeds'), true); await p.click('#loop');
  // the speeds' list the same way: above its chip, inside the card, nothing moved; Escape and a choice by key give the focus back
  await p.click('#speedBtn');
  assert.deepEqual(await p.evaluate(() => { const r = x => x.getBoundingClientRect(), l = r(document.getElementById('speeds')), c = r(document.querySelector('.nowbar .now')); return [l.bottom <= r(document.getElementById('speedBtn')).top, l.top >= c.top && l.left >= c.left - 1 && l.right <= c.right + 1]; }), [true, true]);
  assert.deepEqual(await geo(), g0, 'speeds: nothing moved'); await p.click('#speedBtn');
  await p.focus('#speedBtn'); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => document.activeElement.dataset.rate), '1');
  await p.keyboard.press('Escape'); assert.deepEqual([await p.isHidden('#speeds'), await p.evaluate(() => document.activeElement.id)], [true, 'speedBtn']);
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); assert.deepEqual([await p.isHidden('#speeds'), await p.evaluate(() => document.activeElement.id)], [true, 'speedBtn']);
  // every mode: the chip names it short and in full, keeps its width; «كرّر» and the speed stay where they are
  for (const [v, t] of SR_ECHO) {
    await p.click('#echoBtn'); await p.click(`#echoes [data-echo="${v}"]`);
    assert.equal(await p.isHidden('#echoes'), true, v + ': a choice closes the list');
    const b = await p.$eval('#echoBtn', b => [b.getAttribute('aria-label'), b.textContent, b.hasAttribute('data-on'), b.scrollWidth <= b.clientWidth]);
    assert.deepEqual(b, ['الترديد: ' + t, v === '0' ? 'الترديد' : SHORT[v], v !== '0', true], v);
    assert.deepEqual(await geo(), g0, v + ': nothing moved');
    assert.equal((await prefs(p)).echo, v, v + ': kept');
  }
  assert.ok((await p.evaluate(() => window.__ls.reduce((a, x) => a + x, 0))) <= 0.001, 'no layout shift');
  // the keyboard: Enter opens and puts the focus on the mode chosen; Escape closes and gives it back; a choice by key too
  await p.focus('#echoBtn'); await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.echo), 'v', 'the last chosen');
  await p.keyboard.press('Escape'); assert.equal(await p.isHidden('#echoes'), true); assert.equal(await p.evaluate(() => document.activeElement.id), 'echoBtn');
  await p.keyboard.press('Enter'); await p.keyboard.press('Shift+Tab'); assert.equal(await p.evaluate(() => document.activeElement.dataset.echo), '2');
  await p.keyboard.press('Enter'); assert.equal(await p.isHidden('#echoes'), true); assert.equal(await p.evaluate(() => document.activeElement.id), 'echoBtn');
  assert.equal(await p.getAttribute('#echoBtn', 'aria-label'), 'الترديد: مهلة مضاعفة');
  // the reviewer's findings (2026-12-23): Escape closes wherever the focus is; a press anywhere else (the title, the
  // footer, the margin) closes; the focus leaving list and chip closes; every option is ≥ 44 px tall
  await p.click('#echoBtn'); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Escape');
  assert.deepEqual([await p.isHidden('#echoes'), await p.evaluate(() => document.activeElement.id)], [true, 'echoBtn'], 'Escape from anywhere');
  for (const at of ['#title', 'footer', 'body']) {
    await p.click('#speedBtn'); await p.click(at, at === 'body' ? { position: { x: 2, y: 2 } } : {});
    assert.deepEqual([await p.isHidden('#speeds'), await p.getAttribute('#speedBtn', 'aria-expanded')], [true, 'false'], 'a press on ' + at + ' closes');
  }
  await p.focus('#echoBtn'); await p.keyboard.press('Enter'); await p.focus('#echoes [data-echo="v"]'); await p.keyboard.press('Tab');
  assert.deepEqual([await p.isHidden('#echoes'), await p.getAttribute('#echoBtn', 'aria-expanded')], [true, 'false'], 'Tab out closes');
  await p.focus('#echoBtn'); await p.keyboard.press('Enter'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Shift+Tab');
  assert.equal(await p.isHidden('#echoes'), false, 'moving inside the list keeps it open'); await p.keyboard.press('Escape');
  for (const [c, l] of [['speedBtn', 'speeds'], ['echoBtn', 'echoes']]) {
    await p.click('#' + c); assert.ok(Math.min(...await p.$$eval(`#${l} .chip`, x => x.map(e => e.getBoundingClientRect().height))) >= 44, l + ': options ≥ 44 px'); await p.click('#' + c);
  }
  assert.ok((await p.evaluate(() => window.__ls.reduce((a, x) => a + x, 0))) <= 0.001, 'still no layout shift');
  // kept across a reload (once written); «حتى أُنهي بصوتي» from the chip still gives the reader his turn
  await p.waitForFunction(() => new Promise(res => { const r = indexedDB.open('khayrukum'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('range:prefs'); g.onsuccess = () => { r.result.close(); res(g.result?.echo === '2'); }; }; }));
  await p.reload(); await settle(p);
  assert.equal(await p.textContent('#echoBtn'), 'مهلتان');
  await p.click('[data-unit="S"]'); await pickEcho(p, 'v'); await p.click('#pp'); await playing(p);
  await p.waitForSelector('#turn:not([hidden])', { timeout: 12000 });
  assert.equal(await p.textContent('#turnT'), 'دورك: ردِّد، ويكمل حين تسكت');
  await p.click('#turnGo'); await playing(p); await p.click('#pp');
  // 320 px: the chip keeps the row to one line with its icon alone (its name stays in `aria-label`); the list fits the card
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(300);
  await p.click('#echoBtn');
  const n = await p.evaluate(() => { const r = x => (typeof x === 'string' ? document.getElementById(x) : x).getBoundingClientRect(), c = r(document.querySelector('.nowbar .now')), l = r('echoes'); return { one: Math.abs(r('loop').top - r('echoBtn').top) < 1, inCard: l.top >= c.top, label: document.getElementById('echoBtn').getAttribute('aria-label'), over: document.documentElement.scrollWidth - innerWidth }; });
  assert.deepEqual(n, { one: true, inCard: true, label: 'الترديد: حتى أُنهي بصوتي', over: 0 });
  assert.ok(Math.min(...await p.$$eval('#echoes .chip', x => x.map(e => e.getBoundingClientRect().height))) >= 44, '320 px: options ≥ 44 px'); await p.click('#echoBtn');
  // large text: at 150 % on 390 px the row stays one line (the chip its icon alone); at 200 % the list scrolls inside itself, on the screen
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { document.documentElement.style.fontSize = '150%'; }); await p.waitForTimeout(300);
  assert.deepEqual(await p.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); return [Math.abs(r('loop').top - r('echoBtn').top) < 1, [...document.querySelectorAll('.mn > .chip')].every(x => x.scrollWidth <= x.clientWidth), document.documentElement.scrollWidth - innerWidth]; }), [true, true, 0], '150 %: one row');
  await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); await p.waitForTimeout(300);
  for (const [c, l] of [['speedBtn', 'speeds'], ['echoBtn', 'echoes']]) {
    await p.click('#' + c);
    const L2 = await p.evaluate(l => { const e = document.getElementById(l), r = e.getBoundingClientRect(); e.scrollTop = 1e4; return { on: r.top >= 0 && r.bottom <= innerHeight, all: e.scrollHeight <= e.clientHeight || e.scrollTop > 0, over: document.documentElement.scrollWidth - innerWidth }; }, l);
    assert.deepEqual(L2, { on: true, all: true, over: 0 }, '200 %: ' + l + ' on the screen, scrolling inside itself'); await p.keyboard.press('Escape');
  }
  assert.deepEqual(p.errors, []);
});

// MSH-22 with MSH-13 (reviewer 2026-12-26: the filled sign lost to the round button's surface — a white sign on a
// near-white button, a dark one on a dark button at night)
test('MSH-13 with MSH-22: a range handed over to a phone held sideways — «أكمل التلاوة» is a filled round sign that can be seen, light and dark; one tap plays', async () => {
  const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
  for (const scheme of ['light', 'dark']) {
    const { ctx, p } = await page({ serviceWorkers: 'block', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, colorScheme: scheme });
    await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
    await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
    await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
    await p.goto(BASE + 'mushaf/?from=1:1&to=1:7&at=1:3&loop=1'); await p.waitForSelector('.mt-pg .w.on', { state: 'attached' }); await p.waitForSelector('#muPlay.primary:not([hidden])');
    assert.equal(await p.evaluate(() => document.body.classList.contains('mt-imm') && !document.body.classList.contains('mt-idle')), true, scheme + ': sideways, the controls shown');
    const look = () => p.evaluate(() => {
      const rgb = c => { const k = document.createElement('canvas'); k.width = k.height = 1; const g = k.getContext('2d', { willReadFrequently: true }); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const L = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const x = document.querySelector('#muPlay'), c = getComputedStyle(x), svg = x.querySelector('svg'), shape = getComputedStyle(svg.querySelector('use')), b = x.getBoundingClientRect(), root = getComputedStyle(document.documentElement), v = n => root.getPropertyValue(n).trim();
      const ink = getComputedStyle(svg).color;   // (the drawing is `currentColor`)
      return { name: x.getAttribute('aria-label'), sign: svg.querySelector('use').getAttribute('href').split('#')[1], cls: x.className, bg: rgb(c.backgroundColor).join(), accent: rgb(v('--accent')).join(), surface: rgb(v('--surface')).join(), ink: rgb(ink).join(), accentInk: rgb(v('--accent-ink')).join(), alpha: c.backgroundColor,
        contrast: +ratio(c.backgroundColor, ink).toFixed(2), onPaper: +ratio(c.backgroundColor, getComputedStyle(document.querySelector('.mt-sp')).backgroundColor).toFixed(2), round: c.borderRadius, w: b.width, h: b.height, fixed: c.position, fill: shape.fill, next: rgb(getComputedStyle(document.querySelector('#muNext')).backgroundColor).join() };
    });
    const a = await look();
    assert.deepEqual([a.name, a.sign], ['أكمل التلاوة', 'i-play'], scheme);
    assert.equal(a.bg, a.accent, `${scheme}: the button is filled with the accent (${a.bg}), not the surface (${a.surface})`); assert.notEqual(a.bg, a.surface);
    assert.equal(a.ink, a.accentInk, `${scheme}: its sign is drawn in the accent's ink`);
    assert.ok(a.contrast >= 3, `${scheme}: the sign on its button, ${a.contrast}:1 (≥ 3:1, WCAG 1.4.11)`);
    assert.ok(a.onPaper >= 3, `${scheme}: the button on the page's paper, ${a.onPaper}:1`);
    assert.deepEqual([a.round, a.w >= 43.9 && a.h >= 43.9, a.fixed, a.next], ['50%', true, 'fixed', a.accent], `${scheme}: round, 44 px, beside the pages, filled as «الصفحة التالية» is`);
    // what is drawn: the pixels at the heart of the button are the accent's or the ink's, never the surface's
    { const b = await p.$eval('#muPlay', x => { const r = x.getBoundingClientRect(); return { x: r.left + 8, y: r.top + 8, width: r.width - 16, height: r.height - 16 }; }), shot = await p.screenshot({ clip: b });
      const px = await p.evaluate(async src => { const im = new Image(); im.src = src; await im.decode(); const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const g = k.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, k.width, k.height).data, seen = new Map(); for (let i = 0; i < d.length; i += 4) { const key = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; seen.set(key, (seen.get(key) || 0) + 1); } return [...seen].sort((x, y) => y[1] - x[1]).slice(0, 2).map(x => x[0]); }, 'data:image/png;base64,' + shot.toString('base64'));
      assert.equal(px[0], a.accent, `${scheme}: most of the button, as drawn, is the accent (${px})`); assert.ok(px.includes(a.accentInk), `${scheme}: and the sign in it is the ink (${px})`); }
    // one tap plays; then it is the pause sign, an ordinary round button (the surface), still readable
    await p.click('#muPlay'); await playing(p); await p.waitForFunction(() => document.querySelector('#muPlay').getAttribute('aria-label') === 'إيقاف مؤقت');
    const b = await look(); assert.deepEqual([b.sign, b.bg, /primary/.test(b.cls)], ['i-pause', b.surface, false], scheme + ': playing — the pause sign on the surface');
    assert.ok(b.contrast >= 3, `${scheme}: the pause sign on its button, ${b.contrast}:1`);
    await p.click('#muPlay'); await p.waitForFunction(() => document.querySelector('audio').paused);
    assert.deepEqual(p.errors, []);
  }
});
