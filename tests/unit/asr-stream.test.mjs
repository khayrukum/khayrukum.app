// TST-150 (REC-26): a recitation followed word by word with a model that hears a whole stretch (tools/asr/stream.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { follower, play, places } from '../../tools/asr/stream.mjs';
import { ends, busyTable, appearing } from '../../tools/asr/delays.mjs';
import { compare } from '../../site/assets/js/core/recite-check.js';

const words = ['باب', 'واسع', 'كرسي', 'نافذة', 'طريق', 'مدرسة', 'سفينة', 'قمر'];
/** A perfect model: the words said, one a second, as far as the sound goes; a word cut by the end is heard cut. */
const said = list => async (a, b) => {
  const H = list.map((w, i) => [w, i]).filter(([w, i]) => w && i >= a - 0.01 && i < b).map(([w, i]) => [i + 1 > b ? w.slice(0, 2) : w, i - a]);
  return { heard: H.map(x => x[0]).join(' '), times: H.map(x => x[1]), end: H.length ? Math.min(b - a, H.at(-1)[1] + 1) : 0 };
};
const run = async (list, opt = {}, load = 0.1, secs = list.length) => { const f = follower(words, opt), r = await play(f, secs, said(list), n => n * load, opt.hop); return { f, r, at: Object.fromEntries(r.marks.map(([w, m, t]) => [w, [m, t]])) }; };

test('TST-150: a recitation without a mistake — every word is marked right, once, in order, soon after it is said', async () => {
  const { f, r, at } = await run(words, { hop: 0.7 });
  assert.deepEqual(f.marks, words.map(() => 'right'));
  assert.deepEqual(r.marks.map(x => x[0]), words.map((_, i) => i));
  for (let i = 0; i < words.length - 1; i++) assert.ok(at[i][1] > i + 1 && at[i][1] < i + 1 + 2.5, `word ${i} at ${at[i][1]}`);
});

test('TST-150: a word half said at the edge of the sound is not judged', () => {
  const f = follower(words);
  assert.deepEqual(f.pass({ heard: 'باب وا', times: [0, 1], end: 1.4 }, 1.4), [[0, 'right', 1.4]]);
  assert.equal(f.marks[1], null);
});

test('TST-150: silence after the last word settles it, before the next one is said', () => {
  const f = follower(words, { quiet: 0.6 });
  f.pass({ heard: 'باب واسع', times: [0, 1], end: 2 }, 2.3); assert.equal(f.marks[1], null);
  f.pass({ heard: 'باب واسع', times: [0, 1], end: 2 }, 2.7); assert.equal(f.marks[1], 'right');
});

test('TST-150: a word left out or changed is marked while the recitation goes on, after two passes agree', async () => {
  // the comparison takes a skipped word for one left out once two words after it fit
  const left = words.filter((_, i) => i !== 2), { f, at } = await run(left, { hop: 0.7 });
  assert.deepEqual(f.marks.map(m => m === 'right'), words.map((_, i) => i !== 2)); // «wrong» or «missing»: a mistake
  assert.ok(at[2][1] < left.length, 'before the end');
  const other = words.map((w, i) => (i === 3 ? 'خبز' : w)), g = await run(other, { hop: 0.7 });
  assert.equal(g.f.marks[3], 'wrong'); assert.equal(g.f.marks.filter(m => m !== 'right').length, 1);
  const once = follower(words, { confirm: 2 });
  once.pass({ heard: 'باب خبز كرسي نافذة', times: [0, 1, 2, 3], end: 4 }, 4); assert.equal(once.marks[1], null, 'one pass is not enough');
  once.pass({ heard: 'باب واسع كرسي نافذة طريق', times: [0, 1, 2, 3, 4], end: 5 }, 5); assert.equal(once.marks[1], null, 'nor one pass the other way');
  once.pass({ heard: 'باب واسع كرسي نافذة طريق', times: [0, 1, 2, 3, 4], end: 5 }, 6); assert.equal(once.marks[1], 'right', 'the model changed its mind');
});

