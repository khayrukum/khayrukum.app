// Hub «/» (HUB-01…09, §2.2).
import { S } from '../core/strings.ar.js';
import { SH } from '../core/strings.hub.ar.js';
import { esc, n, npct, when, soon } from '../core/fmt.js';
import { href, url, config, getJson } from '../core/base.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as platform from '../core/platform.js';
import * as swc from '../core/sw-client.js';
import { loadIndex, loadExam, answerNumbers } from '../core/content.js';
import { isGradable } from '../core/registry.js';
import { attemptTally, live } from '../core/stats.js';
import { collection, cachedCount } from '../core/audio-cache.js';
import { summary, today, plan as planToday, rollDay } from '../core/hifz-logic.js';
import { H } from '../core/strings.hifz.ar.js';
import { dueNow, askable } from '../core/srs.js';

const main = ui.$('#main'); ui.$('#app').classList.add('hub-w'); // two columns of cards on a wide screen
const card = (link, num, numCls, title, sub, key) =>
  `<li><a class="card" href="${href(link)}"><span class="num${numCls}" aria-hidden="true">${num}</span><span class="t"><b>${esc(title)}</b><span class="s">${esc(sub)}</span><span class="prg" data-prg="${esc(key)}" hidden></span></span><span class="arrow" aria-hidden="true">←</span></a></li>`;

async function render() {
  const [idx, cfg] = await Promise.all([loadIndex(), config()]);
  const audioOn = !!cfg.audio?.enabled;
  // MAT-01: the card is always there; the tail says when the build has no audio. A build with audio has at least one
  // collection (tools/build.mjs), so nothing is fetched before the page is drawn (NFR-FEEL: draw first).
  const hasRange = audioOn;
  const exams = idx.exams;
  const quran = exams.filter(e => e.kind === 'quran');
  const tuhfa = exams.filter(e => e.kind === 'tuhfa');
  const pub = l => l.filter(e => e.status === 'published');
  const soon = l => l.filter(e => e.status === 'soon');
  const tajweedCard = e => card(`exam/?id=${encodeURIComponent(e.id)}`, SH.tuhfaIcon, ' g', e.title, e.card + (audioOn && e.audio ? SH.tuhfaAudioTail : e.audio ? SH.tuhfaNoAudioTail : ''), 'exam:' + e.id);
  main.innerHTML = `
  <header class="hub-head">
    <img src="${url('assets/icons/icon-192.png')}" width="96" height="96" alt="${esc(SH.iconAlt)}">
    <h1>${esc(S.titles.hub)}</h1>
    <p class="hadith">${esc(SH.hadith)} <span class="small muted">${esc(SH.hadithSrc)}</span></p>
    <p class="muted">${esc(SH.tagline)}</p>
    <p class="small muted" id="ready" hidden>${esc(S.ready)}</p>
  </header>
  <div id="hints" class="stack"></div>
  <section class="sec" id="cont" hidden><h2>${esc(SH.secCont)}</h2><div class="chips" id="contRow"></div></section>
  <section class="sec"><h2>${esc(SH.secToday)}</h2><ul class="list">
    ${card('plan/', '✓', ' g', SH.plan, SH.planSub, 'plan')}
    ${card('random/?due=1', '☀', ' g', SH.due, SH.dueSub, 'due')}
    ${card('random/', '↻', ' g', SH.random, SH.randomSub, 'random')}
  </ul></section>
  <section class="sec"><h2>${esc(SH.secQuran)}</h2><ul class="list">
    ${cfg.mushaf?.enabled ? card('mushaf/', SH.mushafIcon, ' g', SH.mushaf, SH.mushafSub, 'mushaf') : ''}
    ${card('range/?m=quran', '▶', ' g', SH.range, SH.rangeSub + (hasRange ? '' : SH.rangeSoonTail), 'range')}
    ${/* QZ-14: «اختبار أي مدى» is the one way into the Quran exams; the Baqarah exams are inside it */''}
    ${card('quiz/', SH.quizIcon, ' g', SH.quiz, SH.quizSub, 'quiz')}
  </ul></section>
  <section class="sec"><h2>${esc(SH.secTuhfa)}</h2><ul class="list">${card('matn/', SH.matnIcon, ' g', SH.matn, SH.matnSub, 'matn')}${pub(tuhfa).map(tajweedCard).join('')}${hasRange ? card('range/?m=tuhfa', '▶', ' g', SH.tuhfaListen, SH.tuhfaListenSub, 'tlisten') : ''}</ul>${soon(tuhfa).map(e => `<div class="soon">${esc(SH.next(e.card))}</div>`).join('')}</section>
  <section class="sec"><h2>${esc(SH.secMine)}</h2><ul class="list">
    ${card('history/', '٪', '', SH.history, SH.historySub, 'history')}
  </ul></section>`;
  swc.onReady(() => { const r = ui.$('#ready'); if (r) r.hidden = false; });
  await Promise.all([progress(idx), hints(), audioStatus(audioOn), cont(cfg).catch(() => {})]);
}

