// Hub «/» (HUB-01…09, §2.2).
import { S } from '../core/strings.ar.js';
import { SH } from '../core/strings.hub.ar.js';
import { esc, n, npct, when, soon } from '../core/fmt.js';
import { href, url, config, getJson } from '../core/base.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as platform from '../core/platform.js';
import * as swc from '../core/sw-client.js';
import { loadIndex, loadMeta, loadPoems, loadPoemGroups } from '../core/load.js';
import { loadExam, answerNumbers, poemOf } from '../core/content.js';
import { isGradable } from '../core/registry.js';
import { attemptTally, live } from '../core/stats.js';
import { collection, cachedCount, audioIndex } from '../core/audio-cache.js';
import { summary, today, plan as planToday, rollDay, items, isDone } from '../core/hifz-logic.js';
import { juzOfPage } from '../core/mushaf-logic.js';
import { H } from '../core/strings.hifz.ar.js';
import { dueNow, askable } from '../core/srs.js';

const main = ui.$('#main'); ui.$('#app').classList.add('hub-w'); // two columns of sections on a wide screen
let heard = [];   // HUB-16: the poems whose recitation is in this build
// VIS-03: one icon per kind of action (read, listen, test…), in a green tile — gold for the poems' sections
const tile = (id, g) => `<span class="ic${g ? ' g' : ''}">${ui.icon(id)}</span>`, chev = ui.icon('i-chev', 'i chev');
// the line of «مراجعة الأخطاء» is always written (a count, or «لا مراجعات…»): its place is kept from the start (NFR-FEEL-03)
const card = (link, id, g, title, sub, key) =>
  `<li><a class="card" href="${href(link)}">${tile(id, g)}<span class="t"><b>${esc(title)}</b><span class="s">${esc(sub)}</span><span class="prg" data-prg="${esc(key)}"${key === 'due' ? '>\u00a0' : ' hidden>'}</span></span>${chev}</a></li>`;

