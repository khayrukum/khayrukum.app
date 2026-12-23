// AUD-53, RNG-45, REC-20 (TST-108, TST-107): the tester's cases beside lock.test.mjs — the silent element after every
// way a turn ends, the lock screen's pause with «silent1», nothing starting by itself once the reader paused, the length
// of a hidden turn, and no database write from a page that is left (DATA-54). Synthetic tones (media fixture).
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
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
async function page(extra) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], serviceWorkers: 'block' }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination(); g.gain.value = 0; o.connect(g); g.connect(d); o.start(); window.__track = d.stream.getAudioTracks()[0]; return d.stream; };
    let hid = false; window.__hide = h => { hid = h; document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); }; // as browsers do
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hid ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid });
    window.__ms = {}; const set = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (k, f) => { window.__ms[k] = f; set(k, f); };
  });
  if (extra) await p.addInitScript(extra);
  return p;
}
async function echoRange(p, echo, way) {
  await p.goto(BASE + 'range/'); await p.waitForLoadState('networkidle');
  if (way) { await p.evaluate(async w => (await import('/assets/js/core/store.js')).set('ui:hold', w), way); await p.reload(); await p.waitForLoadState('networkidle'); }
  await p.waitForTimeout(200);
  await p.click('[data-unit="S"]'); await pickEcho(p, echo); await p.click('#pp');
}
const turnShown = p => p.waitForSelector('#turn:not([hidden])', { timeout: 15000 });
const turnGone = (p, timeout = 12000) => p.waitForSelector('#turn[hidden]', { state: 'attached', timeout });
const mainPlays = p => p.waitForFunction(() => { const a = document.querySelector('audio'); return !a.paused && !/^blob:/.test(a.currentSrc); }, null, { timeout: 8000 });
const view = p => p.evaluate(async () => { const a = await import('/assets/js/core/audio.js'); const els = [...document.querySelectorAll('audio')]; return { n: els.length, silentSounds: els.some(x => !x.paused && /^blob:/.test(x.currentSrc)), recites: a.state().playing, isPlaying: a.isPlaying(), ms: navigator.mediaSession.playbackState }; });
const log = p => p.evaluate(async () => { const d = await import('/assets/js/core/diag.js'), s = await import('/assets/js/core/store.js'); await d.flush(); return ((await s.get(d.K)) || []).join('\n'); });

const ENDS = {
  '«أكمل»': p => p.click('#turnGo'),
  'the page’s ▶': p => p.click('#pp'),
  '«السابق / التالي»': p => p.click('#nextV'),
  '±5 seconds': p => p.click('#fwd5'),
  '«بلا توقف»': p => pickEcho(p, '0'),
  'another range': p => p.click('[data-unit="P"]'),
  'the lock screen’s stop': p => p.evaluate(() => window.__ms.stop()),
  'the lock screen’s next': p => p.evaluate(() => window.__ms.nexttrack())
};
for (const way of ['silent2', 'silent1']) {
  test(`AUD-53 (${way}): however a turn ends, no silent element is left sounding`, async () => {
    for (const [name, end] of Object.entries(ENDS)) {
      const p = await page();
      await echoRange(p, '2', way); await turnShown(p); await p.waitForTimeout(300);
      assert.equal((await view(p)).silentSounds, true, name + ': silence sounds during the turn');
      await end(p); await p.waitForTimeout(400);
      // a new turn may already have begun: look only when none is shown
      if (await p.locator('#turn').isHidden()) { const v = await view(p); assert.equal(v.n, 1, name); assert.equal(v.silentSounds, false, name); }
      assert.match(await log(p), / keep off$/m, name);
      assert.deepEqual(p.errors, [], name);
      await p.context().close();
    }
  });
}

for (const way of ['silent2', 'silent1', 'timer']) {
  test(`AUD-53 (${way}): the lock screen’s pause during a turn shows «paused», and one ▶ goes on`, async () => {
    const p = await page();
    await echoRange(p, '2', way); await turnShown(p); await p.waitForTimeout(400);
    await p.evaluate(() => window.__ms.pause()); await p.waitForTimeout(500);
    const v = await view(p);
    assert.equal(v.n, 1); assert.equal(v.silentSounds, false);
    assert.equal(v.isPlaying, false, 'the player knows it is paused');
    assert.equal(v.ms, 'paused', 'the lock screen offers play');
    await p.click('#pp'); await p.waitForTimeout(700);
    assert.equal((await view(p)).recites, true, 'the page’s ▶ goes on');
    assert.deepEqual(p.errors, []);
  });
}

for (const how of ['the page', 'the lock screen during a turn']) {
  test(`RNG-45: paused from ${how}, then locked (the iPhone ends the hidden microphone): nothing starts by itself`, async () => {
    const p = await page();
    await echoRange(p, 'v'); await p.waitForFunction(() => window.__track);
    if (how === 'the page') { await p.waitForTimeout(800); await p.click('#pp'); } else { await turnShown(p); await p.evaluate(() => window.__ms.pause()); }
    await p.waitForTimeout(2000);
    assert.equal((await view(p)).recites, false);
    await p.evaluate(() => { window.__hide(true); window.__track.stop(); window.__track.dispatchEvent(new Event('ended')); });
    await p.waitForTimeout(2500);
    const v = await view(p);
    assert.equal(v.recites, false, 'still paused'); assert.equal(v.silentSounds, false, 'no turn began'); assert.equal(await p.locator('#turn').isHidden(), true);
  });
}

