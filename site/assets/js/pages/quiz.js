// «اختبار أي مدى» (QZ-01…10; owner 2026-12-08: «نغطي كل اجزاء القرءان … بالجزء و بالسورة و بالصفحة و بالربع»).
// One exam over any stretch of the Quran, chosen by rub', page, sura or juz'. Nothing is written by hand: the rounds
// are made from the Tanzil text; «أكمل بعد الآية» shows the least end of a verse that occurs once in the Quran
// (data/quran/next-prompts.json, EX-31). A grade is kept on its verse, so every span that holds the verse shows it.
import { S } from '../core/strings.ar.js';
import { QZ } from '../core/strings.quiz.ar.js';
import { esc, n } from '../core/fmt.js';
import { getJson } from '../core/base.js';
import { loadMeta, loadQuran, loadIndex, loadExam, loadOutlineIndex, loadOutline, answerNumbers, answerRefs } from '../core/content.js';
import { getType } from '../core/registry.js';
import * as audio from '../core/audio.js';
import * as rc from '../core/rec-card.js';
import * as aa from '../core/answer-audio.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import { grade as writeGrade, newSession, makeSnap } from '../core/grading.js';
import { refHtml, refText, promptHtml, inlineHtml, inlineText, itemText } from '../core/render.js';
import { parseRef } from '../core/refs.js';
import { nextOf as nextIn, promptRefs as promptIn } from '../core/next-prompt.js';
import { plan as planToday, rollDay, today } from '../core/hifz-logic.js';
import { shuffle, numberChoices } from '../core/choices.js';
import { pageOf } from '../core/pages.js';
import { goRow } from '../core/go.js';
import { SPAN, windows, shownOrder, openWords, opening } from '../types/order-verses.js';
import { KINDS, count, unit, span, verses, unitOf, surasOf, ord } from '../core/span-logic.js';
import { lettersHtml } from '../types/first-letters.js';
import { hideHtml, STAGES } from '../types/progressive-hide.js';

const KEY = 'quiz', GKEY = 'quiz:g', BATCH = { next: 8, letters: 5, hide: 5 };
// QZ-11: the written rounds of the exams (§3.3), shown when the span holds their verses, in the exams' own order
const WRITTEN = ['pages', 'topic-end', 'repeated-word', 'lookalikes', 'mid-verse', 'chain'];
// QZ-12: the exams' drills over any span — one question at a time, ten to a batch, a miss comes back in the same batch
const DRILLS = { which: 'which-number', order: 'order-verses', pmap: 'page-map' }, DSIZE = { which: 10, order: 5, pmap: 10 };
const main = ui.$('#main'), session = newSession();
let meta, K, st, grades, list = [], texts = {}, peek = {}, extra = {}, exams = [], written = [], sums = [], ROUNDS = [], asr = false;
const name = s => meta.suras[s - 1].name, vk = v => v[0] + ':' + v[1];
const corpus = { verse: (s, a) => texts[s]?.[a - 1] ?? extra[s + ':' + a], bayt: () => undefined, review: () => undefined, chapters: [] };
const save = () => store.set(KEY, st);
let gw = Promise.resolve(); // the writes of `quiz:g`, one after the other

const optLabel = (kind, k) => { const u = unit(meta, kind, k), [s, a] = u.from; return kind === 'juz' ? QZ.unit.juz(n(k)) : kind === 'rub' ? QZ.unit.rub(n(k), name(s), n(a)) : QZ.unit[kind](n(k), name(s)); };
const cur = () => span(meta, st.kind, st.a, st.b);

// the end of verse v shown in «أكمل بعد الآية»: its last k words, reaching into the verses before it when it must
const promptRefs = v => promptIn(K, corpus.verse, v), nextOf = v => nextIn(meta, v);

