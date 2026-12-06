#!/usr/bin/env node
// Writer of site/data/tafsir/muyassar/NNN.json (TAF-01) from data/source/tafsir/muyassar/NNN.json.
//
//   node tools/import-tafsir.mjs [--check]
//
// Source: «التفسير الميسر» (مجمع الملك فهد لطباعة المصحف الشريف) as distributed by quran.com, taken from
// github.com/spa5k/tafsir_api (tafsir/ar-tafsir-muyassar/<sura>.json, commit 311a038b, 2026-11-16).
// The source puts an introduction to the sura («تسمية السورة… من مقاصد السورة…») before the commentary of its first
// verse, ending at «[التفسير]» (one sura lacks the mark: see below); it is not part of the tafsir and is dropped. Nothing else is changed: the text is
// not ours and is never edited by hand. One entry per verse, checked against the verse count of the Tanzil text.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, writeJson, sha256, ok, fail } from './lib/util.mjs';

const check = process.argv.includes('--check');
const SRC = path.join(ROOT, 'data/source/tafsir/muyassar'), OUT = path.join(SITE, 'data/tafsir/muyassar');
const MARK = '[التفسير]';
let n = 0, bad = 0;
// every sura of the recitation collections has its tafsir (the reading view shows it): a sura added with new recitation
// parts must not be left without. Since v2.8 every sura's text is on the site (PLN-20); those are the precached ones.
const SJ = readJson(path.join(SITE, 'data/quran/source.json')); const withAudio = new Set(SJ.recited || SJ.precache || []);
for (const f of fs.readdirSync(path.join(SITE, 'data/quran')).filter(x => /^\d{3}\.json$/.test(x) && (!withAudio.size || withAudio.has(+x.slice(0, 3))))) if (!fs.existsSync(path.join(SRC, f))) { fail(`${f}: the sura is on the site but data/source/tafsir/muyassar/${f} is missing (see the source in the header)`); bad++; }
for (const f of fs.readdirSync(SRC).filter(x => /^\d{3}\.json$/.test(x)).sort()) {
  const sura = +f.slice(0, 3); const raw = fs.readFileSync(path.join(SRC, f));
  const rows = JSON.parse(raw.toString('utf8')); const q = readJson(path.join(SITE, 'data/quran', f));
  const ayat = [];
  for (const r of rows) {
    if (+r.surah !== sura) { fail(`${f}: an entry of sura ${r.surah}`); bad++; continue; }
    let t = String(r.text);
    if (t.includes(MARK)) t = t.slice(t.indexOf(MARK) + MARK.length);
    else if (/^\s*تسمية السورة/.test(t)) {
      // Al-Ma'ida in the source has the introduction without the mark. The introduction is made of its two headings
      // and «• …» paragraphs only, so the commentary is what follows the last of them.
      const ps = t.split(/\n\s*\n/); let k = 0;
      while (k < ps.length && /^\s*(تسمية السورة|من مقاصد السورة|•)/.test(ps[k])) k++;
      if (k < 3 || k !== ps.length - 1) { fail(`${f}: verse ${r.ayah} starts with a sura introduction, has no «${MARK}» mark, and its end cannot be told`); bad++; }
      t = ps.slice(k).join('\n\n');
    }
    ayat[+r.ayah - 1] = t.replace(/\s*\n\s*/g, ' ').trim();
  }
  if (ayat.length !== q.ayat.length || ayat.some(x => !x)) { fail(`${f}: ${ayat.filter(Boolean).length} entries for ${q.ayat.length} verses`); bad++; continue; }
  const out = { schema: 'tafsir', version: '1.0.0', id: 'muyassar', sura, source: { file: `data/source/tafsir/muyassar/${f}`, sha256: sha256(raw) }, ayat };
  const dest = path.join(OUT, f);
  if (check) { const cur = fs.existsSync(dest) ? readJson(dest) : null; if (JSON.stringify(cur) !== JSON.stringify(out)) { fail(`${path.relative(ROOT, dest)} is not what the importer writes (run tools/import-tafsir.mjs)`); bad++; } }
  else { fs.mkdirSync(OUT, { recursive: true }); writeJson(dest, out); }
  n++;
}
if (!bad) ok(`tafsir «muyassar»: ${n} suras ${check ? 'match the source' : 'written'}`);
