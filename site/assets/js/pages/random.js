// Random exam «/random/» (RND-01…18). Uses the exam data files directly (RND-11); the Quran is asked over any span of
// the mushaf, chosen with the picker of «اختبار أي مدى» (RND-14…17, owner 2026-12-25: «فين باقي المصحف؟ ليه بقرة بس؟»).
import { S } from '../core/strings.ar.js';
import { SRND } from '../core/strings.random.ar.js';
import { esc, n, soon } from '../core/fmt.js';
import { href, getJson } from '../core/base.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import { loadMeta, loadQuran, loadPoems } from '../core/load.js';
import { publishedExams, loadExam, loadCorpus, poemOf, answerRefs, answerNumbers } from '../core/content.js';
import { verseQuestion } from '../core/next-prompt.js';
import { QZ } from '../core/strings.quiz.ar.js';
import { getType, isGradable } from '../core/registry.js';
import { inlineHtml, inlineText, itemText } from '../core/render.js';
import { grade as writeGrade, newSession, makeSnap } from '../core/grading.js';
import { buildPool, orderSet, shuffle, numberChoices, pickBalanced, quranPool, spanOf, inBaqarah, take } from '../core/random-logic.js';
import { span, ord, unitOf } from '../core/span-logic.js';
import { pickHtml, pick, spanLabel } from '../core/span-pick.js';
import { baytRef, joinPauses } from '../core/refs.js';
import { dueNow, askable } from '../core/srs.js';
import { live } from '../core/stats.js';
import * as rc from '../core/rec-card.js';
import * as aa from '../core/answer-audio.js';
import * as audio from '../core/audio.js';

const BT = '<button type="button" class="';   // (said fourteen times below)
const R = SRND, OFF = QZ.offline.replace(...SRND.word);   // one word on this page: «نطاق»
const main = ui.$('#main');
let exams = [], corpus, prefs, cur, meta = null, revealed = false, resumedNote = false, asr = null; // asr: the build's speech model (REC)
const stood = {}; // EX-44: a card's place on the screen when «اكشف» opened it, until «أخفِ» uses it
// «وِرد اليوم»: the same page, fed by the questions that are due for review (srs.js) instead of a random draw.
const DUE = new URLSearchParams(location.search).has('due');
const CUR_KEY = DUE ? 'review:current' : 'random:current';
const DUE_MAX = 20;
let dueInfo = { due: [], nextAt: null, waiting: 0 };
// QZ-17, RND-15: a question asked by its verse — «أكمل بعد الآية», «ما رقمها؟» and «رقم عشوائي» of any verse, made from
// the Tanzil text; the text of their suras is read first (and kept offline by the service worker, OFF-05a)
const QV = /^q\/(\d+):(\d+)\/(next|(?:which|random)-number)$/, qtexts = {}, tips = {};
// RND-17. off: no text could be read for a new set (the set in progress stays, with the message and «أعد المحاولة»);
// busy: the texts of a new set are being read; touched: the reader went on with the set in progress since — then nothing
// replaces it without a tap; cut: his chips were not in a row (RND-16, said once); shown: the folded settings' line
let K = null, qx = [], QP = null, off = 0, busy = 0, touched = 0, cut = 0, shown = null, gen = 0, drawn;
const sname = s => meta?.suras[s - 1]?.name || '', vname = v => QZ.verse(sname(v[0]), n(v[1])), C = () => span(meta, prefs.span.kind, prefs.span.a, prefs.span.b);
// the suras a question needs: its own, and the next one for «أكمل» after a sura's last verse
const needs = q => (q.src !== 'quran' ? [] : q.type === 'next' && q.aya === meta.suras[q.sura - 1].ayas ? [q.sura, q.sura + 1] : [q.sura]);
// → true when a text could not be read (offline, and not on the device yet)
async function prepVerses(ids) {
  let bad = false; if (!meta) return bad;
  const need = new Set(ids.map(id => QV.exec(id)).filter(Boolean).flatMap(m => needs({ src: 'quran', type: m[3], sura: +m[1], aya: +m[2] })));
  await Promise.all([...need].filter(s => s < 115 && !qtexts[s]).map(s => loadQuran(s).then(q => { qtexts[s] = q.ayat; }, () => { bad = true; })));
  return bad;
}
function verseQ(qid) {
  const m = QV.exec(qid), s = +m[1], a = +m[2], N = meta?.suras[s - 1]?.ayas, ref = `${s}:${a}`; if (!N || !corpus.verse(s, a)) return null;
  const x = { id: qid, type: m[3], src: 'quran', kind: 'quran', sura: s, aya: a, number: a, ref, answer: [{ ref }] };
  if (m[3] === 'random-number') return { ...x, title: QZ.rounds.rand, ask: R.askAya(n(a), sname(s)), prompt: [] };
  if (m[3] !== 'next') {
    // the numbers to choose from: those of the verse's sura inside the span, or of the whole sura when they are fewer than four
    const c = !DUE && C(), lo = c && s === c.from[0] ? c.from[1] : 1, hi = c && s === c.to[0] ? c.to[1] : N;
    return { ...x, range: c && s >= c.from[0] && s <= c.to[0] && lo <= a && a <= hi && hi - lo > 2 ? [lo, hi] : [1, N], title: QZ.rounds.which, ask: R.whichAya, prompt: [{ ref }] };
  }
  const q = K && verseQuestion(meta, K, corpus.verse, [s, a], `${sname(s)} – ${QZ.after}`); if (!q || !corpus.verse(...q.answer[0].ref.split(':').map(Number))) return null;
  // RND-14: the tip an exam wrote for «أكمل» after this verse is shown with the answer here too
  q.title = QZ.rounds.next; if (tips[ref]) { q.tip = tips[ref].tip; q.books = tips[ref].books; } return q;
}
// a grade given here to «أكمل بعد الآية» is the verse's grade in «اختبار أي مدى» too (QZ-05)
let kept = Promise.resolve(); // one write after the other: two quick grades must not lose one
const keepVerse = (q, g) => { const m = /^q\/(\d+:\d+)\/next$/.exec(q.id); if (m) kept = kept.then(() => store.get('quiz:g')).then(G => { G = G || {}; if (g) G[m[1]] = g; else delete G[m[1]]; return store.set('quiz:g', G); }).catch(() => {}); };
// the family of an exam: a poem's id, or 'quran2'; each has its own range (MAT-08: `ranges[<poem id>]`)
const fam = e => e.poem || 'quran2';
let poems = [];
const poemIds = () => [...new Set(exams.map(e => e.poem).filter(Boolean))], baytCount = p => Object.keys(corpus.poem(p)?.abyat || {}).length, poemInfo = p => poems.find(x => x.id === p) || { title: p, short: p };

