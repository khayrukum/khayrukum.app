// TST-160 (QZ-24, EX-46, VIS-08; owner 2027-01-01: «تمام زي ماقلت», «ا تمام»): «أخفِ» on the quiz's card; a graded card
// folds when the reader goes on, never under the finger; the cards stand apart. «اختبار أي مدى» and the exams at 390×844,
// the random exam and the review show one card and never fold. c (the four cards' button) is in same-kind.test.mjs.
// Needs dist/ (npm run build), or KH_DIST = a scratch build.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';
import { loadTanzil } from '../lib/tanzil.mjs';
import { toHafs, joinPauses } from '../../site/assets/js/core/refs.js';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { SREC } from '../../site/assets/js/core/strings.rec.ar.js';
import { span, verses } from '../../site/assets/js/core/span-logic.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let axeSource = null; try { axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* not installed */ }
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'));
const meta = json('data/quran/meta.json');
const PAGE29 = (() => { const s = span(meta, 'page', 29, 29); return verses(meta, s.from, s.to).map(v => v.join(':')); })();
const NEXT = id => json('data/exams/' + json('data/exams/index.json').exams.find(e => e.id === id).file).questions.filter(q => q.type === 'next').map(q => q.id);
let browser, srv, BASE; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); });

async function page(scheme = 'light', scale = 1) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', colorScheme: scheme, deviceScaleFactor: scale, permissions: ['microphone'] }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return p;
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const go = async (p, u) => { await p.goto(BASE + u); await settle(p); };
const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
const events = p => p.evaluate(async () => (await (await import('/assets/js/core/store.js')).events()).filter(e => !e.deleted).map(e => [e.qid, e.g]));
const seed = async (p, o, ev = []) => {
  await go(p, 'about/');
  await p.evaluate(async ([o, ev]) => { const st = await import('/assets/js/core/store.js'); for (const [k, v] of Object.entries(o)) await st.set(k, v); if (ev.length) await st.putEvents(ev); }, [o, ev]);
};
const top = c => c.evaluate(e => e.getBoundingClientRect().top);
const place = (c, y) => c.evaluate((e, y) => scrollBy(0, e.getBoundingClientRect().top - y), y);
const cards = p => p.locator('#qs > article.q');
/** The two pages of one kind, each with its round of «أكمل بعد الآية». */
const KINDS = {
  quiz: async p => { await go(p, 'quiz/?by=page&from=29&to=29'); await cards(p).first().waitFor(); },
  exam: async p => { await go(p, 'exam/?id=baqarah-1'); await p.click('#tab-next'); await cards(p).first().waitFor(); }
};
const button = c => c.locator('[data-open]');
const grade = (c, g) => c.locator(`.g.${g}`);
const isShut = async (c, g) => {
  assert.equal(await c.locator('.ans, .grade, .g, [data-rec]').count(), 0, 'nothing of the open card is left');
  assert.equal(await c.locator('.qn').count(), 1, 'its number');
  assert.equal(await c.locator(`.gradetag.${g}`).textContent(), S.grades[g]);
  assert.equal((await button(c).textContent()).trim(), S.exam.open);
  assert.equal(await button(c).getAttribute('aria-expanded'), 'false');
  assert.ok((await c.boundingBox()).height <= 160, 'folded height ' + (await c.boundingBox()).height);
};
const isOpen = async c => assert.equal(await c.locator('.ans').count(), 1, 'the answer is shown');

test('TST-160 a / QZ-24: «أخفِ» on the quiz card: the answer goes, the grade and the place stay, focus on «اكشف الإجابة»', async () => {
  const p = await page(); await KINDS.quiz(p);
  const c = cards(p).nth(1), b = button(c);
  await place(c, 200); const t = await top(c); await b.click(); await isOpen(c);
  assert.equal((await b.textContent()).trim(), S.exam.hide); assert.equal(await b.getAttribute('aria-expanded'), 'true');
  await grade(c, 'ok').click(); await p.waitForTimeout(600);
  const stored = await kv(p, 'quiz:g');
  await b.click(); await c.locator('.ans').waitFor({ state: 'detached' }); await p.waitForTimeout(200);
  assert.equal(await c.locator('.gradetag.ok').count(), 1, 'the badge stays');
  assert.equal((await b.textContent()).trim(), S.exam.reveal); assert.equal(await b.getAttribute('aria-expanded'), 'false');
  assert.ok(Math.abs(await top(c) - t) < 1.5, `the card is where it stood when revealed: ${t} → ${await top(c)}`);
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-expanded')), 'false');
  assert.deepEqual(await kv(p, 'quiz:g'), stored);
  assert.deepEqual(p.errors, []);
});

