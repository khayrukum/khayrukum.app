// Scores bench.json (tools/asr/bench.py) with the page's own comparison (core/recite-check.js).
//   node tools/asr/score.mjs bench.json
import fs from 'node:fs';
import { compare } from '../../site/assets/js/core/recite-check.js';

const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const by = new Map();
const bad = s => s === 'wrong' || s === 'missing';
for (const r of rows) {
  const res = compare(r.expected, r.heard);
  const k = `${r.model}|${r.case}`; if (!by.has(k)) by.set(k, { n: 0, words: 0, alarms: 0, clean: 0, caught: 0, took: 0, secs: 0, ex: [] });
  const g = by.get(k); g.n++; g.took += r.took; g.secs += r.secs;
  const others = res.words.filter((_, i) => i !== r.k);
  g.words += others.length; const al = others.filter(x => bad(x.state)).length; g.alarms += al; if (!al) g.clean++;
  if (r.k != null && bad(res.words[r.k].state)) g.caught++;
  if (al && g.ex.length < 4) g.ex.push(`${r.key}: heard «${r.heard}» → ${res.words.map(x => x.state[0]).join('')}`);
}
const lines = ['| model | case | clips | clips with no false alarm | false alarms per word | the changed word caught | speed (× real time) |', '|---|---|---|---|---|---|---|'];
for (const [k, g] of by) {
  const [m, c] = k.split('|');
  lines.push(`| ${m.split('/').pop()} | ${c} | ${g.n} | ${(100 * g.clean / g.n).toFixed(0)} % | ${(100 * g.alarms / g.words).toFixed(1)} % | ${c === 'del' || c === 'sub' ? (100 * g.caught / g.n).toFixed(0) + ' %' : '—'} | ${(g.took / g.secs).toFixed(2)} |`);
}
console.log(lines.join('\n'));
console.log('\nExamples of false alarms:');
for (const [k, g] of by) for (const e of g.ex) console.log(`- ${k}: ${e}`);
