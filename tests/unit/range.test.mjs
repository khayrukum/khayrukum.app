// «مشغّل المدى» logic (TST-70): covered pages / rub's / verses, the clips of a range (also across part files),
// where a range is cut inside the pause, the range's time line and loop wrap, the verse and phrase being heard,
// and the cue → Uthmani word mapping of the import tool. Runs against the shipped Minshawi timings.
// No Quran text is typed here: verse texts come from the Tanzil files in data/source/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as R from '../../site/assets/js/core/range-logic.js';
import { wordCount } from '../../site/assets/js/core/refs.js';
import { scaleIndex, cueWord, tanzilTexts, convert } from '../../tools/audio/recitation.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const rd = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const meta = rd('site/data/quran/meta.json'), col = rd('site/data/audio/minshawi.json');
const idx = R.buildIndex(col);
const near = (a, b, eps = 0.011) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);
const E = k => idx.byKey.get(k);

// verses of An-Nazi'at … An-Nas (parts 60 and 61)
const JUZ30 = meta.suras.filter(s => s.n >= 79).reduce((a, s) => a + s.ayas, 0);
// verses of Al-Fatiha … Al-Anbiya (parts 01–35)
const TO21 = meta.suras.filter(s => s.n <= 21).reduce((a, s) => a + s.ayas, 0);

test('index: 37 parts, every covered verse once; basmala and isti\'adha entries are not verses', () => {
  assert.equal(idx.parts.length, 37);
  // Al-Fatiha … Al-Anbiya without a gap since parts 21–34 (2026-12-06), then An-Nazi'at … An-Nas
  assert.equal(idx.byKey.size, TO21 + JUZ30);
  assert.ok(idx.has(8, 43) && idx.has(8, 44) && idx.has(20, 128) && idx.has(21, 112) && !idx.has(22, 1) && !idx.has(78, 40) && idx.has(79, 1));
  assert.equal(idx.parts[0].entries[0].pre, true);
  assert.equal(idx.parts[5].entries.find(e => e.bas).bas, 3);
});

test('pages: only pages the parts cover completely are offered (RNG-03)', () => {
  const P = R.coveredUnits(meta, idx, 'P');
  assert.deepEqual(P.map(p => p.n), [...Array.from({ length: 331 }, (_, i) => i + 1), ...Array.from({ length: 21 }, (_, i) => 584 + i)]);
  assert.deepEqual([P[0].from, P[0].to], [[1, 1], [1, 7]]);
  assert.deepEqual([P[330].from, P[330].to], [[21, 102], [21, 112]], 'page 331 ends Al-Anbiya, the last covered page of the first run');
  assert.ok(!P.some(p => p.n === 332 || p.n === 583), 'Al-Hajj is not covered; page 583 starts in An-Naba');
  assert.equal(new Set(P.slice(0, 331).map(p => p.run)).size, 1); assert.notEqual(P[330].run, P[331].run, 'a gap starts a new run');
  assert.equal(P.reduce((a, p) => a + p.count, 0), TO21 + JUZ30 - 16, 'An-Nazi\'at 1–16 is on page 583 (the newer print, MSH-02), which starts in An-Naba');
  assert.deepEqual([P[P.length - 1].n, P[P.length - 1].to], [604, [114, 6]], 'the last page ends with An-Nas');
});

test('rub\'s and verses (RNG-03)', () => {
  const Q = R.coveredUnits(meta, idx, 'Q');
  assert.deepEqual(Q.map(q => q.n), [...Array.from({ length: 132 }, (_, i) => i + 1), 234, 235, 236, 237, 238, 239, 240]);
  assert.deepEqual([Q[1].from, Q[1].to], [[2, 26], [2, 43]]);
  assert.deepEqual(Q[29].to, [3, 200], 'rub\' 30 ends with Al Imran');
  const A = R.coveredSuras(meta, idx);
  assert.deepEqual(A.map(s => [s.sura, s.ayas[0].n, s.ayas[s.ayas.length - 1].n]), meta.suras.filter(s => s.n <= 21 || s.n >= 79).map(s => [s.n, 1, s.ayas]));
});