test('TST-160 b / QZ-24: a reload keeps the grade; a profile written before draws', async () => {
  const p = await page(); await seed(p, { 'quiz:g': { [PAGE29[0]]: 'mid' } }); await KINDS.quiz(p);
  const c = p.locator('#qs > article.q.shut'); assert.equal(await c.count(), 1);
  await isShut(c, 'mid');
  await button(c).click(); await p.waitForTimeout(300);
  const opened = p.locator('#qs > article.q.r-mid'); await isOpen(opened);
  assert.equal(await grade(opened, 'mid').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await kv(p, 'quiz:g'), { [PAGE29[0]]: 'mid' });
  assert.deepEqual(p.errors, []);
});

for (const kind of ['quiz', 'exam']) {
  test(`TST-160 d, e / EX-46 (${kind}): the card in hand stays; a tap in another folds it; what is tapped does not move; «افتح» opens it`, async () => {
    const p = await page(); await KINDS[kind](p);
    const one = cards(p).nth(0), two = cards(p).nth(1), three = cards(p).nth(2);
    await place(one, 100); await button(one).click(); await isOpen(one);
    await grade(one, 'ok').click(); await p.waitForTimeout(300);
    await isOpen(one); assert.equal(await one.locator('.g').count(), 3, 'graded, and still open');
    // a tap on the next card's question, not on a button
    await place(two, 250); const t = await top(two), h = await p.evaluate(() => document.documentElement.scrollHeight);
    await two.locator('.prompt').click(); await p.waitForTimeout(250);
    await isShut(one, 'ok');
    assert.ok(Math.abs(await top(two) - t) < 1.5, `the tapped card did not move: ${t} → ${await top(two)}`);
    assert.ok(await p.evaluate(() => document.documentElement.scrollHeight) < h - 100, 'the page is shorter');
    // the answer of the next card
    await button(two).click(); await isOpen(two);
    await grade(two, 'bad').click(); await p.waitForTimeout(300);
    // a folded card opens by a tap anywhere on it, and does not move
    await place(one, 200); const t1 = await top(one);
    await one.locator('.prompt').click(); await p.waitForTimeout(300);
    await isOpen(one); assert.equal(await grade(one, 'ok').getAttribute('aria-pressed'), 'true');
    assert.equal((await button(one).textContent()).trim(), S.exam.hide);
    assert.ok(Math.abs(await top(one) - t1) < 1.5, `opened in place: ${t1} → ${await top(one)}`);
    await isShut(two, 'bad');
    // the grade is changed and taken back as before
    await grade(one, 'mid').click(); assert.equal(await grade(one, 'mid').getAttribute('aria-pressed'), 'true');
    await grade(one, 'mid').click(); assert.equal(await one.locator('.g[aria-pressed="true"]').count(), 0);
    // an ungraded revealed card stays open when another is opened
    await button(three).click(); await isOpen(three); await isOpen(one);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no sideways scroll');
    assert.deepEqual(p.errors, []);
  });

  test(`TST-160 d / EX-46 (${kind}): «اكشف الإجابة» on a card low on the screen folds the graded one above it`, async () => {
    const p = await page(); await KINDS[kind](p);
    const one = cards(p).nth(0), two = cards(p).nth(1);
    await place(one, 100); await button(one).click(); await grade(one, 'ok').click(); await p.waitForTimeout(300);
    await place(two, 420); const t = await top(two);
    await two.locator('.qtop').click(); await p.waitForTimeout(250);
    await isShut(one, 'ok');
    assert.ok(Math.abs(await top(two) - t) < 1.5, `${t} → ${await top(two)}`);
    assert.deepEqual(p.errors, []);
  });

  test(`TST-160 f / EX-46 (${kind}): a wrong grade is mended in one tap while the card is in hand`, async () => {
    const p = await page(); await KINDS[kind](p);
    const c = cards(p).first(); await button(c).click();
    await grade(c, 'bad').click(); await p.waitForTimeout(200); await grade(c, 'mid').click(); await p.waitForTimeout(600);
    await isOpen(c); assert.equal(await grade(c, 'mid').getAttribute('aria-pressed'), 'true');
    const ev = await events(p); assert.equal(ev.filter(e => e[1] === 'mid').length, 1); assert.equal(ev.at(-1)[1], 'mid');
    assert.deepEqual(p.errors, []);
  });
}

// EX-46, the one rule (reviewer and tester, 2027-01-02): a card folds only when scrolling can keep what was tapped where
// it is. Where it cannot, the card stays open and folds on a later tap; no room is ever added to the page
const noRoom = (p, intro) => p.evaluate(intro => { const q = document.querySelector('#qs'), a = document.querySelector('#qs > article.q'); return { gap: Math.round(a.getBoundingClientRect().top - document.querySelector(intro).getBoundingClientRect().bottom), style: [q, document.body, document.documentElement, ...q.querySelectorAll('article.q')].map(e => (e.style.paddingTop || '') + (e.style.paddingBottom || '') + (e.style.minHeight || '') + (e.style.minBlockSize || '') + (e.style.marginTop || '')).join('') }; }, intro);

