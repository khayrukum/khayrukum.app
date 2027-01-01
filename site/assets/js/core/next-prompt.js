// «أكمل بعد الآية» of any verse (QZ-04), as a question the exam types, the voice check and the answer audio
// understand: shared by «اختبار أي مدى» and the review of due questions (QZ-17). Pure.
import { wordCount, tokens, isMarkToken } from './refs.js';

/** The verse after [s, a] in the Quran (the first verse of the next sura after a sura's last), or null after an-Nas. */
export const nextOf = (meta, [s, a]) => (a < meta.suras[s - 1].ayas ? [s, a + 1] : s < 114 ? [s + 1, 1] : null);

/** The end of verse [s, a] that is shown: its last k words (data/quran/next-prompts.json), reaching into the verses
 *  before it when it must → refs, or null when the verse is not asked (k = 0). `verse(s, a)` gives a verse's text. */
export function promptRefs(K, verse, [s, a]) {
  const k = K[s]?.[a - 1];
  return k ? refsFor(verse, s, a, k) : null;
}

/** The last m words that end with verse s:a → refs (whole verses, the first perhaps a part), or null when a verse's
 *  text is not here (offline). */
export function refsFor(verse, s, a, m) {
  const out = [];
  for (let x = a; m > 0 && x >= 1; x--) { const t = verse(s, x); if (t == null) return null; const c = wordCount(t, 'q'); out.unshift(m >= c ? `${s}:${x}` : `${s}:${x}:-${m}`); m -= c; }
  return out;
}

// QZ-23: what is shown is a whole clause. A reciter may stop at U+06D6, U+06D7, U+06D8 and U+06DA and begin again;
// not at U+06D9 («do not stop»), the sakt U+06DC, or one of the paired dots U+06DB.
const STOP = /[\u06D6-\u06D8\u06DA]/;
export const FLOOR = 5, CEIL = 30;

/** How many words are shown for the question of verse s:a, whose least unique end has k words: from the last pause
 *  sign that leaves at least k and FLOOR words, else from the verse's start, going on into the verses before while k
 *  asks for it; never over CEIL. 0 when a verse it needs is not here (the k words are shown then). */
export function clause(verse, s, a, k) {
  let before = 0, pick = 0;
  for (let x = a; x >= 1 && !pick; x--) {
    const t = verse(s, x); if (t == null) return 0;
    let n = 0; const starts = [];
    for (const w of tokens(t)) { if (!isMarkToken(w)) n++; else if (n && STOP.test(w)) starts.push(n); }
    while (starts.length && !pick) { const c = before + n - starts.pop(); if (c >= Math.max(k, FLOOR)) pick = c; }
    before += n;
    if (!pick && before >= k) pick = before;
  }
  return pick > CEIL ? Math.max(k, CEIL) : pick;
}

/** A prompt that is the end of a verse (perhaps with the whole verses after it) → the same prompt grown to its clause;
 *  any other prompt (and one whose text is not here) as it is. Never fewer words than given. */
export function shownItems(items, verse) {
  let k = 0, s, a;
  for (const [j, it] of items.entries()) {
    const m = /^(\d+):(\d+)(?::-(\d+))?$/.exec(it.ref || '');
    if (!m || (j && (m[3] || +m[1] !== s || +m[2] !== a + 1)) || (it.dots && it.dots !== 'before') || Object.keys(it).some(x => x !== 'ref' && x !== 'dots')) return items;
    s = +m[1]; a = +m[2];
    const t = verse(s, a); if (t == null) return items;
    k += m[3] ? +m[3] : wordCount(t, 'q');
  }
  const m = k && clause(verse, s, a, k);
  return m ? refsFor(verse, s, a, m).map((ref, j) => (!j && ref.split(':').length > 2 ? { ref, dots: 'before' } : { ref })) : items;
}

/** The question of verse [s, a]: { id: q/<s>:<a>/next, type: 'next', src: 'quran', prompt, answer } or null. */
export function verseQuestion(meta, K, verse, [s, a], ask) {
  const nx = nextOf(meta, [s, a]), refs = nx && promptRefs(K, verse, [s, a]); if (!refs) return null;
  return { id: `q/${s}:${a}/next`, type: 'next', src: 'quran', kind: 'quran', sura: s, aya: a, ask, prompt: refs.map((ref, j) => (j ? { ref } : { ref, dots: 'before' })), answer: [{ ref: `${nx[0]}:${nx[1]}` }] };
}
