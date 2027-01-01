// The Quran face in the browser, at phone width. TST-140: «عن التطبيق» credits the fonts this build has (LIC-36,
// DEP-12) and asks nothing of another host. TST-141 (NFR-TYP-09): the face and the mapped text always together — the
// font served, refused, three seconds late, offline. TST-142: every page that draws Quran text, and the clipboard.
// Needs dist/ (npm run build), or KH_DIST for a scratch build. The words are compared with the Tanzil text; none is typed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { makeSite } from '../lib/media-fixture.mjs';
import { loadTanzil } from '../lib/tanzil.mjs';
import { toHafs, joinPauses } from '../../site/assets/js/core/refs.js';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { fontsHafs } from '../../site/assets/js/core/strings.about.ar.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist');
const CFG = JSON.parse(fs.readFileSync(path.join(DIST, 'config.json'), 'utf8'));
let browser, srv, BASE;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); });

test('LIC-36, DEP-12: «عن التطبيق» credits the Quran face of this build, at 390 px, with no request to another host', async () => {
  for (const colorScheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme });
    const p = await ctx.newPage(), errors = [], out = [];
    p.on('pageerror', e => errors.push(e.message)); p.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) out.push(r.url()); });
    await p.goto(BASE + 'about/'); await p.waitForLoadState('networkidle');
    const box = p.locator('.src', { has: p.locator('h3', { hasText: P.about.fontsH }) });
    assert.equal(await box.locator('p').textContent(), CFG.quranFont === 'hafs' ? fontsHafs : P.about.fonts);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    assert.deepEqual(out, []); assert.deepEqual(errors, []);
    await ctx.close();
  }
});

// ---------- TST-141, TST-142 ----------
const skip = CFG.quranFont !== 'hafs' && 'an «amiri» build';
const rd = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'));
const tz = loadTanzil(), verse = k => tz.verses.get(k);
// every word of the Tanzil text, as the source has it and as the Hafs face is given it (with a pause sign joined too)
const sources = [...tz.verses.values(), rd('data/quran/001.json').basmala, ...Object.values(rd('data/quran/extra.json').ayat)];
const split = t => t.split(/[\s\u00A0]+/).filter(Boolean);
const SRC = new Set(sources.flatMap(v => [...split(v), ...split(joinPauses(v))])), HW = new Set([...SRC].map(toHafs));
const LETTER = /[\u0621-\u064A\u0671]/, NEVER_HAFS = /[\u06DF\u06EB\u06E3]|\u0640\u0670|[0-9\u0660-\u0669]/;

/** Every Arabic text node of the page: is it in the Hafs face, and is it in an element that holds Quran words? */
const nodes = p => p.evaluate(() => {
  const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = w.nextNode());) {
    const e = t.parentElement; if (!/[\u0600-\u06FF]/.test(t.data) || e.closest('script,style,select')) continue;
    out.push({ t: t.data, h: getComputedStyle(e).fontFamily.startsWith('"KFGQPC'), at: (e.closest('[class],[id]')?.className || e.closest('[id]')?.id || e.tagName) + '',
      q: !!e.closest('.qf, .rec-w, .fls, .ord-i, .stage[data-kind="q"] #stText') && !e.closest('.pm, .vnum, .ord-n, .ord-r, .review'),
      pm: !!e.closest('.pm'), taf: !!e.closest('.st-taf, #muTaf') });   // the tafsir's own text, in its publisher's characters
  }
  return out;
});
/** NFR-TYP-09 over what the page shows now → the number of text nodes drawn in the Hafs face (or, in the fallback, of
 *  Quran text nodes). */
