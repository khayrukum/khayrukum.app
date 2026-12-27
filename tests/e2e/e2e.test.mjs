// End-to-end smoke tests (subset of TST-13/14/20/22/23/27/28/31/32/36/40) with Playwright on Chromium.
// Prerequisite: `node tools/build.mjs` (dist/, audio off) and, for audio tests,
// `node tools/build.mjs --out dist-audio --audio on --audio-dir local-audio` (skipped when absent).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'), DISTA = path.join(ROOT, 'dist-audio');
const PAGES = ['', 'plan/', 'exam/?id=baqarah-1', 'exam/?id=baqarah-2', 'exam/?id=tuhfa', 'random/', 'history/', 'range/', 'matn/', 'quiz/', 'mushaf/', 'settings/', 'about/', 'privacy/', '404.html'];
let browser, srv, srvA, BASE, BASEA;

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'sw.js')), 'run node tools/build.mjs first');
  srv = createServer(DIST, { cacheControl: 'max-age=600' }); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  if (fs.existsSync(path.join(DISTA, 'sw.js'))) { srvA = createServer(DISTA); await new Promise(r => srvA.listen(0, r)); BASEA = `http://localhost:${srvA.address().port}/`; }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); srv?.close(); srvA?.close(); });

const kv = (p, key) => p.evaluate(k => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }), key);
async function page(ctxOpts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, ...ctxOpts });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) p.errors.push(m.text()); });
  await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(150));

