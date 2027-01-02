// The «second opinion» of REC-05 (owner 2026-12-02: «لو قرأت بشكل مش واضح بيطلع غلط»): a word the comparison of what
// the model wrote (core/recite-check.js) marks wrong or missing is let off as «near» when the model, asked about the
// KNOWN word itself (bench.py --known: teacher forcing), finds it likely enough. For every model and text form, the
// table gives, at a few thresholds, how many correct clips are left with no false alarm and how often the cut or
// replaced word is still caught — the threshold the page uses is chosen from it.
// Every clip counts (REC-17). Heard piece by piece (rec/live.js, node-check.mjs --live), the second opinion is asked
// only about words marked wrong or missing, so a clip with none has no `known`: it is judged by the comparison alone,
// as the page judges it — leaving it out counted only clips that already had a false alarm («0 % clean», 2026-12-12).
//   node tools/asr/combine.mjs bench.json
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compare } from '../../site/assets/js/core/recite-check.js';

const bad = c => c === 'w' || c === 'm';
export const TH = [null, -0.5, -1, -1.5, -2, -3, -4, -6];

/** rows (bench.json, js-*.json, live-*.json) → Map «model|text|threshold» → { case: { n, clean, caught } }. A row with
 * no `known` at all counts with the comparison's marks for every text form the file has; a row whose `known` lacks a
 * form (whole clips over 30 s, the model not asked) is left out of that form only. */
export function combine(rows) {
  const forms = ['diac', 'plain'].filter(v => rows.some(r => r.known?.[v]));
  const by = new Map();
  for (const r of rows) {
    const base = compare(r.expected, r.heard).words.map(x => x.state[0]);
    for (const v of forms) {
      const sc = r.known ? r.known[v] : []; if (!sc) continue;
      for (const th of TH) {
        const marks = base.map((c, i) => (th != null && bad(c) && sc[i] && sc[i][1] >= th ? 'n' : c));
        const k = `${r.model.split('/').pop()}|${v}|${th ?? 'off'}`; if (!by.has(k)) by.set(k, {});
        const g = by.get(k); const c = (g[r.case] = g[r.case] || { n: 0, clean: 0, caught: 0 }); c.n++;
        if (!marks.some((x, i) => i !== r.k && bad(x))) c.clean++;
        if (r.k != null && bad(marks[r.k])) c.caught++;
      }
    }
  }
  return by;
}

export function table(by) {
  const pc = (a, b) => (b ? Math.round((100 * a) / b) + ' %' : '—');
  const out = ['| model | text | let off when mean log-prob ≥ | correct clean | phone clean | cut caught | replaced caught |', '|---|---|---|---|---|---|---|'];
  for (const [k, g] of by) {
    const [m, v, th] = k.split('|'); if (v === 'plain' && th === 'off') continue;
    out.push(`| ${m} | ${th === 'off' ? '— (as now)' : v} | ${th} | ${pc(g.ok?.clean, g.ok?.n)} | ${pc(g.phone?.clean, g.phone?.n)} | ${pc(g.del?.caught, g.del?.n)} | ${pc(g.sub?.caught, g.sub?.n)} |`);
  }
  return out.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  console.log(table(combine(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')))));
}
