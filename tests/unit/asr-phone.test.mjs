// TST-160 (REC-29): what the phone page measures with: the live clock, the clips said one after another, two judges
// together, the delays (tools/asr/stream.mjs, tools/asr/delays.mjs). No model, no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { follower, play, follow, listener } from '../../tools/asr/stream.mjs';
import { summary, pick } from '../../tools/asr/phone.mjs';
import { ends, delays, chain, timed, pair, work } from '../../tools/asr/delays.mjs';

const words = ['باب', 'واسع', 'كرسي', 'نافذة', 'طريق', 'مدرسة', 'سفينة', 'قمر'];
const said = list => async (a, b) => {
  const H = list.map((w, i) => [w, i]).filter(([, i]) => i >= a - 0.01 && i < b).map(([w, i]) => [i + 1 > b ? w.slice(0, 2) : w, i - a]);
  return { heard: H.map(x => x[0]).join(' '), times: H.map(x => x[1]), end: H.length ? Math.min(b - a, H.at(-1)[1] + 1) : 0 };
};
/** A clock that moves only when it is waited on, or while the model hears. */
const clock = (cost, late = 0) => { let t = 0; return { now: () => t, until: async x => { t = Math.max(t, x + late); }, hear: h => async (a, b) => { const r = await h(a, b); t += cost(b - a); return r; } }; };

test('TST-160: followed live, a recitation gives the passes and the marks of the bench\'s clock', async () => {
  for (const load of [0.05, 0.3, 0.9]) for (const list of [words, words.map((w, i) => (i === 3 ? 'خبز' : w))]) {
    const cost = n => n * load, a = follower(words, { hop: 0.7 }), want = await play(a, list.length, said(list), cost, 0.7);
    const c = clock(cost), b = follower(words, { hop: 0.7 }), got = [];
    const passes = await follow(b, { now: c.now, until: c.until, secs: () => list.length, hear: c.hear(said(list)), hop: 0.7, onMarks: (m, t) => got.push(...m.map(([w, x]) => [w, x, t])) });
    const r = l => l.map(([w, m, t]) => [w, m, +t.toFixed(6)]);
    assert.deepEqual(r(got), r(want.marks)); assert.equal(passes.length, want.passes);
    assert.ok(Math.abs(passes.reduce((s, p) => s + p.end - p.start, 0) - want.busy) < 1e-6);
  }
});

test('TST-160: followed live, a timer that comes late loses no sound, and a recitation stopped early ends there', async () => {
  const c = clock(() => 0.1, 0.25), f = follower(words, { hop: 0.7 }), h = said(words);
  const p = await follow(f, { now: c.now, until: c.until, secs: () => words.length, hear: c.hear(h), hop: 0.7 });
  assert.deepEqual(f.marks, words.map(() => 'right')); assert.equal(p.at(-1).to, words.length);
  let secs = Infinity; const d = clock(() => 0.1), g = follower(words, { hop: 0.7 });
  const q = await follow(g, { now: d.now, until: async x => { await d.until(x); if (x > 4) secs = 4.2; }, secs: () => secs, hear: d.hear(h), hop: 0.7 });
  assert.equal(q.at(-1).to, 4.2); assert.ok(!g.marks.includes(null));
});

// khatma writes a word of a letter or two for silence and for noise of any loudness (tried 2027-01-01 with the real model)
const LEADIN = 6, noisy = async (a, b) => { const r = await said(words)(Math.max(0, a - LEADIN), b - LEADIN), o = Math.max(0, LEADIN - a); return a < LEADIN - 1 ? { heard: ('ب ' + r.heard).trim(), times: [0, ...r.times.map(t => t + o)], end: r.heard ? r.end + o : 0.3 } : { ...r, times: r.times.map(t => t + o), end: r.end + o }; };
const listen = async (opt, more = {}) => {
  const c = clock(() => 0.1), f = follower(words, { hop: 0.7, ...opt }), got = [], from = [], h = c.hear(noisy), secs = LEADIN + words.length;
  const passes = await follow(f, { now: c.now, until: c.until, secs: () => secs, hear: (a, b) => { from.push(a); return h(a, b); }, hop: 0.7, onMarks: (m, t) => got.push(...m.map(([w, x]) => [w, x, t])), ...more(c) }); return { f, got, from, passes };
};

