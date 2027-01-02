// TST-83: «المصحف» (MSH): the pages of the print against the Tanzil text and the page table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../site/assets/js/core/mushaf-logic.js';

const J = f => JSON.parse(fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8'));
const meta = J('site/data/quran/meta.json'), idx = J('site/data/mushaf/index.json'), print = J('tools/mushaf/qpc2.json');
const pages = []; for (let c = 1; c <= 13; c++) pages.push(...J(`site/data/mushaf/l${String(c).padStart(2, '0')}.json`));

test('MSH-02: 604 pages of at most 15 lines; every page starts where meta.json says; every verse is there, in order', () => {
  assert.equal(pages.length, 604); assert.deepEqual(meta.pages, print.pages);
  const seen = []; let last = 0;
  pages.forEach((pg, i) => {
    assert.ok(pg.length <= 15, 'page ' + (i + 1));
    const first = pg.find(l => Array.isArray(l))[0];
    assert.deepEqual([first[0], first[1]], meta.pages[i], 'page ' + (i + 1));
    for (const l of pg) if (Array.isArray(l)) for (const [s, a, g] of l) { const k = s * 1000 + a; assert.ok(k >= last && g.length > 0); if (k > last) { seen.push(k); last = k; } }
  });
  assert.equal(seen.length, meta.suras.reduce((x, s) => x + s.ayas, 0), 'every verse of the Quran');
  assert.equal(pages.flat().filter(l => typeof l === 'number' && l > 0).length, 114, 'a heading for every sura');
  assert.equal(pages.flat().filter(l => l === 0).length, 112, 'a basmala line for every sura but Al-Fatiha and At-Tawba');
});

test('MSH-03/05: chunks, spreads, juz\' and rub\' places', () => {
  assert.deepEqual(M.chunkOf(1), { file: 'data/mushaf/l01.json', i: 0 }); assert.deepEqual(M.chunkOf(50), { file: 'data/mushaf/l01.json', i: 49 }); assert.deepEqual(M.chunkOf(604), { file: 'data/mushaf/l13.json', i: 3 });
  assert.deepEqual(M.spreadOf(1), [1, 2]); assert.deepEqual(M.spreadOf(604), [603, 604]); assert.deepEqual(M.spreadOf(121), [121, 122]);
  assert.equal(M.juzOfPage(meta, 1), 1); assert.equal(M.juzOfPage(meta, 22), 2); assert.equal(M.juzOfPage(meta, 21), 1); assert.equal(M.juzOfPage(meta, 121), 7, 'juz\' 7 opens on page 121'); assert.equal(M.juzOfPage(meta, 582), 30); assert.equal(M.juzOfPage(meta, 604), 30);
  assert.equal(M.pageOfJuz(idx, 1), 1); assert.equal(M.pageOfJuz(idx, 2), 22); assert.equal(M.pageOfJuz(idx, 30), 582);
  assert.deepEqual(M.hizbOf(1), [1, 0]); assert.deepEqual(M.hizbOf(240), [60, 3]);
  assert.equal(idx.rub.length, 240); assert.deepEqual(idx.sura.slice(0, 3), [1, 2, 50]); assert.equal(idx.sura[113], 604);
  assert.deepEqual(meta.pages[120], [5, 78], 'page 121 starts at Al-Ma\'ida 78: the newer print (owner 2026-12-06)');
});

test('MSH-07: a font for every page, pinned to a commit with its sha256', () => {
  assert.match(print.commit, /^[0-9a-f]{40}$/); assert.equal(Object.keys(print.files).length, 606);
  for (const [f, [src, sum, size]] of Object.entries(print.files)) assert.ok(/^(p\d{3}\.woff2|bsml\.ttf|surahs\.ttf)$/.test(f) && src && /^[0-9a-f]{64}$/.test(sum) && size > 1000, f);
});
