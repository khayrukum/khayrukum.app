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

// REC-28 (TST-152): three verses in three pieces; `hear` fails on the pieces named
async function lostRun(bad, known) {
  const vs = [verse(2, 2), verse(2, 3), verse(2, 4)], words = known ? vs.flat() : [], parts = []; let k = 0;
  const s = session({ rate: RATE, words, hear: async () => { const i = k++; if (bad.includes(i)) throw new Error('boom ' + i); return vs[i].map(plain).join(' '); }, onPart: p => parts.push(p) });
  for (let i = 0; i < 3; i++) { feed(s, 9, 1); await tick(); }
  return { s, vs, words, parts, calls: () => k };
}
const span = (vs, i) => { const a = vs.slice(0, i).flat().length; return Array.from({ length: vs[i].length }, (_, j) => a + j); };

for (const [name, i] of [['middle', 1], ['first', 0], ['last', 2]]) test(`REC-28: the ${name} piece cannot be heard: its words are lost, never «missing», the others are heard, no sound is kept`, async () => {
  const { s, vs, words, parts, calls } = await lostRun([i], true);
  const r = await s.end();
  assert.equal(calls(), 3, 'every piece was tried'); assert.deepEqual(r.lost, span(vs, i));
  assert.equal(parts.length, 3); assert.equal(parts[i].lost, true); assert.equal(parts[i].text, ''); assert.ok(parts.every(p => !p.marks.includes('m')), parts.map(p => p.marks).join('|'));
  if (i < 2) { const m = parts.at(-1).marks; assert.equal(m.length, words.length); assert.equal(m, words.map((_, k) => (r.lost.includes(k) ? 'u' : 'o')).join('')); }
  assert.equal(r.text, vs.filter((_, j) => j !== i).flat().map(plain).join(' '));
  assert.equal(s.pieces[i].audio, null);
});

test('REC-28: no piece heard: the failure reaches the end; with no known words the lost piece is only said', async () => {
  const all = await lostRun([0, 1, 2], true);
  await assert.rejects(all.s.end(), /boom 0/);
  const free = await lostRun([1], false);
  const r = await free.s.end();
  assert.deepEqual(r.lost, []); assert.equal(free.parts.filter(p => p.lost).length, 1);
  assert.equal(r.text, [free.vs[0], free.vs[2]].flat().map(plain).join(' '));
});

test('REC-28: no second opinion on a lost piece, nor on the piece after it', async () => {
  const vs = [verse(2, 2), verse(2, 3), verse(2, 4)], asked = []; let k = 0;
  const s = session({ rate: RATE, words: vs.flat(), hear: async () => { const i = k++; if (i === 1) throw new Error('boom'); return vs[i].map((w, j) => (j === 1 ? 'كلمة' : plain(w))).join(' '); }, known: async (a, w) => { assert.ok(a); asked.push(w); return w.map(() => [-9, -8]); } });
  for (let i = 0; i < 3; i++) { feed(s, 9, 1); await tick(); }
  await s.end();
  assert.deepEqual(asked, [vs[0]]);
});

test('REC-28: a heard word said again inside the lost words stays where it was heard: nothing heard is «missing»', async () => {
  const w = verse(2, 4), texts = [w.slice(0, 4), null, w.slice(8)]; let k = 0; const parts = [];
  const s = session({ rate: RATE, words: w, hear: async () => { const x = texts[k++]; if (!x) throw new Error('boom'); return x.map(plain).join(' '); }, onPart: p => parts.push(p.marks) });
  for (let i = 0; i < 3; i++) { feed(s, 9, 1); await tick(); }
  const r = await s.end();
  assert.equal(plain(w[3]), plain(w[6]), 'the word is there twice');
  const want = w.map((_, i) => (i >= 4 && i < 8 ? 'u' : 'o')).join('');
  assert.equal(parts.at(-1), want); assert.deepEqual(r.lost, [4, 5, 6, 7]); assert.deepEqual(r.holes, [4]);
  const c = compare(w, r.text, false, false, new Set(r.holes)); assert.equal(c.words[3].state, 'ok'); assert.ok(c.words.every((x, i) => (i >= 4 && i < 8) === (x.state === 'missing')));
});

// Tester, 2026-12-28: the last word before the lost piece is heard as another word; the lost words are still «not heard».
test('REC-28: a word misheard right before a lost piece: the lost words are still «not heard»', async () => {
  const w = [1, 2, 3, 4, 5].flatMap(a => verse(18, a)), texts = [[...w.slice(0, 2).map(plain), 'الله'].join(' '), null, w.slice(18).map(plain).join(' ')]; let k = 0;
  const s = session({ rate: RATE, words: w, hear: async () => { const x = texts[k++]; if (x === null) throw new Error('boom'); return x; } });
  for (let i = 0; i < 3; i++) { feed(s, 9, 1); await tick(); }
  const r = await s.end();
  assert.ok(r.lost.includes(10), `lost: [${r.lost}]`);
});

