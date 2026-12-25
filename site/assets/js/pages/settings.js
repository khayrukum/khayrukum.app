// Settings «/settings/» (SET-01…06).
import { S } from '../core/strings.ar.js';
import { P } from '../core/strings.pages.ar.js';
import { esc, n, mb, isoDate, fullDate } from '../core/fmt.js';
import { config, build, getJson } from '../core/base.js';
import { loadQuran } from '../core/load.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as platform from '../core/platform.js';
import * as swc from '../core/sw-client.js';
import { collectionsOfType, quranCollection, RECITER_KEY, cachedCount, totalBytes, downloadAll, deleteAll, AUDIO_CACHE } from '../core/audio-cache.js';
import * as rec from '../core/recite.js';
import { makeBackup, parseBackup, applyImport } from '../core/backup.js';
import { packFiles, packCount, packDownload } from '../core/offline-pack.js';

const T = P.settings;
const main = ui.$('#main');
let col = null, ctrl = null, pack = null, pctrl = null;

function skeleton(audioOn) {
  main.innerHTML = `
  <section class="panel" id="theme"><h2>${esc(T.theme)}</h2><div class="chips" role="group" aria-label="${esc(T.theme)}">
    ${[['auto', T.themeAuto], ['light', T.themeLight], ['dark', T.themeDark]].map(([k, l]) => `<button type="button" class="chip" data-theme="${k}" aria-pressed="${store.getTheme() === k}">${esc(l)}</button>`).join('')}</div></section>
  ${audioOn ? `<section class="panel" id="audio"><h2>${esc(T.audio)}</h2>${qcols.length > 1 ? `<h3 id="recL">${esc(T.reciter)}</h3><div class="chips" role="group" aria-labelledby="recL">${qcols.map(c => `<button type="button" class="chip" data-reciter="${esc(c.meta.id)}" aria-pressed="${c.meta.id === qcol?.meta.id}">${esc(c.reciter?.name ? (qcols.filter(x => x.reciter?.id === c.reciter.id).length > 1 ? `${c.reciter.name} – ${c.meta.title}` : c.reciter.name) : c.meta.title)}</button>`).join('')}</div><p class="muted small">${esc(T.reciterHint)}</p>` : ''}<div id="audioBox" class="stack"></div><div id="audioConfirm"></div></section>` : ''}
  <section class="panel" id="offline"><h2>${esc(T.pack)}</h2><p class="muted small">${esc(T.packHint)}</p><div id="packBox" class="stack"></div></section>
  <section class="panel" id="storage"><h2>${esc(T.storage)}</h2><p id="usage" class="small"></p><p id="persist" class="small"></p></section>
  <section class="panel" id="backup"><h2>${esc(T.backup)}</h2><p class="muted small">${esc(T.backupHint)}</p>
    <h3>${esc(T.saveH)}</h3>
    <div class="row"><button type="button" class="btn primary" id="export">${esc(T.export)}</button><button type="button" class="btn" id="copyJson">${esc(T.copyJson)}</button></div>
    <h3>${esc(T.restoreH)}</h3>
    <div class="stack"><label class="btn" for="file">${esc(T.import)}</label><input type="file" id="file" class="sr-only" accept=".json,application/json,text/plain"></div>
    <details class="more" id="pasteBox"><summary>${esc(T.fromText)}</summary><div class="field"><label for="paste">${esc(T.paste)}</label><textarea id="paste" dir="ltr" spellcheck="false"></textarea><div class="row"><button type="button" class="btn" id="importText">${esc(T.importText)}</button></div></div></details>
    <div id="importBox" role="status"></div></section>
  <section class="panel"><p id="version" class="small"></p><div id="updBox"></div></section>
  <section class="panel"><button type="button" class="btn danger" id="wipe">${esc(T.wipe)}</button><div id="wipeBox"></div></section>`;
}

