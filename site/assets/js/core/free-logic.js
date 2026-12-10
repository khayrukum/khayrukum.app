// «التسميع الحر» (FRE-01…): a recitation from anywhere in the Quran — its place is found from the words heard, then
// every piece heard is compared with the words that follow. Pure: no DOM, no audio, no storage (unit-tested).
// A word is a number g in the whole Quran (0 … 77432, pause marks are no words); data/quran/find.json holds them as
// the recitation check compares them (tools/gen-find.mjs).
import { compare, skeleton } from './recite-check.js';

// For finding a place only: a long vowel written or not is spelling (the mushaf's «الرحمٰن», the recogniser's
// «الرحمن»), so the words are keyed without them; a word of long vowels alone keeps itself.
const bare = x => x.replace(/[\u0627\u0648\u064A]/g, '') || x;

/** find.json → { w: the words, vs: [[sura, aya, first g, words]], vOf(g) → index in vs } */
export function makeIndex(find) {
  const w = [], vs = [];
  find.suras.forEach((text, si) => text.split('|').forEach((v, ai) => { const x = v.split(' '); vs.push([si + 1, ai + 1, w.length, x.length]); for (const y of x) w.push(y); }));
  const tri = new Map(), c = w.map(bare);
  for (let i = 0; i + 2 < w.length; i++) { const k = c[i] + ' ' + c[i + 1] + ' ' + c[i + 2]; const l = tri.get(k); if (l) l.push(i); else tri.set(k, [i]); }
  const vOf = g => { let a = 0, b = vs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (vs[m][2] <= g) a = m; else b = m - 1; } return a; };
  return { w, vs, tri, vOf };
}

// A place is taken when at least MIN runs of three words in a row lie on one line of the text and the next best line
// has LEAD fewer: look-alike verses share such runs, and a wrong place is worse than waiting for the next piece.
export const FIND = { min: 3, lead: 2, common: 40 };

/**
 * Where the heard words are in the Quran. H: skeletons of the words heard, in order.
 * → { g: the word of the text that the first matched heard word stands on, i: that heard word, hits, next } | null
 */
export function locate(idx, H) {
  const votes = new Map(), B = H.map(bare);
  for (let i = 0; i + 2 < B.length; i++) {
    const l = idx.tri.get(B[i] + ' ' + B[i + 1] + ' ' + B[i + 2]); if (!l || l.length > FIND.common) continue; // a run found in too many places says nothing
    for (const p of l) { const d = p - i, v = votes.get(d); if (v) { v.n++; } else votes.set(d, { n: 1, i }); }
  }
  // lines one or two words apart are the same place (a word dropped or doubled by the recogniser)
  let best = null, next = 0;
  const near = (a, b) => Math.abs(a - b) <= 2;
  const lines = [...votes].map(([d, v]) => ({ d, i: v.i, n: v.n })).sort((a, b) => b.n - a.n || a.d - b.d);
  for (const l of lines) l.sum = lines.filter(x => near(x.d, l.d)).reduce((n, x) => n + x.n, 0);
  for (const l of lines.sort((a, b) => b.sum - a.sum || b.n - a.n || a.d - b.d)) { if (!best) best = l; else if (!near(l.d, best.d)) { next = l.sum; break; } }
  if (!best || best.sum < FIND.min || best.sum - next < FIND.lead) return null;
  // the place begins at the first heard word that lies on the line or beside it (a word dropped in between shifts the line by one)
  const first = lines.filter(x => near(x.d, best.d)).sort((a, b) => a.i - b.i)[0];
  return { g: first.d + first.i, i: first.i, hits: best.sum, next };
}

export const WIN = 160, GAP = 50;

/**
 * One free recitation. → { feed(text) → { at, from, to, moved } | null, marks: Map g → 'o'|'n'|'w'|'m', pos, heard }
 * feed: a piece of sound as the recogniser wrote it. Before the place is known the pieces are kept and searched
 * together. After it, a piece is compared with the words that follow the last word judged; a piece that does not
 * fit there is searched for anew (the reader went elsewhere, or back to repeat): the later reading of a word wins.
 * Words skipped inside a piece are «missing»; so are the words between the last word judged and a place found a
 * little further on (GAP words): further than that the reader chose another place, nothing between is judged.
 */
export function session(idx) {
  const marks = new Map(), wait = []; let pos = -1, heard = 0;
  const skel = t => String(t || '').split(/\s+/).map(skeleton).filter(Boolean);
  // compare the heard words with the text from g; → words judged
  const judge = (g, H) => {
    const c = compare(idx.w.slice(g, g + WIN), H.join(' '), true);
    for (let k = 0; k < c.done; k++) marks.set(g + k, c.words[k].state === 'ok' ? 'o' : c.words[k].state[0]);
    return c;
  };
  const start = (H, loc) => {
    // the first matched word may come after a word or two the recogniser got wrong: begin with the verse when it is that near
    const v = idx.vs[idx.vOf(loc.g)], g = loc.g - v[2] <= Math.min(2, loc.i) ? v[2] : loc.g;
    const c = judge(g, H.slice(Math.max(0, loc.i - (loc.g - g))));
    return { g, c };
  };
  return {
    marks,
    get pos() { return pos; }, get heard() { return heard; },
    feed(text) {
      const H = skel(text); if (!H.length) return null; heard += H.length;
      if (pos < 0) {
        wait.push(...H); if (wait.length > 120) wait.splice(0, wait.length - 120);
        const loc = locate(idx, wait); if (!loc) return null;
        const { g, c } = start(wait, loc); wait.length = 0; pos = g + c.done;
        return { at: g, from: g, to: pos, moved: true };
      }
      const c0 = compare(idx.w.slice(pos, pos + WIN), H.join(' '), true), good = c0.words.slice(0, c0.done).filter(x => x.state === 'ok' || x.state === 'near').length;
      // it goes on from where it was: most of what was heard found its words there
      if (c0.done && good >= Math.max(1, 0.5 * Math.min(H.length, c0.done))) { const from = pos; judge(pos, H); pos += c0.done; return { at: from, from, to: pos, moved: false }; }
      const loc = locate(idx, H);
      if (!loc) { if (!c0.done) return null; const from = pos; judge(pos, H); pos += c0.done; return { at: from, from, to: pos, moved: false }; }
      const { g, c } = start(H, loc);
      if (g > pos && g - pos <= GAP) for (let k = pos; k < g; k++) if (!marks.has(k)) marks.set(k, 'm');
      const from = g > pos && g - pos <= GAP ? pos : g; pos = g + c.done;
      return { at: g, from, to: pos, moved: true };
    }
  };
}

/** The grade of a line of marks (as core/recite.js `gradeOf`, kept here so that the logic stays pure). */
export function gradeOf(marks) {
  const bad = [...marks].filter(c => c === 'w' || c === 'm').length, near = [...marks].filter(c => c === 'n').length;
  return !bad && near <= 1 ? 'ok' : bad <= Math.max(1, Math.round(marks.length / 10)) ? 'mid' : 'bad';
}

/** The verses every word of which was judged: [{ s, a, g, marks, grade }] in the order of the mushaf. */
export function verses(idx, marks) {
  const seen = new Set(), out = [];
  for (const g of marks.keys()) seen.add(idx.vOf(g));
  for (const v of [...seen].sort((a, b) => a - b)) {
    const [s, a, g0, n] = idx.vs[v]; let m = '';
    for (let k = 0; k < n; k++) { const c = marks.get(g0 + k); if (!c) { m = null; break; } m += c; }
    if (m) out.push({ s, a, g: g0, marks: m, grade: gradeOf(m) });
  }
  return out;
}
