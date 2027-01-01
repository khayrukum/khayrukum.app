// Exam «/exam/?id=…» (EX-01…17, IA-01/03/06).
import { S } from '../core/strings.ar.js';
import { esc, n } from '../core/fmt.js';
import { href } from '../core/base.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as platform from '../core/platform.js';
import * as audio from '../core/audio.js';
import { collection } from '../core/audio-cache.js';
import { loadIndex, loadMeta, loadPoems } from '../core/load.js';
import { loadExam, loadCorpus, poemOf, answerNumbers, answerRefs, suraRubs } from '../core/content.js';
import { baytRef, joinPauses } from '../core/refs.js';
import { getType, isGradable } from '../core/registry.js';
import { inlineHtml, inlineText, itemHtml, itemText, refHtml, refText, baytNumbers } from '../core/render.js';
import { grade as writeGrade, newSession, makeSnap } from '../core/grading.js';
import { attemptTally } from '../core/stats.js';
import { numberChoices, shuffle } from '../core/choices.js';
import { lettersHtml } from '../types/first-letters.js';
import { hideHtml, STAGES } from '../types/progressive-hide.js';
import { SPAN, windows, shownOrder, opening, openWords, card } from '../types/order-verses.js';
import { pageOf } from '../core/pages.js';
import * as rc from '../core/rec-card.js';
import * as aa from '../core/answer-audio.js';
import { fold, items, withAll, watch } from '../core/fold.js';
// markup the page repeats, written once (NFR-PERF-03: the page's bytes)
const BT = '<button type="button" class="', DV = '<div class="', RW = DV + 'row">', MS = 'class="muted small"', BE = '</button>', SP = '<span class="', BP = BT + 'btn primary" data-act="', TU = () => ex.kind === 'tuhfa', TR = num => baytRef(num, ex.poem);

const main = ui.$('#main');
const E = S.exam;
let ex, entry, corpus, st, key, session, col = null, meta = null, confirmReset = false, gradable = [], all = null;
// REC: the build's speech model (null: no microphone)
let asr = null;
const stood = {}; // EX-44: a card's place on the screen when «اكشف» opened it, until «أخفِ» uses it

const rt = () => { renderRound(); tabs(); };
const seq = ([a, z] = entry.range, d = []) => { while (a <= z) d.push(a++); return d; };
const near = () => ui.$('#qs .drill')?.scrollIntoView({ block: 'nearest' });
const qDom = id => 'q-' + id.replace(/[^a-z0-9-]/gi, '_');
// a drill's grade in the history (HIS-01): the question id is exam/type/number
const wg = (type, num, g, snap) => writeGrade({ session, qid: `${entry.id}/${type}/${num}`, g, tool: 'exam', src: entry.id, type, snap: makeSnap({ ...snap, unit: unit() }) });
const unit = () => (TU() ? S.units.tuhfa : S.units.quran);
// EX-40: one rub' of an exam keeps its own place and drills, and its grades are the exam's own (`all`: the whole exam's state)
const save = () => {
  st.updatedAt = Date.now();
  if (all) { for (const q of gradable) delete all.grades[q]; Object.assign(all.grades, st.grades); all.updatedAt = st.updatedAt; store.set('exam:' + entry.id, all); }
  return store.set(key, st);
};
const roundQs = rid => ex.questions.filter(q => q.type === rid);

function playBtn(k, label) {
  if (!col) return '';
  const it = col.byId.get(k); if (!it) return '';
  const on = audio.state().item?.key === k;
  return `${BT}play" data-play="${k}" aria-pressed="${on}">${esc(on ? E.stop : label)}${BE}`;
}
function syncPlayButtons() {
  const cur = audio.state().item?.key;
  ui.$$('[data-play]').forEach(b => { const on = b.dataset.play === cur && audio.state().item; b.setAttribute('aria-pressed', String(!!on)); b.textContent = on ? E.stop : (b.dataset.play.startsWith('chapter') ? E.listen : E.listenBayt); });
}

function header() {
  const credit = col ? `<span ${MS}>${esc(S.credit.audio)}</span>` : '';
  // VIS-06 (owner 2026-12-23, «اعملهم»): the title, then one short line — the exam's card on the hub (a rub': its exam's title)
  ui.$('#head').innerHTML = `<h1 id="title">${esc(entry.title)}</h1><span class="muted">${esc(entry.head || entry.card || '')}</span><span ${MS}>${esc(TU() ? E.usageTuhfa : E.usage)}</span>${credit}`;
  document.title = entry.title;
}

function scoreLine() {
  const t = attemptTally(st.grades, gradable);
  // VIS-06: how far, as a bar of the three grades over the exam's questions
  ui.$('#score').innerHTML = `<b>${esc(E.score(n(t.ok), n(t.mid), n(t.bad), n(gradable.length)))}</b><span class="stack-bar"><i class="ok"></i><i class="mid"></i><i class="bad"></i></span>`;
  for (const i of ui.$$('#score i')) i.style.setProperty('--w', (t[i.className] / (gradable.length || 1)) * 100 + '%');
}

