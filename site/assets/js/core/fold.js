// QZ-20 (owner 2026-12-23: «يبقى فولدابل»; answered with pictures: «C مستويين», «B كله مقفول», «B أيوه، مطوية»): the
// folds of «قبل أن تبدأ» on the quiz and on the exam page, written once for both. Native <details> (Tab, Enter / Space,
// the expanded state read out), all closed until the reader opens one; each one's state is kept by its key in the
// page's saved state, so a reload or another span that holds it shows it as it was left. Above more than three folds,
// one button opens them all, or folds them all when none is closed. No animation: a fold opens in place.
import { S } from './strings.ar.js';
import { esc, n } from './fmt.js';
import { inlineHtml } from './render.js';
import { parseRef } from './refs.js';
const E = S.exam;

export const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
/** A fold: open when the saved state `m` says so. Its heading is a heading to a screen reader (level `l`, review 2026-12-23). */
export const fold = (m, k, head, body, l = 3) => `<details class="panel sum" data-fold="${k}"${m[k] ? ' open' : ''}><summary><span role="heading" aria-level="${l}">${esc(head)}</span></summary>${body}</details>`;
// a list of points: the verses (or bayts) each one covers, its text, and the source of a corrected point (CNT-02)
export const items = (xs, corpus) => `<ul>${xs.map(it => { const p = it.range && parseRef(it.range);
  return `<li><span class="ref">${p ? (p.aya === p.ayaTo ? n(p.aya) : n(p.aya) + '–' + n(p.ayaTo)) : it.refs.map(r => (r = parseRef(r), n(r.kind === 'q' ? r.aya : r.bayt))).join(' / ')}</span><span class="tx">${inlineHtml(it.text, corpus)}${it.src?.length ? ` <small class="muted">(${esc(S.source)}: ${it.src.map(([t, u]) => link(u, t)).join('، ')})</small>` : ''}</span></li>`; }).join('')}</ul>`;
/** QZ-21 / SUR-02: the two aim lines of sura `s` (named `name`), drawn in one place for «قبل أن تبدأ» and the page
 * «عن السورة»: «من مقاصد السورة» of «المختصر» as it is (`m.aim`), with its credit (`M`: the file's `mokhtasar`,
 * LIC-33), then al-Biqa'i's sentence (CNT-04) with its book's link. `Z`: the strings (strings.quiz.ar.js). */
export const aims = (s, name, m, M, Z, corpus) => { const a = m?.biqai;
  return (m ? `<p class="muted small aim">${esc(Z.aimM)} ${esc(m.aim)}<br>${esc(Z.mokh)} – ${esc(M.publisher)} – ${link(M.url + s, M.source)} – ${esc(Z.ver(M.version))}</p>` : '')
    + (a ? `<p class="muted small aim">${esc(Z.aim(name, Z.books[a.book][0]))} «${inlineHtml(a.text, { ...corpus, verse: (s, v) => a.ayat?.[s + ':' + v] ?? corpus.verse(s, v) })}» – ${link(a.src, Z.books[a.book][1])}</p>` : ''); };
/** The folds `h`, with the open-all button above them when there are more than three (a closed fold: `data-fold="…">`),
 * or when `p`: files are still coming, and the row is kept for the button so that it does not push the list down. */
export const withAll = (h, p) => ((h.match(/data-fold=/g) || []).length > 3 || p ? `<div class="row"><button type="button" class="btn" data-folds>${esc(/data-fold="[^"]*">/.test(h) || !h ? E.openAll : E.closeAll)}</button></div>` : '') + h;
/** Keeps each fold's state in `m()` and saves it, and works the open-all button, for the folds under `root`. */
export function watch(root, m, save) {
  const all = () => [...root.querySelectorAll('[data-fold]')], set = (d, o) => { if (o) m()[d.dataset.fold] = 1; else delete m()[d.dataset.fold]; },
    label = () => { const b = root.querySelector('[data-folds]'); if (b) b.textContent = all().some(d => !d.open) || !all().length ? E.openAll : E.closeAll; };
  root.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.fold && !m()[d.dataset.fold] !== !d.open) { set(d, d.open); save(); } label(); }, true);
  root.addEventListener('click', e => {
    // QZ-20 (tester 2026-12-23): a fold opened or closed keeps its summary under the finger — the page's scroll anchoring
    // or a page grown shorter (a fold closed near the bottom) would move it; when the page cannot scroll far enough, it
    // keeps its height (what was under the fold) until the next fold or tap
    const s = e.target.closest?.('[data-fold]>summary');
    if (s) { e.preventDefault(); const t = () => s.getBoundingClientRect().top, y = t(), h = root.offsetHeight, f = () => scrollBy(0, t() - y), d = s.parentNode; root.style.minHeight = ''; d.open = !d.open; f(); if (Math.abs(t() - y) > 0.5) { root.style.minHeight = h + 'px'; f(); } return; }
    root.style.minHeight = '';
    // before the page's own click handler (capture), which has nothing to do with this button
    if (!e.target.closest?.('[data-folds]')) return; e.stopPropagation(); const o = all().some(d => !d.open); for (const d of all()) { set(d, o); d.open = o; } save(); label();
  }, true);
}
