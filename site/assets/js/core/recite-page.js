// The grade of a whole page recited (PLN-21) from its word marks (o right, n near, w wrong, m missing), also after the
// reader changed one. No DOM: used by the plan page and by tools/asr/page-grade.mjs.

// PLN-21: a whole page heard in 30 s windows leaves some words marked even when it was recited correctly. asr-bench
// --pages, 2026-12-05 (Minshawi, 18 pages of m01/m05/m61, the page's own code and 8-bit model): words marked on pages
// recited correctly — median 1.7 %, 90th percentile 9.7 % (over a phone 2.8 % / 10.8 %); with a verse left out —
// median 11 %, and a run of missing words on 17 of 18 pages. One word cut out is not told apart on a whole page (it is
// on one verse, REC-03). So: «متقن» up to 4 %; «ضعيف» only above 15 %, or a verse left out above 8 %; else «متردد».
// REC-08 (2026-12-08): heard piece by piece at the reciter's pauses, with the second opinion per piece, the same pages
// do better (correct pages: 90th percentile 6.5 %, «متقن» 15 of 18 against 11); the thresholds stay.
export const PAGE_TH = { ok: 0.04, mid: 0.15, run: 5, runBad: 0.08 };

/** A whole page: a share of marked words; a run of missing words (a verse left out) is never «متقن». */
export function gradeOfPage(marks) {
  const n = marks.length || 1, bad = [...marks].filter(c => c === 'w' || c === 'm').length / n;
  const run = Math.max(0, ...(marks.match(/m+/g) || []).map(x => x.length));
  if (run >= PAGE_TH.run) return bad > PAGE_TH.runBad ? 'bad' : 'mid';
  return bad <= PAGE_TH.ok ? 'ok' : bad <= PAGE_TH.mid ? 'mid' : 'bad';
}
