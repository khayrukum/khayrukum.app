// TST-117 (REC-18): what a tajweed-aware CTC model wrote, read from its frames (tools/asr/tajweed-check.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { bestPath, LEAD } from '../../tools/asr/tajweed-check.mjs';
import { wordsOfFrames } from '../../tools/asr/khatma-check.mjs';
import { marked, agree, table } from '../../tools/asr/agree.mjs';
import { realScore } from '../../tools/asr/real-score.mjs';

const symbols = ['ب', 'ا', 'ن'];
/** frames of log-probabilities whose best symbol is the given one (0 = blank) */
const frames = ids => Float32Array.from(ids.flatMap(i => [0, 1, 2, 3].map(j => Math.log(j === i ? 0.7 : 0.1))));

test('TST-117: a symbol held over frames is one symbol; the same symbol after a blank is a second one (a madd is its count)', () => {
  const r = bestPath(frames([0, 1, 1, 0, 2, 0, 2, 2, 0, 3, 0]), 11, 4, symbols, 1);
  assert.equal(r.heard, 'بااـن'.replace('ـ', ''));
  assert.deepEqual(r.probs, [0.7, 0.7, 0.7, 0.7]);
});

test('TST-117: times are of the clip, without the silence put before it, and end with the last sound', () => {
  const secs = 1.2, n = 100, ids = Array(n).fill(0), step = (secs + 2 * LEAD) / n; // 20 ms a frame
  ids[20] = 1; ids[50] = 2; ids[51] = 2;
  const r = bestPath(frames(ids), n, 4, symbols, secs);
  assert.equal(r.times.length, r.heard.length + 1);
  assert.ok(Math.abs(r.times[0] - (20.5 * step - LEAD)) < 1e-3 && Math.abs(r.times[1] - (50.5 * step - LEAD)) < 1e-3);
  assert.ok(Math.abs(r.times[2] - (52 * step - LEAD)) < 1e-3, 'the end of the last sound, not of the clip');
});

test('TST-117: silence gives an empty script, not an error', () => {
  assert.deepEqual(bestPath(frames([0, 0, 0]), 3, 4, symbols, 0.1), { heard: '', probs: [], times: [0] });
});

test('TST-117: word pieces are joined into words, each with the time it starts', () => {
  const vocab = { 0: '▁باب', 1: '▁د', 2: 'ار', 3: '' };
  assert.deepEqual(wordsOfFrames([3, 0, 0, 3, 1, 2, 2, 3], vocab, 3, 0.08), { heard: 'باب دار', times: [0.08, 0.32] });
});

test('TST-117: two judges that must agree — a word is marked only by both; a clip one could not read is left out of the pair', () => {
  const expected = ['باب', 'واسع', 'كرسي', 'نافذة'], none = { clear: [], tajweed: [] }, bad = { clear: ['letter'], tajweed: [] };
  const row = (wav, c, k, o) => ({ wav, case: c, k, expected, ...o });
  const whisper = [row('0', 'ok', null, { heard: 'باب كرسي نافذة' }), row('1', 'del', 1, { heard: 'باب كرسي نافذة' }), row('2', 'ok', null, { heard: expected.join(' ') })];
  const taj = [row('0', 'ok', null, { marks: [none, none, bad, none] }), row('1', 'del', 1, { marks: [none, bad, none, { clear: [], tajweed: ['ikhfa'] }] }), row('2', 'ok', null, { marks: null })];
  assert.deepEqual([...marked(whisper[0])], [1]);
  assert.deepEqual([...marked({ ...whisper[0], known: { diac: [[-1, -0.1], [-6, -0.5], [-1, -0.1], [-1, -0.1]] } })], [], 'the page\'s second opinion (known.js: [lowest, mean] per word) lets it off by the mean');
  assert.deepEqual([...marked({ ...whisper[0], known: { diac: [[-1, -0.1], [-6, -1.2], [-1, -0.1], [-1, -0.1]] } })], [1], 'and keeps it below the page\'s limit');
  assert.deepEqual([...marked({ marks: ['right', 'wrong', 'near', 'missing'] })], [1, 3], 'an engine that marks the words itself');
  assert.equal(marked({ marks: ['right'], unheard: true }), null, 'a clip it never followed is not clean');
  const g = agree(new Map([['w', whisper], ['t', taj]])), at = (n, c) => g.find(x => x.name === n && x.case === c);
  assert.deepEqual([at('w', 'ok').n, at('w', 'ok').clean, at('w', 'del').caught], [2, 1, 1]);
  assert.deepEqual([at('t', 'ok').n, at('t', 'ok').clean, at('t', 'del').clean], [1, 0, 1]);
  assert.deepEqual([at('w + t', 'ok').n, at('w + t', 'ok').clean, at('w + t', 'del').caught], [1, 1, 1]);
  assert.match(table(g), /\| w \+ t \| 2 \| 100 % \| 100 % \| 0\.0 % \|/);
});

test('TST-117: real recordings — a mistake over several words is caught by one of them; a repetition is neither; a clip not followed is left out', () => {
  const expected = ['a', 'b', 'c', 'd', 'e'], ev = (label, words) => ({ label, mistake: label.endsWith('mistake'), words });
  const g = realScore([
    { expected, marks: ['right', 'right', 'missing', 'right', 'wrong'], events: [ev('omission_mistake', [1, 2])] },
    { expected, marks: ['wrong', 'right', 'right', 'right', 'right'], events: [ev('repetition_benign', [0])] },
    { expected, marks: ['right', 'right', 'right', 'right', 'right'], events: [ev('substitution_mistake', [3])] },
    { expected, marks: ['right'], unheard: true, events: [ev('substitution_mistake', [3])] }]);
  assert.deepEqual([g.n, g.unread, g.mistakes, g.caught, g.falseMarks, g.words, g.correct, g.clean], [3, 1, 2, 1, 1, 11, 1, 1]);
  assert.deepEqual([...g.kinds], [['omission_mistake', [1, 1]], ['substitution_mistake', [1, 0]]]);
});
