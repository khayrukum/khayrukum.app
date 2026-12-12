// «أكمل بعد الآية» of any verse (QZ-04), as a question the exam types, the voice check and the answer audio
// understand: shared by «اختبار أي مدى» and the review of due questions (QZ-17). Pure.
import { wordCount } from './refs.js';

/** The verse after [s, a] in the Quran (the first verse of the next sura after a sura's last), or null after an-Nas. */
export const nextOf = (meta, [s, a]) => (a < meta.suras[s - 1].ayas ? [s, a + 1] : s < 114 ? [s + 1, 1] : null);

/** The end of verse [s, a] that is shown: its last k words (data/quran/next-prompts.json), reaching into the verses
 *  before it when it must → refs, or null when the verse is not asked (k = 0). `verse(s, a)` gives a verse's text. */
export function promptRefs(K, verse, [s, a]) {
  let k = K[s]?.[a - 1]; if (!k) return null;
  const out = [];
  for (let x = a; k > 0 && x >= 1; x--) { const t = verse(s, x); if (t == null) return null; /* a verse whose text is not here (offline) */ const c = wordCount(t, 'q'); out.unshift(k >= c ? `${s}:${x}` : `${s}:${x}:-${k}`); k -= c; }
  return out;
}

/** The question of verse [s, a]: { id: q/<s>:<a>/next, type: 'next', src: 'quran', prompt, answer } or null. */
export function verseQuestion(meta, K, verse, [s, a], ask) {
  const nx = nextOf(meta, [s, a]), refs = nx && promptRefs(K, verse, [s, a]); if (!refs) return null;
  return { id: `q/${s}:${a}/next`, type: 'next', src: 'quran', kind: 'quran', sura: s, aya: a, ask, prompt: refs.map((ref, j) => (j ? { ref } : { ref, dots: 'before' })), answer: [{ ref: `${nx[0]}:${nx[1]}` }], newSura: nx[1] === 1 ? nx[0] : 0 };
}
