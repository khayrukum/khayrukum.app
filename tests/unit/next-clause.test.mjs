// TST-157 (QZ-23): «أكمل بعد الآية» shows a whole clause. The rule (core/next-prompt.js) over every asked verse of the
// Tanzil text; the word stream and count() re-derive uniqueness independently, as tests/unit/next-prompts.test.mjs does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTanzil, read } from '../lib/tanzil.mjs';
import { clause, refsFor, shownItems, promptRefs, verseQuestion, nextOf, FLOOR, CEIL } from '../../site/assets/js/core/next-prompt.js';

const tz = loadTanzil(), K = read('site/data/quran/next-prompts.json').k, meta = read('site/data/quran/meta.json');
const verse = (s, a) => tz.verses.get(s + ':' + a);
const MARK = /^[\u06D6-\u06ED]+$/u, STOP = /[\u06D6-\u06D8\u06DA]/, NOSTOP = /[\u06D9\u06DB\u06DC]/;
const norm = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06E5\u06E6]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ءؤئ]/g, '');
const wordsOf = t => t.split(' ').filter(w => w && !MARK.test(w));

const stream = [];
for (const v of tz.verses.values()) for (const w of wordsOf(v)) { const x = norm(w); if (x) stream.push(x); }
const text = ' ' + stream.join(' ') + ' ';
const count = ws => { const p = ' ' + ws.join(' ') + ' '; let n = 0, i = -1; while ((i = text.indexOf(p, i + 1)) !== -1) n++; return n; };

/** [words before the verse's word] of the prompt's first ref: { x: its verse, skipped: words of it not shown }. */
const startOf = refs => { const [s, x, sel] = refs[0].split(':'); return { s: +s, x: +x, skipped: sel ? wordsOf(verse(+s, +x)).length - +sel.slice(1) : 0 }; };
/** The marks that stand after the first `n` words of a verse, before the next word. */
function marksAfter(t, n) { let w = 0, out = ''; for (const tok of t.split(' ')) { if (MARK.test(tok)) { if (w === n) out += tok; } else w++; } return out; }

const rows = [];
for (const su of meta.suras) for (let a = 1; a <= su.ayas; a++) {
  const s = su.n, k = K[s][a - 1]; if (!k || (s === 114 && a === su.ayas)) continue;
  const m = clause(verse, s, a, k), refs = refsFor(verse, s, a, m);
  rows.push({ id: s + ':' + a, s, a, k, m, refs, own: wordsOf(verse(s, a)).length, ...{ start: startOf(refs) } });
}
const cut = rows.filter(r => r.start.skipped && !STOP.test(marksAfter(verse(r.s, r.start.x), r.start.skipped)));

test('never fewer words than k, never over the ceiling, and the words shown occur once in the Quran', () => {
  assert.equal(FLOOR, 5); assert.equal(CEIL, 30);
  assert.equal(rows.length, 6206);
  for (const r of rows) {
    assert.ok(r.m >= r.k && r.m <= CEIL, `${r.id}: m=${r.m} k=${r.k}`);
    const ws = r.refs.flatMap(ref => { const [s, x, sel] = ref.split(':'), w = wordsOf(verse(+s, +x)); return sel ? w.slice(sel) : w; }).map(norm).filter(Boolean);
    assert.equal(count(ws), 1, r.id + ' not unique');
  }
});

test('the prompt starts at a verse or after a pause sign; only the ceiling cuts a clause, in 17 verses', () => {
  for (const r of cut) assert.equal(r.m, CEIL, r.id);
  assert.deepEqual(cut.map(r => r.id), ['2:134', '2:136', '2:164', '2:266', '4:23', '4:75', '6:6', '8:41', '9:24', '10:22', '10:71', '23:27', '36:48', '46:26', '59:9', '60:12', '70:32']);
});

test('after a sign: at least FLOOR words, and no later sign of the asked verse leaves enough', () => {
  for (const r of rows) {
    if (r.start.skipped && !cut.includes(r)) assert.ok(r.m >= FLOOR, r.id);
    for (let i = r.own - 1; i > 0; i--) {
      const c = r.own - i;                                    // words left if the prompt started after word i
      if (c >= Math.min(r.m, CEIL)) break;
      assert.ok(!(c >= Math.max(r.k, FLOOR) && STOP.test(marksAfter(verse(r.s, r.a), i))), `${r.id}: a later sign leaves ${c}`);
    }
  }
});

