// «عن التطبيق» (ABT-01, LIC-01, LIC-11, LIC-21, LIC-30, LIC-32, LIC-33, D-5).
import { S, CONTACT } from '../core/strings.ar.js';
import { P } from '../core/strings.pages.ar.js';
import { fontsHafs } from '../core/strings.about.ar.js';
import { esc, n, fullDate } from '../core/fmt.js';
import { getJson, config, build, href } from '../core/base.js';
import * as ui from '../core/ui.js';

const A = P.about;

(async () => {
  await ui.initPage({ notes: [] });
  const main = ui.$('#main');
  const [cfg, b, src, list, si] = await Promise.all([config(), build(), getJson('data/quran/source.json').catch(() => null), getJson('data/poems.json').catch(() => null), getJson('data/sura-info.json').catch(() => null)]);
  // MAT-08: every poem of the list, in its own words; LIC-11, LIC-34: its review status and the edition(s) of its text
  const poems = (await Promise.all((list?.poems || []).map(pm => getJson(`data/${pm.id}/abyat.json`).then(T => ({ pm, T }), () => null)))).filter(Boolean);
  // GEN-03: the source's «15/02/2017» is shown as a date in Arabic digits; the version («V1.0.0») stays as the source writes it (LIC-33)
  const M = si?.mokhtasar, up = /^(\d+)\/(\d+)\/(\d{4})$/.exec(M?.updated || '');
  const link = (t, u) => (u ? `<a href="${esc(u)}" rel="noopener">${esc(t)}</a>` : esc(t));
  const poem = ({ pm, T }) => {
    const N = Object.keys(T.abyat).length, pending = Object.entries(T.review || {}).filter(([, v]) => v !== 'verified').map(([k]) => n(+k));
    const edition = T.source?.verifiedAgainst?.edition || '', ed = T.source?.edition, ed2 = ed?.second;
    const review = pending.length === N ? A.reviewAll : pending.length ? A.reviewPending(pending.join('، ')) : edition ? A.reviewDone(edition) : '';
    return `<p>${esc(A.poem(pm.title, pm.by))}${review ? ' ' + esc(review) : ''}</p>`
      + (ed?.editor ? `<p>${esc(A.edition(ed.editor, ed.print, ed.year))} ${link(A.editionLink, ed.shamela)}${ed.rights ? `<br><span class="muted small">${esc(A.rights(ed.rights))}</span>` : ''}</p>` : '')
      + (ed2 ? `<p>${esc(A.edition2(Object.keys(T.added || {}).map(k => n(+k)).join(A.listSep), ed2.publisher, ed2.print, ed2.year))} ${link(A.editionLink, ed2.shamela)}</p>` : '')
      + (ed?.addedFrom ? `<p>${esc(A.addedFrom(ed.addedFrom.title))} ${link(A.pageLink, ed.addedFrom.shamela)}</p>` : '');
  };
  const audioOn = !!cfg.audio?.enabled, names = poems.map(x => A.quoted(x.pm.title)).join(A.and);
  const item = (h, body) => `<div class="src"><h3>${esc(h)}</h3>${body}</div>`;
  main.innerHTML = `
    <p class="lead">${esc(A.lead)}</p>
    <section class="panel"><h2>${esc(A.featuresH)}</h2><ul class="feat">${A.features.map(([h, t]) => `<li><b>${esc(h)}</b><span>${esc(typeof t === 'function' ? t(names) : t)}</span></li>`).join('')}</ul></section>
    <section class="panel"><h2>${esc(A.roadH)}</h2><p>${esc(A.road(poems[0]?.pm.title || '', poems.slice(1).map(x => A.quoted(x.pm.title)).join(A.and), poems.slice(1).every(x => x.pm.sharh) ? 1 + poems.slice(1).every(x => x.pm.exam) : 0))}</p></section>
    <section class="panel"><h2>${esc(A.sourcesH)}</h2>
      ${item(A.quranH, `<p>${esc(A.quran)} <a href="https://tanzil.net" rel="noopener">${esc(A.tanzil)} (tanzil.net)</a></p><p>${esc(A.suraFacts)}</p>${src ? `<details class="more"><summary>${esc(A.notice)}</summary><pre class="notice" lang="en" dir="ltr">${esc(src.notice)}</pre></details>` : ''}`)}
      ${poems.length ? item(A.poemH, poems.map(poem).join('')) : ''}
      ${item(A.audioH, `<p>${esc(S.credit.audio)}. ${esc(audioOn ? A.audioPermission : A.audioPending)}</p>${audioOn ? `<p class="muted small"><b>${esc(A.limitH)}:</b> ${esc(A.limit)}</p>` : ''}`)}
      ${cfg.mushaf?.enabled ? item(A.mushafH, `<p>${esc(A.mushaf)}</p>`) : ''}
      ${item(A.outlinesH, `<p>${esc(A.outlines)} <a href="https://shamela.ws/book/1404" rel="noopener">${esc(A.masaid)}</a></p>`)}
      ${M ? item(A.mokhH, `<p>${esc(A.mokh(M.work, M.publisher, M.source, M.version, up ? fullDate(new Date(up[3], up[2] - 1, up[1])) : n(M.updated)))} <a href="${esc(M.url.replace(/\/$/, ''))}" rel="noopener">${esc(A.mokhLink)}</a></p>`) : ''}
      ${item(A.fontsH, `<p>${esc(cfg.quranFont === 'hafs' ? fontsHafs : A.fonts)}</p>`)}
      ${item(A.licH, `<ul>${A.lic.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p><a href="${esc(cfg.repo || '')}" rel="noopener">${esc(A.repo)}</a></p>`)}
    </section>
    <section class="panel"><h2>${esc(A.contactH)}</h2><p>${esc(A.contact)} <a href="mailto:${CONTACT}">${CONTACT}</a></p><p><a href="${href('privacy/')}">${esc(A.privacyLink)}</a></p></section>
    <p class="muted small center">${esc(P.settings.version(b?.version || cfg.appVersion || '', fullDate(b?.date || Date.now())))}</p>`;
})();
