// «التسميع الحر» (FRE-01…): a recitation from anywhere in the Quran — its place is found from the words heard, then
// every piece heard is compared with the words that follow. Pure: no DOM, no audio, no storage (unit-tested).
// A word is a number g in the whole Quran (0 … 77432, pause marks are no words); data/quran/find.json holds them as
// the recitation check compares them (tools/gen-find.mjs).
import { compare, skeleton, distance, matched, before, again, NEAR } from './recite-check.js';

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
  const at = (su, a) => vs.find(v => v[0] === su && v[1] === a), v97 = at(23, 97), v98 = at(16, 98);
  return { w, vs, tri, vOf, basm: w.slice(0, 4), isti: [w[v97[2] + 2], ...w.slice(v98[2] + v98[3] - 4, v98[2] + v98[3])] };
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

export const WIN = 160, GAP = 50, BACK = 24, AWAY = 6, REP = 200;
export const LOSTW = 80; // the most words one lost piece can hold (a piece is at most 25 s, rec/live.js)

// What a reader says that is no word of the text where he is: the isti'adha anywhere, the basmala between two suras.
// Their words are taken from the text itself (makeIndex): the basmala is 1:1; the isti'adha is the third word of 23:97
// and the last four of 16:98.
const like = (a, b) => distance(a, b) <= NEAR;
// H without every run P; `at`: for each word kept, where it stood in H
const without = (H, P, at) => { const out = []; for (let i = 0; i < H.length; i++) { if (i + P.length <= H.length && P.every((x, k) => like(x, H[i + k]))) { i += P.length - 1; continue; } out.push(H[i]); at?.push(i); } return out; };

/**
 * One free recitation. → { feed(text) → { at, from, to, moved } | null, close(), marks: Map g → 'o'|'n'|'w'|'m', pos, heard }
 * feed: a piece of sound as the recogniser wrote it. Before the place is known the pieces are kept and searched
 * together. After it a piece is compared with the words that follow the last word judged (FRE-04):
 * - words repeated from before a breath are not judged again as new words; the basmala between two suras and the
 *   isti'adha are no words of the text;
 * - a piece that does not fit there is looked for near by (BACK words back — the reader repeats, the later reading
 *   of a word wins — to GAP words on), then anywhere; one that is found nowhere is not judged at all: it is kept
 *   and looked for together with the next piece (a noise, a word to someone, something the recogniser made up);
 * - words skipped inside a piece are «missing»; so are the words between the last word judged and a place found
 *   a little further on, unless pieces were left unplaced in between (those may have been these words).
 * lost(): a piece was not heard here (REC-28). Its span begins after the last word matched (`hit`) and ends before
 *   the first two words in a row matched by a later piece (a piece of one word alone does not): what is between is «u»
 *   (not heard). A landing more than LOSTW words on for each piece lost is not its doing: nothing between is «u».
 *   Words heard again from before it, or words that also come later (a refrain), do not say where it ended.
 * missed: a part was lost where no word could be called «u», and was not recited again.
 * close(): the recitation ended — a last verse left with one or two words not judged is closed (they were not
 * heard as its words).
 */