test('every page loads without errors, CSP violations or horizontal scroll (GEN-04/09, NFR-PRV-04, NFR-A11Y-06)', async () => {
  const { ctx, p } = await page();
  for (const u of PAGES) {
    for (const w of [320, 375, 768]) {
      await p.setViewportSize({ width: w, height: 800 });
      await p.goto(BASE + u); await settle(p);
      const [sw, cw] = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      assert.ok(sw <= cw, `${u} @${w}: scrollWidth ${sw} > ${cw}`);
    }
    assert.equal(await p.getAttribute('html', 'lang'), 'ar'); assert.equal(await p.getAttribute('html', 'dir'), 'rtl');
    assert.deepEqual(await p.evaluate(() => window.__csp), [], `${u}: CSP violations`);
    if (u !== '') assert.ok(await p.locator('#homelink a').count(), `${u}: home link (IA-04)`);
    assert.ok(await p.locator('footer a[href$="settings/"]').count(), `${u}: footer links (IA-04)`);
  }
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('text at 200 % at 375 px and 320 px at 400 % zoom-equivalent: no horizontal scroll (NFR-A11Y-06)', async () => {
  const { ctx, p } = await page();
  for (const u of PAGES) {
    await p.setViewportSize({ width: 375, height: 800 }); await p.goto(BASE + u); await settle(p);
    await p.addStyleTag({ content: 'html{font-size:200%}' }).catch(() => {});
    await p.evaluate(() => { document.documentElement.style.setProperty('font-size', '200%'); });
    await p.waitForTimeout(50);
    const [sw, cw] = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    assert.ok(sw <= cw + 1, `${u} @200%: ${sw} > ${cw}`);
  }
  await ctx.close();
});

test('HUB-02 AC: grading 3 of baqarah-1 (2 ok) shows on the home page (3 answered, 67 % right); sticky round bar (EX-03)', async () => {
  const { ctx, p } = await page();
  await p.goto(BASE + 'exam/?id=baqarah-1'); await settle(p);
  await p.click('.rt[data-round="next"]');
  const ok = p.locator('button.g.ok'), bad = p.locator('button.g.bad');
  await ok.nth(0).click(); await ok.nth(1).click(); await bad.nth(2).click();
  assert.match(await p.textContent('#score'), /✓ ٢ – متردد ٠ – ✗ ١ – من ٦٥ سؤالًا/);
  assert.match(await p.textContent('#slips'), /خطأ/);
  await p.click('[data-open]'); assert.equal(await p.locator('.ans').count(), 1);
  await p.evaluate(() => window.scrollTo(0, 2000)); await p.waitForTimeout(100);
  const top = await p.evaluate(() => document.getElementById('rounds').getBoundingClientRect().top);
  assert.ok(top >= -1 && top < 60, 'round bar stays visible');
  await p.goto(BASE); await settle(p);
  // (HUB-02b, 2026-12-09: the Quran exams are counted on the card of «اختبار أي مدى», QZ-14)
  assert.match(await p.textContent('[data-prg="quiz"]'), /٣ من الأسئلة – ٦٧٪ صحيح/);
  // reload restores (EX-14, EX-17)
  await p.goto(BASE + 'exam/?id=baqarah-1'); await settle(p);
  assert.match(await p.textContent('#rintro'), /تابعتَ من حيث توقفت: ٣ من ١٣/);
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('unified history: one grade in each exam + one in the random exam = 4 events (HIS-01, TST-32)', async () => {
  const { ctx, p } = await page();
  for (const id of ['baqarah-1', 'baqarah-2', 'tuhfa']) {
    await p.goto(BASE + `exam/?id=${id}`); await settle(p);
    await p.click('.rintro + .qs .btn.show, .qs [data-round]').catch(() => {});
    await p.locator('.rt').nth(1).click(); await p.locator('button.g.ok').first().click(); await p.waitForTimeout(300);
  }
  await p.goto(BASE + 'random/'); await settle(p);
  await (async g => { if (await p.locator('#rq .choice').count()) await p.locator('#rq .choice').first().click(); else await p.click('#rq button.g.' + g); })('bad'); await p.waitForTimeout(300);
  await p.goto(BASE + 'history/'); await settle(p);
  assert.match(await p.textContent('.tiles'), /٤/);
  assert.ok(await p.locator('.chips [data-f]').count() >= 4, '«الكل» + one chip per source (HIS-02)');
  const n = await p.evaluate(() => new Promise(res => { const r = indexedDB.open('khayrukum'); r.onsuccess = () => { const q = r.result.transaction('events').objectStore('events').getAll(); q.onsuccess = () => res(q.result.filter(e => !e.deleted).length); }; }));
  assert.equal(n, 4);
  // storage namespace (DATA-50)
  const ls = await p.evaluate(() => Object.keys(localStorage));
  assert.ok(ls.every(k => k === 'khayrukum.theme'), 'localStorage keys ⊆ {khayrukum.theme}');
  const dbs = await p.evaluate(() => indexedDB.databases().then(l => l.map(d => d.name)));
  assert.deepEqual(dbs, ['khayrukum']);
  // copy summary feedback (HIS-08)
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.slice(0, -1) });
  await p.click('#copy'); await p.waitForTimeout(200); assert.equal((await p.textContent('#copy')).trim(), 'نُسخ');
  await ctx.close();
});

test('canonical URLs, unknown and soon exams, #q= (IA-01/03/06)', async () => {
  const { ctx, p } = await page();
  await p.goto(BASE + 'exam/index.html?id=baqarah-1&x=1'); await settle(p);
  assert.equal(new URL(p.url()).pathname + new URL(p.url()).search, '/exam/?id=baqarah-1');
  assert.equal(await p.getAttribute('link[rel=canonical]', 'href'), 'https://khayrukum.app/exam/?id=baqarah-1');
  await p.goto(BASE + 'exam/?id=nope'); await settle(p); assert.match(await p.textContent('h1'), /لم نجد هذا الاختبار/);
  // no exam is «soon» in the shipped index since EX-41 (2026-12-09): one is stood in to keep the state covered
  { const c2 = await browser.newContext({ viewport: { width: 375, height: 800 }, serviceWorkers: 'block' }); const q = await c2.newPage();
    await c2.route('**/data/exams/index.json*', async r => { const j = await (await r.fetch()).json(); j.exams.push({ ...j.exams[0], id: 'later', status: 'soon', file: undefined }); r.fulfill({ json: j }); });
    await q.goto(BASE + 'exam/?id=later'); await q.waitForLoadState('networkidle'); assert.match(await q.textContent('h1'), /هذا الاختبار لم يُنشر بعد/); await c2.close(); }
  await p.goto(BASE + 'exam/?id=baqarah-2#q=baqarah-2/chain/03'); await settle(p);
  assert.equal(await p.getAttribute('.rt[aria-selected="true"]', 'data-round'), 'chain');
  await ctx.close();
});

test('mushaf: a page in its own font, two faces, sura / juz\' / page, a verse marked, the page kept (MSH-01…10)', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });   // config, fonts and lines are stood in for below
  // the page fonts are outside Git (MSH-07): this build may not have them, so a stand-in font is served for each
  const stand = fs.readFileSync(path.join(ROOT, 'site/assets/fonts/amiri-400.woff2'));
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.mushaf = { enabled: true }; r.fulfill({ json: x }); });
  await ctx.route('**/assets/mushaf/*', r => r.fulfill({ body: stand, contentType: 'font/woff2' }));
  await ctx.route('**/data/mushaf/*', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'site/data/mushaf', r.request().url().split('/').pop().split('?')[0])), contentType: 'application/json' }));
  await p.goto(BASE); await settle(p); await p.click('a.card[href$="mushaf/"]'); await p.waitForSelector('.mu-l .w');
  assert.equal(await p.textContent('#muInfo'), 'ص ١'); assert.match(await p.getAttribute('.mt-pg[data-p="1"]', 'aria-label'), /الوجه الأيمن/);
  assert.equal(await p.locator('.mt-pg:not(.alt) .mu-h').count(), 1, 'the heading of Al-Fatiha');
  assert.equal(await p.inputValue('#muSu'), '1');
  await p.fill('#muPg', '121'); await p.press('#muPg', 'Enter'); await p.waitForSelector('.mt-pg[data-p="121"]:not(.alt) .w');
  assert.equal(await p.locator('.mt-pg[data-p="121"] .w').first().getAttribute('data-v'), '5:78', 'the newer print');
  assert.equal(await p.locator('.mt-pg[data-p="121"] .mu-l').count(), 15); assert.equal(await p.inputValue('#muJz'), '7'); assert.equal(await p.inputValue('#muSu'), '5');
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('.mt-pg:not(.alt) .mu-l')].every(l => l.scrollWidth <= l.clientWidth + 1) && document.documentElement.scrollWidth <= innerWidth), true, 'no line is cut');
  await p.locator('.mt-pg[data-p="121"] .w').first().click();
  assert.match(await p.textContent('#muInfo'), /المائدة ٧٨ – ص ١٢١/); assert.ok(await p.locator('.w.on').count() > 3);
  await p.keyboard.press('Escape');   // (MSH-24: a tap with the tafsir open only closes it, so it is closed first)
  await p.click('#muNext'); await p.waitForSelector('.mt-pg[data-p="122"]:not(.alt) .w'); assert.equal(await p.textContent('#muInfo'), 'ص ١٢٢'); assert.match(await p.getAttribute('.mt-pg[data-p="122"]', 'aria-label'), /الوجه الأيسر/);
  await p.selectOption('#muJz', '30'); await p.waitForSelector('.mt-pg[data-p="582"]:not(.alt) .mu-r'); assert.match(await p.textContent('.mt-pg[data-p="582"] .mu-r'), /الحزب\s*٥٩/);
  await p.selectOption('#muSu', '114'); await p.waitForSelector('.mt-pg[data-p="604"]:not(.alt) .w'); assert.equal(await p.isDisabled('#muNext'), true);
  await p.reload(); await p.waitForSelector('.mt-pg[data-p="604"]:not(.alt) .w');
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForFunction(() => getComputedStyle(document.querySelector('.mt-pg.alt')).display !== 'none');
  await p.waitForFunction(() => /ص ٦٠٣–٦٠٤/.test(document.querySelector('#muInfo').textContent));
  await ctx.unroute('**/config.json'); await p.goto(BASE + 'mushaf/'); await settle(p);
  await ctx.close();
});