let qcols = [], qcol = null;
let pcols = [];   // the recited poems of this build (MAT-08: whichever the audio index lists)
function setCol() { const cs = [...pcols, qcol].filter(Boolean); col = cs.length ? { items: cs.flatMap(c => c.items) } : null; }
async function audioBox(progress) {
  const box = ui.$('#audioBox'); if (!box || !col) return;
  const N = col.items.length, k = await cachedCount(col.items), size = mb(totalBytes(col.items));
  if (progress) {
    box.innerHTML = `<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${progress.k}"><i></i></div><p class="small">${esc(T.dlProgress(n(progress.k), n(N), mb(progress.bytes)))}</p><div class="row"><button type="button" class="btn" id="dlStop">${esc(T.dlStop)}</button></div>`;
    box.querySelector('.prog > i').style.setProperty('--w', ((progress.k / N) * 100).toFixed(1) + '%');
    return;
  }
  if (k === N) box.innerHTML = `<p>${esc(T.dlDone)}</p><div class="row"><button type="button" class="btn danger" id="dlDelete">${esc(T.dlDelete)}</button></div>`;
  else if (k > 0) box.innerHTML = `<div class="row"><button type="button" class="btn primary" id="dlAll">${esc(T.dlResume(n(k), n(N)))}</button><button type="button" class="btn danger" id="dlDelete">${esc(T.dlDelete)}</button></div>`;
  else box.innerHTML = `<div class="row"><button type="button" class="btn primary" id="dlAll">${esc(T.dlAll(size))}</button></div>`;
}

// OFF-30: «احفظ المصحف كله» — every sura's text and every mushaf page, for use without a connection
let pseq = 0;
async function packBox(k, err) {
  const box = ui.$('#packBox'), my = ++pseq; if (!box || !pack) return; const N = pack.files.length;
  if (k != null && pctrl) {
    box.innerHTML = `<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${k}"><i></i></div><p class="small">${esc(T.packProgress(n(k), n(N)))}</p><div class="row"><button type="button" class="btn" id="packStop">${esc(T.dlStop)}</button></div>`;
    box.querySelector('.prog > i').style.setProperty('--w', ((k / N) * 100).toFixed(1) + '%'); return;
  }
  const have = await packCount(pack.files); if (my !== pseq) return;   // a later call drew the box meanwhile
  box.innerHTML = (err ? `<p class="banner warn" role="alert">${esc(T.packFail)}</p>` : '') + (have === N ? `<p>${esc(T.packDone)}</p>`
    : `<div class="row"><button type="button" class="btn primary" id="packAll">${esc(T.packAll(mb(pack.bytes)))}</button></div>${have ? `<p class="muted small">${esc(T.packHave(n(have), n(N)))}</p>` : ''}`);
}

async function storageInfo() {
  const est = await platform.estimate();
  ui.$('#usage').textContent = est ? T.usage(mb(est.usage || 0), est.quota ? mb(est.quota) : '') : '';
  ui.$('#persist').textContent = (await platform.persisted()) ? T.persisted : T.notPersisted;
}

async function versionLine() {
  const b = await build(); const c = await config();
  ui.$('#version').textContent = T.version(b?.version || c.appVersion || '', fullDate(b?.date || Date.now()));
  swc.onUpdate(() => { ui.$('#updBox').innerHTML = `<button type="button" class="btn primary" id="updNow">${esc(T.updateNow)}</button>`; });
}

function showImport(data) {
  const box = ui.$('#importBox');
  box.innerHTML = `<div class="confirm"><span>${esc(T.importSummary(n(data.events.length), n(Object.keys(data.kv).length)))}</span><div class="row"><button type="button" class="btn primary" id="importYes">${esc(T.importYes)}</button><button type="button" class="btn" id="importNo">${esc(S.undo)}</button></div></div>`;
  box.querySelector('#importYes').addEventListener('click', async () => { const r = await applyImport(data); box.innerHTML = `<p class="banner good">${esc(T.imported(n(r.added), n(r.updatedExams)))}</p>`; });
  box.querySelector('#importNo').addEventListener('click', () => { box.innerHTML = ''; });
}
function tryImport(text) {
  const r = parseBackup(text);
  if (!r.ok) { ui.$('#importBox').innerHTML = `<p class="banner warn">${esc(T.invalid)}</p>`; return; }
  showImport(r.data);
}

