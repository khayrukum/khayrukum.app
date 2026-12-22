// REC-19: what the score table does not show of a Tilawa run (tools/asr/tilawa-check.mjs): clips it never followed,
// how soon it locked onto the verse, and a few changed words it did not mark, with what it did report.
//   node tools/asr/tilawa-detail.mjs tilawa.json
import fs from 'node:fs';

const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const med = a => (a.length ? a.sort((x, y) => x - y)[a.length >> 1] : '—');
const lines = ['| case | clips | never followed | locked on the verse after (median ms) |', '|---|---|---|---|'];
for (const c of [...new Set(rows.map(r => r.case))]) {
  const g = rows.filter(r => r.case === c);
  lines.push(`| ${c} | ${g.length} | ${g.filter(r => r.unheard).length} | ${med(g.filter(r => r.lockedMs != null).map(r => r.lockedMs))} |`);
}
const missed = rows.filter(r => (r.case === 'del' || r.case === 'sub') && r.k != null && !r.unheard && r.marks[r.k] === 'right');
lines.push('', `Changed words not marked: ${missed.length}. Examples (case, verse, changed word, what it reported):`);
for (const r of missed.slice(0, 8)) lines.push(`- ${r.case} ${r.key} word ${r.k + 1} of ${r.expected.length}: ${(r.raw || []).map(x => x.join(' ')).join('; ') || 'nothing'}${r.added ? `; added words ${r.added}` : ''}`);
console.log(lines.join('\n'));