async function render() {
  const [idx, cfg, poems, groups] = await Promise.all([loadIndex(), config(), loadPoems(), loadPoemGroups()]);
  const audioOn = !!cfg.audio?.enabled;
  // MAT-01: the card is always there; the tail says when the build has no audio. A build with audio has at least one
  // collection (tools/build.mjs).
  const hasRange = audioOn;
  // HUB-16: a poem's listening card only when its recitation is in this build — the build's audio index names what it
  // holds (one small precached file, read before the page is drawn so that no card comes late: NFR-FEEL-03)
  const cols = audioOn ? (await audioIndex().catch(() => null))?.collections || [] : [];
  heard = poems.filter(pm => cols.some(c => c.id === pm.id && c.type === 'poem')).map(pm => pm.id);
  const exams = idx.exams;
  const pub = l => l.filter(e => e.status === 'published');
  const soon = l => l.filter(e => e.status === 'soon');
  const tajweedCard = e => card(`exam/?id=${encodeURIComponent(e.id)}`, 'i-test', 1, e.title, e.card + (audioOn && e.audio ? SH.tuhfaAudioTail : e.audio ? SH.tuhfaNoAudioTail : ''), 'exam:' + e.id);
  // HUB-16 (owner 2026-12-25, picture Q6-hub: «B قسم «متون التجويد»»): one section per group of data/poems.json, named
  // by the group; in it each poem's cards — its matn, its exam when it has one, its recitation when the build has it.
  // A group of several poems heads each with the poem's title; a group of one needs no second heading.
  const poemSec = g => {
    const ps = poems.filter(pm => pm.group === g.id); if (!ps.length) return '';
    return `<section class="sec"><h2>${esc(g.title)}</h2>${ps.map(pm => {
      const ex = exams.filter(e => poemOf(e) === pm.id);
      return `${ps.length > 1 ? `<h3>${esc(pm.title)}</h3>` : ''}<ul class="list">${card(pm.id === 'tuhfa' ? 'matn/' : 'matn/?m=' + pm.id, 'i-matn', 1, SH.matnOf(pm.title), pm.sharh ? SH.matnSub : SH.matnSubPlain, 'matn:' + pm.id)}${pub(ex).map(tajweedCard).join('')}${heard.includes(pm.id) ? card('range/?m=' + pm.id, 'i-listen', 1, SH.listenOf(pm.short), SH.tuhfaListenSub, 'listen:' + pm.id) : ''}</ul>${soon(ex).map(e => `<div class="soon">${esc(SH.next(e.card))}</div>`).join('')}`;
    }).join('')}</section>`;
  };
  // HUB-12: «تابِع» is read before anything is drawn, so the page is drawn once and nothing below it moves (NFR-FEEL-03)
  const rows = await cont(cfg).catch(() => []);
  // VIS-04: the plate — the logo, the title, the hadith and the line under it; «جاهز للعمل دون إنترنت» keeps its place
  const plate = ui.$('#plate');
  plate.classList.toggle('lifted', rows.length > 0);
  plate.innerHTML = `<img src="${url('assets/icons/icon-192.png')}" width="64" height="64" alt="${esc(SH.iconAlt)}">
    <h1>${esc(S.titles.hub)}</h1>
    <p class="hadith">${esc(SH.hadith)}<small>${esc(SH.hadithSrc)}</small></p>
    <p>${esc(SH.tagline)}</p>
    <p class="small rd" id="ready">${esc(S.ready)}</p>`;
  main.innerHTML = `${rows.length ? `<section class="lift" id="cont" aria-labelledby="contH"><h2 id="contH">${ui.icon('i-continue')}${esc(SH.secCont)}</h2><div id="contRow">${rows.map(([u, t, id, sub = '']) => `<a class="card" href="${u}">${tile(id)}<span class="t"><b>${esc(t)}</b>${sub}</span>${chev}</a>`).join('')}</div></section>` : ''}
  <div id="hints" class="stack"></div>
  <section class="sec"><h2>${esc(SH.secToday)}</h2><ul class="list">
    ${card('plan/', 'i-plan', 0, SH.plan, SH.planSub, 'plan')}
    ${card('random/?due=1', 'i-review', 0, SH.due, SH.dueSub, 'due')}
    ${card('random/', 'i-random', 0, SH.random, SH.randomSub, 'random')}
  </ul></section>
  <section class="sec"><h2>${esc(SH.secQuran)}</h2><ul class="list">
    ${cfg.mushaf?.enabled ? card('mushaf/', 'i-mushaf', 0, SH.mushaf, SH.mushafSub, 'mushaf') : ''}
    ${card('range/?m=quran', 'i-listen', 0, SH.range, SH.rangeSub + (hasRange ? '' : SH.rangeSoonTail), 'range')}
    ${/* QZ-14: «اختبار أي مدى» is the one way into the Quran exams; the Baqarah exams are inside it */''}
    ${card('quiz/', 'i-test', 0, SH.quiz, SH.quizSub, 'quiz')}
  </ul></section>
  ${groups.map(poemSec).join('')}
  <section class="sec"><h2>${esc(SH.secMine)}</h2><ul class="list">
    ${card('history/', 'i-history', 0, SH.history, SH.historySub, 'history')}
  </ul></section>`;
  // (CSP: no inline style; the bar's width is set before the page is painted)
  for (const i of main.querySelectorAll('[data-w]')) i.style.setProperty('--w', i.dataset.w + '%');
  swc.onReady(() => ui.$('#ready')?.classList.add('on'));
  await Promise.all([progress(idx), hints(), audioStatus(audioOn)]);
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

// HUB-12: «تابِع» — the places left last, one tap each: the mushaf page, the last range heard, today's pages of the plan.
// Rows of [address, title, icon, second line (html)]. VIS-04 (owner 2026-12-23, «اعملهم»): each row has its second line,
// read with the rest before the page is drawn, so nothing moves when it comes
const sub = t => `<span class="s">${esc(t)}</span>`;
async function cont(cfg) {
  const [mu, rp, hz] = await Promise.all([store.get('ui:mushaf'), store.get('range:prefs'), store.get('plan:hifz')].map(x => x.catch(() => null)));
  const out = [];
  // counted as the spans of QZ-15 (quiz.js `loadToday`); a plan that cannot be read leaves the rest of the hub alone.
  // The pages as runs («ص ١٠–١٢، ٥٠»); the bar: today's items done, as the plan's own ring counts them (PLN, plan.js)
  try {
    if (hz?.pages && Object.keys(hz.pages).length) {
      const s0 = structuredClone(hz), T = today(); rollDay(s0, T); const pl = planToday(s0, T);
      const ps = [...new Set([s0.cur, ...pl.learnedToday, ...pl.morning, ...pl.near, ...pl.far].filter(Boolean))].sort((a, b) => a - b), runs = [];
      for (const p of ps) { const r = runs.at(-1); if (r && r[1] === p - 1) r[1] = p; else runs.push([p, p]); }
      const its = items(s0, pl), done = its.filter(x => isDone(s0, x)).length;
      if (ps.length) out.push([href('plan/'), SH.contPlan(SH.contPages(runs.slice(0, 2).map(([a, b]) => n(a) + (b > a ? '–' + n(b) : '')).join(SH.sep) + (runs.length > 2 ? '…' : ''))), 'i-plan',
        its.length ? `<span class="prg"><span class="bar"><i data-w="${Math.round((done / its.length) * 100)}"></i></span><span>${esc(H.ring(n(done), n(its.length)))}</span></span>` : '']);
    }
  } catch { /* the plan's own page says what is wrong */ }
  // the page's sura and verse, and its juz' as the mushaf's own head names it (MSH, mushaf-logic.js)
  if (cfg.mushaf?.enabled && mu?.p >= 1) {
    const m = await loadMeta().catch(() => null), f = m?.pages[mu.p - 1];
    out.push([href(`mushaf/?p=${mu.p}`), SH.contMushaf(n(mu.p)), 'i-mushaf', f ? sub(SH.contWhere(m.suras[f[0] - 1].name, n(f[1]), n(juzOfPage(m, mu.p)))) : '']);
  }
  // the range the tap opens (range/?resume=1: the material and range chosen last, `rp.t`, kept by range.js), named as
  // «آخر ما استمعت إليه» names it, and whether it repeats; prefs from before `rp.t` was kept: the last one heard, if of the same material
  const r0 = rp?.recent?.[0], t = rp && 't' in rp ? rp.t : r0?.m === rp?.m && r0?.t;
  if (cfg.audio?.enabled && r0) out.push([href('range/?resume=1'), SH.contRange, 'i-listen', t ? sub(t + (rp.loop ? S.listen.looping : '')) : '']);
  return out;
}

async function audioStatus(on) {
  if (!on) return;
  for (const id of heard) {
    const c = await collection(id); if (!c) continue;
    const k = await cachedCount(c.items);
    if (k === c.items.length) put('listen:' + id, `<span>${esc(SH.audioSaved)}</span>`); // HUB-06
  }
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
    const d = document.createElement('div'); d.className = 'panel install'; const ios = platform.isIOS();
    let body = `<b>${esc(SH.install)}</b><button type="button" class="btn primary" data-install${ios ? ' aria-expanded="false" aria-controls="iosSteps"' : ' hidden'}>${esc(SH.installBtn)}</button><button type="button" class="btn quiet" data-later>${esc(SH.installLater)}</button>`;
    if (ios) {
      const v = platform.iosMajor(); const keys = Object.keys(SH.iosSteps).map(Number).sort((a, b) => b - a);
      const steps = SH.iosSteps[keys.find(k => v >= k) || keys[keys.length - 1]];
      body += `<ol id="iosSteps" hidden>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;
    }
    d.innerHTML = body;
    const ib = d.querySelector('[data-install]');
    if (!ios) platform.onInstallable(() => { ib.hidden = false; });
    // on an iPhone there is no prompt: the button shows the steps (Safari's own menu does the rest)
    ib.addEventListener('click', async () => { if (ios) { const o = d.querySelector('ol'); o.hidden = !o.hidden; ib.setAttribute('aria-expanded', String(!o.hidden)); return; } if (await platform.promptInstall()) d.remove(); });
    d.querySelector('[data-later]').addEventListener('click', () => { store.set('ui:install', { dismissedAt: Date.now() }); d.remove(); });
    if (platform.isIOS() || platform.canPromptInstall()) box.appendChild(d);
    else platform.onInstallable(() => { if (!d.isConnected) box.appendChild(d); });
  }
}

(async () => {
  await ui.initPage({ home: false, quran: false });
  try { await render(); } catch (e) { main.innerHTML = `<p class="banner warn">${esc(S.loadError)}</p><p><button type="button" class="btn" id="again">${esc(SH.retry)}</button></p>`; ui.$('#again').onclick = () => location.reload(); console.error(e); }
  ui.onRefresh(() => loadIndex().then(progress).catch(() => {}));
})();
