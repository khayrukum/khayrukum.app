// REC-01…03: comparing what a recogniser heard with the expected text. Verse texts come from the Tanzil files; the
// «heard» strings are in ordinary spelling, as a recogniser writes (one of them is what a small model really wrote).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { compare, skeleton, distance } from '../../site/assets/js/core/recite-check.js';
import { tokens, isMarkToken } from '../../site/assets/js/core/refs.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const fatiha = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/quran/001.json'), 'utf8')).ayat;
const words = v => tokens(v).filter(t => !isMarkToken(t));
const all = fatiha.flatMap(words);

test('REC-01: the spelling of the mushaf is not a mistake of the reader', () => {
  assert.equal(skeleton(all[2]), 'الرحمان'); assert.equal(distance(skeleton(all[2]), 'الرحمن') <= 0.12, true);
  const r = compare(all, 'بسم الله الرحمن الرحيم الحمد لله رب العالمين الرحمن الرحيم مالك يوم الدين اياك نعبد واياك نستعين اهدنا الصراط المستقيم صراط الذين انعمت عليهم غير المغضوب عليهم ولا الضالين');
  assert.deepEqual(r.words.filter(x => x.state !== 'ok'), []); assert.equal(r.score, 1); assert.deepEqual(r.extra, []);
});

test('REC-02: a skipped word is «missing», a changed word is «wrong», the rest stay right', () => {
  const v = words(fatiha[1]); // four words
  const skipped = compare(v, 'الحمد لله العالمين');
  assert.deepEqual(skipped.words.map(x => x.state), ['ok', 'ok', 'missing', 'ok']);
  const changed = compare(v, 'الحمد لله ملك العالمين');
  assert.deepEqual(changed.words.map(x => x.state), ['ok', 'ok', 'wrong', 'ok']); assert.equal(changed.words[2].heard, 'ملك');
  assert.equal(compare(v, '').score, 0);
});

test('REC-03: joined and split words are followed; what a small recogniser really wrote of a correct recitation is mostly accepted', () => {
  const split = compare(words(fatiha[6]).slice(0, 4), 'صراط الذين ان عمت عليهم');
  assert.deepEqual(split.words.map(x => x.state === 'wrong' || x.state === 'missing'), [false, false, false, false]);
  const heard = 'بسم الله الرحمن الرحيم الحمد لله رب العالمين أو رحمن الرحيم مالك يوم الدين إياكنا عبود وإياكا نستعين إهدنا الصراق المستقيم صراق الذين أن أمت عليهم غير الموبع عليهم ورقبون لين';
  const r = compare(all, heard);
  // three words of a faultless recitation are still heard wrong by that small model: why REC needs a model tuned on recitation
  assert.ok(r.score >= 0.85, `score ${r.score}`); assert.equal(r.words.filter(x => x.state === 'wrong' || x.state === 'missing').length, 3);
});
