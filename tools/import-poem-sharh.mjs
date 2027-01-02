#!/usr/bin/env node
// Writer of site/data/<id>/sharh.json (STG-35; MAT-08) from the poem's sharh source.
//
//   node tools/import-poem-sharh.mjs <id> | --all  [--check] [--root <dir>]
//
// <id>, --all (every poem of site/data/poems.json that has `sharh`), --root: as tools/import-poem.mjs, which must
// have written the poem's abyat.json first.
// The explanation of each bayt is ours (owner request 2026-12-04), shown as ours and «not reviewed» until reviewed.
// Its examples are never typed Quran text: each is [verse, the words in plain spelling, what to notice]; the words
// are found in the Tanzil text of that verse (data/source/quran-uthmani.txt, any sura — owner 2026-12-04: the
// example of Yunus 51 had to be shown too) and written as a reference «sura:aya:from-to» with the words cut from
// it (`w`). An example that is not found, or found twice, fails.
// Quran words and words of a poem quoted in the explanation or a note are never typed either (independent review
// 2026-12-05): «[[q:2:62|من]]», «[[t:56|حي طاهر]]» (the Tuhfa) or «[[m:<poem>:12|…]]» (another poem, DATA-67) names
// the verse or bayt and the words in plain spelling, and is replaced by those words as Tanzil or the poem text has
// them. A quotation «…» whose words are in the poem, or in the example's own words, but typed by hand, fails.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, tryJson, stringify, sha256, ok, fail } from './lib/util.mjs';
import { poemFiles, listPoems, poemArgs } from './lib/poems.mjs';
import { tokens, wordIndex } from '../site/assets/js/core/refs.js';

const { root, check, all, ids } = poemArgs();
const todo = all ? listPoems(root).filter(p => p.sharh).map(p => p.id) : ids;
if (!todo.length && !all) { fail('usage: node tools/import-poem-sharh.mjs <id> | --all [--check] [--root <dir>]'); process.exit(1); }
const plain = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[\u0671\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A');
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
  // an edition's punctuation on a poem's word («بَرْقٍ،») is not part of the word quoted: matched without it, and
  // dropped from the end of what is quoted
  const P = /[\u060C\u061B:]/g, ws2 = kind === 'q' ? ws : ws.map(x => x.replace(P, ''));
  for (let i = 0; i + w.length <= ws2.length; i++) if (w.every((x, k) => ws2[i + k] === x)) { const got = toks.slice(idx[i], idx[i + w.length - 1] + 1).join(' '); return kind === 'q' ? got : got.replace(/[\u060C\u061B:]+$/, ''); }
  return null;
}
// the abyat of a poem as the site has them (a token may quote another poem: «[[t:N|…]]» is the Tuhfa)
const texts = new Map();
const abyatOf = id => { if (!texts.has(id)) { let a = null; try { a = tryJson(poemFiles(id, root).abyat)?.abyat || null; } catch { /* not a poem id */ } texts.set(id, a); } return texts.get(id); };

for (const id of todo) {
  const F = poemFiles(id, root), abyat = abyatOf(id), start = bad;
  if (!abyat) { fail(`${id}: ${F.rel.abyat} is missing (run node tools/import-poem.mjs ${id})`); bad++; continue; }
  if (!fs.existsSync(F.sharh)) { fail(`${id}: ${F.rel.sharh} is missing`); bad++; continue; }
  const raw = fs.readFileSync(F.sharh); const src = JSON.parse(raw.toString('utf8'));
  // how this poem's own text is quoted in its sharh
  const own = n => (F.legacy ? `[[t:${n}|…]]` : `[[m:${id}:${n}|…]]`);
  const poemPlain = Object.values(abyat).flat().map(h => ' ' + h.split(' ').map(plain).join(' ') + ' ').join('');
  const baytPlain = b => ' ' + (abyat[b] || []).join(' ').split(' ').map(plain).join(' ') + ' ';
  // a quotation of the poem: two words or more found in it, or words of the bayt being explained
  function fill(text, where, b) {
    for (const m of text.matchAll(/«([^»[]+)»/g)) { const q = ' ' + m[1].split(' ').map(plain).join(' ') + ' '; if (/[\u064B-\u0652]/.test(m[1]) && (baytPlain(b).includes(q) || (m[1].includes(' ') && poemPlain.includes(q)))) { fail(`${where}: «${m[1]}» is the poem's text typed by hand — use ${own('N')}`); bad++; } }
    return text.replace(/\[\[(q|t|m:[a-z0-9-]+):([0-9:]+)\|([^\]]+)\]\]/g, (all, k, at, want) => {
      const src = k === 'q' ? verse(...at.split(':').map(Number)) : ((abyatOf(k === 't' ? 'tuhfa' : k.slice(2)) || {})[at] || []).join(' ');
      const got = src && cut(src, k === 'q' ? 'q' : 't', want);
      if (!got) { fail(`${where}: ${all} not found`); bad++; return all; }
      return got;
    });
  }
  const out = F.legacy
    // the Tuhfa's file as it has always been written
    ? { schema: 'tuhfa-sharh', version: src.version, by: src.by, review: src.review, source: { file: F.rel.sharh, sha256: sha256(raw) }, abyat: {} }
    : { schema: 'poem-sharh', version: src.version, id, by: src.by, review: src.review, source: { file: F.rel.sharh, sha256: sha256(raw) }, abyat: {} };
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
  const text = stringify(out) + '\n';
  if (check) { if (!fs.existsSync(F.sharhOut) || fs.readFileSync(F.sharhOut, 'utf8') !== text) { fail(`${F.rel.sharhOut} is not what the importer writes (run node tools/import-poem-sharh.mjs ${id})`); bad++; } }
  else if (bad === start) { fs.mkdirSync(path.dirname(F.sharhOut), { recursive: true }); fs.writeFileSync(F.sharhOut, text); }
  if (bad === start) ok(`${id} sharh: ${Object.keys(out.abyat).length} abyat, ${Object.values(out.abyat).reduce((n, x) => n + (x.ex?.length || 0), 0)} examples ${check ? 'match the source' : 'written'}`);
}
if (bad) process.exit(1);
