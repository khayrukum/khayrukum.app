import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { loadTanzil, ROOT } from '../lib/tanzil.mjs';
import { makeIndex, locate, session, verses, gradeOf, GAP, AWAY, LOSTW } from '../../site/assets/js/core/free-logic.js';
import { compare } from '../../site/assets/js/core/recite-check.js';

const find = JSON.parse(readFileSync(join(ROOT, 'site/data/quran/find.json'), 'utf8'));
const idx = makeIndex(find);
const MARK = /^[ۖ-ۭ]+$/u;

// the verse number (index in idx.vs) and first word g of s:a
const vi = (s, a) => idx.vs.findIndex(v => v[0] === s && v[1] === a);
const g0 = (s, a) => idx.vs[vi(s, a)][2];
const n0 = (s, a) => idx.vs[vi(s, a)][3];
/** the index's own words of verses s:a … s2:a2, joined by spaces */
const words = (s, a, s2 = s, a2 = a) => idx.w.slice(g0(s, a), g0(s2, a2) + n0(s2, a2)).join(' ');
const wlist = (s, a) => idx.w.slice(g0(s, a), g0(s, a) + n0(s, a));
/** the marks of verse s:a as a string ('-' where none) */
const mk = (m, s, a) => Array.from({ length: n0(s, a) }, (_, k) => m.get(g0(s, a) + k) || '-').join('');
const ISTIADHA = 'اعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم';

test('FRE-01: find.json holds 114 suras, 6236 verses and as many words as the Tanzil text', () => {
  assert.equal(find.suras.length, 114);
  assert.equal(idx.vs.length, 6236);
  assert.equal(idx.w.length, find.words);
  let n = 0;
  for (const [, v] of loadTanzil().verses) n += v.split(' ').filter(x => x && !MARK.test(x)).length;
  assert.equal(find.words, n);
  assert.equal(idx.w.length, n);
  // verses tile the words
  let g = 0;
  for (const [, , first, len] of idx.vs) { assert.equal(first, g); g += len; }
  assert.equal(g, idx.w.length);
});

test('FRE-01: vOf(g) gives the verse of a word', () => {
  assert.equal(idx.vOf(0), 0);
  assert.deepEqual(idx.vs[idx.vOf(0)].slice(0, 2), [1, 1]);
  for (const [s, a] of [[1, 1], [1, 7], [2, 255], [3, 190], [114, 6]]) {
    const v = vi(s, a);
    assert.equal(idx.vOf(g0(s, a)), v, `first word of ${s}:${a}`);
    assert.equal(idx.vOf(g0(s, a) + n0(s, a) - 1), v, `last word of ${s}:${a}`);
  }
  const last = idx.w.length - 1;
  assert.equal(idx.vOf(last), 6235);
  assert.deepEqual(idx.vs[idx.vOf(last)].slice(0, 2), [114, 6]);
  // every word belongs to the verse whose range holds it
  for (let i = 0; i < idx.vs.length; i++) { const [, , f, n] = idx.vs[i]; assert.equal(idx.vOf(f), i); assert.equal(idx.vOf(f + n - 1), i); }
});