async function census(p, where, hafs = true) {
  assert.equal(await p.evaluate(() => document.documentElement.dataset.qf), hafs ? 'h' : 'a', where);
  const bad = [], all = await nodes(p); let k = 0;
  for (const x of all) {
    const words = split(x.t).filter(w => LETTER.test(w) && w.length > 1);
    if (hafs && x.h) { k++; if (NEVER_HAFS.test(x.t) || words.some(w => !HW.has(w))) bad.push(['in the Hafs face', x.at, x.t]); }
    else if (hafs && x.q) bad.push(['Quran text outside the Hafs face', x.at, x.t]);
    else if (!x.taf && x.t.includes('\u06E1')) bad.push(['a mapped sign outside the Hafs face', x.at, x.t]);
    if (!hafs && x.h) bad.push(['the Hafs face in the fallback', x.at, x.t]);
    if (!hafs && x.q) { k++; if (words.some(w => !SRC.has(w))) bad.push(['not the source text', x.at, x.t]); }
    if (x.pm && x.h) bad.push(['a poem in the Hafs face', x.at, x.t]);
  }
  assert.deepEqual(bad.slice(0, 5), [], `${where}: ${bad.length}`);
  return k;
}
/** A drill round of «اختبار أي مدى» starts with the choice of its batch. */
const startDrill = async p => { const b = p.locator('#qs [data-act="dmore"]'); if (await b.count()) await b.first().click(); };
const at390 = async (opts = {}, base = BASE) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...opts });
  const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  p.go = async u => { await p.goto(base + u); await p.waitForLoadState('networkidle'); };
  return { ctx, p };
};
const HAFS_FILE = '**/kfgqpc-hafs-22.woff2';

test('TST-141 (a, b): the font served — «h» and the mapped text; refused — «a», «Amiri Quran», the source text', { skip }, async () => {
  for (const colorScheme of ['light', 'dark']) for (const served of [true, false]) {
    const { ctx, p } = await at390({ colorScheme }); const asked = [];
    p.on('request', r => asked.push(r.url()));
    if (!served) await p.route(HAFS_FILE, r => r.abort());
    await p.go('quiz/?by=sura&from=78&to=78'); await p.waitForSelector('#qs article.q .qf');
    assert.ok((await census(p, `${colorScheme} served=${served}`, served)) > 0);
    assert.match(await p.$eval('.frag.qf', e => getComputedStyle(e).fontFamily), served ? /^"KFGQPC Hafs"/ : /^"Amiri Quran"/);
    await p.evaluate(() => document.fonts.ready);
    assert.equal(asked.some(u => u.endsWith('amiri-quran-400.woff2')), !served, 'OFF-35: «Amiri Quran» is fetched only when the Hafs file fails');
    assert.deepEqual(p.errors, []); await ctx.close();
  }
});

test('TST-141 (c): the font three seconds late — the page stays as it was drawn, nothing changes size; the next page has it', { skip }, async () => {
  const { ctx, p } = await at390(); let late = true;
  await p.route(HAFS_FILE, async r => { if (late) await new Promise(ok => setTimeout(ok, 3000)); await r.continue().catch(() => {}); });
  await p.goto(BASE + 'quiz/?by=sura&from=78&to=78'); await p.waitForSelector('#qs article.q .qf');
  const boxes = () => p.$$eval('#qs .qf, #qs article', els => els.map(e => { const r = e.getBoundingClientRect(); return [r.width, r.height].map(Math.round).join('x'); }));
  await p.evaluate(() => document.fonts.load('1em "Amiri Quran"', '\u0628')); await p.waitForTimeout(300);
  const before = await boxes(); await p.waitForTimeout(3000); await p.waitForLoadState('networkidle');
  assert.deepEqual(await boxes(), before); await census(p, 'late', false);
  late = false; await p.go('quiz/?by=sura&from=78&to=78'); await p.waitForSelector('#qs article.q .qf'); await census(p, 'the next page');
  await ctx.close();
});

test('TST-141 (d): offline after the first visit — the Hafs face, from the precache', { skip }, async () => {
  const { ctx, p } = await at390({ serviceWorkers: 'allow' });
  await p.goto(BASE); await p.getByText('جاهز للعمل دون إنترنت').waitFor({ timeout: 30000 });
  await ctx.setOffline(true);
  await p.goto(BASE + 'quiz/?by=page&from=3&to=3'); await p.waitForSelector('#qs article.q .qf');
  assert.ok((await census(p, 'offline')) > 0);
  await ctx.close();
});