test('admin: the review page of the owner behind its password; verdicts are kept and copied as one text (ADM-01…07)', async () => {
  const { ctx, p } = await page({ serviceWorkers: 'block' });   // the config is stood in for below: no worker may answer in its place
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  // the password of this test, not the owner's: its hash is put in the config the page reads
  const hash = require('node:crypto').createHash('sha256').update('كلمة-الاختبار').digest('hex');
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.admin = { hash }; r.fulfill({ json: x }); });
  await p.goto(BASE); await settle(p); assert.equal(await p.locator('a[href*="admin"]').count(), 0, 'the hub does not link to it');
  await p.goto(BASE + 'admin/'); await p.waitForSelector('#gate');
  assert.equal(await p.locator('[data-id]').count(), 0, 'nothing is shown before the password');
  await p.fill('#pw', 'خطأ'); await p.click('#gate button'); await p.waitForFunction(() => document.querySelector('#gateMsg').textContent.length > 0);
  await p.fill('#pw', 'كلمة-الاختبار'); await p.click('#gate button'); await p.waitForSelector('[data-k="v"]');
  const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/review.json'), 'utf8'));
  const firstN = R.verses.filter(v => v[6]).length;
  assert.equal(await p.locator('[data-k="v"]').count(), firstN || R.verses.length, 'the verses to check first, the others on demand; all of them when none is named first');
  const first = p.locator('[data-k="v"]').first(); const id = await first.getAttribute('data-id');
  await p.waitForFunction(() => document.querySelector('[data-k="v"] [data-txt]').textContent.length > 10);
  await first.locator('[data-nudge="0.5"]').click(); await first.locator('[data-nudge="-0.1"]').click();
  assert.match(await first.locator('[data-off]').textContent(), /\+٠٫٤/);
  await first.locator('[data-v="shift"]').click(); await first.locator('[data-note]').fill('أول الكلمة مقطوع'); await first.locator('[data-note]').blur();
  await p.locator('[data-id="sharh 3"] [data-v="ok"]').click();
  assert.match(await p.textContent('#prog'), /راجعتَ ٢ من/);
  await p.click('#copy'); await p.waitForFunction(() => /نُسخت ملاحظتان/.test(document.body.textContent));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), `${id}: shift +0.4 «أول الكلمة مقطوع»\nsharh 3: ok`);
  await p.reload(); await p.waitForSelector('[data-k="v"]'); assert.equal(await p.locator('#gate').count(), 0, 'this device stays in');
  assert.equal(await p.locator('[data-k="v"]').first().locator('[data-v="shift"]').getAttribute('aria-pressed'), 'true');
  // the chosen verdict looks chosen (owner 2026-12-06: «الزرار دي مش اكتف»)
  assert.notEqual(await p.evaluate(() => { const b = [...document.querySelectorAll('[data-k="v"] [data-v]')]; const c = e => getComputedStyle(e).backgroundColor; return c(b.find(x => x.getAttribute('aria-pressed') === 'true')); }), await p.evaluate(() => getComputedStyle(document.querySelector('[data-k="v"] [data-v="ok"]')).backgroundColor));
  if (firstN) await p.click('#more > summary');
  await p.waitForFunction(k => document.querySelectorAll('[data-k="v"]').length === k, R.verses.length);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(p.errors || [], []);
  await ctx.close();
});