test('TST-160 d / EX-46 (exam, the top of the page): the first card stays open under a tap low on the screen, and folds later', async () => {
  const p = await page(); await KINDS.exam(p);
  const one = cards(p).nth(0), two = cards(p).nth(1), three = cards(p).nth(2);
  await place(one, 100); await button(one).click(); await grade(one, 'ok').click(); await p.waitForTimeout(300);
  await place(two, 700); const t = await top(two), before = await noRoom(p, '#rintro');
  await two.locator('.qtop').click(); await p.waitForTimeout(250);
  assert.ok(Math.abs(await top(two) - t) <= 1, `what was tapped did not move: ${t} → ${await top(two)}`);
  assert.deepEqual(await noRoom(p, '#rintro'), before, 'no blank gap'); assert.equal(before.style, '');
  await isOpen(one);
  await place(three, 150); const u = await top(three);
  await three.locator('.qtop').click(); await p.waitForTimeout(250);
  await isShut(one, 'ok');
  assert.ok(Math.abs(await top(three) - u) <= 1, `${u} → ${await top(three)}`);
  assert.equal((await noRoom(p, '#rintro')).style, '');
  assert.deepEqual(p.errors, []);
});

for (const what of ['.qtop', '[data-open]']) {
  test(`TST-160 d / EX-46 (quiz, the bottom of the page): a graded card below stays open when folding it would move the card tapped (${what})`, async () => {
    const p = await page(); await go(p, 'quiz/?by=page&from=47&to=49'); await cards(p).first().waitFor();
    const seven = cards(p).nth(6), last = cards(p).nth(7); assert.equal(await cards(p).count(), 8);
    await place(last, 100); await button(last).click(); await grade(last, 'ok').click(); await p.waitForTimeout(600);
    await place(seven, 70); await p.waitForTimeout(200); // (the top of the screen, under the row of tabs)
    // the case is real: less is left below the screen than folding the card would give up
    assert.ok(await p.evaluate(() => document.documentElement.scrollHeight - scrollY - innerHeight) < (await last.boundingBox()).height - 160); const t = await top(seven), before = await noRoom(p, '#qs > p');
    const tapped = seven.locator(what), at = await top(tapped);
    // (read in the tap itself: after «اكشف الإجابة» on a long verse the page then glides to the answer, EX-44)
    const moved = await tapped.evaluate(e => { const card = e.closest('article'), id = card.id; e.click(); return document.getElementById(id).getBoundingClientRect().top; });
    assert.ok(Math.abs(moved - t) <= 1, `the card tapped did not move: ${t} → ${moved}`); await p.waitForTimeout(500);
    if (what === '.qtop') assert.ok(Math.abs(await top(tapped) - at) <= 1);
    const after = await noRoom(p, '#qs > p'); assert.deepEqual(after, before, 'no blank gap'); assert.equal(after.style, '');
    await isOpen(last);
    // a later tap, where the page can make it good, folds it
    await place(cards(p).nth(1), 200); await cards(p).nth(1).locator('.qtop').click(); await p.waitForTimeout(250);
    await isShut(last, 'ok');
    assert.deepEqual(p.errors, []);
  });
}

// ---- B: a card whose audio sounds does not fold (synthetic recitation: tests/lib/media-fixture.mjs)
test('TST-160 h / EX-46: a card whose answer or bayt is being played keeps its stop button; it folds on a tap after it stops', async () => {
  const site = makeSite(), s2 = createServer(site.dir); await new Promise(r => s2.listen(0, r));
  const main = BASE; BASE = `http://localhost:${s2.address().port}/`;
  const playing = p => p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.currentTime > 0; }, null, { timeout: 15000 });
  try {
    for (const [what, open, sel] of [
      ['quiz', p => go(p, 'quiz/?by=page&from=3&to=3'), '[data-ans]'],
      ['exam', KINDS.exam, '[data-ans]'],
      ['tuhfa', async p => { await go(p, 'exam/?id=tuhfa'); await p.click('#tab-next-bayt'); }, '[data-play]']
    ]) {
      const p = await page(); await open(p); await cards(p).first().waitFor();
      const one = cards(p).nth(0), two = cards(p).nth(1), play = one.locator(sel).first();
      await place(one, 60); await button(one).click(); await grade(one, 'ok').click(); await p.waitForTimeout(300);
      await play.click(); await playing(p);
      await place(two, 300); await two.locator('.qtop').click(); await p.waitForTimeout(300);
      assert.equal(await one.evaluate(e => e.classList.contains('shut')), false, what + ': open while it sounds');
      assert.equal(await play.getAttribute('aria-pressed'), 'true', what + ': its stop button is there');
      await play.click(); await p.waitForFunction(() => document.querySelector('audio').paused);
      await place(two, 300); await two.locator('.qtop').click(); await p.waitForTimeout(300);
      await isShut(one, 'ok');
      assert.deepEqual(p.errors, [], what);
    }
  } finally { BASE = main; s2.close(); site.cleanup(); }
});