test('TST-142 (a): every page of a build that draws Quran text', { skip }, async () => {
  const { ctx, p } = await at390(), seen = {};
  const see = async (name, where) => { seen[name] = (seen[name] || 0) + await census(p, where || name); };
  const reveal = () => p.evaluate(() => { for (const b of document.querySelectorAll('#qs .btn.show:not([data-round])')) b.click(); });
  // the hub draws no Quran text and does not ask for the Hafs file (NFR-PERF-02)
  await p.go(''); assert.deepEqual(await p.evaluate(() => [document.documentElement.dataset.qf, document.querySelectorAll('.qf').length]), [undefined, 0], 'hub');
  for (const u of ['sura/?s=2', 'sura/?s=10', 'sura/?s=16']) {
    await p.go(u); await p.waitForSelector('#suFacts');
    await p.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; }); await see('sura', u);
  }
  // «اختبار أي مدى»: every tab, its answers shown
  await p.go('quiz/?by=sura&from=2&to=2'); await p.waitForSelector('#rounds [role=tab]');
  for (const id of await p.$$eval('#rounds [role=tab]', t => t.map(x => x.id))) {
    await p.click('#' + id); await p.waitForTimeout(250); await startDrill(p); await p.waitForTimeout(150); await see('quiz', 'quiz ' + id);
    await reveal(); await p.waitForTimeout(150); await see('quiz', 'quiz ' + id + ', shown');
  }
  // the exams: every round (a Quran exam and the poems', whose words keep their own face)
  for (const e of ['baqarah-1', 'tuhfa', 'jazariyya']) {
    await p.go('exam/?id=' + e); await p.waitForSelector('#rounds [role=tab], [role=tablist] [role=tab]');
    for (const id of await p.$$eval('[role=tab]', t => t.map(x => x.id))) {
      await p.click('#' + id); await p.waitForTimeout(120);
      // a drill round starts with the choice of its batch
      const start = p.locator('#qs .btn.primary').first(); if (await start.count() && !(await p.locator('#qs .ord, #qs .fls, #qs .choices, #qs .prompt').count())) await start.click();
      await p.waitForTimeout(120); await see('exam ' + e, `exam ${e} ${id}`);
      await reveal(); await p.waitForTimeout(100); await see('exam ' + e, `exam ${e} ${id}, shown`);
    }
  }
  // the random exam opens with a set drawn from all three sources: every question of it, shown, and graded «wrong»
  await p.go('random/'); await p.waitForSelector('#rq');
  for (;;) {
    await see('random'); if (await p.locator('#reveal').count()) await p.click('#reveal'); else await p.click('#rq .choice'); await see('random');
    if (await p.locator('#rq [data-g="bad"]').count()) await p.click('#rq [data-g="bad"]');
    if (!(await p.locator('#next').count())) break;
    await p.click('#next');
  }
  await p.go('plan/'); await p.click('[data-quick="s2"]'); await p.click('[data-act="begin"]'); await p.waitForSelector('#hzTabs:not([hidden])');
  for (const k of ['today', 'session', 'map']) {
    await p.click(`#hzTabs [data-tab="${k}"]`); if (k === 'map') await p.click('[data-cell="3"]');
    await p.waitForTimeout(150); await see('plan', 'plan ' + k);
  }
  await p.go('history/'); await p.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; }); await see('history');
  for (const u of ['matn/?b=8', 'matn/?m=jazariyya&b=10']) { await p.go(u); await p.waitForSelector('#mtBox .st-ex .qf'); await see('matn', u); }
  for (const k of Object.keys(seen)) assert.ok(seen[k] > 0, `${k}: Quran text was seen`);
  assert.deepEqual(p.errors, []); await ctx.close();
});