test('«من … إلى» stays ordered and inside one unbroken run (RNG-04)', () => {
  const P = R.coveredUnits(meta, idx, 'P');
  assert.deepEqual(R.linkEnds(P, 5, 2, 'from'), [5, 5], 'from moved past to: to follows');
  assert.deepEqual(R.linkEnds(P, 5, 2, 'to'), [5, 2], '«إلى» chosen before «من» makes a closed loop (RNG-16)');
  assert.deepEqual(R.linkEnds(P, 325, 335, 'from'), [325, 330], 'to is pulled back to the end of the run of «from»');
  assert.deepEqual(R.linkEnds(P, 325, 335, 'to'), [331, 335], 'from is pushed to the start of the run of «to»');
  assert.deepEqual(R.linkEnds(P, 3, 9, 'to'), [3, 9]);
});

test('whole suras, the closed loop and the closing supplication (RNG-15…17, AUD-37)', () => {
  const S = R.coveredWholeSuras(meta, idx);
  assert.deepEqual(S.map(x => x.n), [...Array.from({ length: 21 }, (_, i) => 1 + i), ...Array.from({ length: 36 }, (_, i) => 79 + i)]);
  assert.deepEqual([S[0].from, S[0].to, S[1].to], [[1, 1], [1, 7], [2, 286]]);
  assert.deepEqual([S[0].run, S[20].run, S[21].run, S[S.length - 1].run], [1, 1, 2, 2], 'runs break where a sura is missing');
  // the supplication follows An-Nas in the same part file: it continues the run of the last sura and of page 604
  const X = R.extraUnits(idx, S); const P = R.coveredUnits(meta, idx, 'P');
  assert.deepEqual(X.map(x => [x.n, x.extra.id, x.run]), [['x:dua-khatm', 'dua-khatm', 2]]);
  assert.equal(R.extraUnits(idx, P)[0].run, P[P.length - 1].run);
  assert.notEqual(R.extraUnits(idx, P.slice(0, 5))[0].run, P[4].run, 'not after a list that ends elsewhere');
  const L = [...S, ...X];
  // selections: forward = one stretch; an extra is always its own stretch; b < a goes round the end of the list
  assert.deepEqual(R.selection(L, 0, 2), [[0, 2]]);
  assert.deepEqual(R.selection(L, 55, 57), [[55, 56], [57, 57]]);
  assert.deepEqual(R.selection(L, 56, 0), [[56, 56], [0, 0]], 'a loop passes over the supplication');
  assert.deepEqual(R.selection(L, 57, 0), [[57, 57], [0, 0]], 'unless it starts on it');
  assert.deepEqual([R.selCount(L, 0, 2), R.selCount(L, 56, 0), R.selCount(L, 3, 3), R.selCount(L, 55, 1)], [3, 2, 1, 4]);
  assert.deepEqual(R.selection(L, 19, 22), [[19, 20], [21, 22]], 'never joined across a gap in the coverage');
  // An-Nas → Al-Fatiha without the supplication: the last sura, then the first
  const loop = R.buildRange(meta, idx, S, S.length - 1, 0);
  assert.deepEqual(loop.map(c => [c.part.id, c.first.key, c.last.key]), [['m61', '114:1', '114:6'], ['m01', '1:1', '1:7']]);
  assert.equal(loop[0].entries[0].bas, 114, 'a sura starts with its basmala');
  near(loop[0].end, idx.parts[36].end, 0.01); assert.ok(loop[0].end < 1843.5, 'the recitation stops before the supplication');
  // the supplication on its own, with fine-tune and inside the file
  const [d] = R.buildRange(meta, idx, L, 57, 57);
  assert.deepEqual([d.part.id, d.start, d.end, d.entries.length, d.first.extra], ['m61', 1843.5, 2018.6, 1, true]);
  const [d2] = R.buildRange(meta, idx, L, 57, 57, { [d.startKey]: 2, [d.endKey]: 9 });
  assert.equal(d2.start, 1845.5); assert.ok(d2.end <= idx.parts[36].it.dur);
  assert.equal(R.entryAt(d, 1900), d.first);
  // Al-Baqarah whole: six part files in order, nothing skipped
  assert.deepEqual(R.buildRange(meta, idx, S, 1, 1).map(c => c.part.id), ['m01', 'm02', 'm03a', 'm04', 'm05', 'm06']);
});