// REC-28: the cases of the review of 2026-12-28: `texts` as heard piece by piece (null: the piece fails)
async function run(w, texts) {
  let k = 0; const parts = [];
  const s = session({ rate: RATE, words: w, hear: async () => { const x = texts[k++]; if (x === null) throw new Error('boom'); return x; }, onPart: p => parts.push(p.marks) });
  for (let i = 0; i < texts.length; i++) { feed(s, 9, 1); await tick(); }
  const r = await s.end(), c = compare(w, r.text, false, false, new Set(r.holes));
  return { r, parts, marks: c.words.map((x, i) => (r.lost.includes(i) ? 'u' : x.state[0])).join('') };
}
const say = w => w.map(plain).join(' ');
const sura = (s, n) => Array.from({ length: n }, (_, i) => verse(s, i + 1)).flat();

test('REC-28: stopped early after a lost piece: the heard words stay right, the words never recited are «not recited», not «wrong»', async () => {
  const w = sura(18, 2).slice(0, 25); assert.equal(w.length, 25);
  const { marks, parts, r } = await run(w, [say(w.slice(0, 4)), null, say(w.slice(8, 12))]);
  assert.equal(parts.at(-1), 'oooouuuuoooo');
  assert.equal(marks, 'oooouuuuoooo' + 'm'.repeat(13)); assert.deepEqual(r.lost, [4, 5, 6, 7]);
});

test('REC-28: a misheard word beside the lost piece: the whole lost span is «not heard» (18:1-5, 1:1-7)', async () => {
  const w = sura(18, 5), a = await run(w, [say(w.slice(0, 2)) + ' الله', null, say(w.slice(18))]);
  assert.equal(a.marks, 'oo' + 'u'.repeat(16) + 'o'.repeat(w.length - 18));
  const f = sura(1, 7), k = verse(1, 1).length + verse(1, 2).length - 2; // «رب» heard as another word
  const b = await run(f, [say(f.slice(0, k)) + ' اصب', null, say(f.slice(17))]);
  assert.equal(b.marks, 'o'.repeat(k) + 'u'.repeat(17 - k) + 'o'.repeat(f.length - 17));
});

test('REC-28: a word truly skipped after a lost piece is «not recited», the heard words around it keep their marks', async () => {
  const w = sura(2, 5);
  for (const n of [1, 2, 5]) { // heard words between the lost piece and the skipped one
    const at = 12 + n, { marks } = await run(w, [say(w.slice(0, 8)), null, say([...w.slice(12, at), ...w.slice(at + 1)])]);
    // one heard word alone does not end the lost span: it is «not heard» with the word skipped after it
    assert.equal(marks, n === 1 ? 'o'.repeat(8) + 'u'.repeat(6) + 'o'.repeat(w.length - 14) : 'o'.repeat(8) + 'uuuu' + 'o'.repeat(n) + 'm' + 'o'.repeat(w.length - at - 1), `after ${n}`);
  }
});

test('REC-28: repetitive text (sura 109), any middle piece lost and the rest recited: only «right» and «not heard»', async () => {
  const w = sura(109, 6);
  for (let a = 2; a < w.length - 6; a++) for (const len of [3, 6]) {
    const b = a + len, { marks } = await run(w, [say(w.slice(0, a)), null, say(w.slice(b))]);
    assert.match(marks, /^[ou]+$/, `lost ${a}…${b}: ${marks}`);
    assert.equal(marks.split('u').length - 1, len, `lost ${a}…${b}: ${marks}`);
  }
});

test('REC-28: with no lost piece the comparison is exactly what it was (some hundreds of verses of the Tanzil text)', () => {
  const all = [...T.verses.keys()]; let n = 0;
  for (let i = 0; i + 1 < all.length; i += 17) {
    const w = [all[i], all[i + 1]].flatMap(k => verse(...k.split(':').map(Number))), h = w.map(plain);
    // heard whole; a word dropped; a word changed and one said twice; cut short
    for (const x of [h, h.filter((_, j) => j !== 1), h.flatMap((y, j) => (j === 1 ? ['كلمة'] : j === 2 ? [y, y] : [y])), h.slice(0, h.length >> 1)]) {
      for (const open of [false, true]) { n++; assert.deepEqual(compare(w, x.join(' '), open, false, new Set()), compare(w, x.join(' '), open), all[i]); }
    }
  }
  assert.ok(n > 2000, String(n));
});

// REC-28: the span ends before the first two words in a row matched by what was heard after the lost piece
const cutAt = (w, cuts, fail) => cuts.map((a, i) => (fail.includes(i) ? null : say(w.slice(a, cuts[i + 1] ?? w.length))));
const inside = (marks, a, b) => marks.slice(a, b);

test('REC-28: 27:89, two pieces lost and one word of them said again: the lost words are never «wrong» or «not recited»', async () => {
  const w = verse(27, 89), texts = cutAt(w, [0, 3, 5, 7, 8], [1, 2]);
  texts[4] = say([w[7], ...w.slice(8)]);
  const { marks, parts } = await run(w, texts);
  for (const m of [marks, ...parts]) assert.doesNotMatch(inside(m, 3, 7), /[wm]/, m);
  assert.equal(inside(marks, 3, 7), 'uuuu');
});

test('REC-28: 26:10, three pieces lost and the word after them misheard: the lost words are never «not recited»', async () => {
  const w = verse(26, 10), texts = cutAt(w, [0, 1, 2, 7], [0, 1, 2]);
  texts[3] = say([w[1]]); // the word at 7 heard as another one
  const { marks, parts } = await run(w, texts);
  for (const m of [marks, ...parts]) assert.doesNotMatch(inside(m, 0, 7), /[wm]/, m);
});
