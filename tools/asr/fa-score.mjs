// REC-15 (handover task 4): forced alignment of the KNOWN text as the judge of each word, with no training. bench.py
// --fa lays the expected words on every clip (tools/asr/fa.py) and keeps per word [score, frames per letter, gop,
// gopmin, gopl]; a word left out is squeezed into a few frames, a word replaced fits the sound badly (low gop over the
// word, or over its letters only — gopl —, or one letter with a low gop: gopmin). Which of the three is used is
// chosen with the thresholds (rows of the first run have gop only).
//   alignment alone: a word is wrong when its gop (gopl, gopmin) is below G, or its frames per letter below F;
//   over the model: «and» marks a word only when both say so (fewer false alarms), «or» when either does.
// Two bases for «over the model»: the model's text alone (core/recite-check.js compare) and the page as it runs
// (compare, then the second opinion of rec/known.js at core/recite.js KNOWN_TH) — the like-for-like comparison.
// The thresholds are chosen on one half and the numbers given on the other: by reader when the rows have more than one
// (the numbers then hold for readers not seen), else by text (every other one, in order — the reader is on both sides,
// and a replaced word may come from a text of the other half). The aim is the worst of the four numbers as high as it
// can be. A clip that could not be aligned is not clean (correct clips) or counted apart (cut / replaced).
//   node tools/asr/fa-score.mjs bench.json
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compare } from '../../site/assets/js/core/recite-check.js';
import { KNOWN_TH } from '../../site/assets/js/core/recite.js';

export const GOP = [-0.5, -0.75, -1, -1.25, -1.5, -2, -2.5, -3, -4, -5, -6, -8, -10, -12];
export const FRAMES = [0, 1.25, 1.5, 2, 2.5, 3];
const CASES = ['ok', 'phone', 'del', 'sub'];
const STAT = { gop: 2, gopmin: 3, gopl: 4 };

const aligned = r => Array.isArray(r.fa) && r.fa.length === r.expected.length;

/** Per word: true when the alignment finds it wrong ([score, frames, gop, gopmin] per word, as bench.py --fa keeps
 * it; th.stat says which gop); null when the clip could not be aligned. */
export const faBad = (r, th) => (aligned(r) ? r.fa.map(w => w[STAT[th.stat ?? 'gop']] < th.gop || w[1] < th.frames) : null);

const isBad = w => w.state === 'wrong' || w.state === 'missing';

/** Per word: true when the model's text (compare) finds it wrong or missing. */
export const textBad = r => compare(r.expected, r.heard).words.map(isBad);

/** Per word, as the page marks it: compare, then a wrong or missing word let off as «near» when the model, asked about
 * the known word itself (bench.py / node-check.mjs --known), finds it likely enough (KNOWN_TH). A clip the bench did
 * not ask about (node-check.mjs asks up to 30 s) is judged by compare alone. */
export const pageBad = r => {
  const kn = r.known?.diac; if (!kn) return textBad(r);
  return compare(r.expected, r.heard).words.map((w, i) => isBad(w) && !(kn[i] && kn[i][1] >= KNOWN_TH));
};

/** The four numbers of a set of clips judged by `bad(row) → [bool per word] | null`: correct and phone clips with no
 * word wrongly marked (a clip that cannot be judged is not clean), cut and replaced words caught (a clip that cannot
 * be judged is counted in `skipped`, not in the share). */
export function rates(rows, bad) {
  const g = Object.fromEntries(CASES.map(c => [c, { n: 0, good: 0, skipped: 0 }]));
  for (const r of rows) {
    const c = g[r.case]; if (!c) continue;
    const b = bad(r);
    if (!b) { if (r.k == null) c.n++; else c.skipped++; continue; }
    c.n++;
    if (r.k == null ? !b.some(Boolean) : b[r.k]) c.good++;
  }
  const x = Object.fromEntries(CASES.map(c => [c, g[c].n ? g[c].good / g[c].n : null]));
  x.skipped = g.del.skipped + g.sub.skipped;
  return x;
}

const worst = x => Math.min(...CASES.map(c => x[c] ?? 1));
const sum = x => CASES.reduce((s, c) => s + (x[c] ?? 0), 0);

