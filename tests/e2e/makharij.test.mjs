// TST-148: MTN-14, OFF-05d, ADM-09 — the drawing of the makharij in the sharh, on the page. Needs dist/ (npm run build) or KH_DIST.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { ROOT, read } from '../lib/tanzil.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const D = read('site/data/jazariyya/makharij.json'), SH = read('site/data/jazariyya/sharh.json');
const of = b => D.groups.filter(g => g.abyat.includes(b)).flatMap(g => g.letters);

async function open(f, o = {}) {
  const browser = await chromium.launch(), srv = createServer(DIST); await new Promise(r => srv.listen(0, r));
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', ...o }), p = await ctx.newPage();
    // every frame asked for is counted, before any script of the page
    await p.addInitScript(() => { window.__raf = 0; const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = c => { window.__raf++; return r(c); }; });
    const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await f(p, `http://localhost:${srv.address().port}/`, ctx, errors);
  } finally { await browser.close(); srv.close(); }
}
const at = async (p, base, b) => { await p.goto(`${base}matn/?m=jazariyya&b=${b}`); await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), SH.abyat[b].m); };
const frames = p => p.evaluate(async () => { const a = window.__raf; await new Promise(r => setTimeout(r, 400)); return window.__raf - a; });
const pose = p => p.getAttribute('[data-e=tg]', 'd');

test('MTN-14 a: each bayt 10–19 has the letters it names, bayt 9 all of them by makhraj; no other bayt and no other poem has a drawing', { timeout: 120000 }, () => open(async (p, base, ctx, errors) => {
  for (let b = 10; b <= 19; b++) {
    await at(p, base, b); await p.waitForSelector('#mtMk svg');
    assert.deepEqual(await p.$$eval('#mtMk .chip', xs => xs.map(x => x.textContent)), of(b).map(l => l.ch), 'bayt ' + b);
    assert.equal(await p.textContent('#mtBox > p >> nth=2'), SH.abyat[b].m, 'the explanation stands before it');
  }
  await at(p, base, 9); await p.waitForSelector('#mtMk select');
  assert.equal(await p.locator('#mtMk option').count(), 17);
  for (let i = 0; i < 17; i++) { await p.selectOption('#mtMk select', String(i)); assert.deepEqual(await p.$$eval('#mtMk .chip', xs => xs.map(x => x.textContent)), D.groups[i].letters.map(l => l.ch)); }
  for (const b of [8, 20]) { await at(p, base, b); await p.waitForTimeout(300); assert.equal(await p.locator('#mtMk').count(), 0, 'bayt ' + b); }
  const asked = []; p.on('request', r => asked.push(r.url())); await p.goto(base + 'matn/?b=3'); await p.waitForSelector('#mtBox a, #mtBox p'); await p.waitForTimeout(300);
  assert.equal(await p.locator('#mtMk').count(), 0); assert.ok(!asked.some(u => /makharij/.test(u)), 'the Tuhfa asks for no such file');
  assert.deepEqual(errors, []);
}));

