// RNG-40 «الترديد»: where the recitation stops, how long the reader is given, and the reader's turn heard by loudness.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stopsOf, nextStop, waitFor, turn, silenceBefore } from '../../site/assets/js/core/echo-logic.js';
import { buildIndex, buildClips } from '../../site/assets/js/core/range-logic.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

const clip = (cues, pauses) => ({
  start: 10, end: 40,
  entries: [{ key: '2:2', s: 10.3 }, { key: '2:3', s: 25 }],
  part: { cues: new Map([['2:2', [[10.3, 1], [17, 6]]], ['2:3', [[25, 1], [31, 4]]]]) },
});

test('stops: at every pause of the reciter inside a verse and at every verse end, in order; not the clip\'s own end', () => {
  const st = stopsOf(clip());
  assert.deepEqual(st.map(x => x.why), ['pause', 'verse', 'pause']);
  // with no measured silence: just before the next phrase's first sound
  assert.deepEqual(st.map(x => +x.at.toFixed(2)), [16.7, 24.7, 30.7]);
  // each stretch starts where the last one stopped
  assert.deepEqual(st.map(x => +x.from.toFixed(2)), [10, 16.7, 24.7]);
});

test('stops: with the measured silences, just after the last sound before the pause', () => {
  const pz = [[15.9, 16.9], [23.8, 24.9], [30.2, 30.95]];
  const st = stopsOf(clip(), pz);
  assert.deepEqual(st.map(x => +x.at.toFixed(2)), [16.02, 23.92, 30.32]);
  // a silence that does not end at the phrase is not taken
  assert.equal(silenceBefore([[12, 13]], 17), null);
  assert.equal(silenceBefore([[16.5, 16.6]], 17), null, 'too short');
});

test('next stop: strictly after where the player is (a stop just left is not taken again)', () => {
  const st = stopsOf(clip());
  assert.equal(nextStop(st, 10).at, st[0].at);
  assert.equal(nextStop(st, st[0].at).at, st[1].at);
  assert.equal(nextStop(st, 35), null);
});

test('the time given: the stretch at the speed heard, × the factor, at least 1.5 s', () => {
  assert.equal(waitFor(10, 16, 1, 1), 6);
  assert.equal(waitFor(10, 16, 1.5, 1), 4);
  assert.equal(waitFor(10, 16, 1, 1.5), 9);
  assert.equal(waitFor(10, 10.5, 1, 1), 1.5);
});

test('the reader\'s turn by loudness: the room first, then speech, then silence → done', () => {
  const t = turn();
  const run = (lv, ms) => { let r; for (let k = 0; k < ms / 50; k++) r = t.feed(lv, 50); return r; };
  assert.equal(run(0.004, 300), 'wait', 'the room');
  assert.equal(run(0.005, 2000), 'wait', 'the room stays the room');
  assert.equal(run(0.05, 1500), 'speaking');
  assert.equal(run(0.03, 400), 'speaking', 'quieter speech is still speech');
  assert.equal(run(0.004, 500), 'speaking', 'a short breath is not the end');
  assert.equal(run(0.004, 400), 'done');
  // a cough is not a recitation
  const u = turn(); for (let k = 0; k < 6; k++) u.feed(0.004, 50);
  for (let k = 0; k < 3; k++) u.feed(0.06, 50);
  for (let k = 0; k < 40; k++) u.feed(0.004, 50);
  assert.equal(u.state, 'speaking');
  for (let k = 0; k < 40; k++) u.feed(0.004, 50);
  assert.notEqual(u.state, 'done', 'less than 0.3 s of sound never ends the turn');
});

test('on the real recitation: al-Baqarah 2:2 stops after «فيه» (the reciter\'s pause), then at the verse end', () => {
  const man = json('site/data/audio/minshawi.json'), meta = json('site/data/quran/meta.json');
  const idx = buildIndex({ ...man, items: man.items });
  const [c] = buildClips(meta, idx, [2, 2], [2, 3]);
  const st = stopsOf(c);
  const cue = idx.parts[c.first.part]?.cues?.get('2:2') || c.part.cues.get('2:2');
  const inner = cue.filter(([, w]) => w > 1).map(([t]) => t);
  assert.ok(inner.length >= 1, 'the reciter pauses inside 2:2');
  assert.ok(st.some(x => x.why === 'pause' && x.at < inner[0] && x.at > inner[0] - 0.5), 'a stop before his phrase «هدى للمتقين»');
  assert.ok(st.some(x => x.why === 'verse'), 'and at the end of 2:2');
});
