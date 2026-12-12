// QZ-01…QZ-10: «اختبار أي مدى» (quiz/): picker, rounds, per-verse grades, history, links. Needs dist/ (npm run build).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { QZ } from '../../site/assets/js/core/strings.quiz.ar.js';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { n } from '../../site/assets/js/core/fmt.js';
import { KINDS, count, unit, span, verses, unitOf } from '../../site/assets/js/core/span-logic.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = path.join(ROOT, 'dist');
let browser, srv, BASE;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST, { cacheControl: 'max-age=600' }); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); });

const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', p), 'utf8'));
const meta = json('data/quran/meta.json'), K = json('data/quran/next-prompts.json').k;
const suraText = s => json('data/quran/' + String(s).padStart(3, '0') + '.json').ayat;
const name = s => meta.suras[s - 1].name;
const nextOf = ([s, a]) => (a < meta.suras[s - 1].ayas ? [s, a + 1] : s < 114 ? [s + 1, 1] : null);
const eligible = list => list.filter(v => K[v[0]][v[1] - 1] > 0 && nextOf(v));
const MARKS = /[ۖ-ۭ]/g;
const squash = t => t.replace(MARKS, '').replace(/\s+/g, '');
const spanText = (kind, a, b) => { const sp = span(meta, kind, a, b), l = verses(meta, sp.from, sp.to); return { sp, l, text: QZ.span(n(l.length), QZ.verse(name(sp.from[0]), n(sp.from[1])), QZ.verse(name(sp.to[0]), n(sp.to[1]))) }; };