function tabs() {
  ui.$('#rounds').innerHTML = ex.rounds.map(r => {
    const qs = roundQs(r.id); const g = r.gradable?.exam && qs.length;
    const done = qs.filter(q => st.grades[q.id]).length;
    const dst = DKEY[r.id] ? st[DKEY[r.id]] : null;
    if (dst) return `<button type="button" role="tab" class="rt" id="tab-${r.id}" aria-controls="qs" aria-selected="${st.round === r.id}" tabindex="${st.round === r.id ? 0 : -1}" data-round="${r.id}">${esc(r.title)}${SP}c">${n(Object.keys(dst.first).length)}/${n(dst.deck.length)}</span>${BE}`;
    const sel = st.round === r.id;
    return `<button type="button" role="tab" class="rt" id="tab-${r.id}" aria-controls="qs" aria-selected="${sel}" tabindex="${sel ? 0 : -1}" data-round="${r.id}">${esc(r.title)}${g ? `${SP}c">${n(done)}/${n(qs.length)}</span>` : ''}${BE}`;
  }).join('');
}

function summaryHtml() {
  // CLAUDE.md rule 4 (independent review 2026-12-05): titles, summaries and tips written by the project say so
  let h = ex.review === 'unreviewed' ? `<p ${MS} role="note">${esc(E.oursSummary)}</p>` : '', f = '';
  // QZ-20 (owner 2026-12-23, «B أيوه، مطوية»): each block is a fold, all closed until opened, as in «اختبار أي مدى»
  (ex.summary || []).forEach((b, i) => {
    const k = b.kind, pg = xs => `${DV}pg">${xs.map(it => `<div><b>${esc(k === 'codes' ? it.label : E.pageLabel(n(it.page)))}</b><span>${itemHtml(k === 'codes' ? { ...it, label: undefined } : it, corpus)}</span></div>`).join('')}</div>`;
    const body = k === 'outline' || k === 'lookalikes' ? items(b.items, corpus)
      : k === 'chapters' ? `<ul>${b.items.map(it => { const c = corpus.chapters[it.chapter - 1]; return `<li>${SP}ref">${c.from === c.to ? n(c.from) : n(c.from) + '–' + n(c.to)}</span>${SP}tx">${inlineHtml(it.text, corpus)}</span>${b.playable ? playBtn('chapter:' + it.chapter, E.listen) : ''}</li>`; }).join('')}</ul>`
      : k === 'pageStarts' ? pg(b.items || (meta ? pageStartItems(b.pages) : [])) : k === 'codes' ? pg(b.items) : '';
    if (body) f += fold(st.fold ||= {}, k + i, b.title || E[k] || '', body);
  });
  const first = ex.rounds.find(r => r.id !== 'summary');
  return h + withAll(f) + (first ? `${RW}${BT}btn show" data-round="${first.id}">${esc(E.start)}${BE}</div>` : '');
}
function pageStartItems([a, b]) {
  const out = [];
  for (let p = a; p <= b; p++) { const ps = meta.pages[p - 1]; if (ps && ps[0] === 2) out.push({ page: p, ref: `2:${ps[1]}:1-3` }); }
  return out;
}

function questionHtml(q, i) {
  const t = getType(q.type);
  const g = rc.mine(st.rec?.[q.id], st.grades[q.id] || '');
  const open = !!st.open[q.id];
  const ctx = { corpus, meta, exam: ex };
  let h = `<article class="q${g ? ' r-' + g : ''}" id="${qDom(q.id)}">${DV}qtop">${SP}qn">${esc(E.q(n(i + 1)))}</span>${q.ask ? `${SP}ask">${inlineHtml(q.ask, corpus)}</span>` : ''}</div>`;
  // VIS-06 (owner 2026-12-23, «اعملهم»): the grade given, as a badge under the question (as drawn: «صحيح» with the test icon)
  h += t.render(q, ctx) + (g ? `${SP}gradetag ${g}">${g === 'ok' ? ui.icon('i-test') : ''}${esc(S.grades[g])}</span>` : '');
  if (open) {
    h += `${DV}ans">${t.asked?.(q, ctx) || ''}${DV}ans-h">${esc(S.exam.answerH)}</div>${t.answerView(q, ctx)}`;
    // EX-11: first bayt reference
    if (TU()) { const b = baytNumbers(q.answer)[0]; if (b) h += `<div>${playBtn('bayt:' + b, E.listenBayt)}</div>`; }
    else { const b = aa.button(q); if (b) h += `<div>${b}</div>`; } // the answer in the reciter's voice
    h += '</div>';
  }
  const words = asr && ex.kind === 'quran' && rc.words(q, corpus);
  if (words) h += rc.html(q.id, words, st.rec?.[q.id]);
  h += `${RW}${BT}btn${open ? '' : ' show'}" data-open="${esc(q.id)}" aria-expanded="${open}">${esc(open ? E.hide : E.reveal)}${BE}`;
  if (isGradable(q.type, 'exam')) {
    h += `${DV}grade" role="group" aria-label="${esc(E.gradeGroup)}">${['ok', 'mid', 'bad'].map(k => `${BT}g ${k}" data-g="${esc(q.id)}" data-v="${k}" aria-pressed="${g === k}">${esc(S.grades[k])}${BE}`).join('')}</div>`;
  }
  return h + '</div></article>';
}

/** REC: the words to recite when the whole answer is Quran text, else null. */

