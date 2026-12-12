// Shared implementation for question types (ARCH-02). A type module provides
// render(question, ctx) and answerView(question, ctx), and declares `gradable` per context (DATA-23).
import { promptHtml, answerLines, inlineHtml } from '../core/render.js';
import { esc, n } from '../core/fmt.js';
import { S } from '../core/strings.ar.js';
// EX-33: the mutashabihat references a tip summarises (CLAUDE.md rule 6), by book and printed page
const src = q => (Array.isArray(q.books) && q.books.length ? `<br><small class="muted">${esc(S.srcLine)} ${q.books.map(x => esc(S.bookAt(S.books[x.book], n(x.page)))).join(' – ')}</small>` : '');

export function makeType(id, gradable, extra = {}) {
  return {
    id,
    gradable,
    render(q, ctx) { return promptHtml(q.prompt || [], ctx.corpus); },
    answerView(q, ctx) {
      return answerLines(q.answer || [], ctx.corpus) + (q.tip ? `<div class="tip">${inlineHtml(q.tip, ctx.corpus)}${ctx.exam?.review === 'unreviewed' ? `<small class="muted"> – ${esc(S.oursNote)}</small>` : ''}${src(q)}</div>` : '');
    },
    ...extra
  };
}
