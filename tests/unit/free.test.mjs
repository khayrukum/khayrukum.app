import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { loadTanzil, ROOT } from '../lib/tanzil.mjs';
import { makeIndex, locate, session, verses, gradeOf, GAP } from '../../site/assets/js/core/free-logic.js';

const find = JSON.parse(readFileSync(join(ROOT, 'site/data/quran/find.json'), 'utf8'));
const idx = makeIndex(find);
const MARK = /^[ۖ-ۭ]+$/u;

// the verse number (index in idx.vs) and first word g of s:a
const vi = (s, a) => idx.vs.findIndex(v => v[0] === s && v[1] === a);
const g0 = (s, a) => idx.vs[vi(s, a)][2];
const n0 = (s, a) => idx.vs[vi(s, a)][3];
/** the index's own words of verses s:a … s2:a2, joined by spaces */
const words = (s, a, s2 = s, a2 = a) => idx.w.slice(g0(s, a), g0(s2, a2) + n0(s2, a2)).join(' ');
const wlist = (s, a) => idx.w.slice(g0(s, a), g0(s, a) + n0(s, a));
/** the marks of verse s:a as a string ('-' where none) */
const mk = (m, s, a) => Array.from({ length: n0(s, a) }, (_, k) => m.get(g0(s, a) + k) || '-').join('');
const ISTIADHA = 'اعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم';

test('FRE-01: find.json holds 114 suras, 6236 verses and as many words as the Tanzil text', () => {
  assert.equal(find.suras.length, 114);
  assert.equal(idx.vs.length, 6236);
  assert.equal(idx.w.length, find.words);
  let n = 0;
  for (const [, v] of loadTanzil().verses) n += v.split(' ').filter(x => x && !MARK.test(x)).length;
  assert.equal(find.words, n);
  assert.equal(idx.w.length, n);
  // verses tile the words
  let g = 0;
  for (const [, , first, len] of idx.vs) { assert.equal(first, g); g += len; }
  assert.equal(g, idx.w.length);
});

test('FRE-01: vOf(g) gives the verse of a word', () => {
  assert.equal(idx.vOf(0), 0);
  assert.deepEqual(idx.vs[idx.vOf(0)].slice(0, 2), [1, 1]);
  for (const [s, a] of [[1, 1], [1, 7], [2, 255], [3, 190], [114, 6]]) {
    const v = vi(s, a);
    assert.equal(idx.vOf(g0(s, a)), v, `first word of ${s}:${a}`);
    assert.equal(idx.vOf(g0(s, a) + n0(s, a) - 1), v, `last word of ${s}:${a}`);
  }
  const last = idx.w.length - 1;
  assert.equal(idx.vOf(last), 6235);
  assert.deepEqual(idx.vs[idx.vOf(last)].slice(0, 2), [114, 6]);
  // every word belongs to the verse whose range holds it
  for (let i = 0; i < idx.vs.length; i++) { const [, , f, n] = idx.vs[i]; assert.equal(idx.vOf(f), i); assert.equal(idx.vOf(f + n - 1), i); }
});

