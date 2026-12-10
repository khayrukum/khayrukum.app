// TST-98 (REC-15): the forced-alignment judge of tools/asr/fa-score.mjs — what it marks, how its four numbers are
// counted, and that its thresholds are never measured on the texts they were chosen with.
import test from 'node:test';
import assert from 'node:assert/strict';
import { faBad, textBad, rates, halves, choose, report } from '../../tools/asr/fa-score.mjs';
import { wordsOf } from '../../tools/asr/clips.mjs';

const W = wordsOf('2:2');
const good = [0.6, 5, -0.2], squeezed = [0.1, 1, -6], misfit = [0.2, 5, -3];
const row = (key, kase, k, fa, heard = W.join(' ')) => ({ model: 'm', key, case: kase, k, expected: W, heard, fa });
const fit = (bad, k) => W.map((_w, i) => (i === k ? bad : good));

test('REC-15: a word is wrong when it fits the sound badly or is squeezed into too few frames', () => {
  assert.deepEqual(faBad([good, squeezed, misfit], { gop: -1, frames: 0 }), [false, true, true]);
  assert.deepEqual(faBad([good, [0.5, 1, -0.3]], { gop: -1, frames: 1.5 }), [false, true], 'few frames alone is enough');
  assert.deepEqual(faBad([misfit], { gop: -4, frames: 0 }), [false]);
});

test('REC-15: the model text is judged by the page\'s own comparison', () => {
  assert.deepEqual(textBad(row('2:2', 'ok', null, null)), W.map(() => false));
  const t = textBad(row('2:2', 'del', 3, null, W.filter((_w, i) => i !== 3).join(' ')));
  assert.equal(t[3], true);
  assert.equal(t.filter(Boolean).length, 1);
});

test('REC-15: clean means no word marked on a correct clip; caught means the changed word marked', () => {
  const rows = [row('a', 'ok', null, fit(good)), row('b', 'ok', null, fit(misfit, 2)), row('a', 'del', 3, fit(squeezed, 3)), row('a', 'sub', 3, fit(good, 3))];
  const x = rates(rows, r => faBad(r.fa, { gop: -1, frames: 0 }));
  assert.deepEqual(x, { ok: 0.5, phone: null, del: 1, sub: 0 });
});

test('REC-15: thresholds are chosen on every other text and measured on the rest', () => {
  const rows = ['t:1', 't:2', 't:3', 't:4'].flatMap(k => [row(k, 'ok', null, fit(good)), row(k, 'del', 2, fit(squeezed, 2))]);
  const [a, b] = halves(rows);
  assert.deepEqual([...new Set(a.map(r => r.key))], ['t:1', 't:3']);
  assert.deepEqual([...new Set(b.map(r => r.key))], ['t:2', 't:4']);
  const { th, x } = choose(a, (r, t) => faBad(r.fa, t));
  assert.equal(x.ok, 1); assert.equal(x.del, 1);
  assert.deepEqual(faBad([good, squeezed], th), [false, true], JSON.stringify(th));
  const out = report(rows);
  assert.match(out, /\| m \| model text \(as now\) \| — \| 100 % \| — \| 0 % \| — \|/);
  assert.match(out, /\| m \| alignment alone \| gop ≥ [^|]+\| 100 % \| — \| 100 % \| — \|/);
});
