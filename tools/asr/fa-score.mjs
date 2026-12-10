// REC-15 (handover task 4): forced alignment of the KNOWN text as the judge of each word, with no training. bench.py
// --fa lays the expected words on every clip (tools/asr/fa.py) and keeps per word [score, frames per letter, gop]; a
// word left out is squeezed into a few frames, a word replaced fits the sound badly (low gop).
//   (a) alignment alone: a word is wrong when its gop is below G, or its frames per letter below F;
//   (b) alignment as a second opinion over the model's text (core/recite-check.js compare): a word is wrong when both
//       say so («and»: fewer false alarms), or when either does («or»: more mistakes caught).
// G and F are chosen on half the texts (every other one, in order) and the numbers given on the other half: they are
// never measured on what they were chosen with. The aim is the worst of the four numbers as high as it can be.
//   node tools/asr/fa-score.mjs bench.json
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compare } from '../../site/assets/js/core/recite-check.js';

export const GOP = [-0.5, -0.75, -1, -1.25, -1.5, -2, -2.5, -3, -4];
export const FRAMES = [0, 1.25, 1.5, 2, 2.5, 3];
const CASES = ['ok', 'phone', 'del', 'sub'];

/** Per word: true when the alignment finds it wrong ([score, frames, gop] per word, as bench.py --fa keeps it). */
export const faBad = (fa, th) => fa.map(([, frames, gop]) => gop < th.gop || frames < th.frames);

/** Per word: true when the model's text (compare) finds it wrong or missing. */
export const textBad = r => compare(r.expected, r.heard).words.map(w => w.state === 'wrong' || w.state === 'missing');

/** The four numbers of a set of clips judged by `bad(row) → [bool per word]`: correct and phone clips with no word
 * wrongly marked, cut and replaced words caught. */
export function rates(rows, bad) {
  const g = Object.fromEntries(CASES.map(c => [c, { n: 0, good: 0 }]));
  for (const r of rows) {
    const c = g[r.case]; if (!c) continue;
    const b = bad(r); c.n++;
    if (r.k == null ? !b.some(Boolean) : b[r.k]) c.good++;
  }
  return Object.fromEntries(CASES.map(c => [c, g[c].n ? g[c].good / g[c].n : null]));
}

const worst = x => Math.min(...CASES.map(c => x[c] ?? 1));
const sum = x => CASES.reduce((s, c) => s + (x[c] ?? 0), 0);

/** The texts split in two, every other one in the order they come: [chosen on, measured on]. */
export function halves(rows) {
  const keys = [...new Set(rows.map(r => `${r.reader ?? ''}|${r.key}`))];
  const fit = new Set(keys.filter((_k, i) => i % 2 === 0));
  return [rows.filter(r => fit.has(`${r.reader ?? ''}|${r.key}`)), rows.filter(r => !fit.has(`${r.reader ?? ''}|${r.key}`))];
}

/** The thresholds whose worst number is best on `rows` (ties: the best sum). */
export function choose(rows, judge) {
  let best = null;
  for (const gop of GOP) for (const frames of FRAMES) {
    const th = { gop, frames }, x = rates(rows, r => judge(r, th));
    if (!best || worst(x) > worst(best.x) || (worst(x) === worst(best.x) && sum(x) > sum(best.x))) best = { th, x };
  }
  return best;
}

const JUDGES = {
  'alignment alone': (r, th) => faBad(r.fa, th),
  'model text and alignment': (r, th) => { const t = textBad(r), f = faBad(r.fa, th); return t.map((b, i) => b && f[i]); },
  'model text or alignment': (r, th) => { const t = textBad(r), f = faBad(r.fa, th); return t.map((b, i) => b || f[i]); }
};

export function report(all) {
  const rows = all.filter(r => Array.isArray(r.fa) && r.fa.length === r.expected.length);
  const pc = v => (v == null ? '—' : Math.round(100 * v) + ' %');
  const line = (m, how, th, x) => `| ${m} | ${how} | ${th} | ${CASES.map(c => pc(x[c])).join(' | ')} |`;
  const out = [`Forced alignment as the judge (REC-15): ${rows.length} of ${all.length} rows aligned. Thresholds chosen on half the texts, numbers from the other half.`, '',
    '| model | judged by | thresholds | correct clean | phone clean | cut caught | replaced caught |', '|---|---|---|---|---|---|---|'];
  for (const m of [...new Set(rows.map(r => r.model))]) {
    const [fit, test] = halves(rows.filter(r => r.model === m)), name = String(m).split('/').pop();
    out.push(line(name, 'model text (as now)', '—', rates(test, textBad)));
    for (const [how, judge] of Object.entries(JUDGES)) {
      const { th } = choose(fit, judge);
      out.push(line(name, how, `gop ≥ ${th.gop}${th.frames ? `, frames ≥ ${th.frames}` : ''}`, rates(test, r => judge(r, th))));
    }
  }
  return out.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  console.log(report(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))));
}