export function session(idx) {
  const marks = new Map(), wait = []; let pos = -1, heard = 0, away = null, gap = 0, holed = false, hit = -1, tail = false, rep = 0, last = [];
  const miss = []; // for such a part: a word that is heard if it was recited again
  // gap: pieces lost since the place was last sure; holed: one was lost among those kept to be placed together; tail: nothing matched after the last one
  const skel = t => String(t || '').split(/\s+/).map(skeleton).filter(Boolean);
  const good = c => c.words.slice(0, c.done).filter(x => x.state === 'ok' || x.state === 'near').length;
  // (a piece cannot go further than about twice its words: a shorter window is the same result, sooner)
  const cmp = (g, H) => compare(idx.w.slice(g, g + Math.min(WIN, 2 * H.length + 12)), H.join(' '), true, true, gap && g === pos ? new Set([0]) : undefined); // after a lost piece the words before these cost nothing
  // it fits: half of what was heard found its words, and of the words judged at most half are not right
  const fits = (c, H) => c.done > 0 && good(c) >= Math.max(1, 0.5 * H.length) && good(c) >= 0.5 * c.done;
  const unsure = k => /^[on]$/.test(marks.get(k)) || marks.set(k, 'u');
  // `lead`: words not heard at the head of the piece are left unjudged — a piece before it found no place, and may have been them
  const put = (g, c, lead, hole, first) => { // first: a piece was lost before the place was known
    const ok = k => k < c.done && g + k > hit && 'on'.includes(c.words[k].state[0]); // f: where the lost span ends
    let f = -1, l = -1; for (let k = 0; k < c.done; k++) if ('on'.includes(c.words[k].state[0])) { if (f < 0 && ok(k) && ok(k + 1)) f = k; l = k; }
    // (words said again at the head of the piece do not end the span where they would leave words unmatched)
    if (gap && rep && !hole && !first && f >= 0 && c.words.slice(f, l).some((x, k) => !ok(f + k))) f = c.words.findIndex((x, k) => x.j >= rep && ok(k) && ok(k + 1));
    for (let k = 0; k < c.done; k++) {
      const x = c.words[k].state, t = g + k; lead &&= x === 'missing';
      if (gap && !(first && lead) && (f < 0 || k < f) && (t > hit || x === 'missing')) unsure(t);
      else if (!lead) marks.set(t, x === 'ok' ? 'o' : hole && x !== 'near' ? 'u' : x[0]);
    }
    if (f >= 0) { tail = false; if (gap && !idx.w.slice(g + f + 1, g + l + REP).join(' ').includes(idx.w.slice(g + f, g + l + 1).join(' '))) gap = 0; }
    if (first) { gap = 0; tail = false; }
    if (!gap && l >= 0) hit = g + before(c, matched(c).filter(k => k <= l));
    holed = false;
  };
  // the words between the last word judged and a place found further on (not when pieces wait: they may have been these)
  const skip = g => {
    if (gap && g - pos > LOSTW * gap) { miss.push(hit + 1); gap = 0; tail = false; } // (more than the lost pieces could hold)
    const from = gap ? hit + 1 : pos; if (!wait.length && g > from && (gap || g - pos <= GAP)) for (let k = from; k < g; k++) if (gap) unsure(k); else if (!marks.has(k)) marks.set(k, 'm'); };
  // a sura begins within the words ahead (not the Fatiha, whose basmala is its first verse; not at-Tawba)
  const suraAhead = (g, n) => { for (let v = idx.vOf(g); v < idx.vs.length && idx.vs[v][2] < g + n; v++) if (idx.vs[v][1] === 1 && idx.vs[v][2] >= g && idx.vs[v][0] !== 1 && idx.vs[v][0] !== 9) return true; return false; };
  const start = (H, loc) => {
    const first = pos < 0 && gap > 0;
    // the first matched word may come after a word or two the recogniser got wrong: begin with the verse when it is that near
    const v = idx.vs[idx.vOf(loc.g)], g = loc.g - v[2] <= Math.min(2, loc.i) ? v[2] : loc.g; let T = H.slice(Math.max(0, loc.i - (loc.g - g)));
    // (the Fatiha's own basmala is its first verse: only what follows it can be the basmala of the next sura)
    if (suraAhead(g, T.length + 4)) T = g === 0 ? T.slice(0, 4).concat(without(T.slice(4), idx.basm)) : without(T, idx.basm);
    if (pos >= 0) skip(g); const c = cmp(g, T); put(g, c, first, holed, first); if (first) miss.push(g - 1); return { g, c };
  };
  // anywhere: searched without the basmalas (between two suras they shift the line of the text by four words); the
  // Fatiha's own basmala is its first verse, and is given back to it
  const find = H => {
    const at = [], loc = locate(idx, without(H, idx.basm, at)); if (!loc) return null;
    const i = at[loc.i]; return loc.g === 4 && i >= 4 && idx.basm.every((x, k) => like(x, H[i - 4 + k])) ? { ...loc, g: 0, i: i - 4 } : { ...loc, i };
  };
  // near by: the offset on which most heard words stand on their own word
  const nearBy = H => {
    const a = Math.max(0, pos - BACK), b = Math.min(idx.w.length, pos + GAP + H.length), votes = new Map();
    H.forEach((h, j) => { for (let p = a; p < b; p++) if (idx.w[p] === h || like(idx.w[p], h)) { const v = votes.get(p - j); if (v) v.n++; else votes.set(p - j, { n: 1, j }); } });
    let best = null, n = 0, next = 0; for (const [d, v] of votes) { if (v.n > n) { next = n; n = v.n; best = d; } else if (v.n > next) next = v.n; }
    // it begins at the first heard word that stands on its word: what was said before it (an attempt begun again) is no word of the place
    if (best == null || n < Math.max(2, Math.ceil(0.4 * H.length)) || n <= next) return null;
    // … and as far back as the words before it are the words heard before it (a long verse repeated from its start)
    let j = votes.get(best).j, g = best + j; while (j > 0 && g > 0 && like(idx.w[g - 1], H[j - 1])) { j--; g--; }
    return { g, j };
  };
  return {
    marks,
    get pos() { return pos; }, get heard() { return heard; },
    get missed() { return miss.some(k => !/^[on]$/.test(marks.get(k))); },
    lost() { gap++; tail = true; if (wait.length || away) holed = true; },
    feed(text) {
      let H = without(skel(text), idx.isti); if (!H.length) return null; heard += H.length; rep = again(H, last); last = H;
      if (pos < 0) {
        wait.push(...H); if (wait.length > 120) wait.splice(0, wait.length - 120);
        const loc = find(wait); if (!loc) return null;
        const { g, c } = start(wait, loc); wait.length = 0; pos = g + c.done;
        return { at: g, from: g, to: pos, moved: true };
      }
      if (suraAhead(pos, H.length + 4)) H = without(H, idx.basm); if (!H.length) return null;
      // where it was: also without the words repeated from before the breath (the reading with more right words; a tie drops them)
      let c = cmp(pos, H), used = H;
      for (let k = Math.min(4, H.length - 1, pos); k >= 1; k--) {
        if (!H.slice(0, k).every((h, j) => like(idx.w[pos - k + j], h))) continue;
        const c2 = cmp(pos, H.slice(k)); if (good(c2) >= good(c)) { c = c2; used = H.slice(k); } break;
      }
      const from0 = pos;
      if (fits(c, used)) { put(pos, c, wait.length > 0); pos += c.done; wait.length = 0; away = null; return { at: from0, from: from0, to: pos, moved: false }; }
      const nb = nearBy(H); let g1 = nb?.g, H1 = nb && H.slice(nb.j), c1 = nb && cmp(g1, H1);
      // after a lost piece: the words heard before one skipped inside this piece (the line shifts by it) are its words too
      if (gap && nb?.j) for (let g = g1 - nb.j; g >= Math.max(0, g1 - nb.j - 2); g--) { const x = cmp(g, H); if (good(x) > good(c1)) { g1 = g; H1 = H; c1 = x; } }
      // a place further on needs more than two words that happen to stand there: three right words and most of the piece
      if (c1 && fits(c1, H1) && !(g1 - pos > Math.max(4, H.length) && (good(c1) < 3 || good(c1) < 0.6 * H.length))) {
        skip(g1); put(g1, c1); pos = g1 + c1.done; wait.length = 0; away = null; return { at: g1, from: Math.min(from0, g1), to: pos, moved: g1 < from0 };
      }
      let all = wait.concat(H), loc = find(all);
      if (!loc) { wait.push(...H); if (wait.length > 120) wait.splice(0, wait.length - 120); return null; }
      // FRE-07 (owner 2026-12-13: «المفروض ماينقلش الصفحة في وسط القراءة و يقول غلط»): a piece that belongs to another
      // place — most often a look-alike verse the reader slipped into — is wrong here: the words he should have said
      // (to the end of the verse, as many as he said) are marked w and the page stays. Only AWAY pieces in a row that
      // go on at that other place move there (the reader chose to recite from elsewhere): their w marks are taken back.
      // Up to REP words (about a page) back or on is a repeat or a skip, not a slip.
      if (Math.abs(loc.g - pos) > REP && !(loc.g > pos && loc.g - pos <= LOSTW * gap)) { // (what lost pieces could hold is no slip)
        const on = away && loc.g > away.last && loc.g <= away.next + GAP; // (going on there: the same piece again is not)
        if (!on || away.n + 1 < AWAY) {
          if (!on) away = { at: loc.g, n: 0, H: [], undo: [], pos0: pos };
          away.n++; away.last = loc.g; away.next = loc.g + all.length - loc.i; away.H.push(...all); wait.length = 0;
          const v = idx.vs[idx.vOf(Math.min(pos, idx.w.length - 1))], k = Math.max(0, Math.min(all.length, v[2] + v[3] - pos, idx.w.length - pos));
          if (!gap) for (let j = pos; j < pos + k; j++) { away.undo.push([j, marks.get(j)]); marks.set(j, 'w'); } // (after a lost piece these may be its words: not judged)
          pos += k; if (gap) { miss.push(hit + 1); tail = false; } else hit = pos - 1; return { at: from0, from: from0, to: pos, moved: false };
        }
        for (const [j, m] of away.undo.reverse()) { if (m) marks.set(j, m); else marks.delete(j); }
        pos = away.pos0; all = away.H.concat(all); away = null; loc = find(all) || loc;
      } else away = null;
      const { g, c: cs } = start(all, loc); wait.length = 0;
      pos = g + cs.done;
      return { at: g, from: g > from0 && g - from0 <= GAP ? from0 : g, to: pos, moved: true };
    },
    close() {
      if (gap) miss.push(hit + 1);
      if (pos < 1) return; const v = idx.vs[idx.vOf((tail ? Math.max(pos, hit + 1) : pos) - 1)], end = v[2] + v[3];
      if (tail) { for (let k = hit + 1; k < end; k++) unsure(k); return; } // the last words were not heard
      if (pos < end && end - pos <= 2 && marks.has(pos - 1) && !wait.length) { /* not when a piece is waiting unplaced: it may have been these words */ for (let k = pos; k < end; k++) if (!marks.has(k)) marks.set(k, 'm'); pos = end; }
    }
  };
}

