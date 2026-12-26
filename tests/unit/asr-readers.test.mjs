// TST-130 (REC-24): public recitations of the Tuhfa by other reciters, for measuring only (tools/asr/tuhfa-readers.json)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readClips } from '../../tools/asr/clips.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { readers } = JSON.parse(read('tools/asr/tuhfa-readers.json'));
const abyat = Object.keys(JSON.parse(read('site/data/tuhfa/abyat.json')).abyat);

for (const [who, r] of Object.entries(readers)) {
  test(`TST-130: ${who} — a source, a licence and a fixed checksum for every file; readers are numbers`, () => {
    assert.match(who, /^r\d+$/);
    assert.ok(r.item && r.licence, 'where it is from and the licence as stated there');
    for (const [k, f] of Object.entries(r.files)) assert.ok(f.name.endsWith('.mp3') && /^[0-9a-f]{64}$/.test(f.sha256), k);
    assert.deepEqual([...new Set(r.clips.map(c => c[1]))].sort(), Object.keys(r.files).sort(), 'every file listed is used, and no other');
  });

  test(`TST-130: ${who} — every bayt of the site once, no two on the same sound`, () => {
    assert.deepEqual(r.clips.map(c => c[0]), abyat.map(n => 't:' + n));
    const at = {};
    for (const [ref, file, a, b] of r.clips) { assert.ok(a >= 0 && (b === null || b - a > 5), ref); (at[file] ||= []).push([a, b ?? Infinity, ref]); }
    for (const l of Object.values(at)) l.sort((x, y) => x[0] - y[0]).forEach((c, i) => i && assert.ok(l[i - 1][1] <= c[0], `${l[i - 1][2]} and ${c[2]}`));
  });

  test(`TST-130: ${who} — the folder written for bench.py --clips is accepted as it is`, () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'readers-'));
    const items = r.clips.map(([ref]) => ({ file: `${who}-${ref.replace(':', '')}.wav`, reader: who, ref, case: 'ok' }));
    fs.writeFileSync(path.join(d, 'clips.json'), JSON.stringify({ schema: 'asr-clips', version: '1', set: 'tuhfa-' + who, items }));
    assert.equal(readClips(d, { files: false }).items.length, abyat.length);
    fs.rmSync(d, { recursive: true });
  });
}

const job = read('.github/workflows/asr-bench.yml').split(/^  (?=[a-z]+:$)/m).find(j => j.startsWith('tajweed:'));
const steps = job.split(/^      - /m).slice(1);

test('TST-130: the bench measures each of these readers, keeps what was heard of them one day, and uploads the rows only', () => {
  for (const who of Object.keys(readers)) assert.ok(job.includes('tuhfa-' + who), who);
  const up = steps.filter(s => s.includes('upload-artifact'));
  assert.equal(up.length, 1);
  assert.match(up[0], /path: 'rows-\*\.json'/);
  assert.ok(up[0].includes("startsWith(matrix.source, 'tuhfa-r') && 1 || 7"));
  assert.ok(!steps.some(s => s.includes('actions/cache')), 'no cache keeps the sound (LIC-35)');
});

test('TST-130: nothing from outside is fetched, read or cut in a step that holds the R2 keys', () => {
  const keys = steps.filter(s => s.includes('secrets.')), out = steps.filter(s => /tuhfa-readers\.py|bench\.py|pip install|tajweed-models/.test(s));
  assert.ok(keys.length && out.some(s => s.includes('tuhfa-readers.py "')));
  assert.deepEqual(keys.filter(s => out.includes(s)), []);
  assert.ok(!job.slice(0, job.indexOf('steps:')).includes('secrets.'), 'nor for the whole job');
});

test('TST-130: a file with another sha256 is refused, and an error names the reader by number only', () => {
  assert.match(execFileSync('python3', [path.join(ROOT, 'tools/asr/tuhfa-readers.py'), '--selftest'], { encoding: 'utf8' }), /selftest ok/);
});