function bind() {
  main.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.theme) { store.setTheme(b.dataset.theme); ui.$$('button[data-theme]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.theme === b.dataset.theme))); return; }
    if (b.id === 'dlAll') {
      ctrl = new AbortController();
      const r = await downloadAll(col.items, { signal: ctrl.signal, onProgress: p => audioBox(p) });
      ctrl = null;
      if (r.error === 'space') { ui.toast(T.noSpace, { error: true }); }
      // the text of every recited sura too: only some are in the precache (OFF-05a)
      else await getJson('data/quran/source.json').then(s => Promise.all((s.recited || []).map(x => loadQuran(x).catch(() => {})))).catch(() => {});
      // and the speech model of «سمّع الإجابة», when this build has one (REC-03)
      if (!r.error && !r.failed && await rec.available()) { const box = ui.$('#audioBox'); await rec.prepare((a, t) => { if (box && t) box.innerHTML = `<p class="small">${esc(T.dlModel(n(Math.floor(100 * a / t))))}</p>`; }).catch(() => {}); }
      await audioBox(); return;
    }
    if (b.id === 'dlStop') { ctrl?.abort(); return; }
    if (b.id === 'packAll') {
      const run = pctrl = new AbortController(); let k0 = 0, err = false; packBox(0);   // (every file is counted, the ones already kept too)
      try { await packDownload(pack.files, { signal: pctrl.signal, onProgress: () => { if (pctrl === run) packBox(++k0); } }); } catch (x) { err = !pctrl.signal.aborted; if (x?.name === 'QuotaExceededError') ui.toast(T.noSpace, { error: true }); }
      pctrl = null; await packBox(null, err); storageInfo(); return;
    }
    if (b.id === 'packStop') { pctrl?.abort(); return; }
    if (b.id === 'dlDelete') { ui.confirmInline(ui.$('#audioConfirm'), T.dlDeleteConfirm, T.dlDeleteYes, async () => { await deleteAll(); await audioBox(); }); return; }
    if (b.id === 'export') { const data = await makeBackup(); await platform.saveFile(`khayrukum-backup-${isoDate()}.json`, JSON.stringify(data)); return; }
    if (b.id === 'copyJson') { const data = await makeBackup(); if (await platform.copyText(JSON.stringify(data))) ui.flash(b, S.copied); return; }
    if (b.id === 'importText') { tryImport(ui.$('#paste').value); return; }
    if (b.id === 'updNow') { swc.applyUpdate(); return; }
    if (b.id === 'wipe') {
      ui.confirmInline(ui.$('#wipeBox'), T.wipeConfirm1, T.wipeYes1, () => {
        ui.confirmInline(ui.$('#wipeBox'), T.wipeConfirm2, T.wipeYes2, async () => { // SET-06: confirm twice
          await store.wipe(); try { await caches.delete(AUDIO_CACHE); } catch { /* ignore */ }
          ui.$('#wipeBox').innerHTML = `<p class="banner">${esc(T.wiped)}</p>`;
        });
      });
    }
  });
  ui.$('#file').addEventListener('change', async e => { const f = e.target.files[0]; if (f) tryImport(await platform.readFile(f)); e.target.value = ''; });
}

(async () => {
  await ui.initPage({ notes: [] });
  const cfg = await config();
  // OFF-21 (owner request 2026-12-02): «للاستخدام دون إنترنت» takes every recitation at once (the poems and the Quran)
  // AUD-51: the poems and the chosen reciter's Quran (not every reciter: each is half a gigabyte)
  if (cfg.audio?.enabled) { qcols = await collectionsOfType('quran').catch(() => []); qcol = await quranCollection().catch(() => null); pcols = await collectionsOfType('poem').catch(() => []); setCol(); }
  skeleton(!!col); bind();
  ui.$('#audio')?.addEventListener('click', async e => {
    const b = e.target.closest('[data-reciter]'); if (!b || b.getAttribute('aria-pressed') === 'true') return;
    ui.$$('[data-reciter]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));    // the screen first (NFR-FEEL)
    ctrl?.abort();                                                                            // a download of the other reciter stops
    qcol = qcols.find(c => c.meta.id === b.dataset.reciter) || qcol; setCol();
    await store.set(RECITER_KEY, qcol.meta.id); audioBox();
  });
  pack = await packFiles().catch(() => null);
  await Promise.all([audioBox(), packBox(), storageInfo(), versionLine()]);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  addEventListener('pagehide', () => { ctrl?.abort(); pctrl?.abort(); }); // OFF-20: leaving the page stops the download
})();