test('FRE-01: tools/gen-find.mjs --check exits 0', () => {
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/gen-find.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('FRE-02: a recitation from 2:255 after isti\'adha and basmala is placed at its first word', () => {
  const s = session(idx);
  const r = s.feed(ISTIADHA + ' ' + words(2, 255));
  assert.ok(r, 'no place found');
  assert.equal(r.at, g0(2, 255));
  assert.equal(s.pos, g0(2, 255) + n0(2, 255));
});

test('FRE-02: the Fatiha from its basmala is placed at word 0', () => {
  const s = session(idx);
  const r = s.feed(words(1, 1, 1, 7));
  assert.ok(r, 'no place found');
  assert.equal(r.at, 0);
  assert.equal(r.from, 0);
});

test('FRE-02: ordinary spelling without the dagger alif is found (55:1-4)', () => {
  assert.ok(words(55, 1, 55, 4).includes('الرحمان'), 'the index spells «الرحمان»');
  const typed = 'الرحمن علم القران خلق الانسان علمه البيان';
  const s = session(idx);
  const r = s.feed(typed);
  assert.ok(r, 'no place found for ' + typed);
  assert.equal(r.at, g0(55, 1));
});

test('FRE-02: a verse that occurs twice word for word gives no place alone; the next piece settles it', () => {
  assert.equal(words(2, 134), words(2, 141), '2:134 and 2:141 are not the same in the index');
  const s = session(idx);
  assert.equal(s.feed(words(2, 134)), null);
  assert.equal(s.pos, -1);
  const r = s.feed(words(2, 142).split(' ').slice(0, 8).join(' '));
  assert.ok(r, 'the next piece did not settle the place');
  assert.equal(r.at, g0(2, 141), 'placed at ' + r.at + ', 2:141 starts at ' + g0(2, 141));
  assert.equal(s.marks.get(g0(2, 141)), 'o');
});

test('FRE-02: four common words alone give no place', () => {
  const s = session(idx);
  assert.equal(s.feed('بسم الله الرحمن الرحيم'), null);
  assert.equal(s.pos, -1);
  assert.equal(locate(idx, ['بسم', 'الله', 'الرحمن', 'الرحيم']), null);
});

test('FRE-02: ~200 verses spread over the Quran: the verse and the next one are placed at the verse\'s first word', () => {
  const failed = []; let tried = 0;
  for (let i = 0; i + 1 < idx.vs.length; i += 31) {
    const [s, a, g, n] = idx.vs[i]; if (n < 8) continue;
    tried++;
    const sess = session(idx);
    const r = sess.feed(words(s, a, ...idx.vs[i + 1].slice(0, 2)));
    if (!r || r.at !== g) failed.push(`${s}:${a}` + (r ? ` -> ${r.at - g} words off` : ' -> null'));
  }
  assert.ok(tried >= 100, 'only ' + tried + ' verses sampled');
  const ok = (tried - failed.length) / tried;
  console.log(`FRE-02 sample: ${tried} verses, ${failed.length} failed (${(100 * ok).toFixed(1)} % placed): ${failed.join(', ')}`);
  assert.ok(ok >= 0.97, `${failed.length} of ${tried} failed: ${failed.join(', ')}`);
});

test('FRE-03: a clean recitation of 2:255-257 in three pieces marks every word o and grades the verses ok', () => {
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  assert.ok(s.feed(words(2, 256)));
  assert.ok(s.feed(words(2, 257)));
  for (const a of [255, 256, 257]) assert.equal(mk(s.marks, 2, a), 'o'.repeat(n0(2, a)), '2:' + a);
  const v = verses(idx, s.marks);
  assert.deepEqual(v.map(x => [x.s, x.a, x.grade]), [[2, 255, 'ok'], [2, 256, 'ok'], [2, 257, 'ok']]);
});

test('FRE-03: a dropped word is m at that word only', () => {
  const k = 10, w = wlist(2, 255); const heard = w.filter((_, i) => i !== k).join(' ');
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + heard));
  const m = mk(s.marks, 2, 255);
  assert.equal(m[k], 'm', `marks: ${m}`);
  assert.equal(m.slice(0, k) + 'o' + m.slice(k + 1), 'o'.repeat(w.length), `marks: ${m}`);
});

test('FRE-03: a replaced word is w (or n) at that word only', () => {
  const k = 10, w = wlist(2, 255); const heard = w.map((x, i) => i === k ? 'كتاب' : x).join(' ');
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + heard));
  const m = mk(s.marks, 2, 255);
  assert.ok(m[k] === 'w' || m[k] === 'n', `word ${k} (${w[k]} -> كتاب) marked ${m[k]}; marks: ${m}`);
  assert.equal(m.slice(0, k) + 'o' + m.slice(k + 1), 'o'.repeat(w.length), `marks: ${m}`);
});

test('FRE-03: a verse recited only in part is not in verses()', () => {
  const w = wlist(2, 255);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + w.slice(0, 20).join(' ')));
  assert.equal(s.pos, g0(2, 255) + 20);
  assert.equal(verses(idx, s.marks).length, 0, 'marks: ' + mk(s.marks, 2, 255));
  assert.equal(mk(s.marks, 2, 255).slice(20), '-'.repeat(w.length - 20));
});

test('FRE-04: a piece repeating the previous verse re-judges it from its first word, also a long verse: a word m the first time is o after', () => {
  // FRE-04: the place is looked for 24 words back, then taken back as far as the words before it are the words heard
  // before it — a verse of 50 words repeated whole is judged again from its first word
  const w = wlist(2, 255), k = 10;
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + w.filter((_, i) => i !== k).join(' ')));
  assert.equal(s.marks.get(g0(2, 255) + k), 'm');
  const end = s.pos;
  const r = s.feed(words(2, 255));
  assert.ok(r, 'the repeat gave no result');
  assert.equal(r.at, g0(2, 255), 'taken up at ' + (r.at - end) + ' words from the end');
  assert.equal(mk(s.marks, 2, 255), 'o'.repeat(w.length));
  assert.equal(verses(idx, s.marks)[0].grade, 'ok');
});

test('FRE-07: a piece from far away (67:1-3 after 3:190-191) is wrong here: the page stays, the words due are w', () => {
  const s = session(idx);
  assert.ok(s.feed(words(3, 190, 3, 191)));
  const before = s.pos;
  const r = s.feed(words(67, 1, 67, 3));
  assert.ok(r, 'no result');
  assert.equal(r.moved, false);
  assert.equal(r.at, before);
  assert.ok(s.pos > before);
  for (const g of s.marks.keys()) assert.ok(g < g0(67, 1) || g >= g0(67, 3) + n0(67, 3), 'a mark in 67:1-3');
  assert.match(mk(s.marks, 3, 192), /^w+-*$/);
});

test('FRE-07: the owner\'s slip — 2:203-208, then 2:169 (both after «انه لكم عدو مبين»): 2:209 is w, nothing at 2:169; back to 2:209 it is judged again', () => {
  const s = session(idx);
  for (const a of [203, 204, 205, 206, 207, 208]) s.feed(words(2, a));
  const r = s.feed(words(2, 169));
  assert.equal(r.moved, false);
  assert.match(mk(s.marks, 2, 209), /^w+-*$/);
  assert.equal(mk(s.marks, 2, 169), '-'.repeat(n0(2, 169)));
  s.feed(words(2, 209));
  assert.equal(mk(s.marks, 2, 209), 'o'.repeat(n0(2, 209)));
});

