// HUB-13: the pages that show one stretch of the Quran lead to each other for that same stretch — listen to it
// («/range/», the reciter chosen), read it in the mushaf, be tested on it («اختبار أي مدى»). Pages are mushaf pages.
import { href, config } from './base.js';
import { esc } from './fmt.js';
import { S } from './strings.ar.js';

export const go = {
  listen: (a, b = a) => href(`range/?m=quran&u=P&a=${a}&b=${b}`),
  mushaf: p => href(`mushaf/?p=${p}`),
  test: (a, b = a) => href(`quiz/?by=page&from=${a}&to=${b}`),
  tuhfa: { listen: () => href('range/?m=tuhfa'), matn: () => href('matn/'), test: () => href('exam/?id=tuhfa') }
};

// «▶ اسمع» only in a build with audio (AUD-40): known once the config is read (every page reads it first); a row drawn
// before that loses the link then
let audio = true;
config().then(c => { audio = !!c.audio?.enabled; if (!audio) document.querySelectorAll('.go [data-k="listen"]').forEach(x => x.remove()); });

/** One row of small links for pages a…b; `skip` leaves out the page the row stands on ('listen' | 'mushaf' | 'test'). */
export function goRow(a, b = a, skip = '') {
  const L = S.go, l = [['listen', go.listen(a, b)], ['mushaf', go.mushaf(a)], ['test', go.test(a, b)]].filter(([k]) => k !== skip && (audio || k !== 'listen'));
  return `<nav class="go row" aria-label="${esc(L.label)}">${l.map(([k, u]) => `<a class="btn small" href="${u}" data-k="${k}">${esc(L[k])}</a>`).join('')}</nav>`;
}