test('no start after «لا», the sakt or the paired dots alone', () => {
  for (const r of rows.filter(r => r.start.skipped && !cut.includes(r))) {
    const m = marksAfter(verse(r.s, r.start.x), r.start.skipped);
    assert.ok(STOP.test(m) || !NOSTOP.test(m), r.id);
  }
  assert.deepEqual(rows.find(r => r.id === '5:3').refs, ['5:3:-11']);
  assert.deepEqual(rows.find(r => r.id === '2:2').refs, ['2:2']);
});

test('the distribution', () => {
  const m = rows.map(r => r.m).sort((x, y) => x - y), at = p => m[Math.floor(p * m.length)];
  assert.deepEqual([m[0], at(0.5), at(0.9), at(0.99), m.at(-1)], [1, 8, 16, 25, 30]);
  const whole = rows.filter(r => r.m === r.own && !r.start.skipped), inside = rows.filter(r => r.m < r.own && !cut.includes(r));
  assert.equal(whole.length, 4018);
  assert.equal(inside.length, 1710);
  assert.equal(rows.filter(r => r.k > r.own).length, 464);
  assert.equal(rows.filter(r => r.m === 3).length, 347);
});

test('the twelve samples', () => {
  const want = {
    '2:187': ['2:187:-7'], '108:1': ['108:1'], '2:6': ['2:6'], '2:282': ['2:282:-6'], '5:3': ['5:3:-11'], '2:2': ['2:2'],
    '3:195': ['3:195:-27'], '2:164': ['2:164:-30'], '2:286': ['2:286:-6'], '1:3': ['1:2', '1:3'], '2:134': ['2:133:-15', '2:134'],
    '70:32': ['70:28:-4', '70:29', '70:30', '70:31', '70:32']
  };
  for (const [id, refs] of Object.entries(want)) assert.deepEqual(rows.find(r => r.id === id).refs, refs, id);
  assert.equal(promptRefs(K, verse, [2, 1]), null);
});

test('the rule holds on its own result; shownItems grows only a tail prompt', () => {
  const items = refs => refs.map((ref, j) => (!j && ref.split(':').length > 2 ? { ref, dots: 'before' } : { ref }));
  for (const r of rows) {
    assert.equal(clause(verse, r.s, r.a, r.m), r.m, r.id);
    const given = promptRefs(K, verse, [r.s, r.a]);
    assert.deepEqual(shownItems(given.map((ref, j) => (j ? { ref } : { ref, dots: 'before' })), verse), items(r.refs), r.id);
  }
  const same = (x, v = verse) => assert.equal(shownItems(x, v), x);
  same([{ ref: '2:135:1-6', dots: 'after' }]);
  same([{ ref: '2:8:-5', dots: 'before' }, { text: 'x' }]);
  same([{ ref: '2:4:-3' }, { ref: '2:6' }]);                  // not consecutive
  same([{ ref: '2:4' }, { ref: '2:5:-3' }]);                  // a part that is not the first
  same([{ ref: '2:8:-5', dots: 'before' }], () => undefined); // the text is not here: the words given
  same([]);
});

test('a verse before that is not here: the k words stay', () => {
  const only = (s, a) => (a === 3 ? verse(s, a) : undefined);
  assert.equal(clause(only, 1, 3, 3), 0);
});

test('promptRefs and verseQuestion return what they did before QZ-23', () => {
  const before = (s, a) => {
    let k = K[s][a - 1]; if (!k) return null;
    const out = [];
    for (let x = a; k > 0 && x >= 1; x--) { const c = wordsOf(verse(s, x)).length; out.unshift(k >= c ? `${s}:${x}` : `${s}:${x}:-${k}`); k -= c; }
    return out;
  };
  for (const su of meta.suras) for (let a = 1; a <= su.ayas; a++) {
    const s = su.n, refs = before(s, a), nx = nextOf(meta, [s, a]), q = verseQuestion(meta, K, verse, [s, a], 'ask');
    assert.deepEqual(promptRefs(K, verse, [s, a]), refs, s + ':' + a);
    assert.deepEqual(q, !nx || !refs ? null : { id: `q/${s}:${a}/next`, type: 'next', src: 'quran', kind: 'quran', sura: s, aya: a, ask: 'ask', prompt: refs.map((ref, j) => (j ? { ref } : { ref, dots: 'before' })), answer: [{ ref: `${nx[0]}:${nx[1]}` }] });
  }
});
