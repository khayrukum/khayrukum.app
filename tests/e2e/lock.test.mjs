// AUD-53, RNG-45 (TST-108): «الترديد» with the screen locked. A locked iPhone suspends a page with nothing sounding, so
// a turn's timer never fired: while a turn waits a second, silent element loops (or the same element plays silence,
// or nothing — chosen on /admin/ «تجربة الشاشة المقفلة»); the lock screen keeps the player («playing»); its pause ends
// the turn. A hidden page's turn by voice takes the stretch's time and a half. Synthetic tones (media fixture).
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let site, srv, BASE, browser; const open = new Set();
const PW = 'كلمة-الاختبار', HASH = crypto.createHash('sha256').update(PW).digest('hex');

before(async () => {
  site = makeSite();
  srv = createServer(site.dir); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); site?.cleanup(); });

// RNG-46: «الترديد» is a chip in the player; its modes are in the list it opens
const pickEcho = async (p, v) => { if (await p.isHidden('#echoes')) await p.click('#echoBtn'); await p.click(`#echoes [data-echo="${v}"]`); };
async function page(extra) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], serviceWorkers: 'block' }); open.add(ctx);
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.admin = { hash: HASH }; r.fulfill({ json: x }); });
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(() => {
    // the most <audio> elements ever in the page at once
    window.__most = 0; new MutationObserver(() => { window.__most = Math.max(window.__most, document.querySelectorAll('audio').length); }).observe(document, { childList: true, subtree: true });
    // a microphone that hears a quiet room (the test machine has none)
    navigator.mediaDevices.getUserMedia = async () => { const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination(); g.gain.value = 0; o.connect(g); g.connect(d); o.start(); window.__track = d.stream.getAudioTracks()[0]; return d.stream; };
    // the phone locked / unlocked
    let hid = false; window.__hide = h => { hid = h; document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); }; // bubbles, as browsers' own: the log's flush listens on the window
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hid ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid });
    // the lock screen's buttons, as the test can press them
    window.__ms = {}; const set = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (k, f) => { window.__ms[k] = f; set(k, f); };
  });
  if (extra) await p.addInitScript(extra);
  return p;
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(200));
const playing = p => p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.readyState >= 2; }, null, { timeout: 15000 });
const turnShown = p => p.waitForSelector('#turn:not([hidden])', { timeout: 12000 });
const turnGone = (p, timeout = 8000) => p.waitForSelector('#turn[hidden]', { state: 'attached', timeout });
const audios = p => p.evaluate(() => [...document.querySelectorAll('audio')].map(a => ({ paused: a.paused, loop: a.loop, src: a.currentSrc || a.src })));
const ms = p => p.evaluate(() => navigator.mediaSession.playbackState);
// /admin/: the password once on this device (ADM-01)
async function admin(p) { await p.waitForTimeout(600); /* the log is written after the UI (REC-20) */ await p.goto(BASE + 'admin/'); await p.waitForSelector('#pw, #hold'); if (await p.locator('#pw').count()) { await p.fill('#pw', PW); await p.click('#gate button'); } await p.waitForSelector('#hold [data-hold]'); }
async function chooseHold(p, k, was) {
  await admin(p);
  assert.equal(await p.getAttribute(`#hold [data-hold="${was}"]`, 'aria-pressed'), 'true', 'the way chosen before (by default «silent2»)');
  await p.click(`#hold [data-hold="${k}"]`);
  assert.equal(await p.getAttribute(`#hold [data-hold="${k}"]`, 'aria-pressed'), 'true');
  assert.equal(await p.locator('#hold [aria-pressed="true"]').count(), 1);
  await p.waitForTimeout(600); // kept, and its log line written
}
async function echoRange(p, echo) {
  await p.goto(BASE + 'range/'); await settle(p);
  await p.click('[data-unit="S"]'); await pickEcho(p, echo);
  await p.click('#pp'); await playing(p);
}

