// Precomputes, for every verse, how many of its last words (k >= 3) make a phrase that occurs exactly once in the
// whole Quran, so the app can ask "what comes after this verse?" without hand-written questions.
// Same comparison as tests/unit/prompt-unique.test.mjs (marks skipped, words normalised, one stream for the Quran).
// The phrase may reach back into earlier verses of the same sura but never crosses the sura start; 0 = none unique.
// Usage: node tools/gen-next-prompts.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { loadTanzil, ROOT } from '../tests/lib/tanzil.mjs';
import { join } from 'node:path';

const OUT = join(ROOT, 'site/data/quran/next-prompts.json');
const MIN = 3;
const MARK = /^[ۖ-ۭ]+$/u;
const norm = w => w.replace(/[ً-ٰٟۖ-ۭـۥۦ]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ءؤئ]/g, '');

export function compute() {
  const tz = loadTanzil();
  const words = [], ends = []; // ends: [sura, aya, index of the verse's last word, index of the sura's first word]
  let curSura = 0, suraStart = 0;
  for (const [key, v] of tz.verses) {
    const [s, a] = key.split(':').map(Number);
    if (s !== curSura) { curSura = s; suraStart = words.length; }
    for (const w of v.split(' ')) if (w && !MARK.test(w)) { const n = norm(w); if (n) words.push(n); }
    ends.push([s, a, words.length - 1, suraStart]);
  }
  const text = ' ' + words.join(' ') + ' ';
  // character offset of each word start inside `text` (offset[i] points at the word, preceded by a space)
  const off = new Array(words.length + 1); let p = 1;
  for (let i = 0; i < words.length; i++) { off[i] = p; p += words[i].length + 1; }
  const k = {}; let zeros = 0, three = 0, max = 0, maxKey = '', reach = 0;
  const total = ends.length;
  ends.forEach(([s, a, last, start], idx) => {
    (k[s] ||= []);
    let val = 0;
    if (idx !== total - 1) {
      const avail = last - start + 1, from = Math.min(MIN, avail);
      const endOff = off[last] + words[last].length; // exclusive end of the last word
      for (let n = from; n <= avail; n++) {
        const phrase = ' ' + text.slice(off[last - n + 1], endOff) + ' ';
        const i1 = text.indexOf(phrase);
        if (text.indexOf(phrase, i1 + 1) === -1) { val = n; break; }
      }
    }
    k[s].push(val);
    if (val === 0) zeros++; else if (val === MIN) three++;
    if (val > max) { max = val; maxKey = s + ':' + a; }
  });
  return { k, total, zeros, three, max, maxKey };
}

export function render(k) {
  const lines = Object.keys(k).map(s => `    "${s}": [${k[s].join(',')}]`);
  return '{\n  "schema": "next-prompts",\n  "version": "1.0",\n' +
    '  "note": "Computed by tools/gen-next-prompts.mjs from the Tanzil text; k[s][a-1] = how many last words ending at verse a of sura s occur once in the Quran (may reach into earlier verses of the sura; 0 = none).",\n' +
    `  "min": ${MIN},\n  "k": {\n` + lines.join(',\n') + '\n  }\n}\n';
}

const r = compute(), out = render(r.k);
if (process.argv.includes('--check')) {
  let disk = null; try { disk = readFileSync(OUT, 'utf8'); } catch { /* missing */ }
  if (disk !== out) { console.error('✗ site/data/quran/next-prompts.json is out of date: run node tools/gen-next-prompts.mjs'); process.exit(1); }
  console.log(`✓ next-prompts.json up to date (${r.total} verses)`);
} else {
  writeFileSync(OUT, out);
  console.log(`next-prompts: ${r.total} verses, ${r.three} with k=3, max k=${r.max} at ${r.maxKey}, ${r.zeros} with 0 -> site/data/quran/next-prompts.json`);
}