for (const [w, h] of [[390, 844], [320, 664], [844, 390]]) test(`MTN-14 b: ${w}×${h}: every letter tapped keeps the box open and moves nothing; the caption fits its place; nothing is wider than the box`, { timeout: 120000 }, () => open(async (p, base, ctx, errors) => {
  for (let b = 9; b <= 19; b++) {
    await at(p, base, b); await p.waitForSelector('#mtMk svg');
    await p.evaluate(() => document.querySelector('#mtMk .chips').scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(100);
    const geo = () => p.evaluate(() => { const r = e => { const q = document.querySelector(e).getBoundingClientRect(); return [q.top, q.height].map(Math.round); }; return JSON.stringify([scrollY, document.querySelector('#mtSh').scrollTop, r('#mtBox'), r('#mtMk svg'), r('#mtMk .chips'), r('#mtMk [data-e=cap]')]); });
    const g0 = await geo(), n = await p.locator('#mtMk .chip').count(), caps = new Set();
    for (let i = 0; i < n; i++) {
      await p.locator('#mtMk .chip').nth(i).evaluate(e => e.click());
      assert.equal(await geo(), g0, `bayt ${b}, letter ${i}: nothing moves`);
      const d = await p.evaluate(i => { const m = document.querySelector('#mtMk'), box = document.querySelector('#mtBox').getBoundingClientRect(), c = m.querySelector('[data-e=cap]'), r = document.createRange(); r.selectNodeContents(c); return { on: [...m.querySelectorAll('.chip')].map(x => x.getAttribute('aria-pressed')), cap: c.textContent, over: r.getBoundingClientRect().height - c.getBoundingClientRect().height, name: m.querySelector('svg').getAttribute('aria-label'), small: [...m.querySelectorAll('button,select')].some(x => x.getBoundingClientRect().height < 44), wide: m.getBoundingClientRect().right > box.right || m.getBoundingClientRect().left < box.left || document.documentElement.scrollWidth > innerWidth }; }, i);
      assert.deepEqual(d.on, Array.from({ length: n }, (_, k) => String(k === i)));
      assert.ok(d.over <= 1, `bayt ${b}, letter ${i}: the caption is ${d.over}px too tall`); assert.ok(d.cap && d.name); assert.equal(d.wide, false); assert.equal(d.small, false, 'targets of 44 px');
      caps.add(d.cap);
    }
    assert.equal(caps.size, n, 'each letter has its words');
  }
  // the drawing and its letters are seen together inside the box, also in the low one of a phone held sideways
  if (h < w) for (const b of [9, 13]) {
    await at(p, base, b); await p.waitForSelector('#mtMk svg'); await p.evaluate(() => document.querySelector('#mtMk svg').scrollIntoView({ block: 'end', behavior: 'instant' })); await p.waitForTimeout(100);
    const v = await p.evaluate(() => { const r = e => document.querySelector(e).getBoundingClientRect(), s = r('#mtSh'); return ['#mtMk svg', '#mtMk .chips'].map(e => r(e).top >= s.top - 1 && r(e).bottom <= Math.min(s.bottom, innerHeight) + 1); });
    assert.deepEqual(v, [true, true], `bayt ${b}: the drawing and the letters whole together`);
  }
  // a real tap on a chip and on the button: the box stays (MTN-12)
  await at(p, base, 17); await p.waitForSelector('#mtMk .chip'); await p.locator('#mtMk .chip').nth(1).tap(); await p.locator('#mtMk [data-e=pp]').tap();
  assert.equal(await p.locator('#mtBox').count(), 1); assert.deepEqual(errors, []);
}, { viewport: { width: w, height: h } }));

test('MTN-14 c: with less motion asked for it stands still in the letter\'s pose until «شغّل»; otherwise it plays, and rests when the box closes or the drawing is scrolled away', { timeout: 120000 }, async () => {
  await open(async (p, base, ctx, errors) => {
    await at(p, base, 12); await p.waitForSelector('#mtMk svg'); await p.locator('#mtMk svg').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
    assert.equal(await frames(p), 0); const a = await pose(p); await p.waitForTimeout(200); assert.equal(await pose(p), a);
    await p.tap('#mtMk [data-e=pp]'); assert.ok(await frames(p) > 5); assert.notEqual(await pose(p), a);
    await p.tap('#mtMk [data-e=pp]'); assert.equal(await frames(p), 0); assert.deepEqual(errors, []);
  });
  await open(async (p, base, ctx, errors) => {
    await at(p, base, 12); await p.waitForSelector('#mtMk svg'); await p.locator('#mtMk svg').scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
    assert.ok(await frames(p) > 5, 'it plays');
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300);
    if (await p.evaluate(() => document.querySelector('#mtMk svg').getBoundingClientRect().top > innerHeight)) assert.equal(await frames(p), 0, 'scrolled away');
    await p.locator('#mtMk svg').scrollIntoViewIfNeeded(); await p.waitForTimeout(700); assert.ok(await frames(p) > 5, 'and goes on');
    await p.keyboard.press('Escape'); await p.waitForTimeout(500); assert.equal(await p.locator('#mtMk').count(), 0); assert.equal(await frames(p), 0, 'closed'); assert.deepEqual(errors, []);
  }, { reducedMotion: 'no-preference' });
});

