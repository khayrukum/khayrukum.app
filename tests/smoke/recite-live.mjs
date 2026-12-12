// REC end to end on a DEPLOYED site (trial-cloudflare workflow): Chromium's fake microphone plays Minshawi's 2:4
// (a WAV cut from part 1); «سمّع الإجابة» on the «أكمل بعد الآية» question whose answer is 2:4; the real model is
// fetched and runs in the page's worker. Fails when the check does not finish or marks more than one word.
//   node tests/smoke/recite-live.mjs <base url> <wav> <screenshot>
import { chromium } from 'playwright';
const [base, wav, out] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] }); const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
let bytes = 0; p.on('response', r => { if (/models\//.test(r.url())) r.body().then(x => { bytes += x.length; }, () => {}); });
const res = await p.goto(base.replace(/\/?$/, '/') + 'exam/?id=baqarah-1'); await p.waitForLoadState('networkidle');
// REC-16: what the host sent, and whether the page is isolated straight from it and once the worker serves it
const hh = res.headers(); console.log('host headers: COOP', hh['cross-origin-opener-policy'] ?? '-', 'COEP', hh['cross-origin-embedder-policy'] ?? '-', '- isolated', await p.evaluate(() => self.crossOriginIsolated));
await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
await p.reload(); await p.waitForLoadState('networkidle'); console.log('served by the worker: isolated', await p.evaluate(() => self.crossOriginIsolated));
await p.click('#tab-next'); const card = p.locator('#q-baqarah-1_next_01');
const t0 = Date.now(); await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor();
await p.waitForTimeout(19500);
await card.locator('[data-rec]').click(); console.log('stopped; checking (model download included)…');
await card.locator('.rec-w').waitFor({ timeout: 600000 });
console.log('cross-origin isolated', await p.evaluate(() => self.crossOriginIsolated), '- cores', await p.evaluate(() => navigator.hardwareConcurrency)); console.log('done in', Math.round((Date.now() - t0) / 1000), 's; model bytes', Math.round(bytes / 1048576), 'MB');
const marks = await card.locator('.rec-w .rw').evaluateAll(x => x.map(e => e.className.split(' ')[1]).join('')); console.log('marks', marks);
console.log(await card.locator('.rec').innerText());
console.log('grade', await card.locator('[data-v][aria-pressed="true"]').getAttribute('data-v').catch(() => null));
await p.screenshot({ path: out, fullPage: false }); console.log('errors', errs);
// second time: the model is already here
const t1 = Date.now(); await card.locator('[data-rec]').click(); await card.locator('[data-rec].on').waitFor(); await p.waitForTimeout(3000); await card.locator('[data-rec]').click();
await card.locator('.rec-w').waitFor({ timeout: 120000 }); console.log('second check (3 s of silence) in', Math.round((Date.now() - t1) / 1000), 's');
// «استمع إلى الإجابة» (owner request 2026-12-02): the answer (2:4) in the reciter's voice, cut from its part
const ans = card.locator('[data-ans]'); await ans.waitFor({ timeout: 10000 }); await ans.click();
await p.waitForFunction(() => { const a = document.querySelector('audio'); return a && !a.paused && a.currentTime > 0; }, null, { timeout: 60000 });
// the first play of a part on a server without Range: the whole file comes first (muted), then the verse
const tA = Date.now(); let last = -1; for (let k = 0; k < 240; k++) { const now = await p.evaluate(() => { const a = document.querySelector('audio'); return a.muted || a.paused ? -1 : a.currentTime; }); if (now > 88 && last > 88 && now > last) break; last = now; await p.waitForTimeout(500); } console.log('answer audio reached its verse after', Math.round((Date.now() - tA) / 1000), 's');
const trace = []; for (let i = 0; i < 4; i++) { await p.waitForTimeout(500); trace.push(await p.evaluate(() => { const a = document.querySelector('audio'); return [+a.currentTime.toFixed(2), a.readyState, a.seekable.length ? +a.seekable.end(0).toFixed(0) : 0, a.seeking, a.muted, a.src.slice(0, 5)]; })); }
console.log('answer audio trace [time, readyState, seekable end, seeking, muted, src]', JSON.stringify(trace), 'audio elements', await p.evaluate(() => document.querySelectorAll('audio').length));
const at = await p.evaluate(() => { const a = document.querySelector('audio'); return { t: a.currentTime, src: a.currentSrc.replace(/.*\//, '') }; });
console.log('answer audio', at, await ans.textContent());
const ansOk = at.t > 88 && at.t < 107.6; // from m01, or its blob on a first play (AUD-06)
// REC-16 diagnosis, never failing: the same short check with several cores asked for (`?asr=threads`)
try {
  const logs = []; p.on('console', m => logs.push(m.type() + ': ' + m.text().slice(0, 200)));
  await p.goto(base.replace(/\/?$/, '/') + 'exam/?id=baqarah-1&asr=threads'); await p.waitForLoadState('networkidle');
  await p.click('#tab-next'); const c2 = p.locator('#q-baqarah-1_next_01');
  const t2 = Date.now(); await c2.locator('[data-rec]').click(); await c2.locator('[data-rec].on').waitFor(); await p.waitForTimeout(3000); await c2.locator('[data-rec]').click();
  const ok2 = await c2.locator('.rec-w .rw').first().waitFor({ timeout: 120000 }).then(() => true, () => false);
  console.log('several cores: isolated', await p.evaluate(() => self.crossOriginIsolated), ok2 ? `- check (3 s of silence, model start included) in ${Math.round((Date.now() - t2) / 1000)} s` : '- did not finish in 120 s');
  console.log('several cores, console:', JSON.stringify(logs.filter(x => /asr|thread|error|wasm|worker/i.test(x)).slice(0, 15)));
} catch (e) { console.log('several cores: diagnosis failed', e.message.split('\n')[0]); }
await b.close();
if (!ansOk) { console.log('FAIL: the answer audio is not 2:4'); process.exit(1); }
const off = [...marks].filter(c => c !== 'o').length;
if (off > 1 || errs.length) { console.log(`FAIL: ${off} words not right, ${errs.length} errors`); process.exit(1); }
