// REC-20 «سجل الجهاز» (TST-107): a recitation with Chromium's fake microphone whose track the test ends → the device's
// log has the line; /admin/ shows it, copies it and clears it; the log is not in the backup. The build is `dist/`, or
// the one named by KH_DIST (a scratch build).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST = process.env.KH_DIST || path.join(ROOT, 'dist'), REC = DIST.replace(/\/?$/, '-diag');
let browser, srv, BASE;
before(async () => {
  // a copy of the build with a speech model announced and a stand-in worker (as recite.test.mjs)
  fs.rmSync(REC, { recursive: true, force: true }); fs.cpSync(DIST, REC, { recursive: true });
  fs.writeFileSync(path.join(REC, 'data/asr.json'), JSON.stringify({ model: 'test', bytes: 1000 }));
  fs.writeFileSync(path.join(REC, 'assets/js/rec/worker.js'), `self.onmessage = ({ data: m }) => {
    if (m.type === 'load') self.postMessage({ type: 'ready' });
    if (m.type === 'end') self.postMessage({ type: 'heard', id: m.id, text: 'الم', ms: 5 });
  };`);
  srv = createServer(REC); await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
});
after(async () => { await browser?.close(); srv?.close(); fs.rmSync(REC, { recursive: true, force: true }); });

test('REC-20: the microphone taken away mid-recitation is in «سجل الجهاز» on /admin/, copied as it is, cleared, and kept out of the backup', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone', 'clipboard-read', 'clipboard-write'], serviceWorkers: 'block' });
  const hash = crypto.createHash('sha256').update('كلمة-الاختبار').digest('hex');
  await ctx.route('**/config.json', async r => { const x = await (await r.fetch()).json(); x.admin = { hash }; r.fulfill({ json: x }); });
  await ctx.addInitScript(() => {
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async c => { const s = await gum(c); window.__track = s.getAudioTracks()[0]; return s; };
  });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASE + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
  await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
  await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor();
  await p.waitForTimeout(800);
  // what the phone does on a call or when a headset takes the line: the track is muted, then ends
  await p.evaluate(() => { const t = window.__track; t.dispatchEvent(new Event('mute')); t.stop(); t.dispatchEvent(new Event('ended')); });
  await card.locator('[data-rec]').click();
  await p.waitForFunction(() => !document.querySelector('#q-baqarah-1_next_01 [data-rec].on'));
  await p.waitForTimeout(600);                               // written after the UI

  await p.goto(BASE + 'admin/'); await p.fill('#pw', 'كلمة-الاختبار'); await p.click('#gate button');
  await p.waitForFunction(() => document.querySelector('#diagT')?.value.length > 0);
  const text = await p.inputValue('#diagT');
  for (const re of [/ page .*\/exam\/ - tab online/, / mic ask 30000/, / mic ok \d+/, / track mute/, / track ended/, / rec stop got \d+ want \d+/])
    assert.match(text, re);
  assert.ok(text.indexOf('track mute') < text.indexOf('track ended'), 'in the order it happened');
  assert.ok(text.split('\n').every(l => /^\d\d:\d\d:\d\d\.\d{3} \S/.test(l)), 'one line each, with its time');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nothing wider than the phone');

  // DATA-51: the log stays on the device
  // (and so do the admin's review notes, reviewer 2026-12-23: a backup holding them was refused on import)
  const keys = await p.evaluate(async () => { const st = await import('/assets/js/core/store.js'), K = ['admin:review', 'admin:open'], old = await Promise.all(K.map(k => st.get(k)));
    for (const k of K) if (await st.get(k) == null) await st.set(k, { x: 1 });   // there, as on the admin's phone (the gate's own value kept)
    const kv = Object.keys((await (await import('/assets/js/core/backup.js')).makeBackup()).kv);
    for (const [i, k] of K.entries()) if (old[i] == null) await st.del(k);
    return kv; });
  assert.ok(!keys.some(k => ['diag:log', 'admin:review', 'admin:open'].includes(k)), keys.join());

  await p.click('#diagCopy'); await p.waitForFunction(() => /نُسخ/.test(document.body.textContent));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), text, 'copied as shown');
  await p.click('#diagClear'); assert.equal(await p.inputValue('#diagT'), '');
  await p.waitForTimeout(300); await p.reload(); await p.waitForSelector('#diagT'); await p.waitForTimeout(300);
  assert.equal(await p.inputValue('#diagT'), '', 'cleared for good');
  await p.click('#diagCopy'); await p.waitForFunction(() => /السجل فارغ/.test(document.body.textContent));
  assert.deepEqual(errors, []);
  await ctx.close();
});