// a poem whose text has not arrived has no range; `quran2` is what a build before RND-16 reads (the span's part of Al-Baqarah)
const defaultRanges = () => ({ quran2: [1, 286], ...Object.fromEntries(poemIds().filter(baytCount).map(p => [p, [1, baytCount(p)]])) });
const QON = () => prefs.src.includes('quran');

// RND-14: the Quran's questions over the span are counted once per change of the span or the sources (`QP`), never per tap
function pool() {
  const sel = exams.filter(e => e.poem && prefs.src.includes(e.entry.id) && baytCount(e.poem));   // not from a poem whose text has not arrived
  const p = buildPool(sel.map(e => ({ id: e.entry.id, kind: e.kind, poem: e.poem, range: e.entry.range, questions: e.questions.filter(q => isGradable(q.type, 'random')) })), prefs.ranges);
  QP ||= QON() ? quranPool(meta, K || {}, C(), qx.map(e => ({ ...e.entry, questions: e.questions.filter(q => isGradable(q.type, 'random')) }))) : [];
  return [...p.questions, ...p.generated, ...QP];
}
function resolveQ(qid) {
  if (QV.test(qid)) return verseQ(qid);
  const fl = /^(.+)\/(first-letters|progressive-hide|order-verses|page-map)\/(\d+)$/.exec(qid);
  if (fl) { const e = exams.find(x => x.entry.id === fl[1]); if (!e) return null; const num = +fl[3]; const t = e.kind === 'tuhfa'; const hd = fl[2] === 'progressive-hide'; return { id: qid, type: fl[2], src: fl[1], kind: e.kind, poem: e.poem, number: num, ask: fl[2] === 'page-map' ? S.exam.pmAsk : fl[2] === 'order-verses' ? (t ? S.exam.orAskT : S.exam.orAsk) : hd ? (t ? S.exam.hdAskBayt : S.exam.hdAskAya) : t ? S.exam.flAskBayt : S.exam.flAskAya, prompt: [], answer: [{ ref: t ? baytRef(num, e.poem) : `2:${num}` }] }; }
  const m = /^(.+)\/(random|which)-number\/(\d+)$/.exec(qid);
  if (m) {
    const e = exams.find(x => x.entry.id === m[1]); if (!e) return null; const num = +m[3]; const t = e.kind === 'tuhfa', ref = t ? baytRef(num, e.poem) : `2:${num}`;
    const which = m[2] === 'which';
    return { id: qid, type: `${m[2]}-number`, src: m[1], kind: e.kind, poem: e.poem, number: num, range: e.entry.range, ask: which ? (t ? R.whichBayt : R.whichAya) : (t ? R.askBayt(n(num), poemInfo(e.poem).short) : R.askAya(n(num), sname(2))), prompt: which ? [{ ref }] : [], answer: [{ ref }] };
  }
  for (const e of exams) { const q = e.byId.get(qid); if (q) return q; }
  return null;
}

