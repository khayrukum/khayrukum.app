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
import { build, fmt, sha256, checkAims, facts, PIN, PAGE } from '../../tools/lib/sura-info.mjs';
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

// ---------- TST-118 (unit): the facts line of «عن السورة» (DATA-66, SUR-06), the one drawing of the two aim lines
// (SUR-02) and the page's saved state in the backup (SUR-01). TST-117 is kept for the collaborator's pull request #17.
// Tanzil's metadata read here by the text of its rows, not by running the file as the importer does: two readings.
const QD = readFileSync(join(ROOT, 'data/source/quran-data.js'), 'utf8');
const ROWS = [...QD.split('QuranData.Sura')[1].split('];')[0].matchAll(/^\s*\[(\d+), (\d+), (\d+), (\d+), '[^']+', "[^"]+", '[^']+', '(Meccan|Medinan)'\]/gm)].map(m => ({ ayas: +m[2], order: +m[3], type: m[5] }));

test('TST-118 a (DATA-66): the type and the order of revelation of all 114 suras are Tanzil\'s metadata, and a change in either fails', () => {
  assert.match(QD, /Quran Metadata[\s\S]{0,80}Tanzil\.info/, 'the file is Tanzil\'s');
  assert.equal(ROWS.length, 114); assert.equal(JSON.stringify(facts()), JSON.stringify(ROWS));
  assert.deepEqual(ROWS.map(r => r.order).sort((a, b) => a - b), Array.from({ length: 114 }, (_, i) => i + 1), 'every place in the order once');
  const META = JSON.parse(readFileSync(join(ROOT, 'site/data/quran/meta.json'), 'utf8'));
  SHIPPED.suras.forEach((x, i) => {
    assert.equal(x.type, ROWS[i].type.toLowerCase(), `sura ${i + 1}`); assert.equal(x.order, ROWS[i].order, `sura ${i + 1}`);
    assert.equal(META.suras[i].ayas, ROWS[i].ayas, `sura ${i + 1}: the verse count the page shows`);
  });
  assert.deepEqual(Object.keys(SHIPPED.suras[0]), ['sura', 'type', 'order', 'aim', 'biqai']);
  // the checker: a row missing, a type that is neither, an order given twice — nothing is written
  const bad = (f, why) => { const F = structuredClone(ROWS); f(F); const r = build(RAW, BIQAI, PIN, F); assert.equal(r.out, null, why); assert.ok(r.errors.some(m => /facts: data\/source\/quran-data\.js/.test(m)), why); };
  bad(F => { F.pop(); }, 'a row missing'); bad(F => { F[3].type = 'Makki'; }, 'an unknown type'); bad(F => { F[3].order = F[4].order; }, 'an order twice');
  assert.deepEqual(build(RAW, BIQAI, PIN, structuredClone(ROWS)).errors, []);
  // `--check`: a shipped file with one order or one type changed is not what the tool writes
  const tool = join(ROOT, 'tools/import-sura-info.mjs'), dir = mkdtempSync(join(tmpdir(), 'sura-facts-'));
  try {
    for (const [a, b] of [[`"order": ${ROWS[77].order},`, `"order": ${ROWS[77].order + 1},`], ['"type": "medinan"', '"type": "meccan"']]) {
      assert.ok(SHIPPED_TEXT.includes(a)); const f = join(dir, 'x.json'); writeFileSync(f, SHIPPED_TEXT.replace(a, b));
      const r = spawnSync(process.execPath, [tool, '--check', '--out', f], { encoding: 'utf8' });
      assert.equal(r.status, 1, a); assert.match(r.stdout + r.stderr, /is not what tools\/import-sura-info\.mjs writes/);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('TST-118 b (SUR-06): the facts line as the owner chose it — type, verses, place in the order of revelation, with dashes and the counted noun', async () => {
  const { SU } = await import('../../site/assets/js/core/strings.sura.ar.js'), { n } = await import('../../site/assets/js/core/fmt.js');
  const line = s => SU.facts(SU.type[SHIPPED.suras[s - 1].type], n(ROWS[s - 1].ayas), n(SHIPPED.suras[s - 1].order));
  // the owner's example (2026-12-24, picture Q3 A), built here from its parts and Tanzil's numbers for sura 78
  assert.deepEqual([ROWS[77].type, ROWS[77].ayas, ROWS[77].order], ['Meccan', 40, 80]);
  assert.equal(line(78), `${SU.type.meccan} \u2013 ${n(40)} \u0622\u064A\u0629 \u2013 \u062A\u0631\u062A\u064A\u0628\u0647\u0627 \u0641\u064A \u0627\u0644\u0646\u0632\u0648\u0644 ${n(80)}`);
  // three to ten verses take the plural (sura 108 has three)
  assert.equal(ROWS[107].ayas, 3); assert.ok(line(108).includes(`${n(3)} \u0622\u064A\u0627\u062A`));
  assert.ok(line(2).startsWith(SU.type.medinan + ' \u2013 '));
  for (let s = 1; s <= 114; s++) assert.ok(!/[0-9]|undefined|NaN/.test(line(s)), `sura ${s}: ${line(s)}`);
});

test('TST-118 c (SUR-02, QZ-21): `aims` of core/fold.js draws the two lines exactly as «قبل أن تبدأ» drew them before the move (suras 1, 2, 78)', async () => {
  const { aims, link } = await import('../../site/assets/js/core/fold.js'), { QZ } = await import('../../site/assets/js/core/strings.quiz.ar.js');
  const { esc } = await import('../../site/assets/js/core/fmt.js'), { inlineHtml } = await import('../../site/assets/js/core/render.js');
  const META = JSON.parse(readFileSync(join(ROOT, 'site/data/quran/meta.json'), 'utf8')), name = s => META.suras[s - 1].name;
  const corpus = { verse: () => undefined, bayt: () => undefined, review: () => undefined, chapters: [] }, M = SHIPPED.mokhtasar;
  // the expression of pages/quiz.js as it stood on 2026-12-24 (commit 549d2de), kept here as the snapshot
  const before = (s, m, a = m?.biqai) => (m ? `<p class="muted small aim">${esc(QZ.aimM)} ${esc(m.aim)}<br>${esc(QZ.mokh)} – ${esc(M.publisher)} – ${link(M.url + s, M.source)} – ${esc(QZ.ver(M.version))}</p>` : '')
    + (a ? `<p class="muted small aim">${esc(QZ.aim(name(s), QZ.books[a.book][0]))} «${inlineHtml(a.text, { ...corpus, verse: (s, v) => a.ayat?.[s + ':' + v] ?? corpus.verse(s, v) })}» – ${link(a.src, QZ.books[a.book][1])}</p>` : '');
  for (const s of [1, 2, 78, 94]) { const m = SHIPPED.suras[s - 1], h = aims(s, name(s), m, M, QZ, corpus); assert.equal(h, before(s, m), `sura ${s}`); assert.equal((h.match(/class="muted small aim"/g) || []).length, 2); }
  assert.equal(aims(5, name(5), undefined, M, QZ, corpus), '', 'no file: no line');
  assert.equal(aims(5, name(5), { aim: SHIPPED.suras[4].aim }, M, QZ, corpus), before(5, { aim: SHIPPED.suras[4].aim }), 'without al-Biqa\'i\'s sentence: the line of «المختصر» alone');
});

test('TST-118 d (SUR-01, DATA-51): `sura:view` — the sura last shown and its folds — goes into a backup and comes back; a damaged one is refused', async () => {
  const { parseBackup, checkKvValue, mergeKv } = await import('../../site/assets/js/core/backup.js');
  const wrap = kv => JSON.stringify({ format: 'khayrukum-backup', schema: 1, exportedAt: Date.now(), kv, events: [] });
  const v = { s: 78, fold: { s78: 1, '2:26': 1 }, updatedAt: Date.now() - 1000 };
  assert.deepEqual(checkKvValue('sura:view', v), []); assert.equal(parseBackup(wrap({ 'sura:view': v })).ok, true);
  assert.equal(mergeKv('sura:view', { s: 2, fold: {}, updatedAt: v.updatedAt - 5000 }, v), v, 'the newer one wins');
  for (const bad of [{ s: 0 }, { s: 115 }, { s: '78' }, { s: 78, fold: { s78: true } }, { s: 78, fold: [] }, []]) assert.equal(parseBackup(wrap({ 'sura:view': bad })).ok, false, JSON.stringify(bad));
});
