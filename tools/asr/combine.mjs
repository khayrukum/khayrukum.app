// The «second opinion» of REC-05 (owner 2026-12-02: «لو قرأت بشكل مش واضح بيطلع غلط»): a word the comparison of what
// the model wrote (core/recite-check.js) marks wrong or missing is let off as «near» when the model, asked about the
// KNOWN word itself (bench.py --known: teacher forcing), finds it likely enough. For every model and text form, the
// table gives, at a few thresholds, how many correct clips are left with no false alarm and how often the cut or
// replaced word is still caught — the threshold the page uses is chosen from it.
//   node tools/asr/combine.mjs bench.json
import fs from 'node:fs';
import { compare } from '../../site/assets/js/core/recite-check.js';
const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter(r => r.known);
const bad = c => c === 'w' || c === 'm';
const TH = [null, -0.5, -1, -1.5, -2, -3, -4, -6];
const by = new Map();
for (const r of rows) {
  const base = compare(r.expected, r.heard).words.map(x => x.state[0]);
  for (const v of ['diac', 'plain']) {
    const sc = r.known[v]; if (!sc) continue;
    for (const th of TH) {
      const marks = base.map((c, i) => (th != null && bad(c) && sc[i] && sc[i][1] >= th ? 'n' : c));
      const k = `${r.model.split('/').pop()}|${v}|${th ?? 'off'}`; if (!by.has(k)) by.set(k, {});
      const g = by.get(k); const c = (g[r.case] = g[r.case] || { n: 0, clean: 0, caught: 0 }); c.n++;
      if (!marks.some((x, i) => i !== r.k && bad(x))) c.clean++;
      if (r.k != null && bad(marks[r.k])) c.caught++;
    }
  }
}
const pc = (a, b) => (b ? Math.round((100 * a) / b) + ' %' : '—');
console.log('| model | text | let off when mean log-prob ≥ | correct clean | phone clean | cut caught | replaced caught |\n|---|---|---|---|---|---|---|');
for (const [k, g] of by) {
  const [m, v, th] = k.split('|'); if (v === 'plain' && th === 'off') continue;
  console.log(`| ${m} | ${th === 'off' ? '— (as now)' : v} | ${th} | ${pc(g.ok?.clean, g.ok?.n)} | ${pc(g.phone?.clean, g.phone?.n)} | ${pc(g.del?.caught, g.del?.n)} | ${pc(g.sub?.caught, g.sub?.n)} |`);
}
