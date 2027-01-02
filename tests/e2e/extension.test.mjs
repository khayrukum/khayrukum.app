// TST-30: data-only extension. A `baqarah-3` fixture (rub' 5–6, 2:75–105) is added to a throw-away COPY of site/
// (nothing in site/ is touched). It must appear on the hub, in the random exam and in history with no code change
// (DATA-20, ARCH-02, RND-01…03). The fixture contains references only — no Quran text is typed here.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import { quranPool } from '../../site/assets/js/core/random-logic.js';
import { span } from '../../site/assets/js/core/span-logic.js';
import { sourceOf } from '../lib/drawn.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
let tmp, srv, BASE, browser;

const FIXTURE = {
  schema: 'exam', version: '0.0.1-fixture', id: 'baqarah-3',
  summary: [{ kind: 'outline', title: 'fixture', items: [{ range: '2:75-82', text: 'fixture «[[q:2:75:1-2]]»' }] }],
  rounds: ['summary', 'next', 'mid-verse', 'random-number'], roundText: {}, plainQuotes: [],
  questions: [
    { id: 'baqarah-3/next/01', type: 'next', prompt: [{ ref: '2:75:-3', dots: 'before' }], answer: [{ ref: '2:76' }] },
    { id: 'baqarah-3/next/02', type: 'next', prompt: [{ ref: '2:92:-3', dots: 'before' }], answer: [{ ref: '2:93' }] },
    { id: 'baqarah-3/mid-verse/01', type: 'mid-verse', prompt: [{ ref: '2:83:5-8', dots: 'both' }], answer: [{ ref: '2:83' }] }
  ],
  retired: []
};

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-tst30-'));
  fs.cpSync(path.join(ROOT, 'site'), tmp, { recursive: true, filter: s => !/\/audio(\/|$)/.test(s.slice(path.join(ROOT, 'site').length)) || s.includes('/data/audio') });
  const idxP = path.join(tmp, 'data/exams/index.json'); const idx = JSON.parse(fs.readFileSync(idxP, 'utf8'));
  // The real exam 3 is published now; the test still proves the point by swapping in a three-question fixture
  // (data only) and dropping the «soon» entry that follows it.
  const e = idx.exams.find(x => x.id === 'baqarah-3'); assert.ok(e, 'index.json lists baqarah-3');
  Object.assign(e, { status: 'published', file: 'baqarah-3.json', pages: [11, 16] });
  idx.exams = idx.exams.filter(x => x.status !== 'soon' && !(x.kind === 'quran' && x.range[0] > 105)); // the fixture is the last Quran exam
  fs.writeFileSync(idxP, JSON.stringify(idx)); fs.writeFileSync(path.join(tmp, 'data/exams/baqarah-3.json'), JSON.stringify(FIXTURE));
  srv = createServer(tmp); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); });

// the count line: «… : N», followed, when the span cannot fill a set, by the line that says how many one set can hold
const nAr = k => String(k).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const countIs = (t, k) => new RegExp(': ' + nAr(k) + '( |$)').test(t);

