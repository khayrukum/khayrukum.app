// next-prompts table: for each verse, how many of its last words occur exactly once in the Quran (see tools/gen-next-prompts.mjs).
// Re-derives the word stream independently, as tests/unit/prompt-unique.test.mjs does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTanzil, read } from '../lib/tanzil.mjs';

const tz = loadTanzil();
const MARK = /^[ۖ-ۭ]+$/u;
const norm = w => w.replace(/[ً-ٰٟۖ-ۭـۥۦ]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ءؤئ]/g, '');
const table = read('site/data/quran/next-prompts.json');
const meta = read('site/data/quran/meta.json');

const stream = [], endIdx = new Map(), startIdx = new Map(); // verse key -> index of its last word / of its sura's first word
let curSura = 0, suraStart = 0;
for (const [key, v] of tz.verses) {
  const s = +key.split(':')[0];
  if (s !== curSura) { curSura = s; suraStart = stream.length; }
  for (const w of v.split(' ')) if (w && !MARK.test(w)) { const n = norm(w); if (n) stream.push(n); }
  endIdx.set(key, stream.length - 1); startIdx.set(key, suraStart);
}
const text = ' ' + stream.join(' ') + ' ';
const count = ws => { const p = ' ' + ws.join(' ') + ' '; let n = 0, i = -1; while ((i = text.indexOf(p, i + 1)) !== -1) n++; return n; };
const lastWords = (key, n) => stream.slice(endIdx.get(key) - n + 1, endIdx.get(key) + 1);
const verses = [];
for (const s of meta.suras) for (let a = 1; a <= s.ayas; a++) verses.push({ s: s.n, a, key: s.n + ':' + a, k: table.k[s.n]?.[a - 1] });

test('table shape: one array per sura, length = verse count, sane values', () => {
  assert.equal(table.min, 3);
  assert.equal(Object.keys(table.k).length, 114);
  for (const s of meta.suras) {
    const arr = table.k[s.n];
    assert.ok(Array.isArray(arr), 'sura ' + s.n);
    assert.equal(arr.length, s.ayas, 'sura ' + s.n);
  }
  for (const v of verses) {
    assert.ok(Number.isInteger(v.k) && v.k >= 0, v.key);
    if (v.k > 0) {
      const fromStart = endIdx.get(v.key) - startIdx.get(v.key) + 1;
      assert.ok(v.k >= 3 || v.k === fromStart, `${v.key}: k=${v.k}, words from sura start ${fromStart}`);
    }
  }
});

test('every non-zero k gives a phrase that occurs once, and k is minimal', () => {
  for (const v of verses.filter(x => x.k > 0)) {
    assert.equal(count(lastWords(v.key, v.k)), 1, v.key + ' not unique');
    if (v.k > 3) assert.ok(count(lastWords(v.key, v.k - 1)) > 1, v.key + ' not minimal');
  }
});

test('k = 0 only where even the whole sura start to verse end is not unique (and for the last verse)', () => {
  let zeros = 0;
  for (const v of verses.filter(x => x.k === 0)) {
    zeros++;
    if (v.key === '114:6') continue;
    const n = endIdx.get(v.key) - startIdx.get(v.key) + 1;
    assert.ok(count(lastWords(v.key, n)) > 1, v.key + ' has a unique prompt but k=0');
  }
  assert.ok(zeros >= 1);
  assert.equal(table.k[114][5], 0);
});

test('no prompt crosses the start of its sura', () => {
  for (const v of verses) assert.ok(v.k <= endIdx.get(v.key) - startIdx.get(v.key) + 1, v.key);
});

test('consistent with the hand-made «next» questions of the Baqarah exams', () => {
  let checked = 0;
  for (let i = 1; i <= 4; i++) {
    for (const q of read(`site/data/exams/baqarah-${i}.json`).questions) {
      if (q.type !== 'next' || q.prompt.length !== 1) continue;
      const m = /^2:(\d+):-(\d+)$/.exec(q.prompt[0].ref);
      if (!m) continue;
      const a = +m[1], n = +m[2], k = table.k[2][a - 1];
      const own = endIdx.get('2:' + a) - (a > 1 ? endIdx.get('2:' + (a - 1)) : startIdx.get('2:1') - 1);
      if (k > own) continue; // the table reaches into earlier verses, not comparable
      checked++;
      assert.ok(k > 0 && k <= n, `${q.id}: table k=${k}, hand-made ${n}`);
    }
  }
  assert.ok(checked > 20, 'questions checked: ' + checked);
});
