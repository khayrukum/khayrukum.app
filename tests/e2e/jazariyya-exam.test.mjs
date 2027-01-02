// TST-124 (e2e): EX-43, RND-12 — the exam of «المقدمة الجزرية» as the reader meets it at phone width (320 px, the
// narrowest): from the hub, one question of every round answered and graded, «سجلي» under the poem's name, the same
// after a reload and offline; the random exam with the Jazariyya alone; the Tuhfa's exam untouched.
// Needs dist/ (npm run build) or KH_DIST.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { AD } from '../../site/assets/js/core/strings.admin.ar.js';
import { loadTanzil, resolve } from '../lib/tanzil.mjs';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { SRND } from '../../site/assets/js/core/strings.random.ar.js';
import { M } from '../../site/assets/js/core/strings.matn.ar.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const T = json('site/data/jazariyya/abyat.json'), TU = json('site/data/tuhfa/abyat.json'), X = json('site/data/exams/jazariyya.json'), TX = json('site/data/exams/tuhfa.json');
const RT = json('site/data/round-types.json'), N = 109, NAME = 'المقدمة الجزرية';
const AR = '٠١٢٣٤٥٦٧٨٩', n = k => String(k).replace(/\d/g, d => AR[d]), num = s => +String(s).replace(/[٠-٩]/g, d => AR.indexOf(d)).replace(/[^\d]/g, '');
const title = r => X.roundText[r]?.title || RT.types.find(t => t.id === r).title.tuhfa;
const baytsIn = (text, abyat) => Object.entries(abyat).filter(([, b]) => b.some(h => text.includes(h))).map(([k]) => +k);
const kv = (p, k) => p.evaluate(async k => (await import('/assets/js/core/store.js')).get(k), k);
const real = errs => errs.filter(e => !/Failed to load resource|net::ERR_/.test(e));
// the first Quran example as the Tanzil text has it (never typed here): the words of its ref, cut by the tests' own resolver
const QEX = (() => { const it = X.questions.find(q => q.type === 'quran-to-tuhfa').prompt[0]; return { words: resolve(it.ref, loadTanzil(), TU.abyat).map(x => x.text).join(' '), note: it.note }; })();
const head = f => { const r = spawnSync('git', ['show', 'HEAD:' + f], { cwd: ROOT, encoding: 'buffer' }); return r.status === 0 ? r.stdout : null; };
let browser, srv, BASE; const open = new Set();

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
afterEach(async () => { for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); });
async function page(width = 320) {
  const ctx = await browser.newContext({ viewport: { width, height: 664 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text()); });
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(250));
// nothing wider than the phone: the page does not scroll sideways, and nothing inside the questions is cut or pushed out
const fits = async (p, what, width = 320) => assert.deepEqual(await p.evaluate(w => {
  const out = []; if (document.documentElement.scrollWidth > w) out.push('page ' + document.documentElement.scrollWidth);
  for (const e of document.querySelectorAll('#qs *, #rq *, #play *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > w + 0.5 || r.left < -0.5)) out.push(`${e.tagName}.${e.className} ${Math.round(r.left)}..${Math.round(r.right)}`); else if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') out.push(`cut ${e.tagName}.${e.className}`); }
  return out.slice(0, 5);
}, width), [], what);
const round = async (p, r) => { await p.click(`.rt[data-round="${r}"]`); await p.waitForFunction(r => document.querySelector(`.rt[data-round="${r}"]`).getAttribute('aria-selected') === 'true', r); };