test('FRE-07: a slip is wrong also when the recitation ends in it; the same far piece said again does not move the page', () => {
  const s = session(idx);
  assert.ok(s.feed(words(3, 190, 3, 191)));
  for (let k = 0; k < AWAY + 1; k++) assert.equal(s.feed(words(67, 1)).moved, false);
  s.close();
  const v = verses(idx, s.marks).find(x => x.s === 3 && x.a === 192);
  assert.ok(v && v.grade === 'bad', JSON.stringify(v));
});

test(`FRE-07: AWAY (${AWAY}) pieces in a row going on at another place move there; the w marks are taken back`, () => {
  const s = session(idx);
  assert.ok(s.feed(words(3, 190, 3, 191)));
  const marked = new Map(s.marks); let r;
  for (let a = 1; a <= AWAY; a++) r = s.feed(words(67, a));
  assert.equal(r.moved, true);
  for (let a = 1; a <= AWAY; a++) assert.equal(mk(s.marks, 67, a), 'o'.repeat(n0(67, a)), '67:' + a);
  for (const g of s.marks.keys()) assert.ok(marked.has(g) || g >= g0(67, 1), 'a mark left at ' + idx.vs[idx.vOf(g)].slice(0, 2).join(':'));
});

test('FRE-04: skipping one short verse between two pieces marks the skipped verse m', () => {
  assert.ok(n0(2, 256) < GAP);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  const r = s.feed(words(2, 257));
  assert.ok(r, 'no result');
  assert.equal(mk(s.marks, 2, 256), 'm'.repeat(n0(2, 256)), 'marks of 2:256: ' + mk(s.marks, 2, 256) + '; result ' + JSON.stringify(r));
  assert.equal(mk(s.marks, 2, 257), 'o'.repeat(n0(2, 257)));
  assert.equal(mk(s.marks, 2, 255), 'o'.repeat(n0(2, 255)));
  // FRE-05: verses() lists the verse skipped whole as `skipped`, with no grade
  const sk = verses(idx, s.marks).find(x => x.s === 2 && x.a === 256);
  assert.ok(sk, '2:256 is not in verses()');
  assert.deepEqual(sk, { s: 2, a: 256, g: g0(2, 256), v: vi(2, 256), marks: 'm'.repeat(n0(2, 256)), skipped: true });
  assert.ok(!('grade' in sk), 'a skipped verse has no grade');
});

test('FRE-04: a gap of more than 50 words marks nothing between', () => {
  const gap = g0(2, 259) - (g0(2, 255) + n0(2, 255));
  assert.ok(gap > GAP && GAP === 50, 'gap ' + gap);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  const r = s.feed(words(2, 259));
  assert.ok(r, 'no result');
  for (const a of [256, 257, 258]) assert.equal(mk(s.marks, 2, a), '-'.repeat(n0(2, a)), `2:${a} marks ${mk(s.marks, 2, a)}; result ${JSON.stringify(r)}`);
  assert.equal(mk(s.marks, 2, 259), 'o'.repeat(n0(2, 259)));
});

test('FRE-05: gradeOf', () => {
  assert.equal(gradeOf('oooooooooo'), 'ok');
  assert.equal(gradeOf('oooonooooo'), 'ok');
  assert.equal(gradeOf('oonooonooo'), 'mid');
  assert.equal(gradeOf('oooowooooo'), 'mid');
  assert.equal(gradeOf('owoowooowo'), 'bad');
  assert.equal(gradeOf('owoomooowo'), 'bad');
});

test('FRE-05: verses() lists whole verses in mushaf order with { s, a, g, v, marks, grade }', () => {
  const s = session(idx);
  // recite in reverse order of the mushaf: 2:257 first, then 2:255 (far enough to move)
  assert.ok(s.feed(words(2, 257)));
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  const v = verses(idx, s.marks);
  assert.deepEqual(v.map(x => [x.s, x.a]), [[2, 255], [2, 257]]);
  for (const x of v) {
    assert.deepEqual(Object.keys(x).sort(), ['a', 'g', 'grade', 'marks', 's', 'v']);
    assert.equal(x.v, vi(x.s, x.a));
    assert.equal(x.g, g0(x.s, x.a));
    assert.equal(x.marks.length, n0(x.s, x.a));
    assert.equal(x.grade, gradeOf(x.marks));
  }
  // a hand-made marks map
  const m = new Map(); const n = n0(1, 2);
  for (let k = 0; k < n; k++) m.set(g0(1, 2) + k, k === 1 ? 'w' : 'o');
  m.set(g0(1, 1), 'o');
  const v2 = verses(idx, m);
  assert.equal(v2.length, 1);
  assert.deepEqual(v2[0], { s: 1, a: 2, g: g0(1, 2), v: vi(1, 2), marks: 'owoo'.slice(0, n), grade: gradeOf('owoo'.slice(0, n)) });
});