// `keep`: built again because the settings changed while the texts were read — they stay open, the focus on the control (`keep`)
async function newSet(keep) {
  if (DUE) {
    store.invalidate();
    dueInfo = dueNow(live(await store.events()).filter(e => askable(e.qid, K)));
    await prepVerses(dueInfo.due.map(x => x.qid));
    const ok = dueInfo.due.map(x => x.qid).filter(id => resolveQ(id)), ids = ok.slice(0, DUE_MAX);
    dueInfo.missing = dueInfo.due.length - ok.length; // a sura's text not on the device yet (offline): said, not hidden
    cur = ids.length ? { set: ids, idx: 0, grades: ids.map(() => null), session: newSession(), startedAt: Date.now(), done: false, updatedAt: Date.now() } : null;
    revealed = false; resumedNote = false;
    if (cur) await store.set(CUR_KEY, cur); else await store.del(CUR_KEY);
    off = 0; render(true); return;
  }
  // RND-13, RND-15: an equal share per material (the Quran, each poem), inside the Quran per rub' then per kind, inside
  // a poem per source. RND-17: only the suras of the questions drawn are read; a question whose sura cannot be read
  // (offline, never opened) gives its place to the next of the deal, and the set says so (`part`)
  const line = pickBalanced(pool(), Infinity, Math.random, [q => q.poem || '', q => q.rub || q.src, q => (q.rub ? q.type : '')]), bad = new Set(), g = ++gen; let set, tried;
  for (;;) {
    // a weak connection: after a round in which a sura could not be read, the set is dealt from the suras already read only
    set = take(line, prefs.n, q => needs(q).every(s => (tried ? qtexts[s] : !bad.has(s))));
    const miss = [...new Set(set.flatMap(needs))].filter(s => !qtexts[s]); if (!miss.length) break;
    if (!busy) { busy = 1; render(!ui.$('#play')); show(); }   // «جارٍ تحميل النص…», in view from the first paint
    await Promise.all(miss.map(s => loadQuran(s).then(q => { qtexts[s] = q.ayat; }, () => bad.add(s))));
    if (g !== gen) return;
    tried = bad.size;
  }
  // nothing of the span on the device: the set in progress stays, the settings stay open, and the message is where the reader looks
  busy = 0; off = +!(set.length || !bad.size); ctlOpen = !!off || !!keep; touched = 0;
  if (!off) {
    set = orderSet(shuffle(set));
    // part: some suras of the span could not be read (1), or none of them — the Quran is missing from the set (2)
    cur = { set: set.map(q => q.id), idx: 0, grades: set.map(() => null), session: newSession(), startedAt: Date.now(), done: false, updatedAt: Date.now(), ...(bad.size ? { part: set.some(q => q.rub) ? 1 : 2 } : {}) };
    revealed = false; resumedNote = false;
    await store.set(CUR_KEY, cur);
  }
  render(true); if (off) show(); else if (keep) ui.$(keep)?.focus(); else scrollTop();
}
// RND-17: «أعد المحاولة» on a question whose text could not be read, and the connection coming back
async function reread() {
  await prepVerses(cur.set); if (cur.set.every(resolveQ)) resumedNote = !cur.done && (cur.idx > 0 || cur.grades.some(Boolean)); render(true);
}
const show = () => ui.$('#rnMsg')?.scrollIntoView({ block: 'nearest' });
// RND-16: what is written is what a build before the span reads too — `src` with the Quran's exams, `ranges.quran2` the span's part of Al-Baqarah
// (`w` = `updatedAt`: written by this build. A build before the span keeps `quran` in `src` and `w` as they are, so when
// it wrote last the Quran's exams in `src` alone say whether the Quran is chosen. `quran2` is left alone while the chip is off.)
const savePrefs = () => {
  const ids = qx.map(e => e.entry.id), b = meta && QON() && inBaqarah(meta, C()); QP = null; gen++; busy = cut = 0; if (cur) off = 0; if (b) prefs.ranges.quran2 = b;
  prefs.w = prefs.updatedAt = Date.now();
  return store.set('random:prefs', { ...prefs, src: [...prefs.src, ...(QON() ? ids : [])] });
};
const saveCur = () => { cur.updatedAt = Date.now(); return store.set(CUR_KEY, cur); };
// Move to the question itself, not to the top of the page (the settings sit above it).
const scrollTop = () => ui.$('#play')?.scrollIntoView({ block: 'start' });
let ctlOpen = false; // the settings are folded while a set is in progress

