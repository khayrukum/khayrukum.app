// The grade of a whole page (PLN-21, core/recite.js gradeOfPage) on the page cases of tools/asr/bench.py --pages:
// how many pages recited correctly get «متقن», and how many with a word cut or a verse left out are not let through.
//   node tools/asr/page-grade.mjs pages-<model>.json
import fs from 'node:fs';
import { compare } from '../../site/assets/js/core/recite-check.js';
import { gradeOfPage, PAGE_TH } from '../../site/assets/js/core/recite-page.js';

const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const by = new Map();
for (const r of rows) {
  const res = compare(r.expected, r.heard);
  // REC-08: heard piece by piece, a page gets the second opinion too (let off at −1, core/recite.js KNOWN_TH)
  const marks = res.words.map((x, i) => (/^[wm]/.test(x.state) && r.known?.diac?.[i]?.[1] >= -1 ? 'n' : x.state[0])).join('');
  const share = [...marks].filter(c => c === 'w' || c === 'm').length / marks.length;
  const g = gradeOfPage(marks);
  if (!by.has(r.case)) by.set(r.case, { n: 0, ok: 0, mid: 0, bad: 0, shares: [] });
  const b = by.get(r.case); b.n++; b[g]++; b.shares.push(share);
}
const pc = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
console.log(`Page grade (ok ≤ ${PAGE_TH.ok * 100} % words marked, bad > ${PAGE_TH.mid * 100} %, or a run of ${PAGE_TH.run} missing words with > ${PAGE_TH.runBad * 100} %):\n`);
console.log('| case | pages | متقن | متردد | ضعيف | words marked: median | 90th percentile |\n|---|---|---|---|---|---|---|');
for (const [c, b] of by) console.log(`| ${c} | ${b.n} | ${b.ok} | ${b.mid} | ${b.bad} | ${(100 * pc(b.shares, .5)).toFixed(1)} % | ${(100 * pc(b.shares, .9)).toFixed(1)} % |`);