function randomRound() {
  const tuhfa = TU();
  let h = `${DV}q">${DV}rand">${BT}btn show" data-act="roll">${esc(tuhfa ? E.randBayt : E.randAya)}${BE}`;
  const r = st.rand;
  if (r && r.n) {
    h += `${DV}bignum">${n(r.n)}</div>${SP}muted">${esc(tuhfa ? E.readBayt(n(r.n)) : E.readAya(n(r.n)))}</span>`;
    if (r.open) h += `${DV}ans">${DV}al">${SP}ref">${n(r.n)}</span>${SP}tx">${refHtml(tuhfa ? TR(r.n) : `2:${r.n}`, corpus, { verseNums: false })}</span></div>${tuhfa ? playBtn('bayt:' + r.n, E.listenBayt) : ''}</div>`;
    else h += `${BT}btn" data-act="randShow">${esc(E.show)}${BE}`;
  }
  return h + '</div></div>';
}

// «ما رقمها؟» drill: every verse/bayt of the exam, ten per batch, a miss comes back in the same batch.
// Not part of the exam score; the first answer per verse in a pass goes to the history (and so to «وِرد اليوم»).
const BATCH = 10;
const drillRef = num => (TU() ? TR(num) : `2:${num}`);
// Drill rounds share the batching: «ما رقمها؟» (st.drill), «أوائل الحروف» (st.letters), «الإخفاء التدريجي» (st.hide).
const DKEY = { 'which-number': 'drill', 'first-letters': 'letters', 'progressive-hide': 'hide', 'order-verses': 'order', 'page-map': 'pmap' };
const SELF = { letters: { type: 'first-letters', size: BATCH, shuffled: true }, hide: { type: 'progressive-hide', size: 5, shuffled: false } };
const dk = () => DKEY[st.round] || 'drill';
function drillState(k = dk()) {
  if (k === 'pmap') {
    if (!st.pmap) { st.pmap = { deck: shuffle(seq()), size: BATCH, done: 0, queue: [], batch: [], first: {}, tries: {}, pp: null, ppos: null, seed: newSession() }; }
    return st.pmap;
  }
  if (k === 'order') {
    if (!st.order) st.order = { deck: shuffle(windows(...entry.range)), size: 5, done: 0, queue: [], batch: [], first: {}, tries: {}, picked: [], seed: newSession() };
    return st.order;
  }
  if (SELF[k]) {
    if (!st[k]) { const deck = seq(); st[k] = { deck: SELF[k].shuffled ? shuffle(deck) : deck, size: SELF[k].size, done: 0, queue: [], batch: [], first: {}, open: {}, all: false, stage: 0 }; }
    return st[k];
  }
  if (!st.drill) { st.drill = { deck: shuffle(seq()), done: 0, queue: [], batch: [], first: {}, tries: {}, pick: null, seed: newSession() }; }
  return st.drill;
}
function batchScreen(d, L) {
  const t = TU(); const N = d.deck.length;
  const firstOk = list => list.filter(x => d.first[x] === 'ok').length;
  let h = DV + 'q drill">';
  if (d.batch.length) h += `<p class="banner ${firstOk(d.batch) === d.batch.length ? 'good' : ''}">${esc(L.batch(n(firstOk(d.batch)), n(d.batch.length)))}</p>`;
  if (d.done >= N) {
    const missed = d.deck.filter(x => d.first[x] && d.first[x] !== 'ok').sort((x, y) => x - y);
    h += `<h3>${esc((t ? L.allT : L.all)(n(firstOk(d.deck)), n(N)))}</h3>`;
    if (missed.length) h += `<p class="muted">${esc(L.missed)} ${missed.map(n).join('، ')}</p>`;
    h += `${RW}${BP}drillAgain">${esc(E.drillAgain)}${BE}</div>`;
  } else {
    h += `<p class="muted">${esc((L.left || (t ? E.drillLeftT : E.drillLeft))(n(N - d.done), n(N)))}</p>${RW}${BP}drillMore">${esc(d.done ? E.drillMore(n(Math.min(d.size || BATCH, N - d.done))) : E.drillStart(n(d.size || BATCH)))}${BE}</div>`;
  }
  return h + '</div>';
}
function pmapRound() {
  const d = drillState('pmap');
  if (!d.queue.length || !meta) return batchScreen(d, { batch: E.pmBatch, all: E.drillAll, allT: E.drillAll, missed: E.drillMissed });
  const num = d.queue[0]; const { page, pos } = pageOf(meta, 2, num); const done = d.pp != null && d.ppos != null;
  const g = !done ? null : (d.pp === page) + (d.ppos === pos) === 2 ? 'ok' : (d.pp === page) || (d.ppos === pos) ? 'mid' : 'bad';
  const cls = (sel, v, right) => (done ? (v === right ? ' right' : sel === v ? ' wrong' : '') : sel === v ? ' on' : '');
  let h = `<article class="q drill${g ? ' r-' + g : ''}">${DV}qtags">${SP}qn">${esc(E.drillInBatch(n(d.queue.length)))}</span></div>`;
  h += `${DV}ask">${esc(E.pmAsk)}</div>${DV}prompt">${refHtml(`2:${num}`, corpus, { verseNums: false })}</div>`;
  h += `<div ${MS}>${esc(E.pmPage)}</div>${DV}choices">${numberChoices(page, Math.max(1, page - 3), Math.min(604, page + 3), d.seed + ':' + num + ':' + ((d.tries[num] || 0) - (done ? 1 : 0))).map(c => `${BT}choice${cls(d.pp, c, page)}" data-pp="${c}"${done ? ' disabled' : ''} aria-pressed="${d.pp === c}">${n(c)}${BE}`).join('')}</div>`;
  h += `<div ${MS}>${esc(E.pmPos)}</div>${DV}choices pos">${['first', 'mid', 'last'].map(v => `${BT}choice${cls(d.ppos, v, pos)}" data-ppos="${v}"${done ? ' disabled' : ''} aria-pressed="${d.ppos === v}">${esc(E.pmPosL[v])}${BE}`).join('')}</div>`;
  if (done) h += `<p class="banner ${g === 'ok' ? 'good' : 'warn'}" role="status">${esc(E.pmAns(n(num), n(page), E.pmPosL[pos]))}</p>${RW}${BP}pmNext">${esc(E.drillNext)}${BE}</div>`;
  return h + '</article>';
}
async function pmapPick(field, v) {
  const d = drillState('pmap'); const num = d.queue[0]; if (num == null || (d.pp != null && d.ppos != null)) return;
  d[field] = v;
  if (d.pp != null && d.ppos != null) {
    d.tries[num] = (d.tries[num] || 0) + 1;
    const { page, pos } = pageOf(meta, 2, num);
    const g = (d.pp === page) + (d.ppos === pos) === 2 ? 'ok' : (d.pp === page) || (d.ppos === pos) ? 'mid' : 'bad';
    if (!d.first[num]) {
      d.first[num] = g;
      wg('page-map', num, g, { ask: E.pmAsk, prompt: refText(`2:${num}`, corpus), answerRefs: [`2:${num}`], answer: E.pmAns(n(num), n(page), E.pmPosL[pos]) });
    }
  }
  rt(); await save();
}
// DATA-17: a drill that shows abyat of a text under review says so once, beside its number — not after each word
const RVW = (b, k = 1) => (Array.from({ length: k }, (_, i) => corpus.review(b + i)).some(x => x && x !== 'verified') ? `${SP}review">${esc(S.reviewNote)}</span>` : '');
function orderRound() {
  const t = TU(); const d = drillState('order');
  if (!d.queue.length) return batchScreen(d, { batch: E.orBatch, all: E.orAll, allT: E.orAll, missed: E.orMissed, left: E.orLeft });
  const start = d.queue[0]; const shown = shownOrder(start, d.seed + (d.tries[start] || 0)); const done = d.picked.length === SPAN; const k = openWords(corpus, ex.kind, start);
  const ok = done && d.picked.every((x, i) => x === start + i);
  let h = `<article class="q drill${done ? (ok ? ' r-ok' : ' r-bad') : ''}">${DV}qtags">${SP}qtag">${esc(E.orRange(n(start), n(start + SPAN - 1), unit()))}</span>${SP}qn">${esc(E.drillInBatch(n(d.queue.length)))}</span>${t ? RVW(start, SPAN) : ''}</div>`;
  h += `${DV}ask">${esc(t ? E.orAskT : E.orAsk)}</div>${DV}ord">${shown.map(x => {
    const pos = d.picked.indexOf(x);
    const cls = pos < 0 ? '' : done ? (x === start + pos ? ' right' : ' wrong') : ' on';
    return `${BT}ord-i${cls}" data-ord="${x}"${pos >= 0 ? ' aria-pressed="true"' : ''}${done ? ' disabled' : ''}>${SP}ord-n">${pos >= 0 ? n(pos + 1) : ''}</span>${SP}ord-t">${card(corpus, ex.kind, x, k)}</span>${done ? `<b class="ord-r">${n(x)}</b>` : ''}${BE}`;
  }).join('')}</div>`;
  if (done) h += `<p class="banner ${ok ? 'good' : 'warn'}" role="status">${esc(ok ? E.orRight : t ? E.orWrongT : E.orWrong)}</p>${RW}${BP}orNext">${esc(E.drillNext)}${BE}</div>`;
  else if (d.picked.length) h += `${RW}${BT}btn" data-act="orUndo">${esc(E.orUndo)}${BE}</div>`;
  return h + '</article>';
}
async function orderTap(x) {
  const d = drillState('order'); const start = d.queue[0]; if (start == null || d.picked.length === SPAN || d.picked.includes(x)) return;
  d.picked.push(x);
  if (d.picked.length === SPAN) {
    d.tries[start] = (d.tries[start] || 0) + 1;
    if (!d.first[start]) {
      const g = d.picked.every((y, i) => y === start + i) ? 'ok' : 'bad'; d.first[start] = g;
      const t = TU(); const refs = Array.from({ length: SPAN }, (_, i) => (t ? TR(start + i) : `2:${start + i}`));
      wg('order-verses', start, g, { ask: t ? E.orAskT : E.orAsk, prompt: refs.map(r => opening(corpus, ex.kind, +r.split(':').pop(), openWords(corpus, ex.kind, start))).join(' / '), answerRefs: refs, answer: E.orRange(n(start), n(start + SPAN - 1), unit()) });
    }
  }
  rt(); await save();
}
function selfRound(k) {
  const t = TU(); const d = drillState(k); const hide = k === 'hide';
  if (!d.queue.length) return batchScreen(d, { batch: E.flBatch, all: E.flAll, allT: E.flAllT, missed: E.flMissed });
  const num = d.queue[0];
  const parts = t ? corpus.bayt(num) : [corpus.verse(2, num)];
  let h = `<article class="q drill">${DV}qtags">${SP}qtag">${esc(`${unit()} ${n(num)}`)}</span>${SP}qn">${esc(E.drillInBatch(n(d.queue.length)))}</span>${hide && d.stage ? `${SP}qn">${esc(E.hdStage(n(d.stage), n(STAGES)))}</span>` : ''}${t ? RVW(num) : ''}</div>`;
  const grades = `${DV}grade" role="group" aria-label="${esc(E.gradeGroup)}">${['ok', 'mid', 'bad'].map(g => `${BT}g ${g}" data-flg="${g}">${esc(S.grades[g])}${BE}`).join('')}</div>`;
  if (hide) {
    h += `${DV}ask">${esc(t ? E.hdAskBayt : E.hdAskAya)}</div>${DV}prompt fls hd">${hideHtml(parts, ex.kind, num, { stage: d.stage, peek: d.open, tap: true })}</div>`;
    h += `${RW}${d.stage ? `${BT}btn" data-act="hdLess">${esc(E.hdLess)}${BE}` : ''}${d.stage < STAGES ? `${BP}hdMore">${esc(E.hdMore)}${BE}` : ''}</div>`;
    if (d.stage >= STAGES) h += `${RW}${SP}muted">${esc(t ? E.hdGradeT : E.hdGrade)}</span>${grades}</div>`;
  } else {
    h += `${DV}ask">${esc(t ? E.flAskBayt : E.flAskAya)}</div>${DV}prompt fls">${lettersHtml(parts, ex.kind, { open: d.open, all: d.all, tap: true })}</div>`;
    h += `${RW}${BT}btn${d.all ? '' : ' show'}" data-act="flAll" aria-expanded="${d.all}">${esc(d.all ? E.flHide : (t ? E.flRevealT : E.flReveal))}${BE}${grades}</div>`;
  }
  return h + '</article>';
}
async function selfGrade(k, g) {
  const d = drillState(k); const num = d.queue.shift(); if (num == null) return;
  if (!d.first[num]) {
    d.first[num] = g;
    const t = TU(); const ref = drillRef(num); const ask = k === 'hide' ? (t ? E.hdAskBayt : E.hdAskAya) : (t ? E.flAskBayt : E.flAskAya);
    wg(SELF[k].type, num, g, { ask, prompt: refText(ref, corpus), answerRefs: [ref], answer: refText(ref, corpus) });
  }
  // not yet mastered: again in this batch
  if (g !== 'ok') d.queue.push(num);
  d.open = {}; d.all = false; d.stage = 0;
  // show the next one at once, then save
  rt(); near();
  await save();
}
function drillRound() {
  const t = TU(); const d = drillState('drill');
  if (!d.queue.length) return batchScreen(d, { batch: E.drillBatch, all: E.drillAll, allT: E.drillAllT, missed: E.drillMissed });
  const num = d.queue[0]; const pick = d.pick; const [a, z] = entry.range;
  let h = `<article class="q drill${pick == null ? '' : pick === num ? ' r-ok' : ' r-bad'}">${DV}qtags">${SP}qn">${esc(E.drillInBatch(n(d.queue.length)))}</span></div>`;
  h += `${DV}ask">${esc(t ? E.drillAskBayt : E.drillAskAya)}</div>${DV}prompt">${refHtml(drillRef(num), corpus, { verseNums: false })}</div>`;
  h += `${DV}choices" role="group" aria-label="${esc(E.drillChoose)}">${numberChoices(num, a, z, d.seed + ':' + num + ':' + ((d.tries[num] || 0) - (pick == null ? 0 : 1))  /* same choices before and after the tap */).map(c => `${BT}choice${pick != null && c === num ? ' right' : ''}${pick === c && c !== num ? ' wrong' : ''}" data-drill="${c}"${pick != null ? ' disabled' : ''} aria-pressed="${pick === c}">${n(c)}${BE}`).join('')}</div>`;
  if (pick != null) {
    h += `${DV}drill-fb">${DV}bignum">${n(num)}</div><p>${esc(pick === num ? (t ? E.drillRightT : E.drillRight) : (t ? E.drillWrongT : E.drillWrong)(n(num)))}</p></div>`;
    h += `${RW}${BP}drillNext">${esc(E.drillNext)}${BE}</div>`;
  }
  return h + '</article>';
}
async function drillPick(c) {
  const d = drillState('drill'); const num = d.queue[0]; if (num == null || d.pick != null) return;
  d.pick = c; d.tries[num] = (d.tries[num] || 0) + 1;
  if (!d.first[num]) {
    d.first[num] = c === num ? 'ok' : 'bad';
    const t = TU(); const ref = drillRef(num);
    wg('which-number', num, d.first[num], { ask: t ? E.drillAskBayt : E.drillAskAya, prompt: refText(ref, corpus), answerRefs: [ref], answer: n(num) });
  }
  renderRound(); ui.$('[data-act="drillNext"]')?.focus();
  await save();
}
function drillAct(act) {
  const k = dk(); const d = drillState(k);
  if (act === 'drillMore') { d.batch = d.deck.slice(d.done, d.done + (d.size || BATCH)); d.stage = 0; d.pp = d.ppos = null; d.queue = d.batch.slice(); d.done += d.batch.length; d.pick = null; d.open = {}; d.all = false; }
  else if (act === 'drillNext') { const num = d.queue.shift(); if (d.pick !== num) d.queue.push(num); d.pick = null; }
  else if (act === 'drillAgain') { st[k] = null; drillState(k); }
}

