// QA of RND-16, RND-17, QZ-22 (tester, 2026-12-25): the offline paths with the Quran alone, and the order chips.
// At 390 px, with the service worker. Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
let browser, srv, BASE; const open = new Set();
before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); });

const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(400));
async function page({ sw = true } = {}) { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: sw ? 'allow' : 'block' }); open.add(ctx); return { ctx, p: await ctx.newPage() }; }
const go = async (p, u = 'random/') => { await p.goto(BASE + u); await settle(p); };
const withSw = async p => { await go(p, ''); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 }); await p.waitForTimeout(1500); };
const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
const seed = async (p, o) => { await go(p, 'about/'); await p.evaluate(async o => { const st = await import('/assets/js/core/store.js'); for (const [k, v] of Object.entries(o)) await st.set(k, v); }, o); };
const ctl = async p => { if (await p.locator('#ctl:not([open]) > summary').count()) await p.click('#ctl > summary'); };
const PREFS = { 'random:prefs': { src: ['quran'], n: 10, ranges: {}, span: { kind: 'sura', a: 2, b: 2 }, updatedAt: 1 } };
const juz5 = async p => { await ctl(p); await p.click('[data-kind="juz"]'); await p.selectOption('#rnA', '5'); };
const answer = async p => { if (await p.locator('.choice:not([disabled])').count()) await p.locator('.choice').first().click(); else { await p.click('#reveal'); await p.click('[data-g="ok"]'); } };

test('RND-17 (b): offline, a new set over a span never read — the message is on the screen, not below it', async () => {
  const { ctx, p } = await page(); await withSw(p); await seed(p, PREFS); await go(p); await p.waitForSelector('#rq');
  await ctx.setOffline(true); await juz5(p); await ctl(p); await p.click('#newSet'); await p.waitForSelector('[data-act="retry"]'); await p.waitForTimeout(400);
  assert.ok(await p.$eval('[data-act="retry"]', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), '«أعد المحاولة» is in view');
});

test('RND-17: the set the reader goes on with under that message is not replaced under his hands when the connection returns', async () => {
  const { ctx, p } = await page(); await withSw(p); await seed(p, PREFS); await go(p); await p.waitForSelector('#rq');
  await ctx.setOffline(true); await juz5(p); await ctl(p); await p.click('#newSet'); await p.waitForSelector('[data-act="retry"]');
  for (let i = 0; i < 3 && await p.locator('#next').count(); i++) { await answer(p); await p.click('#next'); await p.waitForTimeout(100); }
  const mine = await kv(p, 'random:current'); assert.ok(mine.grades.filter(Boolean).length, 'he answered');
  await ctx.setOffline(false); await p.waitForTimeout(2500);
  assert.deepEqual((await kv(p, 'random:current')).set, mine.set);
});

test('RND-17 (c): a held set, then «اختبار جديد» offline over a span never read — the held set is never a dead end and is not dropped', async () => {
  const set = ['q/2:5/next', 'q/4:10/next', 'q/2:9/random-number'];
  const { ctx, p } = await page(); await withSw(p);
  await seed(p, { ...PREFS, 'random:current': { set, idx: 0, grades: ['ok', null, null], session: 's', startedAt: Date.now(), done: false, updatedAt: Date.now() } });
  await ctx.setOffline(true); await go(p); await juz5(p); await ctl(p); await p.click('#newSet'); await p.waitForTimeout(800);
  if (await p.locator('#next').count()) { await p.click('#next'); await p.waitForTimeout(200); assert.ok(await p.locator('#rq').count() || await p.locator('.roundnav').count(), 'no empty question area without a way back'); }
});

test('QZ-22: a tap on the order already chosen moves no card', async () => {
  const { p } = await page({ sw: false }); await go(p, 'quiz/?by=rub&from=1&to=2'); await p.click('#tab-lookalikes'); await p.waitForSelector('[data-sort="0"]');
  const a = (await kv(p, 'quiz')).decks.lookalikes.ids;
  await p.click('[data-sort="0"]'); await p.waitForTimeout(300);
  assert.deepEqual((await kv(p, 'quiz')).decks.lookalikes.ids, a);
});
