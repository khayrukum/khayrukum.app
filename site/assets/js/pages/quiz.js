// «اختبار أي مدى» (QZ-01…10; owner 2026-12-08: «نغطي كل اجزاء القرءان … بالجزء و بالسورة و بالصفحة و بالربع»).
// One exam over any stretch of the Quran, chosen by rub', page, sura or juz'. Nothing is written by hand: the rounds
// are made from the Tanzil text; «أكمل بعد الآية» shows the least end of a verse that occurs once in the Quran
// (data/quran/next-prompts.json, EX-31). A grade is kept on its verse, so every span that holds the verse shows it.
import { S } from '../core/strings.ar.js';
import { QZ } from '../core/strings.quiz.ar.js';
import { esc, n } from '../core/fmt.js';
import { getJson } from '../core/base.js';
import { loadMeta, loadQuran, loadIndex, loadExam, answerNumbers, answerRefs } from '../core/content.js';
import { getType } from '../core/registry.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import { grade as writeGrade, newSession, makeSnap } from '../core/grading.js';
import { refHtml, refText, promptHtml, inlineHtml, inlineText, itemText } from '../core/render.js';
import { parseRef } from '../core/refs.js';
import { wordCount } from '../core/refs.js';
import { shuffle } from '../core/choices.js';
import { KINDS, count, unit, span, verses, unitOf, surasOf, ord } from '../core/span-logic.js';
import { lettersHtml } from '../types/first-letters.js';
import { hideHtml, STAGES } from '../types/progressive-hide.js';

const KEY = 'quiz', GKEY = 'quiz:g', BATCH = { next: 8, letters: 5, hide: 5 };
// QZ-11: the written rounds of the exams (§3.3), shown when the span holds their verses, in the exams' own order
const WRITTEN = ['pages', 'topic-end', 'repeated-word', 'lookalikes', 'mid-verse', 'chain'];
const main = ui.$('#main'), session = newSession();
let meta, K, st, grades, list = [], texts = {}, peek = {}, extra = {}, exams = [], written = [], sums = [], ROUNDS = [];
const name = s => meta.suras[s - 1].name, vk = v => v[0] + ':' + v[1];
const corpus = { verse: (s, a) => texts[s]?.[a - 1] ?? extra[s + ':' + a], bayt: () => undefined, review: () => undefined, chapters: [] };
const save = () => store.set(KEY, st);

const optLabel = (kind, k) => { const u = unit(meta, kind, k), [s, a] = u.from; return kind === 'juz' ? QZ.unit.juz(n(k)) : kind === 'rub' ? QZ.unit.rub(n(k), name(s), n(a)) : QZ.unit[kind](n(k), name(s)); };
const cur = () => span(meta, st.kind, st.a, st.b);

// the end of verse v shown in «أكمل بعد الآية»: its last k words, reaching into the verses before it when it must
function promptRefs([s, a]) {
  let k = K[s][a - 1]; if (!k) return null;
  const out = [];
  for (let x = a; k > 0 && x >= 1; x--) { const c = wordCount(corpus.verse(s, x), 'q'); out.unshift(k >= c ? `${s}:${x}` : `${s}:${x}:-${k}`); k -= c; }
  return out;
}
const nextOf = ([s, a]) => (a < meta.suras[s - 1].ayas ? [s, a + 1] : s < 114 ? [s + 1, 1] : null);

// a round's deck over the span: verse positions in the list, shuffled for «أكمل» and in order for the reading rounds
function deck(r) {
  const d = st.decks[r]; if (d && d.of === st.kind + st.a + '-' + st.b) return d;
  const ids = list.map((_, i) => i).filter(i => r !== 'next' || (K[list[i][0]][list[i][1] - 1] && nextOf(list[i])));
  // «أكمل»: shuffled, the verses not answered yet first
  const un = i => !grades[vk(list[i])];
  return (st.decks[r] = { of: st.kind + st.a + '-' + st.b, ids: r === 'next' ? [...shuffle(ids.filter(un)), ...shuffle(ids.filter(i => !un(i)))] : ids, at: 0, open: {} });
}