// lost() in view (the lead's change, 2026-12-23): a headset, a call or a car takes the microphone while the reader has
// paused — the recitation must not start by itself
for (const how of ['the page', 'the lock screen during a turn']) {
  test(`RNG-41/45: paused from ${how}, then the microphone is lost in view: said once, the recitation stays paused`, async () => {
    const p = await page();
    await echoRange(p, 'v'); await p.waitForFunction(() => window.__track);
    if (how === 'the page') { await mainPlays(p); await p.click('#pp'); } else { await turnShown(p); await p.evaluate(() => window.__ms.pause()); }
    await p.waitForTimeout(2000); // past the 1.5 s in which keepOn() lets a paused recitation go on
    assert.equal((await view(p)).recites, false, 'paused');
    const at = await p.evaluate(() => document.querySelector('audio').currentTime);
    await p.evaluate(() => { window.__track.stop(); window.__track.dispatchEvent(new Event('ended')); });
    await p.waitForSelector('.toast:has-text("أُغلق الميكروفون")', { timeout: 3000 });
    await p.waitForTimeout(2500); // keepOn() looks again at 0.4 s and 1.2 s
    const v = await view(p);
    assert.equal(v.recites, false, 'still paused'); assert.equal(v.silentSounds, false); assert.equal(await p.locator('#turn').isHidden(), true);
    assert.equal(await p.evaluate(() => document.querySelector('audio').currentTime), at, 'at the same place');
    assert.deepEqual(p.errors, []);
  });
}

// the car or headset case (RNG-41): the phone pauses the recitation, then takes the microphone a moment later — it goes on
test('RNG-41: paused by the phone, then the microphone is lost in view: the recitation goes on', async () => {
  const p = await page();
  await echoRange(p, 'v'); await p.waitForFunction(() => window.__track);
  await mainPlays(p);
  await p.evaluate(() => document.querySelector('audio').pause());   // not asked by the page: a system pause
  await p.waitForTimeout(300);
  await p.evaluate(() => { window.__track.stop(); window.__track.dispatchEvent(new Event('ended')); });
  await p.waitForFunction(() => !document.querySelector('audio').paused, null, { timeout: 4000 });
  assert.deepEqual(p.errors, []);
});

test('RNG-45: a turn by voice that starts hidden lasts the stretch’s time and a half (as «× ١٫٥»), and its bar stands', async () => {
  const length = async (echo, hide) => {
    const p = await page(); await echoRange(p, echo); await p.waitForTimeout(500);
    if (hide) await p.evaluate(() => window.__hide(true));
    await turnShown(p); const t0 = Date.now(), bar = await p.getAttribute('#turnL', 'style');
    if (hide) { await p.waitForTimeout(1000); assert.equal(await p.getAttribute('#turnL', 'style'), bar, 'the bar is not driven'); }
    await turnGone(p); const ms = Date.now() - t0; await p.context().close(); return ms;
  };
  const timed = await length('1.5', false), hidden = await length('v', true);
  assert.ok(Math.abs(hidden - timed) < 700, `hidden ${hidden} ms, × 1.5 ${timed} ms`);
});

test('REC-20: the waiting lines are written as soon as the page is hidden', async () => {
  const p = await page(); await p.goto(BASE + 'settings/'); await p.waitForLoadState('networkidle');
  await p.evaluate(async () => { const d = await import('/assets/js/core/diag.js'); d.log('first'); await d.flush(); }); // past the page line
  const got = await p.evaluate(async () => {
    const d = await import('/assets/js/core/diag.js'), s = await import('/assets/js/core/store.js');
    d.log('waiting'); window.__hide(true); await new Promise(r => setTimeout(r, 120)); // well before the 300 ms
    return ((await s.get(d.K)) || []).some(l => l.endsWith(' waiting'));
  });
  assert.equal(got, true);
});

test('DATA-54 with REC-20: a page that is left does not reopen the database to write its log', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); open.add(ctx);
  const p = await ctx.newPage(); // the browser's own visibility: a page that is left is «hidden» after «pagehide»
  await p.addInitScript(() => {
    let left = false; addEventListener('pagehide', () => { left = true; });
    const o = indexedDB.open.bind(indexedDB);
    indexedDB.open = (...a) => { if (left) try { localStorage.probe = (localStorage.probe || '') + new Error().stack; } catch { /* none */ } return o(...a); };
  });
  await p.goto(BASE + 'settings/'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(500);
  await p.evaluate(async () => { localStorage.removeItem('probe'); (await import('/assets/js/core/diag.js')).log('waiting'); setTimeout(() => location.reload(), 20); });
  await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => /diag\.js/.test(localStorage.probe || '')), false, 'core/diag.js opened the database after pagehide');
});

test('REC-20 (the step-1 fixes): the player’s own «playback» session is logged; a turn ended by a stop or another item logs its cause', async () => {
  const p = await page(() => Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { type: 'auto' } }));
  await echoRange(p, '2'); await turnShown(p);
  assert.match(await log(p), / session auto>playback$/m);
  await p.evaluate(() => window.__ms.stop()); await p.waitForTimeout(300);
  assert.match(await log(p), / release \d+ stop$/m);
  await p.click('#pp'); await turnShown(p);
  await p.evaluate(() => window.__ms.nexttrack());
  await p.waitForTimeout(300);
  assert.match(await log(p), / release \d+ (seek|start)$/m);
});
