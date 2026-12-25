// TST-15: grading rules (DATA-41), history aggregates, plan arithmetic, random pool, merge rules (DATA-44).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planGrade } from '../../site/assets/js/core/grading.js';
import { tiles, strengths, needsReview, byType, attemptTally } from '../../site/assets/js/core/stats.js';
import * as P from '../lib/plan-logic.js';   // the first plan page's arithmetic: no page of the site carries it any more
import { buildPool, orderSet, inRange, numberChoices, pickBalanced, quranPool, spanOf, inBaqarah, take } from '../../site/assets/js/core/random-logic.js';
import { span, unit, unitOf, ord } from '../../site/assets/js/core/span-logic.js';
import { normalizeExam } from '../../site/assets/js/core/content.js';
import { isGradable } from '../../site/assets/js/core/registry.js';
import { askable } from '../../site/assets/js/core/srs.js';
import { mergeKv, mergeEvents, planImport, parseBackup } from '../../site/assets/js/core/backup.js';

let k = 0; const id = () => 'e' + (++k);
const base = { qid: 'baqarah-1/next/05', tool: 'exam', src: 'baqarah-1', type: 'next', dev: 'd' };

test('DATA-41: re-grade in the same session updates the event', () => {
  const [e] = planGrade([], { ...base, session: 's1', g: 'ok' }, 1, id);
  const [u] = planGrade([e], { ...base, session: 's1', g: 'bad' }, 2, id);
  assert.equal(u.id, e.id); assert.equal(u.g, 'bad'); assert.equal(u.updatedAt, 2);
});
test('DATA-41: clear in the same session tombstones', () => {
  const [e] = planGrade([], { ...base, session: 's1', g: 'ok' }, 1, id);
  const [c] = planGrade([e], { ...base, session: 's1', g: null }, 2, id);
  assert.equal(c.id, e.id); assert.equal(c.deleted, true);
});
test('DATA-41: clearing a grade from an earlier session leaves history unchanged', () => {
  const [e] = planGrade([], { ...base, session: 's1', g: 'ok' }, 1, id);
  assert.deepEqual(planGrade([e], { ...base, session: 's2', g: null }, 2, id), []);
});
test('DATA-41: re-grade in a new session (also after reset) appends', () => {
  const [e] = planGrade([], { ...base, session: 's1', g: 'ok' }, 1, id);
  const [n] = planGrade([e], { ...base, session: 's2', g: 'mid' }, 2, id);
  assert.notEqual(n.id, e.id);
});

const ev = (qid, g, t, src = 'baqarah-1', type = 'next') => ({ id: id(), qid, g, t, src, type, deleted: false });
test('history aggregates (HIS-03…06)', () => {
  const day = 86400000;
  const list = [ev('a', 'ok', 1), ev('a', 'ok', 2), ev('b', 'bad', 3), ev('b', 'bad', 4 + day), ev('c', 'mid', 5), ev('c', 'ok', 6), ev('d', 'ok', 7, 'tuhfa', 'codes')];
  const t = tiles(list);
  assert.equal(t.n, 7); assert.equal(t.ok, 4); assert.equal(t.mastered, 1); assert.equal(t.days, 2);
  const rv = needsReview(list); assert.deepEqual(rv.map(r => r.qid), ['b']); assert.equal(rv[0].counts.bad, 2);
  const s = strengths([ev('x', 'ok', 1), ev('y', 'ok', 2), ev('z', 'ok', 3), ev('w', 'bad', 4)]);
  assert.equal(s.length, 1); assert.equal(s[0].rate, 0.75);
  const bt = byType(list); assert.equal(bt.get('baqarah-1')[0].type, 'next'); assert.equal(bt.get('tuhfa')[0].n, 1);
  assert.deepEqual(attemptTally({ q1: 'ok', q2: 'ok', q3: 'bad', old: 'ok' }, ['q1', 'q2', 'q3', 'q4']), { ok: 2, mid: 0, bad: 1, graded: 3 });
});
test('HIS-05 sort: last bad first, then #bad, then most recent', () => {
  const l = [ev('m', 'mid', 10), ev('b1', 'bad', 1), ev('b2', 'bad', 2), ev('b2', 'bad', 3)];
  assert.deepEqual(needsReview(l).map(r => r.qid), ['b2', 'b1', 'm']);
});

