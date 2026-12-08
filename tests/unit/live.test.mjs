// REC-08: a recitation heard piece by piece while it goes on (site/assets/js/rec/live.js) and the open comparison.
import test from 'node:test';
import assert from 'node:assert/strict';
import { session, resample, CUT } from '../../site/assets/js/rec/live.js';
import { compare } from '../../site/assets/js/core/recite-check.js';
import { loadTanzil } from '../lib/tanzil.mjs';

const T = loadTanzil(), MARK = /^[ۖ-ۭ]+$/;
const verse = (s, a) => T.verses.get(`${s}:${a}`).split(' ').filter(w => !MARK.test(w));
const plain = w => w.replace(/ٱ/g, 'ا').replace(/[ً-ْٰۖ-ۭـ]/g, '');
const RATE = 48000, B = 4096, tick = () => new Promise(r => setTimeout(r, 20));
// a "voice" (a tone) for `on` seconds, then silence for `off`
const feed = (s, on, off, amp = 0.2) => { for (const [d, a] of [[on, amp], [off, 0.001]]) for (let n = Math.round(d * RATE / B); n > 0; n--) s.push(Float32Array.from({ length: B }, (_, i) => a * Math.sin(i / 7))); };

test('REC-08: the open comparison judges only the words recited so far', () => {
  const w = [...verse(2, 2), ...verse(2, 3), ...verse(2, 4)], n2 = verse(2, 2).length;
  const c = compare(w, verse(2, 2).map(plain).join(' '), true);
  assert.equal(c.done, n2); assert.ok(c.words.slice(0, n2).every(x => x.state === 'ok'));
  assert.equal(compare(w, '', true).done, 0);
  // closed, as before: the rest is missing
  const d = compare(w, verse(2, 2).map(plain).join(' ')); assert.equal(d.done, w.length); assert.equal(d.words[n2].state, 'missing');
  // a word left out inside what was recited is missing at once; the words after the last one heard are not
  const cut = verse(2, 2).filter((_, i) => i !== 1).map(plain).join(' ');
  const e = compare(w, cut, true); assert.equal(e.done, n2); assert.equal(e.words[1].state, 'missing');
});

test('REC-08: the sound is cut at the pauses, each piece is heard while the recitation goes on, the marks come with it', async () => {
  const vs = [verse(2, 2), verse(2, 3), verse(2, 4)], words = vs.flat(), parts = [], heard = [];
  const s = session({ rate: RATE, words, hear: async a => { heard.push(a.length / 16000); return vs[heard.length - 1].map(plain).join(' '); }, onPart: p => parts.push(p.marks) });
  feed(s, 9, 1); await tick();
  assert.equal(parts.length, 1, 'the first verse is marked before the second is recited'); assert.equal(parts[0], 'o'.repeat(vs[0].length));
  feed(s, 10, 1); await tick(); feed(s, 9, 0.2);
  const r = await s.end();
  assert.equal(heard.length, 3); assert.ok(heard.every(d => d >= CUT.min && d <= CUT.max), String(heard));
  assert.equal(parts.at(-1), 'o'.repeat(words.length)); assert.equal(r.text, words.map(plain).join(' ')); assert.equal(r.known, undefined);
});

test('REC-08: a short pause does not cut a short piece; a recitation without pauses is cut at its quietest place; pieces that wait are heard together', async () => {
  let n = 0; const lens = [];
  const s = session({ rate: RATE, words: [], hear: async a => { lens.push(a.length / 16000); n++; await new Promise(r => setTimeout(r, 30)); return ''; } });
  feed(s, 2, 1); feed(s, 2, 1); assert.equal(s.pieces.length, 0, 'under the least length of a piece');
  feed(s, 30, 0); assert.ok(s.pieces.length >= 1 && s.pieces.every(p => p.audio.length <= CUT.max * 16000));
  await s.end(); assert.ok(lens.every(d => d <= CUT.max + 0.01), String(lens));
  // the model is busy: two pieces cut meanwhile wait as one
  const s2 = session({ rate: RATE, words: [], hear: () => new Promise(r => setTimeout(() => r(''), 50)) });
  feed(s2, 9, 1); await new Promise(r => setTimeout(r, 5)); feed(s2, 9, 1); feed(s2, 9, 1);
  assert.equal(s2.pieces.length, 2); assert.ok(Math.abs(s2.pieces[1].audio.length / 16000 - 20) < 1.5); await s2.end();
});

test('REC-08: silence before the recitation is not heard; the second opinion is asked per piece, about its own words', async () => {
  const vs = [verse(2, 2), verse(2, 3)], words = vs.flat(), asked = []; let k = 0;
  // the second verse is heard with its second word replaced
  const texts = [vs[0].map(plain).join(' '), vs[1].map((w, i) => (i === 1 ? 'كلمة' : plain(w))).join(' ')], lens = [];
  const s = session({ rate: RATE, words, hear: async a => { lens.push(a.length / 16000); return texts[k++]; }, known: async (a, w) => { asked.push(w); return w.map(() => [-0.5, -0.2]); } });
  feed(s, 0, 6); feed(s, 9, 1); await tick(); feed(s, 9, 0.3);
  const r = await s.end();
  assert.ok(lens[0] < 10.6, 'the six silent seconds are dropped: ' + lens[0]);
  assert.deepEqual(asked, [vs[1]], 'only the piece with a word marked, with the words it holds');
  assert.equal(r.known.length, words.length); assert.equal(r.known[0], null); assert.deepEqual(r.known[vs[0].length + 1], [-0.5, -0.2]);
});

test('REC-08: a failure of the model reaches the end; a very low recording is heard whole', async () => {
  const s = session({ rate: RATE, words: [], hear: async () => { throw new Error('boom'); } });
  feed(s, 9, 1); await assert.rejects(s.end(), /boom/);
  const got = []; const q = session({ rate: RATE, words: [], hear: async a => { got.push(a.length); return ''; } });
  feed(q, 3, 0, 0.004); await q.end(); assert.equal(got.length, 1);
  assert.equal(resample(new Float32Array(48000), 48000).length, 16000);
});
