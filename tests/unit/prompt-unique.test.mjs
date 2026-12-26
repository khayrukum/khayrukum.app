// EX-31 (independent review 2026-12-05; owner: the prompt must not occur anywhere else in the Quran): in the rounds
// that show the end of a verse and ask what follows («أكمل بعد الآية»، «نهاية الموضوع»، «الصفحات»), the words shown
// occur once in the whole Quran — otherwise two answers are right. Compared without diacritics, so a near-identical
// phrase counts too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { loadTanzil, resolve, read } from '../lib/tanzil.mjs';

const tz = loadTanzil();
const MARK = /^[ۖ-ۭ]+$/u;
const norm = w => w.replace(/[ً-ٰٟۖ-ۭـۥۦ]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ءؤئ]/g, '');
// the whole Quran as one stream of words, in order
const stream = [];
for (const [, v] of tz.verses) for (const w of v.split(' ')) if (w && !MARK.test(w)) { const n = norm(w); if (n) stream.push(n); }
const text = ' ' + stream.join(' ') + ' ';
const count = words => { const p = ' ' + words.join(' ') + ' '; let n = 0, i = -1; while ((i = text.indexOf(p, i + 1)) !== -1) n++; return n; };

test('EX-31: the end shown in «أكمل بعد الآية»، «نهاية الموضوع» and «الصفحات» occurs once in the Quran', () => {
  const bad = []; let n = 0;
  for (const f of readdirSync(new URL('../../site/data/exams/', import.meta.url)).filter(x => /^baqarah-\d+\.json$/.test(x))) {
    for (const q of read('site/data/exams/' + f).questions) {
      if (!['next', 'topic-end', 'pages'].includes(q.type)) continue;
      const ws = q.prompt.flatMap(p => resolve(p.ref, tz).flatMap(x => x.text.split(' '))).filter(w => w && !MARK.test(w)).map(norm).filter(Boolean);
      n++; const c = count(ws); if (c !== 1) bad.push(`${q.id}: «${ws.join(' ')}» ×${c}`);
    }
  }
  assert.ok(n > 60, 'questions checked: ' + n);
  assert.deepEqual(bad, []);
});