test('FRE-01: tools/gen-find.mjs --check exits 0', () => {
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/gen-find.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('FRE-02: a recitation from 2:255 after isti\'adha and basmala is placed at its first word', () => {
  const s = session(idx);
  const r = s.feed(ISTIADHA + ' ' + words(2, 255));
  assert.ok(r, 'no place found');
  assert.equal(r.at, g0(2, 255));
  assert.equal(s.pos, g0(2, 255) + n0(2, 255));
});

test('FRE-02: the Fatiha from its basmala is placed at word 0', () => {
  const s = session(idx);
  const r = s.feed(words(1, 1, 1, 7));
  assert.ok(r, 'no place found');
  assert.equal(r.at, 0);
  assert.equal(r.from, 0);
});

test('FRE-02: ordinary spelling without the dagger alif is found (55:1-4)', () => {
  assert.ok(words(55, 1, 55, 4).includes('الرحمان'), 'the index spells «الرحمان»');
  const typed = 'الرحمن علم القران خلق الانسان علمه البيان';
  const s = session(idx);
  const r = s.feed(typed);
  assert.ok(r, 'no place found for ' + typed);
  assert.equal(r.at, g0(55, 1));
});

test('FRE-02: a verse that occurs twice word for word gives no place alone; the next piece settles it', () => {
  assert.equal(words(2, 134), words(2, 141), '2:134 and 2:141 are not the same in the index');
  const s = session(idx);
  assert.equal(s.feed(words(2, 134)), null);
  assert.equal(s.pos, -1);
  const r = s.feed(words(2, 142).split(' ').slice(0, 8).join(' '));
  assert.ok(r, 'the next piece did not settle the place');
  assert.equal(r.at, g0(2, 141), 'placed at ' + r.at + ', 2:141 starts at ' + g0(2, 141));
  assert.equal(s.marks.get(g0(2, 141)), 'o');
});

test('FRE-02: four common words alone give no place', () => {
  const s = session(idx);
  assert.equal(s.feed('بسم الله الرحمن الرحيم'), null);
  assert.equal(s.pos, -1);
  assert.equal(locate(idx, ['بسم', 'الله', 'الرحمن', 'الرحيم']), null);
});

test('FRE-02: ~200 verses spread over the Quran: the verse and the next one are placed at the verse\'s first word', () => {
  const failed = []; let tried = 0;
  for (let i = 0; i + 1 < idx.vs.length; i += 31) {
    const [s, a, g, n] = idx.vs[i]; if (n < 8) continue;
    tried++;
    const sess = session(idx);
    const r = sess.feed(words(s, a, ...idx.vs[i + 1].slice(0, 2)));
    if (!r || r.at !== g) failed.push(`${s}:${a}` + (r ? ` -> ${r.at - g} words off` : ' -> null'));
  }
  assert.ok(tried >= 100, 'only ' + tried + ' verses sampled');
  const ok = (tried - failed.length) / tried;
  console.log(`FRE-02 sample: ${tried} verses, ${failed.length} failed (${(100 * ok).toFixed(1)} % placed): ${failed.join(', ')}`);
  assert.ok(ok >= 0.97, `${failed.length} of ${tried} failed: ${failed.join(', ')}`);
});

test('FRE-03: a clean recitation of 2:255-257 in three pieces marks every word o and grades the verses ok', () => {
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  assert.ok(s.feed(words(2, 256)));
  assert.ok(s.feed(words(2, 257)));
  for (const a of [255, 256, 257]) assert.equal(mk(s.marks, 2, a), 'o'.repeat(n0(2, a)), '2:' + a);
  const v = verses(idx, s.marks);
  assert.deepEqual(v.map(x => [x.s, x.a, x.grade]), [[2, 255, 'ok'], [2, 256, 'ok'], [2, 257, 'ok']]);
});

test('FRE-03: a dropped word is m at that word only', () => {
  const k = 10, w = wlist(2, 255); const heard = w.filter((_, i) => i !== k).join(' ');
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + heard));
  const m = mk(s.marks, 2, 255);
  assert.equal(m[k], 'm', `marks: ${m}`);
  assert.equal(m.slice(0, k) + 'o' + m.slice(k + 1), 'o'.repeat(w.length), `marks: ${m}`);
});

test('FRE-03: a replaced word is w (or n) at that word only', () => {
  const k = 10, w = wlist(2, 255); const heard = w.map((x, i) => i === k ? 'كتاب' : x).join(' ');
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + heard));
  const m = mk(s.marks, 2, 255);
  assert.ok(m[k] === 'w' || m[k] === 'n', `word ${k} (${w[k]} -> كتاب) marked ${m[k]}; marks: ${m}`);
  assert.equal(m.slice(0, k) + 'o' + m.slice(k + 1), 'o'.repeat(w.length), `marks: ${m}`);
});

test('FRE-03: a verse recited only in part is not in verses()', () => {
  const w = wlist(2, 255);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + w.slice(0, 20).join(' ')));
  assert.equal(s.pos, g0(2, 255) + 20);
  assert.equal(verses(idx, s.marks).length, 0, 'marks: ' + mk(s.marks, 2, 255));
  assert.equal(mk(s.marks, 2, 255).slice(20), '-'.repeat(w.length - 20));
});

test('FRE-04: a piece repeating the previous verse re-judges it: a word m the first time is o after', () => {
  const k = 10, w = wlist(2, 255);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + w.filter((_, i) => i !== k).join(' ')));
  assert.equal(s.marks.get(g0(2, 255) + k), 'm');
  const r = s.feed(words(2, 255));
  assert.ok(r, 'the repeat gave no result');
  assert.equal(r.at, g0(2, 255));
  assert.equal(mk(s.marks, 2, 255), 'o'.repeat(w.length));
  assert.equal(verses(idx, s.marks)[0].grade, 'ok');
});