test('TST-30: a published baqarah-3 fixture opens as an exam, and appears in the random exam (rub\' 5–6) and in history with no code change', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  const settle = () => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(200));

  // hub (QZ-14, 2026-12-09): the Quran exams are inside «اختبار أي مدى»; no card of their own, no «الاختبار القادم» line
  await p.goto(BASE); await settle();
  assert.equal(await p.locator('a[href*="exam/?id=baqarah"]').count(), 0);
  assert.doesNotMatch(await p.locator('#main').innerText(), /الاختبار القادم/);

  // exam page renders from the fixture and grades
  await p.goto(BASE + 'exam/?id=baqarah-3'); await settle();
  assert.equal(await p.locator('h1').innerText(), 'اختبار ٣ – الربعان ٥–٦');
  assert.deepEqual(await p.$$eval('.rt', t => t.map(x => x.dataset.round)), ['summary', 'next', 'mid-verse', 'random-number']);
  await p.click('.rt[data-round="next"]');
  assert.equal(await p.locator('article.q').count(), 2);
  await p.locator('[data-open]').first().click();
  const verse76 = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/002.json'), 'utf8')).ayat[75];
  // EX-44: the asked verse whole first («الآية كاملة»), then the answer
  assert.equal(await p.locator('.ans .ans-h').count(), 2);
  assert.ok(sourceOf(tmp)(await p.locator('.ans .frag.qf').last().innerText()).includes(verse76.split(' ').slice(0, 3).join(' ')), 'answer shows 2:76 from the corpus');
  await p.locator('button.g.bad').first().click(); await p.waitForTimeout(200);
  assert.match(await p.textContent('#score'), /✗ ١ – من ٣ أسئلة/);


  // random exam (RND-14, RND-16): no chip of its own — the Quran is one material; over rub' 5 (2:75–91) the written
  // questions of the new exam that belong to its verses are in the pool, beside the questions made from the verses
  await p.goto(BASE + 'random/'); await settle(); if (await p.locator('#ctl:not([open]) > summary').count()) { await p.click('#ctl > summary'); await p.waitForTimeout(100); } /* the range settings are folded while a set is running */
  assert.equal(await p.locator('[data-src="baqarah-3"]').count(), 0); assert.equal(await p.locator('[data-src="quran"]').count(), 1);
  for (const id of ['tuhfa', 'jazariyya']) { await p.click(`[data-src="${id}"]`); await p.waitForTimeout(80); }   // (the Quran alone)
  await p.click('[data-kind="rub"]'); await p.waitForTimeout(100); await p.selectOption('#rnA', '5'); await p.waitForTimeout(150);
  assert.equal(await p.textContent('#rnSpan'), '١٧ آية – من البقرة ٧٥ إلى البقرة ٩١');
  // the pool is exactly what the fixture and the verses give: its one written question that is not «أكمل» (answer 2:83),
  // and the three made kinds of the 17 verses (counted by the page's own function from the files served)
  const META = JSON.parse(fs.readFileSync(path.join(tmp, 'data/quran/meta.json'), 'utf8')), KK = JSON.parse(fs.readFileSync(path.join(tmp, 'data/quran/next-prompts.json'), 'utf8')).k;
  const W = [{ id: 'baqarah-3', sura: 2, range: [75, 105], questions: FIXTURE.questions }], pool5 = quranPool(META, KK, span(META, 'rub', 5, 5), W);
  assert.deepEqual(pool5.filter(q => q.src !== 'quran').map(q => q.id), ['baqarah-3/mid-verse/01']); assert.equal(pool5.filter(q => q.type === 'random-number').length, 17); assert.equal(pool5.filter(q => q.type === 'which-number').length, 17);
  assert.ok(countIs(await p.textContent('#ctl p.muted.small'), pool5.length), 'the count on the page is the pool\'s: ' + pool5.length);
  const draw = async () => { await p.click('#newSet'); await p.waitForSelector('#rq'); await p.waitForTimeout(300); if (await p.locator('#ctl:not([open]) > summary').count()) await p.click('#ctl > summary'); return p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('random:current'); g.onsuccess = () => res(g.result.set); }; })); };
  const verseOf = id => (id === 'baqarah-3/mid-verse/01' ? 83 : +/^q\/2:(\d+)\//.exec(id)[1]);
  let set = await draw();
  assert.ok(set.length === 15 && set.every(id => pool5.some(q => q.id === id)), 'set drawn only from the pool of rub\' 5: ' + set.join(' '));
  assert.ok(set.every(id => id === 'baqarah-3/mid-verse/01' || /^q\/2:(7[5-9]|8\d|9[01])\//.test(id)), 'made questions stay inside 2:75–91');
  assert.ok(set.includes('baqarah-3/mid-verse/01'), 'the written question of rub\' 5 is in the set (one kind in four, RND-15)');
  assert.ok(!set.some(id => id.startsWith('baqarah-3/next/')), 'a written «أكمل بعد الآية» is not drawn: the one made from its verse stands for it');
  assert.equal(new Set(set.map(verseOf)).size, 15, 'no verse twice (RND-15)');
  // rub' 6 (2:92–105): the written question of rub' 5 drops out of the range, as do the verses of rub' 5
  await p.selectOption('#rnA', '6'); await p.waitForTimeout(150); assert.equal(await p.textContent('#rnSpan'), '١٤ آية – من البقرة ٩٢ إلى البقرة ١٠٥');
  const pool6 = quranPool(META, KK, span(META, 'rub', 6, 6), W); assert.ok(pool6.every(q => q.src === 'quran'));
  assert.ok(countIs(await p.textContent('#ctl p.muted.small'), pool6.length));
  set = await draw();
  assert.ok(set.length === 14 && set.every(id => /^q\/2:(9[2-9]|10[0-5])\//.test(id)), 'rub\' 6: ' + set.join(' ')); assert.equal(new Set(set.map(verseOf)).size, 14, 'fourteen verses: fourteen questions, none twice');
  // back to rub' 5 for the history below
  await p.selectOption('#rnA', '5'); await p.waitForTimeout(150); set = await draw(); assert.ok(set.every(id => pool5.some(q => q.id === id)));
  await p.click('#ctl > summary'); await p.waitForTimeout(100);
  await (async g => { if (await p.locator('#rq .choice').count()) await p.locator('#rq .choice').first().click(); else await p.click('#rq button.g.' + g); })('ok'); await p.waitForTimeout(200);

  // history: both events, with the new source name and a filter chip
  await p.goto(BASE + 'history/'); await settle();
  const txt = await p.locator('#main').innerText();
  assert.match(txt, /الربعان ٥–٦/);
  assert.equal(await p.locator('.evline').count(), 2);
  assert.deepEqual(errors, []);
  await ctx.close();
});