test('AUD-53: during a turn a second, silent element loops and the lock screen says «playing»; it is gone after; the lock screen\'s pause ends the turn, play goes on; «بلا توقف» never makes one', async () => {
  const p = await page();
  await echoRange(p, '1');
  await turnShown(p);
  await p.waitForFunction(() => document.querySelectorAll('audio').length === 2 && !document.querySelectorAll('audio')[1].paused, null, { timeout: 3000 });
  const [main, quiet] = await audios(p);
  assert.equal(main.paused, true, 'the recitation stays paused at its place');
  assert.ok(/f\d\.wav$/.test(main.src), 'and keeps its file');
  assert.ok(quiet.src.startsWith('blob:') && quiet.loop, 'the silent clip, looped, from a blob');
  assert.equal(await ms(p), 'playing', 'the lock screen keeps the player');
  const t1 = await p.evaluate(() => document.querySelector('audio').currentTime);
  // the turn ends by itself: the silent element goes, the recitation goes on from where it stopped
  await turnGone(p); await playing(p);
  assert.equal(await p.evaluate(() => document.querySelectorAll('audio').length), 1);
  assert.ok(await p.evaluate(() => document.querySelector('audio').currentTime) >= t1, 'on from where it stopped');
  assert.equal(await ms(p), 'playing');
  // the lock screen's pause during a turn (the Media Session handler calls audio.pause): the turn ends, all is quiet
  await turnShown(p);
  await p.evaluate(async () => (await import('/assets/js/core/audio.js')).pause());
  await turnGone(p, 2000);
  assert.equal(await p.evaluate(() => document.querySelectorAll('audio').length), 1, 'the silent element went with the turn');
  assert.equal(await ms(p), 'paused');
  await p.waitForTimeout(3000);
  assert.equal(await p.evaluate(() => document.querySelector('audio').paused), true, 'stays paused: no timer let it go on');
  // and its play goes on as «أكمل»
  await p.evaluate(async () => (await import('/assets/js/core/audio.js')).resume()); await playing(p);
  assert.equal(await p.locator('#turn').isHidden(), true);
  // «بلا توقف»: no second element, ever
  await pickEcho(p, '0'); await playing(p);
  await p.evaluate(() => { window.__most = document.querySelectorAll('audio').length; });
  await p.waitForTimeout(5000);
  assert.equal(await p.evaluate(() => window.__most), 1, 'one element only');
  assert.equal(await p.evaluate(() => document.querySelector('audio').paused), false);
  assert.deepEqual(p.errors, []);
});

test('RNG-45: the phone locked during a turn by voice — the turn takes the stretch\'s time and a half, the next stretch plays; a microphone ended while hidden is not «lost» and is heard again in view', async () => {
  const p = await page();
  await echoRange(p, 'v');
  await p.waitForFunction(() => window.__track);
  // in view, a silent reader keeps the turn (TST-102); locked, it ends after the stretch's time and a half
  await turnShown(p); await p.waitForTimeout(2500);
  assert.equal(await p.evaluate(() => document.querySelector('audio').paused), true, 'in view: waits for the voice');
  await p.evaluate(() => window.__hide(true));
  await turnGone(p, 6000); await playing(p);
  // the next turn starts while hidden: timed as well
  await turnShown(p); const t0 = Date.now(); await turnGone(p, 8000); await playing(p);
  assert.ok(Date.now() - t0 < 7000, 'timed, not the voice\'s long wait');
  // iPhone: the microphone of a hidden page ends — not «lost» (no notice), and opened again back in view
  await p.evaluate(() => { const t = window.__track; window.__track = null; t.stop(); t.dispatchEvent(new Event('ended')); });
  await p.waitForTimeout(400);
  assert.equal(await p.locator('.toast:has-text("أُغلق الميكروفون")').count(), 0, 'not told the microphone was lost');
  await p.evaluate(() => window.__hide(false));
  await p.waitForFunction(() => window.__track && window.__track.readyState === 'live', null, { timeout: 5000 });
  await turnShown(p); assert.equal(await p.textContent('#turnT'), 'دورك: ردِّد، ويكمل حين تسكت');
  assert.deepEqual(p.errors, []);
});

