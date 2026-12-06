// Smoke check of a DEPLOYED site in WebKit with an iPhone profile (the engine of every iPhone browser; the e2e suite
// runs in Chromium only). Opens the main pages, prints every script error, failed request and how long each page
// took to show its content, and fails when a page stays empty.
//   node tests/smoke/live.mjs https://trial.khayrukum.pages.dev/
import { webkit, devices } from 'playwright';

const BASE = process.argv[2].replace(/\/?$/, '/');
const PAGES = ['', 'range/', 'range/?m=tuhfa', 'exam/?id=tuhfa', 'random/', 'matn/', 'mushaf/?p=121', 'settings/'];
const browser = await webkit.launch();
let bad = 0;
for (const sw of ['block', 'allow']) {
  const ctx = await browser.newContext({ ...devices['iPhone 14'], serviceWorkers: sw, locale: 'ar' });
  const p = await ctx.newPage();
  p.on('pageerror', e => { console.log('  PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 2).join(' | ')); });
  p.on('console', m => { if (m.type() === 'error') console.log('  CONSOLE', m.text().slice(0, 300)); });
  p.on('requestfailed', r => console.log('  FAILED', r.url().replace(BASE, ''), r.failure()?.errorText));
  p.on('response', r => { if (r.status() >= 400) console.log('  HTTP', r.status(), r.url().replace(BASE, '')); });
  for (const u of PAGES) {
    const t0 = Date.now();
    let text = '';
    try {
      await p.goto(BASE + u, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await p.waitForFunction(() => (document.querySelector('#main')?.innerText || '').trim().length > 20, null, { timeout: 30000 });
      text = (await p.locator('#main').innerText()).replace(/\s+/g, ' ').slice(0, 70);
      // MSH-07: the page is drawn in its own font, fetched from the site
      if (u.startsWith('mushaf/')) { await p.waitForSelector('.mt-pg:not(.alt) .mu-l .w', { timeout: 30000 }); if (!(await p.evaluate(() => [...document.fonts].some(f => f.family.replace(/"/g, '') === 'qpc121' && f.status === 'loaded')))) throw new Error('the page font of page 121 is not loaded'); text = 'page 121 in its font · ' + text; }
    } catch (e) { bad++; text = 'EMPTY — ' + e.message.split('\n')[0].slice(0, 120); }
    console.log(`[service worker ${sw}] /${u} ${Date.now() - t0} ms: ${text}`);
  }
  if (sw === 'allow') { // again, now served by the service worker
    await p.waitForTimeout(8000);
    for (const u of ['', 'range/']) { const t0 = Date.now(); try { await p.goto(BASE + u, { timeout: 45000 }); await p.waitForFunction(() => (document.querySelector('#main')?.innerText || '').trim().length > 20, null, { timeout: 30000 }); console.log(`[second visit] /${u} ${Date.now() - t0} ms ok`); } catch (e) { bad++; console.log(`[second visit] /${u} EMPTY`); } }
  }
  await ctx.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
