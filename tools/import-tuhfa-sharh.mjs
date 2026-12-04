#!/usr/bin/env node
// Writer of site/data/tuhfa/sharh.json (STG-35) from data/source/tuhfa-sharh.json.
//
//   node tools/import-tuhfa-sharh.mjs [--check]
//
// The explanation of each bayt is ours (owner request 2026-12-04), shown as ours and «not reviewed» until reviewed.
// Its examples are never typed Quran text: each is [verse, the words in plain spelling, what to notice]; the words
// are found in the Tanzil text of that verse (site/data/quran) and written as a reference «sura:aya:from-to», which
// the page renders from the Tanzil text. An example that is not found, or found twice, fails.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, writeJson, sha256, ok, fail } from './lib/util.mjs';
import { tokens, wordIndex } from '../site/assets/js/core/refs.js';

const check = process.argv.includes('--check');
const SRC = path.join(ROOT, 'data/source/tuhfa-sharh.json'), OUT = path.join(SITE, 'data/tuhfa/sharh.json');
const plain = w => w.replace(/[ً-ٰٟۖ-ۭـ]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي');
const raw = fs.readFileSync(SRC); const src = JSON.parse(raw.toString('utf8'));
const abyat = readJson(path.join(SITE, 'data/tuhfa/abyat.json')).abyat;
const suras = new Map(); const verse = (s, a) => { if (!suras.has(s)) { const f = path.join(SITE, 'data/quran', String(s).padStart(3, '0') + '.json'); suras.set(s, fs.existsSync(f) ? readJson(f) : null); } return suras.get(s)?.ayat[a - 1]; };
let bad = 0;
const out = { schema: 'tuhfa-sharh', version: src.version, by: src.by, review: src.review, source: { file: 'data/source/tuhfa-sharh.json', sha256: sha256(raw) }, abyat: {} };
for (let b = 1; b <= Object.keys(abyat).length; b++) {
  const e = src.abyat[String(b)]; if (!e?.m) { fail(`bayt ${b}: no explanation`); bad++; continue; }
  const ex = [];
  for (const [at, words, note] of e.ex || []) {
    const [s, a] = at.split(':').map(Number); const v = verse(s, a);
    if (!v) { fail(`bayt ${b}: ${at} is not on the site (site/data/quran)`); bad++; continue; }
    const toks = tokens(v), idx = wordIndex(toks, 'q'), ws = idx.map(i => plain(toks[i])), want = words.split(' ').map(plain);
    const hits = [];
    for (let i = 0; i + want.length <= ws.length; i++) if (want.every((w, k) => ws[i + k] === w)) hits.push(i);
    if (hits.length !== 1) { fail(`bayt ${b}: «${words}» found ${hits.length} times in ${at}: ${ws.join(' ')}`); bad++; continue; }
    const f = hits[0] + 1, t = hits[0] + want.length;
    ex.push({ ref: `${s}:${a}:${f === t ? f : `${f}-${t}`}`, note });
  }
  out.abyat[b] = ex.length ? { m: e.m, ex } : { m: e.m };
}
if (check) { const cur = fs.existsSync(OUT) ? readJson(OUT) : null; if (JSON.stringify(cur) !== JSON.stringify(out)) { fail('site/data/tuhfa/sharh.json is not what the importer writes (run tools/import-tuhfa-sharh.mjs)'); bad++; } }
else if (!bad) writeJson(OUT, out);
if (bad) process.exit(1);
ok(`tuhfa sharh: ${Object.keys(out.abyat).length} abyat, ${Object.values(out.abyat).reduce((n, x) => n + (x.ex?.length || 0), 0)} examples ${check ? 'match the source' : 'written'}`);