test('plan arithmetic (PL-03/05/08/09/15)', () => {
  const s = P.freshPlan();
  s.week.reps = [3, 5, 1, 0, 0, 0, 2];
  assert.deepEqual(P.planTotals(s), { x: 9, y: 0 });
  s.week.reps = [9, 9, 9, 9, 9, 9, 9]; assert.equal(P.planTotals(s).x, 20);
  assert.equal(P.tapRep(0, 1), 2); assert.equal(P.tapRep(2, 1), 1);
  assert.deepEqual(P.reviewFor(1, 0), [3, 4, 5]); assert.deepEqual(P.reviewFor(1, 5), [18, 19, 20]); assert.deepEqual(P.reviewFor(10, 0), [1, 2, 3]);
  assert.equal(P.dayDone(s, 0), false);
  P.dayKeys(s, 0).forEach(k => { s.week.checks[k] = true; }); assert.equal(P.dayDone(s, 0), true);
  s.mistakes.push({ id: 'm', text: 'x', deleted: false }); assert.equal(P.dayDone(s, 0), false, 'Saturday mistake task added');
  const n = P.advance({ ...s, pair: 10, done: [10] }, 5);
  assert.equal(n.pair, 1); assert.deepEqual(n.done, [10]); assert.equal(n.history.length, 1); assert.deepEqual(n.week.reps, [0, 0, 0, 0, 0, 0, 0]);
  assert.equal(P.planTotals({ week: { reps: [] }, done: [1, 1, 2] }).y, 4);
  const sat = new Date(2026, 10, 7), sun = new Date(2026, 10, 8);
  const w = P.freshPlan(); assert.equal(P.showSaturdayBanner(w, sat), false);
  w.week.reps[6] = 1; assert.equal(P.showSaturdayBanner(w, sat), true); assert.equal(P.showSaturdayBanner(w, sun), false);
  w.week.satBannerDismissed = P.saturdayKey(sat); assert.equal(P.showSaturdayBanner(w, sat), false);
});

test('random pool (RND-05/06)', () => {
  // the poems' pool (`buildPool`; the Quran's is `quranPool`, TST-125 below)
  const qs = [
    { id: 't/next-bayt/01', type: 'next-bayt', answer: [{ ref: 't:10' }] },
    { id: 't/next-bayt/02', type: 'next-bayt', answer: [{ ref: 't:30' }] },
    { id: 't/chapter/01', type: 'chapter', answer: [{ ref: 't:44' }] },
    { id: 't/quran/01', type: 'chapter', answer: [{ ref: 't:12' }, { ref: '9:5' }] }   // a verse cited by a poem's question is not limited
  ];
  const p = buildPool([{ id: 't', kind: 'tuhfa', range: [1, 43], questions: qs }], { tuhfa: [1, 20] }, () => 0.3);
  assert.deepEqual(p.questions.map(q => q.id), ['t/next-bayt/01', 't/quran/01']);
  assert.equal(p.generated.length, 12); assert.ok(p.generated.every(g => g.number >= 1 && g.number <= 20 && g.id === `t/${g.type}/${g.number}` && g.answer[0].ref === 't:' + g.number));
  assert.deepEqual([...new Set(p.generated.map(g => g.type))], ['random-number', 'which-number']);
  // «ما رقمها؟»: four distinct choices in order, the right one among them, all inside the range, stable for a seed
  for (const [num, lo, hi] of [[1, 1, 43], [43, 1, 43], [20, 1, 43], [3, 1, 4], [60, 44, 74]]) {
    const c = numberChoices(num, lo, hi, 'seed' + num);
    assert.equal(new Set(c).size, 4); assert.ok(c.includes(num)); assert.ok(c.every(x => x >= lo && x <= hi)); assert.deepEqual(c, [...c].sort((x, y) => x - y));
    assert.deepEqual(c, numberChoices(num, lo, hi, 'seed' + num));
  }
  assert.equal(buildPool([{ id: 't', kind: 'tuhfa', range: [1, 43], questions: [] }], { tuhfa: [1, 3] }).generated.filter(g => g.type === 'which-number').length, 0, 'no multiple choice with fewer than four numbers');
  assert.equal(inRange({ answer: [{ chain: [{ ref: 't:5' }, { ref: 't:21' }] }] }, { tuhfa: [1, 20] }), false);
  assert.equal(inRange({ answer: [{ chain: [{ ref: 't:5' }, { ref: 't:21' }] }] }, {}), true, 'a poem without a range is not limited (RND-12)');
  assert.equal(inRange({ answer: [] }, { tuhfa: [1, 20] }), false);
  // the Quran, by the functions the page uses: a written question is in by its own verse, and only inside the span
  {
    const W = [{ id: 'b', sura: 2, range: [1, 43], questions: [{ id: 'b/pages/01', type: 'pages', answer: [{ ref: '2:10' }] }, { id: 'b/pages/02', type: 'pages', answer: [{ ref: '2:30' }] }, { id: 'b/chain/01', type: 'chain', answer: [{ chain: [{ ref: '2:5:1-1' }, { ref: '2:21:1-1' }] }] }, { id: 'b/next/01', type: 'next', answer: [{ ref: '2:7' }] }] }];
    const M = JSON.parse(fs.readFileSync(new URL('../../site/data/quran/meta.json', import.meta.url), 'utf8'));
    const q = quranPool(M, {}, { from: [2, 1], to: [2, 20] }, W);
    assert.deepEqual(q.filter(x => x.src === 'b').map(x => x.id), ['b/pages/01', 'b/chain/01'], 'by the first verse of the answer; a written «أكمل» is not drawn');
    assert.ok(q.filter(x => x.src === 'quran').every(x => x.sura === 2 && x.aya >= 1 && x.aya <= 20 && x.id === `q/2:${x.aya}/${x.type}`));
    assert.equal(q.filter(x => x.type === 'random-number').length, 20); assert.equal(q.filter(x => x.type === 'which-number').length, 20);
  }
  const o = orderSet([{ src: 'a', type: 'x' }, { src: 'a', type: 'x' }, { src: 'a', type: 'y' }]);
  assert.notDeepEqual([o[0].type, o[1].type], ['x', 'x']);
});