function renderRound() {
  ui.$('#qs').style.minHeight = ''; // the height a fold closed at the bottom left (core/fold.js), not kept into another round
  const r = ex.rounds.find(x => x.id === st.round) || ex.rounds[0];
  st.round = r.id;
  ui.$('#rintro').innerHTML = `<h2>${esc(r.title)}</h2>${SP}muted">${esc(r.intro)}</span>`;
  let h;
  if (r.id === 'summary') h = summaryHtml();
  else if (r.id === 'random-number') h = randomRound();
  else if (r.id === 'which-number') h = drillRound();
  else if (r.id === 'first-letters') h = selfRound('letters');
  else if (r.id === 'progressive-hide') h = selfRound('hide');
  else if (r.id === 'order-verses') h = orderRound();
  else if (r.id === 'page-map') h = pmapRound();
  else h = roundQs(r.id).map(questionHtml).join('');
  const i = ex.rounds.indexOf(r), pv = ex.rounds[i - 1], nx = ex.rounds[i + 1];
  h += `${DV}roundnav">${pv ? `${BT}btn" data-round="${pv.id}" data-top="1">${esc(E.prev(pv.title))}${BE}` : '<span></span>'}${nx && r.id !== 'summary' ? `${BT}btn show" data-round="${nx.id}" data-top="1">${esc(E.next(nx.title))}${BE}` : ''}</div>`;
  ui.$('#qs').innerHTML = h;
  ui.$('#qs').setAttribute('aria-labelledby', 'tab-' + r.id);
}

