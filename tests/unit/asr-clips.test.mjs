// TST-97 (REC-14): recordings from outside for tools/asr/bench.py --clips — the text of every clip comes from the
// site's own files by reference (never typed), the folder's clips.json is checked before any audio is read, and
// readers are numbers, never names (also in the file names).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { wordsOf, readClips, siteCorpus } from '../../tools/asr/clips.mjs';
import { tokens, isMarkToken } from '../../site/assets/js/core/refs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sura2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/002.json'), 'utf8')).ayat;
const abyat = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/tuhfa/abyat.json'), 'utf8')).abyat;
const qWords = v => tokens(v).filter(t => !isMarkToken(t));

function folder(items, files = items.map(i => i.file)) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'clips-'));
  for (const f of files) fs.writeFileSync(path.join(d, f), '');
  fs.writeFileSync(path.join(d, 'clips.json'), JSON.stringify({ schema: 'asr-clips', version: '1', set: 'test-set', items }));
  return d;
}

test('REC-14: a verse by reference gives its words as the site counts them — pause marks are not words', () => {
  const w = wordsOf('2:2');
  assert.equal(w.length, 7);
  assert.deepEqual(w, qWords(sura2[1]));
  assert.ok(tokens(sura2[1]).some(isMarkToken) && !w.some(isMarkToken), 'the pause mark of 2:2 is left out');
  assert.deepEqual(wordsOf('2:1-2'), [...qWords(sura2[0]), ...qWords(sura2[1])], 'a verse range is its verses in order');
  assert.deepEqual(wordsOf('2:255:3-9'), qWords(sura2[254]).slice(2, 9), 'words 3 to 9');
});

test('REC-14: a bayt by reference gives both hemistichs in order; a hemistich alone gives its own', () => {
  assert.deepEqual(wordsOf('t:1'), [...tokens(abyat['1'][0]), ...tokens(abyat['1'][1])]);
  assert.equal(wordsOf('t:1').length, 8);
  assert.deepEqual(wordsOf('t:1:2'), tokens(abyat['1'][1]));
});

test('REC-14: a good folder gives every clip its expected words; a mistake\'s word (1-based, inside the reference) becomes k (0-based)', () => {
  const d = folder([
    { file: 'r1-a.wav', reader: 'r1', ref: '2:2', case: 'ok' },
    { file: 'r1-b.mp3', reader: 'r1', ref: 't:12', case: 'ok' },
    { file: 'r22-c.wav', reader: 'r22', ref: '2:2', case: 'del', word: 4 },
    { file: 'r22-d.m4a', reader: 'r22', ref: '2:3', case: 'sub', word: 1 },
    { file: 'r22-e.flac', reader: 'r22', ref: '2:255:3-9', case: 'del', word: 1 }
  ]);
  const m = readClips(d);
  assert.equal(m.set, 'test-set');
  assert.equal(m.items.length, 5);
  assert.deepEqual(m.items[0], { file: 'r1-a.wav', reader: 'r1', ref: '2:2', case: 'ok', k: null, expected: qWords(sura2[1]) });
  assert.equal(m.items[2].k, 3);
  assert.equal(m.items[2].expected[3], qWords(sura2[1])[3], 'k points at the fourth word of 2:2');
  assert.equal(m.items[3].k, 0);
  assert.equal(m.items[4].expected[m.items[4].k], qWords(sura2[254])[2], 'word 1 of «2:255:3-9» is the verse\'s third word');
});

test('REC-14: every problem of clips.json is reported at once, before any audio is read', () => {
  const d = folder([
    { file: 'r1-a.wav', reader: 'r1', ref: '2:300', case: 'ok' },
    { file: 'r1-b.wav', reader: 'r1', ref: '2:2', case: 'del' },
    { file: 'r1-c.wav', reader: 'r1', ref: '2:2', case: 'ok', word: 2 },
    { file: 'r1-e.wav', reader: 'r1', ref: '2:2', case: 'sub', word: 8 },
    { file: 'r1-e.wav', reader: 'r1', ref: '2:2', case: 'ok' },
    { file: 'r1-f.wav', reader: 'r1', ref: '2:2', case: 'ok' },
    { file: 'r2-g.wav', reader: 'r1', ref: '2:2', case: 'ok' }
  ], ['r1-a.wav', 'r1-b.wav', 'r1-c.wav', 'r1-e.wav', 'r2-g.wav']);
  assert.throws(() => readClips(d), e => {
    for (const s of ['unknown verse 2:300', 'names the word it is on', 'only a «del» or «sub» clip names a word', 'word 8 of 7', 'listed twice',
      'items[5]: no such file', 'items[6]: the file name starts with its reader\'s number («r1-…»)']) assert.ok(e.message.includes(s), s + '\n' + e.message);
    assert.ok(!/r1-f|r2-g/.test(e.message), 'no file name in the log (it may carry a name)');
    return true;
  });
  assert.doesNotThrow(() => readClips(folder([{ file: 'r1-g.wav', reader: 'r1', ref: '2:2', case: 'ok' }], []), { files: false }), 'the files are not looked for with files: false');
});

test('REC-14: readers are numbered, never named; file names start with the reader; the text is a reference, never typed', () => {
  for (const bad of [{ reader: 'ahmed' }, { reader: 'r 1' }, { file: 'ahmed-2-2.wav' }, { file: 'r1-Ahmed Ali.wav' }, { file: 'r1-ahmed.wav' }, { file: 'r1-2-255-ahmed.wav' }, { file: 'r1-a.txt' },
    { ref: 'any typed text' }, { ref: 'نص مكتوب' }, { case: 'ok?' }]) {
    const d = folder([{ file: 'r1-a.wav', reader: 'r1', ref: '2:2', case: 'ok', ...bad }], []);
    assert.throws(() => readClips(d, { files: false }), /clips\.json \$/, JSON.stringify(bad));
  }
});

test('REC-14: the tool prints the clips as JSON for bench.py, and fails with its reasons', () => {
  const ok = folder([{ file: 'r1-a.wav', reader: 'r1', ref: 't:3', case: 'ok' }]);
  const out = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'tools/asr/clips.mjs'), ok]).toString());
  assert.deepEqual(out.items[0].expected, wordsOf('t:3', siteCorpus()));
  const bad = folder([{ file: 'r1-a.wav', reader: 'r1', ref: '2:300', case: 'ok' }]);
  assert.throws(() => execFileSync(process.execPath, [path.join(ROOT, 'tools/asr/clips.mjs'), bad], { stdio: 'pipe' }), e => String(e.stderr).includes('unknown verse 2:300'));
});
