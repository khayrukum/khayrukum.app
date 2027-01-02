// OFF-30 (usability review 2026-12-22: page 300 of the mushaf and a new rub' in «اختبار أي مدى» did not open offline):
// «احفظ المصحف كله» — the text of every sura and its outlines (OFF-32), the lines of every mushaf page and its page fonts, kept in the data cache
// the worker already serves them from (sw.template.js keeps them once read; this reads them all, ahead of time).
import { url, config, getJson } from './base.js';

const DATA_CACHE = 'khayr-data-v1';   // the same name as in sw.template.js
const pad = (k, w) => String(k).padStart(w, '0');

/** The files of the pack in this build (the page fonts only when «المصحف» is in it). */
export async function packFiles() {
  const cfg = await config(), out = [];
  for (let s = 1; s <= 114; s++) out.push(`data/quran/${pad(s, 3)}.json`);
  for (const s of (await getJson('data/outlines/index.json').catch(() => null))?.suras || []) out.push(`data/outlines/${pad(s, 3)}.json`);
  if (cfg.mushaf?.enabled) {
    for (let k = 1; k <= 13; k++) out.push(`data/mushaf/l${pad(k, 2)}.json`);
    for (let p = 1; p <= 604; p++) out.push(`assets/mushaf/p${pad(p, 3)}.woff2`);
    out.push('assets/mushaf/bsml.ttf', 'assets/mushaf/surahs.ttf');
  }
  return { files: out.map(f => new URL(url(f), location.href).href), bytes: cfg.pack?.bytes || 0 };
}

const has = async u => !!(await caches.match(u, { ignoreSearch: true }).catch(() => null));

/** How many of `files` are on the device. */
export async function packCount(files) {
  if (!('caches' in self)) return 0;
  let k = 0; for (let i = 0; i < files.length; i += 50) k += (await Promise.all(files.slice(i, i + 50).map(has))).filter(Boolean).length;
  return k;
}

/** Reads what is missing, four at a time; `onProgress(k)` after each file; stops on `signal`. Resolves to the count kept. */
export async function packDownload(files, { onProgress, signal } = {}) {
  // the first failure stops the other three readers too (an error must not leave reads running that nothing can stop)
  const dc = await caches.open(DATA_CACHE), stop = new AbortController(); let k = 0, i = 0;
  signal?.addEventListener('abort', () => stop.abort(), { once: true });
  const one = async () => {
    while (i < files.length && !stop.signal.aborted) {
      const u = files[i++];
      if (!(await has(u))) { const r = await fetch(u, { signal: stop.signal }); if (!r.ok) throw new Error(`${r.status} ${u}`); await dc.put(u, r); }
      if (!stop.signal.aborted) onProgress?.(++k);
    }
  };
  try { await Promise.all([one(), one(), one(), one()]); } catch (e) { stop.abort(); throw e; }
  return k;
}
