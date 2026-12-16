// TST-82: «متن تحفة الأطفال» (MTN): fixed pages of the poem and the one type size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { paginate, pageOfBayt, typeSize, ROWS } from '../../site/assets/js/core/matn-logic.js';

const T = JSON.parse(fs.readFileSync(new URL('../../site/data/tuhfa/abyat.json', import.meta.url), 'utf8'));
const pages = paginate(T);

test('MTN-02: every bayt once and in order, no page over its rows, no chapter title at the foot of a page', () => {
  const abyat = pages.flat().filter(r => r[0] === 'b').map(r => r[1]);
  assert.deepEqual(abyat, Object.keys(T.abyat).map(Number));
  assert.deepEqual(pages.flat().filter(r => r[0] === 'h').map(r => r[1]), T.chapters.map(c => c.n));
  for (const pg of pages) {
    assert.ok(pg.reduce((a, r) => a + (r[0] === 't' ? 2 : 1), 0) <= ROWS);
    assert.notEqual(pg.at(-1)[0], 'h');
  }
  assert.equal(pages.length, 6); assert.ok(pages.at(-1).length >= 5, 'the last page is not a stray bayt');
  assert.equal(pageOfBayt(pages, 1), 1); assert.equal(pageOfBayt(pages, 61), 6); assert.equal(pageOfBayt(pages, 99), 0);
});

test('MTN-04: one size from the ninth longest hemistich; longer ones are the only ones to shrink', () => {
  const ems = Array.from({ length: 122 }, (_, i) => 6 + i / 20);
  const { size, half } = typeSize(ems, 330);
  assert.ok(size > 10 && size <= 26);
  const small = ems.filter(e => e * 1.02 > half).length; assert.ok(small > 0 && small <= 8, 'only the few longest: ' + small);
  assert.equal(typeSize(ems, 5000).size, 26, 'never larger than the cap');
});