// ---- E: a fresh draw folds every graded card (NFR-FEEL-11, as the quiz's tabs)
test('TST-160 g / EX-46 (exam): another round and back, by a tab or an arrow key, folds the card that was in hand', async () => {
  const p = await page(); await KINDS.exam(p);
  const one = cards(p).first();
  await button(one).click(); await grade(one, 'ok').click(); await p.waitForTimeout(200); await isOpen(one);
  await p.click('#tab-pages'); await p.click('#tab-next'); await p.waitForTimeout(200);
  await isShut(one, 'ok');
  await button(one).click(); await p.waitForTimeout(200); await isOpen(one);
  await p.focus('#tab-next'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  await isShut(cards(p).first(), 'ok');
  assert.deepEqual(p.errors, []);
});

test('TST-160 g / EX-46 (exam): a round change stops a recitation, as on the quiz', () => withSpeech(async () => {
  const p = await page(); await KINDS.exam(p);
  await cards(p).first().locator('[data-rec]').click(); await p.locator('[data-rec].on').waitFor();
  await p.click('#tab-pages'); await p.click('#tab-next'); await p.waitForTimeout(300);
  assert.equal(await p.locator('[data-rec].on').count(), 0); assert.equal(await p.locator('#recMsg').count(), 0);
  assert.deepEqual(p.errors, []);
}));

// ---- C, D: the folded card on every round of every exam and of the quiz, at 320 and 390
/** Each folded card: its height, its heading's row, and the words seen on its one line (none cut). */
const measure = p => p.$$eval('#qs > article.q', a => a.map(card => {
  const box = card.getBoundingClientRect(), mids = [...card.querySelector('.qtop').children].map(c => { const r = c.getBoundingClientRect(); return r.top + r.height / 2; });
  const out = { shut: card.classList.contains('shut'), h: box.height, row: Math.max(...mids) - Math.min(...mids), out: [...card.querySelectorAll('.qtop > *, .prompt')].some(c => { const r = c.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1; }), cut: [], lines: [], last: true };
  const bt = card.querySelector('[data-up]')?.getBoundingClientRect(); out.target = bt ? Math.min(bt.width, bt.height) : 0;
  for (const el of card.querySelectorAll('.ask, .prompt')) {
    const b = el.getBoundingClientRect(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), seen = []; let final = null;
    for (let t; (t = walk.nextNode());) for (const m of t.data.matchAll(/\S+/g)) {
      const g = document.createRange(); g.setStart(t, m.index); g.setEnd(t, m.index + m[0].length);
      const rs = [...g.getClientRects()].filter(r => r.width); if (!rs.length) continue;
      const mid = rs[0].top + rs[0].height / 2, on = mid > b.top && mid < b.bottom; final = on;
      if (!on) continue;
      seen.push(Math.round(mid));
      // a word on the line is whole: not split over lines, inside the box (digits and marks give several rects on one line)
      if (rs.some(r => Math.abs(r.top - rs[0].top) > 10 || r.left < b.left - 1 || r.right > b.right + 1)) out.cut.push(m[0]);
    }
    if (el.matches('.prompt')) { out.lines.push(seen.length ? Math.max(...seen) - Math.min(...seen) : 99); out.last = final; }
  }
  // «…» stands after a title that is cut, and only there
  const ask = card.querySelector('.ask'); if (ask) out.dots = (ask.nextSibling?.textContent === '…') === (ask.scrollHeight > ask.clientHeight);
  return out;
}));

for (const width of [320, 390]) {
  test(`TST-160 e / EX-46 (${width}): every folded card of every round is one row and one line, at most 160 px, no word cut`, async () => {
    const p = await page(); await p.setViewportSize({ width, height: 844 });
    const exams = json('data/exams/index.json').exams.filter(e => e.file && e.status === 'published').map(e => ({ id: e.id, q: json('data/exams/' + e.file).questions }));
    const state = (x, round) => ({ grades: Object.fromEntries(x.q.map((q, i) => [q.id, ['ok', 'mid', 'bad'][i % 3]])), open: {}, round, updatedAt: Date.now() });
    const bad = []; let seen = 0, tall = 0;
    const check = async where => {
      for (const [i, c] of (await measure(p)).entries()) {
        seen++; tall = Math.max(tall, c.h);
        if (!c.shut || c.h > 160 || c.row > 4 || c.out || c.cut.length || c.lines.some(l => l > 12) || !c.last || c.dots === false || c.target < 44) bad.push(`${where} #${i + 1} ${JSON.stringify(c)}`);
      }
    };
    await seed(p, Object.fromEntries(exams.map(x => ['exam:' + x.id, state(x, x.q[0].type)])));
    for (const x of exams) {
      await go(p, 'exam/?id=' + x.id);
      for (const t of [...new Set(x.q.map(q => q.type))]) { if (!await p.locator('#tab-' + t).count()) continue; await p.click('#tab-' + t); await p.waitForTimeout(100); await check(`${x.id} ${t}`); }
    }
    // the quiz: «أكمل» of page 29 and the written rounds of the first two quarters
    await seed(p, { 'quiz:g': Object.fromEntries(PAGE29.map(v => [v, 'ok'])) }); await KINDS.quiz(p); await check('quiz next');
    await go(p, 'quiz/?by=rub&from=1&to=2'); await cards(p).first().waitFor().catch(() => {});
    for (const t of ['pages', 'topic-end', 'repeated-word', 'lookalikes', 'mid-verse', 'chain']) { if (!await p.locator('#tab-' + t).count()) continue; await p.click('#tab-' + t); await p.waitForTimeout(150); await check('quiz ' + t); }
    console.log(`# ${width}: ${seen} folded cards, tallest ${Math.round(tall)} px`);
    assert.ok(seen > 600, 'cards measured ' + seen);
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} of ${seen}`);
    assert.deepEqual(p.errors, []);
  });
}

test('TST-160 e / EX-46 (320): a bayt asked in two hemistichs shows one line, the end of it', async () => {
  const p = await page(); await p.setViewportSize({ width: 320, height: 844 });
  const ids = json('data/exams/' + json('data/exams/index.json').exams.find(e => e.id === 'tuhfa').file).questions.filter(q => q.type === 'next-bayt').map(q => q.id);
  await seed(p, { 'exam:tuhfa': { grades: Object.fromEntries(ids.map(i => [i, 'ok'])), open: {}, round: 'next-bayt', updatedAt: Date.now() } });
  await go(p, 'exam/?id=tuhfa'); await p.click('#tab-next-bayt'); const c = cards(p).first(); await c.waitFor();
  assert.equal(await c.locator('.prompt .bayt .h').count(), 2);
  const seen = await c.locator('.prompt').evaluate(el => { const b = el.getBoundingClientRect(); return [...el.querySelectorAll('.h')].map(h => { const g = document.createRange(); g.selectNodeContents(h); return [...g.getClientRects()].some(r => r.top + r.height / 2 > b.top && r.top + r.height / 2 < b.bottom); }); });
  assert.deepEqual(seen, [false, true]);
  assert.ok((await c.boundingBox()).height <= 160);
  assert.deepEqual(p.errors, []);
});

// TST-143's way (qfont-ink.test.mjs): the dark pixels of the one line, drawn as the folded card clips it and unclipped
test('TST-160 e / NFR-TYP-07: no mark of the folded line is cut, in the Hafs face, for the verses with the most marks', async () => {
  const tz = loadTanzil();
  for (const width of [320, 390]) for (const scheme of ['light', 'dark']) {
    const p = await page(scheme, 3); await p.setViewportSize({ width, height: 844 });
    await seed(p, { 'quiz:g': { [PAGE29[0]]: 'ok' } }); await KINDS.quiz(p);
    for (const k of ['2:282', '2:76', '21:5', '5:3', '24:35', '36:52', '2:72', '9:61']) {
      await p.evaluate(async text => {
        const el = document.querySelector('#qs > article.q.shut .prompt'); el.innerHTML = `<div><span class="frag qf"></span></div>`; el.querySelector('span').textContent = text;
        el.scrollIntoView({ block: 'center' }); await document.fonts.ready;
        // only the words of the line that is seen are inked
        const t = el.querySelector('span').firstChild, b = el.getBoundingClientRect(), f = document.createDocumentFragment();
        const words = []; for (const part of t.data.split(/( +)/)) { const s = document.createElement('span'); s.textContent = part; f.appendChild(s); if (part.trim()) words.push(s); }
        t.replaceWith(f);
        for (const w of words) { const r = w.getBoundingClientRect(), m = r.top + r.height / 2; if (m < b.top || m > b.bottom) w.style.visibility = 'hidden'; w.style.color = '#000'; }
        el.style.background = '#fff'; el.style.borderColor = 'transparent';
      }, toHafs(joinPauses(tz.verses.get(k))));
      const dark = async () => {
        const b = await p.locator('#qs > article.q.shut .prompt').boundingBox();
        const png = (await p.screenshot({ clip: { x: b.x + 2, y: b.y - 14, width: b.width - 4, height: b.height + 28 } })).toString('base64');
        return p.evaluate(async s => { const img = new Image(); img.src = 'data:image/png;base64,' + s; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 14, img.width, img.height - 28); const all = g.getImageData(0, 0, img.width, img.height).data; const n = x => { let k = 0; for (let i = 0; i < x.length; i += 4) if (x[i] < 60 && x[i + 1] < 60 && x[i + 2] < 60) k++; return k; }; return [n(d.data), n(all)]; }, png);
      };
      // the page's own text around the box is not black in either scheme's measure: only the line's
      await p.evaluate(() => { const c = document.querySelector('#qs > article.q.shut'); c.style.background = '#fff'; c.style.borderColor = '#fff'; c.querySelector('.qtop').style.visibility = 'hidden'; });
      const [clipped] = await dark();
      await p.evaluate(() => { document.querySelector('#qs > article.q.shut .prompt').style.overflow = 'visible'; });
      const [, all] = await dark();
      assert.ok(clipped > 100, `${k} ${width} ${scheme}: ink was seen`);
      assert.equal(clipped, all, `${k} ${width} ${scheme}: ${all - clipped} dark pixels cut`);
    }
    assert.deepEqual(p.errors, []);
  }
});

test('TST-160 g / EX-46: after a reload graded cards are folded, a revealed one not graded is open, nothing scrolls', async () => {
  for (const kind of ['quiz', 'exam']) {
    const p = await page(); await KINDS[kind](p);
    const one = cards(p).nth(0), two = cards(p).nth(1);
    await button(one).click(); await grade(one, 'ok').click(); await p.waitForTimeout(200);
    await button(two).click(); await p.waitForTimeout(600);
    await p.evaluate(() => scrollTo(0, 0)); await p.reload(); await settle(p); await cards(p).first().waitFor(); await p.waitForTimeout(300);
    assert.equal(await p.locator('#qs > article.q.shut').count(), 1, kind);
    await isShut(p.locator('#qs > article.q.shut'), 'ok');
    assert.equal(await p.locator('#qs > article.q .ans').count(), 1, kind + ': the ungraded one is open');
    if (kind === 'quiz') assert.equal(await p.evaluate(() => scrollY), 0, kind);
    assert.deepEqual(p.errors, []);
  }
});

test('TST-160 g / EX-46: a round all graded is short', async () => {
  const p = await page(); await seed(p, { 'quiz:g': Object.fromEntries(PAGE29.map(v => [v, 'ok'])) }); await KINDS.quiz(p);
  assert.equal(await p.locator('#qs > article.q.shut').count(), PAGE29.length);
  const quiz = await p.evaluate(() => document.documentElement.scrollHeight);
  const q = await page(); const ids = NEXT('baqarah-4');
  await seed(q, { 'exam:baqarah-4': { grades: Object.fromEntries(ids.map(i => [i, 'ok'])), open: Object.fromEntries(ids.map(i => [i, true])), round: 'next', updatedAt: Date.now() } });
  await go(q, 'exam/?id=baqarah-4'); await cards(q).first().waitFor();
  assert.equal(await q.locator('#qs > article.q.shut').count(), ids.length);
  const exam = await q.evaluate(() => document.documentElement.scrollHeight);
  console.log(`# page 29 all graded ${quiz} px; baqarah-4 «أكمل» (${ids.length}) all graded ${exam} px`);
  assert.ok(quiz < 1700, 'quiz ' + quiz); // (4,684 before; the picker above the cards alone is 725 px)
  assert.ok(exam < 4500, 'exam ' + exam);
  const hs = await cards(q).evaluateAll(x => x.map(e => e.getBoundingClientRect().height));
  assert.ok(Math.max(...hs) <= 160, 'heights ' + Math.max(...hs));
});

// a build with a speech model announced and a stand-in worker that "hears" the words it was asked to check
const WORKER = `self.onmessage = ({ data: m }) => {
  if (m.type === 'load') self.postMessage({ type: 'ready' });
  if (m.type === 'start') self.W = m.words;
  if (m.type === 'end') setTimeout(() => self.postMessage({ type: 'heard', id: m.id, text: self.W.map(w => w.replace(/[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g, '').replace(/\\u0671/g, '\\u0627')).join(' '), ms: 5 }), 600);
};`;
async function withSpeech(fn) {
  const REC = DIST.replace(/\/?$/, '-rec-fold');
  fs.rmSync(REC, { recursive: true, force: true }); fs.cpSync(DIST, REC, { recursive: true });
  fs.writeFileSync(path.join(REC, 'data/asr.json'), JSON.stringify({ model: 'test', bytes: 1000 }));
  fs.writeFileSync(path.join(REC, 'assets/js/rec/worker.js'), WORKER);
  const s2 = createServer(REC); await new Promise(r => s2.listen(0, r));
  const main = BASE; BASE = `http://localhost:${s2.address().port}/`;
  try { await fn(); } finally { BASE = main; s2.close(); fs.rmSync(REC, { recursive: true, force: true }); }
}
const record = async (p, c) => { await c.locator('[data-rec]').click(); await c.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200); await c.locator('[data-rec]').click(); };

