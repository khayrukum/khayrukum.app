// TST-123: OFF-05c — the precache of the build with every recitation and the speech model is worked out from the
// repository (tools/lib/precache.mjs) and guarded by every build; OFF-05b — a poem's sharh marked
// `sharhPrecache: false` is left out of the list and kept once read. Builds into temporary folders only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audioPrecache, fullPrecache, ASR_JSON } from '../../tools/lib/precache.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-pre-')); after(() => fs.rmSync(TMP, { recursive: true, force: true }));
const build = (out, ...args) => spawnSync(process.execPath, [path.join(ROOT, 'tools/build.mjs'), '--out', out, ...args], { cwd: ROOT, encoding: 'utf8' });
const listOf = out => JSON.parse(fs.readFileSync(path.join(out, 'sw.js'), 'utf8').match(/const PRECACHE = (\[.*?\]); \/\//s)[1]);
const MB = 1048576;
let OFF;   // the entries of a build without audio

test('OFF-05c: every file of site/data/audio/ is accounted for — precached in the full build (and counted by the guard) or a manifest marked `precache: false`', () => {
  const idx = json('site/data/audio/index.json'), A = audioPrecache().map(x => x.url.replace('data/audio/', ''));
  const later = idx.collections.filter(c => c.precache === false).map(c => c.manifest);
  const files = fs.readdirSync(path.join(ROOT, 'site/data/audio')).filter(f => f.endsWith('.json'));
  assert.deepEqual([...A, ...later].sort(), files.sort(), 'a new file there must be counted, or kept once read');
  for (const x of audioPrecache()) assert.equal(x.bytes, Buffer.byteLength(JSON.stringify(json('site/' + x.url))), x.url);
  assert.ok(ASR_JSON >= Buffer.byteLength(JSON.stringify({ model: 'whisper-base-ar-quran-and-a-longer-name', bytes: 999999999999 })));
});

test('OFF-05c, OFF-05: the build says what the full precache would be, under 2.0 MB — and it is the sum of this build\'s list and what the recitations add', () => {
  const out = path.join(TMP, 'off'), r = build(out, '--audio', 'off'); assert.equal(r.status, 0, r.stdout + r.stderr);
  OFF = listOf(out); const total = OFF.reduce((a, e) => a + e.bytes, 0), full = fullPrecache(OFF);
  const m = /precache with every recitation and the speech model \(computed, OFF-05c\): ([\d.]+) KB/.exec(r.stdout); assert.ok(m, r.stdout);
  assert.equal(m[1], (full / 1024).toFixed(1)); assert.ok(full <= 2 * MB, `${full} B`);
  assert.ok(!OFF.some(e => e.url.startsWith('data/audio/')), 'a build without audio precaches none of them');
  assert.equal(full, total + audioPrecache().reduce((a, x) => a + x.bytes, 0) - OFF.find(e => e.url === 'data/asr.json').bytes + ASR_JSON);
  console.log(`# precache: audio off ${(total / 1024).toFixed(1)} KB; with every recitation and the model (computed) ${(full / 1024).toFixed(1)} KB; free ${((2 * MB - full) / 1024).toFixed(1)} KB`);
});

test('OFF-05c: the guard counts what a real audio build precaches — with the recitation files at hand, every data/audio/ entry of that build is in the guard\'s list at the same size', t => {
  if (!fs.existsSync(path.join(ROOT, 'local-audio/tuhfa'))) return t.skip('no recitation files here (local-audio/ is outside Git)');
  const out = path.join(TMP, 'on'), r = build(out, '--audio', 'auto', '--audio-dir', 'local-audio'); assert.equal(r.status, 0, r.stdout + r.stderr);
  const ON = listOf(out), A = audioPrecache(), kept = json('site/data/audio/index.json').collections.length === JSON.parse(fs.readFileSync(path.join(out, 'data/audio/index.json'), 'utf8')).collections.length;
  const got = ON.filter(e => e.url.startsWith('data/audio/')); assert.ok(got.length >= 4);
  for (const e of got) { const a = A.find(x => x.url === e.url); assert.ok(a, e.url + ' is precached by an audio build and not counted by the guard'); if (kept || e.url !== 'data/audio/index.json') assert.equal(a.bytes, e.bytes, e.url); }
  // nothing else differs between the two builds but the audio switch in config.json and the build's own record
  const off = new Map(OFF.map(e => [e.url, e.sha256])); assert.deepEqual(ON.filter(e => !e.url.startsWith('data/audio/') && off.get(e.url) !== e.sha256).map(e => e.url).sort(), ['build.json', 'config.json']);
  assert.equal(fullPrecache(ON), fullPrecache(OFF) + ON.find(e => e.url === 'config.json').bytes - OFF.find(e => e.url === 'config.json').bytes + ON.find(e => e.url === 'build.json').bytes - OFF.find(e => e.url === 'build.json').bytes, 'the computed total is the same from either build');
});

test('OFF-05c: a list one byte past the room is over the limit, and the build stops on it', () => {
  // a copy of the site's data is not needed: the guard's arithmetic on this build's entries plus one more file
  const full = fullPrecache(OFF), over = fullPrecache([...OFF, { url: 'data/x.json', sha256: '', bytes: 2 * MB - full + 1 }]);
  assert.ok(over > 2 * MB); assert.match(fs.readFileSync(path.join(ROOT, 'tools/build.mjs'), 'utf8'), /if \(full > 2 \* MB\) \{ fail\(`precache with every recitation[^\n]+process\.exit\(1\)/);
});

test('OFF-05b: a sharh marked `sharhPrecache: false` is not in the precache and is kept once read; every other poem\'s sharh is precached', () => {
  const poems = json('site/data/poems.json').poems, urls = OFF.map(e => e.url);
  for (const p of poems.filter(x => x.sharh)) assert.equal(urls.includes(`data/${p.id}/sharh.json`), p.sharhPrecache !== false, p.id);
  assert.deepEqual(poems.filter(p => p.sharhPrecache === false).map(p => p.id), ['jazariyya']); assert.ok(urls.includes('data/tuhfa/sharh.json') && urls.includes('data/jazariyya/abyat.json'));
  assert.ok(fs.existsSync(path.join(TMP, 'off/data/jazariyya/sharh.json')), 'the file is in the build, to be read');
  const sw = fs.readFileSync(path.join(ROOT, 'site/sw.template.js'), 'utf8');
  assert.match(sw, /sharh\\\.json\$\/\.test\(url\.pathname\) && !PRECACHED\.has\(/, 'the worker keeps any poem\'s sharh that is not precached — by the list, not by a poem\'s name'); assert.ok(!/jazariyya/.test(sw));
  assert.deepEqual(json('schemas/poems.schema.json').properties.poems.items.properties.sharhPrecache.type, 'boolean');
});
