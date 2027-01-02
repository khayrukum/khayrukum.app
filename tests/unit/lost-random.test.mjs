// REC-28 / FRE-09 (TST-152): lost pieces over Tanzil verses, drawn at random from a fixed seed: the cards' recitation
// (rec/live.js) and «التسميع الحر» (core/free-logic.js). A word of a lost piece is never «wrong» or «not recited».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { session as live } from '../../site/assets/js/rec/live.js';
import { compare } from '../../site/assets/js/core/recite-check.js';
import { makeIndex, session as free } from '../../site/assets/js/core/free-logic.js';
import { loadTanzil, ROOT } from '../lib/tanzil.mjs';

const T = loadTanzil(), MARK = /^[\u06D6-\u06ED]+$/;
const verses = [...T.verses.values()].map(v => v.split(' ').filter(w => !MARK.test(w)));
const idx = makeIndex(JSON.parse(readFileSync(join(ROOT, 'site/data/quran/find.json'), 'utf8')));
const plain = w => w.replace(/\u0671/g, '\u0627').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '');
const RUNS = 600, turn = () => new Promise(r => setImmediate(r));

function rng(seed) { let a = seed; return n => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (((t ^ (t >>> 14)) >>> 0) % n); }; }

/**
 * A passage (verses in a row, 30 words or more) cut into pieces of 5 to 14 words, one or two of them lost.
 * how: 'clean'; 'misheard': one word next to the lost part is another word (of the lost part, or of any verse);
 * 'repeat': words said again at the start of the piece after it (of the lost part, from before it, or its own).
 * → { g0 (the verse number it starts at), w (its words), pieces: [text | null], lost, heard: sets of word places }
 */
function draw(R, how) {
  let v0 = R(verses.length - 40), w = [], v;
  for (v = v0; w.length < 30; v++) w.push(...verses[v]);
  const cuts = [0]; while (cuts.at(-1) < w.length) cuts.push(Math.min(w.length, cuts.at(-1) + 5 + R(10)));
  if (cuts.length > 2 && w.length - cuts.at(-2) < 3) cuts.splice(-2, 1);
  const n = cuts.length - 1, k = 1 + R(Math.min(2, n - 1)), i = R(n - k + 1);
  const pieces = Array.from({ length: n }, (_, p) => (p >= i && p < i + k ? null : w.slice(cuts[p], cuts[p + 1])));
  const a = cuts[i], b = cuts[i + k], lost = new Set(); for (let j = a; j < b; j++) lost.add(j);
  const heard = new Set(w.map((_, j) => j).filter(j => !lost.has(j)));
  const other = () => (R(2) ? w[a + R(b - a)] : verses[R(verses.length)][0]);
  if (how === 'misheard') {
    const before = i > 0 && (i + k >= n || R(2)), p = before ? i - 1 : i + k;
    if (pieces[p]) { const at = before ? pieces[p].length - 1 : 0; heard.delete(cuts[p] + at); pieces[p] = pieces[p].map((x, j) => (j === at ? other() : x)); }
  }
  if (how === 'repeat' && pieces[i + k]) {
    const x = 1 + R(3), kind = R(3);
    if (kind === 0) { for (let j = Math.max(a, b - x); j < b; j++) { lost.delete(j); heard.add(j); } pieces[i + k] = [...w.slice(Math.max(a, b - x), b), ...pieces[i + k]]; }
    else if (kind === 1 && i > 0) pieces[i + k] = [...pieces[i - 1].slice(-x), ...pieces[i + k]];
    else pieces[i + k] = [...pieces[i + k].slice(0, x), ...pieces[i + k]];
  }
  return { v0, w, pieces: pieces.map(p => p && p.map(plain).join(' ')), lost, heard };
}

// the card: the marks shown during the recitation (after each piece) and at its end
async function card({ w, pieces }) {
  let k = 0; const parts = [];
  const s = live({ rate: 200, words: w, hear: async () => { const x = pieces[k++]; if (x === null) throw new Error('lost'); return x; }, onPart: p => parts.push(p.marks) });
  for (let i = 0; i < pieces.length; i++) {
    for (const [secs, amp] of [[9, 0.2], [1, 0.001]]) for (let j = 0; j < 2 * secs; j++) s.push(new Float32Array(100).fill(amp));
    await turn();
  }
  assert.equal(s.pieces.length, pieces.length);
  const r = await s.end();
  const c = compare(w, r.text, false, false, new Set(r.holes));
  return [...parts, c.words.map((x, i) => (r.lost.includes(i) ? 'u' : x.state[0])).join('')];
}
// «التسميع الحر»: the marks at the end, by word of the passage
function session({ v0, w, pieces }) {
  const s = free(idx); for (const x of pieces) if (x === null) s.lost(); else s.feed(x);
  s.close();
  const g = idx.vs[v0][2];
  return [w.map((_, i) => s.marks.get(g + i) || '-').join('')];
}

for (const [name, run] of [['cards', card], ['free recitation', session]]) for (const [how, seed] of [['misheard', 11], ['repeat', 22], ['clean', 33]]) {
  test(`REC-28, ${name}: ${RUNS} random losses, ${how}: no lost word is «wrong» or «not recited»`, async () => {
    const R = rng(seed), bad = []; let lostBad = 0, heardBad = 0, said = 0, u = 0, total = 0;
    for (let n = 0; n < RUNS; n++) {
      const d = draw(R, how), shown = await run(d); total += d.lost.size;
      const hit = set => [...set].filter(j => shown.some(m => m[j] === 'w' || m[j] === 'm'));
      const l = hit(d.lost), h = how === 'clean' ? hit(d.heard) : [];
      lostBad += l.length; heardBad += h.length; said += d.heard.size; u += [...d.lost].filter(j => shown.at(-1)[j] === 'u').length;
      if ((l.length || h.length) && bad.length < 3) bad.push({ v: d.v0, lost: [...d.lost], at: [...l, ...h], marks: shown.at(-1), pieces: d.pieces });
    }
    console.log(`${name}, ${how}: ${RUNS} runs, lost words ${total} (w/m ${lostBad}, shown «u» ${u}), heard words ${said}${how === 'clean' ? ` (w/m ${heardBad})` : ''}`);
    assert.equal(lostBad + heardBad, 0, JSON.stringify(bad, null, 1));
  });
}