test('TST-160 h / EX-46: after a recitation the card is open with its marks; it folds on a tap elsewhere; a recording goes on', () => withSpeech(async () => {
  for (const kind of ['quiz', 'exam']) {
    const p = await page(); await KINDS[kind](p);
    const one = cards(p).nth(0), two = cards(p).nth(1);
    await record(p, one); await one.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 });
    await isOpen(one); assert.equal(await one.locator('.g.ok').getAttribute('aria-pressed'), 'true');
    const marks = await one.locator('.rec-w button.rw').count();
    await two.locator('.qtop').click(); await p.waitForTimeout(250);
    await isShut(one, 'ok');
    await button(one).click(); await p.waitForTimeout(300);
    assert.equal(await one.locator('details.rec-d[open] .rec-w button.rw').count(), marks, kind + ': the marks are there');
    // recording in the second card: the first (graded) folds, the recording goes on
    await two.locator('[data-rec]').click(); await two.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200);
    await isShut(one, 'ok');
    assert.equal(await two.locator('[data-rec].on').count(), 1, kind + ': still listening');
    assert.equal((await two.locator('[data-rec]').textContent()).trim(), SREC.stop);
    // he goes on to the third while the second is checked: the second keeps its marks in sight until his next tap
    await two.locator('[data-rec]').click(); const three = cards(p).nth(2); await three.locator('.qtop').click();
    await two.locator('.rec-w button.rw').first().waitFor({ timeout: 10000 }); await p.waitForTimeout(200);
    assert.equal(await two.locator('.gradetag.ok').count(), 1);
    assert.equal(await two.evaluate(e => e.classList.contains('shut')), false, kind + ': open when the result comes');
    await three.locator('.qtop').click(); await p.waitForTimeout(250);
    await isShut(two, 'ok');
    assert.deepEqual(p.errors, [], kind);
  }
}));

