// TST-143 (NFR-TYP-07/-09): the ink of Quran text at 390×844. No two lines share a dark pixel, and no line's ink
// leaves a box that cuts it — on the range player's «وضع العرض», on a quiz answer, on a sura page and in every Quran
// rule of the stylesheet, for the verses with the most marks above and below. The same is measured with the Hafs file
// refused (the «Amiri Quran» fallback), and both sets of numbers are printed. The words are the Tanzil text's.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';
import { loadTanzil } from '../lib/tanzil.mjs';
import { inkOf, SCALE } from '../lib/ink.mjs';
import { toHafs, joinPauses } from '../../site/assets/js/core/refs.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const tz = loadTanzil();
const WORST = ['2:282', '2:76', '21:5', '5:3', '24:35', '36:52', '2:72', '9:61'];
let browser, site, srv, BASE, lab;

before(async () => {
  site = makeSite(); srv = createServer(site.dir); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
  lab = await (await browser.newContext()).newPage();
});
after(async () => { await browser?.close(); srv?.close(); site?.cleanup(); });

const open = async hafs => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SCALE, serviceWorkers: 'block', bypassCSP: true });
  const p = await ctx.newPage();
  if (!hafs) await p.route('**/kfgqpc-hafs-22.woff2', r => r.abort());
  p.go = async u => { await p.goto(BASE + u); await p.waitForLoadState('networkidle'); await p.evaluate(() => document.fonts.ready); };
  return { ctx, p };
};

/** Every Quran rule of the stylesheet, filled with the worst verses, in a page that has decided its face. */
const rules = verses => {
  const words = v => v.split(' ');
  return {
    frag: verses.map(v => `<div class="prompt"><span class="frag qf">${v}</span></div>`),
    card: verses.map(v => `<div class="ord"><button type="button" class="ord-i"><span class="ord-n">١</span><span class="ord-t">${v}</span></button></div>`),
    letters: verses.map(v => `<div class="prompt fls"><div class="fl-line">${words(v).map(w => `<span class="fl open">${w}</span>`).join(' ')}</div></div>`),
    hidden: verses.map(v => `<div class="prompt fls"><div class="fl-line">${words(v).map((w, i) => (i % 2 ? `<button type="button" class="hw">${w}</button>` : `<span class="hw-open">${w}</span>`)).join(' ')}</div></div>`),
    recite: verses.map(v => `<p class="rec-w">${words(v).map(w => `<button type="button" class="rw o">${w}</button>`).join(' ')}</p>`),
    plan: verses.map(v => `<p class="hz-run">١ <span class="qf">${v}</span></p>`),
    sharh: verses.map(v => `<ul class="st-ex"><li><span class="qf">${v}</span></li></ul>`)
  };
};
const ROOTS = { frag: '.frag.qf', card: '.ord-i', letters: '.fls', hidden: '.fls', recite: '.rec-w', plan: '.hz-run .qf', sharh: '.st-ex .qf' };