test('merge rules (DATA-44): events, kv, mistake tombstones, done union; idempotent import', () => {
  const local = [{ id: '1', t: 1, updatedAt: 1, g: 'ok', qid: 'q' }];
  const inc = [{ id: '1', t: 1, updatedAt: 5, g: 'bad', qid: 'q' }, { id: '2', t: 2, updatedAt: 2, g: 'ok', qid: 'q' }];
  assert.deepEqual(mergeEvents(local, inc).map(e => e.id), ['1', '2']);
  assert.deepEqual(mergeEvents(inc, inc), []);
  const a = { pair: 2, done: [1], mistakes: [{ id: 'm1', text: 'a', deleted: true, updatedAt: 9 }], history: [], updatedAt: 1 };
  const b = { pair: 3, done: [2], mistakes: [{ id: 'm1', text: 'a', deleted: false, updatedAt: 3 }, { id: 'm2', text: 'b', deleted: false, updatedAt: 4 }], history: [], updatedAt: 2 };
  const m = mergeKv('plan:baqarah', a, b);
  assert.equal(m.pair, 3); assert.deepEqual(m.done, [1, 2]);
  assert.equal(m.mistakes.find(x => x.id === 'm1').deleted, true, 'deleted mistakes do not come back');
  assert.equal(mergeKv('exam:x', { updatedAt: 5, v: 1 }, { updatedAt: 3, v: 2 }).v, 1);
  const data = { format: 'khayrukum-backup', schema: 1, exportedAt: 1, kv: { 'exam:baqarah-1': { updatedAt: 3, grades: {} } }, events: inc };
  const p1 = planImport({}, [], data); assert.equal(p1.added, 2); assert.equal(p1.updatedExams, 1);
  const p2 = planImport({ 'exam:baqarah-1': data.kv['exam:baqarah-1'] }, inc, data); assert.equal(p2.added, 0); assert.equal(p2.events.length, 0);
  assert.equal(parseBackup(JSON.stringify(data)).ok, true);
  assert.equal(parseBackup('{"format":"x"}').ok, false);
  assert.equal(parseBackup(JSON.stringify({ ...data, kv: { evil: 1 } })).ok, false);
});

test('SET-04 (review 2026-12-23): the settings kept as bare values go out in a backup and come back in', () => {
  const kv = { 'ui:hold': 'silent1', 'ui:swipeHint': 1, 'ui:tail': 0.15, 'ui:reciter': 'ahmad-mahdi', 'range:prefs': { rate: 1, t: 'ص ٢ ← ص ٣' } };   // VIS-04: the name of the range chosen
  // as makeBackup writes it (JSON), then read as the import reads it
  const text = JSON.stringify({ format: 'khayrukum-backup', schema: 1, exportedAt: 1, appVersion: '', device: null, kv, events: [] });
  const r = parseBackup(text); assert.deepEqual(r.errors, []); assert.equal(r.ok, true);
  const plan = planImport({}, [], r.data);
  assert.deepEqual(plan.kv, kv, 'all four written back as they were');
  assert.deepEqual(planImport(kv, [], r.data).kv, {}, 'imported twice: nothing changes (DATA-61)');
  // a damaged value is still refused
  for (const [k, v] of [['ui:hold', 'loud'], ['ui:tail', 5], ['ui:swipeHint', 'x'], ['ui:reciter', { id: 1 }], ['ui:mushaf', 1], ['range:prefs', { t: 5 }]]) assert.equal(parseBackup(JSON.stringify({ ...JSON.parse(text), kv: { [k]: v } })).ok, false, k);
});

