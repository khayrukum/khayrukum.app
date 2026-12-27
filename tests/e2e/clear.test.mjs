// TST-135/136 (owner 2026-12-27: «عايز دايما ان الكلام يبقى واضح و مش داخل في بعضه»): «وضع العرض» drawn by the site's
// own core/stage.js with the text of the build's data (no audio needed, no Quran text typed here).
// DATA-68: a pause sign is drawn with its word. STG-24: the text is never under the controls. Needs dist/ or KH_DIST.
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

/** «وضع العرض» on verse 2:`aya`, paused, its words as the range player gives them. */
async function stage(width, height, aya) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(BASE);
  await p.evaluate(async aya => {
    const s = window.__stage = await import('/assets/js/core/stage.js');
    const text = (await (await fetch('/data/quran/002.json')).json()).ayat[aya - 1];
    let k = 0; const words = text.split(' ').map(t => (/^[\u06D6-\u06ED]+$/.test(t) ? { t, w: 0 } : { t, w: ++k }));
    s.open({ onToggle() {}, onPrev() {}, onNext() {}, onLoop() {}, onClose() {} });
    s.show({ id: 'q' + aya, kind: 'q', ctx: '', num: '', words, vnum: `(${aya})`, spans: [[1, k]], times: [0], t0: 0, t1: 100 });
    await document.fonts.ready;
  }, aya);
  await p.waitForTimeout(600);
  return p;
}

/** Where the ink of the first pause sign is: the pixels that go when the sign is taken out of its text node. */
async function signInk(p) {
  const shot = async () => (await p.screenshot()).toString('base64');
  const before = await shot();
  const word = await p.evaluate(() => {
    const re = /[\u06D6-\u06DC]+/;
    const el = [...document.querySelectorAll('#stText .w')].find(x => re.test(x.textContent)), node = el.firstChild;
    const m = re.exec(node.data); const rg = document.createRange(); rg.setStart(node, 0); rg.setEnd(node, m.index);
    const r = rg.getBoundingClientRect(); window.__undo = [node, node.data]; node.data = node.data.replace(re, '');
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, joined: m.index > 0 && node.data[m.index - 1] !== ' ' && node.data[m.index - 1] !== '\u00A0', em: parseFloat(getComputedStyle(el).fontSize) };
  });
  const without = await shot();
  await p.evaluate(() => { const [node, data] = window.__undo; node.data = data; });
  const ink = await p.evaluate(async ([a, b]) => {
    const px = async s => { const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))], { type: 'image/png' })); const c = new OffscreenCanvas(bm.width, bm.height).getContext('2d'); c.drawImage(bm, 0, 0); return c.getImageData(0, 0, bm.width, bm.height); };
    const x = await px(a), y = await px(b); let l = 1e9, r = -1, t = 1e9, btm = -1;
    for (let i = 0; i < x.data.length; i += 4) if (Math.abs(x.data[i] - y.data[i]) > 60) { const cx = (i / 4) % x.width, cy = Math.floor(i / 4 / x.width); l = Math.min(l, cx); r = Math.max(r, cx); t = Math.min(t, cy); btm = Math.max(btm, cy); }
    const d = devicePixelRatio; return r < 0 ? null : { left: l / d, right: (r + 1) / d, top: t / d, bottom: (btm + 1) / d };
  }, [before, without]);
  return { word, ink };
}

test('TST-135 (DATA-68, STG-29, STG-33): 2:76 — the pause sign stands over the end of its word, on its line, not over a blank', async () => {
  for (const [W, H] of [[360, 780], [390, 844], [844, 390]]) {
    const p = await stage(W, H, 76);
    assert.equal(await p.$$eval('#stText .w.mk', x => x.length), 0, 'no pause sign in an element of its own');
    const { word, ink } = await signInk(p); const at = `${W}×${H}: ${JSON.stringify({ word, ink })}`;
    assert.ok(word.joined && ink, at);
    // (right to left: the word ends at its left edge)
    assert.ok(Math.abs((ink.left + ink.right) / 2 - word.left) <= 0.6 * word.em, 'within 0.6 em of the end of its word — ' + at);
    assert.ok(ink.top >= word.top - 1 && ink.bottom <= word.bottom + 1, 'on the line of its word — ' + at);
    assert.deepEqual(p.errors, []);
  }
});

/** The text's box, the controls', and the words that are on the screen. */
const boxes = p => p.evaluate(() => {
  const r = e => e.getBoundingClientRect(), body = document.querySelector('#stBody'), b = r(body);
  const words = [...document.querySelectorAll('#stText .w')].map(w => ({ on: w.classList.contains('on'), ...r(w).toJSON() }));
  return { scroll: body.classList.contains('scroll'), top: b.top, bottom: b.bottom, ctl: r(document.querySelector('.st-ctl')).top, text: r(document.querySelector('#stText')).toJSON(), words };
});

test('TST-136 (STG-24): the controls have their own room under the text — no line under them, nothing moves when they hide, the word being heard stays in view', async () => {
  for (const [W, H] of [[360, 780], [390, 844], [844, 390]]) {
    for (const aya of [282, 3]) {
      const p = await stage(W, H, aya), at = `${W}×${H} 2:${aya}`;
      const a = await boxes(p);
      assert.ok(a.bottom <= a.ctl, `${at}: the text's box ends above the controls (${a.bottom} > ${a.ctl})`);
      if (!a.scroll) for (const w of a.words) assert.ok(w.bottom <= a.ctl && w.top >= a.top - 1, `${at}: every word is above the controls`);
      await p.evaluate(() => document.querySelector('#stBody').click()); await p.waitForTimeout(400);
      assert.equal(await p.evaluate(() => document.querySelector('#stage').classList.contains('idle')), true, at + ': hidden');
      const b = await boxes(p);
      assert.deepEqual([b.text, b.bottom], [a.text, a.bottom], at + ': the text does not move when the controls go');
      // the word being heard, near the end of the verse, is shown above the controls
      await p.evaluate(() => window.__stage.tick({ playing: true, loop: false, frac: 0.9, phrase: 0, t: 90 }));
      await p.waitForTimeout(1200);
      const c = await boxes(p), on = c.words.filter(w => w.on);
      assert.equal(on.length, 1, at + ': one word marked');
      const mid = (on[0].top + on[0].bottom) / 2;
      assert.ok(mid > c.top && mid < c.bottom && c.bottom <= c.ctl, `${at}: the word being heard is in view (${mid} in ${c.top}…${c.bottom})`);
      assert.deepEqual(p.errors, []);
      await p.context().close();
    }
  }
});