function slipLines() {
  const out = [];
  for (const r of ex.rounds) for (const q of roundQs(r.id)) {
    const g = st.grades[q.id]; if (g !== 'mid' && g !== 'bad') continue;
    const words = (q.prompt || []).map(it => itemText(it, corpus)).join(' ').replace(/…/g, '').trim().split(/\s+/).slice(0, 5).join(' ').replace(/(\s[\u06D6-\u06ED]+)+$/u, '');
    const shown = joinPauses(words); // DATA-68: display only
    out.push({ g, q, text: E.slipLine(S.grades[g], r.title, unit(), answerNumbers(q).map(n).join('، '), shown) });
  }
  return out;
}
function slips() {
  const l = slipLines();
  ui.$('#slipCount').textContent = l.length ? E.slipsCount(n(l.length)) : '';
  ui.$('#slips').innerHTML = l.length ? l.map(s => `<li>${SP}who-tag${s.g === 'mid' ? ' m' : ''}">${esc(S.grades[s.g])}</span><span>${esc(s.text.slice(S.grades[s.g].length + 1))}</span></li>`).join('') : `<li class="muted">${esc(E.slipsEmpty)}</li>`;
  const box = ui.$('#resetBox');
  if (confirmReset && !box.innerHTML) ui.confirmInline(box, E.restartConfirm, E.restartYes, resetAttempt);
}

