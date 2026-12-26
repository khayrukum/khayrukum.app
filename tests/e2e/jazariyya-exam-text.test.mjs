// TST-124 (e2e, tester of step 5): EX-43 — every question of every round of the Jazariyya's exam, opened in the
// browser at 320 px, shows the poem's own text; a drill survives a reload in the middle. The last three were the tester's
// defects of step 5 (`todo` then): fixed, they are plain tests now.
// Needs dist/ (npm run build) or KH_DIST.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const T = json('site/data/jazariyya/abyat.json'), X = json('site/data/exams/jazariyya.json');
// the text as compared: no spaces (the two hemistichs are two elements), no dots of a cut
const flat = s => s.replace(/[\s…]+/g, '');
const at = ref => { const m = ref.split(':'); const b = +m[2]; if (!m[3]) return T.abyat[b].join(' '); const h = T.abyat[b][+m[3] - 1]; if (!m[4]) return h; const [a, z] = m[4].split('-').map(Number); return h.split(' ').slice(a - 1, z || a).join(' ').replace(/[\u060C\u061B:]+$/, ''); };
let browser, srv, BASE;
before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); });
async function open(t) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); t.after(() => ctx.close());
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(BASE + 'exam/?id=jazariyya'); await p.waitForSelector('#rounds .rt');
  return { ctx, p };
}
const round = async (p, r) => { await p.click(`.rt[data-round="${r}"]`); await p.waitForFunction(r => document.querySelector(`.rt[data-round="${r}"]`).getAttribute('aria-selected') === 'true', r); };
// the text of one part of a question without its marks and numbers
const shown = (p, id) => p.evaluate(id => {
  const a = document.querySelector(`[data-open="${id}"]`).closest('article');
  const txt = e => { const c = e.cloneNode(true); c.querySelectorAll('.review, .ref, .ans-h').forEach(x => x.remove()); return c.textContent; };
  return { prompt: txt(a.querySelector('.prompt') || a), lines: [...a.querySelectorAll('.ans .tx')].map(txt), frags: [...a.querySelectorAll('.ans .frag')].map(txt) };
}, id);

test('EX-43: every question of the seven question rounds shows the poem\'s own words — prompt and answer', { timeout: 240000 }, async t => {
  const { p } = await open(t);
  for (const type of [...new Set(X.questions.map(q => q.type))]) {
    await round(p, type);
    for (const q of X.questions.filter(x => x.type === type)) {
      await p.click(`[data-open="${q.id}"]`);
      const d = await shown(p, q.id);
      if (type === 'chain') assert.deepEqual(d.frags.map(x => x.trim()), q.answer[0].chain.map(c => at(c.ref)), q.id);
      else for (const a of q.answer) assert.ok(flat(d.lines.join('')).includes(flat(at(a.ref))), `${q.id}: the answer of ${a.ref}`);
      for (const it of q.prompt) if (it.ref?.startsWith('m:')) assert.ok(flat(d.prompt).includes(flat(at(it.ref))), `${q.id}: the prompt ${it.ref}`);
    }
  }
  assert.deepEqual(p.errors, []);
});

test('EX-43, NFR-FEEL-04: a reload in the middle of a batch of «أوائل الحروف» returns to the same bayt and the same count', async t => {
  const { p } = await open(t);
  await round(p, 'first-letters'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs button.fl');
  for (let i = 0; i < 3; i++) await p.click('[data-flg="ok"]');
  await p.waitForTimeout(400);
  const was = [await p.textContent('#qs .drill'), await p.textContent('.rt[data-round="first-letters"] .c')];
  await p.reload(); await p.waitForSelector('#qs .drill');
  assert.deepEqual([await p.textContent('#qs .drill'), await p.textContent('.rt[data-round="first-letters"] .c')], was);
});

test('DATA-17: a drill that shows a bayt under review says «قيد المراجعة»', async t => {
  const { p } = await open(t);
  for (const r of ['first-letters', 'progressive-hide', 'order-verses']) {
    await round(p, r); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs article.drill');
    assert.ok((await p.textContent('#qs')).includes('قيد المراجعة'), r);
    assert.equal(await p.locator('#qs article.drill .review').count(), 1, r + ': once for the item, beside its number — not after each word');
    assert.equal(await p.locator('#qs article.drill .qtags .review').count(), 1, r);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320), r + ': nothing wider than the phone');
  }
});

test('DATA-17: the mark of a quoted code stands outside its quotation marks', async t => {
  const { p } = await open(t);
  await round(p, 'codes'); await p.click('[data-open="jazariyya/codes/01"]');
  assert.ok(!/«[^»]*قيد المراجعة[^»]*»/.test(await p.textContent('#qs .ans')));
  // once, at the end of the tip's own words; every tip that quotes the poem (the whole round opened)
  for (const q of X.questions.filter(x => x.type === 'codes' && /\[\[m:/.test(x.tip || ''))) {
    if ((await p.getAttribute(`[data-open="${q.id}"]`, 'aria-expanded')) === 'false') await p.click(`[data-open="${q.id}"]`);
    const tip = p.locator('article.q', { has: p.locator(`[data-open="${q.id}"]`) }).locator('.tip');
    assert.equal(await tip.locator('.review').count(), 1, q.id); assert.ok(!/«[^»]*قيد المراجعة/.test(await tip.textContent()), q.id);
    assert.match(await tip.locator('.frag.t').first().evaluate(e => e.nextSibling?.textContent || ''), /^»/, q.id + ': the quotation closes right after the words');
  }
});

test('OFF-05e: a sharh still on its way when the first worker takes the page is kept too', { timeout: 120000 }, async t => {
  const slow = createServer(DIST); const serve = slow.listeners('request')[0]; let first = true;
  slow.removeAllListeners('request');
  slow.on('request', (q, r) => { if (first && q.url.includes('jazariyya/sharh.json')) { first = false; setTimeout(() => serve(q, r), 6000); } else serve(q, r); });
  await new Promise(r => slow.listen(0, r)); t.after(() => { slow.closeAllConnections(); slow.close(); });
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } }); t.after(() => ctx.close());
  const p = await ctx.newPage(); await p.goto(`http://localhost:${slow.address().port}/matn/?m=jazariyya`); await p.waitForSelector('.mt-b');
  await p.waitForTimeout(9000);
  await ctx.setOffline(true); await p.reload(); await p.waitForSelector('.mt-b'); await p.click('.mt-b[data-b="1"]'); await p.waitForTimeout(800);
  assert.ok((await p.textContent('#mtBox')).includes('المصدر'));
});