test('TST-160 i / EX-46: folding changes nothing that is stored; a profile saved before reads back folded', async () => {
  const run = async (kind, folds) => {
    const p = await page(); await KINDS[kind](p);
    const one = cards(p).nth(0), two = cards(p).nth(1);
    const ids = [await one.getAttribute('data-q'), await two.getAttribute('data-q')];
    await button(one).click(); await grade(one, 'ok').click(); await p.waitForTimeout(200);
    if (folds) { await two.locator('.qtop').click(); await button(one).click(); await two.locator('.qtop').click(); }
    await button(two).click(); await grade(two, 'bad').click(); await p.waitForTimeout(800);
    const state = kind === 'quiz' ? await kv(p, 'quiz:g') : (await kv(p, 'exam:baqarah-1')).grades;
    return { n: Object.keys(state).length, g: Object.values(state).sort(), ev: (await events(p)).map(e => e[1]).sort(), ids };
  };
  // (the quiz deals its cards at random: compared by the grades given, not by the verses)
  for (const kind of ['quiz', 'exam']) { const a = await run(kind, false), b = await run(kind, true); assert.deepEqual([b.n, b.g, b.ev], [a.n, a.g, a.ev], kind); }
  const p = await page(); const id = NEXT('baqarah-1')[0];
  await seed(p, { 'exam:baqarah-1': { grades: { [id]: 'mid' }, open: { [id]: true }, round: 'next', updatedAt: Date.now() } });
  await go(p, 'exam/?id=baqarah-1'); await cards(p).first().waitFor();
  await isShut(p.locator(`[data-q="${id}"]`), 'mid');
  assert.deepEqual((await kv(p, 'exam:baqarah-1')).open, { [id]: true }, 'what was saved is kept');
  assert.deepEqual(p.errors, []);
});

