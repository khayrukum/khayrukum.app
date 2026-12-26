// TST-131 (REC-25): Tasmee Engine and Tilawa v6 beside the other judges (tools/asr/tasmee-check.py, tilawa-check.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { agree } from '../../tools/asr/agree.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const py = (file, ...a) => execFileSync('python3', [path.join(ROOT, file), ...a], { encoding: 'utf8' });

test('TST-131: a word Tasmee calls wrong or never reached is marked; a vowel or a madd is a note beside the words', () => {
  assert.match(py('tools/asr/tasmee-check.py', '--selftest'), /selftest ok/);
});

test('TST-131: a word is never replaced by itself, and the other clips stay as they were', () => {
  assert.match(py('tools/asr/donor.py'), /selftest ok/);
  const count = re => read('tools/asr/bench.py').match(re).length;
  assert.equal(count(/other_word\(/g), count(/case='sub', k=k/g), 'each place that replaces a word asks for another word');
});

test('TST-131: its notes are not word mistakes in the pairs, and a verse it does not grade is left out, not clean', () => {
  const row = (wav, o) => ({ wav, case: 'ok', k: null, expected: ['a', 'b'], ...o });
  const g = agree(new Map([['tasmee', [row('0', { marks: ['right', 'right'], pron: [{ i: 1, cls: 'madd' }] }), row('1', { marks: null, pron: [], unheard: true })]]]));
  assert.deepEqual([g[0].n, g[0].clean], [1, 1]);
});

test('TST-131: both come at a fixed version, Tasmee with checksums, and Tilawa sends nothing', () => {
  const models = read('tools/asr/tajweed-models.sh');
  for (const f of ['tasmee/package.whl', 'tasmee/tools/quran_phonemizer.py', 'tasmee/tools/build_tables.py'])
    assert.match(models, new RegExp(`^get ${f.replaceAll('.', '\\.')} \\S+ [0-9a-f]{64}$`, 'm'), f);
  assert.match(models, /tasmee-engine\/[0-9a-f]{40}/, 'a commit, not a branch');
  const job = read('.github/workflows/asr-bench.yml').split(/^  (?=[a-z]+:$)/m).find(j => j.startsWith('tajweed:'));
  assert.match(job, /--legacy-peer-deps .*@tilawa\/core@3\.0\.0/, 'its peers do not change the runtime of the other models');
  assert.match(job, /not the page/, 'and the job stops if they do');
  assert.match(read('tools/asr/tajweed-bench.sh'), /TILAWA_TELEMETRY=0 node \S*tilawa-check\.mjs/);
  assert.match(read('tools/asr/tilawa-check.mjs'), /telemetry: false/);
});
