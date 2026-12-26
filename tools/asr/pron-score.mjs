// REC-19: Tilawa's «Pronunciation Mode» (tools/asr/tilawa-check.mjs --pron) on the clips — every clip is recited
// correctly by the reciter (the cases «ok», «phone»; «del» and «sub» change words, not their sound), so every note is
// a false alarm: clips with none, notes per word, and which rules raise them. Catching real tajweed mistakes needs
// clips that make them (not in this set).
//   node tools/asr/pron-score.mjs tilawa-pron.json
import fs from 'node:fs';

const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter(r => r.pron && !r.unheard);   // a clip never followed has no notes to count
const by = new Map(), cls = new Map();
for (const r of rows) {
  if (!by.has(r.case)) by.set(r.case, { n: 0, clean: 0, notes: 0, words: 0 });
  const g = by.get(r.case); g.n++; g.words += r.expected.length; g.notes += r.pron.length; if (!r.pron.length) g.clean++;
  if (r.case === 'ok' || r.case === 'phone') for (const p of r.pron) cls.set(p.cls, (cls.get(p.cls) || 0) + 1);
}
const lines = ['| model | case | clips | clips with no pronunciation note | notes per word |', '|---|---|---|---|---|'];
for (const [c, g] of by) lines.push(`| ${rows[0]?.model ?? '—'} | ${c} | ${g.n} | ${(100 * g.clean / g.n).toFixed(0)} % | ${(100 * g.notes / g.words).toFixed(1)} % |`);
lines.push('', 'Notes on correct recitation («ok», «phone»), by rule: ' + ([...cls].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'));
console.log(lines.join('\n'));
