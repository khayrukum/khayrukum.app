// TST-114: «من مقاصد السورة» of «المختصر في تفسير القرآن الكريم» (DATA-65, CNT-05, LIC-33): what ships is the stored
// download byte for byte, the stored file is the one pinned, and the checker of tools/lib/sura-info.mjs fails on every
// change the plan names (docs/plans/2026-12-24-sura-intro.md, step 1). No line is typed here: the four the planner read
// on the site are compared by their sha256, and the Quran words a test needs are taken from the Tanzil file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, fmt, sha256, checkAims, PIN, PAGE } from '../../tools/lib/sura-info.mjs';
import { cleanText } from '../../tools/lib/outlines.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const RAW = readFileSync(join(ROOT, PIN.file)), SRC = JSON.parse(RAW.toString('utf8'));
const BIQAI = JSON.parse(readFileSync(join(ROOT, 'data/source/outlines/aims-biqai.json'), 'utf8'));
const SHIPPED_TEXT = readFileSync(join(ROOT, 'site/data/sura-info.json'), 'utf8'), SHIPPED = JSON.parse(SHIPPED_TEXT);
// the source with one thing changed, and the pin moved to it: every check but the sha256 is then on its own
const changed = f => { const d = structuredClone(SRC); f(d); const raw = Buffer.from(JSON.stringify(d)); return build(raw, BIQAI, { ...PIN, sha256: sha256(raw) }); };
const fails = (f, re, why) => { const r = changed(f); assert.equal(r.out, null, why + ': nothing is written'); assert.ok(r.errors.some(m => re.test(m)), `${why}: expected ${re}, got ${JSON.stringify(r.errors)}`); };

test('TST-114 a: the stored download is the pinned one (sha256, version V1.0.0), 114 lines in sura order, each with its page and the page\'s sha256', () => {
  assert.equal(sha256(RAW), '70595e6f3fb9df46ca452ed12bbd812af774ace358184684f0ea38ca18090696');
  assert.equal(PIN.sha256, sha256(RAW)); assert.equal(PIN.version, 'V1.0.0'); assert.equal(SRC.version, 'V1.0.0');
  assert.equal(SRC.source, 'QuranEnc.com'); assert.equal(SRC.aims.length, 114);
  SRC.aims.forEach((x, i) => { assert.equal(x.sura, i + 1); assert.equal(x.url, PAGE + (i + 1)); assert.match(x.page_sha256, /^[0-9a-f]{64}$/); });
  assert.equal(new Set(SRC.aims.map(x => x.page_sha256)).size, 114, 'one page per sura');
  // the terms read on the page stay in the file (LIC-33): seven lines, the six conditions after the heading
  assert.equal(SRC.terms.text.length, 7);
});

test('TST-114 b: every shipped line is its source line byte for byte; the shipped file is what the tool writes', () => {
  const r = build(RAW, BIQAI);
  assert.deepEqual(r.errors, []);
  assert.equal(fmt(r.out), SHIPPED_TEXT, 'site/data/sura-info.json is the tool\'s output');
  assert.equal(SHIPPED.suras.length, 114);
  SHIPPED.suras.forEach((x, i) => {
    assert.equal(x.sura, i + 1);
    assert.equal(Buffer.compare(Buffer.from(x.aim, 'utf8'), Buffer.from(SRC.aims[i].text, 'utf8')), 0, `sura ${i + 1}: the bytes of the line`);
  });
  // and in the file itself, not only after parsing: each line stands in it as JSON writes the source's string
  for (const x of SRC.aims) assert.ok(SHIPPED_TEXT.includes(`"aim": ${JSON.stringify(x.text)}`), `sura ${x.sura}`);
  // what the credit must name comes from the source (LIC-33)
  assert.deepEqual(SHIPPED.mokhtasar, { work: SRC.work, publisher: SRC.publisher, source: 'QuranEnc.com', version: 'V1.0.0', updated: SRC.updated, url: PAGE });
});

test('TST-114 c: the four lines the planner read on the site (suras 1, 2, 80, 114) are the ones shipped', () => {
  // sha256 of each line as the plan quotes it (docs/plans/2026-12-24-sura-intro.md, section 2.1; sura 80 with the full
  // stop the page has) — taken from the plan's text, not from the stored file, so the two readings check each other
  const four = { 1: '316509da92c103cf35a413400def9595b992c23b1391a03dce150de8efbaae50', 2: 'adb5e5196cbf7d1dd2cc938faafcfd0c3b90659ae237e28cc020533eaee33253',
    80: 'd59bc718e5e1cb3550f3377c0fa949ba3de5ff8ae21905ac2ef6fb3ddd4fed51', 114: '293011c7e1e3c600c356b8758bd1d21e693a853a5d18f44142a34c637aef601a' };
  for (const s of [1, 2, 80, 114]) assert.equal(sha256(Buffer.from(SHIPPED.suras[s - 1].aim, 'utf8')), four[s], `sura ${s}`);
});