test('MSH-17 (owner 2026-12-21): «ملء الشاشة» of the poem — the bars fade, a tap brings them back, and they stay while a bayt\'s sharh is open', async () => {
  const { p } = await page();
  await p.goto(BASE + 'matn/'); await p.waitForSelector('.mt-b'); await p.click('#mtFull');
  await p.waitForFunction(() => document.body.classList.contains('mt-idle'), null, { timeout: 6000 });
  await p.mouse.click(5, 300); assert.ok(!(await p.evaluate(() => document.body.classList.contains('mt-idle'))), 'a tap brings the bars back');
  await p.locator('.mt-pg:not(.alt) .mt-b[data-b="2"]').click(); await p.waitForSelector('#mtSh:not(:empty)');
  await p.waitForTimeout(3600);
  assert.ok(!(await p.evaluate(() => document.body.classList.contains('mt-idle'))), 'the bars stay while the sharh is open');
  assert.equal(await p.$eval('#mtSh', x => getComputedStyle(x).opacity), '1');
  assert.ok(await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.mt-sp')).paddingBlockEnd) > innerHeight * 0.4), 'the page has room under it for the sheet');
  await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
  await p.click('#mtFull'); assert.ok(!(await p.evaluate(() => document.body.classList.contains('mt-imm'))));
  await p.waitForTimeout(3600); assert.ok(!(await p.evaluate(() => document.body.classList.contains('mt-idle'))), 'never idle out of full screen');
  assert.deepEqual(p.errors, []);
});

test('matn: the whole poem in fixed pages, the explanation of a bayt, the page kept (MTN-01…08)', async () => {
  const { ctx, p } = await page();
  await p.goto(BASE); await settle(p); await p.click('a.card[href$="matn/"]'); await p.waitForSelector('.mt-b');
  assert.equal(await p.locator('.mt-pg:not(.alt) .mt-b').count(), 9, 'page 1: the title, two chapter titles, nine abyat');
  const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/tuhfa/abyat.json'), 'utf8'));
  assert.deepEqual(await p.locator('.mt-b[data-b="1"] .h').allTextContents(), T.abyat[1], 'the poem text as in the file');
  const box = async b => (await p.locator(`.mt-b[data-b="${b}"] .h`).evaluateAll(l => l.map(h => { const r = h.getBoundingClientRect(); return [Math.round(r.width), h.scrollWidth <= h.clientWidth + 1]; })));
  const [a, b] = [await box(1), await box(9)];
  assert.deepEqual([a[0][0], a[1][0]], [b[0][0], b[1][0]], 'every hemistich has the same width (MTN-04)');
  assert.ok([...a, ...b].every(x => x[1]), 'no hemistich is cut');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.click('.mt-b[data-b="6"]'); await p.waitForSelector('#mtBox .st-ex li');
  assert.match(await p.textContent('#mtBox'), /^شرح البيت ٦[\s\S]*من إعداد الموقع – لم يُراجَع بعد/);   // (the sheet's head names the bayt, as the tafsir's names the verse)
  assert.equal(await p.getAttribute('.mt-b[data-b="6"]', 'aria-pressed'), 'true');
  await p.keyboard.press('Escape');   // (MTN-12: a tap with the sharh open only closes it, so it is closed first)
  await p.click('#mtNext'); assert.equal(await p.textContent('#mtInfo'), 'ص ٢'); assert.equal(await p.getAttribute('.mt-pg[data-p="2"]', 'aria-label'), 'صفحة ٢ – الوجه الأيسر');
  assert.equal(await p.locator('.mt-pg:not(.alt) .mt-b').first().getAttribute('data-b'), '10');
  await p.selectOption('#mtCh', '10'); assert.match(await p.textContent('#mtInfo'), /ص ٦/);
  assert.equal(await p.isDisabled('#mtNext'), true);
  // the page is saved after the screen changes (NFR-FEEL): wait for the write before reloading (CI 2026-12-20 reloaded first)
  await p.waitForFunction(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('ui:matn'); g.onsuccess = () => { q.result.close(); res(g.result?.p === 6); }; }; }), null, { timeout: 5000 });
  await p.reload(); await p.waitForSelector('.mt-pg:not(.alt) .mt-b'); assert.match(await p.textContent('#mtInfo'), /ص ٦/, 'the page is kept');
  await p.click('#mtFull'); await p.waitForFunction(() => document.body.classList.contains('mt-imm'));
  assert.deepEqual(await p.evaluate(() => { const r = document.querySelector('#mtSp').getBoundingClientRect(); return [r.left, r.top, Math.round(r.width) === innerWidth, Math.round(r.height) === innerHeight, getComputedStyle(document.querySelector('#head')).visibility, document.elementFromPoint(5, 5).closest('#mtSp') !== null]; }), [0, 0, true, true, 'visible', true], 'the pages cover the whole screen (MTN-07)');
  await p.click('#mtFull'); await p.waitForFunction(() => !document.body.classList.contains('mt-imm'));
  await p.goto(BASE + 'matn/?b=30'); await p.waitForSelector('#mtBox'); assert.match(await p.textContent('#mtBox'), /البيت ٣٠/);
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForFunction(() => document.querySelectorAll('.mt-pg').length === 2 && getComputedStyle(document.querySelector('.mt-pg.alt')).display !== 'none');
  await ctx.close();
});