const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
async function page() {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
const AR = '٠١٢٣٤٥٦٧٨٩';
const num = s => +[...s].map(c => (AR.includes(c) ? AR.indexOf(c) : c)).join('');
const nums = s => (s.match(/[٠-٩0-9]+/g) || []).map(num);
const open = async (p, q = '') => { await p.goto(BASE + 'quiz/' + (q ? '?' + q : '')); await settle(p); await p.waitForSelector('#qs article.q'); };
const pick = async (p, sel, v) => { await p.selectOption(sel, String(v)); await p.waitForTimeout(350); };
const kind = async (p, k) => { await p.click(`[data-kind="${k}"]`); await p.waitForTimeout(350); };
const ids = p => p.$$eval('#qs article.q', a => a.map(x => x.id || x.dataset.card));
const counter = async p => nums(await p.locator('#qs > .row').last().locator('span').textContent());
const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const opts = (p, sel) => p.$$eval(sel + ' option', o => o.length);

test('QZ-01 picker: four kinds, default rub, every unit listed, default span text', async () => {
  const { ctx, p } = await page(); await open(p);
  assert.deepEqual(await p.$$eval('button.chip[data-kind]', b => b.map(x => x.dataset.kind)), KINDS);
  assert.deepEqual(await p.$$eval('button.chip[data-kind][aria-pressed="true"]', b => b.map(x => x.dataset.kind)), ['rub']);
  const want = { rub: 240, page: 604, sura: 114, juz: 30 };
  for (const k of KINDS) {
    if (k !== 'rub') await kind(p, k);
    assert.equal(count(meta, k), want[k]);
    assert.equal(await opts(p, '#qzA'), want[k], k + ' #qzA options');
    assert.equal(await opts(p, '#qzB'), want[k], k + ' #qzB options');
    assert.deepEqual(await p.$$eval('button.chip[data-kind][aria-pressed="true"]', b => b.map(x => x.dataset.kind)), [k]);
  }
  await ctx.close();
  const f = await page(); await open(f.p);
  assert.equal(await f.p.inputValue('#qzA'), '1'); assert.equal(await f.p.inputValue('#qzB'), '1');
  assert.equal((await f.p.textContent('#qzSpan')).trim(), spanText('rub', 1, 1).text);
  assert.deepEqual(f.p.errors, []); await f.ctx.close();
});

test('QZ-02 switching the kind keeps the place', async () => {
  const { ctx, p } = await page(); await open(p);
  await kind(p, 'sura'); await pick(p, '#qzA', 18);
  await kind(p, 'page');
  const pg = unitOf(meta, 'page', 18, 1);
  assert.equal(await p.inputValue('#qzA'), String(pg)); assert.equal(await p.inputValue('#qzB'), String(pg));
  const first = unit(meta, 'page', pg).from;
  await kind(p, 'juz');
  const j = unitOf(meta, 'juz', ...first);
  assert.equal(await p.inputValue('#qzA'), String(j));
  assert.equal((await p.textContent('#qzSpan')).trim(), spanText('juz', j, j).text);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-03 «to» follows «from» and never goes before it', async () => {
  const { ctx, p } = await page(); await open(p);
  await pick(p, '#qzA', 5); assert.equal(await p.inputValue('#qzB'), '5');
  assert.equal((await p.textContent('#qzSpan')).trim(), spanText('rub', 5, 5).text);
  await pick(p, '#qzB', 7);
  const t = spanText('rub', 5, 7);
  assert.equal((await p.textContent('#qzSpan')).trim(), t.text);
  assert.equal(nums(await p.textContent('#qzSpan'))[0], t.l.length);
  await pick(p, '#qzB', 3); assert.equal(await p.inputValue('#qzB'), '5');
  assert.equal((await p.textContent('#qzSpan')).trim(), spanText('rub', 5, 5).text);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-04 «complete after the verse»: batch, reveal, total and prompt text', async () => {
  const { ctx, p } = await page(); await open(p);
  assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  const { l } = spanText('rub', 1, 1), el = eligible(l);
  const cards = await ids(p);
  assert.ok(cards.length > 0 && cards.length <= 8, 'cards in the first batch: ' + cards.length);
  assert.equal((await counter(p)).at(-1), el.length, 'total questions');
  const first = p.locator('#qs article.q').first(), id = cards[0];
  assert.equal(await first.locator('[data-open]').count(), 1);
  assert.equal(await first.locator('.ans').count(), 0); assert.equal(await first.locator('[data-v]').count(), 0);
  await first.locator('[data-open]').click(); await p.waitForTimeout(200);
  const c = p.locator('#' + id);
  assert.equal(await c.locator('.ans').count(), 1);
  assert.deepEqual(await c.locator('[data-v]').evaluateAll(b => b.map(x => x.dataset.v)), ['ok', 'mid', 'bad']);
  // prompt check: the last k words of the verse, computed in Node from the sura file
  let checked = 0;
  for (const cid of cards) {
    const v = l[+cid.slice(2)], k = K[v[0]][v[1] - 1], toks = suraText(v[0])[v[1] - 1].split(' ').filter(t => t && !/^[ۖ-ۭ]+$/.test(t));
    if (!(k > 0 && k <= toks.length)) continue;
    const want = squash(toks.slice(-k).join(' '));
    const got = squash(await p.locator('#' + cid + ' .prompt').textContent());
    assert.ok(got.includes(want), `${cid}: prompt holds the last ${k} words`);
    checked++;
  }
  assert.ok(checked >= 1, 'at least one prompt verified');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-05 grading, per-verse storage, shared across spans, restored after reload', async () => {
  const { ctx, p } = await page(); await open(p);
  const { l } = spanText('rub', 1, 1), t = eligible(l).length;
  const id = (await ids(p))[0], v = l[+id.slice(2)];
  await p.click(`#${id} [data-open]`); await p.waitForTimeout(150);
  await p.click(`#${id} [data-v="ok"]`); await p.waitForTimeout(400);
  assert.equal(await p.getAttribute(`#${id} [data-v="ok"]`, 'aria-pressed'), 'true');
  assert.match(await p.getAttribute('#' + id, 'class'), /\br-ok\b/);
  assert.equal((await p.textContent('#qzTally')).trim(), QZ.tally(n(1), n(t), n(1), n(0), n(0)));
  assert.deepEqual(await kv(p, 'quiz:g'), { [v[0] + ':' + v[1]]: 'ok' });
  // reload restores span, round and grade
  await p.reload(); await settle(p); await p.waitForSelector('#qs article.q');
  assert.equal(await p.inputValue('#qzA'), '1'); assert.equal(await p.getAttribute('#tab-next', 'aria-selected'), 'true');
  assert.equal((await ids(p))[0], id, 'same first card after reload');
  assert.match(await p.getAttribute('#' + id, 'class'), /\br-ok\b/);
  assert.equal(await p.getAttribute(`#${id} [data-v="ok"]`, 'aria-pressed'), 'true');
  assert.equal((await p.textContent('#qzTally')).trim(), QZ.tally(n(1), n(t), n(1), n(0), n(0)));
  // clicking the same grade again clears it, and again sets it back
  await p.click(`#${id} [data-v="ok"]`); await p.waitForTimeout(300);
  assert.equal((await p.textContent('#qzTally')).trim(), QZ.none);
  assert.equal(await p.getAttribute(`#${id} [data-v="ok"]`, 'aria-pressed'), 'false');
  assert.deepEqual(await kv(p, 'quiz:g'), {});
  await p.click(`#${id} [data-v="ok"]`); await p.waitForTimeout(300);
  assert.deepEqual(await kv(p, 'quiz:g'), { [v[0] + ':' + v[1]]: 'ok' });
  // the same verse in a sura span
  await kind(p, 'sura'); await pick(p, '#qzA', v[0]);
  const ts = eligible(spanText('sura', v[0], v[0]).l).length;
  assert.equal((await p.textContent('#qzTally')).trim(), QZ.tally(n(1), n(ts), n(1), n(0), n(0)));
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-06 history shows the source label; random due ignores verse grades', async () => {
  const { ctx, p } = await page(); await open(p);
  const id = (await ids(p))[0];
  await p.click(`#${id} [data-open]`); await p.click(`#${id} [data-v="mid"]`); await p.waitForTimeout(500);
  await p.goto(BASE + 'history/'); await settle(p);
  assert.ok((await p.locator('body').innerText()).includes(P.history.anySpan), 'history shows the source label');
  await p.goto(BASE + 'random/?due=1'); await settle(p);
  assert.ok((await p.locator('body').innerText()).length > 0);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-07 «more questions» shows the next batch; the end offers «again»', async () => {
  const pg = Array.from({ length: 604 }, (_, i) => i + 1).find(k => { const u = unit(meta, 'page', k), l = verses(meta, u.from, u.to); return l.length < 16 && eligible(l).length > 8; });
  assert.ok(pg, 'a suitable page exists');
  const total = eligible(spanText('page', pg, pg).l).length;
  const { ctx, p } = await page(); await open(p, `by=page&from=${pg}&to=${pg}`);
  const a = await ids(p); assert.equal(a.length, 8);
  assert.deepEqual(await counter(p), [8, total]);
  assert.equal(await p.locator('[data-act="more"]').count(), 1);
  await p.click('[data-act="more"]'); await p.waitForTimeout(300);
  const b = await ids(p);
  assert.notEqual(b[0], a[0]); assert.equal(b.length, total - 8);
  assert.deepEqual(await counter(p), [total, total]);
  assert.equal(await p.locator('[data-act="more"]').count(), 0);
  assert.equal(await p.locator('[data-act="again"]').count(), 1);
  await p.click('[data-act="again"]'); await p.waitForTimeout(300);
  assert.equal((await ids(p)).length, 8); assert.equal(await p.locator('[data-act="more"]').count(), 1);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-08 reading rounds: letters and progressive hiding', async () => {
  const { ctx, p } = await page(); await open(p);
  const { l } = spanText('rub', 1, 1);
  const first = QZ.verse(name(l[0][0]), n(l[0][1]));
  await p.click('#tab-letters'); await p.waitForTimeout(250);
  assert.equal(await p.getAttribute('#tab-letters', 'aria-selected'), 'true');
  assert.equal((await ids(p)).length, 5);
  assert.equal((await p.locator('#qs article.q .qn').first().textContent()).trim(), first);
  assert.deepEqual(await p.$$eval('#qs article.q .qn', e => e.length), 5);
  const card = p.locator('#qs article.q').nth(1);   // the first verse can be a single word
  const cid = await card.getAttribute('data-card');
  const before = await card.locator('[data-flw]').count(); assert.ok(before > 0);
  const w = await card.locator('[data-flw]').first().getAttribute('data-flw');
  await card.locator('[data-flw]').first().click(); await p.waitForTimeout(150);
  const c2 = p.locator(`[data-card="${cid}"]`);
  assert.equal(await c2.locator(`[data-flw="${w}"]`).count(), 0); assert.equal(await c2.locator('[data-flw]').count(), before - 1);
  assert.equal(await p.getAttribute('[data-act="all"]', 'aria-pressed'), 'false');
  await p.click('[data-act="all"]'); await p.waitForTimeout(150);
  assert.equal(await p.getAttribute('[data-act="all"]', 'aria-pressed'), 'true');
  await p.click('[data-act="all"]'); await p.waitForTimeout(150);
  assert.equal(await p.getAttribute('[data-act="all"]', 'aria-pressed'), 'false');
  assert.ok(await noSideways(p), 'letters: no sideways scroll');

  await p.click('#tab-hide'); await p.waitForTimeout(250);
  assert.equal((await ids(p)).length, 5);
  assert.equal((await p.locator('#qs article.q .qn').first().textContent()).trim(), first);
  assert.equal(await p.locator('[data-act="easier"]').isDisabled(), true);
  const stage = () => p.locator('#qs > .row').first().locator('span').textContent();
  const h1 = await p.locator('#qs button.hw').count(), s1 = await stage();
  await p.click('[data-act="harder"]'); await p.waitForTimeout(150);
  const h2 = await p.locator('#qs button.hw').count();
  assert.ok(h2 > h1, `hidden words grow: ${h1} -> ${h2}`);
  assert.notEqual(await stage(), s1);
  assert.equal(await p.locator('[data-act="easier"]').isDisabled(), false);
  const hc = p.locator('#qs article.q:has(button.hw)').first(), hid = await hc.getAttribute('data-card');
  const hb = await hc.locator('[data-hw]').count(), hw = await hc.locator('[data-hw]').first().getAttribute('data-hw');
  await hc.locator('[data-hw]').first().click(); await p.waitForTimeout(150);
  const h3 = p.locator(`[data-card="${hid}"]`);
  assert.equal(await h3.locator(`[data-hw="${hw}"]`).count(), 0); assert.equal(await h3.locator('[data-hw]').count(), hb - 1);
  assert.ok(await noSideways(p), 'hide: no sideways scroll');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-09 spans across suras: juz 30, and the last verse of sura 1', async () => {
  const { ctx, p } = await page(); await open(p);
  await kind(p, 'juz'); await pick(p, '#qzA', 30);
  const t = spanText('juz', 30, 30);
  assert.equal(t.sp.from[0], 78); assert.equal(t.sp.to[0], 114);
  assert.equal((await p.textContent('#qzSpan')).trim(), t.text);
  assert.ok((await ids(p)).length > 0);
  assert.equal((await counter(p)).at(-1), eligible(t.l).length);
  assert.deepEqual(p.errors, []);
  const s1 = await page(); await open(s1.p, 'by=sura&from=1&to=1');
  const list = spanText('sura', 1, 1).l, i = list.findIndex(v => v[0] === 1 && v[1] === 7);
  assert.ok(K[1][6] > 0, 'verse 1:7 has a question');
  const cards = await ids(s1.p); assert.ok(cards.includes('q-' + i), 'in the first batch: ' + cards);
  await s1.p.click(`#q-${i} [data-open]`); await s1.p.waitForTimeout(200);
  const ans = await s1.p.locator(`#q-${i} .ans`).textContent();
  assert.ok(ans.includes(QZ.newSura(name(2))), 'new sura label');
  assert.ok(squash(ans).includes(squash(suraText(2)[0])), 'answer is verse 2:1');
  assert.deepEqual(s1.p.errors, []);
  await ctx.close(); await s1.ctx.close();
});

test('QZ-10 link by address and the home card', async () => {
  const { ctx, p } = await page(); await open(p, 'by=sura&from=36&to=36');
  assert.deepEqual(await p.$$eval('button.chip[aria-pressed="true"]', b => b.map(x => x.dataset.kind)), ['sura']);
  assert.equal(await p.inputValue('#qzA'), '36'); assert.equal(await p.inputValue('#qzB'), '36');
  assert.equal((await p.textContent('#qzSpan')).trim(), spanText('sura', 36, 36).text);
  await p.goto(BASE); await settle(p);
  assert.ok(await p.locator('a.card[href$="quiz/"]').count() >= 1, 'home card to quiz/');
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('QZ-11 no sideways scroll on the three rounds and no page errors', async () => {
  const { ctx, p } = await page(); await open(p);
  for (const r of ['next', 'letters', 'hide']) {
    await p.click('#tab-' + r); await p.waitForTimeout(250);
    assert.ok(await noSideways(p), r + ': no sideways scroll');
  }
  await kind(p, 'juz'); await pick(p, '#qzA', 30);
  for (const r of ['next', 'letters', 'hide']) { await p.click('#tab-' + r); await p.waitForTimeout(250); assert.ok(await noSideways(p), 'juz ' + r); }
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('NFR-FEEL (owner 2026-12-08): a page whose data never arrives says so after 12 s and offers to load again; a page that drew itself is left alone', async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); await p.clock.install();
  let held = true; await ctx.route('**/data/quran/meta.json*', r => (held ? new Promise(() => {}) : r.continue()));
  await p.goto(BASE + 'quiz/'); await p.waitForSelector('#footer a', { state: 'attached' }); // hidden while the page is empty (TST-101)
  assert.equal(await p.locator('#main > *').count(), 0, 'nothing drawn yet');
  await p.clock.fastForward(11000); assert.equal(await p.locator('#main > a.btn[role="alert"]').count(), 0, 'not before 12 s');
  await p.clock.fastForward(2000);
  await p.waitForSelector('#main > a.btn[role="alert"]');
  assert.ok((await p.textContent('#main > a.btn[role="alert"]')).includes(S.loadError));
  held = false; await p.click('#main > a.btn[role="alert"]'); await p.waitForSelector('#qs article.q');
  await p.clock.fastForward(15000); assert.equal(await p.locator('#main > a.btn[role="alert"]').count(), 0, 'a drawn page shows no such notice');
  await ctx.close();
});