test('TST-114 d: no Quran words in a line — no bracket, no reference, no four words in a row of the Tanzil text in any spelling', () => {
  assert.deepEqual(build(RAW, BIQAI).errors, []);
  for (const x of SHIPPED.suras) assert.ok(!/[\uFD3E\uFD3F]|\[\[|\u00b7/.test(x.aim), `sura ${x.sura}`);
  // the checker catches each of them: a bracket, a reference, and four words of a verse (2:255 as Simple-Clean spells it)
  fails(d => { d.aims[5].text += ' \uFD3F'; }, /Quran bracket/, 'a bracket');
  fails(d => { d.aims[5].text += ' [[q:2:255:1-4]]'; }, /Quran bracket or a reference/, 'a reference');
  const w = cleanText()[2][254].split(' ');
  fails(d => { d.aims[5].text = d.aims[5].text.replace(/\.$/, '') + ' ' + w.slice(1, 5).join(' ') + '.'; }, /four Quran words in a row/, 'four words of a verse');
  assert.deepEqual(changed(d => { d.aims[5].text = d.aims[5].text.replace(/\.$/, '') + ' ' + w.slice(1, 4).join(' ') + '.'; }).errors, [], 'three words are not a quotation');
});

test('TST-114 e: a changed source fails — one letter without its sha256, a missing sura, an empty or padded line, another version, a wrong page', () => {
  const one = Buffer.from(RAW.toString('utf8').replace(SRC.aims[35].text, SRC.aims[35].text.slice(1)));
  const r = build(one, BIQAI);
  assert.equal(r.out, null); assert.ok(r.errors.some(m => /is not the stored download/.test(m)), JSON.stringify(r.errors));
  fails(d => { d.aims.splice(40, 1); }, /113 aims, not 114|one per sura, in order/, 'a missing sura');
  fails(d => { [d.aims[3], d.aims[4]] = [d.aims[4], d.aims[3]]; }, /one per sura, in order/, 'out of order');
  fails(d => { d.aims[9].text = ' '; }, /empty text/, 'an empty line');
  fails(d => { d.aims[9].text += ' '; }, /outer white space/, 'a padded line (nothing is trimmed: the source must be clean)');
  fails(d => { d.aims[9].text = '<b>' + d.aims[9].text; }, /markup/, 'markup');
  fails(d => { d.version = 'V1.0.1'; }, /version V1\.0\.1, pinned V1\.0\.0/, 'a new version waits for its pin');
  fails(d => { d.aims[9].url = PAGE + '11'; }, /url must be/, 'another sura\'s page');
  fails(d => { d.aims[9].note = 'x'; }, /unknown keys note/, 'an unknown key');
  fails(d => { delete d.publisher; }, /publisher is missing/, 'no publisher to credit');
  fails(d => { delete d.terms; }, /terms/, 'the terms dropped');
});

test('TST-114 f: `--check` fails when one letter of the shipped file differs, and passes on the real one', () => {
  const tool = join(ROOT, 'tools/import-sura-info.mjs'), dir = mkdtempSync(join(tmpdir(), 'sura-info-'));
  try {
    assert.equal(spawnSync(process.execPath, [tool, '--check'], { encoding: 'utf8' }).status, 0, 'the real file');
    const bad = join(dir, 'sura-info.json'), t = SRC.aims[77].text;
    writeFileSync(bad, SHIPPED_TEXT.replace(t, t.slice(0, -2) + t.slice(-1)));
    const r = spawnSync(process.execPath, [tool, '--check', '--out', bad], { encoding: 'utf8' });
    assert.equal(r.status, 1); assert.match(r.stdout + r.stderr, /is not what tools\/import-sura-info\.mjs writes/);
    // a source that fails writes nothing
    const src = join(dir, 'aims.json'), out = join(dir, 'out.json');
    writeFileSync(src, RAW.toString('utf8').replace(t, t + ' '));
    assert.equal(spawnSync(process.execPath, [tool, '--src', src, '--out', out], { encoding: 'utf8' }).status, 1);
    assert.throws(() => readFileSync(out), /ENOENT/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('TST-114 g (CNT-04): al-Biqa\'i\'s sentence ships for all 114 suras, as `checkAims` gives it, and nowhere else', () => {
  const A = checkAims(BIQAI);
  assert.deepEqual(A.errors, []);
  for (const x of SHIPPED.suras) assert.deepEqual(x.biqai, A.aims[x.sura], `sura ${x.sura}`);
  // this file is the only place the sentence ships: the outline files stopped carrying it (2026-12-24)
  const oi = JSON.parse(readFileSync(join(ROOT, 'site/data/outlines/index.json'), 'utf8')).suras;
  for (const s of oi) assert.ok(!('aim' in JSON.parse(readFileSync(join(ROOT, `site/data/outlines/${String(s).padStart(3, '0')}.json`), 'utf8'))), `sura ${s}: no aim in its outline file`);
});

test('TST-114 h: the introductions inside the «الميسر» source files are not «المختصر» and do not ship: sura 80\'s line is not theirs', () => {
  const intro = JSON.parse(readFileSync(join(ROOT, 'data/source/tafsir/muyassar/080.json'), 'utf8'))[0].text;
  const aim = SHIPPED.suras[79].aim;
  assert.ok(!intro.includes(aim) && !intro.includes(aim.slice(0, 20)), 'not a line of that introduction');
  // and nothing of an introduction ships in the tafsir files (tools/import-tafsir.mjs drops them)
  const taf = readFileSync(join(ROOT, 'site/data/tafsir/muyassar/080.json'), 'utf8');
  assert.ok(!taf.includes(intro.split('\n')[0]), 'the shipped tafsir of sura 80 has no introduction heading');
});