test('plan: set-up, a page graded, a mistake, a new page; the hub shows the plan (PLN-02/05/07/12, HUB-05)', async () => {
  const { ctx, p } = await page();
  await p.goto(BASE + 'plan/'); await settle(p);
  assert.match(await p.textContent('#hzSub'), /إعداد الخطة/);
  await p.click('[data-quick="s2"]'); await p.click('[data-act="begin"]'); await p.waitForSelector('.q.hz');
  assert.match(await p.textContent('#hzSub2'), /٤٨ صفحة/);
  const card = p.locator('.q.hz:has([data-sec="far"])').first(); const id = await card.getAttribute('id');
  await card.locator('.g.ok').click();
  assert.equal(await p.locator(`#${id} .g.ok`).getAttribute('aria-pressed'), 'true');
  assert.match(await p.locator('#hzRingT').textContent(), /^١\//);
  await p.locator(`#${id} [data-mopen]`).click(); await p.fill(`#${id} input[type=text]`, 'آية ٥ <b>'); await p.press(`#${id} input[type=text]`, 'Enter');
  assert.match(await p.locator(`#${id} .mlist`).innerText(), /آية ٥ <b>/, 'escaped');
  await p.click('[data-act="startnew"]'); await p.waitForSelector('#pc-new');
  await p.locator('#pc-new [data-step="s4"]').check(); await p.locator('#pc-new [data-step="s5"]').check();
  const st = await kv(p, 'plan:hifz');
  assert.equal(st.cur, 50); assert.deepEqual([st.curSteps.s4, st.curSteps.s5], [true, true]); assert.equal(Object.values(st.day.g)[0], 'ok');
  await p.click('[data-tab="map"]'); assert.equal(await p.locator('.hz-cell.hz-new').count(), 1);
  await p.goto(BASE); await settle(p); assert.match(await p.locator('[data-prg="plan"]').innerText(), /محفوظك ٤٨ صفحة/);
  assert.deepEqual(p.errors, []);
  await ctx.close();
});

test('backup: export text → import into a clean profile; second import adds nothing; invalid rejected (TST-40)', async () => {
  const a = await page(); await a.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.slice(0, -1) });
  await a.p.goto(BASE + 'exam/?id=tuhfa'); await settle(a.p); await a.p.locator('.rt').nth(1).click(); await a.p.locator('button.g.mid').first().click(); await a.p.waitForTimeout(300);
  await a.p.goto(BASE + 'settings/'); await settle(a.p); await a.p.click('#copyJson'); await a.p.waitForTimeout(300);
  const json = await a.p.evaluate(() => navigator.clipboard.readText());
  assert.match(json, /khayrukum-backup/);
  const b = await page();
  await b.p.goto(BASE + 'settings/'); await settle(b.p);
  await b.p.click('#pasteBox > summary'); await b.p.fill('#paste', '{"format":"other"}'); await b.p.click('#importText'); assert.match(await b.p.textContent('#importBox'), /ليس نسخة صالحة/);
  await b.p.fill('#paste', json); await b.p.click('#importText'); await b.p.click('#importYes'); await b.p.waitForSelector('#importBox .good');
  assert.match(await b.p.textContent('#importBox'), /أُضيف إجابة واحدة، وحُدِّث ١ من الاختبارات/);
  await b.p.fill('#paste', json); await b.p.click('#importText'); await b.p.click('#importYes'); await b.p.waitForSelector('#importBox .good');
  assert.match(await b.p.textContent('#importBox'), /أُضيف ٠ إجابة، وحُدِّث ٠ من الاختبارات/);
  await a.ctx.close(); await b.ctx.close();
});

