// TST-25 (download all). Written by the test agent. The audio-engine checks of TST-21 moved to tests/e2e/range.test.mjs
// when listening became one page (MAT-01): there they run on synthetic sound, everywhere.
// NOTE (2026-11-30): the two visits to the listening page below were changed from «/listen/» to «/range/?m=tuhfa» by reading
// only — this file is skipped without local-audio/tuhfa, which was not available when the change was made.
// These need the recitation files, which are NOT in Git (AUD-41): the tests build a throw-away artifact
// `dist-tst-audio` from local-audio/ and are SKIPPED when local-audio/ is absent (CI without private storage).
// Real media is used (Chromium decodes the MP3 files); only `play()` and element creation are instrumented.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'dist-tst-audio');
const HAVE = fs.existsSync(path.join(ROOT, 'local-audio/tuhfa/full.mp3'));
const skip = !HAVE && 'local-audio/ is not present (audio is kept out of Git until permission is recorded)';
let srv, BASE, browser, delayMp3 = 0; const open = new Set();

before(async () => {
  if (!HAVE) return;
  execFileSync(process.execPath, ['tools/build.mjs', '--out', 'dist-tst-audio', '--audio', 'on', '--audio-dir', 'local-audio'], { cwd: ROOT, stdio: 'pipe' });
  srv = createServer(OUT, { intercept: (req, res, u) => {
    if (!delayMp3 || !u.pathname.endsWith('.mp3') || req.headers.range) return false;
    const f = path.join(OUT, u.pathname); if (!fs.existsSync(f)) return false;
    setTimeout(() => { const b = fs.readFileSync(f); res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': b.length, 'Cache-Control': 'no-cache' }); res.end(b); }, delayMp3);
    return true;
  } });
  await new Promise(r => srv.listen(0, r)); BASE = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
afterEach(async () => { delayMp3 = 0; for (const c of open) await c.close().catch(() => {}); open.clear(); });
after(async () => { await browser?.close(); srv?.close(); fs.rmSync(OUT, { recursive: true, force: true }); });

async function page(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, ...opts }); open.add(ctx);
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(() => {
    window.__plays = []; window.__created = 0; window.__ev = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__plays.push({ during: window.event ? window.event.type : null, src: this.currentSrc || this.src, t: performance.now() }); return play.apply(this, arguments); };
    const ce = Document.prototype.createElement;
    Document.prototype.createElement = function (name) { const el = ce.apply(this, arguments); if (/^(audio|video)$/i.test(name)) { window.__created++; for (const t of ['ended', 'playing']) el.addEventListener(t, () => window.__ev.push({ t, at: performance.now(), src: el.currentSrc })); } return el; };
    const A = window.Audio; window.Audio = function (...a) { window.__created++; return new A(...a); };
  });
  return { ctx, p };
}
const settle = p => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(200));
const au = (p, fn, arg) => p.evaluate(`(${fn})(document.querySelector('audio'), ${JSON.stringify(arg ?? null)})`);
const playing = p => p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.currentTime > 0.05; }, null, { timeout: 15000 });
const prefs = p => p.evaluate(() => new Promise(res => { const q = indexedDB.open('khayrukum'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('listen:prefs'); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }));

test('TST-25: download all — size, progress, «أوقف», leaving the page stops it, «أكمل التحميل» skips cached files, done state on settings/listen/hub, delete; short quota (OFF-20…22, SET-02, LIS-11, HUB-06)', { skip }, async () => {
  const { p } = await page();
  const count = () => p.evaluate(async () => (await caches.has('khayr-audio-v1')) ? (await (await caches.open('khayr-audio-v1')).keys()).length : 0);
  const mp3Requests = []; p.on('request', r => { if (/\.mp3/.test(r.url())) mp3Requests.push(r.url()); });
  await p.goto(BASE + 'settings/'); await settle(p);
  assert.match(await p.textContent('#dlAll'), /^حمّل كل التلاوات للاستخدام دون إنترنت \(≈ [٠-٩٫]+ م\.ب\)$/);
  delayMp3 = 120;
  await p.click('#dlAll');
  await p.waitForSelector('#dlStop'); await p.waitForFunction(() => +document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow') >= 6, null, { timeout: 20000 });
  assert.match(await p.locator('#audioBox p').innerText(), /^[٠-٩]+ من ٧٢ ملفًا · [٠-٩٫]+ م\.ب$/);
  await p.click('#dlStop');
  await p.waitForSelector('#dlAll'); const k1 = await count();
  assert.ok(k1 >= 6 && k1 < 72, `stopped part-way (${k1} of 72)`);
  assert.match(await p.textContent('#dlAll'), new RegExp('^أكمل التحميل \\('), 'resume button after «أوقف»');
  // resume, then leave the page: the download must stop
  await p.click('#dlAll'); await p.waitForFunction(k => +document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow') >= k + 6, k1, { timeout: 20000 });
  await p.goto(BASE + 'range/?m=tuhfa'); await settle(p);
  const k2 = await count(); await p.waitForTimeout(1500); const k3 = await count();
  assert.ok(k2 > k1 && k2 < 72, `more files after resuming (${k2})`); assert.equal(k3, k2, 'nothing is fetched after leaving the settings page');
  // back: resume skips what is cached
  await p.goto(BASE + 'settings/'); await settle(p);
  delayMp3 = 0; mp3Requests.length = 0;
  await p.click('#dlAll');
  await p.getByText('الصوت محفوظ ✓').waitFor({ timeout: 60000 });
  assert.equal(await count(), 72);
  assert.equal(mp3Requests.length, 72 - k3, 'only the missing files were requested');
  assert.equal(new Set(mp3Requests).size, mp3Requests.length, 'no file requested twice');
  const ok = await p.evaluate(async () => { const c = await caches.open('khayr-audio-v1'); const man = await (await fetch(new URL('../data/audio/tuhfa.json', location.href))).json(); let bad = 0; for (const it of man.items) { const r = await c.match(new URL('../' + it.src + '?v=' + it.sha256.slice(0, 8), location.href).href); if (!r || r.status !== 200 || (await r.arrayBuffer()).byteLength !== it.bytes) bad++; } return bad; });
  assert.equal(ok, 0, 'every cached body has the manifest size and is a 200 (OFF-08/09)');
  await p.goto(BASE + 'range/?m=tuhfa'); await settle(p); assert.equal(await p.locator('#dl').innerText(), 'تلاوة هذا المدى محفوظة على الجهاز ✓');
  await p.goto(BASE); await settle(p); await p.getByText('الصوت محفوظ للعمل دون إنترنت ✓').waitFor({ timeout: 5000 });
  // delete asks for confirmation
  await p.goto(BASE + 'settings/'); await settle(p);
  await p.click('#dlDelete'); assert.equal(await count(), 72, 'nothing deleted before the confirmation');
  await p.click('#audioConfirm [data-c="yes"]'); await p.waitForSelector('#dlAll');
  assert.equal(await count(), 0); assert.match(await p.textContent('#dlAll'), /^حمّل كل التلاوات/);
  // short quota
  await p.evaluate(() => { navigator.storage.estimate = async () => ({ quota: 5 * 1048576, usage: 1048576 }); });
  await p.click('#dlAll');
  await p.getByText('لا توجد مساحة كافية على الجهاز').waitFor({ timeout: 5000 });
  assert.equal(await count(), 0);
  assert.deepEqual(p.errors, []);
});