function put(key, html) { const el = main.querySelector(`[data-prg="${key}"]`); if (el) { el.innerHTML = html; el.hidden = !html; } return el; }
function bar(el, frac) { const i = el?.querySelector('.bar > i'); if (i) i.style.setProperty('--w', Math.min(100, Math.round(frac * 100)) + '%'); }

async function progress(idx) {
  // HUB-02: exam cards; HUB-02b (QZ-14): the Quran exams have no card of their own — what was answered in them and what
  // was answered on verses in «اختبار أي مدى» is counted on its card (an exam's «أكمل» already moved to its verse once)
  const verse = (await store.get('quiz:g')) || {}, all = Object.values(verse); let G = all.length, OK = all.filter(g => g === 'ok').length;
  for (const e of idx.exams.filter(x => x.status === 'published')) {
    const st = await store.get('exam:' + e.id);
    if (!st || !Object.keys(st.grades || {}).length) { put('exam:' + e.id, ''); continue; }
    try {
      const ex = await loadExam(e);
      const qids = ex.questions.filter(q => isGradable(q.type, 'exam')).map(q => q.id);
      if (e.kind === 'quran') for (const q of ex.questions) { const g = qids.includes(q.id) && st.grades[q.id]; if (!g || (q.type === 'next' && verse[e.sura + ':' + (answerNumbers(q)[0] - 1)])) continue; G++; OK += g === 'ok'; }
      const t = attemptTally(st.grades, qids);
      if (!t.graded) { put('exam:' + e.id, ''); continue; }
      const el = put('exam:' + e.id, `<span class="bar"><i></i></span><span>${esc(SH.examPrg(n(t.graded), n(qids.length), npct(t.ok, t.graded)))}</span>`);
      bar(el, t.graded / qids.length);
    } catch { /* exam data missing */ }
  }
  put('quiz', G ? `<span>${esc(SH.quizPrg(n(G), npct(OK, G)))}</span>` : '');
  // HUB-03: random card
  const cur = await store.get('random:current');
  if (cur && cur.set?.length) {
    const nq = cur.set.length, d = (cur.grades || []).filter(Boolean).length, ok = (cur.grades || []).filter(g => g === 'ok').length;
    if (cur.done) put('random', `<span>${esc(SH.rndDone(n(ok), n(nq)))}</span>`);
    else bar(put('random', `<span class="bar"><i></i></span><span>${esc(SH.rndRunning(n((cur.idx || 0) + 1), n(nq), n(d)))}</span>`), (cur.idx || 0) / nq);
  } else put('random', '');
  // HUB-04: history card
  const ev = live(await store.events());
  const K = await getJson('data/quran/next-prompts.json').then(j => j.k).catch(() => null);
  const d = dueNow(ev.filter(e => askable(e.qid, K))); // QZ-17: what the review can ask
  put('due', `<span>${esc(d.due.length ? SH.dueCount(n(d.due.length)) : d.nextAt ? SH.dueLater(soon(d.nextAt, S.days)) : SH.dueClear)}</span>`);
  if (ev.length) {
    const ok = ev.filter(x => x.g === 'ok').length, last = Math.max(...ev.map(x => x.t));
    put('history', `<span>${esc(SH.histLine(n(ev.length), npct(ok, ev.length), when(last)))}</span>`);
  } else put('history', '');
  // HUB-05: plan card
  const plan = await store.get('plan:hifz');
  if (plan?.pages) {
    const sm = summary(plan, today());
    bar(put('plan', `<span class="bar"><i></i></span><span>${esc(SH.planLine(H.pages(n(sm.pages), sm.pages), n(Math.round(sm.strength * 100))))}</span>`), sm.strength);
  } else put('plan', '');
}