test('EX-43, HUB-16: the hub\'s card under the Jazariyya opens its exam — one name on card, title and heading; the matn page leads to it; the Tuhfa\'s card is as it was', async () => {
  const { p } = await page();
  await p.goto(BASE); await settle(p);
  const cards = await p.$$eval('#main section.sec', ss => ss.map(s => [s.querySelector('h2').textContent, [...s.querySelectorAll('a.card')].map(a => [a.getAttribute('href').replace(/^.*?(?=(matn|exam|range)\/)/, ''), a.querySelector('.t b').textContent])])).then(x => x.find(s => s[0] === 'متون التجويد')[1]);
  assert.deepEqual(cards.filter(c => !c[0].startsWith('range/')), [['matn/', 'متن تحفة الأطفال'], ['exam/?id=tuhfa', 'اختبار تحفة الأطفال'], ['matn/?m=jazariyya', 'متن ' + NAME], ['exam/?id=jazariyya', 'اختبار ' + NAME]]);
  const sub = await p.textContent('a.card[href$="exam/?id=jazariyya"] .t'); assert.ok(sub.includes('المتن كاملًا – ١٠٩ أبيات')); assert.ok(!sub.includes('الصوت'), 'no word of a recitation: it has none');
  await fits(p, 'hub');
  await p.click('a.card[href$="exam/?id=jazariyya"]'); await p.waitForSelector('#rounds .rt');
  assert.equal(await p.textContent('#title'), 'اختبار ' + NAME); assert.equal(await p.title(), 'اختبار ' + NAME);
  assert.ok((await p.textContent('#head')).includes(S.exam.usageTuhfa)); assert.equal(await p.locator('[data-play]').count(), 0, 'no listen button');
  assert.deepEqual(await p.$$eval('#rounds .rt', xs => xs.map(x => x.dataset.round)), X.rounds);
  assert.deepEqual(await p.$$eval('#rounds .rt', xs => xs.map(x => x.firstChild.textContent)), X.rounds.map(title));
  // «قبل أن تبدأ»: the 18 chapters with their abyat, marked as ours and not reviewed
  assert.ok((await p.textContent('#qs')).includes(S.exam.oursSummary)); await p.click('#qs .fold summary, #qs [data-fold], #qs details summary').catch(() => {});
  await p.goto(BASE + 'matn/?m=jazariyya'); await p.waitForSelector('.mt-b');
  assert.deepEqual(await p.$$eval('#main nav.go a', xs => xs.map(x => [x.textContent, new URL(x.href).pathname + new URL(x.href).search])), [[M.goTest('الجزرية'), '/exam/?id=jazariyya']]);
  assert.deepEqual(p.errors, []);
});