test('cut inside the pause: start just before the first sound, end just after the last (owner rule 2026-11-22)', () => {
  // long pause: 2:6 has boundary 121.45 and start 122.99 → h = 1.54
  const a = E('2:6'); assert.deepEqual([a.b, a.s], [121.45, 122.99]);
  near(R.cutStart(a), 122.99 - 0.3);
  near(R.cutEnd(a), 121.45 - 1.54 + 0.3); // pause start + 0.3
  // short pause (h < 0.3): both cuts fall on the boundary itself
  const short = { b: 10, s: 10.2 };
  near(R.cutStart(short), 10); near(R.cutEnd(short), 10);
  for (const p of idx.parts) for (const e of p.entries) { assert.ok(R.cutEnd(e) <= R.cutStart(e) + 1e-9); assert.ok(R.cutStart(e) <= e.s && R.cutStart(e) >= e.b - 1e-9, e.key); }
});

test('clips: one clip inside a part, cut at cutStart / cutEnd; the basmala belongs to verse 1 (RNG-05)', () => {
  const [c, ...rest] = R.buildClips(meta, idx, [2, 6], [2, 16]); // page 3
  assert.equal(rest.length, 0); assert.equal(c.part.id, 'm01');
  near(c.start, R.cutStart(E('2:6'))); near(c.end, R.cutEnd(E('2:17')));
  assert.deepEqual([c.entries[0].key, c.last.key, c.entries.length], ['2:6', '2:16', 11]);
  const [f] = R.buildClips(meta, idx, [1, 1], [1, 7]);
  near(f.start, R.cutStart(E('1:1'))); assert.equal(f.entries[0].key, '1:1', 'the isti\'adha that opens the file is not part of the range');
  near(f.end, R.cutEnd(idx.parts[0].entries.find(e => e.bas === 2)), 0.011);
  const [b] = R.buildClips(meta, idx, [2, 1], [2, 5]);
  assert.equal(b.entries[0].key, 'bas2', 'a range that opens a sura starts with its basmala'); near(b.start, R.cutStart(b.entries[0]));
  const [k] = R.buildClips(meta, idx, [3, 1], [3, 3]); assert.equal(k.part.id, 'm06'); assert.equal(k.entries[0].key, 'bas3');
});

test('consecutive units in one part file are one clip: played through, joined by position not by time (RNG-05)', () => {
  const P = R.coveredUnits(meta, idx, 'P');
  const c = R.buildClips(meta, idx, P[2].from, P[4].to); // pages 3–5
  assert.equal(c.length, 1);
  const one = [P[2], P[3], P[4]].map(u => R.buildClips(meta, idx, u.from, u.to)[0]);
  assert.equal(one[0].endKey.replace('/e', ''), one[1].startKey.replace('/s', ''), 'this unit\'s end boundary is the next unit\'s start boundary');
  near(c[0].start, one[0].start); near(c[0].end, one[2].end);
  assert.equal(R.buildClips(meta, idx, [2, 280], [3, 10]).length, 1, 'across a sura border inside one file (with the basmala inside)');
});