test('FRE-04: a piece from far away (67:1-3 after 3:190) moves there and marks nothing between', () => {
  const s = session(idx);
  assert.ok(s.feed(words(3, 190, 3, 191)));
  const before = s.pos;
  const r = s.feed(words(67, 1, 67, 3));
  assert.ok(r, 'no result');
  assert.equal(r.moved, true);
  assert.equal(r.at, g0(67, 1));
  assert.equal(r.from, g0(67, 1));
  assert.ok(s.pos > before);
  const lo = g0(67, 1), hi = g0(67, 3) + n0(67, 3), a = g0(3, 190), b = g0(3, 191) + n0(3, 191);
  for (const g of s.marks.keys()) assert.ok((g >= a && g < b) || (g >= lo && g < hi), 'a mark at word ' + g + ' (verse ' + idx.vs[idx.vOf(g)].slice(0, 2).join(':') + ')');
  assert.equal(mk(s.marks, 67, 1), 'o'.repeat(n0(67, 1)));
});

test('FRE-04: skipping one short verse between two pieces marks the skipped verse m', () => {
  assert.ok(n0(2, 256) < GAP);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  const r = s.feed(words(2, 257));
  assert.ok(r, 'no result');
  assert.equal(mk(s.marks, 2, 256), 'm'.repeat(n0(2, 256)), 'marks of 2:256: ' + mk(s.marks, 2, 256) + '; result ' + JSON.stringify(r));
  assert.equal(mk(s.marks, 2, 257), 'o'.repeat(n0(2, 257)));
  assert.equal(mk(s.marks, 2, 255), 'o'.repeat(n0(2, 255)));
});

test('FRE-04: a gap of more than 50 words marks nothing between', () => {
  const gap = g0(2, 259) - (g0(2, 255) + n0(2, 255));
  assert.ok(gap > GAP && GAP === 50, 'gap ' + gap);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  const r = s.feed(words(2, 259));
  assert.ok(r, 'no result');
  for (const a of [256, 257, 258]) assert.equal(mk(s.marks, 2, a), '-'.repeat(n0(2, a)), `2:${a} marks ${mk(s.marks, 2, a)}; result ${JSON.stringify(r)}`);
  assert.equal(mk(s.marks, 2, 259), 'o'.repeat(n0(2, 259)));
});

test('FRE-05: gradeOf', () => {
  assert.equal(gradeOf('oooooooooo'), 'ok');
  assert.equal(gradeOf('oooonooooo'), 'ok');
  assert.equal(gradeOf('oonooonooo'), 'mid');
  assert.equal(gradeOf('oooowooooo'), 'mid');
  assert.equal(gradeOf('owoowooowo'), 'bad');
  assert.equal(gradeOf('owoomooowo'), 'bad');
});

test('FRE-05: verses() lists whole verses in mushaf order with { s, a, g, marks, grade }', () => {
  const s = session(idx);
  // recite in reverse order of the mushaf: 2:257 first, then 2:255 (far enough to move)
  assert.ok(s.feed(words(2, 257)));
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  const v = verses(idx, s.marks);
  assert.deepEqual(v.map(x => [x.s, x.a]), [[2, 255], [2, 257]]);
  for (const x of v) {
    assert.deepEqual(Object.keys(x).sort(), ['a', 'g', 'grade', 'marks', 's']);
    assert.equal(x.g, g0(x.s, x.a));
    assert.equal(x.marks.length, n0(x.s, x.a));
    assert.equal(x.grade, gradeOf(x.marks));
  }
  // a hand-made marks map
  const m = new Map(); const n = n0(1, 2);
  for (let k = 0; k < n; k++) m.set(g0(1, 2) + k, k === 1 ? 'w' : 'o');
  m.set(g0(1, 1), 'o');
  const v2 = verses(idx, m);
  assert.equal(v2.length, 1);
  assert.deepEqual(v2[0], { s: 1, a: 2, g: g0(1, 2), marks: 'owoo'.slice(0, n), grade: gradeOf('owoo'.slice(0, n)) });
});
