#!/usr/bin/env node
// Puts the written sharh of a poem in its place and imports it (CNT-06) — the one command that swaps the content:
//
//   node tools/set-poem-sharh.mjs <id> <merged.json> --checked <YYYY-MM-DD> [--root <dir>]
//
// <merged.json> is what the writers and checkers hand over: { "abyat": { "1": { m, ex?, src? }, … } }. Not a word of
// it is changed here. It is written to data/source/poems/<id>/sharh.json under the header tools/lib/poems.mjs
// documents (`by: "ours"`, `review: "unreviewed"`) with a note that names the books its `src` links cite — read from
// the entries, so the note cannot name a book that is not cited — and then tools/import-poem-sharh.mjs <id> writes
// the site file (and fails on typed Quran, typed matn, an example not found once, a bad source).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, readJson, stringify, ok, fail } from './lib/util.mjs';
import { poemFiles, poemArgs } from './lib/poems.mjs';

const argv = process.argv.slice(2), ci = argv.indexOf('--checked'), date = ci >= 0 ? argv[ci + 1] : '';
const { root, ids } = poemArgs(argv.filter((a, k) => ci < 0 || (k !== ci && k !== ci + 1)));
const [id, file] = ids;
if (!id || !file || !/^\d{4}-\d\d-\d\d$/.test(date)) { fail('usage: node tools/set-poem-sharh.mjs <id> <merged.json> --checked <YYYY-MM-DD> [--root <dir>]'); process.exit(1); }
const F = poemFiles(id, root);
if (F.legacy) { fail(`${id}: its sharh source keeps its first shape and is edited in ${F.rel.sharh}`); process.exit(1); }
const src = readJson(path.resolve(file)), abyat = src.abyat;
if (!abyat || Object.values(abyat).some(e => !e || typeof e.m !== 'string' || Object.keys(e).some(k => !['m', 'ex', 'src'].includes(k)))) { fail(`${file}: { abyat: { N: { m, ex?, src? } } } is expected`); process.exit(1); }
// the books cited, each once, in the order of first use: the title of a link without its «(ص …)» / «(ج … ص …)»
const books = []; for (const e of Object.values(abyat)) for (const [t] of e.src || []) { const b = t.replace(/ \([^)]*\)$/, ''); if (!books.includes(b)) books.push(b); }
const keys = Object.keys(abyat).sort((a, b) => a - b);
const doc = {
  schema: 'poem-sharh-source', version: '1.0.0', by: 'ours', review: 'unreviewed', checked: date,
  note: `Written for the site (owner 2026-12-25: «نكتبه إحنا») from the pages cited in \`src\` — ${books.map(b => `«${b}»`).join(', ')} — in our own words, not taken from a published sharh; each batch was checked by a second reader against those pages on ${date}. Not yet reviewed by the owner or a teacher: shown as ours and «not reviewed». Examples are [verse, the words in plain spelling, what to notice]; tools/import-poem-sharh.mjs finds the words in the Tanzil text. Put here by tools/set-poem-sharh.mjs — the wording is the writers', not edited by the tool.`,
  abyat: Object.fromEntries(keys.map(k => [k, abyat[k]]))
};
fs.mkdirSync(path.dirname(F.sharh), { recursive: true });
fs.writeFileSync(F.sharh, stringify(doc) + '\n');
ok(`${F.rel.sharh}: ${keys.length} abyat, ${books.length} books cited`);
const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/import-poem-sharh.mjs'), id, '--root', root], { stdio: 'inherit' });
process.exit(r.status ?? 1);