// HUB-12: «تابِع» — the places left last, one tap each: the mushaf page, the last range heard, today's pages of the plan
async function cont(cfg) {
  const [mu, rp, hz] = await Promise.all([store.get('ui:mushaf'), store.get('range:prefs'), store.get('plan:hifz')].map(x => x.catch(() => null)));
  const out = [];
  // counted as the spans of QZ-15 (quiz.js `loadToday`); a plan that cannot be read leaves the rest of the hub alone
  try { if (hz?.pages && Object.keys(hz.pages).length) { const s0 = structuredClone(hz), T = today(); rollDay(s0, T); const pl = planToday(s0, T), k = new Set([s0.cur, ...pl.learnedToday, ...pl.morning, ...pl.near, ...pl.far].filter(Boolean)).size; if (k) out.push([href('plan/'), SH.contPlan(H.pages(n(k), k))]); } } catch { /* the plan's own page says what is wrong */ }
  if (cfg.mushaf?.enabled && mu?.p >= 1) out.push([href(`mushaf/?p=${mu.p}`), SH.contMushaf(n(mu.p))]);
  if (cfg.audio?.enabled && rp?.recent?.length) out.push([href('range/?resume=1'), SH.contRange]);
  const box = ui.$('#cont'); if (!out.length || !box) return;
  ui.$('#contRow').innerHTML = out.map(([u, t]) => `<a class="chip" href="${u}">${esc(t)}</a>`).join(''); box.hidden = false;
}

async function audioStatus(on) {
  if (!on) return;
  const c = await collection('tuhfa'); if (!c) return;
  const k = await cachedCount(c.items);
  if (k === c.items.length) put('tlisten', `<span>${esc(SH.audioSaved)}</span>`); // HUB-06
}

async function hints() {
  const box = ui.$('#hints'); box.innerHTML = '';
  const dismissed = async (key, days) => { const v = await store.get(key); return v && (!days || Date.now() - v.dismissedAt < days * 86400000); };
  const banner = (text, key, extra = '') => {
    const d = document.createElement('div'); d.className = 'banner';
    d.innerHTML = `<span class="grow">${esc(text)}</span>${extra}<button type="button" class="btn small" data-dismiss>${esc(S.dismiss)}</button>`;
    d.querySelector('[data-dismiss]').addEventListener('click', () => { store.set(key, { dismissedAt: Date.now() }); d.remove(); });
    box.appendChild(d); return d;
  };
  // GEN-06
  if (platform.inAppBrowser() && !(await dismissed('ui:inapp'))) banner(S.inApp, 'ui:inapp');
  // HUB-08: iOS standalone with empty storage, once
  if (platform.isStandalone() && platform.isIOS() && !(await store.get('ui:standaloneHint'))) {
    const ev = await store.events(); const kv = await store.allKv();
    const empty = !ev.length && !Object.keys(kv).some(k => k.startsWith('exam:') || k.startsWith('plan:') || k.startsWith('random:'));
    if (empty) { store.set('ui:standaloneHint', { dismissedAt: Date.now() }); const d = document.createElement('div'); d.className = 'banner'; d.innerHTML = `<span>${esc(SH.standaloneHint)}</span> <a href="${href('settings/#backup')}">${esc(S.titles.settings)}</a>`; box.appendChild(d); }
  }
  // HUB-07: install card, dismissible for 30 days
  if (!platform.isStandalone() && !(await dismissed('ui:install', 30))) {
    const d = document.createElement('div'); d.className = 'panel install';
    let body = `<b>${esc(SH.install)}</b>`;
    if (platform.isIOS()) {
      const v = platform.iosMajor(); const keys = Object.keys(SH.iosSteps).map(Number).sort((a, b) => b - a);
      const steps = SH.iosSteps[keys.find(k => v >= k) || keys[keys.length - 1]];
      body += `<ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;
    }
    body += `<div class="row"><button type="button" class="btn primary" data-install hidden>${esc(SH.installBtn)}</button><button type="button" class="btn" data-later>${esc(SH.installLater)}</button></div>`;
    d.innerHTML = body;
    const ib = d.querySelector('[data-install]');
    platform.onInstallable(() => { ib.hidden = false; });
    ib.addEventListener('click', async () => { if (await platform.promptInstall()) d.remove(); });
    d.querySelector('[data-later]').addEventListener('click', () => { store.set('ui:install', { dismissedAt: Date.now() }); d.remove(); });
    if (platform.isIOS() || platform.canPromptInstall()) box.appendChild(d);
    else platform.onInstallable(() => { if (!d.isConnected) box.appendChild(d); });
  }
}

(async () => {
  await ui.initPage({ home: false });
  try { await render(); } catch (e) { main.innerHTML = `<p class="banner warn">${esc(S.loadError)}</p><p><button type="button" class="btn" id="again">${esc(SH.retry)}</button></p>`; ui.$('#again').onclick = () => location.reload(); console.error(e); }
  ui.onRefresh(() => loadIndex().then(progress).catch(() => {}));
})();