/** Two halves: [chosen on, measured on, how they were split]. */
export function halves(rows) {
  const readers = [...new Set(rows.map(r => r.reader).filter(Boolean))];
  const by = readers.length > 1 ? r => r.reader : r => `${r.reader ?? ''}|${r.key}`;
  const keys = [...new Set(rows.map(by))];
  const fit = new Set(keys.filter((_k, i) => i % 2 === 0));
  return [rows.filter(r => fit.has(by(r))), rows.filter(r => !fit.has(by(r))), readers.length > 1 ? 'reader' : 'text'];
}

/** The thresholds whose worst number is best on `rows` (ties: the best sum). */
export function choose(rows, judge) {
  const has = s => rows.some(r => aligned(r) && r.fa[0].length > STAT[s]);
  const stats = Object.keys(STAT).filter(has);
  let best = null;
  for (const stat of stats) for (const gop of GOP) for (const frames of FRAMES) {
    const th = { stat, gop, frames }, x = rates(rows, r => judge(r, th));
    if (!best || worst(x) > worst(best.x) || (worst(x) === worst(best.x) && sum(x) > sum(best.x))) best = { th, x };
  }
  return best;
}

const both = (a, b, op) => (a && b ? a.map((v, i) => op(v, b[i])) : null);
const and = (x, y) => x && y, or = (x, y) => x || y;
export const JUDGES = {
  'alignment alone': (r, th) => faBad(r, th),
  'model text and alignment': (r, th) => both(textBad(r), faBad(r, th), and),
  'page and alignment': (r, th) => both(pageBad(r), faBad(r, th), and),
  'page or alignment': (r, th) => both(pageBad(r), faBad(r, th), or)
};

export function report(all) {
  const pc = v => (v == null ? '—' : Math.round(100 * v) + ' %');
  const thText = th => `${th.stat} ≥ ${th.gop}${th.frames ? `, frames ≥ ${th.frames}` : ''}`;
  const line = (m, how, th, x) => `| ${m} | ${how} | ${th} | ${CASES.map(c => pc(x[c])).join(' | ')} | ${x.skipped} |`;
  const head = ['| model | judged by | thresholds | correct clean | phone clean | cut caught | replaced caught | cut / replaced not aligned |', '|---|---|---|---|---|---|---|---|'];
  const out = [];
  for (const m of [...new Set(all.map(r => r.model))]) {
    const mine = all.filter(r => r.model === m), name = String(m).split('/').pop();
    const [fit, test, split] = halves(mine);
    if (!fit.some(aligned)) { out.push(`Forced alignment as the judge (REC-15), ${String(m).split('/').pop()}: no aligned clip in the half that chooses the thresholds — no table.`); continue; }
    const chosen = Object.fromEntries(Object.entries(JUDGES).map(([how, judge]) => [how, choose(fit, judge).th]));
    const origins = [...new Set(mine.map(r => r.origin).filter(Boolean))];
    out.push(`Forced alignment as the judge (REC-15), ${name}: ${mine.filter(aligned).length} of ${mine.length} clips aligned. ` +
      `Thresholds chosen on half the ${split === 'reader' ? 'readers' : 'texts'}, numbers from the other half` +
      (split === 'reader' ? ' (readers not seen when choosing).' : ' (the same reader on both sides: the numbers hold for the readers measured).'));
    for (const o of origins.length > 1 ? [null, ...origins] : [null]) {
      const rows = o ? test.filter(r => r.origin === o) : test;
      out.push('', o ? `Only the clips ${o === 'recorded' ? 'as recorded' : 'derived from them (phone; cut and replaced at the word times of the alignment)'} (\`origin: ${o}\`):` : '', ...head);
      out.push(line(name, 'model text alone (compare)', '—', rates(rows, textBad)));
      if (rows.some(r => r.known?.diac)) out.push(line(name, `the page: model text and second opinion at ${KNOWN_TH}`, '—', rates(rows, pageBad)));
      for (const [how, judge] of Object.entries(JUDGES)) {
        if (how.startsWith('page') && !rows.some(r => r.known?.diac)) continue;
        out.push(line(name, how, thText(chosen[how]), rates(rows, r => judge(r, chosen[how]))));
      }
    }
    out.push('');
  }
  return out.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  console.log(report(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))));
}