function render() { scoreLine(); tabs(); renderRound(); slips(); }

async function resetAttempt() {
  st.grades = {}; st.open = {}; st.rand = null; confirmReset = false;
  // DATA-41: reset starts a new session
  session = newSession(); st.session = session; st.startedAt = Date.now();
  await save(); render();
}

function snapOf(q) {
  const ask = q.ask ? inlineText(q.ask, corpus) : '';
  const prompt = q.type === 'random-number' ? n(q.number) : (q.prompt || []).map(it => itemText(it, corpus)).join(' ');
  const answer = (q.answer || []).map(it => itemText(it, corpus)).join(' – ');
  return makeSnap({ ask, prompt, answerRefs: answerRefs(q), answer, unit: unit() });
}

function scrollToIntro() {
  const t = ui.$('#rintro'); t.scrollIntoView({ block: 'start', behavior: ui.glide() });
}
function centerTab() {
  const c = ui.$('.rt[aria-selected="true"]'), bar = ui.$('#rounds'); if (!c || !bar) return;
  const cr = c.getBoundingClientRect(), br = bar.getBoundingClientRect();
  bar.scrollBy({ left: cr.left + cr.width / 2 - (br.left + br.width / 2), behavior: 'auto' });
}

// the exam's side of a recitation: where its result is kept, and the grade it sets (the answer is opened too)
const recHost = q => ({
  get: () => st.rec?.[q.id], set: R => { (st.rec = st.rec || {})[q.id] = R; save(); },
  grade: g => { if (!st.open[q.id]) delete stood[q.id]; st.open[q.id] = true; setGrade(q, g); }, render: () => renderRound()
});
function setGrade(q, g) {
  if (g) st.grades[q.id] = g; else delete st.grades[q.id];
  save(); scoreLine(); tabs(); renderRound(); slips();
  writeGrade({ session, qid: q.id, g, tool: 'exam', src: ex.entry.id, type: q.type, snap: g ? snapOf(q) : undefined });
}

