// «عن السورة» `/sura/?s=<1…114>` (SUR-01…06, OFF-34; owner 2026-12-24: «كمان صفحة «عن السورة»»): one sura — its
// facts from Tanzil's metadata, «من مقاصد السورة» of «المختصر» and al-Biqa'i's sentence (as in «قبل أن تبدأ», drawn by
// core/fold.js `aims`), the pages of the same sura (hear it, read it, be tested on it), and our outline of it when it
// has one, a fold per section. Everything but the outline is precached: the page is whole offline for all 114.
import { S } from '../core/strings.ar.js';
import { SU } from '../core/strings.sura.ar.js';
import { QZ } from '../core/strings.quiz.ar.js';
import { esc, n } from '../core/fmt.js';
import { getJson, config, href } from '../core/base.js';
import { loadMeta, loadQuran, loadOutlineIndex, loadOutline } from '../core/content.js';
import { pageOf } from '../core/pages.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import { fold, items, aims, withAll, watch } from '../core/fold.js';

const KEY = 'sura:view', $ = ui.$, main = $('#main');
// read before the address is made canonical (IA-01)
const WANT = +new URLSearchParams(location.search).get('s');
let meta, info, oi, st, audio = false, gen = 0, text = null;
const ok = s => Number.isInteger(s) && s >= 1 && s <= 114;
const name = s => meta.suras[s - 1].name;
const corpus = { verse: (s, a) => (s === st.s ? text?.[a - 1] : undefined), bayt: () => undefined, review: () => undefined, chapters: [] };
// stamped: a backup from another device replaces this one's only when newer (DATA-44)
const save = () => { st.updatedAt = Date.now(); return store.set(KEY, st); };
// SUR-01: one address per sura; the page's title names it
function address() {
  const u = new URL(location.href); u.search = '?s=' + st.s; history.replaceState(history.state, '', u);
  const c = document.querySelector('link[rel=canonical]'); if (c) c.href = c.href.replace(/\?.*$/, '') + '?s=' + st.s;
  document.title = SU.titleOf(name(st.s));
}
// SUR-04: the pages of the same sura — «▶ اسمع» only in a build with audio (AUD-40)
const row = s => `<nav class="go row" aria-label="${esc(S.go.label)}">${[['listen', `range/?m=quran&u=S&a=${s}&b=${s}`], ['mushaf', 'mushaf/?p=' + pageOf(meta, s, 1).page], ['test', `quiz/?by=sura&from=${s}&to=${s}`]]
  .filter(([k]) => audio || k !== 'listen').map(([k, u]) => `<a class="btn small" href="${href(u)}" data-k="${k}">${esc(S.go[k])}</a>`).join('')}</nav>`;
// SUR-03: the sura's outline, a fold per section, all closed (owner 2026-12-24, with pictures: «مطوية»); a sura of one
// section has one fold, named as its fold in «قبل أن تبدأ». The keys are those of the quiz's folds; the state is this page's.
function outlineHtml(o) {
  const s = o.sura, F = st.fold ||= {}, one = o.sections.length === 1;
  return (o.sections.some(x => x.review === 'unreviewed') ? `<p class="muted small" role="note">${esc(SU.ours)}</p>` : '')
    + withAll(o.sections.map(x => fold(F, one ? 's' + s : s + ':' + x.from, QZ.sec(one ? '' : n(x.rub), name(s), n(x.from), n(x.to), x.title), items(x.items, corpus))).join(''));
}
// SUR-05 / OFF-34: the outline and the text its quotations are drawn from come after the page is drawn and go under
// everything already there, so nothing moves; when they are not on the device, one sentence stands in their place
// and they are asked for again when the connection is back, or by «أعد المحاولة»
async function outline(g) {
  const s = st.s, box = $('#suOut'); if (!oi?.suras.includes(s)) return;
  try { const [o, q] = await Promise.all([loadOutline(s), loadQuran(s)]); if (g !== gen) return; text = q.ayat; box.innerHTML = outlineHtml(o); }
  // (offline: it comes by itself with the connection; online and it failed: said so plainly; either way it can be asked for again)
  catch { if (g === gen) box.innerHTML = `<p class="muted" role="status" data-miss>${esc(navigator.onLine === false ? SU.offline : SU.noOutline)}</p><div class="row"><button type="button" class="btn small" data-retry>${esc(QZ.retry)}</button></div>`; }
}
function body() {
  const s = st.s, x = info.suras[s - 1];
  // SUR-06: the facts as Tanzil's metadata gives them; SUR-02: the two aim lines, as in the fold of «قبل أن تبدأ»
  return `<section class="panel"><h2>${esc(SU.h(name(s)))}</h2><p class="muted small" id="suFacts">${esc(SU.facts(SU.type[x.type], n(meta.suras[s - 1].ayas), n(x.order)))}</p>${aims(s, name(s), x, info.mokhtasar, QZ, corpus)}</section>${row(s)}<div class="stack" id="suOut"></div>`;
}
function show() { const g = ++gen; text = null; $('#suBody').innerHTML = body(); address(); return outline(g); }

(async () => {
  await ui.initPage({ notes: ['quran'], keep: ['s'] });
  const retry = () => { main.innerHTML = `<p class="banner warn" role="alert">${esc(SU.failed)} <a href="">${esc(QZ.retry)}</a></p>`; };
  let cfg, saved;
  try { [meta, info, oi, cfg, saved] = await Promise.all([loadMeta(), getJson('data/sura-info.json'), loadOutlineIndex().catch(() => null), config(), store.get(KEY).catch(() => null)]); } catch { retry(); return; }
  audio = !!cfg.audio?.enabled;
  // SUR-01: the sura of the address; a missing or wrong one opens the sura last shown here, else الفاتحة
  st = { s: 1, fold: {}, ...(saved || {}) }; if (ok(WANT)) st.s = WANT; if (!ok(st.s)) st.s = 1;
  main.innerHTML = `<select id="suSel" aria-label="${esc(SU.sel)}">${meta.suras.map(x => `<option value="${x.n}"${x.n === st.s ? ' selected' : ''}>${esc(QZ.unit.sura(n(x.n), x.name))}</option>`).join('')}</select><div class="stack" id="suBody"></div>`;
  watch(main, () => (st.fold ||= {}), save);
  // another sura is drawn in place: the list stays under the finger (the page keeps its height when it gets shorter)
  $('#suSel').onchange = e => {
    const el = e.target, y = el.getBoundingClientRect().top, h = main.offsetHeight; main.style.minHeight = '';
    st.s = +el.value; show(); save();
    if (Math.abs(el.getBoundingClientRect().top - y) > 0.5) { main.style.minHeight = h + 'px'; scrollBy(0, el.getBoundingClientRect().top - y); }
  };
  // OFF-34: back online, the outline that was missing loads by itself
  addEventListener('online', () => { if ($('#suOut [data-miss]')) outline(gen); });
  // «أعد المحاولة»: the button stays in its place while the files are asked for again (it is drawn again, with the focus, if they fail)
  main.addEventListener('click', async e => { if (!e.target.closest('[data-retry]')) return; await outline(gen); $('#suOut [data-retry]')?.focus(); });
  // the sura is saved before the outline is awaited: a page left at once still remembers it (reviewer 2026-12-24)
  const p = show(); if (st.s !== saved?.s) save(); await p;
})();
