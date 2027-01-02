// EX-32 (independent review 2026-12-05: in «رتّب الآيات» 2:68–70 showed three identical cards): in every window the
// cards' opening words differ, so the order can be told from what is shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from '../lib/tanzil.mjs';
import { SPAN, windows, openWords, opening } from '../../site/assets/js/types/order-verses.js';

const q2 = read('site/data/quran/002.json'), T = read('site/data/tuhfa/abyat.json').abyat;
const corpus = { verse: (s, a) => (s === 2 ? q2.ayat[a - 1] : ''), bayt: b => T[b] };
test('EX-32: «رتّب الآيات» never shows two cards that read the same', () => {
  const bad = []; let n = 0;
  for (const [kind, a, z] of [['quran', 1, q2.ayat.length], ['tuhfa', 1, Object.keys(T).length]]) {
    for (let s = a; s <= z - SPAN + 1; s++) { // every window any exam range could make
      const k = openWords(corpus, kind, s); const shown = Array.from({ length: SPAN }, (_, i) => opening(corpus, kind, s + i, k)); n++;
      if (new Set(shown).size < SPAN) bad.push(`${kind} ${s}: ${shown.join(' / ')}`);
    }
  }
  assert.ok(n > 300); assert.deepEqual(bad, []);
  assert.ok(windows(1, 9).length > 0);
});
