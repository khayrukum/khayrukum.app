// TST-137 (DATA-68): a pause sign is drawn with its word — a display rule only. Over the whole Tanzil file the drawn
// text with the rule reversed is the source; words and their numbers are unchanged. TST-138 (NFR-TYP-07, NFR-TYP-08):
// the line height and the weight of Quran text in the stylesheet; the clearances of «المصحف».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTanzil } from '../lib/tanzil.mjs';
import { joinPauses, isPause, pausesAfter, pauseJoined, letterTokens, resolveRef, wordCount } from '../../site/assets/js/core/refs.js';
import { refHtml, refText } from '../../site/assets/js/core/render.js';
import { lettersHtml } from '../../site/assets/js/types/first-letters.js';
import { hideHtml } from '../../site/assets/js/types/progressive-hide.js';

const tz = loadTanzil();
const unjoin = s => s.replace(/(?<=[^ ])[\u06D6-\u06DC]+(?= |$)/g, m => [...m].map(c => ' ' + c).join('')); // 36:52 has two
const loose = /(^| )[\u06D6-\u06DC]+( |$)/; // a pause sign with a blank before it

test('every verse: no pause sign stands alone, and the rule reversed gives the source (6,236 verses)', () => {
  let n = 0, changed = 0; const bad = [];
  for (const [k, v] of tz.verses) {
    const j = joinPauses(v); n++; if (j !== v) changed++;
    if (unjoin(j) !== v || loose.test(j) || j.replace(/ /g, '') !== v.replace(/ /g, '')) bad.push(k);
  }
  assert.deepEqual([n, bad], [6236, []]); assert.ok(changed > 2000, String(changed));
});

test('the drawn fragment is joined; the text for counting and comparing is the source', () => {
  const v = tz.verses.get('2:76'), corpus = { verse: () => v };
  assert.notEqual(joinPauses(v), v);
  assert.equal(refText('2:76', corpus), v);
  assert.equal(resolveRef('2:76', corpus).parts[0].text, v);
  assert.equal(refHtml('2:76', corpus, { verseNums: false }), `<span class="frag qf" lang="ar">${joinPauses(v)}</span>`);
  assert.equal(wordCount(v, 'q'), v.split(' ').filter(t => !isPause(t)).length);
});

test('«أوائل الحروف» and «الإخفاء»: the sign stands in the item of the word before it; the word numbers do not move', () => {
  for (const key of ['2:76', '36:52']) { // 36:52: two signs after one word
    const v = tz.verses.get(key), ts = letterTokens(v, 'q');
    const joined = ts.filter((t, i) => pauseJoined(ts, i)).length, items = ts.length - joined;
    assert.equal(ts.map((t, i) => (pauseJoined(ts, i) ? '' : t.word + pausesAfter(ts, i))).filter(Boolean).join(' '), joinPauses(v));
    for (const html of [lettersHtml([v], 'quran', { tap: true }), hideHtml([v], 'quran', 76, { tap: true })]) {
      // a sign is always inside the element of a word
      assert.equal(html.match(/(^|<\/(button|span)>) <span class="fl-mark">/g)?.length || 0, 0, key);
      // …and none is lost or moved: the signs in the markup are the verse's, in their order
      assert.equal((html.replace(/<[^>]*>/g, '').match(/[\u06D6-\u06DC]/g) || []).join(''), (v.match(/[\u06D6-\u06DC]/g) || []).join(''), key + ': the signs');
      assert.equal(html.split(/(?<=<\/(?:button|span)>) (?=<)/).length, items, key);
    }
    const idx = [...lettersHtml([v], 'quran', { tap: true }).matchAll(/data-flw="(\d+)"/g)].map(m => +m[1]);
    assert.deepEqual(idx, ts.map((t, i) => (t.mark ? -1 : i)).filter(i => i >= 0), 'the indexes count the signs as before');
  }
});

const css = fs.readFileSync(new URL('../../site/assets/css/app.css', import.meta.url), 'utf8');
const rule = sel => { const m = new RegExp(`(?:^|\\n|\\})\\s*${sel.replace(/[.\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css); assert.ok(m, sel); return m[1]; };

test('NFR-TYP-07/08: Quran text keeps the font\'s line and its one weight, also inside bold', () => {
  for (const s of ['.frag.qf', '.hz-run .qf', '.st-ex .qf']) assert.match(rule(s), /font:\s*400 [\d.]+rem\/var\(--lh-q\) var\(--f-quran\)/, s);
  assert.doesNotMatch(rule('.hd'), /line-height/);
});

test('TST-143 (NFR-TYP-07, NFR-TYP-09): every Quran rule keeps its size and the Quran line height; the Hafs switch changes the family only', () => {
  const sizes = { '.frag.qf': '1.375rem', '.hz-run .qf': '1.1rem', '.st-ex .qf': '1.6rem', '.task .main.qf': '1.375rem', '.fls': '1.7rem', '.ord-i': '1.2rem', '.rec-w': '1.3rem' };
  for (const [s, z] of Object.entries(sizes)) { const r = rule(s); assert.ok(r.includes(z) && r.includes('var(--lh-q)') && r.includes('var(--f-quran)'), s); }
  assert.match(css, /--lh-q: 2\.45;/);
  assert.match(css, /\[data-qf=h\]\{--f-quran:"KFGQPC Hafs",Amiri,serif\}/);
  assert.match(css, /\[data-qf=h\] :is\(\.vnum,\.pm\)\{font-family:Amiri\}/);
});

test('MSH-23: the sura box is tall enough for the print\'s names; the first line has room inside the frame', () => {
  assert.match(rule('.mu-h'), /block-size:calc\(var\(--qf\)\*1\.85\)/);
  assert.match(rule('.mu-ln'), /padding:calc\(2\.5% \+ var\(--qf\)\*\.2\) /);
});