/** The grade of a line of marks (as core/recite.js `gradeOf`, kept here so that the logic stays pure). */
export function gradeOf(marks) {
  const bad = [...marks].filter(c => c === 'w' || c === 'm').length, near = [...marks].filter(c => c === 'n').length;
  return !bad && near <= 1 ? 'ok' : bad <= Math.max(1, Math.round(marks.length / 10)) ? 'mid' : 'bad';
}

/** The verses every word of which was judged: [{ s, a, g, v (its number among all verses), marks, grade | skipped | unheard }] in the order of the mushaf. */
export function verses(idx, marks) {
  const seen = new Set(), out = [];
  for (const g of marks.keys()) seen.add(idx.vOf(g));
  for (const v of [...seen].sort((a, b) => a - b)) {
    const [s, a, g0, n] = idx.vs[v]; let m = '';
    for (let k = 0; k < n; k++) { const c = marks.get(g0 + k); if (!c) { m = null; break; } m += c; }
    // a verse every word of which is «missing» was skipped, not recited: it has no grade (`skipped`)
    if (m) out.push(m.includes('u') ? { s, a, g: g0, v, marks: m, unheard: true } : /[^m]/.test(m) ? { s, a, g: g0, v, marks: m, grade: gradeOf(m) } : { s, a, g: g0, v, marks: m, skipped: true });
  }
  return out;
}