test('SET-04 (review 2026-12-23): «اختبار أي مدى» (quiz, quiz:g) and one rub\' of an exam (exam:<id>:r<n>) go out and come back in (stage:prefs too)', () => {
  // as the pages save them: the quiz's span, decks, spans left and open folds (QZ-20); a verse's grade; a rub' of an exam (EX-40)
  const kv = {
    'stage:prefs': { memo: true, taf: false, updatedAt: 5 },
    quiz: { updatedAt: 9, kind: 'rub', a: 9, b: 10, round: 'summary', decks: { next: { of: 'rub9-10', ids: [2, 0, 1], at: 0, open: {} } }, stage: 1, all: false, recent: [{ kind: 'sura', a: 78, b: 78, round: 'next', t: 'أكمل', decks: {} }], fold: { 's2': 1, '2:142': 1 } },
    'quiz:g': { '2:142': 'ok', '78:3': 'bad' },
    'exam:baqarah-5:r2': { round: 'summary', grades: { 'b5-q1': 'mid' }, open: {}, rand: null, fold: { outline0: 1 }, updatedAt: 7 }
  };
  const text = JSON.stringify({ format: 'khayrukum-backup', schema: 1, exportedAt: 1, appVersion: '', device: null, kv, events: [] });
  const r = parseBackup(text); assert.deepEqual(r.errors, []); assert.equal(r.ok, true);
  assert.deepEqual(planImport({}, [], r.data).kv, kv, 'all three written back as they were');
  assert.deepEqual(planImport(kv, [], r.data).kv, {}, 'imported twice: nothing changes (DATA-61)');
  // the verses graded on either device are kept; this device's own grade of a verse wins
  assert.deepEqual(mergeKv('quiz:g', { '2:142': 'bad', '1:1': 'ok' }, kv['quiz:g']), { '2:142': 'bad', '78:3': 'bad', '1:1': 'ok' });
  // the quiz is stamped: the newer one wins, either way (reviewer 2026-12-23: it had no stamp, so the local one always stayed)
  assert.equal(mergeKv('quiz', { updatedAt: 3, a: 1 }, kv.quiz), kv.quiz, 'the backup is newer');
  assert.deepEqual(mergeKv('quiz', { updatedAt: 99, a: 1 }, kv.quiz), { updatedAt: 99, a: 1 }, 'this device is newer');
  assert.equal(mergeKv('quiz', { a: 1 }, kv.quiz), kv.quiz, 'a state saved before the stamp gives way to a stamped one');
  // what is this device's only is skipped, not refused (a backup made before the rule), and not imported
  const old = parseBackup(JSON.stringify({ ...JSON.parse(text), kv: { ...kv, 'admin:review': { x: 1 }, 'admin:open': {}, 'diag:log': ['a'] } }));
  assert.deepEqual(old.errors, []); assert.deepEqual(Object.keys(planImport({}, [], old.data).kv).sort(), Object.keys(kv).sort());
  for (const [k, v] of [['stage:prefs', { memo: 'yes' }], ['stage:prefs', 1], ['quiz', { kind: 'line' }], ['quiz', { fold: { s2: true } }], ['quiz', []], ['quiz:g', { '2:142': 'great' }], ['quiz:g', { x: 'ok' }], ['exam:baqarah-5:r2', { fold: [] }], ['exam:baqarah-5:rx', {}], ['quiz:h', {}]])
    assert.equal(parseBackup(JSON.stringify({ ...JSON.parse(text), kv: { [k]: v } })).ok, false, k + ' ' + JSON.stringify(v));
});

test('SET-04, RNG-46: a backup from before «نص المدى» was removed (range:prefs.text) still comes in; the page drops the key when it loads', () => {
  const kv = { 'range:prefs': { m: 'minshawi', sel: {}, recent: [], loop: true, rate: 1, tune: {}, pos: null, text: true, echo: '1.5' } };
  const r = parseBackup(JSON.stringify({ format: 'khayrukum-backup', schema: 1, exportedAt: 1, appVersion: '', device: null, kv, events: [] }));
  assert.deepEqual(r.errors, []); assert.equal(r.ok, true); assert.deepEqual(planImport({}, [], r.data).kv, kv);
  assert.equal(parseBackup(JSON.stringify({ format: 'khayrukum-backup', schema: 1, exportedAt: 1, kv: { 'range:prefs': { text: 'yes' } }, events: [] })).ok, false, 'a damaged one is still refused');
  const page = fs.readFileSync(new URL('../../site/assets/js/pages/range.js', import.meta.url), 'utf8');
  assert.match(page, /delete prefs\.text;/);
});

test('random exam: every source gets an equal share', () => {
  const mk = (src, k) => Array.from({ length: k }, (_, i) => ({ id: `${src}/${i}`, src, type: 'x' }));
  const count = l => l.reduce((m, q) => (m[q.src] = (m[q.src] || 0) + 1, m), {});
  assert.deepEqual(count(pickBalanced([...mk('b1', 30), ...mk('b2', 25), ...mk('t', 90)], 15)), { b1: 5, b2: 5, t: 5 });
  const short = count(pickBalanced([...mk('b1', 2), ...mk('t', 90)], 10)); assert.deepEqual(short, { b1: 2, t: 8 }, 'a short source gives its share away');
  assert.equal(pickBalanced(mk('t', 3), 10).length, 3);
  const ids = pickBalanced([...mk('b1', 30), ...mk('t', 90)], 25).map(q => q.id); assert.equal(new Set(ids).size, 25, 'no duplicates');
});

test('first letters: one letter per word, pause marks kept, diacritics dropped', async () => {
  const { letterTokens, firstLetter } = await import('../../site/assets/js/core/refs.js');
  assert.equal(firstLetter('ٱلْحَمْدُ'), 'ٱ'); assert.equal(firstLetter('ءَامَنُوا۟'), 'ء'); assert.equal(firstLetter('وَإِذَا'), 'و');
  const t = letterTokens('ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى', 'q');
  assert.deepEqual(t.map(x => x.letter), ['ذ', 'ٱ', 'ل', 'ر', 'ۛ', 'ف', 'ۛ', 'ه']);
  assert.deepEqual(t.filter(x => x.mark).length, 2);
});