test('TST-150: a word the sound went past without it needs two passes to be right: the model writes from memory', () => {
  const f = follower(words), t = [0, 1, 2, 3, 4, 5], p = (list, now) => f.pass({ heard: list.join(' '), times: t.slice(0, list.length), end: now }, now);
  p(['باب', 'واسع', 'نافذة', 'طر'], 4); assert.equal(f.marks[2], null);
  p(['باب', 'واسع', 'كرسي', 'نافذة', 'طر'], 5); assert.equal(f.marks[2], null, 'heard once, after a pass that went on without it');
  p(['باب', 'واسع', 'نافذة', 'طريق', 'مدرسة', 'سف'], 6); p(['باب', 'واسع', 'نافذة', 'طريق', 'مدرسة', 'سفينة', 'قمر'], 7);
  assert.ok(['wrong', 'missing'].includes(f.marks[2]));
  assert.deepEqual(f.marks.slice(3, 6), ['right', 'right', 'right']);
});

test('TST-150: the words not recited are missing at the end, not before', async () => {
  const { f, at } = await run(words.slice(0, 5));
  assert.deepEqual(f.marks.slice(5), ['missing', 'missing', 'missing']);
  assert.ok(at[5][1] >= 5);
});

test('TST-150: a long recitation is not heard from its beginning each time', async () => {
  const heard = [], f = follower(words, { hop: 1, window: 4, back: 1 }), h = said(words);
  await play(f, words.length, (a, b) => { heard.push(b - a); return h(a, b); }, () => 0.1, 1);
  assert.deepEqual(f.marks, words.map(() => 'right'));
  assert.ok(Math.max(...heard) <= 6 && f.from > 0, String(heard));
});

test('TST-150: a machine too slow for the hop makes fewer passes; nothing is lost, the marks come later', async () => {
  const fast = await run(words, { hop: 0.7 }, 0.05), slow = await run(words, { hop: 0.7 }, 0.5);
  assert.ok(slow.r.passes < fast.r.passes); assert.deepEqual(slow.f.marks, fast.f.marks);
  assert.ok(slow.at[2][1] > fast.at[2][1]);
});

test('TST-150: each word is found among the heard ones, joined or split words too', () => {
  const H = ['باب', 'واسع', 'كر', 'سي', 'نافذةطريق'], c = compare(words, H.join(' '), true);
  assert.deepEqual(places(c.words, H), [0, 1, 2, 4, 4, -1, -1, -1]);
});

test('TST-150: where the words of a changed clip end is reckoned from the clip it was made from', () => {
  const ok = { at: [0, 1, 2, 3], secs: 3 };
  assert.deepEqual(ends({ k: null, secs: 3 }, ok), [1, 2, 3]);
  assert.deepEqual(ends({ case: 'del', k: 1, secs: 2 }, ok), [1, 1, 2]);
  assert.deepEqual(ends({ case: 'sub', k: 1, secs: 3.5 }, ok), [1, 2.5, 3.5]);
  assert.equal(ends({ k: null, secs: 3 }, { secs: 3 }), null);
});

test('TST-150: how busy the machine is — the cost measured, and the share of the time from the start until the last pass is done', async () => {
  const row = (o = {}) => ({ case: 'ok', secs: 10, sound: 40, took: 6, busy: 4, done: 10.5, shown: [], ...o });
  const t = busyTable([row(), row({ secs: 20, sound: 60, took: 4, busy: 6, done: 21 }), row({ case: 'sub', busy: 12, done: 12 })]).split('\n');
  assert.equal(t[2], '| ok | 3.3 s | 0.10 s | 32 % |'); assert.equal(t[3], '| sub | 4.0 s | 0.15 s | 100 % |'); // 100 s heard of 30 recited; 10 s for them; 10 of 31.5 s
  assert.equal(busyTable([{ case: 'ok', secs: 3, shown: [] }]), ''); // the page's Whisper: no passes
  const f = follower(words), r = await play(f, words.length, said(words), n => n); // as slow as the sound itself: one pass after the other
  assert.ok(r.done >= words.length); assert.ok(r.busy <= r.done); assert.equal(r.done, r.marks.at(-1)[2]);
});

test('TST-150: when a mark of the page is first shown, and again only when it changes — a mistake the known text excuses is «near»', () => {
  const s = appearing(0.5);
  s.show('ow', [null, [0, 0.2]], 8); s.show('own', [null, [0, 0.7]], 16); s.show('ownm', [null, [0, 0.7], null, [0, 0.5]], 24); s.show('uo', undefined, 30);
  assert.deepEqual(s.shown, [[0, 'right', 8], [1, 'wrong', 8], [1, 'near', 16], [2, 'near', 16], [3, 'near', 24], [0, 'unheard', 30], [1, 'right', 30]]);
  s.show(['m'], undefined, 31); assert.deepEqual(s.shown.at(-1), [0, 'missing', 31]);
});