function pickerHtml() {
  const N = count(meta, st.kind), opts = sel => Array.from({ length: N }, (_, i) => `<option value="${i + 1}"${i + 1 === sel ? ' selected' : ''}>${esc(optLabel(st.kind, i + 1))}</option>`).join('');
  return `<section class="panel stack"><p class="muted small">${esc(QZ.intro)}</p>
    <div class="chips" role="group" aria-label="${esc(QZ.kindLabel)}">${KINDS.map(k => `<button type="button" class="chip" data-kind="${k}" aria-pressed="${st.kind === k}">${esc(QZ.kinds[k])}</button>`).join('')}</div>
    <div class="field"><label for="qzA">${esc(QZ.from)}</label><select id="qzA">${opts(st.a)}</select></div>
    <div class="field"><label for="qzB">${esc(QZ.to)}</label><select id="qzB">${opts(st.b)}</select></div>
    <p class="small" id="qzSpan" aria-live="polite"></p><p class="muted small" id="qzTally"></p></section>
    <nav class="rounds" role="tablist" id="rounds" aria-label="${esc(QZ.roundsLabel)}"></nav>
    <div id="qs" role="tabpanel" class="stack"></div>`;
}

// QZ-11 (owner 2026-12-08: «امتحانات البقرة … مش دي خلاص متغطية بامتحانات المدى» — «ماتضيعش حاجة»): the written
// questions and outlines of the exams whose verses the span holds. Nothing is copied: the questions keep their ids, and
// their grades stay in the exam's own saved state (`exam:<id>`), so what was answered there is here and the reverse.
const loaded = {}, states = {}, wopen = {};
async function loadWritten(c) {
  written = []; sums = [];
  const a = ord(meta, ...c.from), z = ord(meta, ...c.to); let moved = false;
  for (const e of exams) {
    const [lo, hi] = e.range, held = v => { const o = ord(meta, e.sura, v); return o >= a && o <= z; };
    if (ord(meta, e.sura, hi) < a || ord(meta, e.sura, lo) > z) continue;
    const ex = loaded[e.id] ||= await loadExam(e);
    states[e.id] ||= { grades: {}, ...(await store.get('exam:' + e.id)) };
    if (!Object.keys(extra).length) extra = (await getJson('data/quran/extra.json').catch(() => null))?.ayat || {};
    for (const q of ex.questions) {
      // as in EX-40: a question belongs to the first verse of its answer that is the exam's own
      const v = answerNumbers(q), at = v.find(x => x >= lo && x <= hi) ?? (v[0] < lo ? lo : hi);
      if (!held(at)) continue;
      if (WRITTEN.includes(q.type)) written.push(q);
      // a written «أكمل بعد الآية» is the generated one of the verse before its answer: its grade moves to that verse, once
      else if (q.type === 'next' && v[0] > 1) { const k = e.sura + ':' + (v[0] - 1), g = states[e.id].grades[q.id]; if (g && !grades[k]) { grades[k] = g; moved = true; } }
    }
    for (const b of ex.summary || []) {
      const items = b.kind === 'outline' ? b.items.filter(it => held(parseRef(it.range).aya))
        : b.kind === 'lookalikes' ? b.items.filter(it => it.refs.some(r => { const p = parseRef(r); return p.sura === e.sura && held(p.aya); })) : [];
      if (items.length) sums.push({ ...b, items, ours: ex.review === 'unreviewed' });
    }
    for (const r of ex.rounds) titles[r.id] ||= r.title;
  }
  if (moved) store.set(GKEY, grades);
}
const titles = {}, title = r => QZ.rounds[r] || titles[r] || r;
const ofType = r => written.filter(q => q.type === r);
function tabs() {
  ROUNDS = [sums.length ? 'summary' : '', 'next', ...WRITTEN.filter(t => ofType(t).length), 'letters', 'hide'].filter(Boolean);
  if (!ROUNDS.includes(st.round)) st.round = 'next';
  ui.$('#rounds').innerHTML = ROUNDS.map(r => { const qs = ofType(r), done = qs.filter(q => states[q.src].grades[q.id]).length;
    return `<button type="button" role="tab" class="rt" id="tab-${r}" aria-controls="qs" aria-selected="${st.round === r}" tabindex="${st.round === r ? 0 : -1}">${esc(title(r))}${qs.length ? `<span class="c">${n(done)}/${n(qs.length)}</span>` : ''}</button>`; }).join('');
}
function summaryHtml() {
  return (sums.some(b => b.ours) ? `<p class="muted small" role="note">${esc(S.exam.oursSummary)}</p>` : '') + sums.map(b => `<div class="q sum"><h3>${esc(b.title || S.exam.lookalikes)}</h3><ul>${b.items.map(it => {
    const rs = it.range ? [parseRef(it.range)] : it.refs.map(parseRef), ref = it.range ? (rs[0].aya === rs[0].ayaTo ? n(rs[0].aya) : n(rs[0].aya) + '–' + n(rs[0].ayaTo)) : rs.map(p => n(p.aya)).join(' / ');
    return `<li><span class="ref">${ref}</span><span class="tx">${inlineHtml(it.text, corpus)}</span></li>`; }).join('')}</ul></div>`).join('');
}
function writtenCard(q, i) {
  const t = getType(q.type), g = states[q.src].grades[q.id] || '', open = !!wopen[q.id], ctx = { corpus, exam: loaded[q.src] };
  let h = `<article class="q${g ? ' r-' + g : ''}" id="w-${i}"><div class="qtop"><span class="qn">${esc(QZ.q(n(i + 1)))}</span>${g ? `<span class="gradetag">– ${esc(S.grades[g])}</span>` : ''}${q.ask ? `<span class="ask">${inlineHtml(q.ask, corpus)}</span>` : ''}</div>${t.render(q, ctx)}`;
  if (open) h += `<div class="ans"><div class="ans-h">${esc(S.exam.answerH)}</div>${t.answerView(q, ctx)}</div>`;
  return h + `<div class="row"><button type="button" class="btn${open ? '' : ' show'}" data-wopen="${i}" aria-expanded="${open}">${esc(open ? S.exam.hide : S.exam.reveal)}</button>
    <div class="grade" role="group" aria-label="${esc(QZ.gradeGroup)}">${['ok', 'mid', 'bad'].map(x => `<button type="button" class="g ${x}" data-wg="${i}" data-v="${x}" aria-pressed="${g === x}">${esc(S.grades[x])}</button>`).join('')}</div></div></article>`;
}