// ---- FRE-04 / FRE-05 after the review of 2026-12-10: heard words in ORDINARY spelling (data/source/quran-simple-clean.txt)
const SRC = new Map(); // 's:a' → the words heard for that verse (the basmala of verse 1 of a sura dropped, but for 1 and 9)
for (const line of readFileSync(join(ROOT, 'data/source/quran-simple-clean.txt'), 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [s, a, ...t] = line.split('|'); let x = t.join('|').split(/\s+/).filter(y => y && !MARK.test(y));
  if (+a === 1 && +s !== 1 && +s !== 9) x = x.slice(4);
  SRC.set(s + ':' + a, x);
}
const NV = s => find.suras[s - 1].split('|').length;
/** heard words of verses s:a … s:b of one sura */
const hear = (s, a, b = a) => { const o = []; for (let k = a; k <= b; k++) o.push(...SRC.get(s + ':' + k)); return o; };
const BAS = ['بسم', 'الله', 'الرحمن', 'الرحيم'], IST = ['أعوذ', 'بالله', 'من', 'الشيطان', 'الرجيم'];
const bad = m => [...m.values()].filter(c => c === 'w' || c === 'm').length;
const all = (m, s, a) => mk(m, s, a);

test('test data: the heard words of the ordinary text match the index (sizes of some verses; 1:1 is the basmala)', () => {
  assert.equal(SRC.size, 6236);
  for (const [s, a] of [[2, 255], [2, 256], [20, 87], [112, 1]]) assert.equal(SRC.get(s + ':' + a).length, n0(s, a), `${s}:${a}`);
  assert.equal(SRC.get('1:1').length, 4);
});

test('FRE-04 a: pieces that begin by repeating the last 1, 2 or 3 words of the piece before mark no word w or m (20:80–90)', () => {
  const W = hear(20, 80, 90); assert.ok(W.length > 100);
  for (const rep of [1, 2, 3]) {
    const s = session(idx); let first = true;
    for (let i = 0; i < W.length; i += 12) {
      const piece = (first ? [] : W.slice(i - rep, i)).concat(W.slice(i, i + 12));
      const r = s.feed(piece.join(' ')); if (first) { assert.ok(r, `repeat ${rep}: the first piece found no place`); first = false; }
    }
    // (observed, not asserted: the last piece, 4 words after the repeated ones, can fall behind — «very short pieces» are in the list of what is not done)
    if (s.pos !== g0(20, 80) + W.length) console.log(`FRE-04 a: repeat ${rep}: ended at ${s.pos - g0(20, 80)} of ${W.length} words`);
    assert.ok(s.pos >= g0(20, 80) + W.length - 12, `repeat ${rep}: ended at ${s.pos - g0(20, 80)} of ${W.length}`);
    const badm = [...s.marks].filter(([, c]) => c === 'w' || c === 'm').map(([g, c]) => idx.vs[idx.vOf(g)].slice(0, 2).join(':') + '#' + (g - idx.vs[idx.vOf(g)][2]) + c);
    assert.deepEqual(badm, [], `repeat ${rep}: words marked w or m`);
  }
});

test('FRE-04 b: a piece begun again (its first words said twice, then the whole) marks no w or m; what was judged stays', () => {
  const five = hear(4, 64).slice(0, 5), s = session(idx);
  assert.ok(s.feed(hear(4, 61, 63).join(' ')), '4:61–63 found no place');
  const last3 = mk(s.marks, 4, 63); assert.equal(last3, 'o'.repeat(n0(4, 63)));
  s.feed(five.join(' ')); s.feed(five.join(' '));
  s.feed(five.concat(hear(4, 64)).join(' '));
  assert.equal(bad(s.marks), 0, 'w or m in ' + JSON.stringify([...s.marks].filter(([, c]) => c === 'w' || c === 'm').map(([g, c]) => idx.vs[idx.vOf(g)].slice(0, 2).join(':') + '#' + (g - idx.vs[idx.vOf(g)][2]) + c)));
  assert.equal(mk(s.marks, 4, 63), 'o'.repeat(n0(4, 63)), 'the end of 4:63 is still right');
  assert.ok(!/[wm-]/.test(mk(s.marks, 4, 64)), '4:64 marks: ' + mk(s.marks, 4, 64));
  if (/[^o]/.test(mk(s.marks, 4, 64))) console.log('FRE-04 b: 4:64 marks (not all o): ' + mk(s.marks, 4, 64));
});

test('FRE-04 b: the reviewer\'s example: 20:84–86, «قالوا ما أخلفنا موعدك» twice as two pieces, then those words and the rest of 20:87', () => {
  const v87 = hear(20, 87), four = v87.slice(0, 4); assert.equal(four.join(' '), 'قالوا ما أخلفنا موعدك');
  const s = session(idx);
  assert.ok(s.feed(hear(20, 84, 86).join(' ')), '20:84–86 found no place');
  s.feed(four.join(' ')); s.feed(four.join(' '));
  s.feed(four.concat(v87.slice(4)).join(' '));
  const m = mk(s.marks, 20, 87);
  assert.ok(!/[wm]/.test(m), '20:87 marks: ' + m);
  assert.equal(m, 'o'.repeat(n0(20, 87)), '20:87 marks: ' + m);
  assert.equal(bad(s.marks), 0);
});

test('FRE-04 c: the basmala between two suras is no word of the text: the first verse of every sura 2…114 (but 9) is judged, three ways of cutting', () => {
  const fails = { one: [], before: [], after: [] }; let tried = 0;
  const tail = s => { const o = []; for (let a = NV(s); a >= 1 && o.length < 25; a--) o.unshift(...SRC.get(s + ':' + a)); return o; };
  const head = s => { const o = []; for (let a = 1; a <= NV(s) && o.length < 25; a++) o.push(...SRC.get(s + ':' + a)); return o; };
  for (let s = 2; s <= 114; s++) {
    if (s === 9) continue; tried++;
    const T = tail(s - 1).join(' '), B = BAS.join(' '), H = head(s).join(' ');
    const cuts = { one: [T + ' ' + B + ' ' + H], before: [T, B + ' ' + H], after: [T + ' ' + B, H] };
    for (const [k, pieces] of Object.entries(cuts)) {
      const sess = session(idx); let any = null;
      for (const p of pieces) { const r = sess.feed(p); any = any || r; }
      const m = sess.marks.size ? mk(sess.marks, s, 1) : '';
      if (sess.pos < 0 || !any || m.length !== n0(s, 1) || /[-wm]/.test(m)) fails[k].push(`${s}:1 (${m || 'no place'})`);
    }
  }
  assert.equal(tried, 112);
  console.log(`FRE-04 c: of ${tried} sura starts, first verse damaged: one piece ${fails.one.length} [${fails.one.join(', ')}], cut before the basmala ${fails.before.length} [${fails.before.join(', ')}], cut after ${fails.after.length} [${fails.after.join(', ')}]`);
  assert.equal(fails.before.length, 0, 'cut before the basmala: ' + fails.before.join(', '));
  assert.equal(fails.after.length, 0, 'cut after the basmala: ' + fails.after.join(', '));
  assert.ok(fails.one.length <= 2, `one piece: ${fails.one.length} of ${tried}: ` + fails.one.join(', '));
});

test('FRE-04 c: the Fatiha recited from its basmala still has its first verse (the basmala) judged oooo', () => {
  const s = session(idx);
  assert.ok(s.feed(hear(1, 1, 7).join(' ')), 'the Fatiha found no place');
  // as one piece too: its basmala is not taken for that of sura 2 (the bug of the first cut)
  assert.equal(mk(s.marks, 1, 1), 'oooo');
  assert.equal(mk(s.marks, 1, 2), 'o'.repeat(n0(1, 2)));
});

test('FRE-04 c: 27:29–31 (the basmala inside 27:30) has no m', () => {
  // the basmala is the words 4 to 7 of 27:30 in the text; heard as it is
  assert.ok(SRC.get('27:30').join(' ').includes(BAS.join(' ')), '27:30 holds the basmala in the source');
  for (const [name, pieces] of [['one piece', [hear(27, 29, 31).join(' ')]], ['verse by verse', [29, 30, 31].map(a => hear(27, a).join(' '))], ['27:28 then the rest', [hear(27, 28).join(' '), hear(27, 29, 31).join(' ')]]]) {
    const t = session(idx); let r = null; for (const p of pieces) r = t.feed(p) || r;
    assert.ok(r, name + ': no place');
    const ms = [29, 30, 31].map(a => mk(t.marks, 27, a));
    assert.ok(ms.every(x => !x.includes('m')), `${name}: marks ${ms.join(' | ')}`);
    assert.ok(ms.every(x => !x.includes('-')), `${name}: unjudged words ${ms.join(' | ')}`);
  }
});

test('FRE-04 d: a piece that has no place (12 words from 12 suras) is judged nowhere; the next piece is judged normally', () => {
  const made = []; for (let s = 50; s <= 61; s++) made.push(find.suras[s - 1].split('|')[0].split(' ')[0]);
  assert.equal(made.length, 12);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  const size = s.marks.size, pos = s.pos;
  assert.equal(s.feed(made.join(' ')), null, 'a made-up piece found a place');
  assert.equal(s.marks.size, size, 'a mark was added by the made-up piece');
  assert.equal(s.pos, pos);
  const r = s.feed(words(2, 256));
  assert.ok(r, '2:256 after the noise gave no result');
  assert.equal(mk(s.marks, 2, 256), 'o'.repeat(n0(2, 256)), 'marks of 2:256: ' + mk(s.marks, 2, 256));
  assert.equal(bad(s.marks), 0);
});

test('FRE-04 d: the made-up piece in place of 2:256, then 2:257: the words of 2:256 are left unjudged, not m', () => {
  const made = []; for (let s = 50; s <= 61; s++) made.push(find.suras[s - 1].split('|')[0].split(' ')[0]);
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  assert.equal(s.feed(made.join(' ')), null);
  const r = s.feed(words(2, 257));
  assert.ok(r, '2:257 after the made-up piece gave no result');
  assert.equal(mk(s.marks, 2, 257), 'o'.repeat(n0(2, 257)), 'marks of 2:257: ' + mk(s.marks, 2, 257));
  assert.equal(mk(s.marks, 2, 256), '-'.repeat(n0(2, 256)), 'marks of 2:256: ' + mk(s.marks, 2, 256) + '; result ' + JSON.stringify(r));
  assert.ok(![...s.marks.values()].includes('m'));
  assert.deepEqual(verses(idx, s.marks).map(x => x.a), [255, 257], '2:256 is not in verses()');
});

test('FRE-04 e: the isti\'adha in the middle of a recitation is no word: it adds no mark', () => {
  const a = session(idx), b = session(idx);
  for (const t of [a, b]) assert.ok(t.feed(hear(2, 255).join(' ')));
  const size = a.marks.size, pos = a.pos;
  assert.equal(a.feed(IST.join(' ')), null);
  assert.equal(a.marks.size, size); assert.equal(a.pos, pos);
  assert.ok(a.feed(IST.join(' ') + ' ' + hear(2, 256).join(' ')), 'the piece after the isti\'adha gave no result');
  assert.ok(b.feed(hear(2, 256).join(' ')));
  assert.deepEqual([...a.marks], [...b.marks], 'the marks differ from those of the same recitation without the isti\'adha');
  assert.equal(a.pos, b.pos);
  assert.equal(bad(a.marks), 0);
});

test('FRE-05 close: a last verse lacking its last 2 words is closed (m on them); lacking 3 words it is left as it is', () => {
  const run = lack => { const s = session(idx); assert.ok(s.feed(hear(2, 255).join(' '))); assert.ok(s.feed(hear(2, 256).slice(0, n0(2, 256) - lack).join(' '))); return s; };
  const s2 = run(2); const before = verses(idx, s2.marks).map(x => x.a);
  assert.deepEqual(before, [255], 'before close(): 2:256 is not whole');
  s2.close();
  const v = verses(idx, s2.marks); assert.deepEqual(v.map(x => x.a), [255, 256]);
  assert.equal(mk(s2.marks, 2, 256), 'o'.repeat(n0(2, 256) - 2) + 'mm');
  assert.equal(v[1].marks, 'o'.repeat(n0(2, 256) - 2) + 'mm'); assert.equal(v[1].grade, gradeOf(v[1].marks));
  assert.equal(s2.pos, g0(2, 256) + n0(2, 256));
  const s1 = run(1); s1.close(); assert.equal(mk(s1.marks, 2, 256).slice(-1), 'm', 'a single missing word is closed too (≤ 2)');
  const s3 = run(3); const m3 = [...s3.marks], p3 = s3.pos; s3.close();
  assert.deepEqual([...s3.marks], m3, 'close() changed the marks with 3 words lacking'); assert.equal(s3.pos, p3);
  assert.deepEqual(verses(idx, s3.marks).map(x => x.a), [255]);
  // close() before anything was heard does nothing
  const e = session(idx); e.close(); assert.equal(e.marks.size, 0);
});

test('recite-check compare(…, true, true) (tight): two unrelated surplus words at the end are not marked onto the next expected words', () => {
  const E = wlist(2, 255).slice(0, 14), good = E.slice(0, 8);
  const extra = ['كتاب', 'محمد'];
  const tight = compare(E, good.concat(extra).join(' '), true, true);
  assert.equal(tight.done, 8, 'done stops before the surplus words: ' + tight.done);
  assert.ok(tight.words.slice(8).every(x => x.state === 'missing'), JSON.stringify(tight.words.slice(8).map(x => x.state)));
  assert.ok(tight.words.slice(0, 8).every(x => x.state === 'ok'));
  assert.deepEqual(tight.extra, extra.map(x => x));
  // without `tight` the old rule stays: the plain case (no surplus words) is the same both ways
  for (const heard of [good.join(' '), E.join(' '), E.filter((_, i) => i !== 5).join(' '), E.map((x, i) => i === 5 ? 'كتاب' : x).join(' ')]) {
    const a = compare(E, heard, true), b = compare(E, heard, true, true);
    assert.deepEqual(b.words.map(x => x.state), a.words.map(x => x.state), 'states differ for ' + heard);
    assert.equal(b.done, a.done);
  }
  // the old behaviour is not asserted for surplus words; observed only
  const loose = compare(E, good.concat(extra).join(' '), true);
  console.log('compare, 2 surplus words: non-tight done=' + loose.done + ' [' + loose.words.slice(8, 11).map(x => x.state) + '], tight done=' + tight.done);
});

// ---- REC-28 / FRE-09 (TST-152): a piece that could not be heard (`lost()`)

test('REC-28: a verse lost between two pieces is «u» and has no grade; the verses around keep theirs; without lost() it is «m»', () => {
  const run = lose => { const s = session(idx); assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255))); if (lose) s.lost(); assert.ok(s.feed(words(2, 257))); return s; };
  const s = run(true);
  assert.equal(mk(s.marks, 2, 256), 'u'.repeat(n0(2, 256)));
  const v = verses(idx, s.marks);
  assert.deepEqual(v.map(x => [x.a, x.grade, !!x.unheard]), [[255, 'ok', false], [256, undefined, true], [257, 'ok', false]]);
  assert.ok(!v[1].skipped);
  assert.equal(mk(run(false).marks, 2, 256), 'm'.repeat(n0(2, 256)));
  // heard later, a «u» is judged like any word
  s.feed(words(2, 256));
  assert.equal(mk(s.marks, 2, 256), 'o'.repeat(n0(2, 256)));
});