test('TST-160: a word the model writes for the noise before a recitation is no mistake of the reader', async () => {
  const bare = await listen({}, () => ({})); assert.equal(bare.got[0][1], 'wrong'); assert.ok(bare.got[0][2] < LEADIN); // the fault, as on the phone
  const held = await listen({ start: 1 }, () => ({})); assert.ok(held.f.marks.every(m => m === 'right' || m === 'near'), String(held.f.marks)); assert.ok(held.got[0][2] > LEADIN);
  // a first word really said wrong is still marked, before the end, once a word after it is heard right
  const list = words.map((w, i) => (i ? w : 'خبز')), c = clock(() => 0.1), f = follower(words, { hop: 0.7, start: 1 }), got = [];
  await follow(f, { now: c.now, until: c.until, secs: () => list.length, hear: c.hear(said(list)), hop: 0.7, onMarks: (m, t) => got.push(...m.map(([w, x]) => [w, x, t])) });
  assert.deepEqual(got[0].slice(0, 2), [0, 'wrong']); assert.ok(got[0][2] < 5); assert.deepEqual(f.marks.slice(1), words.slice(1).map(() => 'right'));
  // nothing of the text said at all: judged at the end
  const g = follower(words, { start: 1 }); assert.deepEqual(g.pass({ heard: 'خبز', times: [0], end: 1 }, 3), []); assert.deepEqual(g.pass({ heard: 'خبز', times: [0], end: 1 }, 4), []); g.pass({ heard: 'خبز', times: [0], end: 1 }, 5, true); assert.ok(!g.marks.includes(null));
});

test('TST-160: nothing is heard before a voice is, and the silence before it is not heard again; with no voice found, the whole at the end', async () => {
  const r = await listen({ start: 1 }, c => ({ voice: () => (c.now() > LEADIN + 0.3 ? LEADIN : null) }));
  assert.deepEqual(r.f.marks, words.map(() => 'right')); assert.ok(r.passes[0].start > LEADIN); assert.equal(r.from[0], LEADIN - 0.3); // CUT.keep
  const q = await listen({ start: 1 }, () => ({ voice: () => null })); assert.equal(q.passes.length, 1); assert.deepEqual([q.passes[0].from, q.passes[0].to], [0, LEADIN + words.length]); assert.ok(!q.f.marks.includes(null));
});

test('TST-160: a voice is a quarter of a second of sound above the page\'s level (CUT), not a click; where it began is kept', () => {
  const tone = (secs, r) => Array.from({ length: Math.round(secs * 16000 / 1365) }, () => new Float32Array(1365).fill(r)), run = (...b) => { const l = listener(16000); b.flat().forEach(x => l.push(x)); return l.at(); };
  assert.equal(run(tone(3, 0.002)), null); assert.equal(run(tone(1, 0.002), tone(0.1, 0.3), tone(1, 0.002)), null);
  const at = run(tone(2, 0.002), tone(1, 0.1)); assert.ok(Math.abs(at - 2) < 0.1, String(at));
  assert.ok(Math.abs(run(tone(1, 0.002), tone(0.1, 0.05), tone(1, 0.002), tone(1, 0.1)) - 2.1) < 0.2); // a click before it does not move it
  assert.equal(run(tone(1, 0.1)), 0);
});

const ok = (key, n, at, secs) => ({ part: 'p', key, case: 'ok', k: null, expected: words.slice(0, n), at, secs });

test('TST-160: clips said one after another — the words, and where each ends, in one recitation', () => {
  const a = ok('1', 3, [0.5, 1, 2, 3], 4), b = ok('2', 2, [0, 1, 2], 3), del = { ...b, case: 'del', k: 0, secs: 2, at: undefined };
  const c = chain([[a, a], [del, b], [b, b]]);
  assert.deepEqual(c.words, [...a.expected, ...b.expected, ...b.expected]); assert.equal(c.secs, 9);
  assert.deepEqual(c.ends, [1, 2, 3, 4, 5, 7, 8]);
  assert.deepEqual(c.verses.map(v => [v.key, v.case, v.from, v.to, v.start, v.bad]), [['1', 'ok', 0, 3, 0, null], ['2', 'del', 3, 5, 4, 3], ['2', 'ok', 5, 7, 6, null]]);
  assert.throws(() => chain([[a, { ...a, at: undefined }]]), /no word times/);
});

test('TST-160: the delays of a recitation — right words, mistakes and verses apart; the last word, which the end settles, is not counted', () => {
  const a = ok('1', 2, [0, 1, 2], 3), b = ok('2', 2, [0, 1, 2], 3), sub = { ...b, case: 'sub', k: 1, at: undefined }, c = chain([[a, a], [sub, b], [a, a]]);
  const r = timed(c, [[0, 'right', 1.5], [1, 'wrong', 4], [2, 'right', 5], [3, 'missing', 9], [3, 'right', 9.5], [4, 'right', 9], [5, 'right', 9]]);
  assert.deepEqual(r.right, [0.5, 1, 2]); // word 1 was said right and marked wrong: a false mark, not a delay
  assert.deepEqual(r.bad, [4]); assert.deepEqual(r.verses, [2, 4]); // the last verse is settled by the end
  assert.deepEqual([r.alarms, r.caught, r.changed, r.unmarked], [1, 1, 1, 0]);
  assert.equal(timed(c, [[0, 'right', 1.5]]).unmarked, 5); assert.deepEqual(timed(c, [[0, 'right', 1.5]]).verses, []);
});

