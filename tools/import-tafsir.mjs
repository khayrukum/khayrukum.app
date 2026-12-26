#!/usr/bin/env node
// Writer of site/data/tafsir/muyassar/NNN.json (TAF-01) from data/source/tafsir/muyassar/NNN.json.
//
//   node tools/import-tafsir.mjs [--check]
//
// Source: «التفسير الميسر» (مجمع الملك فهد لطباعة المصحف الشريف) as distributed by quran.com, taken from
// github.com/spa5k/tafsir_api (tafsir/ar-tafsir-muyassar/<sura>.json, commit 311a038b, 2026-11-16).
// The source puts an introduction to the sura («تسمية السورة… من مقاصد السورة…») before the commentary of its first
// verse, ending at «[التفسير]» (one sura lacks the mark: see below); it is not part of the tafsir and is dropped. Nothing else is changed: the text is
// not ours and is never edited by hand — but for one artefact of the import, removed from the stored source at the
// owner's word (2026-12-24, «شيل الرقم مش فارقة»; LIC-24): the commentary of 4:86 ended «….110», a stray number. No
// commentary of the work ends in a number, so one that does is such an artefact and fails here (`endsInDigits`).
// One entry per verse, checked against the verse count of the Tanzil text.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, writeJson, sha256, ok, fail } from './lib/util.mjs';

const check = process.argv.includes('--check');
const SRC = path.join(ROOT, 'data/source/tafsir/muyassar'), OUT = path.join(SITE, 'data/tafsir/muyassar');
const MARK = '[التفسير]';
/** LIC-24: a commentary that ends in digits (Latin, Arabic-Indic or Persian) carries a page or footnote number of the import. */
const endsInDigits = t => /[0-9\u0660-\u0669\u06F0-\u06F9]\s*$/.test(String(t));
let n = 0, bad = 0;
// every sura on the site has its tafsir (TAF-01): the reading view shows it for the recited suras and «المصحف» for
// every verse (MSH-15; until 2026-12-10 only the recited suras were demanded, and 57 were missing).
for (const f of fs.readdirSync(path.join(SITE, 'data/quran')).filter(x => /^\d{3}\.json$/.test(x))) if (!fs.existsSync(path.join(SRC, f))) { fail(`${f}: the sura is on the site but data/source/tafsir/muyassar/${f} is missing (see the source in the header)`); bad++; }
for (const f of fs.readdirSync(SRC).filter(x => /^\d{3}\.json$/.test(x)).sort()) {
  const sura = +f.slice(0, 3); const raw = fs.readFileSync(path.join(SRC, f));
  const rows = JSON.parse(raw.toString('utf8')); const q = readJson(path.join(SITE, 'data/quran', f));
  const ayat = []; let art = false;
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
    if (endsInDigits(t)) { fail(`${f}: the commentary of verse ${r.ayah} ends in digits («…${t.trim().slice(-12)}»): an artefact of the import, not the work's text (LIC-24)`); bad++; art = true; }
    ayat[+r.ayah - 1] = t.replace(/\s*\n\s*/g, ' ').trim();
  }
  if (art) continue;   // nothing is written from a source that fails
  if (ayat.length !== q.ayat.length || ayat.some(x => !x)) { fail(`${f}: ${ayat.filter(Boolean).length} entries for ${q.ayat.length} verses`); bad++; continue; }
  const out = { schema: 'tafsir', version: '1.0.0', id: 'muyassar', sura, source: { file: `data/source/tafsir/muyassar/${f}`, sha256: sha256(raw) }, ayat };
  const dest = path.join(OUT, f);
  if (check) { const cur = fs.existsSync(dest) ? readJson(dest) : null; if (JSON.stringify(cur) !== JSON.stringify(out)) { fail(`${path.relative(ROOT, dest)} is not what the importer writes (run tools/import-tafsir.mjs)`); bad++; } }
  else { fs.mkdirSync(OUT, { recursive: true }); writeJson(dest, out); }
  n++;
}
if (!bad) ok(`tafsir «muyassar»: ${n} suras ${check ? 'match the source' : 'written'}`);