test('REC-28: lost() before the place is known marks nothing as not heard or missing', () => {
  const s = session(idx);
  s.lost(); assert.ok(s.feed(words(2, 255)));
 
  assert.ok([...s.marks.values()].every(c => c === 'o'), [...s.marks.values()].join(''));
  // between two pieces kept to be placed together: the gap is «u», not «m»
  const t = session(idx);
  const w = wlist(2, 255);
  assert.equal(t.feed(w.slice(0, 4).join(' ')), null); t.lost();
  assert.ok(t.feed(w.slice(6, 14).join(' ')), 'the two pieces together give the place');
  const m = [...t.marks.values()].join('');
  assert.ok(!m.includes('m') && m.includes('u'), m);
});

test('REC-28: lost() then close() two words before the end of a verse: «u», not «m», and no grade', () => {
  const s = session(idx);
  assert.ok(s.feed(hear(2, 255).join(' '))); assert.ok(s.feed(hear(2, 256).slice(0, n0(2, 256) - 2).join(' ')));
  s.lost(); s.close();
  assert.equal(mk(s.marks, 2, 256), 'o'.repeat(n0(2, 256) - 2) + 'uu');
  assert.equal(verses(idx, s.marks).find(x => x.a === 256).unheard, true);
  // also with more words left than close() would take without it
  const t = session(idx);
  assert.ok(t.feed(hear(2, 255).slice(0, 20).join(' '))); t.lost(); t.close();
  assert.equal(mk(t.marks, 2, 255), 'o'.repeat(20) + 'u'.repeat(n0(2, 255) - 20));
});