test('TST-160 j / EX-46: the random exam and the review show one card: it never folds, «التالي» is there', async () => {
  const set = { set: ['q/2:2/next', 'q/2:6/next'], idx: 0, grades: [null, null], session: 's-test', startedAt: Date.now(), done: false, updatedAt: Date.now() };
  const t = Date.now() - 5 * 864e5, ev = { id: 'old-1', t, updatedAt: t, dev: 'd', session: 's-old', tool: 'exam', src: 'quran', type: 'next', qid: 'q/2:2/next', g: 'bad', deleted: false, snap: { ask: 'a', prompt: 'p', answerRefs: ['2:3'], answer: 'x', unit: '' } };
  for (const [what, o, e, url] of [['random', { 'random:current': set }, [], 'random/'], ['review', {}, [ev], 'random/?due=1']]) {
    const p = await page(); await seed(p, o, e); await go(p, url); const c = p.locator('#rq'); await c.waitFor();
    await c.locator('#reveal').click(); await c.locator('[data-g="ok"]').click(); await p.waitForTimeout(300);
    await c.locator('.prompt').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('.shut').count(), 0, what);
    await isOpen(c);
    const next = p.locator('#next, #result').first(); await next.scrollIntoViewIfNeeded(); assert.ok(await next.isVisible(), what);
    if (what === 'random') { await p.reload(); await settle(p); await p.locator('#rq').waitFor(); assert.equal(await p.locator('.shut').count(), 0, 'random, reloaded'); }
    assert.deepEqual(p.errors, [], what);
  }
});