// a round's deck over the span: verse positions in the list, shuffled for «أكمل» and in order for the reading rounds
function deck(r) {
  const d = st.decks[r]; if (d && d.of === st.kind + st.a + '-' + st.b) return d;
  const ids = list.map((_, i) => i).filter(i => r !== 'next' || (K[list[i][0]][list[i][1] - 1] && nextOf(list[i])));
  // «أكمل»: shuffled, the verses not answered yet first
  const un = i => !grades[vk(list[i])];
  return (st.decks[r] = { of: st.kind + st.a + '-' + st.b, ids: r === 'next' ? [...shuffle(ids.filter(un)), ...shuffle(ids.filter(i => !un(i)))] : ids, at: 0, open: {} });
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
const todayHtml = () => (todays.length ? `<b>${esc(QZ.today)}</b><div class="chips">${todays.map((t, i) => `<button type="button" class="chip" data-today="${i}" aria-pressed="${st.kind === 'page' && st.a === t.a && st.b === t.b}">${esc(QZ.todayPages(QZ.track[t.k], n(t.a), t.b !== t.a ? n(t.b) : ''))}</button>`).join('')}</div>` : '');

// QZ-16: «كمّل من حيث وقفت» — the spans left lately with something done in them, each with its round and its place
// in every deck, to go back to where it was left
const spanKey = x => x.kind + x.a + '-' + x.b;
const worked = d => d && (d.at > 0 || Object.keys(d.open || {}).length || Object.keys(d.first || {}).length);
function remember() {
  // only the decks something was done in are kept (a juz' deals hundreds of verses into every round)
  const k = spanKey(st), decks = {}; for (const [r, d] of Object.entries(st.decks || {})) if (d && d.of === k && worked(d)) decks[r] = d;
  const rest = (st.recent || []).filter(x => spanKey(x) !== k);
  st.recent = Object.keys(decks).length ? [{ kind: st.kind, a: st.a, b: st.b, round: st.round, t: title(st.round), decks }, ...rest].slice(0, 4) : rest;
}
function setSpan(kind, a, b, from) {
  // a span in the list keeps its place however it is chosen again (the picker, a chip of today's plan, a link)
  from ||= (st.recent || []).find(x => spanKey(x) === spanKey({ kind, a, b }));
  remember(); st.kind = kind; st.a = a; st.b = b;
  if (from) { st.round = from.round; st.decks = { ...st.decks, ...from.decks }; }
  st.recent = (st.recent || []).filter(x => spanKey(x) !== spanKey(st));
}
const spanLabel = x => (x.a === x.b ? optLabel(x.kind, x.a) : QZ.spanTo(optLabel(x.kind, x.a), x.kind === 'sura' ? name(x.b) : QZ.unitShort[x.kind](n(x.b))));
const recents = () => (st.recent || []).filter(x => unit(meta, x.kind, x.a) && unit(meta, x.kind, x.b));
// folded under the picker, above the rounds: it grows as spans are left, and nothing may move the «من» the reader is using
function recentHtml() {
  const R = recents(); if (!R.length) return '';
  return `<details class="panel"${st.recentOpen ? ' open' : ''}><summary>${esc(QZ.resume(n(R.length)))}</summary><div class="stack">${R.map((x, i) => {
    const d = x.decks[x.round], at = !d?.ids ? 0 : DRILLS[x.round] ? d.at : Math.min(d.ids.length, d.at + (BATCH[x.round] || 0));
    return `<button type="button" class="btn qz-res" data-recent="${i}"><span>${esc(spanLabel(x))}</span><span class="muted small">${esc(x.t || QZ.rounds[x.round] || '')}${d?.ids && at ? ' – ' + esc(QZ.left(n(at), n(d.ids.length))) : ''}</span></button>`;
  }).join('')}</div></details>`;
}
// the two short lists, drawn again whenever the span changes
function chrome() { const r = ui.$('#qzRecent'), t = ui.$('#qzToday'); if (r) { r.innerHTML = recentHtml(); r.hidden = !r.innerHTML; } if (t) { t.innerHTML = todayHtml(); t.hidden = !t.innerHTML; } }

function pickerHtml() {
  const N = count(meta, st.kind), opts = sel => Array.from({ length: N }, (_, i) => `<option value="${i + 1}"${i + 1 === sel ? ' selected' : ''}>${esc(optLabel(st.kind, i + 1))}</option>`).join('');
  return `<section class="panel stack"><p class="muted small">${esc(QZ.intro)}</p>
    <div class="stack" id="qzToday" hidden></div>
    <div class="chips" role="group" aria-label="${esc(QZ.kindLabel)}">${KINDS.map(k => `<button type="button" class="chip" data-kind="${k}" aria-pressed="${st.kind === k}">${esc(QZ.kinds[k])}</button>`).join('')}</div>
    <div class="field"><label for="qzA">${esc(QZ.from)}</label><select id="qzA">${opts(st.a)}</select></div>
    <div class="field"><label for="qzB">${esc(QZ.to)}</label><select id="qzB">${opts(st.b)}</select></div>
    <p class="small" id="qzSpan" aria-live="polite"></p><p class="muted small" id="qzTally"></p><div id="qzGo"></div></section>
    <div id="qzRecent" hidden></div>
    <nav class="rounds" role="tablist" id="rounds" aria-label="${esc(QZ.roundsLabel)}"></nav>
    <div id="qs" role="tabpanel" class="stack"></div>`;
}

// QZ-11 (owner 2026-12-08: «امتحانات البقرة … مش دي خلاص متغطية بامتحانات المدى» — «ماتضيعش حاجة»): the written
// questions and look-alike notes of the exams whose verses the span holds. Nothing is copied: the questions keep their ids, and
// their grades stay in the exam's own saved state (`exam:<id>`), so what was answered there is here and the reverse.
// What arrives for a span no longer chosen is dropped (`g`, the span's load number).
const loaded = {}, states = {}, wopen = {};
let gen = 0, pend = false;
async function loadWritten(c, g) {
  const W = [], U = [], a = ord(meta, ...c.from), z = ord(meta, ...c.to); let moved = false;
  for (const e of exams) {
    const [lo, hi] = e.range, held = v => { const o = ord(meta, e.sura, v); return o >= a && o <= z; };
    if (ord(meta, e.sura, hi) < a || ord(meta, e.sura, lo) > z) continue;
    const ex = loaded[e.id] ||= await loadExam(e);
    states[e.id] ||= { grades: {}, ...(await store.get('exam:' + e.id)) };
    if (!Object.keys(extra).length) extra = (await getJson('data/quran/extra.json').catch(() => null))?.ayat || {};
    if (g !== gen) return;
    for (const q of ex.questions) {
      // as in EX-40: a question belongs to the first verse of its answer that is the exam's own
      const v = answerNumbers(q), at = v.find(x => x >= lo && x <= hi) ?? (v[0] < lo ? lo : hi);
      if (!held(at)) continue;
      if (WRITTEN.includes(q.type)) W.push(q);
      // a written «أكمل بعد الآية» is the generated one of the verse before its answer: its grade moves to that verse, once
      else if (q.type === 'next' && v[0] > 1) { const k = e.sura + ':' + (v[0] - 1), g = states[e.id].grades[q.id]; if (g && !grades[k]) { grades[k] = g; moved = true; } }
    }
    for (const b of ex.summary || []) {
      const items = b.kind === 'lookalikes' ? b.items.filter(it => it.refs.some(r => { const p = parseRef(r); return p.sura === e.sura && held(p.aya); })) : [];
      if (items.length) U.push({ ...b, items, ours: ex.review === 'unreviewed', k: ord(meta, e.sura, hi) + 0.5 });
    }
    for (const r of ex.rounds) titles[r.id] ||= r.title;
  }
  written = W; sums = U; if (moved) store.set(GKEY, grades);
  // QZ-19 (owner 2026-12-23: «نكمله ل باقي السور»): the outlines of the span's suras (data/outlines/, DATA-64): their
  // sections that hold an item starting in the span, then the sura's aim (CNT-04), in Quran order. The index is
  // precached: the tab is there at once, «loading» in it until the files come, and goes only if nothing belongs.
  const oi = await loadOutlineIndex().catch(() => null), ss = surasOf(meta, c.from, c.to).filter(s => oi?.suras.includes(s));
  if (g !== gen) return false;
  const add = o => {
    if (g !== gen || !o) return; const s = o.sura, n0 = U.length;
    for (const x of o.sections) {
      const items = x.items.filter(it => { const p = ord(meta, s, parseRef(it.range).aya); return p >= a && p <= z; });
      if (items.length) U.push({ ...x, sura: s, one: o.sections.length === 1, items, ours: x.review === 'unreviewed', k: ord(meta, s, x.from) });
    }
    if (o.aim && U.length > n0) U.push({ aim: o.aim, sura: s, k: ord(meta, s, 1) - 0.5 });
    U.sort((x, y) => x.k - y.k); if (st.round === 'summary') keep(renderRound);
  };
  pend = ss.length > 0;
  Promise.all(ss.map(s => loadOutline(s).then(add, () => 0))).then(() => { if (g === gen && pend) { pend = false; if (st.round === 'summary') keep(() => { if (!sums.length) tabs(); renderRound(); }); else if (!sums.length) keep(tabs); } });
  return true;
}
// a redraw keeps the focus (NFR-FEEL): the same control, or the round's tab
function keep(f) {
  const e = document.activeElement, q = e?.id ? '#' + e.id : e?.dataset?.go ? `[data-go="${e.dataset.go}"]` : '', r = e?.closest?.('#rounds');
  f(); if (q && !e.isConnected) (ui.$(q) || (r && ui.$('#tab-' + st.round)))?.focus({ preventScroll: true });
}
const titles = {}, title = r => QZ.rounds[r] || titles[r] || r;
const ofType = r => written.filter(q => q.type === r);
function tabs() {
  ROUNDS = [sums.length || pend ? 'summary' : '', 'next', ...WRITTEN.filter(t => ofType(t).length), 'rand', 'which', 'letters', 'hide', list.length >= SPAN ? 'order' : '', 'pmap'].filter(Boolean);
  if (!ROUNDS.includes(st.round)) st.round = 'next';
  ui.$('#rounds').innerHTML = ROUNDS.map(r => { const qs = ofType(r), done = qs.filter(q => states[q.src].grades[q.id]).length;
    return `<button type="button" role="tab" class="rt" id="tab-${r}" aria-controls="qs" aria-selected="${st.round === r}" tabindex="${st.round === r ? 0 : -1}">${esc(title(r))}${qs.length ? `<span class="c">${n(done)}/${n(qs.length)}</span>` : ''}</button>`; }).join('');
}
// the «ours» note says the quoted aims are not ours (CNT-04); a corrected point shows its source (CNT-02)
const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
function summaryHtml() {
  return (sums.some(b => b.ours) ? `<p class="muted small" role="note">${esc(sums.some(b => b.aim) ? QZ.oursAim : S.exam.oursSummary)}</p>` : '') + sums.map(b => (b.aim ? `<p class="muted small aim">${esc(QZ.aim(name(b.sura), QZ.books[b.aim.book][0]))} «${inlineHtml(b.aim.text, { ...corpus, verse: (s, a) => b.aim.ayat?.[s + ':' + a] ?? corpus.verse(s, a) })}» – ${link(b.aim.src, QZ.books[b.aim.book][1])}</p>`
    : `<div class="q sum"><h3>${esc(b.rub ? QZ.sec(b.one ? '' : n(b.rub), name(b.sura), n(b.from), n(b.to), b.title) : b.title || S.exam.lookalikes)}</h3><ul>${b.items.map(it => {
    const rs = it.range ? [parseRef(it.range)] : it.refs.map(parseRef), ref = it.range ? (rs[0].aya === rs[0].ayaTo ? n(rs[0].aya) : n(rs[0].aya) + '–' + n(rs[0].ayaTo)) : rs.map(p => n(p.aya)).join(' / ');
    return `<li><span class="ref">${ref}</span><span class="tx">${inlineHtml(it.text, corpus)}${it.src ? ` <small class="muted">(${esc(S.source)}: ${it.src.map(([t, u]) => link(u, t)).join('، ')})</small>` : ''}</span></li>`; }).join('')}</ul></div>`)).join('');
}
// VIS-06: the grade given, as a badge under the question («صحيح» with the test icon), on both kinds of card
const tag = g => (g ? `<span class="gradetag ${g}">${g === 'ok' ? ui.icon('i-test') : ''}${esc(S.grades[g])}</span>` : '');
function writtenCard(q, i) {
  const t = getType(q.type), g = states[q.src].grades[q.id] || '', open = !!wopen[q.id], ctx = { corpus, exam: loaded[q.src] };
  let h = `<article class="q${g ? ' r-' + g : ''}" id="w-${i}"><div class="qtop"><span class="qn">${esc(QZ.q(n(i + 1)))}</span>${q.ask ? `<span class="ask">${inlineHtml(q.ask, corpus)}</span>` : ''}</div>${t.render(q, ctx)}${tag(g)}`;
  if (open) h += `<div class="ans"><div class="ans-h">${esc(S.exam.answerH)}</div>${t.answerView(q, ctx)}${aa.button(q) ? `<div>${aa.button(q)}</div>` : ''}</div>`;
  const words = asr && rc.words(q, corpus); if (words) h += rc.html(q.id, words, states[q.src].rec?.[q.id]);
  return h + `<div class="row"><button type="button" class="btn${open ? '' : ' show'}" data-wopen="${i}" aria-expanded="${open}">${esc(open ? S.exam.hide : S.exam.reveal)}</button>
    <div class="grade" role="group" aria-label="${esc(QZ.gradeGroup)}">${['ok', 'mid', 'bad'].map(x => `<button type="button" class="g ${x}" data-wg="${i}" data-v="${x}" aria-pressed="${g === x}">${esc(S.grades[x])}</button>`).join('')}</div></div></article>`;
}

// the verses of the span stand in for the verse numbers the exam's drills count in: a card is its place in `list`
const E = S.exam, oc = { verse: (_, i) => corpus.verse(...list[i]) }, label = i => QZ.verse(name(list[i][0]), n(list[i][1]));
function drill(r) {
  const of = st.kind + st.a + '-' + st.b; let d = st.decks[r];
  if (!d || d.of !== of) d = st.decks[r] = { of, ids: shuffle(r === 'order' ? windows(0, list.length - 1) : list.map((_, i) => i)), at: 0, queue: [], last: [], first: {}, tries: {}, picked: [], seed: newSession() };
  return d;
}
const judged = (r, d, i) => (r === 'which' ? d.pick != null : r === 'order' ? d.picked.length === SPAN : d.pp != null && d.ppos != null);
function verdict(r, d, i) {
  if (r === 'which') return d.pick === list[i][1] ? 'ok' : 'bad';
  if (r === 'order') return d.picked.every((x, k) => x === i + k) ? 'ok' : 'bad';
  const { page, pos } = pageOf(meta, ...list[i]), hit = (d.pp === page) + (d.ppos === pos); return hit === 2 ? 'ok' : hit ? 'mid' : 'bad';
}
function drillHtml(r) {
  const d = drill(r), N = d.ids.length, or = r === 'order', ok = xs => xs.filter(x => d.first[x] === 'ok').length;
  if (!d.queue.length) {
    let h = '<div class="q drill">';
    if (d.last.length) h += `<p class="banner ${ok(d.last) === d.last.length ? 'good' : ''}">${esc((or ? E.orBatch : r === 'pmap' ? E.pmBatch : E.drillBatch)(n(ok(d.last)), n(d.last.length)))}</p>`;
    if (d.at >= N) {
      const missed = d.ids.filter(x => d.first[x] && d.first[x] !== 'ok').sort((x, y) => x - y);
      h += `<h3>${esc((or ? E.orAll : E.drillAll)(n(ok(d.ids)), n(N)))}</h3>${missed.length ? `<p class="muted">${esc(or ? E.orMissed : E.drillMissed)} ${missed.map(x => esc(label(x))).join('، ')}</p>` : ''}
        <div class="row"><button type="button" class="btn primary" data-act="again">${esc(E.drillAgain)}</button></div>`;
    } else h += `<p class="muted">${esc((or ? E.orLeft : E.drillLeft)(n(N - d.at), n(N)))}</p><div class="row"><button type="button" class="btn primary" data-act="dmore">${esc(d.at ? E.drillMore(n(Math.min(DSIZE[r], N - d.at))) : E.drillStart(n(Math.min(DSIZE[r], N))))}</button></div>`;
    return h + '</div>';
  }
  const i = d.queue[0], v = list[i], done = judged(r, d, i), g = done ? verdict(r, d, i) : '', seed = d.seed + ':' + i + ':' + ((d.tries[i] || 0) - (done ? 1 : 0));
  let h = `<article class="q drill${g ? ' r-' + g : ''}"><div class="qtags"><span class="qtag">${esc(or ? QZ.group(label(i), label(i + SPAN - 1)) : name(v[0]))}</span><span class="qn">${esc(E.drillInBatch(n(d.queue.length)))}</span></div>`;
  const next = `<div class="row"><button type="button" class="btn primary" data-act="dnext">${esc(E.drillNext)}</button></div>`;
  if (r === 'which') {
    // the numbers to choose from are those of the verse's sura inside the span
    const same = list.filter(x => x[0] === v[0]), lo = same[0][1], hi = same.at(-1)[1];
    h += `<div class="ask">${esc(E.drillAskAya)}</div><div class="prompt">${refHtml(vk(v), corpus, { verseNums: false })}</div>
      <div class="choices" role="group" aria-label="${esc(E.drillChoose)}">${numberChoices(v[1], lo, hi, seed).map(c => `<button type="button" class="choice${done && c === v[1] ? ' right' : ''}${d.pick === c && c !== v[1] ? ' wrong' : ''}" data-pick="${c}"${done ? ' disabled' : ''}>${n(c)}</button>`).join('')}</div>`;
    if (done) h += `<div class="drill-fb"><div class="bignum">${n(v[1])}</div><p>${esc(g === 'ok' ? E.drillRight : E.drillWrong(n(v[1])))}</p></div>` + next;
  } else if (or) {
    const k = openWords(oc, 'quran', i);
    h += `<div class="ask">${esc(E.orAsk)}</div><div class="ord">${shownOrder(i, d.seed + (d.tries[i] || 0) - (done ? 1 : 0)).map(x => { const at = d.picked.indexOf(x);
      return `<button type="button" class="ord-i${at < 0 ? '' : done ? (x === i + at ? ' right' : ' wrong') : ' on'}" data-ord="${x}"${at >= 0 ? ' aria-pressed="true"' : ''}${done ? ' disabled' : ''}><span class="ord-n">${at >= 0 ? n(at + 1) : ''}</span><span class="ord-t">${esc(opening(oc, 'quran', x, k))}</span>${done ? `<b class="ord-r">${n(list[x][1])}</b>` : ''}</button>`; }).join('')}</div>`;
    if (done) h += `<p class="banner ${g === 'ok' ? 'good' : 'warn'}" role="status">${esc(g === 'ok' ? E.orRight : E.orWrong)}</p>` + next;
    else if (d.picked.length) h += `<div class="row"><button type="button" class="btn" data-act="dundo">${esc(E.orUndo)}</button></div>`;
  } else {
    const { page, pos } = pageOf(meta, ...v), cls = (sel, x, right) => (done ? (x === right ? ' right' : sel === x ? ' wrong' : '') : sel === x ? ' on' : '');
    h += `<div class="ask">${esc(E.pmAsk)}</div><div class="prompt">${refHtml(vk(v), corpus, { verseNums: false })}</div>
      <div class="muted small">${esc(E.pmPage)}</div><div class="choices">${numberChoices(page, Math.max(1, page - 3), Math.min(604, page + 3), seed).map(c => `<button type="button" class="choice${cls(d.pp, c, page)}" data-pp="${c}"${done ? ' disabled' : ''} aria-pressed="${d.pp === c}">${n(c)}</button>`).join('')}</div>
      <div class="muted small">${esc(E.pmPos)}</div><div class="choices pos">${['first', 'mid', 'last'].map(x => `<button type="button" class="choice${cls(d.ppos, x, pos)}" data-ppos="${x}"${done ? ' disabled' : ''} aria-pressed="${d.ppos === x}">${esc(E.pmPosL[x])}</button>`).join('')}</div>`;
    if (done) h += `<p class="banner ${g === 'ok' ? 'good' : 'warn'}" role="status">${esc(E.pmAns(n(v[1]), n(page), E.pmPosL[pos]))}</p>` + next;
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
  const r = st.rand, v = r && r.of === st.kind + st.a + '-' + st.b ? list[r.i] : null;
  let h = `<div class="q"><div class="rand"><button type="button" class="btn show" data-act="roll">${esc(E.randAya)}</button>`;
  if (v) h += `<div class="bignum">${n(v[1])}</div><span class="muted">${esc(QZ.readIt(name(v[0]), n(v[1])))}</span>` + (r.open ? `<div class="ans"><div class="al"><span class="ref">${n(v[1])}</span><span class="tx">${refHtml(vk(v), corpus, { verseNums: false })}</span></div></div>` : `<button type="button" class="btn" data-act="rshow">${esc(E.show)}</button>`);
  return h + '</div></div>';
}

function tally() {
  const c = cur(), g = { ok: 0, mid: 0, bad: 0 }; let t = 0;
  for (const v of list) { if (!K[v[0]][v[1] - 1] || !nextOf(v)) continue; t++; const x = grades[vk(v)]; if (x) g[x]++; }
  ui.$('#qzSpan').textContent = QZ.span(n(list.length), QZ.verse(name(c.from[0]), n(c.from[1])), QZ.verse(name(c.to[0]), n(c.to[1])));
  const done = g.ok + g.mid + g.bad;
  ui.$('#qzTally').textContent = done ? QZ.tally(n(done), n(t), n(g.ok), n(g.mid), n(g.bad)) : QZ.none;
  ui.$('#qzGo').innerHTML = goRow(pageOf(meta, ...c.from).page, pageOf(meta, ...c.to).page, 'test');   // HUB-13: hear it, read it
  tabs();
}

// «أكمل بعد الآية» of a verse as a question the voice check and the answer audio understand
const asked = i => ({ id: `q/${vk(list[i])}/next`, i, answer: [{ ref: vk(nextOf(list[i])) }] });
// a question by its id: a written one, or a generated «أكمل»
const byId = id => written.find(q => q.id === id) || asked(list.findIndex(v => `q/${vk(v)}/next` === id));
function setVerse(i, g) {
  const v = list[i], key = vk(v), nx = nextOf(v);
  if (g) grades[key] = g; else delete grades[key];
  tally(); renderRound();
  // merged with what the review or «التسميع الحر» wrote meanwhile (QZ-17): only this verse is this page's to change
  gw = gw.then(() => store.get(GKEY)).then(G => { G = G || {}; if (g) G[key] = g; else delete G[key]; grades = { ...G, ...grades }; if (!g) delete grades[key]; return store.set(GKEY, G); }).catch(() => {});
  writeGrade({ session, qid: `q/${key}/next`, g, tool: 'exam', src: 'quran', type: 'next',
    snap: g ? makeSnap({ ask: QZ.after, prompt: '… ' + promptRefs(v).map(r => refText(r, corpus)).join(' '), answerRefs: [vk(nx)], answer: refText(vk(nx), corpus), unit: S.units.quran }) : undefined });
}
function setWritten(q, g) {
  // the grade of a written question is the exam's own grade (QZ-11)
  const S0 = states[q.src];
  if (g) { S0.grades[q.id] = g; wopen[q.id] = true; } else delete S0.grades[q.id];
  S0.updatedAt = Date.now(); store.set('exam:' + q.src, S0); tabs(); renderRound();
  writeGrade({ session, qid: q.id, g, tool: 'exam', src: q.src, type: q.type,
    snap: g ? makeSnap({ ask: q.ask ? inlineText(q.ask, corpus) : '', prompt: (q.prompt || []).map(it => itemText(it, corpus)).join(' '), answerRefs: answerRefs(q), answer: (q.answer || []).map(it => itemText(it, corpus)).join(' – '), unit: S.units.quran }) : undefined });
}
// what the voice check needs of the page: where a question's marks are kept, and how its grade is set
const recHost = q => (q.src ? {
  get: () => states[q.src].rec?.[q.id], set: R => { (states[q.src].rec ||= {})[q.id] = R; store.set('exam:' + q.src, states[q.src]); },
  grade: g => setWritten(q, g), render: renderRound
} : {
  get: () => st.rec?.[q.id], set: R => { (st.rec ||= {})[q.id] = R; save(); },
  grade: g => { deck('next').open[q.i] = true; setVerse(q.i, g); }, render: renderRound
});
function nextCard(i, k) {
  const v = list[i], nx = nextOf(v), g = grades[vk(v)], open = deck('next').open[i] || g;
  let h = `<article class="q${g ? ' r-' + g : ''}" id="q-${i}"><div class="qtop"><span class="qn">${esc(QZ.q(n(k + 1)))}</span><span class="ask">${esc(name(v[0]))} – ${esc(QZ.after)}</span></div>
    ${promptHtml(promptRefs(v).map((ref, j) => (j ? { ref } : { ref, dots: 'before' })), corpus)}${tag(g)}`;
  // QZ-13: the answer recited and checked by voice (REC-01…08), and heard in the reciter's voice, as in the exams
  const q = asked(i), rec = asr ? rc.html(q.id, rc.words(q, corpus), st.rec?.[q.id]) : '';
  if (!open) return h + rec + `<button type="button" class="btn show" data-open="${i}">${esc(QZ.show)}</button></article>`;
  h += `<div class="ans">${nx[1] === 1 ? `<span class="muted small">${esc(QZ.newSura(name(nx[0])))}</span> ` : ''}${refHtml(vk(nx), corpus)}${aa.button(q) ? `<div>${aa.button(q)}</div>` : ''}</div>${rec}
    <div class="grade" role="group" aria-label="${esc(QZ.gradeGroup)}">${['ok', 'mid', 'bad'].map(x => `<button type="button" class="g ${x}" data-g="${i}" data-v="${x}" aria-pressed="${g === x}">${esc(S.grades[x])}</button>`).join('')}</div></article>`;
  return h;
}
function readCard(r, i) {
  const v = list[i], text = corpus.verse(...v), id = r + i;
  const body = r === 'letters' ? lettersHtml([text], 'quran', { open: peek[id] || {}, all: st.all, tap: true }) : hideHtml([text], 'quran', v[0] * 1000 + v[1], { stage: st.stage, peek: peek[id] || {}, tap: true });
  return `<article class="q" data-card="${id}"><div class="qtop"><span class="qn">${esc(QZ.verse(name(v[0]), n(v[1])))}</span></div><div class="prompt fls${r === 'hide' ? ' hd' : ''}">${body}</div></article>`;
}

function renderRound() {
  const r0 = st.round;
  if (r0 === 'summary') { ui.$('#qs').innerHTML = summaryHtml() + (pend ? `<p class="muted" role="status">${esc(QZ.loading)}</p>` : '') + `<div class="row"><button type="button" class="btn show" data-go="next">${esc(S.exam.start)}</button></div>`; return; }
  if (WRITTEN.includes(r0)) { ui.$('#qs').innerHTML = ofType(r0).map(writtenCard).join(''); return; }
  if (DRILLS[r0]) { ui.$('#qs').innerHTML = drillHtml(r0); return; }
  if (r0 === 'rand') { ui.$('#qs').innerHTML = randHtml(); return; }
  const r = st.round, d = deck(r), part = d.ids.slice(d.at, d.at + BATCH[r]), end = d.at + part.length >= d.ids.length;
  let h = `<p class="muted">${esc(QZ[r + 'Intro'])}</p>`;
  if (r === 'letters') h += `<div class="row"><button type="button" class="btn" data-act="all" aria-pressed="${!!st.all}">${esc(st.all ? QZ.hideAll : QZ.showAll)}</button></div>`;
  if (r === 'hide') h += `<div class="row"><button type="button" class="btn" data-act="easier"${st.stage <= 1 ? ' disabled' : ''}>${esc(QZ.easier)}</button><span class="muted small" aria-live="polite">${esc(QZ.stage(n(st.stage), n(STAGES)))}</span><button type="button" class="btn" data-act="harder"${st.stage >= STAGES ? ' disabled' : ''}>${esc(QZ.harder)}</button></div>`;
  h += part.map((i, k) => (r === 'next' ? nextCard(i, d.at + k) : readCard(r, i))).join('');
  h += `<div class="row">${d.at ? `<button type="button" class="btn" data-act="back">${esc(QZ.back)}</button>` : ''}<span class="muted small">${esc(QZ.left(n(Math.min(d.ids.length, d.at + part.length)), n(d.ids.length)))}</span><button type="button" class="btn primary" data-act="${end ? 'again' : 'more'}">${esc(end ? QZ.again : r === 'next' ? QZ.more : QZ.moreV)}</button></div>`;
  ui.$('#qs').innerHTML = h;
}

// the text of the span's suras (and of the next sura when the span ends a sura: the answer to its last verse), read
// once and kept offline
async function load() {
  rc.drop(); audio.stop(); chrome();
  const c = cur(), g = ++gen; pend = false; list = verses(meta, c.from, c.to);
  const need = surasOf(meta, c.from, c.to), nx = nextOf(c.to); if (nx && nx[1] === 1) need.push(nx[0]);
  const miss = need.filter(s => !texts[s]);
  if (miss.length) {
    ui.$('#qs').innerHTML = `<p class="muted" role="status">${esc(QZ.loading)}</p>`;
    try { (await Promise.all(miss.map(s => loadQuran(s)))).forEach((q, i) => { texts[miss[i]] = q.ayat; }); if (g !== gen) return false; }
    // QZ-18: what was said of the span before is cleared, so the message is the next thing under the picker
    catch { if (g !== gen) return false; for (const id of ['#qzSpan', '#qzTally', '#qzGo', '#rounds']) ui.$(id).innerHTML = ''; ui.$('#qs').innerHTML = `<div class="banner" role="alert">${esc(QZ.offline)} <button type="button" class="btn" data-act="retry">${esc(QZ.retry)}</button></div>`; return false; }
  }
  if (!(await loadWritten(c, g))) return false;
  tally(); renderRound(); save(); return true; // (the decks just dealt are kept: a reload shows the same cards)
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
  addEventListener('online', () => { if (ui.$('#qs [data-act="retry"]')) load(); });   // QZ-18: back online, the span loads by itself
  await loadToday();
  await draw();
  // back to the tab, or a new day: what the plan, the review or «التسميع الحر» changed meanwhile is shown
  ui.onRefresh(async () => { grades = (await store.get(GKEY)) || {}; await loadToday(); chrome(); tally(); renderRound(); });
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  main.addEventListener('toggle', e => { if (e.target.closest?.('#qzRecent')) { st.recentOpen = e.target.open; save(); } }, true);

  main.addEventListener('change', async e => {
    if (e.target.id !== 'qzA' && e.target.id !== 'qzB') return;
    let a = +ui.$('#qzA').value, b = +ui.$('#qzB').value;
    // «إلى» follows «من»: one unit by default, never before it
    if (e.target.id === 'qzA' || b < a) { b = a; ui.$('#qzB').value = b; }
    setSpan(st.kind, a, b); save(); await load();
  });
  main.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.kind) {
      // the same place in the new unit: the unit that holds the span's first verse
      const from = cur().from, u = unitOf(meta, d.kind, ...from); setSpan(d.kind, u, u); save(); await draw(); ui.$(`[data-kind="${st.kind}"]`)?.focus(); return;
    }
    // QZ-15 / QZ-16: a span of today's plan, or one left lately with its place
    if (d.today != null || d.recent != null) {
      const x = d.today != null ? { kind: 'page', ...todays[+d.today] } : recents()[+d.recent];
      if (x && spanKey(x) !== spanKey(st)) { setSpan(x.kind, x.a, x.b, d.recent != null ? x : null); save(); await draw(); }
      ui.$('#rounds')?.scrollIntoView({ block: 'start', behavior: ui.glide() }); ui.$('#tab-' + st.round)?.focus({ preventScroll: true }); return;
    }
    if (b.getAttribute('role') === 'tab' || d.go) { rc.drop(); audio.stop(); st.round = d.go || b.id.slice(4); save(); tabs(); renderRound(); if (d.go) ui.$('#rounds').scrollIntoView({ block: 'start' }); ui.$('#tab-' + st.round)?.focus({ preventScroll: true }); return; }
    if (d.wopen) { const q = ofType(st.round)[d.wopen]; wopen[q.id] = !wopen[q.id]; renderRound(); ui.$(`[data-wopen="${d.wopen}"]`)?.focus({ preventScroll: true }); return; }
    if (d.wg) { const q = ofType(st.round)[d.wg]; setWritten(q, states[q.src].grades[q.id] === d.v ? null : d.v); ui.$(`[data-wg="${d.wg}"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); return; }
    // QZ-13: the voice check and the answer in the reciter's voice
    if (d.rw != null) { const q = byId(d.for); rc.retag(q.id, +d.rw, recHost(q)); return; }
    if (d.ans) { aa.toggle(byId(d.ans)); aa.sync(); return; }
    if (d.rec) { const q = byId(d.rec); await rc.tap(q.id, rc.words(q, corpus), recHost(q)); return; }
    if (d.act === 'retry') { await load(); return; }
    if (DRILLS[st.round] || st.round === 'rand') {
      const r = st.round, dr = DRILLS[r] ? drill(r) : null;
      if (d.act === 'roll') { let i; do i = Math.floor(Math.random() * list.length); while (st.rand && i === st.rand.i && list.length > 1); st.rand = { of: st.kind + st.a + '-' + st.b, i, open: false }; }
      else if (d.act === 'rshow') st.rand.open = true;
      else if (d.act === 'dmore') { dr.last = dr.ids.slice(dr.at, dr.at + DSIZE[r]); dr.queue = dr.last.slice(); dr.at += dr.last.length; }
      else if (d.act === 'dnext') { const i = dr.queue.shift(); if (verdict(r, dr, i) !== 'ok') dr.queue.push(i); dr.pick = dr.pp = dr.ppos = null; dr.picked = []; }
      else if (d.act === 'dundo') dr.picked.pop();
      else if (d.act === 'again') st.decks[r] = null;
      else if (d.pick || d.ord || d.pp || d.ppos) drillTap(r, d);
      else return;
      save(); renderRound(); (ui.$('[data-act="dnext"], [data-act="rshow"]') || ui.$('#qs button:not([disabled])'))?.focus({ preventScroll: true }); ui.$('#qs .drill')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const dk = deck(st.round);
    if (d.open) { dk.open[d.open] = true; save(); renderRound(); ui.$(`#q-${d.open} .g`)?.focus({ preventScroll: true }); return; }
    if (d.g) { setVerse(+d.g, grades[vk(list[+d.g])] === d.v ? null : d.v); ui.$(`#q-${d.g} [data-v="${d.v}"]`)?.focus({ preventScroll: true }); return; }
    if (d.act === 'more' || d.act === 'back') { dk.at = Math.max(0, dk.at + (d.act === 'more' ? 1 : -1) * BATCH[st.round]); }
    else if (d.act === 'again') { st.decks[st.round] = null; }
    else if (d.act === 'all') st.all = !st.all;
    else if (d.act === 'harder' || d.act === 'easier') { st.stage = Math.max(1, Math.min(STAGES, st.stage + (d.act === 'harder' ? 1 : -1))); peek = {}; }
    else if (d.flw != null || d.hw != null) { const id = b.closest('[data-card]').dataset.card; (peek[id] = peek[id] || {})[d.flw ?? d.hw] = true; renderRound(); return; }
    else return;
    save(); renderRound();
    if (d.act === 'more' || d.act === 'back' || d.act === 'again') ui.$('#rounds').scrollIntoView({ block: 'start' }); else ui.$(`[data-act="${d.act}"]:not([disabled]), [data-act]`)?.focus({ preventScroll: true });
  });
  // the arrow keys move between the rounds (tablist)
  main.addEventListener('keydown', e => {
    if (!e.target.classList?.contains('rt')) return; const k = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (!k) return;
    e.preventDefault(); const tabs = ui.$$('.rt'), j = Math.max(0, Math.min(tabs.length - 1, tabs.indexOf(e.target) + k)); tabs[j].click(); tabs[j].focus();
  });
})();