function dueHead() {
  const miss = dueInfo.missing ? `<p class="muted small" role="note">${esc(QZ.notLoaded(n(dueInfo.missing)))}</p>` : '';
  if (cur && cur.set.length) return `<p class="muted">${esc(R.dueIntro)}</p>` + miss;
  return `<section class="panel">${miss}<h2>${esc(R.dueNone)}</h2><p>${esc(dueInfo.nextAt ? R.dueNext(n(dueInfo.waiting), soon(dueInfo.nextAt, S.days)) : R.dueEmpty)}</p><div class="row"><a class="btn primary" href="${href('random/')}">${esc(S.titles.random)}</a><a class="btn" href="${href('history/')}">${esc(R.historyLink)}</a></div></section>`;
}

const famsOn = () => poemIds().filter(p => prefs.ranges[p] && exams.some(e => e.poem === p && prefs.src.includes(e.entry.id)));
const sumOf = () => [QON() ? spanLabel(meta, prefs.span) : '', ...famsOn().map(f => `${poemInfo(f).short} ${n(prefs.ranges[f][0])}–${n(prefs.ranges[f][1])}`)].filter(Boolean).join(' – ');
function controls() {
  if (DUE) return dueHead();
  const on = QON(), fams = famsOn();
  const active = !!(cur && cur.set.length), chip = (id, t, sub) => `${BT}chip" data-src="${id}" aria-pressed="${prefs.src.includes(id)}">${esc(t)}${sub ? ` <span class="sub">${esc(sub)}</span>` : ''}</button>`;
  // the folded settings' line is not rewritten while they are open (a longer one would wrap and move the picker under the finger)
  const sum = active && ctlOpen && shown != null ? shown : (shown = sumOf());
  let h = active ? `<details class="panel" id="ctl"${ctlOpen ? ' open' : ''}><summary><span>${esc(R.settings)} <span class="muted small">${esc(sum)}</span></span></summary>` : `<section class="panel">`;
  // RND-16: the Quran is one material, chosen like a poem; its span is chosen as in «اختبار أي مدى» (core/span-pick.js)
  h += `<h2${active ? ' class="sr-only"' : ''}>${esc(R.sources)}</h2><div class="chips">${meta ? chip('quran', R.quran) : ''}${exams.filter(e => e.poem).map(e => chip(e.entry.id, e.entry.short, e.entry.sub)).join('')}</div>`;
  if (on) {
    const c = C(), x = prefs.span;
    h += `<div class="stack"><b>${esc(R.quran)}</b>${pickHtml(meta, x, 'rnA', 'rnB')}<p class="small" id="rnSpan">${esc(QZ.span(n(ord(meta, ...c.to) - ord(meta, ...c.from) + 1), vname(c.from), vname(c.to)))}</p><div class="row"><a class="btn" href="${href(`quiz/?by=${x.kind}&from=${x.a}&to=${x.b}`)}">${esc(R.quizLink)}</a></div></div>`;
  }
  for (const f of fams) {
    const [a, b] = prefs.ranges[f], N = baytCount(f), opts = v => Array.from({ length: N }, (_, i) => `<option value="${i + 1}"${i + 1 === v ? ' selected' : ''}>${n(i + 1)}</option>`).join('');
    const quick = [[R.allTuhfa, 1, N], ...(corpus.poem(f)?.chapters || []).map(ch => [ch.short, ch.from, ch.to])];
    h += `<div class="stack"><b>${esc(R.rangePoem(poemInfo(f).title))}</b><div class="rng"><label for="from-${f}">${esc(R.from)}</label><select id="from-${f}" data-from="${f}" aria-label="${esc(R.fromLabel)}">${opts(a)}</select>
      <label for="to-${f}">${esc(R.to)}</label><select id="to-${f}" data-to="${f}" aria-label="${esc(R.toLabel)}">${opts(b)}</select></div>
      <div class="chips">${quick.map(([t, x, y]) => `${BT}chip" data-quick="${f}" data-a="${x}" data-b="${y}" aria-pressed="${x === a && y === b}">${esc(t)}</button>`).join('')}</div></div>`;
  }
  const avail = pool().length, can = avail && take(pool(), prefs.n).length;
  h += `<div class="stack"><b>${esc(R.sizeLabel)}</b><div class="chips">${[10, 15, 25].map(k => `${BT}chip" data-size="${k}" aria-pressed="${prefs.n === k}">${n(k)}</button>`).join('')}</div>`;
  const none = !prefs.src.length;
  h += `<p class="muted small">${esc(none ? R.noSource : avail ? R.available(n(avail)) + (can < Math.min(prefs.n, avail) ? ' ' + R.short(n(can)) : '') : R.empty)}</p>`;
  h += `<div class="row">${BT}btn primary" id="newSet"${none || !avail ? ' disabled' : ''}>${esc(R.newSet)}</button></div></div>${active ? '</details>' : '</section>'}`;
  return h;
}

