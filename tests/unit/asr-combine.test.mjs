// TST-103 (REC-17): tools/asr/combine.mjs counts every clip. Heard piece by piece (rec/live.js), the second opinion is
// asked only about words marked wrong or missing, so a clean clip has no `known`; leaving such clips out made the
// «as now» row 0 % clean by construction (asr-bench run 48709471552, the Tuhfa: score.mjs 31 %, combine.mjs 0 %).
import test from 'node:test';
import assert from 'node:assert/strict';
import { combine, table } from '../../tools/asr/combine.mjs';
import { wordsOf } from '../../tools/asr/clips.mjs';

const W = wordsOf('2:2');
const heardAll = W.join(' '), heardNo4 = W.filter((_w, i) => i !== 3).join(' ');
const known = p => ({ diac: W.map((_w, i) => (i === 3 ? [p, p] : [0, 0])) });
const row = (kase, k, heard, kn) => ({ model: 'js/m', case: kase, k, expected: W, heard, ...(kn ? { known: kn } : {}) });

test('REC-17: a clip with no second opinion (nothing was marked) counts, judged by the comparison alone', () => {
  // as live-*.json: two clean clips without `known`, one with a false alarm the second opinion lets off at −1
  const live = [row('ok', null, heardAll), row('ok', null, heardAll), row('ok', null, heardNo4, known(-0.8))];
  const by = combine(live);
  assert.deepEqual(by.get('m|diac|off').ok, { n: 3, clean: 2, caught: 0 }, 'all three clips, two clean as heard');
  assert.deepEqual(by.get('m|diac|-1').ok, { n: 3, clean: 3, caught: 0 }, 'the third let off by the second opinion');
  assert.deepEqual(by.get('m|diac|-0.5').ok, { n: 3, clean: 2, caught: 0 }, 'not at a stricter threshold');
  assert.match(table(by), /\| m \| — \(as now\) \| off \| 67 % \|/);
});

test('REC-17: whole clips are counted as before; a text form a row was not asked about leaves that row out of it', () => {
  const whole = [row('ok', null, heardAll, { diac: W.map(() => [0, 0]), plain: W.map(() => [0, 0]) }),
    row('del', 3, heardNo4, { diac: known(-5).diac, plain: known(-5).diac }),
    row('del', 3, heardNo4, { diac: known(-0.2).diac })]; // no `plain`: out of the plain rows only
  const by = combine(whole);
  assert.deepEqual(by.get('m|diac|-1').del, { n: 2, clean: 2, caught: 1 }, 'caught unless let off');
  assert.deepEqual(by.get('m|plain|-1').del, { n: 1, clean: 1, caught: 1 });
  assert.deepEqual(by.get('m|diac|off').ok, { n: 1, clean: 1, caught: 0 });
});