test('TST-142 (b, d, e, g): words keep their numbers; order cards differ; what is saved is Tanzil\'s', { skip }, async () => {
  const { ctx, p } = await at390();
  await p.go('quiz/?by=sura&from=2&to=2'); await p.waitForSelector('#qs article.q');
  await p.click('#tab-order'); await startDrill(p); await p.waitForSelector('#qs .ord-i');
  const cards = await p.$$eval('#qs article', a => a.map(x => [...x.querySelectorAll('.ord-t')].map(c => c.textContent)).filter(x => x.length));
  assert.ok(cards.length && cards.every(c => new Set(c).size === c.length), 'EX-32: no two cards of a window read the same as drawn');
  await p.go('quiz/?by=page&from=3&to=3'); await p.click('#tab-next'); await p.waitForSelector('#qs article.q .btn.show'); await p.click('#qs article.q .btn.show'); await p.click('#qs article.q [data-v="bad"]');
  await p.waitForTimeout(400);
  const snaps = await p.evaluate(() => new Promise(res => { const r = indexedDB.open('khayrukum'); r.onsuccess = () => { const g = r.result.transaction('events').objectStore('events').getAll(); g.onsuccess = () => { r.result.close(); res(g.result.map(e => e.snap).filter(Boolean)); }; }; }));
  assert.ok(snaps.length && !/\u06E1/.test(JSON.stringify(snaps)), 'a saved snapshot holds Tanzil\'s characters');
  await ctx.close();
});

test('TST-142 (f): a selection copied by hand is the source text, widened to whole words; our own text is left as it is', { skip }, async () => {
  const { ctx, p } = await at390();
  await p.go('quiz/?by=sura&from=2&to=2'); await p.waitForSelector('#qs article.q');
  await p.click('#qs article.q .btn.show'); await p.waitForSelector('#qs article.q .ans .qf');
  /** Select from `a` characters into the text of `sel` to `b` before its end, fire `copy`, read what was put there. */
  const copy = (sel, a = 0, b = 0) => p.evaluate(([sel, a, b]) => {
    const t = document.querySelector(sel).firstChild, r = document.createRange(); r.setStart(t, a); r.setEnd(t, t.data.trimEnd().length - b);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const data = new DataTransfer(), e = new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true });
    document.body.dispatchEvent(e); return { out: data.getData('text/plain'), drawn: t.data.trim(), taken: e.defaultPrevented };
  }, [sel, a, b]);
  const all = await copy('#qs article.q .ans .qf');
  assert.ok(all.taken && all.drawn.includes('\u06E1'), 'the drawn text is mapped');
  const src = [...tz.verses].find(([k, v]) => k.startsWith('2:') && toHafs(joinPauses(v)) === all.drawn);
  assert.ok(src, 'a verse of the sura'); assert.equal(all.out, joinPauses(src[1]));
  // one character into the first word and one before the end of the last: whole words come
  // (inside the first word of two characters or more: a start on a space takes no word before it — 2:75 opens with «۞»)
  const lead = all.drawn.search(/\S\S/), skip1 = all.drawn.slice(0, lead).split(' ').length - 1;
  assert.equal((await copy('#qs article.q .ans .qf', lead + 1, 1)).out, joinPauses(src[1]).split(' ').slice(skip1).join(' '));
  // a selection that ends on the space after a word, or starts on the space before one, takes no neighbour (reviewer, tester 2026-12-28)
  const w = all.drawn.split(' '), srcW = joinPauses(src[1]).split(' ');
  if (w.length > 3) {
    const twoAndSpace = w[0].length + 1 + w[1].length + 1;
    assert.equal((await copy('#qs article.q .ans .qf', 0, all.drawn.length - twoAndSpace)).out.trim(), srcW.slice(0, 2).join(' '), 'two words and the space after them');
    assert.equal((await copy('#qs article.q .ans .qf', w[0].length, all.drawn.length - twoAndSpace + 1)).out.trim(), srcW[1], 'from the space before the second word to its end');
  }
  const ours = await copy('h1', 1, 1); assert.equal(ours.taken, false, 'our own text is the browser\'s to copy');
  await ctx.close();
});