test('REC-28: a gap longer than GAP (50) after lost() is «u»', () => {
  const s = session(idx);
  assert.ok(s.feed(ISTIADHA + ' ' + words(2, 255)));
  const len = g0(2, 259) - s.pos; assert.ok(len > LOSTW && len <= 2 * LOSTW, 'gap ' + len);
  s.lost(); s.lost(); assert.ok(s.feed(words(2, 259)));
  for (const a of [256, 257, 258]) assert.equal(mk(s.marks, 2, a), 'u'.repeat(n0(2, a)), '2:' + a);
  assert.equal(mk(s.marks, 2, 259), 'o'.repeat(n0(2, 259)));
});

test('REC-28: the words passed over inside the next piece\'s own reach are «u» too; a far landing after lost() is a slip as ever (FRE-07)', () => {
  const s = session(idx);
  assert.ok(s.feed(words(2, 255)));
  s.lost(); assert.ok(s.feed(words(2, 255).split(' ').slice(-3).join(' ') + ' ' + words(2, 257)));
  assert.ok(![...s.marks.values()].some(c => c === 'm' || c === 'w'), [...s.marks.values()].join(''));
  const t = session(idx);
  assert.ok(t.feed(words(3, 190, 3, 191))); t.lost(); t.feed(words(67, 1, 67, 3));
  assert.ok(![...t.marks.values()].some(c => c !== 'o') && t.missed, [...t.marks.values()].join(''));
});