function tally() {
  const c = cur(), g = { ok: 0, mid: 0, bad: 0 }; let t = 0;
  for (const v of list) { if (!K[v[0]][v[1] - 1] || !nextOf(v)) continue; t++; const x = grades[vk(v)]; if (x) g[x]++; }
  ui.$('#qzSpan').textContent = QZ.span(n(list.length), QZ.verse(name(c.from[0]), n(c.from[1])), QZ.verse(name(c.to[0]), n(c.to[1])));
  const done = g.ok + g.mid + g.bad;
  ui.$('#qzTally').textContent = done ? QZ.tally(n(done), n(t), n(g.ok), n(g.mid), n(g.bad)) : QZ.none;
  tabs();
}

function nextCard(i, k) {
  const v = list[i], nx = nextOf(v), g = grades[vk(v)], open = deck('next').open[i] || g;
  let h = `<article class="q${g ? ' r-' + g : ''}" id="q-${i}"><div class="qtop"><span class="qn">${esc(QZ.q(n(k + 1)))}</span><span class="ask">${esc(name(v[0]))} – ${esc(QZ.after)}</span></div>
    ${promptHtml(promptRefs(v).map((ref, j) => (j ? { ref } : { ref, dots: 'before' })), corpus)}`;
  if (!open) return h + `<button type="button" class="btn show" data-open="${i}">${esc(QZ.show)}</button></article>`;
  h += `<div class="ans">${nx[1] === 1 ? `<span class="muted small">${esc(QZ.newSura(name(nx[0])))}</span> ` : ''}${refHtml(vk(nx), corpus)}</div>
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
  if (r0 === 'summary') { ui.$('#qs').innerHTML = summaryHtml() + `<div class="row"><button type="button" class="btn show" data-go="next">${esc(S.exam.start)}</button></div>`; return; }
  if (WRITTEN.includes(r0)) { ui.$('#qs').innerHTML = ofType(r0).map(writtenCard).join(''); return; }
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
  const c = cur(); list = verses(meta, c.from, c.to);
  const need = surasOf(meta, c.from, c.to), nx = nextOf(c.to); if (nx && nx[1] === 1) need.push(nx[0]);
  const miss = need.filter(s => !texts[s]);
  if (miss.length) {
    ui.$('#qs').innerHTML = `<p class="muted" role="status">${esc(QZ.loading)}</p>`;
    try { (await Promise.all(miss.map(s => loadQuran(s)))).forEach((q, i) => { texts[miss[i]] = q.ayat; }); }
    catch { ui.$('#qs').innerHTML = `<div class="banner" role="alert">${esc(QZ.offline)} <button type="button" class="btn" data-act="retry">${esc(QZ.retry)}</button></div>`; return false; }
  }
  await loadWritten(c); tally(); renderRound(); return true;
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
  if (KINDS.includes(Q.get('by')) && unit(meta, Q.get('by'), +Q.get('from'))) { st.kind = Q.get('by'); st.a = +Q.get('from'); st.b = unit(meta, st.kind, +Q.get('to')) ? +Q.get('to') : st.a; }
  if (!unit(meta, st.kind, st.a) || !unit(meta, st.kind, st.b)) { st.kind = 'rub'; st.a = st.b = 1; }
  await draw();

  main.addEventListener('change', async e => {
    if (e.target.id !== 'qzA' && e.target.id !== 'qzB') return;
    st.a = +ui.$('#qzA').value; st.b = +ui.$('#qzB').value;
    // «إلى» follows «من»: one unit by default, never before it
    if (e.target.id === 'qzA' || st.b < st.a) { st.b = st.a; ui.$('#qzB').value = st.b; }
    save(); await load();
  });
  main.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.kind) {
      // the same place in the new unit: the unit that holds the span's first verse
      const from = cur().from; st.kind = d.kind; st.a = st.b = unitOf(meta, st.kind, ...from); save(); await draw(); ui.$(`[data-kind="${st.kind}"]`)?.focus(); return;
    }
    if (b.getAttribute('role') === 'tab' || d.go) { st.round = d.go || b.id.slice(4); save(); tabs(); renderRound(); if (d.go) ui.$('#rounds').scrollIntoView({ block: 'start' }); ui.$('#tab-' + st.round)?.focus({ preventScroll: true }); return; }
    if (d.wopen) { const q = ofType(st.round)[d.wopen]; wopen[q.id] = !wopen[q.id]; renderRound(); ui.$(`[data-wopen="${d.wopen}"]`)?.focus({ preventScroll: true }); return; }
    if (d.wg) {
      // the grade of a written question is the exam's own grade (QZ-11)
      const q = ofType(st.round)[d.wg], S0 = states[q.src], g = S0.grades[q.id] === d.v ? null : d.v;
      if (g) { S0.grades[q.id] = g; wopen[q.id] = true; } else delete S0.grades[q.id];
      S0.updatedAt = Date.now(); store.set('exam:' + q.src, S0); tabs(); renderRound(); ui.$(`[data-wg="${d.wg}"][data-v="${d.v}"]`)?.focus({ preventScroll: true });
      writeGrade({ session, qid: q.id, g, tool: 'exam', src: q.src, type: q.type,
        snap: g ? makeSnap({ ask: q.ask ? inlineText(q.ask, corpus) : '', prompt: (q.prompt || []).map(it => itemText(it, corpus)).join(' '), answerRefs: answerRefs(q), answer: (q.answer || []).map(it => itemText(it, corpus)).join(' – '), unit: S.units.quran }) : undefined });
      return;
    }
    if (d.act === 'retry') { await load(); return; }
    const dk = deck(st.round);
    if (d.open) { dk.open[d.open] = true; save(); renderRound(); ui.$(`#q-${d.open} .g`)?.focus({ preventScroll: true }); return; }
    if (d.g) {
      const v = list[+d.g], key = vk(v), g = grades[key] === d.v ? null : d.v, nx = nextOf(v);
      if (g) grades[key] = g; else delete grades[key];
      store.set(GKEY, grades); tally(); renderRound(); ui.$(`#q-${d.g} [data-v="${d.v}"]`)?.focus({ preventScroll: true });
      writeGrade({ session, qid: `q/${key}/next`, g, tool: 'exam', src: 'quran', type: 'next',
        snap: g ? makeSnap({ ask: QZ.after, prompt: '… ' + promptRefs(v).map(r => refText(r, corpus)).join(' '), answerRefs: [vk(nx)], answer: refText(vk(nx), corpus), unit: S.units.quran }) : undefined });
      return;
    }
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