test('audio disabled build: no mp3, no play controls, listen shows «قريبًا» (TST-36)', async () => {
  const mp3 = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(mp3|mp4|m4a|wav|ogg)$/i.test(f)) mp3.push(f); } })(DIST);
  assert.deepEqual(mp3, []);
  const { ctx, p } = await page(); const bad = [];
  p.on('response', r => { if (r.status() === 404 && !/build\.json$/.test(r.url())) bad.push(r.url()); });
  // MAT-01: the old listening address lands on the one listening page
  await p.goto(BASE + 'listen/'); await p.waitForURL(u => u.pathname.endsWith('/range/')); await settle(p);
  assert.equal(await p.textContent('#none'), 'الاستماع غير متاح في هذه النسخة بعد.');
  // MAT-06: the matn can still be read (what the Tuhfa page showed without audio)
  assert.equal(await p.locator('details[data-read="tuhfa"][open] .tx').count(), 61);
  await p.goto(BASE + 'exam/?id=tuhfa'); await settle(p);
  assert.equal(await p.locator('[data-play]').count(), 0);
  // RNG-12: without the recitation the range page says so and offers the next step (no dead end)
  await p.goto(BASE + 'range/'); await settle(p);
  assert.equal(await p.textContent('#none'), 'الاستماع غير متاح في هذه النسخة بعد.');
  assert.equal(await p.locator('#pp, #stageBtn, audio, [data-mat]').count(), 0);
  assert.deepEqual(await p.$$eval('#main a.btn', a => a.map(x => new URL(x.href).pathname + new URL(x.href).search)), ['/random/?due=1', '/random/', '/']);
  await p.goto(BASE); await settle(p);
  assert.match(await p.textContent('#main'), /الصوت قريبًا/);
  assert.match(await p.locator('a.card[href$="range/?m=quran"]').innerText(), /الاستماع والتكرار[\s\S]*الصوت قريبًا/);
  assert.deepEqual(bad, []);
  await ctx.close();
});