test('MTN-14 e: the arrow keys in the drawing turn no page; drawings that come after the sharh leave the focus and the box alone', { timeout: 60000 }, () => open(async (p, base, ctx, errors) => {
  let let_go; const held = new Promise(r => { let_go = r; });
  await ctx.route('**/makharij.json', async r => { await held; await r.continue(); });
  await at(p, base, 13); await p.focus('#mtShX'); assert.equal(await p.locator('#mtMk').count(), 0);
  let_go(); await p.waitForSelector('#mtMk svg'); assert.equal(await p.evaluate(() => document.activeElement.id), 'mtShX');
  await p.focus('#mtMk .chip'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100);
  assert.equal(await p.locator('#mtMk').count(), 1); assert.deepEqual(errors, []);
}, { serviceWorkers: 'block' }));

test('MTN-14 d, OFF-05d: opened once online it is there offline; a file that does not come leaves the sharh as it was', { timeout: 120000 }, async () => {
  await open(async (p, base, ctx, errors) => {
    await at(p, base, 14); await p.waitForSelector('#mtMk svg');
    assert.ok(await p.evaluate(async () => { const end = Date.now() + 45000; while (Date.now() < end) { if (await (await caches.open('khayr-data-v1')).match(new URL('../data/jazariyya/makharij.json', location.href).href)) return true; await new Promise(r => setTimeout(r, 200)); } return false; }), 'kept');
    await ctx.setOffline(true); await at(p, base, 14); await p.waitForSelector('#mtMk svg');
  });
  await open(async (p, base, ctx) => {
    await ctx.route('**/makharij.json', r => r.abort()); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await at(p, base, 14); await p.waitForTimeout(400); assert.equal(await p.locator('#mtMk').count(), 0); assert.deepEqual(errs, []);
  }, { serviceWorkers: 'block' });
});

test('ADM-09: /admin/ lists the seventeen makharij with their letters and a way to their bayt; a mark stays; nothing wider than 320 px', { timeout: 120000 }, () => open(async (p, base, ctx, errors) => {
  const pw = 'كلمة-الاختبار', hash = createHash('sha256').update(pw).digest('hex');   // (of this test, not the owner's)
  await ctx.route('**/config.json', async r => { const j = await (await r.fetch()).json(); await r.fulfill({ json: { ...j, admin: { ...j.admin, hash } } }); });
  await p.goto(base + 'admin/'); await p.fill('#pw', pw); await p.click('#gate button');
  const rows = p.locator('[data-figs=jazariyya] [data-id]'); await rows.first().waitFor(); assert.equal(await rows.count(), 17);
  for (const [i, g] of D.groups.entries()) {
    assert.match(await rows.nth(i).locator('a').getAttribute('href'), new RegExp(`matn/\\?m=jazariyya&b=${g.abyat[0]}$`));
    assert.ok((await rows.nth(i).locator('a').textContent()).includes(g.letters.map(l => l.ch).join(' ')));
  }
  await rows.nth(3).locator('button').first().click(); await p.waitForTimeout(300); await p.reload(); await rows.first().waitFor();
  assert.equal(await rows.nth(3).locator('button[aria-pressed=true]').count(), 1, 'the mark is kept');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320)); assert.deepEqual(errors, []);
}, { viewport: { width: 320, height: 664 }, serviceWorkers: 'block' }));
