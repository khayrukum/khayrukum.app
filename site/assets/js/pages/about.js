// «عن التطبيق» (ABT-01, LIC-01, LIC-11, LIC-21, LIC-30, LIC-32, LIC-33, D-5).
import { S, CONTACT } from '../core/strings.ar.js';
import { P } from '../core/strings.pages.ar.js';
import { esc, n, fullDate } from '../core/fmt.js';
import { getJson, config, build, href } from '../core/base.js';
import * as ui from '../core/ui.js';

const A = P.about;

(async () => {
  await ui.initPage({ notes: [] });
  const main = ui.$('#main');
  const [cfg, b, src, tuhfa, si] = await Promise.all([config(), build(), getJson('data/quran/source.json').catch(() => null), getJson('data/tuhfa/abyat.json').catch(() => null), getJson('data/sura-info.json').catch(() => null)]);
  // GEN-03: the source's «15/02/2017» is shown as a date in Arabic digits; the version («V1.0.0») stays as the source writes it (LIC-33)
  const M = si?.mokhtasar, up = /^(\d+)\/(\d+)\/(\d{4})$/.exec(M?.updated || '');
  const pending = tuhfa ? Object.entries(tuhfa.review || {}).filter(([, v]) => v !== 'verified').map(([k]) => n(+k)) : [];
  const edition = tuhfa?.source?.verifiedAgainst?.edition || '';
  const review = pending.length ? A.reviewPending(pending.join('، ')) : edition ? A.reviewDone(edition) : '';
  const audioOn = !!cfg.audio?.enabled;
  const item = (h, body) => `<div class="src"><h3>${esc(h)}</h3>${body}</div>`;
  main.innerHTML = `
    <p class="lead">${esc(A.lead)}</p>
    <section class="panel"><h2>${esc(A.featuresH)}</h2><ul class="feat">${A.features.map(([h, t]) => `<li><b>${esc(h)}</b><span>${esc(t)}</span></li>`).join('')}</ul></section>
    <section class="panel"><h2>${esc(A.roadH)}</h2><p>${esc(A.road)}</p></section>
    <section class="panel"><h2>${esc(A.sourcesH)}</h2>
      ${item(A.quranH, `<p>${esc(A.quran)} <a href="https://tanzil.net" rel="noopener">${esc(A.tanzil)} (tanzil.net)</a></p><p>${esc(A.suraFacts)}</p>${src ? `<details class="more"><summary>${esc(A.notice)}</summary><pre class="notice" lang="en" dir="ltr">${esc(src.notice)}</pre></details>` : ''}`)}
      ${item(A.poemH, `<p>${esc(A.poem)}${review ? ' ' + esc(review) : ''}</p>`)}
      ${item(A.audioH, `<p>${esc(S.credit.audio)}. ${esc(audioOn ? A.audioPermission : A.audioPending)}</p>${audioOn ? `<p class="muted small"><b>${esc(A.limitH)}:</b> ${esc(A.limit)}</p>` : ''}`)}
      ${cfg.mushaf?.enabled ? item(A.mushafH, `<p>${esc(A.mushaf)}</p>`) : ''}
      ${item(A.outlinesH, `<p>${esc(A.outlines)} <a href="https://shamela.ws/book/1404" rel="noopener">${esc(A.masaid)}</a></p>`)}
      ${M ? item(A.mokhH, `<p>${esc(A.mokh(M.work, M.publisher, M.source, M.version, up ? fullDate(new Date(up[3], up[2] - 1, up[1])) : n(M.updated)))} <a href="${esc(M.url.replace(/\/$/, ''))}" rel="noopener">${esc(A.mokhLink)}</a></p>`) : ''}
      ${item(A.fontsH, `<p>${esc(A.fonts)}</p>`)}
      ${item(A.licH, `<ul>${A.lic.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p><a href="${esc(cfg.repo || '')}" rel="noopener">${esc(A.repo)}</a></p>`)}
    </section>
    <section class="panel"><h2>${esc(A.contactH)}</h2><p>${esc(A.contact)} <a href="mailto:${CONTACT}">${CONTACT}</a></p><p><a href="${href('privacy/')}">${esc(A.privacyLink)}</a></p></section>
    <p class="muted small center">${esc(P.settings.version(b?.version || cfg.appVersion || '', fullDate(b?.date || Date.now())))}</p>`;
})();
