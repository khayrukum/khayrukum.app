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

test('MTN-11: the last page never holds one or two abyat alone; no page over its rows; a chapter is not cut from its title; the Tuhfa\'s pages are as they were', () => {
  const rowsOfPage = (P, pg) => pg.reduce((s, r) => s + (r[0] === 't' ? 2 : r[0] === 'b' ? 1 + (P.added?.[r[1]] ? 1 : P.variants?.[r[1]]?.length || 0) : 1), 0);
  for (const id of ['tuhfa', 'jazariyya']) {
    const P = JSON.parse(fs.readFileSync(new URL(`../../site/data/${id}/abyat.json`, import.meta.url), 'utf8')), pp = paginate(P);
    assert.deepEqual(pp.flat().filter(r => r[0] === 'b').map(r => r[1]), Object.keys(P.abyat).map(Number), id + ': every bayt once, in order');
    assert.ok(pp.at(-1).filter(r => r[0] === 'b').length >= 3, id + ': the last page has three abyat or more');
    for (const pg of pp) { assert.ok(rowsOfPage(P, pg) <= ROWS, id + ': a page over its rows'); assert.notEqual(pg.at(-1)[0], 'h', id + ': a title at the foot of a page'); }
  }
  assert.deepEqual(pages.map(pg => pg.filter(r => r[0] === 'b').length), [9, 11, 11, 11, 12, 7], 'the Tuhfa\'s pages');
  // a poem made up for the test: thirteen rows and one bayt more
  const F = { chapters: [{ n: 1, from: 1, to: 11 }], abyat: Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, ['', '']])) }, fp = paginate(F);
  assert.deepEqual(fp.map(pg => pg.filter(r => r[0] === 'b').length), [8, 3]);
});
