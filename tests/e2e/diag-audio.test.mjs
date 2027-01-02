// REC-20 «سجل الجهاز» (TST-107), the player's lines (core/audio.js): a pause the page did not ask for, the page hidden,
// «الترديد» hold and release, a media error — on «مشغّل المدى» with synthetic tones (tests/lib/media-fixture.mjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let site, srv, BASE, browser;
before(async () => {
  site = makeSite();
  srv = createServer(site.dir); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
after(async () => { await browser?.close(); srv?.close(); site?.cleanup(); });

async function open() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(BASE + 'range/'); await p.waitForLoadState('networkidle');
  await p.evaluate(async () => { window.__audio = await import('/assets/js/core/audio.js'); });
  return { ctx, p };
}
const playing = p => p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.currentTime > 0.2; }, null, { timeout: 15000 });
/** The stored lines without their times and the page line; the log is emptied. */
const take = p => p.evaluate(async () => {
  const d = await import('/assets/js/core/diag.js'), s = await import('/assets/js/core/store.js'); await d.flush();
  const l = (await s.get(d.K)) || []; await s.del(d.K); return l.map(x => x.slice(13)).filter(x => !x.startsWith('page '));
});
const systemPause = async p => { await p.evaluate(() => document.querySelector('audio').pause()); await p.waitForTimeout(200); };
const pauses = l => l.filter(x => x.startsWith('pause '));

test('REC-20: a pause the page did not ask for is logged; the reader’s own pause and stop are not', async () => {
  const { ctx, p } = await open();
  await p.click('#pp'); await playing(p); await take(p);
  await systemPause(p);
  assert.match(pauses(await take(p)).join(), /^pause \d+\.\d visible$/);
  await p.click('#pp'); await playing(p);
  await p.click('#pp'); await p.waitForTimeout(200);
  assert.deepEqual(pauses(await take(p)), [], 'the reader’s pause');
  await p.click('#pp'); await playing(p);
  await p.evaluate(() => window.__audio.stop()); await p.waitForTimeout(200);
  assert.deepEqual(pauses(await take(p)), [], 'stop()');
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('REC-20: a pause by the system is still logged after the player was stopped', async () => {
  const { ctx, p } = await open();
  await p.click('#pp'); await playing(p);
  await p.evaluate(() => window.__audio.stop()); await p.waitForTimeout(200);
  await p.click('#pp'); await playing(p); await take(p);
  await systemPause(p);
  assert.equal(pauses(await take(p)).length, 1, 'the first system pause after stop() was swallowed');
  await ctx.close();
});

test('REC-20: page hidden, «الترديد» hold and release, media error', async () => {
  const { ctx, p } = await open();
  await p.click('#pp'); await playing(p); await take(p);
  await p.evaluate(() => { window.__audio.setHold({ next: () => null, end: true }); document.querySelector('audio').playbackRate = 4; });
  await p.waitForFunction(() => window.__audio.held(), null, { timeout: 30000 });
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__audio.release()); await p.waitForTimeout(200);
  const l = await take(p);
  assert.ok(l.includes('hold end'), l.join(' | '));
  const ms = +/^release (\d+)$/m.exec(l.join('\n'))?.[1];
  assert.ok(ms >= 350, 'the time held, in ms: ' + ms);
  assert.deepEqual(pauses(l), [], 'the hold is the page’s own pause');
  await p.evaluate(() => { window.__audio.setHold(null); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.match((await take(p)).join('\n'), /^vis hidden (playing|paused)$/m);
  await p.evaluate(() => document.querySelector('audio').dispatchEvent(new Event('error'))); await p.waitForTimeout(500);
  assert.match((await take(p)).join('\n'), /^mediaError \S+ \d+\.\d/m);
  await ctx.close();
});

test('REC-20: a refused microphone is logged with the error name, the message and the time; the audio session changes too', async () => {
  const { ctx, p } = await open();
  await p.evaluate(async () => {
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { type: 'playback' } });
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied by the test', 'NotAllowedError'); };
    const rec = await import('/assets/js/core/recite.js');
    await rec.ear().catch(() => {});
  });
  const l = (await take(p)).join('\n');
  assert.match(l, /^mic ask 30000$/m);
  assert.match(l, /^mic err NotAllowedError: denied by the test \d+$/m);
  assert.match(l, /^session playback>play-and-record$/m);
  assert.match(l, /^session play-and-record>playback$/m);
  await ctx.close();
});