function snapOf(q) {
  const unit = q.kind === 'tuhfa' ? S.units.tuhfa : S.units.quran;
  return makeSnap({ ask: q.ask ? inlineText(q.ask, corpus) : '', prompt: q.type === 'random-number' ? n(q.number) : (q.prompt || []).map(it => itemText(it, corpus)).join(' '), answerRefs: answerRefs(q), answer: (q.answer || []).map(it => itemText(it, corpus)).join(' – '), unit });
}

const retryBtn = q => `${BT}btn" data-act="retry"${q ? ' data-q="1"' : ''}>${esc(QZ.retry)}</button>`;
function questionView() {
  const N = cur.set.length; const i = cur.idx; const q = resolveQ(cur.set[i]);
  const e = q && exams.find(x => x.entry.id === q.src); const t = q && getType(q.type);
  const round = e?.rounds.find(r => r.id === q.type);
  const g = rc.mine(cur.rec?.[q?.id], cur.grades[i] || '');
  let h = '';
  if (resumedNote && !DUE && q) h += `<p class="banner">${esc(R.resumed(n(cur.grades.filter(Boolean).length), n(N)))}</p>`;
  if (cur.part) h += cur.part > 1 ? `<div class="banner" role="alert">${esc(R.noQuran)} ${retryBtn()}</div>` : `<p class="muted small" role="note">${esc(R.part)}</p>`;
  // RND-17: a question whose sura cannot be read now says so and can be passed — «السابق» and «التالي» are always there
  if (!q) h += `<div class="banner" role="alert"><span class="qn">${esc(R.qOf(n(i + 1), n(N)))}</span> ${esc(R.offQ)} ${retryBtn(1)}</div>`;
  else {
  h += `<article class="q${g ? ' r-' + g : ''}" id="rq"><div class="qtags"><span class="qtag">${esc(e ? `${e.entry.short} – ${e.entry.sub}` : q.sura ? R.sura(sname(q.sura)) : q.src)}</span><span class="qtag alt">${esc(round?.title || q.title || (t.choice ? (q.kind === 'tuhfa' ? R.whichTitleT : R.whichTitleQ) : q.type))}</span><span class="qn">${esc(R.qOf(n(i + 1), n(N)))}</span></div>`;
  h += `<div class="ask">${q.ask ? inlineHtml(q.ask, corpus) : esc(round?.intro || '')}</div>`;
  h += t.render(q, { corpus }) + (g ? `<span class="gradetag ${g}">${g === 'ok' ? ui.icon('i-test') : ''}${esc(S.grades[g])}</span>` : '');
  if (t.choice) {
    // multiple choice: a tap answers and grades the question; the choice is kept with the set
    const pick = cur.picks?.[i]; const fam2 = e ? fam(e) : ''; const lo = Math.max(q.range[0], prefs.ranges[fam2]?.[0] ?? q.range[0]), hi = Math.min(q.range[1], prefs.ranges[fam2]?.[1] ?? q.range[1]);
    const [a, b] = lo <= q.number && q.number <= hi && hi - lo >= 3 ? [lo, hi] : q.range;
    h += `<div class="choices" role="group" aria-label="${esc(R.choose)}">${numberChoices(q.number, a, b, cur.session + q.id).map(c => `${BT}choice${pick != null && c === q.number ? ' right' : ''}${pick === c && c !== q.number ? ' wrong' : ''}" data-pick="${c}"${pick != null ? ' disabled' : ''} aria-pressed="${pick === c}">${n(c)}</button>`).join('')}</div>`;
    if (pick != null) h += `<p class="banner ${pick === q.number ? 'good' : 'warn'}" role="status">${esc(pick === q.number ? R.pickRight : R.pickWrong(n(q.number)))}</p>`;
  } else {
  if (revealed) { const b = q.kind === 'quran' ? aa.button(q) : ''; h += `<div class="ans">${t.asked?.(q, { corpus }) || ''}<div class="ans-h">${esc(S.exam.answerH)}</div>${t.answerView(q, { corpus, meta })}${b ? `<div>${b}</div>` : ''}</div>`; }
  const ws = asr && q.kind === 'quran' && rc.words(q, corpus); // REC: recite the answer, as in the exam
  if (ws) h += rc.html(q.id, ws, cur.rec?.[q.id]);
  h += `<div class="row">${BT}btn${revealed ? '' : ' show'}" id="reveal" aria-expanded="${revealed}">${esc(revealed ? S.exam.hide : S.exam.reveal)}</button><div class="grade" role="group" aria-label="${esc(S.exam.gradeGroup)}">${['ok', 'mid', 'bad'].map(k => `${BT}g ${k}" data-g="${k}" aria-pressed="${g === k}">${esc(S.grades[k])}</button>`).join('')}</div></div></article>`;
  }
  }
  h += `<div class="roundnav">${BT}btn" id="prev"${i === 0 ? ' disabled' : ''}>${esc(R.prev)}</button>${i < N - 1 ? `${BT}btn primary" id="next">${esc(R.next)}</button>` : `${BT}btn primary" id="result">${esc(R.result)}</button>`}</div>`;
  h += `<div class="pdots" aria-label="${esc(R.progress)}" role="img">${cur.grades.map((x, k) => `<i class="${x || ''}${k === i ? ' cur' : ''}"></i>`).join('')}</div>`;
  if (!DUE) h += `<div class="row">${BT}btn" id="newSet2">${esc(R.newSet)}</button></div>`;
  return h;
}