test('a range that crosses part files gives one clip per file; the next file\'s isti\'adha is skipped (RNG-06)', () => {
  const c = R.buildClips(meta, idx, [2, 58], [2, 64]);
  assert.deepEqual(c.map(x => x.part.id), ['m01', 'm02']);
  assert.equal(c[0].end, idx.parts[0].end, 'the first file plays to where its recitation ends (before the closing formula)');
  assert.equal(c[0].endKey, 'm01/end/e');
  near(c[1].start, R.cutStart(E('2:62'))); assert.equal(c[1].entries[0].key, '2:62');
  near(c[1].end, R.cutEnd(E('2:65')));
  const whole = R.buildClips(meta, idx, [1, 1], [5, 53]);
  assert.deepEqual(whole.map(x => x.part.id), ['m01', 'm02', 'm03a', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13']);
  assert.equal(whole.reduce((a, x) => a + x.entries.filter(e => e.sura).length, 0), 7 + 286 + 200 + 176 + 53);
  assert.deepEqual(R.buildClips(meta, idx, [21, 110], [22, 5]), [], 'a verse that is not covered gives no range');
  assert.deepEqual(R.buildClips(meta, idx, [8, 40], [8, 50]).map(x => x.part.id), ['m20', 'm21'], 'Al-Anfal 43–44 are in part 20 (2026-12-06)');
});

test('fine-tune moves the start or the end of a range by whole seconds and never inverts it (RNG-09)', () => {
  const [base] = R.buildClips(meta, idx, [2, 6], [2, 16]);
  const [t] = R.buildClips(meta, idx, [2, 6], [2, 16], { [base.startKey]: -1, [base.endKey]: 2 });
  near(t.start, base.start - 1); near(t.end, base.end + 2);
  assert.notEqual(base.startKey, R.buildClips(meta, idx, [2, 1], [2, 5])[0].endKey, 'the end before 2:6 and the start at 2:6 are tuned apart');
  const [x] = R.buildClips(meta, idx, [2, 6], [2, 6], { [base.startKey]: 500 });
  assert.ok(x.start < x.end);
});

test('time line: position, locate, loop wrap and the clip that follows (RNG-07)', () => {
  const c = R.buildClips(meta, idx, [2, 58], [2, 64]);
  const d0 = R.clipDur(c[0]), d1 = R.clipDur(c[1]), total = R.totalDur(c);
  near(total, d0 + d1, 1e-9);
  near(R.rangePos(c, 0, c[0].start + 5), 5); near(R.rangePos(c, 1, c[1].start + 5), d0 + 5);
  assert.equal(R.rangePos(c, 0, c[0].start - 3), 0); near(R.rangePos(c, 1, c[1].end + 9), total, 1e-9);
  assert.deepEqual(R.locate(c, 5), { i: 0, t: c[0].start + 5 });
  const l = R.locate(c, d0 + 2); assert.equal(l.i, 1); near(l.t, c[1].start + 2, 1e-9);
  const w = R.locate(c, total + 3, true); assert.equal(w.i, 0); near(w.t, c[0].start + 3, 1e-6);
  const back = R.locate(c, -2, true); assert.equal(back.i, 1); near(back.t, c[1].end - 2, 1e-6);
  assert.equal(R.locate(c, total + 3).i, 1, 'without loop the position is clamped to the end');
  assert.deepEqual([R.nextClip(0, 2, false), R.nextClip(1, 2, false), R.nextClip(1, 2, true), R.nextClip(0, 1, true)], [1, -1, 0, 0]);
});

test('the verse being heard follows verses[].start (RNG-08, STG-11)', () => {
  const [c] = R.buildClips(meta, idx, [2, 1], [2, 5]);
  assert.equal(R.entryAt(c, c.start).key, 'bas2');
  assert.equal(R.entryAt(c, E('2:2').s + 0.01).key, '2:2');
  assert.equal(R.entryAt(c, E('2:3').b).key, '2:2', 'in the pause before 2:3 the verse shown is still 2:2');
  assert.equal(R.entryAt(c, E('2:3').s).key, '2:3');
  assert.equal(R.entryAt(c, c.end + 5).key, '2:5');
  const flat = R.flatEntries(R.buildClips(meta, idx, [2, 60], [2, 63]));
  assert.deepEqual(flat.map(x => `${x.i}/${x.e.key}`), ['0/2:60', '0/2:61', '1/2:62', '1/2:63']);
});

test('phrases from cues: spans cover every word once; odd cues are tolerated (STG-12)', () => {
  assert.deepEqual(R.phraseSpans([[10, 1], [14, 7], [20, 13]], 20), { spans: [[1, 6], [7, 12], [13, 20]], times: [10, 14, 20] });
  assert.deepEqual(R.phraseSpans([[10, 3], [14, 3], [15, 2], [20, 99]], 8).spans, [[1, 2], [3, 7], [8, 8]], 'first phrase starts at word 1; cues that do not advance are dropped; past the end is clamped');
  assert.deepEqual(R.phraseSpans([], 5), { spans: [[1, 5]], times: [0] });
  assert.deepEqual([R.phraseAt([10, 14, 20], 9), R.phraseAt([10, 14, 20], 13.95), R.phraseAt([10, 14, 20], 30)], [0, 1, 2]);
  // every verse of the shipped data: spans are a partition of 1…count
  const T = tanzilTexts();
  for (const p of idx.parts) for (const e of p.entries.filter(x => x.sura)) {
    const count = wordCount(T.uthmani(e.sura, e.aya), 'q'); const { spans, times } = R.phraseSpans(p.cues.get(e.key), count);
    assert.equal(spans.length, times.length); assert.equal(spans[0][0], 1); assert.equal(spans[spans.length - 1][1], count, e.key);
    spans.forEach((s, i) => { assert.ok(s[0] <= s[1], e.key); if (i) assert.equal(s[0], spans[i - 1][1] + 1, e.key); });
  }
});

test('cue word: Simple-Clean index → Uthmani word; the same when counts match, aligned or scaled otherwise (AUD-34)', () => {
  assert.deepEqual([scaleIndex(0, 10, 5), scaleIndex(9, 10, 5), scaleIndex(5, 10, 5), scaleIndex(3, 1, 4), scaleIndex(2, 4, 0)], [0, 4, 2, 0, 0]);
  const T = tanzilTexts();
  const sc = (s, a) => T.simple(s, a).split(' ').filter(w => /[ء-ي]/.test(w)).length, uc = (s, a) => wordCount(T.uthmani(s, a), 'q');
  assert.equal(sc(2, 2), uc(2, 2)); // equal counts: identity, 1-based
  assert.deepEqual([0, 3, uc(2, 2) - 1].map(i => cueWord(i, T.uthmani(2, 2), T.simple(2, 2))), [1, 4, uc(2, 2)]);
  assert.equal(cueWord(999, T.uthmani(2, 2), T.simple(2, 2)), uc(2, 2), 'past the end is clamped');
  // 2:21 opens with «يا أيها»: two Simple-Clean words, one Uthmani token (DATA-01)
  assert.equal(sc(2, 21), uc(2, 21) + 1);
  assert.deepEqual([0, 1, 2, sc(2, 21) - 1].map(i => cueWord(i, T.uthmani(2, 21), T.simple(2, 21))), [1, 1, 2, uc(2, 21)]);
  // every cue of the shipped manifest names a word that exists, and the manifest is what the tool writes
  for (const [id, seg] of Object.entries(col.segments)) for (const [, k, w] of seg.cues) { const m = /^(\d+):(\d+)$/.exec(k); if (m) assert.ok(w >= 1 && w <= uc(+m[1], +m[2]), `${id} ${k} word ${w}`); }
  assert.deepEqual(convert({ ...rd(col.source.file), id: 'minshawi' }, T).segments, col.segments);
});

test('DATA-62 (2026-12-08): no sura keeps the basmala inside its first verse — 95 and 97, where Tanzil writes it with the shadda of idgham, included', () => {
  const T = tanzilTexts(), b = T.uthmani(1, 1).split(' ').slice(1).join(' ');
  for (let n = 2; n <= 114; n++) {
    const q = rd(`site/data/quran/${String(n).padStart(3, '0')}.json`);
    assert.equal(q.basmalaPrefixed, n !== 9, 'sura ' + n); assert.ok(!q.ayat[0].includes(b), `${n}:1 still opens with the basmala`);
    assert.equal(q.ayat[0], T.uthmani(n, 1), `${n}:1`);
  }
});

test('the shipped sura files are byte-equal to Tanzil and carry its notice (LIC-01/02, STG-10)', () => {
  const T = tanzilTexts(); const src = rd('site/data/quran/source.json');
  for (const [n, count] of [[1, 7], [3, 200], [4, 176], [20, 135], [21, 112], [79, 46], [112, 4], [114, 6]]) {
    const q = rd(`site/data/quran/${String(n).padStart(3, '0')}.json`);
    assert.equal(q.ayat.length, count); assert.equal(q.notice, src.notice);
    q.ayat.forEach((v, i) => assert.equal(v, T.uthmani(n, i + 1), `${n}:${i + 1}`));
    assert.equal(q.basmala, T.uthmani(1, 1)); assert.equal(q.basmalaPrefixed, n !== 1);
  }
});
