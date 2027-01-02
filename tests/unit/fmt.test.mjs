// GEN-10, GEN-11, DATA-63, MAT-07: digits, Arabic number agreement, the sura names and the teaching edition's credit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { n, num, digits, count, noun } from '../../site/assets/js/core/fmt.js';
import { S } from '../../site/assets/js/core/strings.ar.js';
import { P } from '../../site/assets/js/core/strings.pages.ar.js';
import { SR } from '../../site/assets/js/core/strings.range.ar.js';

test('GEN-10: Arabic-Indic, Persian and Latin digits are read; Latin ones are written as Arabic-Indic', () => {
  for (const s of ['121', '١٢١', '۱۲۱', ' ١2۱ ']) assert.equal(num(s), 121, s);
  for (const s of ['', 'x', '1.5', '-3', undefined]) assert.ok(Number.isNaN(num(s)), String(s));
  assert.equal(digits('50-53'), '٥٠-٥٣');
  assert.match(P.settings.version('1.0.0', 'x'), /الإصدار ١\.٠\.٠/);
});

test('GEN-11: a count agrees with its noun', () => {
  const Q = ['سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا', 'سؤال'];
  const want = { 0: '٠ سؤال', 1: 'سؤال واحد', 2: 'سؤالان', 3: '٣ أسئلة', 10: '١٠ أسئلة', 11: '١١ سؤالًا', 99: '٩٩ سؤالًا', 100: '١٠٠ سؤال', 101: '١٠١ سؤال', 102: '١٠٢ سؤال', 103: '١٠٣ أسئلة', 111: '١١١ سؤالًا', 1000: '١٠٠٠ سؤال' };
  for (const [k, w] of Object.entries(want)) { assert.equal(count(+k, Q), w, k); assert.equal(count(n(+k), Q), w, 'formatted ' + k); }
  assert.equal(noun(n(8), Q), 'أسئلة');
  assert.equal(P.history.reviewCount(n(8)), '٨ أسئلة');
  assert.equal(P.history.answers(n(8)), '٨ إجابات');
  assert.match(S.exam.score('٢', '٠', '١', n(86)), /من ٨٦ سؤالًا$/);
  assert.equal(P.history.answers('').trim(), 'إجابة', 'the word alone, as a tile label');
});

test('DATA-63: sura 14 is written with its hamza', () => {
  const meta = JSON.parse(fs.readFileSync(new URL('../../site/data/quran/meta.json', import.meta.url), 'utf8'));
  assert.equal(meta.suras[13].name, 'إبراهيم');
});

test('MAT-07: the teaching edition is credited by its name', () => {
  assert.equal(SR.credits.muallim, 'تلاوة الشيخ محمود خليل الحصري – المصحف المعلّم');
});
