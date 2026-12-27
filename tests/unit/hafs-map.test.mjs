// TST-139 (DATA-69): the display mapping for the Complex's Hafs font, over the whole Tanzil file. No page calls it yet.
// Signs are named by code point; verses by reference.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTanzil, TANZIL } from '../lib/tanzil.mjs';
import { toHafs, fromHafs, joinPauses, isMarkToken, isPause, tokens, wordCount, wordIndex } from '../../site/assets/js/core/refs.js';

const tz = loadTanzil();
const verses = [...tz.verses];
const count = (s, re) => (s.match(re) || []).length;
const IQLAB = /[\u064B-\u064D](?=[\u0627\u0649]?[\u06E2\u06ED])/g;

test('a) there and back is the source: every verse, every word alone, and the drawn (joined) verse', () => {
  const bad = [];
  for (const [k, v] of verses) {
    const j = joinPauses(v);
    if (fromHafs(toHafs(v)) !== v || fromHafs(toHafs(j)) !== j || tokens(v).some(w => fromHafs(toHafs(w)) !== w)) bad.push(k);
  }
  assert.deepEqual([verses.length, bad], [6236, []]);
});

test('b) U+06EB stands only at 12:11 and U+06E3 only at 52:37, once each, and each is drawn by its one other code', () => {
  for (const [sign, drawn, ref] of [['\u06EB', '\u06EC', '12:11'], ['\u06E3', '\u06DC', '52:37']]) {
    assert.deepEqual(verses.filter(([, v]) => v.includes(sign)).map(([k]) => k), [ref]);
    const v = tz.verses.get(ref), h = toHafs(v), i = v.indexOf(sign);
    assert.equal(v.lastIndexOf(sign), i, ref + ': once');
    assert.equal(h[i - count(v.slice(0, i), /\u0640\u0670/g)], drawn, ref);
    assert.equal(fromHafs(h), v, ref);
  }
});

test('c) only the tatweel under a dagger alef is dropped (5,924), all else is one for one; the mapping and the joined pause signs commute', () => {
  const bad = verses.filter(([, v]) => toHafs(v).length !== v.length - count(v, /\u0640\u0670/g) || toHafs(joinPauses(v)) !== joinPauses(toHafs(v))).map(([k]) => k);
  assert.deepEqual([bad, verses.reduce((n, [, v]) => n + count(v, /\u0640\u0670/g), 0)], [[], 5924]);
});

test('d) no sign the font draws otherwise is left; U+06E1 is not a sign of the source', () => {
  const left = verses.filter(([, v]) => { const h = toHafs(v); return /[\u06DF\u06EB\u06E3]|\u0640\u0670/.test(h) || count(h, IQLAB) > 0; }).map(([k]) => k);
  assert.deepEqual(left, []);
  assert.deepEqual(verses.filter(([, v]) => v.includes('\u06E1')).map(([k]) => k), []);
});

test('e) words are counted as before: mark tokens, pause signs, word count and word indexes', () => {
  const bad = [];
  for (const [k, v] of verses) {
    const a = tokens(v), b = tokens(toHafs(v));
    const same = a.length === b.length && a.every((t, i) => isMarkToken(t) === isMarkToken(b[i]) && isPause(t) === isPause(b[i]))
      && wordCount(v, 'q') === wordCount(toHafs(v), 'q') && wordIndex(a, 'q').join() === wordIndex(b, 'q').join();
    if (!same) bad.push(k);
  }
  assert.deepEqual(bad, []);
});

test('f) the reach of the mapping, pinned: 6,092 lines of the file change (6,068 verses as the app shows them); tanween before a small meem 339 times in 321 verses', () => {
  // the file writes the basmala before verse 1 of 112 suras; the app shows it apart, and 24 verses change only there
  const lines = fs.readFileSync(TANZIL, 'utf8').split('\n').filter(l => /^\d+\|\d+\|/.test(l)).map(l => l.split('|')[2].replace(/\r$/, ''));
  assert.deepEqual([lines.length, lines.filter(v => toHafs(v) !== v).length, lines.filter(v => fromHafs(toHafs(v)) !== v).length], [6236, 6092, 0]);
  assert.equal(verses.filter(([, v]) => toHafs(v) !== v).length, 6068);
  const iqlab = verses.map(([, v]) => count(v, IQLAB)).filter(n => n);
  assert.deepEqual([iqlab.reduce((a, b) => a + b, 0), iqlab.length], [339, 321]);
});

test('g) the table itself, written again by code point: every verse is drawn exactly so', () => {
  const ONE = { 0x0652: 0x06E1, 0x06DF: 0x0652, 0x06EB: 0x06EC, 0x06E3: 0x06DC }, TANWEEN = { 0x064B: 0x064E, 0x064C: 0x064F, 0x064D: 0x0650 };
  const drawn = v => {
    const c = [...v].map(x => x.codePointAt(0)), out = [];
    c.forEach((x, i) => {
      const next = [0x0627, 0x0649].includes(c[i + 1]) ? c[i + 2] : c[i + 1];
      if (x === 0x0640 && c[i + 1] === 0x0670) return;
      out.push(ONE[x] || (TANWEEN[x] && [0x06E2, 0x06ED].includes(next) ? TANWEEN[x] : x));
    });
    return String.fromCodePoint(...out);
  };
  assert.deepEqual(verses.filter(([, v]) => toHafs(v) !== drawn(v)).map(([k]) => k), []);
});
