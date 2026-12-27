// TST-147: DATA-70, CNT-07 — the drawings of the makharij: the file, its checker (one broken copy per rule), its words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkMakharij } from '../../tools/lib/makharij.mjs';
import { validate } from '../../site/assets/js/core/schema.js';
import { M } from '../../site/assets/js/core/strings.matn.ar.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const D = json('site/data/jazariyya/makharij.json'), T = json('site/data/jazariyya/abyat.json'), S = json('schemas/poem-makharij.schema.json'), SH = json('site/data/jazariyya/sharh.json');
const broken = f => { const d = structuredClone(D); f(d); return checkMakharij(d, T).join('\n'); };

test('DATA-70: the file holds: its schema, its rules, seventeen makharij, not in the precache', () => {
  assert.deepEqual(validate(S, D), []); assert.deepEqual(checkMakharij(D, T), []);
  assert.equal(D.groups.length, 17, 'bayt 9: seventeen'); assert.equal(D.precache, false);
});

test('DATA-70: each rule finds its fault', () => {
  const g = (d, id) => d.groups.find(x => x.id === id);
  assert.match(broken(d => { d.art += '<script>'; }), /art: only shapes/); assert.match(broken(d => { d.art = d.art.replace('data-e="vl"', ''); }), /art: no part vl/);
  assert.match(broken(d => d.shapes.dent.pop()), /shape dent: 11 points/);
  assert.match(broken(d => { d.shapes.dent[0] = [-3, 5]; }), /shape dent: a point is outside/);
  assert.match(broken(d => { g(d, 'nun').id = 'lam'; }), /group lam is there twice/);
  assert.match(broken(d => { g(d, 'nun').abyat = [20]; }), /nun: a bayt outside/);
  assert.match(broken(d => { g(d, 'nun').src[0][1] = 'https://example.org/1'; }), /not a Shamela page/);
  assert.match(broken(d => { g(d, 'nun').where = 'x1'; }), /group nun/);
  assert.match(broken(d => { g(d, 'nun').where = 'ن '.repeat(60).trim(); }), /longer than 90/);
  assert.match(broken(d => { g(d, 'nun').letters[0].shape = 'none'; }), /no shape none/);
  assert.match(broken(d => { g(d, 'nun').letters[0].ring = [999, 1]; }), /ring is outside/);
  assert.match(broken(d => { delete g(d, 'nun').letters[0].ring; }), /nothing marks/);
  assert.match(broken(d => { g(d, 'lith').letters[2].hams = false; }), /hams is false/);
  assert.match(broken(d => { delete g(d, 'qaf').letters[0].stop; }), /shidda is false/);
  assert.match(broken(d => { d.groups = d.groups.filter(x => x.id !== 'ra'); }), /no letter ر/);
  assert.match(broken(d => { d.groups = d.groups.filter(x => x.id !== 'jawf'); }), /bayt 10 has no makhraj/);
});

test('CNT-07: a makhraj cites pages that the sharh of its own bayt cites, and no caption claims voicing', () => {
  for (const g of D.groups) {
    const own = g.abyat.flatMap(b => SH.abyat[b].src.map(x => x[1]));
    for (const [, u] of g.src) assert.ok(own.includes(u), `${g.id}: ${u}`);
    for (const l of g.letters) assert.doesNotMatch(M.mk.cap({ ...l, where: g.where }), /وتر|يهتز|undefined/);
  }
});
