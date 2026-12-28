// Checking a recitation that was heard by a speech recogniser against the text that was expected (REC-01…03).
// The recogniser writes ordinary spelling without marks and makes mistakes of its own, so the comparison is forgiving
// in what cannot be a mistake of the reader (spelling of the mushaf, long vowels, hamza seats, joined or split words)
// and strict in the rest: every expected word ends as heard, close, different or not heard.
// Pure functions: no DOM, no audio. The text itself is never changed (LIC-01); only a copy is simplified to compare.


/** Skeleton of a word for comparison: marks dropped, forms of a letter that sound the same made one. */
export function skeleton(w) {
  return w
    // dagger alef is a long a
    .replace(/\u0670/g, '\u0627')
    .replace(/[\u0671\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A').replace(/\u0621/g, '')
    .replace(/[^\u0621-\u063F\u0641-\u064A]/g, '');
}

// A long vowel written or not is spelling, not recitation: cheap to add or drop.
const WEAK = new Set(['\u0627', '\u0648', '\u064A']);
/** Distance between two skeletons, 0 = the same, 1 = nothing in common. */
export function distance(a, b) {
  if (a === b) return 0;
  const n = a.length, m = b.length; if (!n || !m) return 1;
  let prev = new Array(m + 1), cur = new Array(m + 1);
  const cost = c => (WEAK.has(c) ? 0.3 : 1);
  prev[0] = 0; for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + cost(b[j - 1]);
  for (let i = 1; i <= n; i++) {
    cur[0] = prev[0] + cost(a[i - 1]);
    for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + cost(a[i - 1]), cur[j - 1] + cost(b[j - 1]), prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    [prev, cur] = [cur, prev];
  }
  return Math.min(1, prev[m] / Math.max(n, m));
}

export const OK = 0.12, NEAR = 0.34, JOIN = 0.15;

/**
 * Compare the expected words (as stored, with marks) with what was heard (plain text).
 * → { words: [{ w, state: 'ok'|'near'|'wrong'|'missing', heard }], extra: [heard words that fit nowhere], score 0…1 }
 * A heard word may stand for two expected words and the other way round (the recogniser joins and splits freely).
 * `open`: see `done` below. `tight`: see «one expected word heard as two» below.
 * `hole` (REC-28, rec/live.js): the places among the heard words where sound was not heard — expected words are passed
 * over there for less, so that what was heard after it finds its own words: almost nothing while `open`; 0.6 of a word
 * in the whole comparison (what a surplus word costs; measured on 1,774 losses), the words after the last one heard too (else what was heard would be moved to the end), so
 * that a heard word is neither carried far into the gap nor dropped for one skipped after it. Each word gets `j`, the
 * place of what was heard as it.
 */
export function compare(expected, heardText, open, tight, hole) {
  const E = expected.map(skeleton), H = heardText.split(/\s+/).map(skeleton).filter(Boolean);
  const n = E.length, m = H.length, MISS = 1, EXTRA = 0.6;
  const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity)), B = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
  D[0][0] = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const d = D[i][j]; if (d === Infinity) continue;
    const go = (i2, j2, c, how) => { if (d + c < D[i2][j2]) { D[i2][j2] = d + c; B[i2][j2] = [i, j, how, c]; } };
    if (i < n) go(i + 1, j, hole?.size && (hole.has(j) || (!open && j === m)) ? (open ? 0.001 : EXTRA) : MISS, 'miss');
    if (j < m) go(i, j + 1, EXTRA, 'extra');
    // `tight`: a heard word that is not the expected one costs more as that word than as a surplus word — unrelated
    // words are often 0.5–0.7 apart, and words repeated at the end of a piece were taken for the words to come
    if (i < n && j < m) { const d1 = distance(E[i], H[j]); go(i + 1, j + 1, tight && d1 > NEAR ? Math.max(d1, 0.8) : d1, 'one'); }
    // two expected words heard as one: only when it is plainly both of them — a looser rule would hide a skipped word
    if (i + 1 < n && j < m) { const d2 = distance(E[i] + E[i + 1], H[j]); if (d2 <= JOIN) go(i + 2, j + 1, 2 * d2 + 0.05, 'two-one'); }
    // one expected word heard as two: no word can hide there
    // `tight` (FRE: a long recitation, where words are repeated after a breath): only when the two heard words do
    // make the expected one — else two surplus words would be glued onto the next word as «wrong»
    if (i < n && j + 1 < m) { const d2 = distance(E[i], H[j] + H[j + 1]); if (!tight || d2 <= NEAR) go(i + 1, j + 2, d2 + 0.05, 'one-two'); }
  }
  const words = expected.map(w => ({ w, state: 'missing', heard: '' })), extra = [];
  const state = d => (d <= OK ? 'ok' : d <= NEAR ? 'near' : 'wrong');
  // open (REC-08): the recitation is still going on — the words after the last one heard are not «missing» yet;
  // `done` words are judged
  let done = n; if (open) { done = 0; for (let i = 1; i <= n; i++) if (D[i][m] < D[done][m]) done = i; }
  for (let i = done, j = m; i || j;) {
    const [pi, pj, how, c] = B[i][j];
    if (how === 'extra') extra.unshift(H[pj]);
    else if (how === 'one') words[pi] = { w: expected[pi], state: state(c), heard: H[pj] };
    else if (how === 'two-one') { const s = state((c - 0.05) / 2); words[pi] = { w: expected[pi], state: s, heard: H[pj] }; words[pi + 1] = { w: expected[pi + 1], state: s, heard: H[pj] }; }
    else if (how === 'one-two') words[pi] = { w: expected[pi], state: state(c - 0.05), heard: H[pj] + ' ' + H[pj + 1] };
    for (let k = pi; k < i; k++) words[k].j = pj;
    i = pi; j = pj;
  }
  const good = words.filter(x => x.state === 'ok' || x.state === 'near').length;
  return { words, extra, done, score: n ? good / n : 0 };
}

/**
 * REC-28: the places of the matched words of a comparison, and the last of them that a lost span can follow: a lone
 * last one, words unmatched before it, may be a word of the span misheard. → index of an expected word, or -1
 */
export const matched = c => c.words.flatMap((x, i) => ('on'.includes(x.state[0]) ? [i] : []));
export function before(c, m) {
  const a = m.at(-1) ?? -1; if (a < 0) return a;
  const i = m.findIndex(k => c.words[k].j === c.words[a].j);
  return m[i] > 0 && m[i - 1] !== m[i] - 1 ? (m[i - 1] ?? -1) : a;
}

/** REC-28: how many words at the head of `w` are words said again: the last ones of `prev`, or its own next ones. */
export function again(w, prev) {
  const same = (x, n) => w.slice(0, n).every((y, i) => y === x[i]);
  let r = Math.min(4, w.length); while (r && !(r <= prev.length && same(prev.slice(-r), r)) && !same(w.slice(r), r)) r--;
  return r;
}