function bind() {
  ui.$('#app').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    // AUD-05: synchronous play inside the tap
    if (d.rw != null) { const q = ex.byId.get(d.for); rc.retag(q.id, +d.rw, recHost(q)); return; }
    if (d.ans) { aa.toggle(ex.byId.get(d.ans)); aa.sync(); return; }
    if (d.play) {
      const cur = audio.state().item;
      if (cur?.key === d.play) { audio.stop(); syncPlayButtons(); return; }
      const it = col.byId.get(d.play);
      const bn = d.play.startsWith('bayt:') ? +d.play.slice(5) : null;
      audio.play({ key: d.play, it, title: bn ? S.listen.tBayt(n(bn), corpus.bayt(bn)[0]) : S.listen.tChapter(n(it.n), corpus.chapters[it.n - 1].name) });
      if (bn) ui.setTuhfaContext(bn);
      syncPlayButtons(); return;
    }
    if (d.round) {
      st.round = d.round; save(); render(); centerTab();
      if (d.top) scrollToIntro(); else ui.$('#rintro').scrollIntoView({ block: 'start' });
      return;
    }
    if (d.open) {
      const open = !st.open[d.open]; if (open) st.open[d.open] = true; else delete st.open[d.open];
      if (open && TU()) { const b0 = baytNumbers(ex.byId.get(d.open).answer)[0]; if (b0) ui.setTuhfaContext(b0); }
      const el = () => ui.$('#' + qDom(d.open)), top = () => el().getBoundingClientRect().top, y = open ? (stood[d.open] = top()) : stood[d.open];
      const back = () => scrollBy(0, top() - y);
      // (again a frame later on «أخفِ»: a reveal still scrolling lands a few frames after it is stopped)
      save(); renderRound(); if (y != null) { back(); if (!open) requestAnimationFrame(back); } if (!open) delete stood[d.open];
      ui.$(`[data-open="${CSS.escape(d.open)}"]`)?.focus({ preventScroll: y != null }); if (open) rc.showAnswer(el()); return;
    }
    if (d.g) {
      const q = ex.byId.get(d.g);
      setGrade(q, rc.pick(recHost(q), st.grades[d.g], d.v));
      ui.$(`[data-g="${CSS.escape(d.g)}"][data-v="${d.v}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (d.rec) { const q = ex.byId.get(d.rec); await rc.tap(q.id, rc.words(q, corpus), recHost(q)); return; }
    if (d.drill) { await drillPick(+d.drill); return; }
    if (d.flw != null || d.hw != null) { drillState().open[d.flw ?? d.hw] = true; renderRound(); await save(); return; }
    if (d.act === 'flAll') { const L = drillState('letters'); L.all = !L.all; renderRound(); ui.$('[data-act="flAll"]')?.focus(); await save(); return; }
    if (d.act === 'hdMore' || d.act === 'hdLess') { const H = drillState('hide'); H.stage = Math.max(0, Math.min(STAGES, H.stage + (d.act === 'hdMore' ? 1 : -1))); H.open = {}; renderRound(); ui.$(`[data-act="${d.act}"], [data-act="hdLess"]`)?.focus(); await save(); return; }
    if (d.flg) { await selfGrade(dk(), d.flg); return; }
    if (d.ord) { await orderTap(+d.ord); return; }
    if (d.pp) { await pmapPick('pp', +d.pp); return; }
    if (d.ppos) { await pmapPick('ppos', d.ppos); return; }
    if (d.act === 'pmNext') { const P = drillState('pmap'); const x = P.queue.shift(); if (P.first[x] && pageOf(meta, 2, x).page === P.pp && pageOf(meta, 2, x).pos === P.ppos) { /* mastered */ } else P.queue.push(x); P.pp = P.ppos = null; rt(); near(); await save(); return; }
    if (d.act === 'orUndo') { drillState('order').picked.pop(); renderRound(); await save(); return; }
    if (d.act === 'orNext') { const O = drillState('order'); const s0 = O.queue.shift(); if (!O.picked.every((y, i) => y === s0 + i)) O.queue.push(s0); O.picked = []; rt(); near(); await save(); return; }
    if (d.act === 'drillMore' || d.act === 'drillNext' || d.act === 'drillAgain') { drillAct(d.act); await save(); rt(); near(); ui.$('#qs .choice, #qs [data-act]')?.focus({ preventScroll: true }); return; }
    if (d.act === 'roll') { const [a, z] = entry.range; let x; do { x = a + Math.floor(Math.random() * (z - a + 1)); } while (st.rand && x === st.rand.n && z > a); st.rand = { n: x, open: false }; }
    else if (d.act === 'randShow') { st.rand.open = true; if (TU()) ui.setTuhfaContext(st.rand.n); }
    else if (b.id === 'resetBtn') { confirmReset = true; ui.confirmInline(ui.$('#resetBox'), E.restartConfirm, E.restartYes, resetAttempt); return; }
    else if (b.id === 'copyBtn') {
      const txt = slipLines().map(s => s.text).join('\n') || E.slipsEmpty;
      if (await platform.copyText(txt)) ui.flash(b, S.copied); else platform.selectText(ui.$('#slips'));
      return;
    } else return;
    save(); renderRound();
  });
  ui.$('#rounds').addEventListener('keydown', e => {
    const k = { ArrowLeft: 1, ArrowRight: -1, Home: -999, End: 999 }[e.key]; if (k == null) return;
    e.preventDefault(); const i = ex.rounds.findIndex(r => r.id === st.round);
    const j = Math.max(0, Math.min(ex.rounds.length - 1, Math.abs(k) === 999 ? (k < 0 ? 0 : ex.rounds.length - 1) : i + k));
    st.round = ex.rounds[j].id; save(); render(); centerTab(); ui.$('#tab-' + st.round).focus();
  });
}

function notFound(msg) {
  ui.$('#head').innerHTML = `<h1 id="title">${esc(msg)}</h1>`;
  main.innerHTML = `<p><a class="btn" href="${href('')}">${esc(E.backHome)}</a></p>`;
}

(async () => {
  const Q = new URLSearchParams(location.search), id = Q.get('id'), R = +Q.get('rub');
  await ui.initPage({ keep: ['id', 'rub'], notes: [] });
  const idx = await loadIndex().catch(() => null);
  entry = idx?.exams.find(e => e.id === id);
  // IA-03
  if (!entry) return notFound(E.notFound);
  if (entry.status !== 'published') return notFound(E.notPublished);
  try {
    [ex, corpus] = await Promise.all([loadExam(entry), loadCorpus(['quran', poemOf(entry) || 'tuhfa'])]);   // the exam's poem is the corpus's (MAT-08)
    if (entry.kind === 'quran') meta = await loadMeta().catch(() => null);
  } catch (e) { console.error(e); return notFound(S.loadError); }
  ui.setNotes(TU() ? ['tuhfa'] : ['quran'], TU() ? (await loadPoems().catch(() => [])).find(x => x.id === ex.poem)?.short : '');   // GEN-08: the poem's name in the mail's subject, from data
  if (entry.audio) col = await collection(entry.audio);
  key = 'exam:' + entry.id;
  // EX-40 (owner 2026-12-08: «نقسمها بالربع»): …&rub=N is the exam within one of its rub's — the questions whose answer
  // begins in it, the drills over its verses, its part of the summary
  const rb = R && meta && suraRubs(meta, entry.sura).find(x => x.n === R && entry.rubs?.includes(R));
  if (rb) {
    // by the first verse of the answer that is the exam's own (a look-alike may begin in an earlier exam; a bridge ends in the next)
    const [lo, hi] = entry.range;
    ex.questions = ex.questions.filter(q => { const v = answerNumbers(q), a = v.find(x => x >= lo && x <= hi) ?? (v[0] < lo ? lo : hi); return a >= rb.from && a <= rb.to; });
    ex.summary = ex.summary.filter((b, i) => b.kind !== 'outline' || i === entry.rubs.indexOf(R));
    entry = { ...entry, range: [rb.from, rb.to], title: E.rubTitle(n(R)), head: entry.title };
    key += ':r' + R; all = { grades: {}, ...await store.get('exam:' + entry.id) };
  }
  gradable = ex.questions.filter(q => isGradable(q.type, 'exam')).map(q => q.id);
  st = Object.assign({ round: ex.rounds[0].id, grades: {}, open: {}, rand: null }, (await store.get(key)) || {});
  if (all) st.grades = Object.fromEntries(gradable.filter(q => all.grades[q]).map(q => [q, all.grades[q]]));
  // one page load = one session (DATA-41)
  session = newSession(); st.session = session; st.startedAt ||= Date.now();
  if (ex.kind === 'quran') { asr = await rc.available(); await aa.init(); } // before anything is drawn (NFR-PERF-01)
  header();
  main.innerHTML = `${DV}score" id="score"></div>
    <nav class="rounds" role="tablist" id="rounds" aria-label="${esc(E.roundsLabel)}"></nav>
    ${DV}rintro" id="rintro"></div>
    <section class="qs" id="qs" role="tabpanel"></section>
    <section class="panel">${DV}panel-head"><h2>${esc(E.slipsTitle)}</h2><span ${MS} id="slipCount"></span></div>
      <ul class="slips" id="slips"></ul>
      ${RW}<a class="btn" href="${href('history/')}">${esc(E.historyLink)}</a><button class="btn" type="button" id="copyBtn">${esc(E.copyList)}${BE}<button class="btn" type="button" id="resetBtn">${esc(E.restart)}${BE}</div>
      <div id="resetBox"></div></section>`;
  // IA-06: #q=<qid>
  const hq = /^#q=(.+)$/.exec(location.hash); const target = hq && ex.byId.get(decodeURIComponent(hq[1]));
  if (target) st.round = target.type;
  render(); bind(); centerTab();
  // QZ-20: a fold opened or closed is saved as it is, without a new updatedAt (it is not a grade; review 2026-12-23)
  watch(ui.$('#qs'), () => (st.fold ||= {}), () => store.set(key, st));
  audio.on('change', () => { syncPlayButtons(); aa.sync(); });
  await save();
  requestAnimationFrame(() => {
    if (target) { const el = document.getElementById(qDom(target.id)); el?.scrollIntoView({ block: 'center' }); return; }
    // EX-14: restore and continue
    const qs = roundQs(st.round); const graded = qs.filter(q => st.grades[q.id]).length;
    if (!graded) return;
    const nx = qs.find(q => !st.grades[q.id]) || qs[qs.length - 1];
    const note = document.createElement('div'); note.className = 'muted small'; note.textContent = E.resumed(n(graded), n(qs.length));
    ui.$('#rintro').appendChild(note);
    setTimeout(() => document.getElementById(qDom(nx.id))?.scrollIntoView({ block: 'center' }), 50);
  });
  // another tab on the same exam saved: take its grades, keep this tab's round and open answers (review 2026-12-05)
  ui.onRefresh(async () => { const fresh = await store.get(key); if (fresh && fresh.updatedAt > st.updatedAt) { Object.assign(st, fresh, { session, round: st.round, open: st.open }); render(); } });
})();

