// Question type «next» (ARCH-02). The same on every card that asks «أكمل بعد الآية» (NFR-FEEL-11).
import { makeType } from './generic.js';
import { promptHtml, answerLines } from '../core/render.js';
import { shownItems } from '../core/next-prompt.js';
import { esc } from '../core/fmt.js';
import { S } from '../core/strings.ar.js';
const plain = makeType('next');
const at = q => /^(\d+):(\d+)/.exec(q.prompt?.at(-1)?.ref || ''); // the asked verse: the one the prompt ends with
export default makeType('next', { exam: true, random: true }, {
  // QZ-23: the question is a whole clause
  render(q, ctx) { return promptHtml(shownItems(q.prompt || [], ctx.corpus.verse), ctx.corpus); },
  // EX-44: on reveal, the asked verse whole, above the answer
  asked(q, ctx) {
    const m = at(q);
    return m && ctx.corpus.verse(+m[1], +m[2]) != null ? `<div class="ans-h">${esc(S.exam.askedH)}</div>${answerLines([{ ref: m[0] }], ctx.corpus)}` : '';
  },
  // QZ-04: an answer that begins the next sura says which
  answerView(q, ctx) {
    const s = +at(q)?.[1] + 1, name = q.answer?.[0]?.ref === s + ':1' && ctx.meta?.suras[s - 1].name;
    return (name ? `<span class="muted small">${esc(S.exam.newSura(name))}</span>` : '') + plain.answerView(q, ctx);
  }
});