const Q = () => resolveQ(cur.set[cur.idx]);
async function setGrade(q, g) {
  cur.grades[cur.idx] = g; render(); // drawn first, saved after (rule 1)
  writeGrade({ session: cur.session, qid: q.id, g, tool: DUE ? 'review' : 'random', src: q.src, type: q.type, snap: g ? snapOf(q) : undefined }); keepVerse(q, g);
  await saveCur();
}
// the random exam's side of a recitation: the result is kept with the set; its grade opens the answer
const recHost = q => ({
  get: () => cur.rec?.[q.id], set: R => { cur.rec = { ...(cur.rec || {}), [q.id]: R }; saveCur(); },
  grade: g => { if (!revealed) delete stood[q.id]; revealed = true; setGrade(q, g); }, render: () => render()
});

function results() {
  const c = { ok: 0, mid: 0, bad: 0 }; cur.grades.forEach(g => g && c[g]++);
  const bad = cur.set.map((id, k) => ({ q: resolveQ(id), g: cur.grades[k] })).filter(x => x.q && (x.g === 'mid' || x.g === 'bad'));
  return `<section class="panel"><h2>${esc(DUE ? R.dueDoneH : R.done)}</h2><p>${esc(R.counts(n(c.ok), n(c.mid), n(c.bad)))}</p>
    ${bad.length ? `<h3>${esc(R.reviewThese)}</h3><ul class="slips">${bad.map(x => `<li><span class="who-tag${x.g === 'mid' ? ' m' : ''}">${esc(S.grades[x.g])}</span><span>${esc(x.q.src === 'quran' ? vname([x.q.sura, x.q.aya]) + ' – ' : (exams.find(e => e.entry.id === x.q.src)?.entry.short || '') + ': ')}${esc(x.q.ask ? inlineText(x.q.ask, corpus) : joinPauses((x.q.prompt || []).map(it => itemText(it, corpus)).join(' ').slice(0, 80)))}</span></li>`).join('')}</ul>` : `<p>${esc(R.noMistakes)}</p>`}
    ${DUE ? `<p class="muted">${esc(R.dueDone)}</p>` : ''}
    <div class="row">${DUE ? `<a class="btn primary" href="${href('')}">${esc(S.home)}</a>` : `${BT}btn primary" id="newSet2">${esc(R.newSet)}</button>`}${BT}btn" id="again">${esc(R.restartReview)}</button><a class="btn" href="${href('history/')}">${esc(R.historyLink)}</a></div></section>`;
}

// the settings are drawn when they change (`full`), or when a set starts or ends; a tap on the question draws the question only
function render(full) {
  const on = !!(cur && cur.set.length), el = ui.$('#play');
  const msg = busy ? `<p class="muted" role="status" id="rnMsg">${esc(QZ.loading)}</p>` : off ? `<div class="banner" role="alert" id="rnMsg">${esc(OFF)} ${retryBtn()}</div>` : '';
  const h = (cut ? `<p class="banner">${esc(R.cut(spanLabel(meta, prefs.span)))}</p>` : '') + msg + (!busy && on ? (cur.done ? results() : questionView()) : '');
  if (full || DUE || on !== drawn || !el) main.innerHTML = controls() + `<div id="play" class="stack">${h}</div>`; else el.innerHTML = h;
  drawn = on;
}

function bind() {
  // folded again: its line names what is chosen now
  main.addEventListener('toggle', e => { if (e.target.id === 'ctl' && !(ctlOpen = e.target.open)) ui.$('#ctl summary .small').textContent = shown = sumOf(); }, true);
  main.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (b.closest('#play') && !d.act) touched = 1;   // he goes on with this set: nothing replaces it without a tap
    if (d.src) { prefs.src = prefs.src.includes(d.src) ? prefs.src.filter(x => x !== d.src) : [...prefs.src, d.src]; }
    // QZ-02: a change of kind keeps the place — the unit of the new kind that holds the span's first verse
    else if (d.kind) { const u = unitOf(meta, d.kind, ...C().from); prefs.span = { kind: d.kind, a: u, b: u }; }
    else if (d.act === 'retry') { await (d.q ? reread() : newSet()); return; }
    else if (d.quick) { prefs.ranges[d.quick] = [+d.a, +d.b]; }
    else if (d.size) { prefs.n = +d.size; }
    else if (b.id === 'newSet' || b.id === 'newSet2') { await newSet(); return; }
    else if (b.id === 'reveal') { // EX-44: no jump
      revealed = !revealed; const k = cur.set[cur.idx], top = () => ui.$('#rq').getBoundingClientRect().top, y = revealed ? (stood[k] = top()) : stood[k];
      const back = () => scrollBy(0, top() - y);
      // (again a frame later on «أخفِ»: a reveal still scrolling lands a few frames after it is stopped)
      render(); if (y != null) { back(); if (!revealed) requestAnimationFrame(back); } if (!revealed) delete stood[k];
      ui.$('#reveal')?.focus({ preventScroll: y != null }); if (revealed) rc.showAnswer(ui.$('#rq')); return;
    }
    else if (d.g) {
      const q = Q(); const g = rc.pick(recHost(q), cur.grades[cur.idx], d.g);
      await setGrade(q, g); ui.$(`[data-g="${d.g}"]`)?.focus({ preventScroll: true });
      return;
    }
    else if (d.rw != null) { const q = Q(); rc.retag(q.id, +d.rw, recHost(q)); return; }
    else if (d.ans) { aa.toggle(Q()); aa.sync(); return; }
    else if (d.rec) { const q = Q(); await rc.tap(q.id, rc.words(q, corpus), recHost(q)); return; }
    else if (d.pick) {
      const q = Q(); const pick = +d.pick; const g = pick === q.number ? 'ok' : 'bad';
      cur.picks = { ...(cur.picks || {}), [cur.idx]: pick }; cur.grades[cur.idx] = g; render(); ui.$('#next, #result')?.focus();
      writeGrade({ session: cur.session, qid: q.id, g, tool: DUE ? 'review' : 'random', src: q.src, type: q.type, snap: snapOf(q) }); await saveCur();
      return;
    }
    else if (b.id === 'prev' || b.id === 'next' || b.id === 'result') {
      rc.drop(); if (b.id === 'result') cur.done = true; else cur.idx = Math.max(0, Math.min(cur.set.length - 1, cur.idx + (b.id === 'next' ? 1 : -1)));
      revealed = false; resumedNote = false; render(); scrollTop(); await saveCur(); return;
    }
    else if (b.id === 'again') { cur.done = false; cur.idx = 0; revealed = false; render(); scrollTop(); await saveCur(); return; }
    else return;
    // the settings are drawn again; the focus stays on the control pressed
    changed(Object.entries(d).map(([k, v]) => `[data-${k}="${v}"]`).join(''));
  });
  main.addEventListener('change', async e => {
    const t = e.target; const f = t.dataset.from || t.dataset.to;
    // QZ-03: «إلى» follows «من»
    if (/^rn[AB]$/.test(t.id)) { const [a, b] = pick(t, ui.$('#rnA'), ui.$('#rnB')); prefs.span = { ...prefs.span, a, b }; }
    else if (!f) return;
    else {
      let [a, b] = prefs.ranges[f]; const v = +t.value;
      if (t.dataset.from) { a = v; if (a > b) b = a; } else { b = v; if (b < a) a = b; } // RND-02
      prefs.ranges[f] = [a, b];
    }
    changed('#' + t.id);
  });
}
// the settings changed: saved, drawn again with the focus on the control used (`sel`); a set whose texts were being read
// is built again from what is chosen now
function changed(sel) { const was = busy; savePrefs(); render(true); ui.$(sel)?.focus(); if (was && prefs.src.length) newSet(sel); }

(async () => {
  await ui.initPage({ notes: ['quran', 'tuhfa'], keep: ['due'] });
  if (DUE) { ui.$('#title').textContent = S.titles.due; document.title = S.titles.due; }
  try {
    const entries = await publishedExams();
    // MAT-08: the text of every poem that has a published exam (the Tuhfa first: a bare bayt number is the Tuhfa's)
    [corpus, meta, poems, K] = await Promise.all([loadCorpus(['quran', ...new Set(['tuhfa', ...entries.map(poemOf).filter(Boolean)])]), loadMeta().catch(() => null), loadPoems().catch(() => []), getJson('data/quran/next-prompts.json').then(j => j.k, () => null)]);
    { const base = corpus.verse; corpus.verse = (s, a) => qtexts[s]?.[a - 1] ?? base(s, a); if (corpus.quran) qtexts[2] = corpus.quran.ayat; } // QZ-17: any sura read for a question
    exams = (await Promise.all(entries.map(e => loadExam(e).catch(() => null)))).filter(Boolean);
    { const ps = poemIds(); ui.setNotes(['quran', 'tuhfa'], ps.length === 1 ? poems.find(x => x.id === ps[0])?.short : ''); }   // GEN-08: one poem asked → its name in the mail's subject
    qx = exams.filter(e => !e.poem);
    for (const e of qx) for (const q of e.questions) if (q.type === 'next' && q.tip) tips[e.entry.sura + ':' + (answerNumbers(q)[0] - 1)] = q;
    const d = defaultRanges();
    prefs = Object.assign({ src: ['quran', ...exams.map(e => e.entry.id)], n: 15, ranges: d }, (await store.get('random:prefs')) || {});
    // RND-16: the Quran is chosen when `src` names one of its exams (a reader of the ten chips, or a build before the span
    // that wrote last), or says `quran` and this build wrote last; his span is worked out from what he had saved, before
    // `src` is brought to its new form
    if (meta) prefs.span = spanOf(meta, prefs, qx.map(e => e.entry));
    prefs.src = [...(meta && prefs.src.some(id => (id === 'quran' && !(prefs.w < prefs.updatedAt)) || qx.some(e => e.entry.id === id)) ? ['quran'] : []), ...prefs.src.filter(id => exams.some(e => e.poem && e.entry.id === id))];
    // a stored range is kept only for a family that has one now, and only when it is a range (from ≤ to)
    prefs.ranges = { ...d, ...Object.fromEntries(Object.entries(prefs.ranges || {}).filter(([f, r]) => d[f] && Array.isArray(r) && r[0] >= 1 && r[1] >= r[0])) };
    cur = await store.get(CUR_KEY);
    // «وِرد اليوم»: continue today's unfinished round; otherwise draw what is due now
    if (DUE && cur && (cur.done || new Date(cur.startedAt).toDateString() !== new Date().toDateString())) cur = null;
    // RND-16: chips that were not in a row became the largest run of them — saved now, so that it is said once
    if (prefs.span?.cut) { delete prefs.span.cut; await savePrefs(); cut = 1; }
    // RND-17: a set in progress whose text cannot be read now is kept — the question says so, with «أعد المحاولة», and can be passed; never dropped
    if (cur && (await prepVerses(cur.set), !cur.set.every(id => QV.test(id) || resolveQ(id)))) cur = null;
    asr = await rc.available(); await aa.init(); audio.on('change', aa.sync);
    bind();
    // the connection is back: the texts of the set in progress are read; a new set is built by itself only where the reader
    // waits for one — none yet, or the one that failed (or came without the Quran) not touched since
    addEventListener('online', () => {
      if (cur?.set.some(id => !resolveQ(id))) reread();
      else if (DUE || busy) return;
      else if (!touched && (off || (cur?.part > 1 && !cur.idx && !revealed && !cur.grades.some(Boolean)))) newSet();
    });
    if (!cur) await newSet(); // RND-06: a set is built automatically on the first visit
    else { resumedNote = !cur.done && (cur.idx > 0 || cur.grades.some(Boolean)); render(true); }
    ui.onRefresh(async () => { const c = await store.get(CUR_KEY); if (c && c.updatedAt > (cur?.updatedAt || 0)) { await prepVerses(c.set); cur = c; render(true); } });
  } catch (e) { console.error(e); main.innerHTML = `<p class="banner warn">${esc(S.loadError)}</p>`; }
})();
