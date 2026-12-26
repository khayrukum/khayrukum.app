#!/usr/bin/env node
// Writer of site/data/audio/words/<part>.json and site/data/audio/words.json (STG-34) from the measured word times in
// data/source/recitation/words/<part>.json (made by tools/audio/align/wordalign.py in the word-timings workflow), for every Quran recitation (AUD-51).
//
//   node tools/audio/import-words.mjs [--check]
//
// The site file keeps only what the page needs: { schema, version, id, words: { "<verse key>": [time, word, …] } },
// and the reciter's silences when they were measured (RNG-40, data/source/recitation/pauses/<part>.json from the
// audio-pauses workflow): pauses: [[start, end], …], in order, inside the part.
// Checked here: every key is a verse of that part; every word of the verse is there; word numbers exist in the site's
// text; times do not go back and lie inside the part.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, writeJson, ok, fail } from '../lib/util.mjs';

const check = process.argv.includes('--check');
const SRC = path.join(ROOT, 'data/source/recitation/words'), OUT = path.join(SITE, 'data/audio/words'), INDEX = path.join(SITE, 'data/audio/words.json');
const MARK = /^[ۖ-ۭ‌‍]+$/u;
// AUD-51: every Quran recitation of data/audio/index.json (part ids differ: m01 al-Minshawi, h01 al-Husary)
const mans = readJson(path.join(SITE, 'data/audio/index.json')).collections.filter(c => c.type === 'quran').map(c => readJson(path.join(SITE, 'data/audio', c.manifest)));
const man = { items: mans.flatMap(m => m.items), segments: Object.assign({}, ...mans.map(m => m.segments)) };
// the poem (STG-34 for «تحفة الأطفال»): keys b<n>, times in the chapter clip of the bayt, words of both hemistichs
const tman = readJson(path.join(SITE, 'data/audio/tuhfa.json')), abyat = readJson(path.join(SITE, 'data/tuhfa/abyat.json')).abyat;
const suras = new Map(); const sura = n => { if (!suras.has(n)) suras.set(n, readJson(path.join(SITE, 'data/quran', String(n).padStart(3, '0') + '.json'))); return suras.get(n); };
const count = key => { const t = key.startsWith('bas') ? sura(+key.slice(3)).basmala : sura(+key.split(':')[0]).ayat[+key.split(':')[1] - 1]; return t.split(' ').filter(x => x && !MARK.test(x)).length; };
const same = (f, v) => fs.existsSync(f) && JSON.stringify(readJson(f)) === JSON.stringify(v);
let bad = 0; const parts = [];
const files = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter(f => f.endsWith('.json')).sort() : [];
for (const f of files) {
  const src = readJson(path.join(SRC, f)); const id = src.id; const poem = id === 'tuhfa';
  const item = poem ? null : man.items.find(it => it.id === 'part:' + id); const seg = poem ? null : man.segments[id];
  if (f !== id + '.json' || (!poem && (!item || !seg))) { fail(`${f}: not a part of the recitation`); bad++; continue; }
  const keys = new Set(poem ? Object.keys(tman.segments).map(b => 'b' + b) : seg.verses.map(v => v[0])); const words = {};
  const durOf = key => (poem ? tman.items.find(it => it.id === `chapter:${tman.segments[key.slice(1)][0] + 1}`).dur : item.dur);
  const countOf = key => (poem ? abyat[key.slice(1)].join(' ').split(' ').filter(Boolean).length : count(key));
  for (const [key, ev] of Object.entries(src.words)) {
    const err = m => { fail(`${f} ${key}: ${m}`); bad++; };
    if (!keys.has(key)) { err('not a verse of this part'); continue; }
    if (!Array.isArray(ev) || ev.length % 2 || !ev.length) { err('not [time, word, …]'); continue; }
    const n = countOf(key), dur = durOf(key), seen = new Set(); let last = -1, fine = true;
    for (let i = 0; i < ev.length; i += 2) {
      const [t, w] = [ev[i], ev[i + 1]];
      if (!(t >= last) || t < 0 || t > dur) { err(`time ${t} goes back or leaves the part`); fine = false; break; }
      if (!Number.isInteger(w) || w < 1 || w > n) { err(`word ${w} of ${n}`); fine = false; break; }
      last = t; seen.add(w);
    }
    if (fine && seen.size !== n) { err(`${seen.size} of ${n} words`); fine = false; }
    if (fine) words[key] = ev;
  }
  const out = { schema: 'recitation-words', version: String(src.version || '2'), id, words };
  const pz = path.join(ROOT, 'data/source/recitation/pauses', f);
  if (fs.existsSync(pz)) {
    const p = readJson(pz).pauses; let last = -1; const dur = poem ? Infinity : item.dur;
    const okp = Array.isArray(p) && p.every(x => Array.isArray(x) && x.length === 2 && x[0] >= last && x[1] > x[0] && x[1] <= dur + 0.5 && ((last = x[1]), true));
    if (okp) out.pauses = p; else { fail(`${f}: pauses not [[start, end], …] in order inside the part`); bad++; }
  }
  const dest = path.join(OUT, f);
  if (check) { if (!same(dest, out)) { fail(`${path.relative(ROOT, dest)} is not what the importer writes (run tools/audio/import-words.mjs)`); bad++; } }
  else { fs.mkdirSync(OUT, { recursive: true }); writeJson(dest, out); }
  parts.push(id);
}
// STG-34a (owner 2026-12-06: «في السايت مش عايز تقدير آلي»): a recitation part is not shipped without measured word
// times — the marked word is never an estimate. Run the word-timings workflow for a new part before it goes out.
for (const it of man.items) { const id = it.id.replace(/^part:/, ''); if (!parts.includes(id)) { fail(`${id}: no measured word times (data/source/recitation/words/${id}.json): the word-timings workflow has not run for it`); bad++; } }
const index = { schema: 'recitation-words-index', version: '1', parts };
if (check) { if (!same(INDEX, index)) { fail('site/data/audio/words.json is not what the importer writes'); bad++; } } else writeJson(INDEX, index);
if (bad) process.exit(1);
ok(`word times: ${parts.length} parts ${check ? 'match the source' : 'written'}`);
