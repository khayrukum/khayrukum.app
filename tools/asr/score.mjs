// Scores bench.json (tools/asr/bench.py) with the page's own comparison (core/recite-check.js).
//   node tools/asr/score.mjs bench.json [--by reader|origin] [--no-examples]
// --by reader (REC-14): one row per reader as well as per model and case — recordings from outside carry `reader`;
//   --by origin: the clips as recorded apart from those derived from them (phone, cut and replaced words)
// --no-examples: the tables only, without what the model heard (REC-14: members' recordings, whose run summary is public)
import fs from 'node:fs';
import { compare } from '../../site/assets/js/core/recite-check.js';

const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const BY = process.argv.includes('--by') ? process.argv[process.argv.indexOf('--by') + 1] : null;
const by = new Map();
const bad = s => s === 'wrong' || s === 'missing';
for (const r of rows) {
  // REC-19: an engine that marks the words itself (tools/asr/tilawa-check.mjs) gives `marks` instead of a text
  const res = r.marks ? { words: r.marks.map(state => ({ state })) } : compare(r.expected, r.heard);
  const k = `${r.model}|${r.case}${BY ? '|' + (r[BY] ?? '—') : ''}`; if (!by.has(k)) by.set(k, { n: 0, words: 0, alarms: 0, clean: 0, caught: 0, took: 0, secs: 0, unheard: 0, ex: [] });
  const g = by.get(k); g.n++; g.took += r.took; g.secs += r.secs;
  if (r.unheard) { g.unheard++; continue; }   // REC-19: an engine that never followed the clip: neither clean nor caught
  const inGap = i => r.gap && i >= r.gap[0] && i < r.gap[1];
  const others = res.words.filter((_, i) => i !== r.k && !inGap(i));
  g.words += others.length; const al = others.filter(x => bad(x.state)).length; g.alarms += al; if (!al) g.clean++;
  if (r.k != null && bad(res.words[r.k].state)) g.caught++;
  // a verse left out (PLN-21): caught when most of its words are marked
  if (r.gap) { const gw = res.words.slice(r.gap[0], r.gap[1]); if (gw.filter(x => bad(x.state)).length >= 0.8 * gw.length) g.caught++; }
  if (al && g.ex.length < 4) g.ex.push(`${r.key}: heard «${r.heard || '(marks)'}» → ${res.words.map(x => x.state[0]).join('')}`);
}
const lines = [`| model | case | ${BY ? BY + ' | ' : ''}clips | clips with no false alarm | false alarms per word | the changed word caught | speed (× real time) | not followed |`, `|---|---|${BY ? '---|' : ''}---|---|---|---|---|---|`];
for (const [k, g] of by) {
  const [m, c, who] = k.split('|');
  lines.push(`| ${m.replace(/^js\//, '')} | ${c} | ${BY ? who + ' | ' : ''}${g.n} | ${(100 * g.clean / g.n).toFixed(0)} % | ${(100 * g.alarms / g.words).toFixed(1)} % | ${c === 'del' || c === 'sub' || c === 'skipv' ? (100 * g.caught / g.n).toFixed(0) + ' %' : '—'} | ${(g.took / g.secs).toFixed(2)} | ${g.unheard || '—'} |`);
}
console.log(lines.join('\n'));
if (!process.argv.includes('--no-examples')) {
  console.log('\nExamples of false alarms:');
  for (const [k, g] of by) for (const e of g.ex) console.log(`- ${k}: ${e}`);
}
