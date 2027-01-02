// HUB-13: the pages that show one stretch of the Quran lead to each other for that same stretch — listen to it
// («/range/», the reciter chosen), read it in the mushaf, be tested on it («اختبار أي مدى»). Pages are mushaf pages.
import { href, config } from './base.js';
import { esc } from './fmt.js';
import { S } from './strings.ar.js';

// MAT-08, MTN-10: the three pages of a poem — its matn («matn/?m=<id>», the Tuhfa without the parameter, as its address
// has always been), its exam and its listening page
const poem = id => ({ listen: () => href('range/?m=' + id), matn: () => href(id === 'tuhfa' ? 'matn/' : 'matn/?m=' + id), test: () => href('exam/?id=' + id) });
export const go = {
  listen: (a, b = a) => href(`range/?m=quran&u=P&a=${a}&b=${b}`),
  mushaf: p => href(`mushaf/?p=${p}`),
  test: (a, b = a) => href(`quiz/?by=page&from=${a}&to=${b}`),
  about: s => href(`sura/?s=${s}`),   // SUR-01: the page «عن السورة» of sura s
  poem, tuhfa: poem('tuhfa')
};

// «▶ اسمع» only in a build with audio (AUD-40): known once the config is read (every page reads it first); a row drawn
// before that loses the link then
let audio = true;
config().then(c => { audio = !!c.audio?.enabled; if (!audio) document.querySelectorAll('.go [data-k="listen"]').forEach(x => x.remove()); });

/** One row of small links for pages a…b; `skip` leaves out the page the row stands on ('listen' | 'mushaf' | 'test').
 *  MSH-20: with a sura `s` (and its `name`), the row ends with «عن السورة» of that sura. */
export function goRow(a, b = a, skip = '', s = 0, name = '') {
  const L = S.go, l = [['listen', go.listen(a, b)], ['mushaf', go.mushaf(a)], ['test', go.test(a, b)]].filter(([k]) => k !== skip && (audio || k !== 'listen'));
  return `<nav class="go row" aria-label="${esc(L.label)}">${l.map(([k, u]) => `<a class="btn small" href="${u}" data-k="${k}">${esc(L[k])}</a>`).join('')}${s ? aboutLink(s, name, ' small') : ''}</nav>`;
}
/** MSH-20: the link «عن السورة» of sura `s`, named in full to a screen reader (the visible name stays inside it). */
export const aboutLink = (s, name, c = '') => `<a class="btn${c}" href="${go.about(s)}" data-k="about" aria-label="${esc(S.go.aboutOf(name))}">${esc(S.go.about)}</a>`;
