// TST-98 (REC-15): the forced-alignment judge of tools/asr/fa-score.mjs — what it marks, how its four numbers are
// counted (a clip that could not be aligned is never left out silently), the page's own second opinion as the base,
// and that its thresholds are never measured on the texts or readers they were chosen with.
import test from 'node:test';
import assert from 'node:assert/strict';
import { faBad, textBad, pageBad, rates, halves, choose, report } from '../../tools/asr/fa-score.mjs';
import { wordsOf } from '../../tools/asr/clips.mjs';
import { KNOWN_TH } from '../../site/assets/js/core/recite.js';

const W = wordsOf('2:2');
// per word [score, frames per letter, gop, gopmin]
const good = [0.6, 5, -0.2, -0.3], squeezed = [0.1, 1, -6, -7], misfit = [0.2, 5, -3, -4], oneLetter = [0.5, 5, -0.4, -3];
const row = (key, kase, k, fa, extra = {}) => ({ model: 'm', key, case: kase, k, expected: W, heard: W.join(' '), fa, ...extra });
const fit = (bad, k) => W.map((_w, i) => (i === k ? bad : good));
const gopAt = (gop, frames = 0, stat = 'gop') => ({ stat, gop, frames });

test('REC-15: a word is wrong when it fits the sound badly, has one letter that does not, or is squeezed', () => {
  const r = fa => ({ expected: fa.map(() => 'x'), fa });
  assert.deepEqual(faBad(r([good, squeezed, misfit, oneLetter]), gopAt(-1)), [false, true, true, false]);
  assert.deepEqual(faBad(r([good, squeezed, misfit, oneLetter]), gopAt(-1, 0, 'gopmin')), [false, true, true, true], 'the worst letter catches one wrong letter');
  assert.deepEqual(faBad(r([good, [0.5, 1, -0.3, -0.3]]), gopAt(-1, 1.5)), [false, true], 'few frames alone is enough');
  assert.equal(faBad({ expected: W, fa: null }, gopAt(-1)), null, 'a clip not aligned cannot be judged');
  assert.equal(faBad({ expected: W, fa: [good] }, gopAt(-1)), null, 'nor one aligned on other words');
});

test('REC-15: the model text is judged by the page\'s own comparison, and «the page» adds its second opinion', () => {
  assert.deepEqual(textBad(row('2:2', 'ok', null, null)), W.map(() => false));
  const heard = W.filter((_w, i) => i !== 3).join(' ');
  const t = textBad(row('2:2', 'del', 3, null, { heard }));
  assert.equal(t[3], true);
  assert.equal(t.filter(Boolean).length, 1);
  const known = p => ({ known: { diac: W.map((_w, i) => (i === 3 ? [0, p] : [0, 0])) } });
  assert.equal(pageBad(row('2:2', 'del', 3, null, { heard, ...known(KNOWN_TH) }))[3], false, 'let off at the page\'s threshold');
  assert.equal(pageBad(row('2:2', 'del', 3, null, { heard, ...known(KNOWN_TH - 0.5) }))[3], true, 'kept below it');
  assert.deepEqual(pageBad(row('2:2', 'del', 3, null, { heard })), t, 'not asked: compare alone');
});

test('REC-15: clean, caught, and clips that could not be aligned', () => {
  const rows = [row('a', 'ok', null, fit(good)), row('b', 'ok', null, fit(misfit, 2)), row('c', 'ok', null, null),
    row('a', 'del', 3, fit(squeezed, 3)), row('a', 'sub', 3, fit(good, 3)), row('b', 'sub', 3, null)];
  const x = rates(rows, r => faBad(r, gopAt(-1)));
  assert.deepEqual(x, { ok: 1 / 3, phone: null, del: 1, sub: 0, skipped: 1 }, 'the correct clip not aligned is not clean; the replaced one is counted apart');
});

test('REC-15: thresholds are chosen on every other text and measured on the rest — by reader when there are several', () => {
  const rows = ['t:1', 't:2', 't:3', 't:4'].flatMap(k => [row(k, 'ok', null, fit(good)), row(k, 'del', 2, fit(squeezed, 2))]);
  const [a, b, by] = halves(rows);
  assert.equal(by, 'text');
  assert.deepEqual([...new Set(a.map(r => r.key))], ['t:1', 't:3']);
  assert.deepEqual([...new Set(b.map(r => r.key))], ['t:2', 't:4']);
  const { th, x } = choose(a, (r, t) => faBad(r, t));
  assert.equal(x.ok, 1); assert.equal(x.del, 1);
  assert.deepEqual(faBad({ expected: ['x', 'y'], fa: [good, squeezed] }, th), [false, true], JSON.stringify(th));
  const out = report(rows);
  assert.match(out, /the same reader on both sides/);
  assert.match(out, /\| m \| model text alone \(compare\) \| — \| 100 % \| — \| 0 % \| — \| 0 \|/);
  assert.match(out, /\| m \| alignment alone \| gop(min)? ≥ [^|]+\| 100 % \| — \| 100 % \| — \| 0 \|/);
  assert.doesNotMatch(out, /the page/, 'no page rows without the second opinion\'s scores');

  const readers = ['r1', 'r2', 'r3'].flatMap(rd => rows.map(r => ({ ...r, reader: rd })));
  const [ra, rb, rby] = halves(readers);
  assert.equal(rby, 'reader');
  assert.deepEqual([...new Set(ra.map(r => r.reader))], ['r1', 'r3']);
  assert.deepEqual([...new Set(rb.map(r => r.reader))], ['r2'], 'a reader is never on both sides');
  assert.match(report(readers), /readers not seen when choosing/);
});

test('REC-15: recorded and derived clips are shown apart, and the page rows when the second opinion was asked', () => {
  const kn = { known: { diac: W.map(() => [0, 0]) } };
  const rows = ['t:1', 't:2', 't:3', 't:4'].flatMap(k => [row(k, 'ok', null, fit(good), { origin: 'recorded', ...kn }), row(k, 'del', 2, fit(squeezed, 2), { origin: 'derived', ...kn })]);
  const out = report(rows);
  assert.match(out, /`origin: recorded`/); assert.match(out, /`origin: derived`/);
  assert.match(out, /the page: model text and second opinion at -1/);
  assert.match(out, /\| m \| page and alignment \|/);
});