test('TST-142 (a, c, e): «وضع العرض», «أوائل الحروف» opened and the sharh in the view; the verse number is not the font\'s', { skip }, async () => {
  const site = makeSite(), s2 = createServer(site.dir); await new Promise(r => s2.listen(0, r));
  const base = `http://localhost:${s2.address().port}/`;
  try {
    const { ctx, p } = await at390({}, base);
    await p.go('range/'); await p.click('[data-unit="A"]'); await p.selectOption('#rGroup', '2'); await p.selectOption('#rFrom', '1');
    await p.click('#stageBtn'); await p.waitForSelector('#stText.in');
    assert.ok((await census(p, 'stage')) > 0);
    // the same words, the same numbers
    const [ws, nums] = await p.$$eval('#stText .w[data-w]:not(.vnum)', w => [w.map(x => x.textContent.replace(/\u00A0/g, '')), w.map(x => +x.dataset.w)]);
    const num = await p.textContent('#stNum'), a = +num.match(/[\u0660-\u0669]+/)[0].replace(/./g, d => d.charCodeAt(0) - 0x660);
    assert.deepEqual(ws, split(toHafs(joinPauses(verse('2:' + a))))); assert.deepEqual(nums, ws.map((_, i) => i + 1));
    // the verse number: «﴿N﴾» in «Amiri», not the font's medallion (D2); the brackets are drawn. Read here, in the view:
    // since EX-44 a revealed answer carries its number in a chip, so «اختبار أي مدى» draws no «﴿N﴾»
    const vn = await p.$$eval('#stText .vnum', e => e.map(x => [x.textContent, getComputedStyle(x).fontFamily, x.getBoundingClientRect().width]));
    assert.ok(vn.length && vn.every(([t, f, w]) => /^\uFD3F[\u0660-\u0669]+\uFD3E$/.test(t) && f.startsWith('Amiri') && w > 10), JSON.stringify(vn));
    await p.keyboard.press('Escape');
    await p.go('range/?m=tuhfa'); await p.click('#stageBtn'); await p.waitForSelector('#stText.in'); await p.click('[data-st="taf"]').catch(() => {});
    await p.waitForTimeout(400); await census(p, 'the poem in the view');
    await p.go('exam/?id=baqarah-1'); await p.waitForSelector('[role=tab]'); await p.click('#tab-first-letters');
    if (!(await p.locator('#qs .fls').count())) await p.locator('#qs .btn.primary').first().click();
    await p.waitForSelector('#qs .fls button.fl'); await census(p, 'first letters');
    await p.click('#qs .fls button.fl'); await p.waitForSelector('#qs .fls .fl.open'); await census(p, 'a letter opened');
    assert.ok(HW.has(split((await p.textContent('#qs .fls .fl.open')).replace(/[\u06D6-\u06DC]/g, ''))[0]), 'the opened word is the mapped word');
    assert.deepEqual(p.errors, []); await ctx.close();
  } finally { s2.close(); site.cleanup(); }
});

// REC-28: the result with a part not heard is Quran text too (NFR-TYP-09); a copy of the build with a stand-in model
test('TST-142: a recitation result with words «لم تُسمَع» is in the Hafs face, mapped', { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'khayrukum-qfont-rec-')); let s, mic;
  try {
    fs.cpSync(DIST, dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'data/asr.json'), JSON.stringify({ model: 'test', bytes: 1000 }));
    fs.writeFileSync(path.join(dir, 'assets/js/rec/worker.js'), `self.onmessage = ({ data: m }) => {
      if (m.type === 'load') self.postMessage({ type: 'ready' });
      if (m.type === 'start') self.W = m.words;
      if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: self.W.slice(2).join(' '), lost: [0, 1], holes: [0], ms: 5 });
    };`);
    s = createServer(dir); await new Promise(r => s.listen(0, r));
    mic = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    const ctx = await mic.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(`http://localhost:${s.address().port}/exam/?id=baqarah-1`); await p.waitForLoadState('networkidle');
    await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
    await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor(); await p.waitForTimeout(1200);
    await card.locator('[data-rec]').click(); await card.locator('.rec-w .rw.u').first().waitFor({ timeout: 10000 });
    assert.ok(await card.locator('.rec-w .rw.u').first().evaluate(e => getComputedStyle(e).fontFamily.startsWith('"KFGQPC')), 'the unheard word is in the Hafs face');
    assert.ok((await census(p, 'a result with a part not heard')) > 0);
    assert.deepEqual(errors, []);
  } finally { await mic?.close(); s?.close(); s?.closeAllConnections?.(); fs.rmSync(dir, { recursive: true, force: true }); }
});
