// Usability review 2026-12-22, second list: MSH-18, MSH-19, MTN-09, EX-42, RNG-42, GEN-10, NFR-PERF-07, NFR-A11Y-10.
// «المصحف» gets a stand-in font (its page fonts are not in Git); the player runs on the synthetic tones.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite, ROOT } from '../lib/media-fixture.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');   // (a scratch build: never into dist/ while tests may run)
const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
let browser, srv, srvM, site, BASE, BASEM;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  site = makeSite({ husary: true, muallim: true }); srvM = createServer(site.dir); await new Promise(r => srvM.listen(0, r)); BASEM = `http://localhost:${srvM.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); srvM?.close(); site?.cleanup(); });

async function page(viewport = { width: 390, height: 664 }) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' });
  // (a fetch still in flight when a test closes its context is let go)
  await ctx.route('**/config.json', async r => { try { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; await r.fulfill({ json: x }); } catch { /* closed */ } });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
const imm = p => p.evaluate(() => document.body.classList.contains('mt-imm'));

test('MSH-18: «رجوع» closes «ملء الشاشة» and stays on the page; leaving by the button keeps the history clean', async () => {
  for (const [url, ready, btn] of [['matn/', '.mt-b', '#mtFull'], ['mushaf/', '.mt-pg .w', '#muFull']]) {
    const { ctx, p } = await page();
    await p.goto(BASE + 'about/'); await p.goto(BASE + url); await p.waitForSelector(ready, { state: 'attached' });
    await p.click(btn); await p.waitForFunction(() => document.body.classList.contains('mt-imm'));
    await p.goBack(); await p.waitForFunction(() => !document.body.classList.contains('mt-imm'));
    assert.ok(p.url().includes(url), url + ': still on the page');
    await p.click(btn); await p.waitForFunction(() => document.body.classList.contains('mt-imm'));
    await p.click(btn); await p.waitForFunction(() => !history.state?.imm); assert.equal(await imm(p), false);
    await p.goBack(); await p.waitForURL('**/about/');
    assert.deepEqual(p.errors, []); await ctx.close();
  }
});

test('MSH-19: on a phone the page buttons stay in view; the swipe hint is shown once', async () => {
  for (const [url, ready, next] of [['matn/', '.mt-b', '#mtNext'], ['mushaf/', '.mt-pg .w', '#muNext']]) {
    const { ctx, p } = await page();
    await p.goto(BASE + url); await p.waitForSelector(ready, { state: 'attached' }); await p.waitForSelector('.swh');
    assert.match(await p.textContent('.swh'), /اسحب لتقليب الصفحة/);
    const b = await p.$eval(next, x => { const r = x.getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; });
    assert.ok(b[0] > 0 && b[1] <= b[2] + 1, `${url}: the button ${b[0]}–${b[1]} is inside ${b[2]}`);
    await p.click('.swh'); assert.equal(await p.locator('.swh').count(), 0);
    await p.reload(); await p.waitForSelector(ready, { state: 'attached' }); await p.waitForTimeout(400);
    assert.equal(await p.locator('.swh').count(), 0, url + ': not again');
    assert.deepEqual(p.errors, []); await ctx.close();
  }
});

test('GEN-10: the page box of «المصحف» shows Arabic-Indic digits and reads either kind', async () => {
  const { ctx, p } = await page();
  await p.goto(BASE + 'mushaf/?p=3'); await p.waitForSelector('.mt-pg .w', { state: 'attached' });
  assert.equal(await p.inputValue('#muPg'), '٣');
  assert.deepEqual(await p.$eval('#muPg', x => [x.type, x.inputMode]), ['text', 'numeric']);
  for (const [typed, shown] of [['45', '٤٥'], ['١٢', '١٢']]) {
    await p.fill('#muPg', typed); assert.equal(await p.inputValue('#muPg'), shown);
    await p.press('#muPg', 'Enter'); await p.waitForSelector(`.mt-pg[data-p="${+typed || 12}"]:not(.alt)`);
  }
  await p.fill('#muPg', '9999'); await p.press('#muPg', 'Enter'); assert.equal(await p.inputValue('#muPg'), '١٢');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('MTN-09: the explanation a tap opens is in view', async () => {
  const { ctx, p } = await page();
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(BASE + 'matn/'); await p.waitForSelector('.mt-b'); await p.waitForTimeout(500);
  await p.locator('.mt-pg:not(.alt) .mt-b').first().click(); await p.waitForSelector('#mtBox');
  const g = await p.$eval('#mtBox', x => { const r = x.getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; });
  assert.ok(g[0] < g[2] - 100 && (g[1] <= g[2] + 1 || g[0] <= 1), `the sharh ${g[0]}–${g[1]} in ${g[2]}`);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('EX-42: the opening of an exam has one start button', async () => {
  const { ctx, p } = await page();
  await p.goto(BASE + 'exam/?id=tuhfa'); await p.waitForSelector('#qs .roundnav', { state: 'attached' });
  assert.equal(await p.locator('#qs button.btn.show[data-round]').count(), 1);
  await p.click('#qs button.btn.show[data-round]'); await p.waitForFunction(() => document.querySelector('.rt[aria-selected="true"]').dataset.round !== 'summary');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('NFR-PERF-07: at 1440 px the poem, the exams and «اختبار أي مدى» open without a shift', async () => {
  const { ctx, p } = await page({ width: 1440, height: 900 });
  await p.addInitScript(() => { window.__ls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__ls.push(e.value); }).observe({ type: 'layout-shift', buffered: true }); });
  for (const u of ['matn/', 'exam/?id=baqarah-1', 'exam/?id=tuhfa', 'quiz/']) {
    await p.goto(BASE + u); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1000);
    const cls = await p.evaluate(() => window.__ls.reduce((a, x) => a + x, 0));
    assert.ok(cls <= 0.05, `${u}: CLS ${cls.toFixed(3)}`);
  }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('NFR-A11Y-10: the home link is at least 44 px high', async () => {
  const { ctx, p } = await page();
  for (const u of ['matn/', 'exam/?id=tuhfa', 'settings/']) {
    await p.goto(BASE + u); await p.waitForSelector('#homelink a');
    assert.ok((await p.$eval('#homelink a', x => x.getBoundingClientRect().height)) >= 44, u);
  }
  await ctx.close();
});

test('RNG-42, MAT-07: the player\'s title wraps instead of being cut; the teaching edition is credited by its name', async () => {
  const { ctx, p } = await page({ width: 320, height: 700 });
  await p.goto(BASEM + 'range/'); await p.waitForSelector('[data-mat="muallim"]'); await p.click('[data-mat="muallim"]');
  await p.waitForFunction(() => document.querySelector('#credit').textContent.includes('المصحف المعلّم'));
  await p.evaluate(() => { document.querySelector('#nowT').textContent = 'متوقف عند: سورة الفاتحة – آية ١'; });
  const t = await p.$eval('#nowT', x => [getComputedStyle(x).whiteSpace, x.scrollWidth <= x.clientWidth, x.scrollHeight <= x.clientHeight + 1]);
  assert.deepEqual(t, ['normal', true, true]);
  assert.deepEqual(p.errors, []); await ctx.close();
});
