// «التسميع الحر» (FRE): the words of the whole Quran as the recitation check compares them (core/recite-check.js
// `skeleton`: marks dropped, forms of a letter that sound the same made one), so that the place of a recitation can be
// found from the words heard. One string per sura: verses parted by «|», words by a space; pause marks are no words
// (the same count as a word's number everywhere else on the site). Not Quran text to show: it is never displayed.
// Usage: node tools/gen-find.mjs [--check]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadTanzil, ROOT } from '../tests/lib/tanzil.mjs';
import { skeleton } from '../site/assets/js/core/recite-check.js';

const OUT = join(ROOT, 'site/data/quran/find.json');
const MARK = /^[ۖ-ۭ]+$/u;

export function compute() {
  const suras = []; let words = 0;
  for (const [key, v] of loadTanzil().verses) {
    const [s] = key.split(':').map(Number);
    const w = v.split(' ').filter(x => x && !MARK.test(x)).map(skeleton);
    if (w.some(x => !x)) throw new Error(`${key}: a word with no letters`);
    words += w.length; (suras[s - 1] ||= []).push(w.join(' '));
  }
  return { schema: 'quran-find', version: '1', words, suras: suras.map(x => x.join('|')) };
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const text = JSON.stringify(compute()) + '\n';
  if (process.argv.includes('--check')) {
    if (!existsSync(OUT) || readFileSync(OUT, 'utf8') !== text) { console.error('✗ site/data/quran/find.json is not what tools/gen-find.mjs writes'); process.exit(1); }
    console.log('✓ find.json matches the Tanzil text');
  } else { writeFileSync(OUT, text); console.log(`✓ find.json written (${(text.length / 1024).toFixed(0)} KB)`); }
}
