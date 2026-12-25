#!/usr/bin/env node
// Writer of site/data/review.json (ADM-02): what the owner is asked to check on «/admin/».
//   node tools/review-list.mjs [--check]
// Verse starts: every verse of a recitation part whose start is less certain (q = fallback | amb | nopause in
// data/source/recitation/*-timings.json), those named in data/source/review/priority.json first.
// Look-alike tips taken from the two books (EX-33) are listed by question id. The sharh of a poem is listed by the page.
// LIC-34: the abyat of a poem's text that the owner checks first (`reviewFirst` of its poem.json — those where a second
// edition has another word, and those added from it): `poems: [{ id, first: [bayt…], notes: { bayt: text } }]`, for the poems that name some.
// EX-43: the tips of a poem's exam written by us and not yet reviewed (an exam file made by tools/import-poem-exam.mjs
// that says `review: "unreviewed"`): `exams: [{ id, tips: [question id…] }]` — they leave the list when the source says "reviewed".
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, readJson, ok, fail } from './lib/util.mjs';
import { poemFiles, listPoems } from './lib/poems.mjs';

const check = process.argv.includes('--check');
const T = readJson(path.join(ROOT, 'data/source/recitation/minshawi-timings.json'));
const pri = new Set(readJson(path.join(ROOT, 'data/source/review/priority.json')).verses.map(([p, k]) => p + '/' + k));
const verses = [];
for (const p of T.parts) {
  const ks = Object.keys(p.verses);
  ks.forEach((k, i) => {
    const v = p.verses[k]; if (!(v.q && v.q !== 'ok') && !pri.has(p.id + '/' + k)) return;
    // [part, key, start, boundary, the key before, why, first?]
    verses.push([p.id, k, v.start, v.boundary, i ? ks[i - 1] : null, v.q || 'ok', pri.has(p.id + '/' + k) ? 1 : 0]);
  });
}
for (const x of pri) if (!verses.some(v => v[0] + '/' + v[1] === x)) { fail(`priority.json: ${x} is not a verse of the timings`); process.exit(1); }
const tips = [];
for (const e of readJson(path.join(SITE, 'data/exams/index.json')).exams) {
  if (!/^baqarah-/.test(e.id) || !fs.existsSync(path.join(SITE, 'data/exams', e.id + '.json'))) continue;
  for (const q of readJson(path.join(SITE, 'data/exams', e.id + '.json')).questions) if (q.type === 'lookalikes' && q.books) tips.push(q.id);
}
const poems = [];
for (const { id } of listPoems()) {
  const first = readJson(poemFiles(id).meta).reviewFirst; if (!first?.length) continue;
  const N = Object.keys(readJson(poemFiles(id).abyat).abyat).length;
  if (first.some(b => !(Number.isInteger(b) && b >= 1 && b <= N))) { fail(`${poemFiles(id).rel.meta}: reviewFirst names a bayt the poem does not have`); process.exit(1); }
  const notes = readJson(poemFiles(id).meta).reviewNotes || {};   // what to look at in some of them, in Arabic, shown beside the bayt
  poems.push({ id, first, notes: Object.fromEntries(first.filter(b => notes[b]).map(b => [b, notes[b]])) });
}
const exams = [];
for (const e of readJson(path.join(SITE, 'data/exams/index.json')).exams) {
  const x = fs.existsSync(path.join(SITE, 'data/exams', e.id + '.json')) ? readJson(path.join(SITE, 'data/exams', e.id + '.json')) : null;
  if (x?.source?.tool !== 'tools/import-poem-exam.mjs' || x.by !== 'ours' || x.review !== 'unreviewed') continue;
  const ids = x.questions.filter(q => q.tip).map(q => q.id); if (ids.length) exams.push({ id: e.id, tips: ids });
}
// OFF-05d: `precache: false` — the owner's list is not a reader's file: left out of the precache, kept once /admin/ has read it
const out = JSON.stringify({ schema: 'review-list', version: 1, precache: false, collection: 'minshawi', verses, tips, poems, exams }) + '\n';
const file = path.join(SITE, 'data/review.json');
if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== out) { fail('site/data/review.json is stale (run node tools/review-list.mjs)'); process.exit(1); } ok('review.json is current'); }
else { fs.writeFileSync(file, out); ok(`site/data/review.json: ${verses.length} verse starts (${verses.filter(v => v[6]).length} first), ${tips.length} tips, ${poems.map(p => `${p.first.length} abyat of ${p.id}`).join(', ') || 'no poem text'} to check first${exams.map(x => `, ${x.tips.length} tips of the exam ${x.id}`).join('')}`); }
