// TST-116: «التفسير الميسر» (TAF-01, LIC-24) — the shipped files are what tools/import-tafsir.mjs writes from the
// stored source; no commentary ends in digits (the one artefact of the import, «….110» at 4:86, was removed from the
// source at the owner's word on 2026-12-24: «شيل الرقم مش فارقة»), and the importer fails on one that does, writing
// nothing for that sura. No text of the work is typed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync, cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = 'data/source/tafsir/muyassar', OUT = 'site/data/tafsir/muyassar';
const json = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const DIGITS = /[0-9\u0660-\u0669\u06F0-\u06F9]\s*$/;

test('TST-116 a: no commentary ends in digits, in the source or in what ships; 4:86 ends with its full stop', () => {
  const files = readdirSync(join(ROOT, OUT)).filter(f => /^\d{3}\.json$/.test(f));
  assert.equal(files.length, 114);
  for (const f of files) {
    json(`${OUT}/${f}`).ayat.forEach((t, i) => assert.ok(!DIGITS.test(t), `${f} verse ${i + 1} (shipped)`));
    for (const r of json(`${SRC}/${f}`)) assert.ok(!DIGITS.test(String(r.text)), `${f} verse ${r.ayah} (source)`);
  }
  const t = json(`${OUT}/004.json`).ayat[85], s = json(`${SRC}/004.json`).find(r => +r.ayah === 86).text;
  assert.ok(t.endsWith('.') && !/\d/.test(t), 'the shipped commentary of 4:86 ends with «.» and holds no digit');
  assert.equal(t, String(s).replace(/\s*\n\s*/g, ' ').trim(), 'and is the source\'s, unchanged');
});

test('TST-116 b: the importer fails on a commentary that ends in digits (Latin or Arabic-Indic) and writes nothing for that sura', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kh-taf-'));
  try {
    for (const p of ['package.json', 'tools/import-tafsir.mjs', 'tools/lib', 'site/data/quran', SRC, OUT]) cpSync(join(ROOT, p), join(dir, p), { recursive: true });
    const cli = (...a) => spawnSync(process.execPath, [join(dir, 'tools/import-tafsir.mjs'), ...a], { encoding: 'utf8' });
    assert.equal(cli('--check').status, 0, 'the copy of the real source passes');
    const src = join(dir, SRC, '004.json'), out = join(dir, OUT, '004.json'), real = readFileSync(src, 'utf8'), before = readFileSync(out, 'utf8');
    for (const tail of ['110', '\u0661\u0661\u0660', ' 7\n']) {
      const rows = JSON.parse(real); rows.find(r => +r.ayah === 86).text += tail;
      writeFileSync(src, JSON.stringify(rows));
      for (const args of [['--check'], []]) {
        const r = cli(...args);
        assert.equal(r.status, 1, `«${JSON.stringify(tail)}» ${args.join('')}`);
        assert.match(r.stderr, /004\.json: the commentary of verse 86 ends in digits/);
      }
      assert.equal(readFileSync(out, 'utf8'), before, 'the shipped file of the sura is left as it was');
    }
    // a number inside a commentary is not refused: only one at its end
    const rows = JSON.parse(real), r86 = rows.find(r => +r.ayah === 86); r86.text = '110 ' + r86.text;
    writeFileSync(src, JSON.stringify(rows));
    assert.equal(cli().status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
