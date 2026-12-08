import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS, ord, at, count, unit, span, verses, unitOf, surasOf } from '../../site/assets/js/core/span-logic.js';

const meta = JSON.parse(readFileSync(new URL('../../site/data/quran/meta.json', import.meta.url), 'utf8'));
const COUNTS = { rub: 240, page: 604, sura: 114, juz: 30 };

test('ord and at round-trip for first and last verse of every sura', () => {
  let total = 0;
  for (const s of meta.suras) {
    for (const a of [1, s.ayas]) assert.deepEqual(at(meta, ord(meta, s.n, a)), [s.n, a]);
    total += s.ayas;
  }
  assert.equal(total, 6236);
  assert.equal(ord(meta, 1, 1), 0);
  assert.equal(ord(meta, 114, 6), 6235);
});

test('counts per kind', () => {
  for (const k of KINDS) assert.equal(count(meta, k), COUNTS[k]);
});

test('units of each kind tile the Quran exactly', () => {
  for (const k of KINDS) {
    assert.deepEqual(unit(meta, k, 1).from, [1, 1]);
    assert.deepEqual(unit(meta, k, COUNTS[k]).to, [114, 6]);
    for (let n = 2; n <= COUNTS[k]; n++) {
      const prev = unit(meta, k, n - 1);
      const cur = unit(meta, k, n);
      assert.equal(ord(meta, ...cur.from), ord(meta, ...prev.to) + 1, `${k} ${n}`);
    }
  }
});

test('specific units and out-of-range cases', () => {
  assert.deepEqual(unit(meta, 'sura', 2), { kind: 'sura', n: 2, from: [2, 1], to: [2, 286] });
  const juz1 = unit(meta, 'juz', 1);
  assert.deepEqual(juz1.from, [1, 1]);
  const r9 = meta.rubs[8];
  assert.equal(ord(meta, ...juz1.to), ord(meta, r9.sura, r9.aya) - 1);
  assert.deepEqual(meta.pages[1], [2, 1]);
  const p1 = unit(meta, 'page', 1);
  assert.deepEqual([p1.from, p1.to], [[1, 1], [1, 7]]);
  assert.equal(unit(meta, 'rub', 0), null);
  assert.equal(unit(meta, 'rub', 241), null);
  assert.equal(unit(meta, 'x', 1), null);
});

test('span orders its ends and covers both units', () => {
  const s = span(meta, 'rub', 2, 1);
  assert.deepEqual(s, span(meta, 'rub', 1, 2));
  assert.deepEqual(s, { from: unit(meta, 'rub', 1).from, to: unit(meta, 'rub', 2).to });
});

test('verses crosses sura boundaries and handles empty and full ranges', () => {
  assert.deepEqual(verses(meta, [1, 6], [2, 2]), [[1, 6], [1, 7], [2, 1], [2, 2]]);
  assert.deepEqual(verses(meta, [2, 5], [2, 3]), []);
  assert.equal(verses(meta, [1, 1], [114, 6]).length, 6236);
});

test('unitOf agrees with unit for first and last verses', () => {
  for (const k of KINDS) {
    for (let n = 1; n <= COUNTS[k]; n++) {
      const u = unit(meta, k, n);
      assert.equal(unitOf(meta, k, ...u.from), n, `${k} ${n} from`);
      assert.equal(unitOf(meta, k, ...u.to), n, `${k} ${n} to`);
    }
  }
});

test('surasOf lists the suras a span touches', () => {
  const j = unit(meta, 'juz', 30);
  const want = Array.from({ length: 37 }, (_, i) => 78 + i);
  assert.deepEqual(surasOf(meta, j.from, j.to), want);
  const r = unit(meta, 'rub', 1);
  assert.deepEqual(surasOf(meta, r.from, r.to), [1, 2]);
});