test('EX-43: at 320 px — one question of every round answered and graded; nothing cut or scrolling sideways; «سجلي» shows them under the poem\'s name; the same after a reload, and offline', { timeout: 180000 }, async () => {
  const { ctx, p } = await page();
  await p.goto(BASE + 'exam/?id=jazariyya'); await p.waitForSelector('#rounds .rt');
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
  const graded = [];
  // the written and generated question rounds: open the first question's answer, grade it
  const G = { chapters: 'ok', 'complete-hemistich': 'ok', 'next-bayt': 'mid', 'bayt-topic': 'ok', codes: 'bad', 'quran-to-tuhfa': 'ok', chain: 'mid' };
  for (const [r, g] of Object.entries(G)) {
    const q = X.questions.find(x => x.type === r); await round(p, r); await p.waitForSelector(`[data-open="${q.id}"]`);
    assert.equal(await p.locator('#qs article.q').count(), X.questions.filter(x => x.type === r).length, r);
    await fits(p, r + ' (the whole round, closed)');
    await p.click(`[data-open="${q.id}"]`); const art = p.locator('article.q', { has: p.locator(`[data-open="${q.id}"]`) }); await art.locator('.ans').waitFor();
    const ans = await art.locator('.ans').textContent(), want = q.answer.flatMap(a => (a.ref ? [+a.ref.split(':')[2]] : []));
    if (want.length) assert.deepEqual(baytsIn(ans, T.abyat), want, `${q.id}: the answer is the bayt of this poem`);
    assert.deepEqual(baytsIn(await art.textContent(), TU.abyat), [], 'nothing of the Tuhfa');
    assert.ok(!/\[\[|\]\]|m:jazariyya|undefined/.test(await art.textContent()), q.id + ': no raw token');
    if (q.tip) assert.ok(ans.includes(S.oursNote), q.id + ': the tip is marked ours, not reviewed (CNT-01)');
    await fits(p, r + ' (answer open)');
    await art.locator(`button.g.${g}`).click(); await p.waitForFunction(([id, g]) => document.querySelector(`[data-g="${id}"][data-v="${g}"]`)?.getAttribute('aria-pressed') === 'true', [q.id, g]);
    graded.push([q.id, r, g]);
  }
  // an answer of several abyat (two that follow each other, or two apart): each bayt on its own lines under its own
  // number, in the poem's order, the two hemistichs whole, nothing cut at 320 px
  { const multi = X.questions.filter(x => x.answer.length > 1 && x.answer.every(a => a.ref)); assert.ok(multi.length >= 6, 'the letter sets that run over two abyat');
    for (const q of multi) {
      await round(p, q.type); const sel = `[data-open="${q.id}"]`; if ((await p.getAttribute(sel, 'aria-expanded')) === 'false') await p.click(sel);
      const art = p.locator('article.q', { has: p.locator(sel) }), want = q.answer.map(a => +a.ref.split(':')[2]);
      assert.deepEqual((await art.locator('.ans .al .ref').allInnerTexts()).map(num), want, q.id + ': one numbered line per bayt');
      assert.deepEqual(await art.locator('.ans .al').evaluateAll(xs => xs.map(x => [...x.querySelectorAll('.h')].map(h => h.textContent.replace(/\s*قيد المراجعة$/, '')))), want.map(b => T.abyat[b]), q.id);
      const tops = await art.locator('.ans .al').evaluateAll(xs => xs.map(x => { const r = x.getBoundingClientRect(); return [r.top, r.bottom]; })); for (let i = 1; i < tops.length; i++) assert.ok(tops[i][0] >= tops[i - 1][1] - 0.5, q.id + ': the abyat do not overlap');
      await fits(p, q.id + ' (several abyat)'); await p.click(sel);
    } }
  // the chain shown: the first word of every bayt of its group, the edition's marks off, «قيد المراجعة» once
  { await round(p, 'chain'); const q = X.questions.find(x => x.type === 'chain'), art = p.locator('article.q', { has: p.locator(`[data-open="${q.id}"]`) });
    await art.locator('[data-up]').click(); // EX-46: graded above, so drawn folded
    assert.equal(await art.locator('.ans .frag.t').count(), q.answer[0].chain.length); assert.ok(await art.locator('.ans .review').count() <= 1);
    for (const t of await art.locator('.ans .frag.t').allInnerTexts()) assert.ok(!/[،؛:]$/.test(t.trim()), `«${t}»`); }
  // the Quran example is drawn in the Quran font from the Tanzil text, with where it is
  { await round(p, 'quran-to-tuhfa'); const pr = await p.textContent('#qs .prompt'); assert.ok(QEX.words.length > 0 && pr.includes(QEX.words) && pr.includes(QEX.note), pr); assert.equal(await p.locator('#qs .prompt').first().locator('.qf').count(), 1); }
  // «رقم عشوائي»: a number of 1…109 and its bayt
  await round(p, 'random-number'); await p.click('[data-act="roll"]'); await p.click('[data-act="randShow"]'); await p.waitForSelector('.ans');
  const rn = num(await p.textContent('.bignum')); assert.ok(rn >= 1 && rn <= N); assert.deepEqual(baytsIn(await p.textContent('.ans'), T.abyat), [rn]); await fits(p, 'random-number');
  // «ما رقمه؟»: the bayt shown, four numbers of the poem, the right one its own
  await round(p, 'which-number'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs article.drill .choice'); assert.ok((await p.textContent('.rt[data-round="which-number"] .c')).endsWith('/' + n(N)), 'the drill runs over the 109 abyat');
  const wb = baytsIn(await p.textContent('#qs article.drill .prompt'), T.abyat); assert.equal(wb.length, 1);
  const picks = (await p.locator('#qs .choice').allInnerTexts()).map(num); assert.equal(picks.length, 4); assert.ok(picks.every(k => k >= 1 && k <= N) && picks.includes(wb[0])); await fits(p, 'which-number');
  await p.locator('#qs .choice', { hasText: new RegExp('^' + n(wb[0]) + '$') }).click(); await p.waitForSelector('#qs .choice.right'); graded.push([`jazariyya/which-number/${wb[0]}`, 'which-number', 'ok']);
  // «أوائل الحروف»: one letter per word, each an Arabic letter — never a comma or a colon; a tap shows the word
  await round(p, 'first-letters'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs article.drill button.fl');
  const fb = num(await p.locator('#qs .qtag').innerText()), words = T.abyat[fb].join(' ').split(' ');
  const letters = await p.locator('#qs button.fl').allInnerTexts(); assert.equal(letters.length, words.length, 'bayt ' + fb);
  for (const l of letters) assert.match(l, /^[\u0621-\u063A\u0641-\u064A\u0671]$/, 'bayt ' + fb);
  await fits(p, 'first-letters'); await p.locator('#qs button.fl').first().click(); await p.waitForSelector('#qs span.fl.open'); assert.equal(await p.locator('#qs span.fl.open').innerText(), words[0]);
  await p.click('[data-act="flAll"]'); await p.waitForFunction(() => !document.querySelector('#qs button.fl')); assert.deepEqual(baytsIn(await p.textContent('#qs article.drill'), T.abyat), [fb]); await fits(p, 'first-letters (shown whole)');
  await p.click('[data-flg="ok"]'); graded.push([`jazariyya/first-letters/${fb}`, 'first-letters', 'ok']);
  // «الإخفاء التدريجي»: bayt 1 in full, then hidden a quarter at a time; the first word stays
  await round(p, 'progressive-hide'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs article.drill .hw-open');
  assert.deepEqual(await p.locator('#qs .hw-open').allInnerTexts(), T.abyat[1].join(' ').split(' '));
  for (let i = 0; i < 4; i++) await p.click('[data-act="hdMore"]');
  assert.deepEqual(await p.locator('#qs .hw-open').allInnerTexts(), [T.abyat[1][0].split(' ')[0]]); assert.equal(await p.locator('#qs button.hw').count(), T.abyat[1].join(' ').split(' ').length - 1); await fits(p, 'progressive-hide');
  await p.click('[data-flg="mid"]'); graded.push(['jazariyya/progressive-hide/1', 'progressive-hide', 'mid']);
  // «رتّب الأبيات»: four following abyat by their openings; tapped in order, it is right
  await round(p, 'order-verses'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('button.ord-i');
  const cards = await p.$$eval('button.ord-i', xs => xs.map(x => [+x.dataset.ord, x.querySelector('.ord-t').textContent]));
  assert.equal(cards.length, 4); for (const [b, t] of cards) { assert.ok(T.abyat[b][0].startsWith(t.replace(' …', '')) || T.abyat[b][0].replace(/[،؛:]+$/, '') === t, `card of bayt ${b}: «${t}»`); assert.ok(!/[،؛:]( …)?$/.test(t)); }
  await fits(p, 'order-verses');
  const start = Math.min(...cards.map(c => c[0])); for (let i = 0; i < 4; i++) await p.click(`button.ord-i[data-ord="${start + i}"]`);
  await p.waitForSelector('#qs .banner.good'); graded.push([`jazariyya/order-verses/${start}`, 'order-verses', 'ok']); await fits(p, 'order-verses (done)');
  assert.deepEqual(p.errors, []);
  // the score line counts the seven graded questions of the exam (the drills are not part of it)
  const gradable = X.questions.length; assert.ok((await p.textContent('#score')).includes(n(gradable)));
  const st = await kv(p, 'exam:jazariyya'); assert.deepEqual(Object.keys(st.grades).sort(), Object.keys(G).map(r => X.questions.find(x => x.type === r).id).sort());

  // «سجلي»: every answer under the poem's name and its round's name
  const history = async () => {
    await p.goto(BASE + 'history/'); await p.waitForSelector('.evline');
    const lines = await p.locator('.evline').allInnerTexts(); assert.equal(lines.length, graded.length, lines.join(' | '));
    for (const [, r] of graded) assert.ok(lines.some(l => l.includes(NAME) && l.includes(title(r))), `${r}: «${NAME} – ${title(r)}»`);
    assert.ok(lines.every(l => l.includes(NAME)));
    assert.equal(await p.locator('.chips .chip').count(), 0, 'one source: no filter');
    // what needs review opens the question again in this poem's exam
    const rv = p.locator('.rv'); assert.equal(await rv.count(), graded.filter(g => g[2] !== 'ok').length);
    assert.ok((await rv.allInnerTexts()).every(t => t.includes(NAME))); assert.deepEqual(baytsIn(await p.textContent('#main'), TU.abyat), []);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320), 'history at 320 px');
  };
  await history();
  const link = await p.locator('.rv a[href*="exam/?id=jazariyya#q="]').first().getAttribute('href'); assert.ok(link);
  // after a reload: the grades and the place are there
  const check = async () => {
    await p.goto(BASE + 'exam/?id=jazariyya'); await p.waitForSelector('#rounds .rt');
    for (const [id, r, g] of graded.filter(x => G[x[1]])) { await round(p, r); await p.click(`[data-up][data-open="${id}"]`); /* EX-46: drawn folded */ assert.equal(await p.getAttribute(`[data-g="${id}"][data-v="${g}"]`, 'aria-pressed'), 'true', id); }
    assert.equal(await p.textContent('.rt[data-round="chain"] .c'), `${n(1)}/${n(7)}`);
    assert.equal(await p.textContent('.rt[data-round="first-letters"] .c'), `${n(1)}/${n(N)}`);
  };
  await check();
  // and offline: the exam, its text, the Quran example and «سجلي» all open
  await ctx.setOffline(true);
  await p.reload(); await p.waitForSelector('#rounds .rt'); await check();
  await round(p, 'quran-to-tuhfa'); assert.ok((await p.textContent('#qs .prompt')).includes(QEX.words));
  await round(p, 'which-number'); await p.waitForSelector('#qs article.drill, #qs .drill'); 
  await history();
  await p.goto(BASE + link.replace(/^\//, '')); await p.waitForSelector('article.q'); assert.equal(await p.getAttribute('.rt[aria-selected="true"]', 'data-round'), decodeURIComponent(link.split('#q=')[1]).split('/')[1], 'the link of «سجلي» opens the question\'s round');
  assert.deepEqual(real(p.errors), []);
});

test('RND-12: the random exam — the Jazariyya is a source with its range 1…109 and a chip for each of its 18 chapters by its short name; chosen alone, every question is its own; a chapter\'s chip keeps the questions inside it', { timeout: 120000 }, async () => {
  const { p } = await page();
  await p.goto(BASE + 'random/'); await p.waitForSelector('#rq'); await settle(p);
  const openCtl = async () => { if (await p.locator('#ctl:not([open]) > summary').count()) await p.click('#ctl > summary'); };
  await openCtl();
  assert.equal(await p.locator('[data-src="jazariyya"]').count(), 1); assert.ok((await p.textContent('[data-src="jazariyya"]')).includes(NAME)); assert.ok((await p.textContent('[data-src="jazariyya"]')).includes('بيت ١–١٠٩'));
  assert.ok((await p.textContent('#main')).includes(SRND.rangePoem(NAME)));
  assert.deepEqual(await p.$$eval('[data-quick="jazariyya"]', xs => xs.map(x => [x.textContent, +x.dataset.a, +x.dataset.b])), [[SRND.allTuhfa, 1, N], ...T.chapters.map(c => [c.short, c.from, c.to])]);
  assert.equal(await p.locator('#from-jazariyya option').count(), N); assert.equal(await p.locator('#from-tuhfa option').count(), 61, 'the Tuhfa\'s range as before');
  await fits(p, 'random: the settings open');
  for (const s of await p.$$eval('[data-src][aria-pressed="true"]', xs => xs.map(x => x.dataset.src))) if (s !== 'jazariyya') { await p.click(`[data-src="${s}"]`); await p.waitForTimeout(100); await openCtl(); }
  await p.click('#newSet'); await p.waitForSelector('#rq');
  let cur = await kv(p, 'random:current'); assert.equal(cur.set.length, 15); assert.ok(cur.set.every(id => id.startsWith('jazariyya/')), cur.set.join(' '));
  for (let i = 0; i < cur.set.length; i++) {
    const id = cur.set[i], tag = await p.textContent('#rq .qtag'); assert.ok(tag.includes(NAME), tag);
    const g = /^jazariyya\/(random|which)-number\/(\d+)$/.exec(id);
    if (g?.[1] === 'which') { assert.deepEqual(baytsIn(await p.textContent('#rq .prompt'), T.abyat), [+g[2]]); const picks = (await p.locator('#rq .choice').allInnerTexts()).map(num); assert.ok(picks.includes(+g[2]) && picks.every(k => k >= 1 && k <= N)); await p.locator('#rq .choice').first().click(); }
    else {
      if (g) assert.equal(await p.textContent('#rq .ask'), SRND.askBayt(n(+g[2]), 'الجزرية'));
      await p.click('#reveal'); await p.waitForSelector('#rq .ans');
      const want = g ? [+g[2]] : X.questions.find(q => q.id === id).answer.flatMap(a => (a.ref ? [+a.ref.split(':')[2]] : []));
      if (want.length) assert.deepEqual(baytsIn(await p.textContent('#rq .ans'), T.abyat), want, id);
      assert.deepEqual(baytsIn(await p.textContent('#rq'), TU.abyat), [], id + ': nothing of the Tuhfa');
      await p.click('#rq [data-g="ok"]');
    }
    await fits(p, 'random ' + id);
    if (i < cur.set.length - 1) { await p.click('#next'); await p.waitForFunction(k => document.querySelector('#rq .qn')?.textContent.includes(k), SRND.qOf(n(i + 2), n(cur.set.length))); }
  }
  // one chapter («المقطوع والموصول», 79–93): the questions stay inside it
  await openCtl(); const c = T.chapters[13]; await p.click(`[data-quick="jazariyya"][data-a="${c.from}"]`); await p.waitForTimeout(100); await openCtl();
  await p.click('#newSet'); await p.waitForSelector('#rq'); cur = await kv(p, 'random:current');
  for (const id of cur.set) { const q = X.questions.find(x => x.id === id); const bs = q ? q.answer.flatMap(a => (a.ref ? [a.ref] : (a.chain || []).map(x => x.ref))).map(r => +r.split(':')[2]) : [+id.split('/')[2]]; assert.ok(bs.length && bs.every(b => b >= c.from && b <= c.to), id); }
  assert.deepEqual((await kv(p, 'random:prefs')).ranges.jazariyya, [c.from, c.to]);
  assert.deepEqual(p.errors, []);
});

test('EX-43: the Tuhfa\'s exam beside it — its 86 questions, its saved progress kept through everything done in the Jazariyya\'s, and its built files byte for byte the site\'s', { timeout: 120000 }, async () => {
  // the build writes JSON without spaces: the same values as the site's files — and those are the last commit's, byte
  // for byte (no pinned hash: a later correction of the Tuhfa passes; a change made by this work does not)
  for (const f of ['data/exams/tuhfa.json', 'data/tuhfa/abyat.json', 'data/tuhfa/sharh.json']) {
    const want = json('site/' + f); if (f.startsWith('data/exams/')) for (const k of ['plainQuotes', 'ported', 'retired']) delete want[k]; // OFF-05g: what only the tools read is not shipped
    assert.equal(fs.readFileSync(path.join(DIST, f), 'utf8'), JSON.stringify(want), f + ': the built file is the site\'s');
    const h = head('site/' + f); if (h) assert.ok(h.equals(fs.readFileSync(path.join(ROOT, 'site', f))), f + ' differs from the last commit');
  }
  assert.equal(TX.questions.length, 86);
  const { p } = await page(390);
  await p.goto(BASE + 'exam/?id=tuhfa'); await p.waitForSelector('#rounds .rt');
  assert.ok((await p.textContent('#score')).includes('٨٦')); assert.equal(await p.locator('#rounds .rt').count(), 13);
  await round(p, 'next-bayt'); await p.click('[data-open="tuhfa/next-bayt/01"]'); await p.locator('article.q', { has: p.locator('[data-open="tuhfa/next-bayt/01"]') }).locator('button.g.mid').click(); await p.waitForTimeout(200);
  await round(p, 'first-letters'); await p.click('[data-act="drillMore"]'); await p.waitForSelector('#qs button.fl'); await p.click('[data-flg="ok"]'); await p.waitForTimeout(200);
  const before = await kv(p, 'exam:tuhfa'); assert.deepEqual(before.grades, { 'tuhfa/next-bayt/01': 'mid' });
  // the Jazariyya's exam: a grade, a drill, a reset
  await p.goto(BASE + 'exam/?id=jazariyya'); await p.waitForSelector('#rounds .rt'); await round(p, 'next-bayt');
  const q = X.questions.find(x => x.type === 'next-bayt'); await p.click(`[data-open="${q.id}"]`); await p.locator('article.q', { has: p.locator(`[data-open="${q.id}"]`) }).locator('button.g.bad').click(); await p.waitForTimeout(200);
  await p.click('#resetBtn'); await p.locator('#resetBox button').first().click(); await p.waitForFunction(() => !document.querySelector('#qs [aria-pressed="true"][data-g]'));
  assert.deepEqual((await kv(p, 'exam:jazariyya')).grades, {});
  const after = await kv(p, 'exam:tuhfa'); assert.deepEqual(after.grades, before.grades); assert.deepEqual(after.letters, before.letters); assert.equal(after.updatedAt, before.updatedAt, 'the Tuhfa\'s state was not written');
  await p.goto(BASE + 'exam/?id=tuhfa'); await p.waitForSelector('#rounds .rt'); await round(p, 'next-bayt');
  await p.click('[data-up][data-open="tuhfa/next-bayt/01"]'); // EX-46
  assert.equal(await p.getAttribute('[data-g="tuhfa/next-bayt/01"][data-v="mid"]', 'aria-pressed'), 'true'); assert.deepEqual(baytsIn(await p.textContent('#qs'), T.abyat), [], 'nothing of the Jazariyya in the Tuhfa\'s exam');
  // «سجلي»: two sources now, each under its own name
  await p.goto(BASE + 'history/'); await p.waitForSelector('.chips .chip'); assert.deepEqual((await p.locator('.chips .chip').allInnerTexts()).slice(1).sort(), ['تحفة الأطفال', NAME].sort());
  assert.deepEqual(p.errors, []);
});

test('EX-43, ADM-02: /admin/ lists every tip of the Jazariyya\'s exam — ours, not reviewed — with its question, its answer and a way into the exam; a verdict is kept; nothing wider than 320 px', { timeout: 120000 }, async () => {
  const R = json('site/data/review.json'), ids = R.exams.find(x => x.id === 'jazariyya').tips; assert.deepEqual(ids, X.questions.filter(q => q.tip).map(q => q.id));
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8'); assert.ok(!sw.includes('"url":"data/review.json"'), 'the list is kept once read, not precached: its size costs the precache nothing (OFF-05d)');
  // (no worker here: the test's own password is given to the page through config.json, which a worker would answer itself)
  const ctx = await browser.newContext({ viewport: { width: 320, height: 664 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block' }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  const hash = crypto.createHash('sha256').update('كلمة-الاختبار').digest('hex');
  await ctx.route('**/config.json', async r => { let x; try { x = await (await r.fetch()).json(); } catch { return r.abort(); } x.admin = { hash }; r.fulfill({ json: x }); });
  await p.goto(BASE + 'admin/'); await p.waitForSelector('#gate'); await p.fill('#pw', 'كلمة-الاختبار'); await p.click('#gate button'); await p.waitForSelector('#copy');
  const sec = p.locator('[data-xtips="jazariyya"]'); assert.equal(await sec.count(), 1); assert.equal(await sec.locator('h2').textContent(), AD.secX(NAME)); assert.ok((await sec.textContent()).includes(AD.secXsub));
  assert.deepEqual(await sec.locator('article[data-id]').evaluateAll(xs => xs.map(x => x.dataset.id)), ids.map(id => 'tip ' + id));
  assert.ok(!/\[\[|\]\]|m:jazariyya|undefined/.test(await sec.textContent()), 'no raw token');
  // one of them, whole: the answer's bayt, the tip's own words, the link
  const id = ids.find(x => x.includes('/codes/')), q = X.questions.find(x => x.id === id), art = sec.locator(`article[data-id="tip ${id}"]`);
  assert.deepEqual(baytsIn(await art.textContent(), T.abyat), q.answer.map(a => +a.ref.split(':')[2])); assert.ok((await art.locator('[data-tip]').textContent()).includes(q.tip.replace(/«?\[\[[^\]]+\]\]»?/g, '').trim().slice(0, 12)));
  assert.equal(new URL(await art.locator('a').getAttribute('href'), BASE).pathname + new URL(await art.locator('a').getAttribute('href'), BASE).search, '/exam/?id=jazariyya');
  assert.equal(decodeURIComponent(new URL(await art.locator('a').getAttribute('href'), BASE).hash), '#q=' + id);
  assert.deepEqual(await p.evaluate(() => { const out = []; if (document.documentElement.scrollWidth > 320) out.push('page ' + document.documentElement.scrollWidth); for (const e of document.querySelectorAll('[data-xtips] *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > 320.5 || r.left < -0.5)) out.push(`${e.tagName}.${e.className} ${Math.round(r.left)}..${Math.round(r.right)}`); } return out.slice(0, 5); }), []);
  await art.locator('[data-v="ok"]').click(); await p.waitForTimeout(200); assert.equal((await kv(p, 'admin:review'))['tip ' + id].v, 'ok');
  await p.reload(); await p.waitForSelector('#copy'); assert.equal(await p.locator(`article[data-id="tip ${id}"] [data-v="ok"]`).getAttribute('aria-pressed'), 'true');
  // the link opens the question in its round
  await p.locator(`article[data-id="tip ${id}"] a`).click(); await p.waitForSelector('article.q'); assert.equal(await p.getAttribute('.rt[aria-selected="true"]', 'data-round'), 'codes');
  assert.deepEqual(p.errors, []);
});