test('order windows cover the range with four verses each; the shown order is never already sorted', async () => {
  const { windows, shownOrder } = await import('../../site/assets/js/types/order-verses.js');
  assert.deepEqual(windows(1, 43), [1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 40]);
  assert.deepEqual(windows(75, 105), [75, 79, 83, 87, 91, 95, 99, 102]);
  for (const s of [1, 40, 75, 102]) for (const seed of ['a', 'b', 'c']) { const o = shownOrder(s, seed); assert.deepEqual([...o].sort((x, y) => x - y), [s, s + 1, s + 2, s + 3]); assert.notDeepEqual(o, [s, s + 1, s + 2, s + 3]); assert.deepEqual(o, shownOrder(s, seed)); }
});

test('RND-13: an equal share for every family first (the Quran, each poem), then for every source inside it', () => {
  const mk = (src, k) => Array.from({ length: k }, (_, i) => ({ id: `${src}/${i}`, src }));
  const fam = q => (q.src.startsWith('b') ? 'quran2' : q.src), famCount = l => l.reduce((m, q) => (m[fam(q)] = (m[fam(q)] || 0) + 1, m), {});
  const ten = Array.from({ length: 10 }, (_, i) => mk('b' + i, 30)).flat();
  for (let k = 0; k < 20; k++) {
    const got = pickBalanced([...ten, ...mk('tuhfa', 90), ...mk('jazariyya', 170)], 15, Math.random, [fam, q => q.src]);
    assert.deepEqual(famCount(got), { quran2: 5, tuhfa: 5, jazariyya: 5 });
    const per = got.filter(q => fam(q) === 'quran2').reduce((m, q) => (m[q.src] = (m[q.src] || 0) + 1, m), {});
    assert.ok(Object.values(per).every(v => v === 1), 'five different exams of Al-Baqarah');
    assert.equal(new Set(got.map(q => q.id)).size, 15);
  }
  assert.deepEqual(famCount(pickBalanced([...ten, ...mk('tuhfa', 2)], 10, Math.random, [fam, q => q.src])), { quran2: 8, tuhfa: 2 }, 'a short family gives its share away');
  assert.deepEqual(famCount(pickBalanced([...ten, ...mk('tuhfa', 90), ...mk('jazariyya', 170)], 10, Math.random, [fam, q => q.src])).jazariyya >= 3, true);
});

// ---- TST-125: the random exam over any span of the mushaf (RND-14, RND-15, RND-16; plan 2026-12-25) ----
const J = f => JSON.parse(fs.readFileSync(new URL('../../site/data/' + f, import.meta.url), 'utf8'));
const META = J('quran/meta.json'), KK = J('quran/next-prompts.json').k, IDX = J('exams/index.json').exams, RT = J('round-types.json');
const QEX = IDX.filter(e => e.kind === 'quran' && e.status === 'published').map(e => ({ e, ex: normalizeExam(J('exams/' + e.file), RT, e) }));
const WRITTEN = QEX.map(({ e, ex }) => ({ id: e.id, sura: e.sura, range: e.range, questions: ex.questions.filter(q => isGradable(q.type, 'random')) }));
const KEYS = [q => (q.rub ? 'quran' : q.src), q => q.rub || q.src, q => (q.rub ? q.type : '')];
const types = l => [...new Set(l.map(q => q.type))].sort();

test('TST-125 / RND-14, RND-15: a span without written questions gives the three generated kinds of its own verses, ids made from the verse alone', () => {
  const c = span(META, 'sura', 78, 78), p = quranPool(META, KK, c, WRITTEN);
  assert.deepEqual(types(p), ['next', 'random-number', 'which-number']);
  for (const q of p) { assert.equal(q.src, 'quran'); assert.equal(q.sura, 78); assert.equal(q.id, `q/78:${q.aya}/${q.type}`); assert.equal(q.rub, unitOf(META, 'rub', 78, q.aya)); assert.ok(askable(q.id, KK), q.id); }
  assert.equal(p.filter(q => q.type === 'random-number').length, 40); assert.equal(p.filter(q => q.type === 'which-number').length, 40);
  assert.equal(p.filter(q => q.type === 'next').length, KK[78].filter(Boolean).length);
  assert.deepEqual(quranPool(META, KK, c, WRITTEN).map(q => q.id), p.map(q => q.id), 'the same span, the same ids');
  // a verse whose end never occurs once (K = 0) has no «أكمل بعد الآية», in any sura
  const all = quranPool(META, KK, span(META, 'sura', 1, 114), []), next = new Set(all.filter(q => q.type === 'next').map(q => q.id));
  let zero = 0; for (let s = 1; s <= 114; s++) KK[s].forEach((k, i) => { if (!k) { zero++; assert.ok(!next.has(`q/${s}:${i + 1}/next`)); } });
  assert.equal(zero, 30, '29 verses, and the last of the mushaf');
  // the last verse of a sura is asked (its answer is the first of the next sura); the last of the mushaf is not
  assert.ok(next.has('q/78:40/next') && next.has('q/113:5/next')); assert.ok(!next.has('q/114:6/next'));
  assert.equal(new Set(all.map(q => q.id)).size, all.length, 'no id twice');
});

