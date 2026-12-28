// «أوائل الحروف»: the verse/bayt shown as the first letter of each word; the reader recites it and grades himself.
// Generated in the exam's drill round (not stored in the exam data); shown again in «وِرد اليوم» and the history.
import { makeType } from './generic.js';
import { answerLines, qdraw } from '../core/render.js';
import { letterTokens, baytRef, pausesAfter, pauseJoined } from '../core/refs.js';
import { esc } from '../core/fmt.js';

export const lettersRef = q => (q.kind === 'tuhfa' ? baytRef(q.number, q.poem) : `2:${q.number}`);
/** Letters line(s). open: set of revealed word indexes (per hemistich offset), all: reveal everything. */
export function lettersHtml(parts, kind, { open = {}, all = false, tap = false } = {}) {
  // the poems keep their own face and characters («pm»); only Quran text is mapped (NFR-TYP-09)
  let k = 0; const pm = kind === 'tuhfa', d = pm ? String : qdraw;
  return parts.map(text => `<div class="fl-line${pm ? ' pm' : ''}">${letterTokens(text, kind === 'tuhfa' ? 't' : 'q').map((t, j, ts) => {
    const i = k++; const shown = all || open[i];
    // DATA-68: a pause sign stands in the item of the word before it
    if (pauseJoined(ts, j)) return '';
    const p = pausesAfter(ts, j), sign = p && `<span class="fl-mark">${esc(p)}</span>`;
    if (t.mark) return `<span class="fl-mark">${esc(t.word)}</span>`;
    const inner = shown ? esc(d(t.word)) : esc(t.letter);
    return tap && !shown ? `<button type="button" class="fl" data-flw="${i}" aria-label="${esc(t.letter)}">${inner}${sign}</button>` : `<span class="fl${shown ? ' open' : ''}">${inner}${sign}</span>`;
  }).filter(Boolean).join(' ')}</div>`).join('');
}
export default makeType('first-letters', { exam: false, random: true }, {
  render(q, ctx) {
    const p = q.kind === 'tuhfa' ? ctx.corpus.bayt(q.number, q.poem) : [ctx.corpus.verse(2, q.number)];
    return `<div class="prompt fls">${lettersHtml(p || [], q.kind)}</div>`;
  },
  answerView(q, ctx) { return answerLines([{ ref: lettersRef(q) }], ctx.corpus); }
});
