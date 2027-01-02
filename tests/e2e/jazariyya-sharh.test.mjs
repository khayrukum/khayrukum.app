// TST-122 (e2e, the tester's): CNT-06 — every one of the 109 boxes, not a sample: tapped on its page at 320 px, the
// explanation, links and examples as the data has them, each example the Tanzil words of its ref, no token left raw,
// nothing wider than the screen. Needs dist/ (npm run build) or KH_DIST.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { ROOT, loadTanzil, resolve, read } from '../lib/tanzil.mjs';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const SH = read('site/data/jazariyya/sharh.json'), T = read('site/data/jazariyya/abyat.json');

test('CNT-06, MTN-09: a tap on each of the 109 abyat opens its own box, whole, in view, with no raw token', { timeout: 180000 }, async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  const tz = loadTanzil();
  const srv = createServer(DIST); await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 320, height: 664 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(`http://localhost:${srv.address().port}/matn/?m=jazariyya`);
    await p.waitForLoadState('networkidle');
    const seen = [];
    for (;;) {
      for (const b of await p.$$eval('.mt-pg:not(.alt) .mt-b', xs => xs.map(x => +x.dataset.b))) {
        await p.tap(`.mt-pg:not(.alt) .mt-b[data-b="${b}"]`);
        await p.waitForSelector('#mtBox a');
        const d = await p.evaluate(() => {
          const box = document.querySelector('#mtBox'), r = box.getBoundingClientRect();
          return { text: box.innerText, m: box.querySelectorAll(':scope > p')[2].textContent, top: r.top, vh: innerHeight,
            // against the 320 px of the phone itself, not `innerWidth` (which grows with a page that has grown wider)
            wide: document.documentElement.scrollWidth > 320 || r.right > 320 || r.left < 0 || [...box.querySelectorAll('*:not(#mtMk *)')].some(e => { const x = e.getBoundingClientRect(); return x.left < r.left - 1 || x.right > r.right + 1; }),
            links: [...box.querySelectorAll(':scope > p a')].map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel]),
            ex: [...box.querySelectorAll('.st-ex .qf')].map(x => x.textContent) };
        });
        const x = SH.abyat[b], at = `bayt ${b}`;
        assert.equal(d.m, x.m, at);
        assert.deepEqual(d.links, x.src.map(([t, u]) => [t, u, '_blank', 'noopener']), at);
        for (const [, u] of x.src) assert.match(u, /^https:\/\/shamela\.ws\/book\/\d+\/\d+$/, at);
        assert.deepEqual(d.ex.map(sourceOf(DIST)), (x.ex || []).map(e => resolve(e.ref, tz, {}).map(q => q.text).join(' ')), at + ': the Tanzil words');
        assert.doesNotMatch(d.text, /\[\[|\]\]|[A-Za-z0-9]|«\s*»|[^\S\n]{2}|[^\S\n][،؛:.؟](?!\.)/, at);
        assert.equal(d.wide, false, at + ': nothing wider than the box');
        assert.ok(d.top >= -1 && d.top < d.vh - 40, `${at}: the box is in view (top ${d.top})`);
        seen.push(b);
        await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
      }
      if (await p.isDisabled('#mtNext')) break;
      const was = await p.textContent('#mtInfo'); await p.tap('#mtNext');
      await p.waitForFunction(t => document.querySelector('#mtInfo').textContent !== t, was);
    }
    assert.deepEqual(seen, Object.keys(T.abyat).map(Number));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
});

// ---- step 4's leftovers (2026-12-25): OFF-05e, OFF-05b's retry, OFF-05d ----
const M = (await import('../../site/assets/js/core/strings.matn.ar.js')).M, AD = (await import('../../site/assets/js/core/strings.admin.ar.js')).AD;
const real = errs => errs.filter(e => !/Failed to load resource|net::ERR_/.test(e));   // (a fetch refused offline is logged by the browser)
async function serve() { const srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); return { srv, base: `http://localhost:${srv.address().port}/` }; }
// (an async condition is polled inside the page: the answer of each try is awaited there)
const kept = async (p, file) => assert.ok(await p.evaluate(async f => { const end = Date.now() + 45000; for (;;) { if (await (await caches.open('khayr-data-v1')).match(new URL('../' + f, location.href).href)) return true; if (Date.now() > end) return false; await new Promise(r => setTimeout(r, 200)); } }, file), file + ' is kept in khayr-data-v1');

