#!/usr/bin/env node
// Writer of site/data/tuhfa/sharh.json (STG-35) from data/source/tuhfa-sharh.json.
//
//   node tools/import-tuhfa-sharh.mjs [--check]
//
// The explanation of each bayt is ours (owner request 2026-12-04), shown as ours and «not reviewed» until reviewed.
// Its examples are never typed Quran text: each is [verse, the words in plain spelling, what to notice]; the words
// are found in the Tanzil text of that verse (data/source/quran-uthmani.txt, any sura — owner 2026-12-04: the
// example of Yunus 51 had to be shown too) and written as a reference «sura:aya:from-to» with the words cut from
// it (`w`). An example that is not found, or found twice, fails.
// Quran words and words of the poem quoted in the explanation or a note are never typed either (independent review
// 2026-12-05): «[[q:2:62|من]]» or «[[t:56|حي طاهر]]» names the verse or bayt and the words in plain spelling, and is
// replaced by those words as Tanzil or the poem text has them. A quotation «…» whose words are in the poem, or in
// the example's own words, but typed by hand, fails.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, writeJson, sha256, ok, fail } from './lib/util.mjs';
import { tokens, wordIndex } from '../site/assets/js/core/refs.js';

const check = process.argv.includes('--check');
const SRC = path.join(ROOT, 'data/source/tuhfa-sharh.json'), OUT = path.join(SITE, 'data/tuhfa/sharh.json');
const plain = w => w.replace(/[ً-ٰٟۖ-ۭـ]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي');
const raw = fs.readFileSync(SRC); const src = JSON.parse(raw.toString('utf8'));
const abyat = readJson(path.join(SITE, 'data/tuhfa/abyat.json')).abyat;
// the Tanzil text, as tests/lib/tanzil.mjs reads it (the basmala prefixed to verse 1 is not part of it)
const TZ = new Map(); let basm = null;
for (const line of fs.readFileSync(path.join(ROOT, 'data/source/quran-uthmani.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue; const [s, a, ...r] = line.replace(/\r$/, '').split('|'); let t = r.join('|');
  if (s === '1' && a === '1') basm = t; if (a === '1' && s !== '1' && s !== '9' && basm && t.startsWith(basm + ' ')) t = t.slice(basm.length + 1);
  TZ.set(`${s}:${a}`, t);
}
let bad = 0;
const verse = (s, a) => TZ.get(`${s}:${a}`);
// the words `want` (plain spelling) in a text: → the exact words, or null (the first place they occur)
function cut(v, kind, want) {
  const toks = tokens(v), idx = wordIndex(toks, kind), ws = idx.map(i => plain(toks[i])), w = want.split(' ').map(plain);
  for (let i = 0; i + w.length <= ws.length; i++) if (w.every((x, k) => ws[i + k] === x)) return toks.slice(idx[i], idx[i + w.length - 1] + 1).join(' ');
  return null;
}
const poemPlain = Object.values(abyat).flat().map(h => ' ' + h.split(' ').map(plain).join(' ') + ' ').join('');
const baytPlain = b => ' ' + (abyat[b] || []).join(' ').split(' ').map(plain).join(' ') + ' ';
// a quotation of the poem: two words or more found in it, or words of the bayt being explained
function fill(text, where, b) {
  for (const m of text.matchAll(/«([^»[]+)»/g)) { const q = ' ' + m[1].split(' ').map(plain).join(' ') + ' '; if (/[\u064B-\u0652]/.test(m[1]) && (baytPlain(b).includes(q) || (m[1].includes(' ') && poemPlain.includes(q)))) { fail(`${where}: «${m[1]}» is the poem's text typed by hand — use [[t:N|…]]`); bad++; } }
  return text.replace(/\[\[(q|t):([0-9:]+)\|([^\]]+)\]\]/g, (all, k, at, want) => {
    const src = k === 'q' ? verse(...at.split(':').map(Number)) : (abyat[at] || []).join(' ');
    const got = src && cut(src, k === 'q' ? 'q' : 't', want);
    if (!got) { fail(`${where}: ${all} not found`); bad++; return all; }
    return got;
  });
}
const out = { schema: 'tuhfa-sharh', version: src.version, by: src.by, review: src.review, source: { file: 'data/source/tuhfa-sharh.json', sha256: sha256(raw) }, abyat: {} };
for (let b = 1; b <= Object.keys(abyat).length; b++) {
  const e = src.abyat[String(b)]; if (!e?.m) { fail(`bayt ${b}: no explanation`); bad++; continue; }
  const ex = [];
  for (const [at, words, note] of e.ex || []) {
    const [s, a] = at.split(':').map(Number); const v = verse(s, a);
    if (!v) { fail(`bayt ${b}: no verse ${at} in the Tanzil text`); bad++; continue; }
    const toks = tokens(v), idx = wordIndex(toks, 'q'), ws = idx.map(i => plain(toks[i])), want = words.split(' ').map(plain);
    const hits = [];
    for (let i = 0; i + want.length <= ws.length; i++) if (want.every((w, k) => ws[i + k] === w)) hits.push(i);
    if (hits.length !== 1) { fail(`bayt ${b}: «${words}» found ${hits.length} times in ${at}: ${ws.join(' ')}`); bad++; continue; }
    const f = hits[0] + 1, t = hits[0] + want.length;
    const w = toks.slice(idx[hits[0]], idx[hits[0] + want.length - 1] + 1).join(' '); // with any pause sign between the words, as in the Tanzil text
    for (const m of note.matchAll(/«([^»[]+)»/g)) if (/[\u064B-\u0652]/.test(m[1]) && (' ' + ws.join(' ') + ' ').includes(' ' + m[1].split(' ').map(plain).join(' ') + ' ')) { fail(`bayt ${b} ${at}: «${m[1]}» is the verse typed by hand — use [[q:${at}|…]]`); bad++; }
    ex.push({ ref: `${s}:${a}:${f === t ? f : `${f}-${t}`}`, w, note: fill(note, `bayt ${b} ${at}`, b) });
  }
  const m = fill(e.m, `bayt ${b}`, b);
  // CNT-02: where an explanation was checked against a book, its source: [[title (page), https://shamela.ws/…]]
  const srcs = e.src || [];
  if (!srcs.every(x => Array.isArray(x) && x.length === 2 && typeof x[0] === 'string' && /^https:\/\/shamela\.ws\/book\/\d+\/\d+$/.test(x[1]))) { fail(`bayt ${b}: src is not [[title, https://shamela.ws/book/…]]`); bad++; }
  out.abyat[b] = { m, ...(ex.length ? { ex } : {}), ...(srcs.length ? { src: srcs } : {}) };
}
if (check) { const cur = fs.existsSync(OUT) ? readJson(OUT) : null; if (JSON.stringify(cur) !== JSON.stringify(out)) { fail('site/data/tuhfa/sharh.json is not what the importer writes (run tools/import-tuhfa-sharh.mjs)'); bad++; } }
else if (!bad) writeJson(OUT, out);
if (bad) process.exit(1);
ok(`tuhfa sharh: ${Object.keys(out.abyat).length} abyat, ${Object.values(out.abyat).reduce((n, x) => n + (x.ex?.length || 0), 0)} examples ${check ? 'match the source' : 'written'}`);