// Tester, 2026-12-28: a repeat after a lost piece; more than REP words lost.
test('FRE-09: a lost piece followed by a repeat of earlier words: the lost verse is not called «not recited»', () => {
  const s = session(idx); s.feed(words(2, 255)); s.lost(); s.feed(wlist(2, 255).slice(-8).join(' ')); s.feed(words(2, 257));
  assert.ok(!mk(s.marks, 2, 256).includes('m'), mk(s.marks, 2, 256));
});

test('FRE-09: more than REP words lost: what is heard after them is never marked wrong', () => {
  const s = session(idx); s.feed(words(2, 253)); s.lost(); s.lost(); s.lost();
  for (let a = 260; a <= 264; a++) s.feed(words(2, a));
  assert.ok(![...s.marks.values()].includes('w'), verses(idx, s.marks).map(v => `${v.a}:${v.grade}`).join(' '));
});

test('FRE-09: more than REP words lost: what was passed over is «not heard», nothing of it graded or kept', () => {
  const s = session(idx); s.feed(words(2, 253)); s.lost(); s.lost(); s.lost();
  for (let a = 260; a <= 264; a++) s.feed(words(2, a));
  const v = verses(idx, s.marks);
  for (const x of v) assert.ok(x.a >= 254 && x.a <= 259 ? x.unheard : x.grade === 'ok', `${x.a}: ${x.marks}`);
  for (const a of [255, 256]) assert.equal(mk(s.marks, 2, a), 'u'.repeat(n0(2, a)));
});

test('FRE-09: a repeated refrain after a lost piece does not say where it ended (55): nothing is «not recited»', () => {
  const s = session(idx); s.feed(words(55, 13, 55, 16)); s.lost(); s.feed(words(55, 23)); s.feed(words(55, 24, 55, 28));
  assert.ok(![...s.marks.values()].some(c => c === 'm' || c === 'w'), [...s.marks.values()].join(''));
  for (const a of [19, 20, 22]) assert.equal(mk(s.marks, 55, a), 'u'.repeat(n0(55, a)), '55:' + a);
  for (const a of [24, 25, 26, 27, 28]) assert.equal(mk(s.marks, 55, a), 'o'.repeat(n0(55, a)), '55:' + a);
});

