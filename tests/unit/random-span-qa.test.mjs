// QA of RND-13…16 (tester, 2026-12-25): what the acceptance says that TST-125 does not assert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quranPool, pickBalanced, take, spanOf } from '../../site/assets/js/core/random-logic.js';
import { span, ord } from '../../site/assets/js/core/span-logic.js';
import { normalizeExam } from '../../site/assets/js/core/content.js';
import { isGradable } from '../../site/assets/js/core/registry.js';
import { verseQuestion } from '../../site/assets/js/core/next-prompt.js';
import { loadTanzil, read } from '../lib/tanzil.mjs';

const J = f => read('site/data/' + f);
const META = J('quran/meta.json'), K = J('quran/next-prompts.json').k, IDX = J('exams/index.json').exams, RT = J('round-types.json');
const QEX = IDX.filter(e => e.kind === 'quran' && e.status === 'published');
const WRITTEN = QEX.map(e => ({ id: e.id, sura: e.sura, range: e.range, questions: normalizeExam(J('exams/' + e.file), RT, e).questions.filter(q => isGradable(q.type, 'random')) }));
const KEYS = [q => q.poem || '', q => q.rub || q.src, q => (q.rub ? q.type : '')];   // as pages/random.js deals
const mk = (poem, k) => Array.from({ length: k }, (_, i) => ({ id: `${poem}/${i}`, src: poem, poem, type: 'x' }));
// a fixed generator, so a failure repeats
const seeded = s => () => ((s = (s * 48271) % 2147483647) / 2147483647);

test('RND-14 / EX-31: every «أكمل» of the whole mushaf, checked against the Tanzil file itself — the answer is the next verse, the prompt ends its verse and occurs once', () => {
  const tz = loadTanzil(), mark = w => [...w].every(c => c >= '\u06D6' && c <= '\u06ED'), words = t => t.split(' ').filter(w => !mark(w));
  const stream = [], end = new Map(), at = new Map();
  for (let s = 1; s <= 114; s++) for (let a = 1; a <= META.suras[s - 1].ayas; a++) { stream.push(...words(tz.verses.get(s + ':' + a))); end.set(s + ':' + a, stream.length); }
  stream.forEach((w, i) => (at.get(w) || at.set(w, []).get(w)).push(i));
  const verse = (s, a) => tz.verses.get(s + ':' + a); let asked = 0;
  for (const c of quranPool(META, K, span(META, 'sura', 1, 114), []).filter(q => q.type === 'next')) {
    const q = verseQuestion(META, K, verse, [c.sura, c.aya], ''); assert.ok(q, c.id);
    const nx = c.aya < META.suras[c.sura - 1].ayas ? `${c.sura}:${c.aya + 1}` : `${c.sura + 1}:1`;
    assert.equal(q.answer[0].ref, nx, c.id);
    const k = K[c.sura][c.aya - 1], stop = end.get(c.sura + ':' + c.aya), p = stream.slice(stop - k, stop);
    assert.equal((at.get(p[0]) || []).filter(i => p.every((w, j) => stream[i + j] === w)).length, 1, 'the prompt occurs once: ' + c.id);
    asked++;
  }
  assert.equal(asked, 6206);
});

test('RND-16: a reader of the ten chips is never asked a verse he had not chosen — also when the chips chosen are not in a row (الربعان ١–٢ and ١٩–٢٠)', () => {
  const EX = QEX.map(e => ({ id: e.id, range: e.range }));
  for (const chips of [[1, 10], [1, 3], [2, 4], [1, 5]]) {
    const src = chips.map(i => 'baqarah-' + i), sp = spanOf(META, { src, ranges: { quran2: [1, 286] } }, EX), c = span(META, sp.kind, sp.a, sp.b);
    const chosen = v => EX.some(e => src.includes(e.id) && v >= e.range[0] && v <= e.range[1]), extra = [];
    for (let v = 1; v <= 286; v++) { const o = ord(META, 2, v); if (o >= ord(META, ...c.from) && o <= ord(META, ...c.to) && !chosen(v)) extra.push(v); }
    assert.equal(extra.length, 0, `${src.join('+')} → ${JSON.stringify(sp)}: ${extra.length} verses he had not chosen`);
  }
});

test('RND-13: the materials keep an equal share (±1) over a short span that still has enough questions (الربع ٣، صفحة ٥)', () => {
  for (const [kind, k] of [['rub', 3], ['page', 5]]) {
    const pool = quranPool(META, K, span(META, kind, k, k), WRITTEN), rnd = seeded(7);
    for (let i = 0; i < 300; i++) {
      const set = take(pickBalanced([...pool, ...mk('tuhfa', 90), ...mk('jazariyya', 170)], Infinity, rnd, KEYS), 15);
      const c = ['', 'tuhfa', 'jazariyya'].map(m => set.filter(q => (q.poem || '') === m).length);
      assert.ok(Math.max(...c) - Math.min(...c) <= 1, `${kind} ${k}: Quran / Tuhfa / Jazariyya = ${c.join(' / ')}`);
    }
  }
});

test('RND-15: a question made from a verse is not added to a set that already asks that verse, while other verses remain', () => {
  for (const [kind, k] of [['rub', 3], ['page', 5]]) {
    const pool = quranPool(META, K, span(META, kind, k, k), WRITTEN), rnd = seeded(11);
    for (let i = 0; i < 300; i++) {
      const set = take(pickBalanced(pool, Infinity, rnd, KEYS), 10), by = new Map();
      for (const q of set) { const v = q.sura + ':' + q.aya; by.set(v, [...(by.get(v) || []), q]); }
      for (const [v, l] of by) assert.ok(l.length < 2 || l.every(q => q.src !== 'quran'), `${kind} ${k}: ${v} asked as ${l.map(q => q.id).join(' + ')}`);
    }
  }
});
