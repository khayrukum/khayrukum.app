// «اختبار أي مدى» (QZ-01…10; owner 2026-12-08: «نغطي كل اجزاء القرءان … بالجزء و بالسورة و بالصفحة و بالربع»).
// One exam over any stretch of the Quran, chosen by rub', page, sura or juz'. Nothing is written by hand: the rounds
// are made from the Tanzil text; «أكمل بعد الآية» shows the least end of a verse that occurs once in the Quran
// (data/quran/next-prompts.json, EX-31). A grade is kept on its verse, so every span that holds the verse shows it.
import { S } from '../core/strings.ar.js';
import { QZ } from '../core/strings.quiz.ar.js';
import { esc, n } from '../core/fmt.js';
import { getJson, href } from '../core/base.js';
import { loadMeta, loadQuran, loadIndex, loadOutlineIndex, loadOutline } from '../core/load.js';
import { loadExam, answerNumbers, answerRefs } from '../core/content.js';
import { getType } from '../core/registry.js';
import * as audio from '../core/audio.js';
import * as rc from '../core/rec-card.js';
import * as aa from '../core/answer-audio.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import { grade as writeGrade, newSession, makeSnap } from '../core/grading.js';
import { refHtml, refText, inlineHtml, inlineText, itemText } from '../core/render.js';
import { parseRef } from '../core/refs.js';
import { nextOf as nextIn, promptRefs as promptIn } from '../core/next-prompt.js';
import { plan as planToday, rollDay, today } from '../core/hifz-plan.js';
import { shuffle, numberChoices } from '../core/choices.js';
import { pageOf } from '../core/pages.js';
import { goRow } from '../core/go.js';
import { SPAN, windows, shownOrder, openWords, opening, card } from '../types/order-verses.js';
import { KINDS, unit, span, verses, unitOf, surasOf, ord } from '../core/span-logic.js';
import { spanLabel, pickHtml, pick } from '../core/span-pick.js';
import { lettersHtml } from '../types/first-letters.js';
import { hideHtml, STAGES } from '../types/progressive-hide.js';
import { fold, items, aims, withAll, watch } from '../core/fold.js';

const KEY = 'quiz', GKEY = 'quiz:g', BATCH = { next: 8, letters: 5, hide: 5 };
// markup the page repeats, written once (NFR-PERF-03: the page's bytes)
const BT = '<button type="button" class="', DV = '<div class="', RW = DV + 'row">', SP = '<span class="', BE = '</button>', MS = 'class="muted small"', BA = BT + 'btn" data-act="', PS = { preventScroll: true }, $ = ui.$, foc = s => $(s)?.focus(PS), toTabs = () => $('#rounds').scrollIntoView({ block: 'start' });
// QZ-11: the written rounds of the exams (§3.3), shown when the span holds their verses, in the exams' own order
const WRITTEN = ['pages', 'topic-end', 'repeated-word', 'lookalikes', 'mid-verse', 'chain'];
// QZ-12: the exams' drills over any span — one question at a time, ten to a batch, a miss comes back in the same batch
const DRILLS = { which: 'which-number', order: 'order-verses', pmap: 'page-map' }, DSIZE = { which: 10, order: 5, pmap: 10 };
const main = $('#main'), session = newSession();
let meta, K, st, grades, list = [], texts = {}, peek = {}, extra = {}, exams = [], written = [], sums = [], ROUNDS = [], asr = false;
const name = s => meta.suras[s - 1].name, vk = v => v[0] + ':' + v[1], vname = v => QZ.verse(name(v[0]), n(v[1])), put = h => { const q = $('#qs'); q.innerHTML = h; rc.tidy(q); };
const corpus = { verse: (s, a) => texts[s]?.[a - 1] ?? extra[s + ':' + a], bayt: () => undefined, review: () => undefined, chapters: [] };
// stamped, so that a backup brought back from another device replaces this one's only when newer (DATA-44, reviewer 2026-12-23)
const save = () => { st.updatedAt = Date.now(); return store.set(KEY, st); };
let gw = Promise.resolve(); // the writes of `quiz:g`, one after the other

const cur = () => span(meta, st.kind, st.a, st.b);

// the end of verse v shown in «أكمل بعد الآية»: its last k words, reaching into the verses before it when it must
const promptRefs = v => promptIn(K, corpus.verse, v), nextOf = v => nextIn(meta, v);

// a round's deck over the span: verse positions in the list. QZ-22 (owner 2026-12-25: «الاسئلة بالترتيب ورا بعض في كذا
// باب .. المفروض تبقى عشوائية؟»): shuffled in every round, or in mushaf order for the reading rounds when the reader
// chose «بالترتيب» (`st.ord`). `r`: dealt shuffled — a deck dealt before today has none and is in order; one the reader
// is in the middle of stays as it was dealt until he changes the order himself (nothing of his place is lost)
function deck(r) {
  const d = st.decks[r]; if (d && d.of === spanKey(st) && (r === 'next' || !d.r !== !st.ord || worked(d))) return d;
  const ids = list.map((_, i) => i).filter(i => r !== 'next' || (K[list[i][0]][list[i][1] - 1] && nextOf(list[i])));
  // «أكمل»: shuffled, the verses not answered yet first
  const un = i => !grades[vk(list[i])];
  return (st.decks[r] = { of: spanKey(st), ids: r === 'next' ? [...shuffle(ids.filter(un)), ...shuffle(ids.filter(i => !un(i)))] : st.ord ? ids : shuffle(ids), at: 0, open: {}, r: +!st.ord });
}