test('offline after the first visit: every canonical URL and grading work (OFF-03/04, HUB-09)', async () => {
  const { ctx, p } = await page();
  await p.goto(BASE); await settle(p);
  await p.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true), null, { timeout: 15000 });
  await p.waitForSelector('#ready:not([hidden])', { timeout: 15000 });
  await ctx.setOffline(true);
  for (const u of PAGES.filter(x => x !== '404.html')) {
    await p.goto(BASE + u); await settle(p);
    assert.ok((await p.textContent('#main')).length > 20, `${u} offline`);
  }
  await p.goto(BASE + 'exam/?id=baqarah-2'); await settle(p);
  assert.ok(await p.locator('.banner.offline:not([hidden])').count(), 'offline banner (OFF-24)');
  await p.locator('.rt').nth(2).click(); await p.locator('button.g.ok').first().click();
  assert.match(await p.textContent('#score'), /✓ ١/);
  await ctx.close();
});

test('audio build: Range requests answered from the audio cache (OFF-07/08, TST-22), the file read once (AUD-49)', { skip: !fs.existsSync(path.join(DISTA, 'sw.js')) }, async () => {
  const { ctx, p } = await page();
  await p.goto(BASEA + 'range/'); await settle(p);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 45000 });
  const r = await p.evaluate(async () => {
    const man = await (await fetch('../data/audio/tuhfa.json')).json();
    const it = man.items.find(x => x.id === 'bayt:1');
    const url = new URL('../' + it.src + '?v=' + it.sha256.slice(0, 8), location.href).href;
    const c = await caches.open('khayr-audio-v1');
    const full = await (await fetch(url, { cache: 'no-store' })).arrayBuffer();
    await c.put(url, new Response(full, { headers: { 'Content-Type': 'audio/mpeg' } }));
    const go = async h => { const x = await fetch(url, { headers: { Range: h } }); return { s: x.status, cr: x.headers.get('content-range'), cl: x.headers.get('content-length'), ar: x.headers.get('accept-ranges'), n: (await x.arrayBuffer()).byteLength }; };
    const res = { total: full.byteLength, a: await go('bytes=0-1'), b: await go('bytes=1000-'), c: await go('bytes=-500'), d: await go('bytes=99999999-') };
    // AUD-49: a later Range request is answered from the file kept in memory, not from a second read of the cache
    await c.put(url, new Response(full.slice(0, 3000), { headers: { 'Content-Type': 'audio/mpeg' } }));
    res.e = await go('bytes=0-1'); await c.put(url, new Response(full, { headers: { 'Content-Type': 'audio/mpeg' } }));
    const keys = await c.keys(); res.only200 = (await Promise.all(keys.map(k => c.match(k)))).every(x => x.status === 200);
    return res;
  });
  assert.deepEqual([r.a.s, r.a.cr, r.a.n, r.a.ar], [206, `bytes 0-1/${r.total}`, 2, 'bytes']);
  assert.deepEqual([r.b.s, r.b.cr, r.b.n], [206, `bytes 1000-${r.total - 1}/${r.total}`, r.total - 1000]);
  assert.deepEqual([r.c.s, r.c.cr, r.c.n], [206, `bytes ${r.total - 500}-${r.total - 1}/${r.total}`, 500]);
  assert.deepEqual([r.d.s, r.d.cr], [416, `bytes */${r.total}`]);
  assert.deepEqual([r.e.s, r.e.cr], [206, `bytes 0-1/${r.total}`], 'a second Range request read the cache again (AUD-49)');
  assert.equal(r.only200, true);
  // the page's own play and selection are covered by range.test.mjs (that page changed since; this part had gone stale unseen)
  await ctx.close();
});
