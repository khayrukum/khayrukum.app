// The picker of a span of the mushaf, one for «اختبار أي مدى» and the random exam (QZ-01…03, RND-16): the same kinds,
// the same options, the same words on both pages. `x` = { kind, a, b }.
import { QZ } from './strings.quiz.ar.js';
import { esc, n } from './fmt.js';
import { KINDS, count, unit } from './span-logic.js';

// (each kind's label takes what it needs of: the unit's number, the sura of its first verse, that verse's number)
export const optLabel = (meta, kind, k) => { const [s, a] = unit(meta, kind, k).from; return QZ.unit[kind](n(k), meta.suras[s - 1].name, n(a)); };
export const spanLabel = (meta, x) => (x.a === x.b ? optLabel(meta, x.kind, x.a) : QZ.spanTo(optLabel(meta, x.kind, x.a), x.kind === 'sura' ? meta.suras[x.b - 1].name : QZ.unitShort[x.kind](n(x.b))));
/** The kind chips, then «من» and «إلى» (selects `A` and `B`) over the units of the kind. */
export function pickHtml(meta, x, A, B) {
  const opts = sel => Array.from({ length: count(meta, x.kind) }, (_, i) => `<option value="${i + 1}"${i + 1 === sel ? ' selected' : ''}>${esc(optLabel(meta, x.kind, i + 1))}</option>`).join(''),
    f = (id, t, sel) => `\n<div class="field"><label for="${id}">${esc(t)}</label><select id="${id}">${opts(sel)}</select></div>`;
  return `<div class="chips" role="group" aria-label="${esc(QZ.kindLabel)}">${KINDS.map(k => `<button type="button" class="chip" data-kind="${k}" aria-pressed="${x.kind === k}">${esc(QZ.kinds[k])}</button>`).join('')}</div>` + f(A, QZ.from, x.a) + f(B, QZ.to, x.b);
}
/** QZ-03: «إلى» follows «من» (one unit by default) and is never before it → [a, b] after select `t` changed. */
export const pick = (t, A, B) => { if (t === A || +B.value < +A.value) B.value = A.value; return [+A.value, +B.value]; };
