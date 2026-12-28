// «رتّب الآيات»: four consecutive verses (or abyat) shown shuffled by their opening words; the reader taps them
// in order and the app checks. Generated in the exam's drill round; in «وِرد اليوم» it is shown and self-graded.
import { makeType } from './generic.js';
import { letterTokens } from '../core/refs.js';
import { qdraw } from '../core/render.js';
import { shuffle } from '../core/choices.js';
import { esc, n } from '../core/fmt.js';

export const SPAN = 4;
const OPEN_WORDS = 6;
/** Window starts covering [a, z] with SPAN verses each; the last window ends on z. */
export function windows(a, z) {
  const out = []; for (let s = a; s <= z - SPAN + 1; s += SPAN) out.push(s);
  if (z - a + 1 >= SPAN && out[out.length - 1] + SPAN - 1 < z) out.push(z - SPAN + 1);
  return out;
}
/** Shown order for a window (never already in order), fixed for a seed. */
export function shownOrder(start, seed) {
  let h = 2166136261; for (const c of String(seed) + ':' + start) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  const nums = Array.from({ length: SPAN }, (_, i) => start + i); let o;
  do o = shuffle(nums.slice(), rnd); while (o.every((x, i) => x === nums[i]));
  return o;
}
const words = (corpus, kind, num, poem) => { const text = kind === 'tuhfa' ? (corpus.bayt(num, poem) || [''])[0] : corpus.verse(2, num); return letterTokens(text || '', kind === 'tuhfa' ? 't' : 'q').filter(t => !t.mark).map(t => t.word); };
/** How many opening words tell the verses of a window apart (independent review 2026-12-05: 2:68–70 share their
 *  first six words, so the cards were identical): at least six, more until no two cards read the same. */
export function openWords(corpus, kind, start, poem) {
  const ws = Array.from({ length: SPAN }, (_, i) => words(corpus, kind, start + i, poem)); let k = OPEN_WORDS;
  const max = Math.max(...ws.map(w => w.length));
  while (k < max && new Set(ws.map(w => w.slice(0, k).join(' '))).size < SPAN) k++;
  return k;
}
/** Opening words of a verse/bayt (the first hemistich for a bayt), pause marks dropped; `k` words (openWords).
 *  `poem`: which poem the bayt is of, when the corpus holds more than one (MAT-08). */
export function opening(corpus, kind, num, k = OPEN_WORDS, poem) {
  const w = words(corpus, kind, num, poem);
  // (EX-43: a card does not end on the comma, colon or semicolon an edition put on a poem's word)
  return w.slice(0, k).join(' ').replace(/[\u060C\u061B:]+$/, '') + (w.length > k ? ' …' : '');
}
/** A card as it is drawn (HTML): a verse in the Quran face (NFR-TYP-09), a bayt in the poems' own («pm»). `opening`
 *  itself is what is stored. */
export const card = (corpus, kind, num, k, poem) => { const t = esc(opening(corpus, kind, num, k, poem)); return kind === 'tuhfa' ? `<span class="pm">${t}</span>` : qdraw(t); };
export default makeType('order-verses', { exam: false, random: true }, {
  render(q, ctx) { const k = openWords(ctx.corpus, q.kind, q.number, q.poem); return `<ol class="ord" type="I">${shownOrder(q.number, 'srs').map(x => `<li class="ord-i">${card(ctx.corpus, q.kind, x, k, q.poem)}</li>`).join('')}</ol>`; },
  answerView(q, ctx) { const k = openWords(ctx.corpus, q.kind, q.number, q.poem); return `<ol class="ord">${Array.from({ length: SPAN }, (_, i) => q.number + i).map(x => `<li class="ord-i"><b>${n(x)}</b> ${card(ctx.corpus, q.kind, x, k, q.poem)}</li>`).join('')}</ol>`; }
});