test('AUD-53: the other two ways on /admin/ — «silent1» plays the silence in the same element and goes back to its place; «timer» adds nothing; each is in «سجل الجهاز»', async () => {
  const p = await page();
  await chooseHold(p, 'silent1', 'silent2');
  await echoRange(p, '1');
  await turnShown(p);
  await p.waitForFunction(() => /^blob:/.test(document.querySelector('audio').currentSrc) && !document.querySelector('audio').paused, null, { timeout: 3000 });
  assert.equal(await p.evaluate(() => document.querySelectorAll('audio').length), 1);
  assert.equal(await ms(p), 'playing');
  // the button's state, not its glyph (the redesign draws an icon)
  assert.equal(await p.getAttribute('#pp', 'data-s'), 'play', 'the page shows the turn as today: play, not pause');
  await turnGone(p);
  await p.waitForFunction(() => /f\d\.wav$/.test(document.querySelector('audio').currentSrc) && !document.querySelector('audio').paused, null, { timeout: 8000 });
  await chooseHold(p, 'timer', 'silent1');
  await echoRange(p, '1');
  await p.evaluate(() => { window.__most = document.querySelectorAll('audio').length; });
  await turnShown(p); await turnGone(p); await playing(p);
  assert.equal(await p.evaluate(() => window.__most), 1, 'no silent element');
  await admin(p); await p.waitForFunction(() => document.querySelector('#diagT')?.value.length > 0);
  const log = await p.inputValue('#diagT');
  for (const re of [/ keep mode silent1/, / keep silent1/, / keep off/, / keep mode timer/, / keep timer/, / hold \d/, / release \d+/]) assert.match(log, re);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nothing wider than the phone');
  assert.deepEqual(p.errors, []);
});

test('REC-20 with AUD-53: a turn ended by a seek is logged with its cause; the lines are written at once when the page is hidden; «انسخ السجل» says when the copy failed', async () => {
  const p = await page();
  await echoRange(p, '1');
  await turnShown(p);
  await p.evaluate(async () => (await import('/assets/js/core/audio.js')).seek(0.5));
  await p.evaluate(() => window.__hide(true)); await p.waitForTimeout(100); // well before the 300 ms of REC-20
  const log = await p.evaluate(async () => { const s = await import('/assets/js/core/store.js'); return ((await s.get('diag:log')) || []).join('\n'); });
  assert.match(log, / hold \d/); assert.match(log, / release \d+ seek$/m);
  await p.evaluate(() => window.__hide(false));
  // the copy refused (no clipboard, no execCommand): the page says so, and does not claim it copied
  await admin(p);
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } }); document.execCommand = () => false; });
  await p.waitForFunction(() => document.querySelector('#diagT')?.value.length > 0);
  await p.click('#diagCopy');
  await p.waitForSelector('.toast:has-text("تعذّر النسخ")', { timeout: 3000 });
  assert.equal(await p.locator('.toast:has-text("نُسخ")').count(), 0);
  assert.deepEqual(p.errors, []);
});

// iOS's rule (WebKit): play() is refused (NotAllowedError) to a media element never started while a tap is handled
const IOS = () => {
  const P = HTMLMediaElement.prototype, play = P.play, ok = new WeakSet(); window.__refused = 0;
  P.play = function () {
    const e = window.event; if (e && e.isTrusted && /^(click|touchend|pointerup|mouseup|keydown)$/.test(e.type)) ok.add(this);
    if (!ok.has(this)) { window.__refused++; return Promise.reject(new DOMException('refused', 'NotAllowedError')); }
    return play.call(this);
  };
};
const log = p => p.evaluate(async () => { const d = await import('/assets/js/core/diag.js'), s = await import('/assets/js/core/store.js'); await d.flush(); return ((await s.get(d.K)) || []).join('\n'); });