test('TST-160 j / EX-46: «افتح» is a button; it takes the focus when the card that had it folds, and Enter opens the card', async () => {
  for (const kind of ['quiz', 'exam']) {
    const p = await page(); await KINDS[kind](p);
    const one = cards(p).nth(0), two = cards(p).nth(1);
    await place(one, 100); await button(one).click(); await grade(one, 'ok').click(); await p.waitForTimeout(200);
    assert.equal(await one.evaluate(e => e.contains(document.activeElement)), true);
    await place(two, 250); // (where the page can make the fold good)
    // a tap that leaves the focus where it was (Safari does not focus what is tapped)
    await two.locator('.qtop').evaluate(e => e.click()); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => document.activeElement?.textContent), S.exam.open, kind);
    assert.equal(await button(one).evaluate(b => b.tagName), 'BUTTON');
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await isOpen(one);
    assert.equal(await p.evaluate(() => document.activeElement?.textContent), S.exam.hide, kind + ': focus on «أخفِ»');
    assert.deepEqual(p.errors, [], kind);
  }
});

test('TST-160 j / NFR-A11Y-01: axe on folded cards, light and dark', { skip: !axeSource && 'axe-core not installed' }, async () => {
  for (const scheme of ['light', 'dark']) {
    const p = await page(scheme); await seed(p, { 'quiz:g': { [PAGE29[0]]: 'ok', [PAGE29[1]]: 'mid', [PAGE29[2]]: 'bad' } }); await KINDS.quiz(p);
    assert.equal(await p.locator('#qs > article.q.shut').count(), 3);
    await p.waitForTimeout(300); await p.evaluate(axeSource);
    const v = await p.evaluate(async () => (await window.axe.run(document)).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id));
    assert.deepEqual(v, [], scheme);
  }
});

test('TST-160 k / VIS-08: cards stand 32 px apart, each with a thick top edge, in the grade\'s colour once graded', async () => {
  for (const scheme of ['light', 'dark']) for (const kind of ['quiz', 'exam']) {
    const p = await page(scheme); await KINDS[kind](p);
    const look = () => cards(p).evaluateAll(x => x.map((e, i) => { const s = getComputedStyle(e); return { gap: i ? Math.round(e.getBoundingClientRect().top - x[i - 1].getBoundingClientRect().bottom) : null, edge: parseFloat(s.borderTopWidth), colour: s.borderTopColor, side: s.borderInlineStartColor }; }));
    for (const c of await look()) { if (c.gap != null) assert.equal(c.gap, 32, `${kind} ${scheme}`); assert.ok(c.edge >= 4, `${kind}: edge ${c.edge}`); }
    const plain = (await look())[0].colour;
    const ratio = await cards(p).first().evaluate(e => { const L = c => { const [r, g, b] = c.match(/\d+/g).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const s = getComputedStyle(e); return [s.backgroundColor, getComputedStyle(document.body).backgroundColor].map(c => { const a = L(s.borderTopColor), b = L(c); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }); });
    assert.ok(Math.min(...ratio) >= 2.9, `${kind} ${scheme}: the ungraded edge ${ratio}`);
    const one = cards(p).first(); await button(one).click(); await grade(one, 'bad').click(); await p.waitForTimeout(300);
    const [a] = await look(); assert.notEqual(a.colour, plain); assert.equal(a.colour, a.side, kind + ': the edge has the grade\'s colour');
    await place(cards(p).nth(1), 200); await cards(p).nth(1).locator('.qtop').click(); await p.waitForTimeout(200);
    assert.equal(await one.evaluate(e => e.classList.contains('shut')), true);
    const [f, second] = await look(); assert.equal(f.colour, a.colour, 'folded too'); assert.equal(second.gap, 32);
    const mid = await cards(p).first().locator('.qtop').evaluate(e => [e.querySelector('.gradetag'), e.querySelector('button')].map(x => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; }));
    assert.ok(Math.abs(mid[0] - mid[1]) <= 1, `${kind} ${scheme}: badge and «افتح» line up ${mid}`);
  }
});
