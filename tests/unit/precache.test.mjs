// TST-123: OFF-05c — the precache of the build with every recitation and the speech model is worked out from the
// repository (tools/lib/precache.mjs) and guarded by every build; OFF-05b — a poem's sharh marked
// `sharhPrecache: false` is left out of the list and kept once read. Builds into temporary folders only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audioPrecache, fullPrecache, guard, LIMIT, ASR_JSON } from '../../tools/lib/precache.mjs';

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

test('OFF-05c: the build\'s own check (tools/lib/precache.mjs `guard`) passes this build\'s list and fails the list of 2026-12-25 — the same files with the Jazariyya\'s sharh precached', () => {
  // the check itself, the one tools/build.mjs calls and exits on — not arithmetic repeated here
  const src = fs.readFileSync(path.join(ROOT, 'tools/build.mjs'), 'utf8');
  assert.match(src, /import \{ guard \} from '\.\/lib\/precache\.mjs'/); assert.match(src, /const g = guard\(entries\)[^\n]*\n\s*if \(!g\.ok\) \{ fail\([^\n]+process\.exit\(1\)/);
  const now = guard(OFF); assert.equal(now.ok, true); assert.equal(now.full, fullPrecache(OFF)); assert.equal(now.free, LIMIT - now.full); assert.equal(LIMIT, 2 * MB);
  // a real list that is over: this build's, plus the files it leaves out by data (OFF-05b, OFF-05d) at the size the build gave them
  const left = ['data/jazariyya/sharh.json', 'data/review.json'].map(url => ({ url, sha256: '', bytes: fs.statSync(path.join(TMP, 'off', url)).size }));
  for (const e of left) assert.ok(!OFF.some(x => x.url === e.url), e.url + ' is left out of the precache');
  const was = guard([...OFF, ...left]); assert.equal(was.ok, false, `with them the list would be ${was.full} B`); assert.ok(was.free < 0); assert.equal(was.full, now.full + left.reduce((a, e) => a + e.bytes, 0));
  // and the edge: exactly the limit passes, one byte more does not
  const pad = bytes => guard([...OFF, { url: 'data/x.json', sha256: '', bytes }]);
  assert.equal(pad(now.free).ok, true); assert.equal(pad(now.free).free, 0); assert.equal(pad(now.free + 1).ok, false);
});

test('OFF-05d: a data file that says `"precache": false` is left out of the list, the worker is given its name and keeps it once read; the owner\'s review list says so', () => {
  assert.equal(json('site/data/review.json').precache, false);
  assert.ok(!OFF.some(e => e.url === 'data/review.json')); assert.ok(fs.existsSync(path.join(TMP, 'off/data/review.json')), 'the file is in the build, to be read');
  const built = fs.readFileSync(path.join(TMP, 'off/sw.js'), 'utf8'), kept = JSON.parse(built.match(/const KEPT = new Set\((\[.*?\])\);/)[1]);
  // every data file of the site that says it, and no other
  const says = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (f.endsWith('.json') && !f.includes(path.join('data', 'audio')) && JSON.parse(fs.readFileSync(f, 'utf8'))?.precache === false) says.push(path.relative(path.join(ROOT, 'site'), f).split(path.sep).join('/')); } })(path.join(ROOT, 'site/data'));
  assert.deepEqual(kept, says.sort()); assert.ok(kept.includes('data/review.json'));
  const sw = fs.readFileSync(path.join(ROOT, 'site/sw.template.js'), 'utf8');
  assert.match(sw, /const first = KEPT\.has\(\(url\.origin \+ url\.pathname\)\.slice\(SCOPE\.length\)\) \|\| sharh;\n\s*if \(first \|\|/); assert.ok(!/review\.json/.test(sw), 'by the list, not by a file\'s name');
  // OFF-05f: such a file, and a sharh kept once read, is asked of the network first (past the HTTP cache); the kept copy
  // answers when the network fails, errs or is slower than three seconds (tests/e2e/jazariyya-sharh.test.mjs runs it)
  assert.match(sw, /fetch\(req, first \? \{ cache: 'no-cache' \} : undefined\)/); assert.match(sw, /if \(kept && first\) \{[^\n]*Promise\.race\(\[fresh\.then\(r => \(r\.ok \? r : kept\)\), sleep\(3000\)\.then\(\(\) => kept\)\]\)\.catch\(\(\) => kept\)/);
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