test('AUD-53 «silent2» under the iPhone\'s rule: the second element, started in the tap on play, sounds in every turn; a system pause of it is logged and ends the turn; the lock screen\'s ±5 s ends the turn and goes on', async () => {
  const p = await page(IOS);
  await echoRange(p, '1');
  const sounds = () => p.waitForFunction(() => document.querySelectorAll('audio').length === 2 && !document.querySelectorAll('audio')[1].paused, null, { timeout: 3000 });
  await turnShown(p); await sounds(); assert.equal(await ms(p), 'playing');
  await turnGone(p); await playing(p);
  // the next turn, started by a timer, uses the same element: it sounds too
  await turnShown(p); await sounds();
  assert.equal(await p.evaluate(() => window.__refused), 0, 'no play() refused: the silence was started in the tap');
  // the system pauses the silence (a call, Siri): written in «سجل الجهاز», and the turn ends (review 2026-12-23)
  await p.evaluate(() => document.querySelectorAll('audio')[1].pause());
  await turnGone(p, 2000);
  const l = await log(p);
  for (const re of [/ keep unlock$/m, / keep silent2$/m, / pause keep visible$/m]) assert.match(l, re);
  // play goes on (the same element, still allowed), and the next turn sounds again
  await p.evaluate(async () => (await import('/assets/js/core/audio.js')).resume()); await playing(p);
  await turnShown(p); await sounds();
  assert.equal(await p.evaluate(() => window.__refused), 0);
  // the lock screen's +5 s: the turn ends and the recitation goes on, as «التالي»
  await p.evaluate(() => window.__ms.seekforward({ seekOffset: 5 }));
  await p.waitForFunction(() => { const a = document.querySelectorAll('audio'); return a.length === 1 && !a[0].paused; }, null, { timeout: 3000 });
  assert.match(await log(p), / release \d+ (seek|start)$/m);
  assert.deepEqual(p.errors, []);
});

// AUD-53 (review 2026-12-23): a call, Siri, headphones pulled out or a car gone pause the silence; the turn's timer
// then let the recitation go on by itself, perhaps on the phone's speaker
test('AUD-53: the system pausing the silence during a turn ends the turn — the recitation stays paused when the turn\'s time is up, in both ways; play goes on', async () => {
  const p = await page();
  const quiet = async () => {
    await turnGone(p, 2000);
    assert.equal(await ms(p), 'paused');
    await p.waitForTimeout(5000); // longer than any turn of the fixture
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('audio')].every(a => a.paused)), true, 'nothing plays by itself');
    assert.equal(await p.evaluate(() => document.querySelectorAll('audio').length), 1, 'the silent element went with the turn');
    assert.ok(/f\d\.wav$/.test(await p.evaluate(() => document.querySelector('audio').currentSrc)), 'the recitation is back in its element, at its place');
    assert.equal(await p.locator('#turn').isHidden(), true);
    await p.evaluate(async () => (await import('/assets/js/core/audio.js')).resume()); await playing(p);
  };
  // «silent2»: the second element is paused by the system
  await echoRange(p, '1');
  await turnShown(p);
  await p.waitForFunction(() => document.querySelectorAll('audio').length === 2 && !document.querySelectorAll('audio')[1].paused, null, { timeout: 3000 });
  await p.evaluate(() => document.querySelectorAll('audio')[1].pause());
  await quiet();
  // «silent1»: the same element, playing the silence, is paused by the system
  await chooseHold(p, 'silent1', 'silent2');
  await echoRange(p, '1');
  await turnShown(p);
  await p.waitForFunction(() => /^blob:/.test(document.querySelector('audio').currentSrc) && !document.querySelector('audio').paused, null, { timeout: 3000 });
  await p.evaluate(() => document.querySelector('audio').pause());
  await quiet();
  const l = await log(p);
  assert.match(l, / pause keep visible$/m); assert.match(l, / release \d+ pause$/m);
  assert.deepEqual(p.errors, []);
});

test('AUD-53 «timer»: nothing sounds during a turn, so the lock screen says «paused» (the truth), and the turn still ends by itself', async () => {
  const p = await page();
  await p.goto(BASE + 'range/'); await settle(p);
  await p.evaluate(async () => (await import('/assets/js/core/store.js')).set('ui:hold', 'timer')); await p.reload(); await settle(p);
  await p.click('[data-unit="S"]'); await pickEcho(p, '1'); await p.click('#pp'); await playing(p);
  await turnShown(p); await p.waitForTimeout(300);
  assert.equal(await ms(p), 'paused');
  assert.equal(await p.evaluate(() => document.querySelectorAll('audio').length), 1);
  await turnGone(p); await playing(p);
  assert.deepEqual(p.errors, []);
});