test('TST-160: two judges — a word heard right shows at once, a mistake waits for the second, and only its word makes it one', () => {
  const first = [[0, 'right', 1], [1, 'wrong', 2], [2, 'missing', 3], [3, 'wrong', 4], [4, 'wrong', 5], [5, 'wrong', 20]];
  const second = [[1, 'wrong', 8], [2, 'right', 8], [3, 'unheard', 8], [3, 'wrong', 12], [5, 'right', 8], [5, 'wrong', 15]];
  assert.deepEqual(pair(first, second), [[0, 'right', 1], [1, 'wrong', 8], [2, 'right', 8], [3, 'wrong', 12], [5, 'wrong', 20]]);
});

test('TST-160: the work of the passes — per second of sound, the share of the time it takes, beside another model or not, by the minute', () => {
  const p = [{ from: 0, to: 2, start: 2, end: 3 }, { from: 0, to: 4, start: 4, end: 8 }, { from: 60, to: 62, start: 62, end: 63 }];
  const w = work(p, 70, [[3.5, 9]]);
  assert.equal(w.passes, 3); assert.equal(w.perSecond, 0.75); assert.equal(w.busy, 6 / 70);
  assert.equal(w.alone, 0.5); assert.equal(w.beside, 1); assert.deepEqual(w.minutes, [5 / 6, 0.5]);
  assert.equal(work(p, 70).beside, null);
});

test('TST-160: the bench\'s table of delays — every word of a correct clip but its last; of a changed clip the changed word, when marked', () => {
  const a = { ...ok('1', 3, [0, 1, 2, 3], 3), shown: [[0, 'right', 1.5], [0, 'wrong', 2], [1, 'right', 4], [2, 'right', 3.1]] };
  const d = { ...a, case: 'del', k: 1, secs: 2, at: undefined, shown: [[0, 'right', 9], [1, 'missing', 4]] }, s = { ...a, case: 'sub', k: 1, at: undefined, shown: [[1, 'right', 4]] };
  const t = delays([a, d, s, { ...a, key: 'no times', at: undefined }]).split('\n');
  assert.equal(t[2], '| ok | 1 | 2 | 2.0 s | 2.0 s | 2.0 s |'); // 0.5 and 2.0: a mark corrected later counts once
  assert.equal(t[3], '| del | 1 | 1 | 3.0 s | 3.0 s | 3.0 s |'); assert.equal(t[4], '| sub | 1 | 0 | — | — | — |');
  assert.deepEqual(ends(d, a), [1, 1, 2]);
});

test('TST-160: the report — the delays of the pair, and a run that cannot be used says so', () => {
  const cases = []; for (let i = 5; i <= 11; i++) { const a = { ...ok('t:' + i, 2, [0, 1, 2], 3), wav: i + '.wav' }; cases.push(a, { ...a, case: 'del', k: 1, at: undefined }, { ...a, case: 'sub', k: 1, at: undefined }); }
  assert.deepEqual(pick(cases, [5, 11, 2]).map(([x]) => x.case), ['ok', 'del', 'ok', 'sub', 'ok', 'del', 'ok']);
  const first = Array.from({ length: 14 }, (_, w) => [w, w === 3 || w === 4 ? 'wrong' : 'right', Math.floor(w / 2) * 3 + (w % 2) + 2]), at = t => [[3, 'wrong', t], [4, 'right', t]];
  const r = { kind: 'whisper', set: 'short', secs: 21, hidden: false, models: { khatma: { bytes: 133e6, transfer: 500, start: 2000 } }, heaps: { khatma: 355e6 }, memory: { bytes: 7e8 }, passes: [{ from: 0, to: 2, start: 2, end: 3 }], first, second: at(9), work: [{ kind: 'hear', ok: true, sound: 9, start: 5, end: 8 }] };
  const row = (x, n) => summary(x, cases).find(([k]) => k.startsWith(n))?.[1];
  assert.equal(row(r, 'run'), 'whisper, 1 core(s), short, 21.0 s'); assert.equal(row(r, 'a mistake to its mark'), '5.0 / 5.0 / 5.0'); // cut out at 4, confirmed at 9
  assert.equal(row(r, 'words changed'), '3; 1'); assert.equal(row(r, 'words said right, marked'), 0); // the second judge let word 4 off
  assert.match(row({ ...r, threads: 4 }, 'run'), /4 core/); assert.match(row({ ...r, hidden: true }, 'run'), /NOT VALID/); assert.match(row({ ...r, work: [{ ...r.work[0], start: -1.2 }] }, 'run'), /NOT VALID/); assert.match(row({ ...r, work: [{ ...r.work[0], start: NaN }] }, 'run'), /NOT VALID/);
});