test('FRE-09: after a repeat behind the lost piece the loss is still there: the next verse closes it; stopping there marks nothing missing', () => {
  const tail = wlist(2, 255).slice(-8).join(' '), head = wlist(2, 255).slice(0, 30).join(' ');
  const s = session(idx); s.feed(words(2, 255)); s.lost(); s.feed(tail); s.feed(words(2, 257));
  assert.equal(mk(s.marks, 2, 256), 'u'.repeat(n0(2, 256))); assert.equal(mk(s.marks, 2, 257), 'o'.repeat(n0(2, 257)));
  const t = session(idx); t.feed(head); t.lost(); t.feed(wlist(2, 255).slice(20, 30).join(' ')); t.close();
  assert.equal(mk(t.marks, 2, 255), 'o'.repeat(30) + 'u'.repeat(n0(2, 255) - 30));
});

test('FRE-09: the words said again after the lost part are judged, and none is left «not heard»', () => {
  const s = session(idx); s.feed(words(2, 255)); s.lost(); s.feed(words(2, 257)); s.feed(words(2, 256)); s.feed(words(2, 257));
  assert.ok(![...s.marks.values()].includes('u'), [...s.marks.values()].join(''));
});

// FRE-09 / REC-28: where the lost span ends, and how far a lost piece excuses
test('FRE-09: after a lost verse, the next one recited without its 6th word: that word alone is «not recited»', () => {
  const s = session(idx); s.feed(words(2, 255)); s.lost(); s.feed(wlist(2, 257).filter((_, i) => i !== 5).join(' '));
  assert.equal(mk(s.marks, 2, 256), 'u'.repeat(n0(2, 256)));
  assert.equal(mk(s.marks, 2, 257), 'ooooom' + 'o'.repeat(n0(2, 257) - 6));
});

test('FRE-07 / FRE-09: a far landing after a lost piece is a slip as ever: the page stays, nothing is marked, it is said', () => {
  const s = session(idx); for (const a of [203, 204, 205]) s.feed(words(2, a));
  s.lost(); const r = s.feed(words(67, 1, 67, 3)); s.close();
  assert.equal(r.moved, false); assert.deepEqual(verses(idx, s.marks).map(v => [v.s, v.a, v.grade]), [[2, 203, 'ok'], [2, 204, 'ok'], [2, 205, 'ok']]);
  assert.ok(s.missed);
  // further than one lost piece can hold, though within a page: nothing between is «not heard»
  const t = session(idx); t.feed(words(2, 255)); t.lost(); assert.ok(g0(2, 261) - t.pos > LOSTW); t.feed(words(2, 261)); t.close();
  assert.deepEqual(verses(idx, t.marks).map(v => [v.a, v.grade]), [[255, 'ok'], [261, 'ok']]);
  assert.ok(![...t.marks.values()].some(c => c !== 'o') && t.missed);
});

test('FRE-09: a loss that leaves no word to call «not heard» is still said, unless the part was recited again', () => {
  const start = session(idx); start.lost(); start.feed(words(2, 256)); start.close();
  assert.ok(start.missed); start.feed(words(2, 255)); assert.ok(!start.missed, 'recited again');
  const end = session(idx); end.feed(words(2, 255)); end.lost(); end.close();
  assert.ok(end.missed && ![...end.marks.values()].includes('u'), 'the loss at a verse end');
  const again = session(idx); again.feed(words(2, 255)); again.lost(); again.feed(words(2, 256)); again.close();
  assert.ok(!again.missed, 'said again at once');
});

test('FRE-09 (third review, 2026-12-29): pieces held before the place is found, a lost piece, then a piece that opens by saying a word again — no lost word is blamed and the verse read in full is graded', () => {
  const s = session(idx), g = g0(30, 52);
  for (const p of ['فإنك لا تسمع الموتى ولا تسمع الصم الدعآء إذا', 'ولوا مدبرين ومآ أنت بهد العمى', 'عن ضللتهم إن تسمع إلا', null, 'إلا الذى خلقكم من ضعف ثم جعل من بعد ضعف قوة ثم جعل من']) p === null ? s.lost() : s.feed(p);
  s.close();
  assert.equal(s.marks.get(g), 'o', 'the first word, heard, is not «لم تُسمَع»');
  const lost = Array.from({ length: n0(30, 53) }, (_, k) => s.marks.get(g0(30, 53) + k)).concat(s.marks.get(g0(30, 54)));
  assert.ok(lost.every(x => x !== 'w' && x !== 'm'), 'no word of the lost piece is wrong or missing: ' + lost.join(''));
  assert.deepEqual(verses(idx, s.marks).filter(v => v.s === 30 && v.a === 52).map(v => v.grade), ['ok']);
});

test('FRE-03 unchanged by FRE-09 (third review): with no lost piece, leading words missing after held pieces are still «لم تُقرأ»', () => {
  const s = session(idx);
  s.feed('يخلق كمن كمن لا يخلق'); s.feed('تذكرون وان تعدوا نعمه الله لا ان الله لغفور رحيم والله'); s.close();
  assert.equal(s.marks.get(34329), 'm');
});