test('OFF-05e: a first-ever visit that lands straight on the Jazariyya — no waiting for the worker before the page opens — keeps the sharh: offline from then on, a tapped bayt shows its explanation', { timeout: 120000 }, async () => {
  const { srv, base } = await serve(), browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 664 } }), p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    // the very first address of this browser is the matn page: the sharh is read before any worker controls the page
    await p.goto(base + 'matn/?m=jazariyya'); await p.waitForSelector('.mt-b');
    assert.equal(await p.evaluate(() => !!navigator.serviceWorker.controller), false, 'the page was opened with no worker in control');
    // nothing is tapped and nothing else is opened; the worker installs, takes the page, and the file is asked for through it
    await kept(p, 'data/jazariyya/sharh.json');
    await ctx.setOffline(true); await p.reload(); await p.waitForSelector('.mt-pg:not(.alt) .mt-b');
    await p.click('.mt-pg:not(.alt) .mt-b[data-b="2"]'); await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), SH.abyat[2].m);
    assert.equal(await p.locator('#mtNoSh').count(), 0); assert.deepEqual(real(errors), []);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('OFF-05b: a box that says the sharh did not come stays open when its own bayt is tapped, and that tap brings the sharh once the network answers — with no `online` event', { timeout: 120000 }, async () => {
  const { srv, base } = await serve(), browser = await chromium.launch();
  try {
    // no worker: the page's own request is what fails and what is retried
    const ctx = await browser.newContext({ viewport: { width: 320, height: 664 }, serviceWorkers: 'block' }), p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(e.message));
    let down = true, asked = 0, onlineFired = 0;
    await ctx.route('**/data/jazariyya/sharh.json', r => { asked++; return down ? r.abort() : r.continue(); });
    await p.goto(base + 'matn/?m=jazariyya'); await p.waitForSelector('.mt-b');
    await p.evaluate(() => { window.__on = 0; addEventListener('online', () => { window.__on++; }); });
    const B = '.mt-pg:not(.alt) .mt-b[data-b="2"]';
    await p.click(B); await p.waitForSelector('#mtNoSh'); assert.equal(await p.textContent('#mtNoSh'), M.sharhFail);
    assert.equal(M.sharhFail, 'تعذّر تحميل الشرح. تحقّق من الاتصال، ثم المس البيت مرة أخرى.');
    // tapped again while the network is still away: the box stays, the bayt stays selected, it was asked for again
    const was = asked; await p.click(B); await p.waitForFunction(() => true); await p.waitForTimeout(400);
    assert.ok(asked > was, 'the tap asked again'); assert.equal(await p.locator('#mtBox').count(), 1, 'the box is still open'); assert.equal(await p.getAttribute(B, 'aria-pressed'), 'true'); assert.equal(await p.textContent('#mtNoSh'), M.sharhFail);
    // the network answers again — nothing tells the page (no `online` event): the same tap the words ask for brings the sharh
    down = false;
    await p.click(B); await p.waitForFunction(t => document.querySelector('#mtBox')?.textContent.includes(t), SH.abyat[2].m, { timeout: 15000 });
    assert.equal(await p.locator('#mtNoSh').count(), 0); assert.equal(await p.getAttribute(B, 'aria-pressed'), 'true');
    onlineFired = await p.evaluate(() => window.__on); assert.equal(onlineFired, 0, 'no `online` event was fired');
    // now that the sharh is shown, a tap on the same bayt closes its box as it always did
    await p.click(B); await p.waitForFunction(() => !document.querySelector('#mtBox')); assert.equal(await p.getAttribute(B, 'aria-pressed'), 'false');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320)); assert.deepEqual(errors, []);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('OFF-05d, OFF-05e: the owner\'s list is not precached — /admin/ never opened and offline says so plainly, with a way to try again; opened once online (even as the first page ever), it is there offline', { timeout: 120000 }, async () => {
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8'); assert.ok(!sw.includes('"url":"data/review.json"'), 'not in the precache list'); assert.match(sw, /const KEPT = new Set\(\[[^\]]*"data\/review\.json"/);
  const { srv, base } = await serve(), browser = await chromium.launch();
  // the owner's device: it entered the password once (ADM-01 keeps the hash it was let in by)
  const HASH = JSON.parse(fs.readFileSync(path.join(DIST, 'config.json'), 'utf8')).admin?.hash;
  try {
    // never opened: the hub first (the worker takes over), then offline to /admin/
    let ctx = await browser.newContext({ viewport: { width: 320, height: 664 } }), p = await ctx.newPage();
    await p.goto(base); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 }); await p.waitForFunction(() => document.querySelector('#ready')?.classList.contains('on'), null, { timeout: 30000 });
    if (HASH) await p.evaluate(async h => { const st = await import('./assets/js/core/store.js'); await st.set('admin:open', h); }, HASH);
    await ctx.setOffline(true); await p.goto(base + 'admin/');
    await p.waitForSelector('#admOff'); assert.equal(await p.textContent('#admOff'), AD.offline); assert.equal(await p.getAttribute('#admOff', 'role'), 'alert');
    assert.equal(AD.offline, 'قائمة المراجعة لم تُحفَظ على هذا الجهاز بعد، ولا اتصال بالإنترنت الآن. افتح هذه الصفحة مرة وأنت متصل، فتبقى القائمة بعدها دون إنترنت.');
    assert.equal(await p.locator('#main a.btn').count(), 1, 'a way to try again'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320));
    // the network is back: «أعد المحاولة» shows the list, and it is kept
    await ctx.setOffline(false); await p.click('#main a.btn'); await p.waitForSelector('#copy'); await kept(p, 'data/review.json');
    await ctx.setOffline(true); await p.reload(); await p.waitForSelector('#copy'); assert.equal(await p.locator('#admOff').count(), 0); assert.ok(await p.locator('[data-text="jazariyya"]').count());
    await ctx.close();
    // the first page ever is /admin/: the list is read before any worker has the page, and is kept all the same
    ctx = await browser.newContext({ viewport: { width: 320, height: 664 } }); p = await ctx.newPage();
    const hash = require('node:crypto').createHash('sha256').update('كلمة-الاختبار').digest('hex');
    await ctx.route('**/config.json', async r => { let x; try { x = await (await r.fetch()).json(); } catch { return r.abort(); } x.admin = { hash }; r.fulfill({ json: x }); });
    await p.goto(base + 'admin/'); await p.waitForSelector('#gate'); assert.equal(await p.evaluate(() => !!navigator.serviceWorker.controller), false);
    await p.fill('#pw', 'كلمة-الاختبار'); await p.click('#gate button'); await p.waitForSelector('#copy'); await kept(p, 'data/review.json');
    await ctx.setOffline(true); assert.equal(await p.evaluate(() => fetch('../data/review.json').then(r => r.json()).then(j => j.schema)), 'review-list', 'answered offline');
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('OFF-05f: a file kept once read is asked of the network first — a corrected sharh and a changed owner\'s list are shown on the very next opening, not one visit late; the network down or failing, the kept copy answers, and it is the corrected one', { timeout: 120000 }, async () => {
  const srv = createServer(DIST), serveFile = srv.listeners('request')[0]; let mode = 'as-built';
  const fixed = JSON.parse(fs.readFileSync(path.join(DIST, 'data/jazariyya/sharh.json'), 'utf8')), MARK = SH.abyat[3].m; assert.notEqual(SH.abyat[2].m, MARK); fixed.abyat[2].m = MARK;   // bayt 2 now carries bayt 3's words
  const list = JSON.parse(fs.readFileSync(path.join(DIST, 'data/review.json'), 'utf8')); list.version = 99;
  srv.removeAllListeners('request');
  srv.on('request', (q, r) => {
    const f = q.url.includes('data/jazariyya/sharh.json') ? fixed : q.url.includes('data/review.json') ? list : null;
    if (f && mode === 'down') { r.writeHead(503); return r.end(); }
    if (f && mode === 'corrected') { r.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }); return r.end(JSON.stringify(f)); }
    serveFile(q, r);
  });
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`, browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 664 } }), p = await ctx.newPage();
    const box = async () => { await p.waitForSelector('.mt-pg:not(.alt) .mt-b'); await p.click('.mt-pg:not(.alt) .mt-b[data-b="2"]'); await p.waitForSelector('#mtBox'); await p.waitForFunction(() => document.querySelector('#mtBox')?.textContent.length > 40); return p.textContent('#mtBox'); };
    const listV = () => p.evaluate(() => fetch('../data/review.json').then(r => r.json()).then(j => j.version));
    await p.goto(base); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 }); await p.waitForFunction(() => document.querySelector('#ready')?.classList.contains('on'), null, { timeout: 30000 });
    await p.goto(base + 'matn/?m=jazariyya'); await kept(p, 'data/jazariyya/sharh.json'); assert.ok((await box()).includes(SH.abyat[2].m));
    assert.equal(await listV(), 1); await kept(p, 'data/review.json');
    // a deploy corrects both files: the next opening shows them (before: the kept copy, the new one a visit later)
    mode = 'corrected'; await p.reload(); assert.ok((await box()).includes(MARK), 'the corrected sharh at once'); assert.equal(await listV(), 99, 'the changed list at once');
    // the server fails: the kept copy, which is the corrected one
    mode = 'down'; await p.reload(); assert.ok((await box()).includes(MARK)); assert.equal(await listV(), 99);
    // offline: the same
    await ctx.setOffline(true); await p.reload(); assert.ok((await box()).includes(MARK)); assert.equal(await listV(), 99); assert.equal(await p.locator('#mtNoSh').count(), 0);
    await ctx.close();
  } finally { await browser.close(); srv.closeAllConnections?.(); srv.close(); }
});