test('TST-125 / RND-14: Al-Baqarah — every written question of the ten exams once, by its own id; «أكمل» and the numbers are the generated ones of the verse', () => {
  const p = quranPool(META, KK, span(META, 'sura', 2, 2), WRITTEN), w = p.filter(q => q.src !== 'quran');
  const want = WRITTEN.flatMap(e => e.questions.filter(q => q.type !== 'next').map(q => q.id));
  assert.equal(want.length, 253); assert.deepEqual(w.map(q => q.id).sort(), want.sort());
  assert.ok(!p.some(q => /^baqarah-\d+\/(next|random-number|which-number)\//.test(q.id)), 'no exam-made «أكمل» or number id is made any more');
  assert.deepEqual(types(w), ['chain', 'lookalikes', 'mid-verse', 'pages', 'repeated-word', 'topic-end']);
  for (const q of w) { const e = WRITTEN.find(x => x.id === q.src); assert.equal(q.sura, 2); assert.ok(q.aya >= e.range[0] && q.aya <= e.range[1], q.id); assert.equal(q.rub, unitOf(META, 'rub', 2, q.aya)); }
  // a look-alike answered by a verse of another sura is in by its own verse: the span of that other sura does not hold it
  const far = WRITTEN.flatMap(e => e.questions).filter(q => q.type === 'lookalikes' && JSON.stringify(q.answer).match(/"(?!2:)\d+:\d+/));
  assert.ok(far.length >= 10, 'look-alikes that cite another sura: ' + far.length);
  for (const q of far) assert.ok(w.some(x => x.id === q.id), q.id);
  assert.equal(quranPool(META, KK, span(META, 'sura', 7, 7), WRITTEN).filter(q => q.src !== 'quran').length, 0);
  // a part of the sura: only the written questions of its verses (rub' 2 = 2:26–43)
  const r2 = quranPool(META, KK, span(META, 'rub', 2, 2), WRITTEN);
  assert.ok(r2.every(q => q.sura === 2 && q.aya >= 26 && q.aya <= 43)); assert.ok(r2.some(q => q.src === 'baqarah-1')); assert.ok(!r2.some(q => q.src === 'baqarah-2'));
});

test('TST-125 / RND-15: a sura of three verses has no «ما رقمها؟»', () => {
  for (const s of [103, 108, 110]) { const p = quranPool(META, KK, span(META, 'sura', s, s), []); assert.deepEqual(types(p).filter(t => t !== 'next'), ['random-number'], 'sura ' + s); }
  assert.ok(quranPool(META, KK, span(META, 'sura', 112, 112), []).some(q => q.type === 'which-number'));
});

test('TST-125 / RND-13, RND-15: the whole mushaf with two poems — 5 / 5 / 5, the Quran\'s five from five rub\'s; a verse is asked once while others remain; the pool is counted fast', () => {
  const t0 = performance.now(), all = quranPool(META, KK, span(META, 'sura', 1, 114), WRITTEN), ms = performance.now() - t0;
  assert.ok(ms < 50, `whole-mushaf pool in ${ms.toFixed(1)} ms`);
  // «رقم عشوائي» of every verse; «ما رقمها؟» of every verse but the nine of العصر، الكوثر، النصر; «أكمل» of every verse that has an end
  // of its own (all but 29) and a verse after it (all but 114:6); the 253 written questions
  assert.equal(all.length, 6236 + (6236 - 9) + (6236 - 30) + 253);
  const mk = (src, k) => Array.from({ length: k }, (_, i) => ({ id: `${src}/${i}`, src, type: 'x' }));
  for (let k = 0; k < 10; k++) {
    const set = take(pickBalanced([...all, ...mk('tuhfa', 90), ...mk('jazariyya', 170)], Infinity, Math.random, KEYS), 15);
    const fam = set.reduce((m, q) => { const f = KEYS[0](q); m[f] = (m[f] || 0) + 1; return m; }, {});
    assert.deepEqual(fam, { quran: 5, tuhfa: 5, jazariyya: 5 });
    assert.equal(new Set(set.filter(q => q.rub).map(q => q.rub)).size, 5, 'five rub\'s');
    assert.equal(new Set(set.map(q => q.id)).size, 15);
  }
  // one short sura: three kinds of the same verses — no verse twice while another verse is left
  const ikhlas = quranPool(META, KK, span(META, 'sura', 112, 112), []);
  for (let k = 0; k < 20; k++) { const set = take(pickBalanced(ikhlas, Infinity, Math.random, KEYS), 4); assert.equal(new Set(set.map(q => q.aya)).size, 4); }
  // fewer verses than questions asked for: a shorter set, never a verse twice by a question made from it (RND-15, fix round 2026-12-25)
  const more = take(pickBalanced(ikhlas, Infinity, Math.random, KEYS), 10); assert.equal(more.length, 4); assert.equal(new Set(more.map(q => q.aya)).size, 4);
  // page 5 (2:25–29) has six written questions on three of its verses: those may meet once nothing else is left; a made one never joins them
  { const p5 = take(pickBalanced(quranPool(META, KK, span(META, 'page', 5, 5), WRITTEN), Infinity, Math.random, KEYS), 10); assert.equal(p5.length, 8); assert.equal(p5.filter(q => q.src !== 'quran').length, 6); assert.deepEqual(p5.filter(q => q.src === 'quran').map(q => q.aya).sort(), [27, 28]); assert.equal(new Set(p5.slice(0, 5).map(q => q.aya)).size, 5, 'the five verses first'); }
  // inside a rub' the kinds share equally: Al-Baqarah's first rub's keep about two written questions in three
  const baq = quranPool(META, KK, span(META, 'rub', 2, 2), WRITTEN); let wr = 0, tot = 0;
  for (let k = 0; k < 40; k++) for (const q of take(pickBalanced(baq, Infinity, Math.random, KEYS), 9)) { tot++; if (q.src !== 'quran') wr++; }
  assert.ok(wr / tot > 0.5 && wr / tot < 0.8, 'written share ' + (wr / tot).toFixed(2));
  // RND-17: what cannot be read is passed over, the next of the deal takes its place
  const j30 = quranPool(META, KK, span(META, 'juz', 30, 30), []), got = take(pickBalanced(j30, Infinity, Math.random, KEYS), 15, q => q.sura !== 78 && q.sura !== 79);
  assert.equal(got.length, 15); assert.ok(got.every(q => q.sura > 79));
});

test('TST-125 / RND-16: the span of a reader of the ten chips — nothing he had not chosen comes in', () => {
  const EX = IDX.filter(e => e.kind === 'quran').map(e => ({ id: e.id, range: e.range })), ids = EX.map(e => e.id);
  const inside = (sp, lo, hi) => { const c = span(META, sp.kind, sp.a, sp.b); return ord(META, ...c.from) >= ord(META, 2, lo) && ord(META, ...c.to) <= ord(META, 2, hi); };
  assert.deepEqual(spanOf(META, {}, EX), { kind: 'sura', a: 2, b: 2 }, 'nothing saved: Al-Baqarah');
  assert.deepEqual(spanOf(META, { src: ids, ranges: { quran2: [1, 286] } }, EX), { kind: 'sura', a: 2, b: 2 });
  assert.deepEqual(spanOf(META, { src: ['tuhfa'], ranges: { quran2: [5, 9] } }, EX), { kind: 'sura', a: 2, b: 2 }, 'the Quran not chosen: the default waits under the chip');
  // rub's that are exactly the range
  assert.deepEqual(spanOf(META, { src: ids, ranges: { quran2: [26, 74] } }, EX), { kind: 'rub', a: 2, b: 4 });
  assert.deepEqual(spanOf(META, { src: ids, ranges: { quran2: [142, 252] } }, EX), { kind: 'rub', a: 9, b: 16 });
  // exams 1–2 chosen (2:1–74): rub' 1 would bring Al-Fatiha in, so the pages inside it — 2…10, 2:1–69
  for (const prefs of [{ src: ['baqarah-1', 'baqarah-2'], ranges: { quran2: [1, 74] } }, { src: ['baqarah-1', 'baqarah-2'], ranges: { quran2: [1, 286] } }, { src: ['baqarah-1', 'baqarah-2'] }]) {
    const sp = spanOf(META, prefs, EX); assert.deepEqual(sp, { kind: 'page', a: 2, b: 10 }); assert.deepEqual(span(META, 'page', 2, 10), { from: [2, 1], to: [2, 69] }); assert.ok(inside(sp, 1, 74));
  }
  // the end of the sura: rub' 20 would bring Al 'Imran 1–14 in
  { const sp = spanOf(META, { src: ids, ranges: { quran2: [272, 286] } }, EX); assert.ok(inside(sp, 272, 286)); assert.equal(span(META, sp.kind, sp.a, sp.b).to[0], 2); }
  // every range a reader could have saved: inside it, or — smaller than a page — the page(s) that hold it
  for (let lo = 1; lo <= 286; lo += 7) for (let hi = lo; hi <= 286; hi += 5) {
    const sp = spanOf(META, { src: ids, ranges: { quran2: [lo, hi] } }, EX), c = span(META, sp.kind, sp.a, sp.b);
    if (lo === 1 && hi === 286) continue;
    assert.ok(unit(META, sp.kind, sp.a) && sp.a <= sp.b);
    if (!inside(sp, lo, hi)) { assert.equal(sp.kind, 'page'); assert.ok(sp.b - sp.a <= 1 || ord(META, ...c.to) - ord(META, ...c.from) < 40, `${lo}-${hi} → ${JSON.stringify(sp)}`); assert.ok(ord(META, ...c.from) <= ord(META, 2, lo) && ord(META, ...c.to) >= ord(META, 2, hi)); assert.equal(c.from[0], 2); }
  }
  // chips that were not in a row (fix round, reviewer B1): the largest run of exams in a row, the first on a tie, cut to the
  // saved range — never the hull, never a verse of an exam he had left out; `cut` says other runs were dropped
  const of = (chips, quran2) => spanOf(META, { src: chips.map(i => 'baqarah-' + i), ...(quran2 ? { ranges: { quran2 } } : {}) }, EX);
  assert.deepEqual(of([1, 10]), { kind: 'page', a: 2, b: 6, cut: 1 }); assert.deepEqual(span(META, 'page', 2, 6), { from: [2, 1], to: [2, 37] });   // exam 1 (43 verses) before exam 10 (15)
  assert.deepEqual(of([2, 4]), { kind: 'rub', a: 7, b: 8, cut: 1 }); assert.deepEqual(span(META, 'rub', 7, 8), { from: [2, 106], to: [2, 141] });   // exam 4 (36) before exam 2 (31)
  assert.deepEqual(of([1, 5]), { kind: 'page', a: 2, b: 6, cut: 1 });
  { const sp = of([1, 3, 4, 5, 6, 7, 8, 9, 10]); assert.equal(sp.cut, 1); assert.ok(inside(sp, 75, 286), 'all but exam 2: the run 3–10'); assert.deepEqual(span(META, sp.kind, sp.a, sp.b), { from: [2, 77], to: [2, 286] }); }
  assert.deepEqual(of([1, 2, 5]), { kind: 'page', a: 2, b: 10, cut: 1 }, 'exams in a row are one run');
  assert.deepEqual(of([1, 10], [1, 30]), { kind: 'page', a: 2, b: 5 }, 'the saved range left one run: nothing was dropped');
  { const sp = of([1, 2, 3, 5], [50, 286]); assert.equal(sp.cut, 1); assert.ok(inside(sp, 50, 105)); }
  assert.equal(of([3, 4, 5]).cut, undefined); assert.ok(inside(of([3, 4, 5]), 75, 176));
  // a saved span wins; a damaged one falls back
  assert.deepEqual(spanOf(META, { span: { kind: 'juz', a: 30, b: 30, x: 1 }, src: ids, ranges: { quran2: [1, 20] } }, EX), { kind: 'juz', a: 30, b: 30 });
  for (const bad of [{ kind: 'x', a: 1, b: 1 }, { kind: 'juz', a: 31, b: 31 }, { kind: 'page', a: 9, b: 3 }, { kind: 'sura', a: '2', b: 2 }, 7]) assert.deepEqual(spanOf(META, { span: bad, src: ids }, EX), { kind: 'sura', a: 2, b: 2 });
  // what an older build reads back: the part of the span inside Al-Baqarah
  assert.deepEqual(inBaqarah(META, span(META, 'sura', 2, 2)), [1, 286]); assert.deepEqual(inBaqarah(META, span(META, 'rub', 1, 1)), [1, 25]);
  assert.deepEqual(inBaqarah(META, span(META, 'rub', 20, 21)), [283, 286]); assert.deepEqual(inBaqarah(META, span(META, 'juz', 1, 30)), [1, 286]);
  assert.equal(inBaqarah(META, span(META, 'sura', 1, 1)), null); assert.equal(inBaqarah(META, span(META, 'juz', 30, 30)), null);
});

test('TST-125 / QZ-17: the review can ask «رقم عشوائي» of a verse; «رتّب الآيات» and «خريطة الصفحة» still not', () => {
  assert.ok(askable('q/4:36/random-number', KK)); assert.ok(askable('q/4:36/which-number', KK)); assert.ok(askable('q/4:36/next', KK));
  assert.ok(!askable('q/4:36/order-verses', KK)); assert.ok(!askable('q/4:36/page-map', KK)); assert.ok(!askable('q/2:1/next', KK), 'a verse never asked');
  assert.ok(askable('baqarah-1/random-number/12', KK)); assert.ok(askable('baqarah-1/next/03', KK));
});

test('RND-16: chosen exams that do not meet the saved range — the saved range is kept (never the whole sura), and the reader is told', async () => {
  const { spanOf } = await import('../../site/assets/js/core/random-logic.js');
  const meta = JSON.parse(fs.readFileSync(new URL('../../site/data/quran/meta.json', import.meta.url), 'utf8'));
  const exams = JSON.parse(fs.readFileSync(new URL('../../site/data/exams/index.json', import.meta.url), 'utf8')).exams.filter(e => /^baqarah-/.test(e.id)).map(e => ({ id: e.id, range: e.range }));
  const got = spanOf(meta, { src: [exams[1].id, exams[3].id], ranges: { quran2: [20, 30] } }, exams);
  assert.ok(got.cut, 'told'); assert.notDeepEqual([got.kind, got.a, got.b], ['sura', 2, 2]);
  assert.deepEqual(spanOf(meta, { src: [], ranges: { quran2: [20, 30] } }, exams), { kind: 'sura', a: 2, b: 2 }, 'the Quran not chosen: the default, nothing said');
});
