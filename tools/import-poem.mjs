#!/usr/bin/env node
// Writes site/data/<id>/abyat.json from the poem's source files, byte for byte (MAT-08, DATA-67; LIC-10, DATA-15).
//
//   node tools/import-poem.mjs <id> | --all  [--check] [--root <dir>]
//
// <id>      a poem that has data/source/poems/<id>/poem.json (tools/lib/poems.mjs says where each file is)
// --all     every poem of site/data/poems.json
// --check   write nothing; fail when the file on disk is not, byte for byte, what this tool writes
// --root    a folder laid out like the repository (the tests' fixture poem)
// The text is the edition's reading as matn.json has it; no character of it is changed here.
// DATA-17, LIC-11: the review state has one source — poem.json: `review` ({ N: "pending" | "verified" | a record })
// and `verifiedAgainst` ({ edition, verifier, date } once someone has read the text against the print, else absent).
// The site file is written from them every time; what it said before is not read (only its `version` is kept), so an
// edit of the state in poem.json always reaches the site, and one made in the site file fails `--check`.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { stringify, ok, fail } from './lib/util.mjs';
import { poemFiles, listPoems, poemArgs } from './lib/poems.mjs';

const { root, check, all, ids } = poemArgs();
const todo = all ? listPoems(root).map(p => p.id) : ids;
if (!todo.length) { fail('usage: node tools/import-poem.mjs <id> | --all [--check] [--root <dir>]'); process.exit(1); }
let bad = 0;
const E = m => { fail(m); bad++; };

for (const id of todo) {
  const F = poemFiles(id, root);
  if (!fs.existsSync(F.meta) || !fs.existsSync(F.matn)) { E(`${id}: ${F.rel.meta} or ${F.rel.matn} is missing`); continue; }
  const meta = JSON.parse(fs.readFileSync(F.meta, 'utf8'));
  const raw = fs.readFileSync(F.matn), src = JSON.parse(raw.toString('utf8'));
  const prev = fs.existsSync(F.abyat) ? JSON.parse(fs.readFileSync(F.abyat, 'utf8')) : null;
  const before = bad;
  if (meta.id !== id) E(`${F.rel.meta}: id "${meta.id}" is not "${id}"`);
  for (const k of ['title', 'short', 'author', 'by', 'group']) if (typeof meta[k] !== 'string' || !meta[k]) E(`${F.rel.meta}: ${k} is missing`);
  for (const [k, v] of Object.entries(meta.review || {})) if (!src[k] || !(v === 'pending' || v === 'verified' || (v && typeof v === 'object'))) E(`${F.rel.meta}: review.${k} must be "pending", "verified" or a record, on a bayt of the poem`);
  // the abyat: 1…N, two hemistichs each
  const keys = Object.keys(src).sort((a, b) => a - b), N = keys.length;
  keys.forEach((k, i) => { if (k !== String(i + 1)) E(`${F.rel.matn}: bayt "${k}" where ${i + 1} is expected (the abyat are numbered 1…N)`); });
  for (const k of keys) if (!(Array.isArray(src[k]) && src[k].length === 2 && src[k].every(h => typeof h === 'string' && h.trim()))) E(`${F.rel.matn}: bayt ${k} is not two hemistichs`);
  // DATA-16: the chapters tile 1…N in order (their names are the edition's, defined once in poem.json)
  const chapters = (meta.chapters || []).map(({ n, name, short, from, to }) => ({ n, name, short, from, to }));
  let next = 1;
  chapters.forEach((c, i) => {
    if (c.n !== i + 1 || !c.name || !c.short) E(`${F.rel.meta}: chapter ${i + 1} needs n = ${i + 1}, a name and a short name`);
    if (c.from !== next || !(c.to >= c.from)) E(`${F.rel.meta}: chapter ${c.n} is ${c.from}–${c.to}; it must start at ${next}`);
    next = c.to + 1;
  });
  if (!chapters.length || next !== N + 1) E(`${F.rel.meta}: the chapters end at bayt ${next - 1}, the poem has ${N}`);
  if (bad > before) continue;

  // LIC-34: abyat that are not in the text of the edition followed (`added`: bayt → the id of the edition they come
  // from) and, from variants.json beside the text, the other word of that edition under a bayt (`variants`: bayt →
  // [{ h, at, text, source }]: `at` the word(s) of our text, `text` the other edition's). Both name an edition that poem.json describes (`edition.second`).
  const added = meta.added || {}, VF = F.matn.replace(/matn\.json$/, 'variants.json'), vsrc = !F.legacy && fs.existsSync(VF) ? JSON.parse(fs.readFileSync(VF, 'utf8')).variants : [];
  const known = s => !!s && meta.edition?.second?.id === s;
  for (const [k, s] of Object.entries(added)) if (!src[k] || !known(s)) E(`${F.rel.meta}: added.${k} must be a bayt of the poem and name edition.second.id`);
  const variants = {};
  for (const v of vsrc) {
    if (!src[v.bayt] || added[v.bayt] || ![1, 2].includes(v.h) || typeof v.text !== 'string' || !v.text.trim() || typeof v.at !== 'string' || !v.at.trim() || !known(v.source)) { E(`${F.rel.matn.replace('matn.json', 'variants.json')}: a variant needs a bayt of the edition followed, h 1 or 2, the word it stands for (at), text and the id of edition.second — ${JSON.stringify(v)}`); continue; }
    (variants[v.bayt] ||= []).push({ h: v.h, at: v.at, text: v.text, source: v.source });
  }
  if (bad > before) continue;
  const abyat = {};
  for (const k of keys) abyat[k] = src[k];
  const review = meta.review || {};
  const sha = crypto.createHash('sha256').update(raw).digest('hex'), version = prev?.version || '1.0.0', verifiedAgainst = meta.verifiedAgainst ?? null;
  const doc = F.legacy
    // the Tuhfa's file as it has been since v1 (schema tuhfa-abyat): every byte of it is kept
    ? { schema: 'tuhfa-abyat', version, title: meta.title, author: meta.author, source: { file: F.rel.matn.replace('data/source/', ''), sha256: sha, verifiedAgainst }, chapters, abyat, review }
    : { schema: 'poem-abyat', version, id, title: meta.title, short: meta.short, author: meta.author, by: meta.by,
      source: { file: F.rel.matn.replace('data/source/', ''), sha256: sha, edition: meta.edition ?? null, verifiedAgainst }, chapters, abyat,
      ...(Object.keys(added).length ? { added } : {}), ...(Object.keys(variants).length ? { variants } : {}), review };
  const text = stringify(doc) + '\n';
  const pending = Object.entries(review).filter(([, v]) => v !== 'verified').map(([k]) => k);
  if (check) {
    if (!prev || fs.readFileSync(F.abyat, 'utf8') !== text) { E(`${F.rel.abyat} is not what the importer writes (run node tools/import-poem.mjs ${id})`); continue; }
  } else { fs.mkdirSync(F.abyat.replace(/[^/\\]+$/, ''), { recursive: true }); fs.writeFileSync(F.abyat, text); }
  ok(`${F.rel.abyat}: ${N} abyat in ${chapters.length} chapters ${check ? 'match the source' : 'written'}; under review: ${pending.length === N ? 'every bayt' : pending.join(', ') || 'none'}`);
}
if (bad) process.exit(1);
