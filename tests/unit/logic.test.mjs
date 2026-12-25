// TST-15: grading rules (DATA-41), history aggregates, plan arithmetic, random pool, merge rules (DATA-44).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planGrade } from '../../site/assets/js/core/grading.js';
import { tiles, strengths, needsReview, byType, attemptTally } from '../../site/assets/js/core/stats.js';
import * as P from '../../site/assets/js/core/plan-logic.js';
import { buildPool, orderSet, inRange, numberChoices, pickBalanced } from '../../site/assets/js/core/random-logic.js';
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
  const qs = [
    { id: 'b/next/01', type: 'next', answer: [{ ref: '2:10' }] },
    { id: 'b/next/02', type: 'next', answer: [{ ref: '2:30' }] },
    { id: 'b/pages/01', type: 'pages', answer: [{ ref: '2:44' }] }
  ];
  const p = buildPool([{ id: 'b', kind: 'quran', range: [1, 43], questions: qs }], { quran2: [1, 20], tuhfa: [1, 61] }, () => 0.3);
  assert.deepEqual(p.questions.map(q => q.id), ['b/next/01']);
  assert.equal(p.generated.length, 12); assert.ok(p.generated.every(g => g.number >= 1 && g.number <= 20 && g.id === `b/${g.type}/${g.number}`));
  assert.deepEqual([...new Set(p.generated.map(g => g.type))], ['random-number', 'which-number']);
  // «ما رقمها؟»: four distinct choices in order, the right one among them, all inside the range, stable for a seed
  for (const [num, lo, hi] of [[1, 1, 43], [43, 1, 43], [20, 1, 43], [3, 1, 4], [60, 44, 74]]) {
    const c = numberChoices(num, lo, hi, 'seed' + num);
    assert.equal(new Set(c).size, 4); assert.ok(c.includes(num)); assert.ok(c.every(x => x >= lo && x <= hi)); assert.deepEqual(c, [...c].sort((x, y) => x - y));
    assert.deepEqual(c, numberChoices(num, lo, hi, 'seed' + num));
  }
  assert.equal(buildPool([{ id: 'b', kind: 'quran', range: [1, 43], questions: [] }], { quran2: [1, 3], tuhfa: [1, 61] }).generated.filter(g => g.type === 'which-number').length, 0, 'no multiple choice with fewer than four numbers');
  assert.equal(inRange({ answer: [{ chain: [{ ref: '2:5:1-1' }, { ref: '2:21:1-1' }] }] }, { quran2: [1, 20] }), false);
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
    const got = pickBalanced([...ten, ...mk('tuhfa', 90), ...mk('jazariyya', 170)], 15, Math.random, fam);
    assert.deepEqual(famCount(got), { quran2: 5, tuhfa: 5, jazariyya: 5 });
    const per = got.filter(q => fam(q) === 'quran2').reduce((m, q) => (m[q.src] = (m[q.src] || 0) + 1, m), {});
    assert.ok(Object.values(per).every(v => v === 1), 'five different exams of Al-Baqarah');
    assert.equal(new Set(got.map(q => q.id)).size, 15);
  }
  assert.deepEqual(famCount(pickBalanced([...ten, ...mk('tuhfa', 2)], 10, Math.random, fam)), { quran2: 8, tuhfa: 2 }, 'a short family gives its share away');
  assert.deepEqual(famCount(pickBalanced([...ten, ...mk('tuhfa', 90), ...mk('jazariyya', 170)], 10, Math.random, fam)).jazariyya >= 3, true);
});
