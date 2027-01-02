// AUD-51 (owner 2026-12-20: «الحصري … ابدأ ب١»): a second Quran reciter. In a copy of the site with two recitations
// (the media fixture, its parts under audio/minshawi/ and audio/husary/): Settings offers «قارئ المصحف», the choice is
// kept and «المصحف» plays the chosen reciter; the range player shows one chip per reciter.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let site, srv, BASE, browser; const open = new Set();

before(async () => {
  site = makeSite({ husary: true });
  srv = createServer(site.dir); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); site?.cleanup(); });

async function page() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return p;
}
const kv = (p, k) => p.evaluate(k => new Promise(res => { const r = indexedDB.open('khayrukum'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { r.result.close(); res(g.result); }; }; }), k);

test('AUD-51: Settings offers «قارئ المصحف»; the choice is kept and «المصحف» plays that reciter', async () => {
  const p = await page();
  await p.goto(BASE + 'settings/'); await p.waitForSelector('[data-reciter]');
  assert.deepEqual(await p.$$eval('[data-reciter]', b => b.map(x => [x.dataset.reciter, x.getAttribute('aria-pressed')])), [['minshawi', 'true'], ['husary', 'false']]);
  assert.match(await p.textContent('#audio'), /الشيخ محمود خليل الحصري/);
  await p.click('[data-reciter="husary"]');
  assert.equal(await p.getAttribute('[data-reciter="husary"]', 'aria-pressed'), 'true', 'the screen first');
  let v; for (let i = 0; i < 50 && v !== 'husary'; i++) { v = await kv(p, 'ui:reciter'); if (v !== 'husary') await p.waitForTimeout(100); }
  assert.equal(v, 'husary', 'kept');
  await p.reload(); await p.waitForSelector('[data-reciter]');
  assert.equal(await p.getAttribute('[data-reciter="husary"]', 'aria-pressed'), 'true', 'after a reload');
  // what «المصحف» and the answers by voice play (quranCollection, core/audio-cache.js): the chosen reciter's files
  const got = await p.evaluate(() => import('/assets/js/core/audio-cache.js').then(m => m.quranCollection()).then(c => [c.meta.id, c.items[0].src]));
  assert.deepEqual(got, ['husary', 'audio/husary/f1.wav']);
  assert.deepEqual(p.errors, []);
});

test('AUD-51: the range player shows one chip per reciter, each with its name', async () => {
  const p = await page();
  await p.goto(BASE + 'range/'); await p.waitForSelector('[data-mat]:not([hidden])');
  const chips = await p.$$eval('[data-mat]', b => b.map(x => [x.dataset.mat, x.textContent, x.disabled, x.hidden]));
  // RNG-44: under «القارئ», by name; the Tuhfa is not offered here (the hub chose the Quran)
  assert.deepEqual(chips.filter(c => c[0] !== 'tuhfa'), [['minshawi', 'المنشاوي', false, false], ['husary', 'الحصري', false, false]]);
  assert.equal(chips.find(c => c[0] === 'tuhfa')[3], true); assert.equal(await p.textContent('#matL'), 'القارئ');
  await p.click('[data-mat="husary"]'); await p.click('#pp');
  await p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused; }, null, { timeout: 15000 });
  assert.match(await p.evaluate(() => document.querySelector('audio').src), /\/audio\/husary\//);
  assert.deepEqual(p.errors, []);
});

test('AUD-51 (owner 2026-12-21): one choice of reciter — a recent range and «تابِع في المصحف» follow it', async () => {
  const p = await page();
  await p.context().route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  // a range heard with al-Minshawi
  await p.goto(BASE + 'range/'); await p.waitForSelector('[data-mat]:not([hidden])');
  await p.click('[data-mat="minshawi"]'); await p.click('[data-unit="S"]'); await p.click('#pp');
  await p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused; }, null, { timeout: 15000 });
  await p.click('#pp'); await p.waitForTimeout(300);
  // al-Husary chosen in Settings: the range page opens on him, and the recent range plays his recitation
  await p.goto(BASE + 'settings/'); await p.waitForSelector('[data-reciter]'); await p.click('[data-reciter="husary"]');
  let v; for (let i = 0; i < 50 && v !== 'husary'; i++) { v = await kv(p, 'ui:reciter'); if (v !== 'husary') await p.waitForTimeout(100); }
  await p.goto(BASE + 'range/'); await p.waitForSelector('[data-mat]:not([hidden])');
  assert.equal(await p.getAttribute('[data-mat="husary"]', 'aria-pressed'), 'true', 'the range page opens on the reciter chosen');
  await p.waitForSelector('[data-recent]', { state: 'attached' });
  await p.evaluate(() => document.querySelector('[data-recent]').click());
  await p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused; }, null, { timeout: 15000 });
  assert.match(await p.evaluate(() => document.querySelector('audio').src), /\/audio\/husary\//, 'a recent range plays the reciter chosen now');
  // «تابِع في المصحف» carries the range's reciter
  await p.waitForFunction(() => /[?&]r=husary/.test(document.querySelector('#toMushaf')?.href || ''), null, { timeout: 5000 });
  // and a Quran chip chosen here is the choice of Settings too
  await p.click('[data-mat="minshawi"]');
  v = null; for (let i = 0; i < 50 && v !== 'minshawi'; i++) { v = await kv(p, 'ui:reciter'); if (v !== 'minshawi') await p.waitForTimeout(100); }
  assert.equal(v, 'minshawi');
  assert.deepEqual(p.errors, []);
});

test('AUD-52: a second edition of one reciter is named by its edition, in Settings and in the range player', async () => {
  const s2 = makeSite({ husary: true, muallim: true }); const v2 = createServer(s2.dir); await new Promise(r => v2.listen(0, r));
  const B2 = `http://localhost:${v2.address().port}/`;
  try {
    const p = await page();
    await p.goto(B2 + 'settings/'); await p.waitForSelector('[data-reciter]');
    assert.deepEqual(await p.$$eval('[data-reciter]', b => b.map(x => [x.dataset.reciter, x.textContent])),
      [['minshawi', 'الشيخ محمد صديق المنشاوي'], ['husary', 'الشيخ محمود خليل الحصري – المصحف المرتل'], ['muallim', 'الشيخ محمود خليل الحصري – المصحف المعلّم']]);
    await p.goto(B2 + 'range/'); await p.waitForSelector('[data-mat]:not([hidden])');
    assert.deepEqual((await p.$$eval('[data-mat]', b => b.map(x => [x.dataset.mat, x.textContent]))).filter(c => c[0] !== 'tuhfa'),
      [['minshawi', 'المنشاوي'], ['husary', 'الحصري'], ['muallim', 'الحصري المعلّم']]);   // RNG-44: by name under «القارئ»
    await p.click('[data-mat="muallim"]'); await p.waitForFunction(() => document.querySelector('#credit').textContent === 'تلاوة الشيخ محمود خليل الحصري – المصحف المعلّم'); // MAT-07
    await p.click('[data-unit="S"]'); await p.click('#pp');
    await p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused; }, null, { timeout: 15000 });
    assert.match(await p.evaluate(() => document.querySelector('audio').src), /\/audio\/muallim\//);
    assert.deepEqual(p.errors, []);
  } finally { v2.close(); s2.cleanup(); }
});