for (const hafs of [true, false]) {
  test(`TST-143: ${hafs ? 'the Hafs face' : 'the «Amiri Quran» fallback'} — no line shares ink, nothing leaves a box that cuts it`, async t => {
    const { ctx, p } = await open(hafs), bad = [], sum = {};
    const note = (name, at, r) => {
      if (!r) return;
      assert.equal(r.empty, false, `${name} ${at}: ink was seen`);
      assert.equal(r.family.startsWith('"KFGQPC'), hafs, `${name} ${at}: face ${r.family}`);
      const s = sum[name] ||= { n: 0, lines: 0, shared: 0, gap: 1e9, over: 0, under: 0, size: r.size };
      s.n++; s.lines = Math.max(s.lines, r.lines); s.shared += r.shared; if (r.gap != null) s.gap = Math.min(s.gap, r.gap);
      s.over = Math.max(s.over, r.over); s.under = Math.max(s.under, r.under);
      if (r.shared) bad.push(`${name} ${at}: ${r.shared} px shared`);
    };

    // every rule, the worst verses
    await p.go('quiz/?by=sura&from=108&to=108'); await p.waitForSelector('#qs article.q');
    assert.equal(await p.evaluate(() => document.documentElement.dataset.qf), hafs ? 'h' : 'a');
    const verses = WORST.map(k => (hafs ? toHafs(joinPauses(tz.verses.get(k))) : joinPauses(tz.verses.get(k))));
    for (const [name, html] of Object.entries(rules(verses))) {
      await p.evaluate(h => { document.querySelector('#main').innerHTML = `<div class="stack">${h}</div>`; }, html.join(''));
      await p.evaluate(() => document.fonts.ready);
      for (let i = 0; i < WORST.length; i++) note(name, WORST[i], await inkOf(p, lab, '#main ' + ROOTS[name], i));
    }

    // the real screens: a quiz answer, a sura page, «وضع العرض» — and the room a clipping box leaves their ink
    await p.go('quiz/?by=sura&from=108&to=108'); await p.click('#qs article.q .btn.show'); await p.waitForSelector('#qs .ans .qf');
    note('quiz answer', '108', await inkOf(p, lab, '#qs .ans .qf'));
    await p.go('sura/?s=2'); await p.waitForSelector('#suFacts');
    const shown = await p.evaluate(() => {
      for (const d of document.querySelectorAll('details')) d.open = true;
      // the longest first: the ones that wrap
      const q = [...document.querySelectorAll('#main .qf')].filter(e => e.getClientRects().length).sort((a, b) => b.textContent.length - a.textContent.length).slice(0, 8);
      q.forEach(e => e.classList.add('khPick')); return q.length;
    });
    assert.ok(shown, 'the sura page draws Quran text');
    for (let i = 0; i < shown; i++) note('sura page', 'Q' + i, await inkOf(p, lab, '#main .khPick', i));
    for (const k of WORST.slice(0, 7)) {
      // the view as the range player opens it (core/stage.js), fed this verse (the test audio has only two part files)
      const text = tz.verses.get(k), aya = k.split(':')[1].replace(/\d/g, d => String.fromCharCode(0x660 + +d));
      let w = 0; const words = text.split(' ').map(x => ({ t: x, w: /^[\u06D6-\u06ED]+$/.test(x) ? 0 : ++w }));
      await p.evaluate(async v => {
        const st = await import('/assets/js/core/stage.js'), no = () => {};
        st.open({ onToggle: no, onPrev: no, onNext: no, onLoop: no, onClose: no }, { ready: false }); st.show(v);
      }, { id: k, kind: 'q', ctx: '', num: '', words, spans: [[1, w]], vnum: `\uFD3F${aya}\uFD3E` });
      await p.waitForSelector('#stText.in'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(350);
      note('stage', k, await inkOf(p, lab, '#stText'));
      // the box that scrolls the verse: at its top the first line's ink, at its end the last line's, is inside it
      const room = await p.evaluate(() => {
        const box = document.querySelector('#stBody'), tx = document.querySelector('#stText'), b = () => box.getBoundingClientRect(), r = () => tx.getBoundingClientRect();
        box.scrollTop = 0; const top = r().top - b().top; box.scrollTop = box.scrollHeight; const bottom = b().bottom - r().bottom; box.scrollTop = 0;
        return { top, bottom, scrolls: box.scrollHeight > box.clientHeight + 1 };
      });
      const r = await inkOf(p, lab, '#stText');
      if (r.past.top > room.top + 0.5) bad.push(`stage ${k}: ink ${r.over} px above the text, ${room.top.toFixed(1)} px of room`);
      if (r.past.bottom > room.bottom + 0.5) bad.push(`stage ${k}: ink ${r.under} px below the text, ${room.bottom.toFixed(1)} px of room`);
      await p.keyboard.press('Escape');
    }
    for (const [name, s] of Object.entries(sum)) t.diagnostic(`${hafs ? 'hafs ' : 'amiri'} ${name}: ${s.n} texts, up to ${s.lines} lines, ${s.size}px, shared ${s.shared}, least gap ${s.gap === 1e9 ? '-' : (s.gap / SCALE).toFixed(1) + ' px'}, ink above box ${s.over}, below ${s.under}`);
    // the fallback is today's face: its numbers are a comparison, not a gate
    if (hafs) assert.deepEqual(bad, []); else for (const b of bad) t.diagnostic('amiri: ' + b);
    await ctx.close();
  });
}

// STG-04: «text is never clipped». The verse number is drawn by «Amiri» (NFR-TYP-02), a file the range player has not
// read when the view first opens: the size must still be right once it arrives. 2:18 is inside the test audio.
test('TST-143: «وضع العرض» opened for the first time on a page view — nothing is cut at the sides', async () => {
  const bad = [];
  for (const width of [390, 320]) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 640 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.goto(BASE + 'range/'); await p.waitForLoadState('networkidle');
    await p.click('[data-unit="A"]'); await p.selectOption('#rGroup', '2'); await p.selectOption('#rFrom', '17');
    await p.click('#stageBtn'); await p.waitForSelector('#stText.in'); await p.waitForTimeout(900);
    const over = await p.evaluate(() => document.querySelector('#stText').scrollWidth - document.querySelector('#stBody').clientWidth);
    if (over > 1) bad.push(`${width} px: the verse is ${over} px wider than its box`);
    await ctx.close();
  }
  assert.deepEqual(bad, []);
});