// QZ-15: today's pages of «خطة الحفظ», each of its lists as runs of pages in a row — a span in one tap. The plan is
// only read here (on a copy: nothing of it is changed or saved by this page)
let todays = [];
async function loadToday() {
  todays = [];
  const hz = await store.get('plan:hifz').catch(() => null); if (!hz?.pages || !Object.keys(hz.pages).length) return;
  const s0 = structuredClone(hz), T = today(); rollDay(s0, T); const pl = planToday(s0, T);
  const runs = ps => { const r = []; for (const p of [...new Set(ps)].filter(p => p >= 1 && p <= 604).sort((x, y) => x - y)) { const x = r.at(-1); if (x && x[1] === p - 1) x[1] = p; else r.push([p, p]); } return r; };
  const sec = { new: [s0.cur, ...pl.learnedToday].filter(Boolean), near: [...pl.morning, ...pl.near], far: pl.far };
  for (const k of ['new', 'near', 'far']) for (const [a, b] of runs(sec[k])) todays.push({ k, a, b });
}
const todayHtml = () => (todays.length ? `<b>${esc(QZ.today)}</b>${DV}chips">${todays.map((t, i) => `${BT}chip" data-today="${i}" aria-pressed="${st.kind === 'page' && st.a === t.a && st.b === t.b}">${esc(QZ.todayPages(QZ.track[t.k], n(t.a), t.b !== t.a ? n(t.b) : ''))}${BE}`).join('')}</div>` : '');

// QZ-16: «كمّل من حيث وقفت» — the spans left lately with something done in them, each with its round and its place
// in every deck, to go back to where it was left
const spanKey = x => x.kind + x.a + '-' + x.b;
const worked = d => d && (d.at > 0 || Object.keys(d.open || {}).length || Object.keys(d.first || {}).length);
// the spans left lately, but for the one keyed `k`
const others = k => (st.recent || []).filter(x => spanKey(x) !== k);
function remember() {
  // only the decks something was done in are kept (a juz' deals hundreds of verses into every round)
  const k = spanKey(st), decks = {}; for (const [r, d] of Object.entries(st.decks || {})) if (d && d.of === k && worked(d)) decks[r] = d;
  const rest = others(k);
  st.recent = Object.keys(decks).length ? [{ kind: st.kind, a: st.a, b: st.b, round: st.round, t: title(st.round), decks }, ...rest].slice(0, 4) : rest;
}
function setSpan(kind, a, b, from) {
  // a span in the list keeps its place however it is chosen again (the picker, a chip of today's plan, a link)
  from ||= (st.recent || []).find(x => spanKey(x) === spanKey({ kind, a, b }));
  remember(); st.kind = kind; st.a = a; st.b = b;
  if (from) { st.round = from.round; st.decks = { ...st.decks, ...from.decks }; }
  st.recent = others(spanKey(st));
}
const recents = () => (st.recent || []).filter(x => unit(meta, x.kind, x.a) && unit(meta, x.kind, x.b));
// folded under the picker, above the rounds: it grows as spans are left, and nothing may move the «من» the reader is using
function recentHtml() {
  const R = recents(); if (!R.length) return '';
  return `<details class="panel"${st.recentOpen ? ' open' : ''}><summary>${esc(QZ.resume(n(R.length)))}</summary>${DV}stack">${R.map((x, i) => {
    const d = x.decks[x.round], at = !d?.ids ? 0 : DRILLS[x.round] ? d.at : Math.min(d.ids.length, d.at + (BATCH[x.round] || 0));
    return `${BT}btn qz-res" data-recent="${i}"><span>${esc(spanLabel(meta, x))}</span>${SP}muted small">${esc(x.t || QZ.rounds[x.round] || '')}${d?.ids && at ? ' – ' + esc(QZ.left(n(at), n(d.ids.length))) : ''}</span>${BE}`;
  }).join('')}</div></details>`;
}
// the two short lists, drawn again whenever the span changes
function chrome() { const r = $('#qzRecent'), t = $('#qzToday'); if (r) { r.innerHTML = recentHtml(); r.hidden = !r.innerHTML; } if (t) { t.innerHTML = todayHtml(); t.hidden = !t.innerHTML; } }

function pickerHtml() {
  return `<section class="panel stack"><p ${MS}>${esc(QZ.intro)}</p>
${DV}stack" id="qzToday" hidden></div>
${pickHtml(meta, st, 'qzA', 'qzB')}
<p class="small" id="qzSpan" aria-live="polite"></p><p ${MS} id="qzTally"></p><div id="qzGo"></div></section>
<div id="qzRecent" hidden></div>
<nav class="rounds" role="tablist" id="rounds" aria-label="${esc(QZ.roundsLabel)}"></nav>
<div id="qs" role="tabpanel" class="stack"></div>`;
}

// QZ-11 (owner 2026-12-08: «امتحانات البقرة … مش دي خلاص متغطية بامتحانات المدى» — «ماتضيعش حاجة»): the written
// questions and look-alike notes of the exams whose verses the span holds. Nothing is copied: the questions keep their ids, and
// their grades stay in the exam's own saved state (`exam:<id>`), so what was answered there is here and the reverse.
// What arrives for a span no longer chosen is dropped (`g`, the span's load number).
const loaded = {}, states = {}, wopen = {};
let gen = 0, pend = 0, info, siP;
// DATA-65 / QZ-21: the aims of every sura, one precached file, asked for once; a request that failed is asked again
// (here, not in core/content.js: only this page reads it, and «مشغّل المدى» has no room for it — reviewer 2026-12-24)
const loadSuraInfo = () => (siP ||= getJson('data/sura-info.json').catch(e => { siP = 0; throw e; }));
async function loadWritten(c, g) {
  const W = [], U = [], a = ord(meta, ...c.from), z = ord(meta, ...c.to); let moved = false;
  for (const e of exams) {
    const [lo, hi] = e.range, inSpan = v => { const o = ord(meta, e.sura, v); return o >= a && o <= z; };
    if (ord(meta, e.sura, hi) < a || ord(meta, e.sura, lo) > z) continue;
    const ex = loaded[e.id] ||= await loadExam(e);
    states[e.id] ||= { grades: {}, ...(await store.get('exam:' + e.id)) };
    if (!Object.keys(extra).length) extra = (await getJson('data/quran/extra.json').catch(() => null))?.ayat || {};
    if (g !== gen) return;
    for (const q of ex.questions) {
      // as in EX-40: a question belongs to the first verse of its answer that is the exam's own
      const v = answerNumbers(q), at = v.find(x => x >= lo && x <= hi) ?? (v[0] < lo ? lo : hi);
      if (!inSpan(at)) continue;
      if (WRITTEN.includes(q.type)) W.push(q);
      // a written «أكمل بعد الآية» is the generated one of the verse before its answer: its grade moves to that verse, once
      else if (q.type === 'next' && v[0] > 1) { const k = e.sura + ':' + (v[0] - 1), g = states[e.id].grades[q.id]; if (g && !grades[k]) { grades[k] = g; moved = true; } }
    }
    for (const b of ex.summary || []) {
      const items = b.kind === 'lookalikes' ? b.items.filter(it => it.refs.some(r => { const p = parseRef(r); return p.sura === e.sura && inSpan(p.aya); })) : [];
      if (items.length) U.push({ ...b, items, sura: e.sura, ours: ex.review === 'unreviewed', k: ord(meta, e.sura, hi) + 0.5 });
    }
    for (const r of ex.rounds) titles[r.id] ||= r.title;
  }
  written = W; sums = U; dealW(); if (moved) store.set(GKEY, grades);
  // QZ-19 (owner 2026-12-23: «نكمله ل باقي السور»): the outlines of the span's suras (data/outlines/, DATA-64): their
  // sections that hold an item starting in the span, in Quran order. QZ-21 (owner 2026-12-24): every sura of the span
  // has its fold, with its aims (data/sura-info.json, DATA-65), outlines or not. That file and the index are precached:
  // the tab is there at once, «loading» in it until the outline files come.
  const [oi, si] = await Promise.all([loadOutlineIndex().catch(() => null), loadSuraInfo().catch(() => null)]), all = surasOf(meta, c.from, c.to), ss = all.filter(s => oi?.suras.includes(s));
  if (g !== gen) return false;
  if ((info = si)) { for (const s of all) U.push({ aim: si.suras[s - 1], sura: s, k: ord(meta, s, 1) - 0.5 }); U.sort((x, y) => x.k - y.k); }
  const F0 = { ...st.fold }, add = o => {
    if (g !== gen || !o) return; const s = o.sura;
    for (const x of o.sections) {
      const items = x.items.filter(it => { const p = ord(meta, s, parseRef(it.range).aya); return p >= a && p <= z; });
      if (items.length) U.push({ ...x, sura: s, one: o.sections.length === 1, items, ours: x.review === 'unreviewed', k: ord(meta, s, x.from) });
    }
    U.sort((x, y) => x.k - y.k); if (st.round !== 'summary') return;
    // a long sura of which the span shows one section: its fold is known by the section once the file is here
    // (`<sura>:<from>`, not `s<sura>`). Opened by the reader while the file was coming (`F0`: not open before the
    // wait), it stays open under its own key — the sura's key was only standing in for it — and the focus stays on
    // its summary (reviewer 2026-12-24, NFR-FEEL: nothing the reader did is lost)
    const xs = U.filter(x => x.sura === s && !x.aim), k = xs.length === 1 && xs[0].rub && !xs[0].one && s + ':' + xs[0].from, d = k && $(`#qs>[data-fold="s${s}"]`), f = d && d.contains(document.activeElement);
    if (d?.open && !F0['s' + s]) { st.fold[k] = 1; delete st.fold['s' + s]; save(); }
    held(paint, s); if (f) foc(`[data-fold="${k}"]>summary`);
  };
  // `pend`: the files still coming; the row of «افتح الكل» is kept while more than one is (one rub' has no flash of it)
  const left = () => { if (g === gen) pend--; };
  pend = ss.length;
  Promise.all(ss.map(s => loadOutline(s).then(o => { left(); add(o); }, left))).then(() => { if (g === gen && ss.length) { if (st.round === 'summary') held(() => { if (!sums.length) tabs(); paint(); }); else if (!sums.length) keep(tabs); } });
  return true;
}
// QZ-20 (tester 2026-12-23): what arrives late is drawn without moving what is under it on the screen — the first fold
// on the screen after the place of sura `s` (which came) stays where it was, the page scrolling by what came above it
// (the place is kept to the fraction of a pixel across arrivals: the page scrolls by whole pixels). QZ-21: every sura
// has its fold before its file comes, so when none follows it on the screen it is the sura's own fold that stays (a
// fold is known by its sura: the key of a long sura shown as one section changes when its file comes)
let hy;
function held(f, s = 0) {
  const su = d => parseInt(d.dataset.fold.replace('s', '')), all = () => [...document.querySelectorAll('#qs>[data-fold]')], on = all().filter(d => d.getBoundingClientRect().bottom > 0),
    d0 = on.find(d => su(d) > s) || on[0], k = d0 && su(d0), t = () => all().find(d => su(d) === k)?.getBoundingClientRect().top;
  let y = d0 && t(); if (d0 && hy?.[0] === k && Math.abs(y - hy[1]) < 1) y = hy[1]; hy = [k, y];
  // (at the bottom of a page that got shorter — the loading line gone — the page keeps its height until the next tap, as in core/fold.js)
  const H = main.offsetHeight, go = () => scrollBy(0, t() - y);
  keep(f); if (d0 && t() != null) { go(); if (Math.abs(t() - y) > 0.5) { main.style.minHeight = H + 'px'; go(); } }
}
// a redraw keeps the focus (NFR-FEEL): the same control (a fold's summary too, QZ-20), or the round's tab
function keep(f) {
  const e = document.activeElement, fk = e?.parentNode?.dataset?.fold, q = e?.id ? '#' + e.id : e?.dataset?.go ? `[data-go="${e.dataset.go}"]` : e?.matches?.('[data-folds]') ? '[data-folds]' : fk ? `[data-fold="${fk}"]>summary` : '', r = e?.closest?.('#rounds');
  f(); if (q && !e.isConnected) ($(q) || (r && $('#tab-' + st.round)))?.focus(PS);
}
const titles = {}, title = r => QZ.rounds[r] || titles[r] || r;
// QZ-22: the written rounds come shuffled too, the questions not answered yet first; the order is kept with the span
// (`st.decks[<type>]`: question ids), so a grade, a redraw or a reload moves no card; «بالترتيب» is the exams' own order.
// A round half answered before the order was shuffled (a state saved without `w`) stays in the exams' order (`r: 0`, its
// chips say «بالترتيب») until the reader taps «عشوائي» there — like the reading rounds, nothing of his place is lost
let wq = {};
function dealW() {
  const of = spanKey(st), un = q => !states[q.src].grades[q.id]; wq = {};
  for (const t of WRITTEN) {
    const qs = written.filter(q => q.type === t); let d = st.decks[t];
    if (st.ord || !qs.length) { wq[t] = qs; continue; }
    if (d?.of !== of) { const r = +(st.w || !qs.some(un) || qs.every(un)); d = st.decks[t] = { of, ids: (r ? [...shuffle(qs.filter(un)), ...shuffle(qs.filter(q => !un(q)))] : qs).map(q => q.id), r }; }
    wq[t] = [...d.ids.map(id => qs.find(q => q.id === id)).filter(Boolean), ...qs.filter(q => !d.ids.includes(q.id))];
  }
  st.w = 1;
}
const ofType = r => wq[r] || [];
// the choice of order: one for every round that has an order («عشوائي» unless the reader chose otherwise)
const sortRow = on => `${DV}chips" role="group" aria-label="${esc(QZ.order)}">${[0, 1].map(o => `${BT}chip" data-sort="${o}" aria-pressed="${o === +on}">${esc(QZ.sort[o])}${BE}`).join('')}</div>`;
function tabs() {
  ROUNDS = [sums.length || pend ? 'summary' : '', 'next', ...WRITTEN.filter(t => ofType(t).length), 'rand', 'which', 'letters', 'hide', list.length >= SPAN ? 'order' : '', 'pmap'].filter(Boolean);
  if (!ROUNDS.includes(st.round)) st.round = 'next';
  $('#rounds').innerHTML = ROUNDS.map(r => { const qs = ofType(r), done = qs.filter(q => states[q.src].grades[q.id]).length;
    return `<button type="button" role="tab" class="rt" id="tab-${r}" aria-controls="qs" aria-selected="${st.round === r}" tabindex="${st.round === r ? 0 : -1}">${esc(title(r))}${qs.length ? `${SP}c">${n(done)}/${n(qs.length)}</span>` : ''}${BE}`; }).join('');
}
// the «ours» note says the quoted aims are not ours (CNT-04, CNT-05); a corrected point shows its source (CNT-02).
// QZ-20: a fold per sura, its aims and its sections (folds of their own, unless the span shows only one) inside it.
// QZ-21: first «من مقاصد السورة» of «المختصر», as it is, with its credit (LIC-33), then al-Biqa'i's sentence
// (drawn by core/fold.js `aims`, as on the page «عن السورة»)
function summaryHtml() {
  const F = st.fold ||= {}, c = cur(), G = [];
  for (const b of sums) { const g = G.at(-1); if (g?.s === b.sura) g.b.push(b); else G.push({ s: b.sura, b: [b] }); }
  const head = (s, x) => (x.rub ? QZ.sec(x.one ? '' : n(x.rub), name(s), n(x.from), n(x.to), x.title) : x.title || E.lookalikes);
  // (the «ours» note has its place while outline files are coming: the folds under it do not move when they come)
  return (pend || sums.some(b => b.ours) ? `<p ${MS} role="note">${esc(sums.some(b => b.aim) ? QZ.oursAim : E.oursSummary)}</p>` : '') + withAll(G.map(({ s, b }) => {
    const m = b.find(x => x.aim)?.aim, xs = b.filter(x => !x.aim), one = xs.length === 1 && xs[0].rub && xs[0];
    // one key per section in every view (tester 2026-12-23): a section of a long sura shown alone is the same fold as
    // inside its sura; a sura of one section is always shown so, and keeps its sura's key
    return fold(F, one && !one.one ? s + ':' + one.from : 's' + s, one ? head(s, one) : QZ.sec('', name(s), n(s === c.from[0] ? c.from[1] : 1), n(s === c.to[0] ? c.to[1] : meta.suras[s - 1].ayas), ''),
      aims(s, name(s), m, info?.mokhtasar, QZ, corpus)
      + (one ? items(one.items, corpus) : xs.map(x => fold(F, x.rub ? s + ':' + x.from : 'l' + x.k, head(s, x), items(x.items, corpus), 4)).join(''))
      // QZ-21 (owner 2026-12-24, with pictures: «أيوه»): the sura's page «عن السورة» from the end of its fold (SUR-01)
      + `<p><a href="${href('sura/?s=' + s)}">${esc(QZ.about)}</a></p>`);
  }).join(''), pend > 1);
}
// the three grade buttons of a card (`a`: the data attribute that names the card)
const grades3 = (a, i, g) => `${DV}grade" role="group" aria-label="${esc(QZ.gradeGroup)}">${['ok', 'mid', 'bad'].map(x => `${BT}g ${x}" data-${a}="${i}" data-v="${x}" aria-pressed="${g === x}">${esc(S.grades[x])}${BE}`).join('')}</div>`;
// the answer under its heading, and in the reciter's voice
const answer = (t, q, ctx) => { const b = aa.button(q); return `${DV}ans-h">${esc(E.answerH)}</div>${t.answerView(q, ctx)}${b ? `<div>${b}</div>` : ''}</div>`; };
// a card's heading (`ask` is HTML), and its button «اكشف الإجابة / أخفِ» (`a` names the card)
const art = (g, id, q, k, ask) => `<article class="q${g ? ' r-' + g : ''}" id="${id}" data-q="${esc(q)}">${DV}qtop">${SP}qn">${esc(QZ.q(n(k)))}</span>${ask ? `${SP}ask">${ask}</span>` : ''}</div>`;
const tog = (a, i, open) => `${BT}btn${open ? '' : ' show'}" data-${a}="${i}" aria-expanded="${open}">${esc(open ? E.hide : E.reveal)}${BE}`;
function writtenCard(q, i) {
  const t = getType(q.type), g = rc.mine(states[q.src].rec?.[q.id], states[q.src].grades[q.id] || ''), open = !!wopen[q.id], ctx = { corpus, exam: loaded[q.src] };
  let h = `${art(g, 'w-' + i, q.id, i + 1, q.ask && inlineHtml(q.ask, corpus))}${t.render(q, ctx)}${rc.tag(g)}`;
  if (open) h += `${DV}ans">${answer(t, q, ctx)}`;
  const words = asr && rc.words(q, corpus); if (words) h += rc.html(q.id, words, states[q.src].rec?.[q.id]);
  return h + `${RW}${tog('wopen', i, open)}
${grades3('wg', i, g)}</div></article>`;
}

// the verses of the span stand in for the verse numbers the exam's drills count in: a card is its place in `list`
const E = S.exam, oc = { verse: (_, i) => corpus.verse(...list[i]) }, label = i => vname(list[i]);
function drill(r) {
  const of = spanKey(st); let d = st.decks[r];
  if (!d || d.of !== of) d = st.decks[r] = { of, ids: shuffle(r === 'order' ? windows(0, list.length - 1) : list.map((_, i) => i)), at: 0, queue: [], last: [], first: {}, tries: {}, picked: [], seed: newSession() };
  return d;
}
const judged = (r, d, i) => (r === 'which' ? d.pick != null : r === 'order' ? d.picked.length === SPAN : d.pp != null && d.ppos != null);
function verdict(r, d, i) {
  if (r === 'which') return d.pick === list[i][1] ? 'ok' : 'bad';
  if (r === 'order') return d.picked.every((x, k) => x === i + k) ? 'ok' : 'bad';
  const { page, pos } = pageOf(meta, ...list[i]), hit = (d.pp === page) + (d.ppos === pos); return hit === 2 ? 'ok' : hit ? 'mid' : 'bad';
}
const said = (g, t) => `<p class="banner ${g === 'ok' ? 'good' : 'warn'}" role="status">${esc(t)}</p>`;
const main1 = (a, t) => `${RW}${BT}btn primary" data-act="${a}">${esc(t)}${BE}</div>`;
function drillHtml(r) {
  const d = drill(r), N = d.ids.length, or = r === 'order', ok = xs => xs.filter(x => d.first[x] === 'ok').length;
  if (!d.queue.length) {
    let h = `${DV}q drill">`;
    if (d.last.length) h += `<p class="banner ${ok(d.last) === d.last.length ? 'good' : ''}">${esc((or ? E.orBatch : r === 'pmap' ? E.pmBatch : E.drillBatch)(n(ok(d.last)), n(d.last.length)))}</p>`;
    if (d.at >= N) {
      const missed = d.ids.filter(x => d.first[x] && d.first[x] !== 'ok').sort((x, y) => x - y);
      h += `<h3>${esc((or ? E.orAll : E.drillAll)(n(ok(d.ids)), n(N)))}</h3>${missed.length ? `<p class="muted">${esc(or ? E.orMissed : E.drillMissed)} ${missed.map(x => esc(label(x))).join('، ')}</p>` : ''}
${main1('again', E.drillAgain)}`;
    } else h += `<p class="muted">${esc((or ? E.orLeft : E.drillLeft)(n(N - d.at), n(N)))}</p>${main1('dmore', d.at ? E.drillMore(n(Math.min(DSIZE[r], N - d.at))) : E.drillStart(n(Math.min(DSIZE[r], N))))}`;
    return h + '</div>';
  }
  const i = d.queue[0], v = list[i], done = judged(r, d, i), dis = done ? ' disabled' : '', g = done ? verdict(r, d, i) : '', seed = d.seed + ':' + i + ':' + ((d.tries[i] || 0) - (done ? 1 : 0));
  let h = `<article class="q drill${g ? ' r-' + g : ''}">${DV}qtags">${SP}qtag">${esc(or ? QZ.group(label(i), label(i + SPAN - 1)) : name(v[0]))}</span>${SP}qn">${esc(E.drillInBatch(n(d.queue.length)))}</span></div>`;
  const next = main1('dnext', E.drillNext);
  if (r === 'which') {
    // the numbers to choose from are those of the verse's sura inside the span
    const same = list.filter(x => x[0] === v[0]), lo = same[0][1], hi = same.at(-1)[1];
    h += `${DV}ask">${esc(E.drillAskAya)}</div>${DV}prompt">${refHtml(vk(v), corpus, { verseNums: false })}</div>
${DV}choices" role="group" aria-label="${esc(E.drillChoose)}">${numberChoices(v[1], lo, hi, seed).map(c => `${BT}choice${done && c === v[1] ? ' right' : ''}${d.pick === c && c !== v[1] ? ' wrong' : ''}" data-pick="${c}"${dis}>${n(c)}${BE}`).join('')}</div>`;
    if (done) h += `${DV}drill-fb">${DV}bignum">${n(v[1])}</div><p>${esc(g === 'ok' ? E.drillRight : E.drillWrong(n(v[1])))}</p></div>` + next;
  } else if (or) {
    const k = openWords(oc, 'quran', i);
    h += `${DV}ask">${esc(E.orAsk)}</div>${DV}ord">${shownOrder(i, d.seed + (d.tries[i] || 0) - (done ? 1 : 0)).map(x => { const at = d.picked.indexOf(x);
      return `${BT}ord-i${at < 0 ? '' : done ? (x === i + at ? ' right' : ' wrong') : ' on'}" data-ord="${x}"${at >= 0 ? ' aria-pressed="true"' : ''}${dis}>${SP}ord-n">${at >= 0 ? n(at + 1) : ''}</span>${SP}ord-t">${card(oc, 'quran', x, k)}</span>${done ? `<b class="ord-r">${n(list[x][1])}</b>` : ''}${BE}`; }).join('')}</div>`;
    if (done) h += said(g, g === 'ok' ? E.orRight : E.orWrong) + next;
    else if (d.picked.length) h += `${RW}${BA}dundo">${esc(E.orUndo)}${BE}</div>`;
  } else {
    const { page, pos } = pageOf(meta, ...v), cls = (sel, x, right) => (done ? (x === right ? ' right' : sel === x ? ' wrong' : '') : sel === x ? ' on' : '');
    h += `${DV}ask">${esc(E.pmAsk)}</div>${DV}prompt">${refHtml(vk(v), corpus, { verseNums: false })}</div>
${DV}muted small">${esc(E.pmPage)}</div>${DV}choices">${numberChoices(page, Math.max(1, page - 3), Math.min(604, page + 3), seed).map(c => `${BT}choice${cls(d.pp, c, page)}" data-pp="${c}"${dis} aria-pressed="${d.pp === c}">${n(c)}${BE}`).join('')}</div>
${DV}muted small">${esc(E.pmPos)}</div>${DV}choices pos">${['first', 'mid', 'last'].map(x => `${BT}choice${cls(d.ppos, x, pos)}" data-ppos="${x}"${dis} aria-pressed="${d.ppos === x}">${esc(E.pmPosL[x])}${BE}`).join('')}</div>`;
    if (done) h += said(g, E.pmAns(n(v[1]), n(page), E.pmPosL[pos])) + next;
  }
  return h + '</article>';
}
// an answer to a drill: judged when complete; the first try of a card is what history keeps
function drillTap(r, d0) {
  const d = drill(r), i = d.queue[0]; if (i == null || judged(r, d, i)) return;
  if (d0.pick) d.pick = +d0.pick; else if (d0.ord) { if (!d.picked.includes(+d0.ord)) d.picked.push(+d0.ord); } else if (d0.pp) d.pp = +d0.pp; else d.ppos = d0.ppos;
  if (!judged(r, d, i)) return;
  d.tries[i] = (d.tries[i] || 0) + 1;
  if (d.first[i]) return;
  const g = d.first[i] = verdict(r, d, i), v = list[i], refs = r === 'order' ? Array.from({ length: SPAN }, (_, k) => vk(list[i + k])) : [vk(v)], p = pageOf(meta, ...v);
  writeGrade({ session, qid: `q/${vk(v)}/${DRILLS[r]}`, g, tool: 'exam', src: 'quran', type: DRILLS[r], snap: makeSnap({ unit: S.units.quran, answerRefs: refs,
    ask: r === 'which' ? E.drillAskAya : r === 'order' ? E.orAsk : E.pmAsk,
    prompt: r === 'order' ? refs.map((_, k) => opening(oc, 'quran', i + k, openWords(oc, 'quran', i))).join(' / ') : refText(vk(v), corpus),
    answer: r === 'which' ? n(v[1]) : r === 'order' ? QZ.group(label(i), label(i + SPAN - 1)) : E.pmAns(n(v[1]), n(p.page), E.pmPosL[p.pos]) }) });
}
function randHtml() {
  const r = st.rand, v = r && r.of === spanKey(st) ? list[r.i] : null;
  let h = `${DV}q">${DV}rand">${BT}btn show" data-act="roll">${esc(E.randAya)}${BE}`;
  if (v) h += `${DV}bignum">${n(v[1])}</div>${SP}muted">${esc(QZ.readIt(name(v[0]), n(v[1])))}</span>` + (r.open ? `${DV}ans">${DV}al">${SP}ref">${n(v[1])}</span>${SP}tx">${refHtml(vk(v), corpus, { verseNums: false })}</span></div></div>` : `${BA}rshow">${esc(E.show)}${BE}`);
  return h + '</div></div>';
}

// the span's lines under the picker; drawn as soon as the span is known, before its text arrives, so that nothing under
// them moves when it does (tester 2026-12-23: the page's load moved #qs by 0.05)
const tally = () => { head(); tabs(); };
function head() {
  const c = cur(), g = { ok: 0, mid: 0, bad: 0 }; let t = 0;
  for (const v of list) { if (!K[v[0]][v[1] - 1] || !nextOf(v)) continue; t++; const x = grades[vk(v)]; if (x) g[x]++; }
  $('#qzSpan').textContent = QZ.span(n(list.length), vname(c.from), vname(c.to));
  const done = g.ok + g.mid + g.bad;
  $('#qzTally').textContent = done ? QZ.tally(n(done), n(t), n(g.ok), n(g.mid), n(g.bad)) : QZ.none;
  $('#qzGo').innerHTML = goRow(pageOf(meta, ...c.from).page, pageOf(meta, ...c.to).page, 'test');   // HUB-13: hear it, read it
}

// «أكمل بعد الآية» of a verse as a question the voice check and the answer audio understand
const asked = i => ({ id: `q/${vk(list[i])}/next`, i, answer: [{ ref: vk(nextOf(list[i])) }] });
// a question by its id: a written one, or a generated «أكمل»
const byId = id => written.find(q => q.id === id) || asked(list.findIndex(v => `q/${vk(v)}/next` === id));
function setVerse(i, g) {
  const v = list[i], key = vk(v), nx = nextOf(v);
  if (g) grades[key] = g; else delete grades[key];
  tally(); paint();
  // merged with what the review or «التسميع الحر» wrote meanwhile (QZ-17): only this verse is this page's to change
  gw = gw.then(() => store.get(GKEY)).then(G => { G = G || {}; if (g) G[key] = g; else delete G[key]; grades = { ...G, ...grades }; if (!g) delete grades[key]; return store.set(GKEY, G); }).catch(() => {});
  writeGrade({ session, qid: `q/${key}/next`, g, tool: 'exam', src: 'quran', type: 'next',
    snap: g ? makeSnap({ ask: QZ.after, prompt: '… ' + promptRefs(v).map(r => refText(r, corpus)).join(' '), answerRefs: [vk(nx)], answer: refText(vk(nx), corpus), unit: S.units.quran }) : undefined });
}
function setWritten(q, g) {
  // the grade of a written question is the exam's own grade (QZ-11)
  const S0 = states[q.src];
  if (g) { S0.grades[q.id] = g; wopen[q.id] = true; } else delete S0.grades[q.id];
  S0.updatedAt = Date.now(); store.set('exam:' + q.src, S0); tabs(); paint();
  writeGrade({ session, qid: q.id, g, tool: 'exam', src: q.src, type: q.type,
    snap: g ? makeSnap({ ask: q.ask ? inlineText(q.ask, corpus) : '', prompt: (q.prompt || []).map(it => itemText(it, corpus)).join(' '), answerRefs: answerRefs(q), answer: (q.answer || []).map(it => itemText(it, corpus)).join(' – '), unit: S.units.quran }) : undefined });
}
// what the voice check needs of the page: where a question's marks are kept, and how its grade is set
const recHost = q => (q.src ? {
  get: () => states[q.src].rec?.[q.id], set: R => { (states[q.src].rec ||= {})[q.id] = R; store.set('exam:' + q.src, states[q.src]); },
  grade: g => setWritten(q, g), render: paint
} : {
  get: () => st.rec?.[q.id], set: R => { (st.rec ||= {})[q.id] = R; save(); },
  grade: g => { const o = deck('next').open; if (!o[q.i]) delete rc.stood[q.id]; o[q.i] = true; setVerse(q.i, g); }, render: paint
});
function nextCard(i, k) {
  const v = list[i], q = { ...asked(i), prompt: promptRefs(v).map((ref, j) => (j ? { ref } : { ref, dots: 'before' })) }, open = deck('next').open[i], g = rc.mine(st.rec?.[q.id], grades[vk(v)]);
  // QZ-23, EX-44: the type draws the clause and, on reveal, the asked verse — as on every card that asks this
  const t = getType('next'), ctx = { corpus, meta };
  let h = `${art(g, 'q-' + i, q.id, k + 1, `${esc(name(v[0]))} – ${esc(QZ.after)}`)}
${t.render(q, ctx)}${rc.tag(g)}`;
  // QZ-13: the answer recited and checked by voice (REC-01…08), and heard in the reciter's voice, as in the exams
  const rec = asr ? rc.html(q.id, rc.words(q, corpus), st.rec?.[q.id]) : '';
  if (!open) return h + rec + `${tog('open', i, false)}</article>`;
  h += `${DV}ans">${t.asked(q, ctx)}${answer(t, q, ctx)}${rec}
${RW}${tog('open', i, true)}${grades3('g', i, g)}</div></article>`;
  return h;
}
function readCard(r, i) {
  const v = list[i], text = corpus.verse(...v), id = r + i;
  const body = r === 'letters' ? lettersHtml([text], 'quran', { open: peek[id] || {}, all: st.all, tap: true }) : hideHtml([text], 'quran', v[0] * 1000 + v[1], { stage: st.stage, peek: peek[id] || {}, tap: true });
  return `<article class="q" data-card="${id}">${DV}qtop">${SP}qn">${esc(vname(v))}</span></div>${DV}prompt fls${r === 'hide' ? ' hd' : ''}">${body}</div></article>`;
}

// draws the round chosen (renderRound)
function paint() {
  const r0 = st.round;
  if (r0 === 'summary') return put(summaryHtml() + (pend ? `<p class="muted" role="status">${esc(QZ.loading)}</p>` : '') + `${RW}${BT}btn show" data-go="next">${esc(E.start)}${BE}</div>`);
  if (WRITTEN.includes(r0)) return put(sortRow(st.ord || st.decks[r0]?.r === 0) + ofType(r0).map(writtenCard).join(''));
  if (DRILLS[r0]) return put(drillHtml(r0));
  if (r0 === 'rand') return put(randHtml());
  const r = st.round, d = deck(r), part = d.ids.slice(d.at, d.at + BATCH[r]), end = d.at + part.length >= d.ids.length;
  let h = `<p class="muted">${esc(QZ[r + 'Intro'])}</p>` + (r === 'next' ? '' : sortRow(!d.r));
  if (r === 'letters') h += `${RW}${BA}all" aria-pressed="${!!st.all}">${esc(st.all ? QZ.hideAll : QZ.showAll)}${BE}</div>`;
  if (r === 'hide') h += `${RW}${BA}easier"${st.stage <= 1 ? ' disabled' : ''}>${esc(QZ.easier)}${BE}${SP}muted small" aria-live="polite">${esc(QZ.stage(n(st.stage), n(STAGES)))}</span>${BA}harder"${st.stage >= STAGES ? ' disabled' : ''}>${esc(QZ.harder)}${BE}</div>`;
  h += part.map((i, k) => (r === 'next' ? nextCard(i, d.at + k) : readCard(r, i))).join('');
  h += `${RW}${d.at ? `${BA}back">${esc(QZ.back)}${BE}` : ''}${SP}muted small">${esc(QZ.left(n(Math.min(d.ids.length, d.at + part.length)), n(d.ids.length)))}</span>${BT}btn primary" data-act="${end ? 'again' : 'more'}">${esc(end ? QZ.again : r === 'next' ? QZ.more : QZ.moreV)}${BE}</div>`;
  put(h);
}

// the text of the span's suras (and of the next sura when the span ends a sura: the answer to its last verse), read
// once and kept offline
async function load() {
  rc.drop(); audio.stop(); chrome();
  const c = cur(), g = ++gen; pend = 0; list = verses(meta, c.from, c.to); head();
  const need = surasOf(meta, c.from, c.to), nx = nextOf(c.to); if (nx && nx[1] === 1) need.push(nx[0]);
  const miss = need.filter(s => !texts[s]);
  if (miss.length) {
    put(`<p class="muted" role="status">${esc(QZ.loading)}</p>`);
    try { (await Promise.all(miss.map(s => loadQuran(s)))).forEach((q, i) => { texts[miss[i]] = q.ayat; }); if (g !== gen) return false; }
    // QZ-18: what was said of the span before is cleared, so the message is the next thing under the picker
    catch { if (g !== gen) return false; for (const id of ['#qzSpan', '#qzTally', '#qzGo', '#rounds']) $(id).innerHTML = ''; put(`${DV}banner" role="alert">${esc(QZ.offline)} ${BA}retry">${esc(QZ.retry)}${BE}</div>`); return false; }
  }
  if (!(await loadWritten(c, g))) return false;
  tally(); paint(); save(); return true; // (the decks just dealt are kept: a reload shows the same cards)
}
function draw() { main.innerHTML = pickerHtml(); return load(); }

(async () => {
  const Q = new URLSearchParams(location.search);
  await ui.initPage({ notes: ['quran'], keep: [] });
  [meta, K] = await Promise.all([loadMeta(), getJson('data/quran/next-prompts.json').then(j => j.k)]);
  st = { kind: 'rub', a: 1, b: 1, round: 'next', decks: {}, stage: 1, all: false, ...((await store.get(KEY)) || {}) };
  grades = (await store.get(GKEY)) || {};
  exams = (await loadIndex().catch(() => ({ exams: [] }))).exams.filter(e => e.kind === 'quran' && e.status === 'published' && e.sura && e.file);
  // a link may name the span: …?by=rub&from=5&to=6
  if (KINDS.includes(Q.get('by')) && unit(meta, Q.get('by'), +Q.get('from'))) { const k = Q.get('by'), a = +Q.get('from'), b = unit(meta, k, +Q.get('to')) ? +Q.get('to') : a; if (spanKey({ kind: k, a, b }) !== spanKey(st)) setSpan(k, a, b); }
  if (!unit(meta, st.kind, st.a) || !unit(meta, st.kind, st.b)) { st.kind = 'rub'; st.a = st.b = 1; }
  asr = await rc.available(); await aa.init(); audio.on('change', aa.sync);
  addEventListener('online', () => { if ($('#qs [data-act="retry"]')) load(); });   // QZ-18: back online, the span loads by itself
  await loadToday();
  await draw();
  // back to the tab, or a new day: what the plan, the review or «التسميع الحر» changed meanwhile is shown
  ui.onRefresh(async () => { grades = (await store.get(GKEY)) || {}; await loadToday(); chrome(); tally(); paint(); });
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  main.addEventListener('toggle', e => { if (e.target.closest?.('#qzRecent')) { st.recentOpen = e.target.open; save(); } }, true);
  watch(main, () => (st.fold ||= {}), save);

  main.addEventListener('change', async e => {
    if (e.target.id !== 'qzA' && e.target.id !== 'qzB') return;
    setSpan(st.kind, ...pick(e.target, $('#qzA'), $('#qzB'))); save(); await load();
  });
  main.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.kind) {
      // the same place in the new unit: the unit that holds the span's first verse
      const u = unitOf(meta, d.kind, ...cur().from); setSpan(d.kind, u, u); save(); await draw(); $(`[data-kind="${st.kind}"]`)?.focus(); return;
    }
    // QZ-15 / QZ-16: a span of today's plan, or one left lately with its place
    if (d.today != null || d.recent != null) {
      const x = d.today != null ? { kind: 'page', ...todays[+d.today] } : recents()[+d.recent];
      if (x && spanKey(x) !== spanKey(st)) { setSpan(x.kind, x.a, x.b, d.recent != null ? x : null); save(); await draw(); }
      $('#rounds')?.scrollIntoView({ block: 'start', behavior: ui.glide() }); foc('#tab-' + st.round); return;
    }
    if (b.getAttribute('role') === 'tab' || d.go) { rc.drop(); audio.stop(); st.round = d.go || b.id.slice(4); save(); tabs(); paint(); if (d.go) toTabs(); foc('#tab-' + st.round); return; }
    if (d.wopen) { const q = ofType(st.round)[d.wopen], open = wopen[q.id] = 'up' in d || !wopen[q.id]; rc.toggle(q.id, open, () => $('#w-' + d.wopen), paint, b); return; }
    if (d.wg) { const q = ofType(st.round)[d.wg]; setWritten(q, rc.pick(recHost(q), states[q.src].grades[q.id], d.v)); foc(`[data-wg="${d.wg}"][data-v="${d.v}"]`); return; }
    // QZ-13: the voice check and the answer in the reciter's voice
    if (d.rw != null) { const q = byId(d.for); rc.retag(q.id, +d.rw, recHost(q)); return; }
    if (d.ans) { aa.toggle(byId(d.ans)); aa.sync(); return; }
    if (d.rec) { const q = byId(d.rec); await rc.tap(q.id, rc.words(q, corpus), recHost(q)); return; }
    if (d.act === 'retry') { await load(); return; }
    // QZ-22: the order chosen is remembered; the round shown is dealt again in it
    if (d.sort) {
      if (b.getAttribute('aria-pressed') === 'true') return;   // the order already shown: nothing moves
      st.ord = +d.sort;
      if (WRITTEN.includes(st.round)) { for (const t of WRITTEN) st.decks[t] = null; dealW(); } else if (!deck(st.round).r === !st.ord) st.decks[st.round] = null;
      save(); paint(); foc(`[data-sort="${d.sort}"]`); return;
    }
    if (DRILLS[st.round] || st.round === 'rand') {
      const r = st.round, dr = DRILLS[r] ? drill(r) : null;
      if (d.act === 'roll') { let i; do i = Math.floor(Math.random() * list.length); while (st.rand && i === st.rand.i && list.length > 1); st.rand = { of: spanKey(st), i, open: false }; }
      else if (d.act === 'rshow') st.rand.open = true;
      else if (d.act === 'dmore') { dr.last = dr.ids.slice(dr.at, dr.at + DSIZE[r]); dr.queue = dr.last.slice(); dr.at += dr.last.length; }
      else if (d.act === 'dnext') { const i = dr.queue.shift(); if (verdict(r, dr, i) !== 'ok') dr.queue.push(i); dr.pick = dr.pp = dr.ppos = null; dr.picked = []; }
      else if (d.act === 'dundo') dr.picked.pop();
      else if (d.act === 'again') st.decks[r] = null;
      else if (d.pick || d.ord || d.pp || d.ppos) drillTap(r, d);
      else return;
      save(); paint(); ($('[data-act="dnext"], [data-act="rshow"]') || $('#qs button:not([disabled])'))?.focus(PS); $('#qs .drill')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const dk = deck(st.round);
    // QZ-24: the same button shows and hides, as on every card
    if (d.open) {
      const open = 'up' in d || !dk.open[d.open]; if (open) dk.open[d.open] = true; else delete dk.open[d.open];
      rc.toggle(asked(+d.open).id, open, () => $('#q-' + d.open), () => { save(); paint(); }, b); return;
    }
    if (d.g) { setVerse(+d.g, rc.pick(recHost(asked(+d.g)), grades[vk(list[+d.g])], d.v)); foc(`#q-${d.g} [data-v="${d.v}"]`); return; }
    if (d.act === 'more' || d.act === 'back') { dk.at = Math.max(0, dk.at + (d.act === 'more' ? 1 : -1) * BATCH[st.round]); }
    else if (d.act === 'again') { st.decks[st.round] = null; }
    else if (d.act === 'all') st.all = !st.all;
    else if (d.act === 'harder' || d.act === 'easier') { st.stage = Math.max(1, Math.min(STAGES, st.stage + (d.act === 'harder' ? 1 : -1))); peek = {}; }
    else if (d.flw != null || d.hw != null) { const id = b.closest('[data-card]').dataset.card; (peek[id] = peek[id] || {})[d.flw ?? d.hw] = true; paint(); return; }
    else return;
    save(); paint();
    if (d.act === 'more' || d.act === 'back' || d.act === 'again') toTabs(); else foc(`[data-act="${d.act}"]:not([disabled]), [data-act]`);
  });
  // the arrow keys move between the rounds (tablist)
  main.addEventListener('keydown', e => {
    if (!e.target.classList?.contains('rt')) return; const k = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (!k) return;
    e.preventDefault(); const tabs = ui.$$('.rt'), j = Math.max(0, Math.min(tabs.length - 1, tabs.indexOf(e.target) + k)); tabs[j].click(); tabs[j].focus();
  });
})();
