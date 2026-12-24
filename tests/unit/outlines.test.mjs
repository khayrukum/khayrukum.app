// TST-112: the outlines of «قبل أن تبدأ» (DATA-64, CNT-03, CNT-04): the checker of tools/lib/outlines.mjs fails on
// every case the plan names (docs/plans/2026-12-23-outlines.md, step 1), the real files pass, and the shipped files are
// what the sources give. Fixtures quote no Quran text by hand except where a test makes the checker catch it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSura, cleanText, haystack, LIMITS, quoted } from '../../tools/lib/outlines.mjs';
// the aims' checker lives with the file that ships them since 2026-12-24 (g2–g4 below test it on al-Biqa'i's source)
import { checkAims } from '../../tools/lib/sura-info.mjs';
import { parseRef } from '../../site/assets/js/core/refs.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const json = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const meta = json('site/data/quran/meta.json');
const pad = s => String(s).padStart(3, '0');
const ayat = s => json(`site/data/quran/${pad(s)}.json`).ayat;
const run = (src, s = src.sura) => checkSura(src, { meta, ayat: ayat(s) });
const errs = src => run(src).errors;
const has = (src, re, why) => { const e = errs(src); assert.ok(e.some(m => re.test(m)), `${why}: expected ${re}, got ${JSON.stringify(e)}`); };

// a small valid source: sura 112, one section, two items
const small = (over = {}) => ({ schema: 'outlines-source', sura: 112, basis: 'muyassar', sections: [[1, 4, '', [[1, 2, 'item one'], [3, 4, 'item two']]]], ...over });
// sura 2 from the real source, to change one thing at a time
const real2 = () => json('data/source/outlines/002.json');
const AIM = { text: 'fixture aim sentence', book: 'masaid', src: 'https://shamela.ws/book/1404/887' };

test('TST-112 a: the fixture and every real source pass; the shipped files are what the sources give', () => {
  assert.deepEqual(errs(small()), []);
  const srcs = readdirSync(join(ROOT, 'data/source/outlines')).filter(f => /^\d{3}\.json$/.test(f));
  assert.deepEqual(readdirSync(join(ROOT, 'data/source/outlines')).filter(f => !srcs.includes(f)), ['aims-biqai.json'], 'besides the suras, only the aims source');
  assert.ok(srcs.includes('002.json'));
  for (const f of srcs) {
    const src = json('data/source/outlines/' + f), r = checkSura(src, { meta, ayat: ayat(src.sura) });
    assert.deepEqual(r.errors, [], f);
    assert.equal(readFileSync(join(ROOT, 'site/data/outlines', f), 'utf8'), JSON.stringify(r.out, null, 1) + '\n', f + ' shipped as written');
  }
  assert.deepEqual(json('site/data/outlines/index.json').suras, srcs.map(f => +f.slice(0, 3)), 'index.json lists the suras that have a file');
});

test('TST-112 b: sections — at a rub\' start or the first verse, tiling the sura, every rub\' start a boundary', () => {
  let s = real2(); s.sections[1][0] = 27; s.sections[0][1] = 26;
  has(s, /starts neither at a rub' start/, 'a section off a rub\' start');
  s = real2(); s.sections[0][1] = 24;
  has(s, /should start at 25/, 'a gap');
  s = real2(); s.sections[0][1] = 30;
  has(s, /should start at 31|rub' 2 starts inside it/, 'an overlap');
  s = real2(); s.sections.splice(1, 1); s.sections[0][1] = 43; s.sections[0][3].at(-1)[1] = 43;
  has(s, /rub' 2 starts inside it, at 26/, 'two rub\'s in one section');
  s = real2(); s.sections.pop();
  has(s, /the sections end at 282, the sura at 286/, 'the sura not covered to its end');
  s = real2(); s.sections = [s.sections[1], s.sections[0], ...s.sections.slice(2)];
  has(s, /should start at 1/, 'out of order');
  has(small({ sections: [] }), /no sections/, 'no sections');
});

test('TST-112 c: items tile their section; lengths; empty, repeated, bracket, src', () => {
  has(small({ sections: [[1, 4, '', [[1, 1, 'a'], [3, 4, 'b']]]] }), /should start at 2/, 'a gap between items');
  has(small({ sections: [[1, 4, '', [[1, 2, 'a'], [3, 3, 'b']]]] }), /its items end at 3/, 'items short of the section');
  has(small({ sections: [[1, 4, 'x'.repeat(LIMITS.title + 1), [[1, 4, 'a']]]] }), /title must be text of 40/, 'a long title');
  has(small({ sections: [[1, 4, '', [[1, 4, 'x'.repeat(LIMITS.text + 1)]]]] }), /more than 120/, 'a long text');
  assert.deepEqual(errs(small({ sections: [[1, 4, '', [[1, 4, 'x'.repeat(LIMITS.text)]]]] })), [], 'the limit itself passes');
  has(small({ sections: [[1, 4, '', [[1, 4, ' ']]]] }), /empty text/, 'an empty text');
  has(small({ sections: [[1, 4, '', [[1, 2, 'same'], [3, 4, 'same']]]] }), /repeats the item before it/, 'a repeat');
  has(small({ sections: [[1, 4, '', [[1, 4, 'a \uFD3E b \uFD3F']]]] }), /typed Quran bracket/, 'a typed bracket');
  has(small({ sections: [[1, 4, '\uFD3Ex\uFD3F', [[1, 4, 'a']]]] }), /title holds a typed Quran bracket/, 'a bracket in a title');
  for (const bad of [[['t', 'https://example.com/1']], [['t', 'https://shamela.ws/book/1407']], [], 'x', [['', 'https://shamela.ws/book/1407/2']]])
    has(small({ sections: [[1, 4, '', [[1, 4, 'a', bad]]]] }), /src must be/, 'src ' + JSON.stringify(bad));
  assert.deepEqual(errs(small({ sections: [[1, 4, '', [[1, 4, 'a', [['التفسير الميسر', 'https://shamela.ws/book/1407/604']]]]]] })), []);
  has(small({ sections: [[1, 4, '', [[1, 4, 'a']], 'yes']] }), /reviewed is true or absent/, 'reviewed must be true');
  has(small({ basis: 'other' }), /basis must be/, 'basis');
  has(small({ schema: 'x' }), /schema must be/, 'schema');
});

test('TST-112 d: [[q:…]] references are not text; their bounds are the item\'s verses', () => {
  assert.deepEqual(errs(small({ sections: [[1, 4, '', [[1, 2, 'a «[[q:112:1:1-2]]»'], [3, 4, 'b']]]] })), []);
  has(small({ sections: [[1, 4, '', [[1, 2, 'a «[[q:112:3:1]]»'], [3, 4, 'b']]]] }), /outside the item's verses/, 'a reference to another item\'s verse');
  has(small({ sections: [[1, 4, '', [[1, 2, 'a «[[q:2:1]]»'], [3, 4, 'b']]]] }), /does not resolve|outside the item's verses/, 'a reference to another sura');
  has(small({ sections: [[1, 4, '', [[1, 2, 'a «[[q:112:1:9-12]]»'], [3, 4, 'b']]]] }), /does not resolve/, 'words the verse has not');
  // the words of a reference never count as typed text
  const words = ayat(112)[0].split(' ');
  assert.deepEqual(errs(small({ sections: [[1, 4, '', [[1, 2, `«[[q:112:1:1-${words.length}]]» «[[q:112:2]]»`], [3, 4, 'b']]]] })), []);
});

// strip the marks the way a writer would type the words
const typed = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/\u0671/g, '\u0627');
const spoken = w => w.replace(/\u0649\u0670/g, '\u0649').replace(/\u0670/g, '\u0627');
const MARK = /^[\u06D6-\u06ED]+$/;

// the Tanzil Simple-Clean text, read here on its own (not through the checker): the words as a writer types them
const SC = {};
for (const l of readFileSync(join(ROOT, 'data/source/quran-simple-clean.txt'), 'utf8').split('\n')) { const [x, y, t] = l.split('|'); if (t) (SC[+x] ||= [])[+y - 1] = t; }
const scWords = (s, a, b) => SC[s].slice(a - 1, b).join(' ').split(' ').filter(w => w && !MARK.test(w));
// what a writer may put between words: none of it is a letter
const PUNCT = ['\u2026', '\u061F', '!', '-', '\u2013', '"', '[', ']'];

test('TST-112 e (mutation): four words in a row of the item\'s verses, as the Simple-Clean text spells them, with any punctuation between, fail; three do not', () => {
  const src = real2();
  let caught = 0, tried = 0;
  for (const sec of src.sections) for (const it of sec[3]) {
    const vw = scWords(2, it[0], it[1]).filter(w => !w.startsWith('\u0628\u0633\u0645') || it[0] > 1);
    if (vw.length < 6) continue;
    const i = (it[0] * 7) % (vw.length - 4), p = PUNCT[tried % PUNCT.length];
    for (const said of [vw.slice(i, i + 4).join(' '), `${p}${vw[i]} ${vw[i + 1]}${p} ${p} ${vw[i + 2]}${p} ${vw[i + 3]}${p}`]) {
      const s = real2(), item = s.sections[src.sections.indexOf(sec)][3][sec[3].indexOf(it)];
      item[2] = 'x ' + said;
      tried++; if (errs(s).some(m => /quotes the verses by hand/.test(m))) caught++; else assert.fail(`missed: ${said} (2:${it[0]}–${it[1]})`);
      item[2] = 'x ' + vw.slice(i, i + 3).join(' ') + ' y';
      assert.ok(!errs(s).some(m => /quotes the verses by hand/.test(m)), `three words are not a quotation: ${item[2]}`);
    }
  }
  assert.ok(tried > 150, tried + ' mutations');
  assert.equal(caught, tried, 'every four-word quotation is caught');
  // the mushaf's own spelling, its marks dropped, is caught too
  const typed = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/\u0671/g, '\u0627');
  const w = ayat(2)[163].split(' ').slice(2, 6), s = real2(), sec = s.sections.find(x => x[0] <= 164 && x[1] >= 164), it = sec[3].find(x => x[0] <= 164 && x[1] >= 164);
  it[2] = 'x ' + w.map(typed).join(' ');
  has(s, /quotes the verses by hand/, 'the mushaf\'s spelling');
  assert.equal(quoted('a b c d', ' a b c d '), 'a b c d');
  assert.equal(quoted('a b\u2026 \u2013 "c" d\u061F', ' a b c d '), 'a b c d', 'punctuation is not a word');
  assert.equal(quoted('a [[q:1:1]] b c d', ' a b c d '), null, 'a reference breaks a run');
});

test('TST-112 e2: over the whole Quran no run of four words of the Simple-Clean text is missed (the miss rate is 0)', () => {
  let runs = 0, missed = 0, missedU = 0;
  for (let s = 1; s <= 114; s++) {
    const A = ayat(s);
    for (let a = 1; a <= A.length; a++) {
      const hay = haystack(A, s, a, a), hayU = haystack(A, s, a, a, A.map(() => ''));
      const w = scWords(s, a, a).filter((x, i, l) => !(a === 1 && s !== 1 && i < 4 && l.slice(0, 4).join(' ') === SC[1][0]));
      for (let i = 0; i + 4 <= w.length; i++) { const r = w.slice(i, i + 4).join(' '); runs++; if (!quoted(r, hay)) missed++; if (!quoted(r, hayU)) missedU++; }
    }
  }
  console.log(`# four-word runs of the Simple-Clean text: ${runs}; missed ${missed} (${(100 * missed / runs).toFixed(2)} %); by the Uthmani spellings alone ${missedU} (${(100 * missedU / runs).toFixed(2)} %)`);
  assert.ok(runs > 55000, runs + ' runs');
  assert.equal(missed, 0);
});

test('TST-112 e3: a title that quotes four words of its section fails; the checker reads the Simple-Clean file itself', () => {
  assert.equal(cleanText()[2][0], SC[2][0].split(' ').slice(4).join(' '), 'verse 1 without the basmala');
  const s = real2(); s.sections[1][2] = scWords(2, 30, 30).slice(0, 4).join(' ');
  has(s, /the title «.*» quotes the verses by hand/, 'a title');
});

test('TST-112 f: an item wider than 250 Quran words is warned about, not refused', () => {
  const s = real2(), sec = s.sections[0]; sec[3] = [[1, 25, 'wide']];
  const r = run(s);
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some(m => /covers \d+ Quran words/.test(m)));
});

test('TST-112 g: an outline holds no aim (2026-12-24) — a source that names one is refused, the checker ships none, the schema allows none, no shipped file has one', () => {
  has(small({ aim: AIM }), /unknown keys aim/, 'an aim in a sura\'s source');
  assert.ok(!('aim' in run(small()).out), 'nothing shipped as `aim`');
  // an aim handed to the checker, as tools/write-outlines.mjs once did, goes nowhere
  assert.ok(!('aim' in checkSura(small(), { meta, ayat: ayat(112), aim: AIM }).out));
  const schema = json('schemas/outline.schema.json');
  assert.equal(schema.additionalProperties, false); assert.ok(!('aim' in schema.properties), 'the schema has no `aim`');
  for (const s of json('site/data/outlines/index.json').suras) assert.ok(!('aim' in json(`site/data/outlines/${pad(s)}.json`)), `sura ${s}`);
  // the sentences are where the quiz reads them: one file, all 114 suras (DATA-65)
  assert.equal(json('site/data/sura-info.json').suras.filter(x => x.biqai?.text).length, 114);
  assert.ok(!readFileSync(join(ROOT, 'tools/write-outlines.mjs'), 'utf8').includes('checkAims'), 'the writer of the outlines no longer reads the aims');
  has(small({ extra: 1 }), /unknown keys extra/, 'an unknown top-level key');
});

test('TST-112 g2: the aims of «مصاعد النظر» — 114, in order, from pages of book 1404, the lead words dropped, the cut ones ending with «…», Quran runs only where listed', () => {
  const file = json('data/source/outlines/aims-biqai.json'), r = checkAims(file);
  assert.deepEqual(r.errors, []);
  assert.equal(Object.keys(r.aims).length, 114);
  // 11 cut at the end of their first clause, then 10 more carried on to where the meaning completes and cut there
  // (owner 2026-12-23, Q6 «نكمّل لحد ما يتم»; 50: Q7)
  assert.equal(file.aims.filter(x => x.cut).length, 21);
  for (const x of file.aims) {
    const t = r.aims[x.sura].text;
    assert.ok(!/^\u0648?(\u0627\u0644)?\u0645\u0642\u0635\u0648\u062F/.test(t), `${x.sura}: ${t}`);
    assert.ok((x.show || x.text).endsWith(x.cut ? t.slice(0, -1) : t) && t.endsWith('\u2026') === x.cut, `${x.sura}: only the lead words go`);
    assert.equal(r.aims[x.sura].src, x.url);
  }
  assert.deepEqual([...new Set(r.quotes.map(q => q[0]))], [10, 68, 80, 82], 'the aims that quote the Quran, listed');
  const one = (f, re, why) => { const c = structuredClone(file); f(c.aims); assert.ok(checkAims(c).errors.some(m => re.test(m)), why); };
  one(a => { a[0].text = a[0].text.replace(/^\S+ /, 'x '); }, /lead word/, 'no lead word');
  one(a => { delete a[67].quotes; }, /not listed in its quotes/, 'an unlisted quotation');
  one(a => { a[0].url = 'https://shamela.ws/book/9856/1'; }, /url must be/, 'another book');
  one(a => { a.pop(); }, /113 aims, not 114/, 'one missing');
  one(a => { [a[1], a[2]] = [a[2], a[1]]; }, /one per sura, in order/, 'out of order');
  one(a => { a[3].by = 'x'; }, /unknown keys by/, 'an unknown key');
});

// CNT-04 (owner 2026-12-23, with pictures): Q6 «نكمّل لحد ما يتم» — a sentence that stops before its meaning completes is
// carried on to where it does, «…» after it; Q7 «اللي قال عليه أحسن» — suras 50 and 114 ship the wording al-Biqa'i
// calls better («وأحسن من هذا…»), the first one kept as `first`. The words were read from Shamela by the lead.
test('TST-112 g4: the aims carried on to their meaning (Q6) and the better wording of 50 and 114 (Q7)', () => {
  const file = json('data/source/outlines/aims-biqai.json'), r = checkAims(file), A = s => file.aims[s - 1];
  assert.deepEqual(r.errors, []);
  assert.ok(r.aims[78].text.endsWith('\u0628\u0648\u062C\u0647\u2026') && A(78).text.startsWith(A(78).text.split('.')[0]), '78 to «…بوجه…»');
  for (const s of [53, 57, 59, 69, 73, 77, 78, 84, 86]) assert.equal(A(s).cut, true, `${s} cut`);
  for (const s of [15, 74, 101]) assert.ok(!A(s).cut && /\.$/.test(A(s).text), `${s}: carried on to its full stop`);
  for (const s of [50, 114]) {
    assert.ok(/^\u0648\u0623\u062D\u0633\u0646 \u0645\u0646 \u0647\u0630\u0627/.test(A(s).text), `${s}: the better wording`);
    assert.ok(/^\u0648\u0645\u0642\u0635\u0648\u062F\u0647\u0627/.test(A(s).first), `${s}: the first one kept`);
    assert.ok(!/^\u0648?\u0623\u062D\u0633\u0646|\u0645\u0642\u0635\u0648\u062F\u0647\u0627/.test(r.aims[s].text), `${s}: shipped without the lead words: ${r.aims[s].text}`);
  }
  assert.ok(r.aims[50].text.startsWith('\u0627\u0644\u062F\u0644\u0627\u0644\u0629') && r.aims[50].text.endsWith('\u2026'));
  assert.ok(r.aims[114].text.startsWith('\u0623\u0646\u0647\u0627') && !r.aims[114].text.endsWith('\u2026'));
  const one = (f, re, why) => { const c = structuredClone(file); f(c.aims); assert.ok(checkAims(c).errors.some(m => re.test(m)), why); };
  one(a => { a[0].first = a[0].text; }, /first is the page's first wording/, '`first` with no better wording');
  one(a => { a[49].first = 'x'; }, /first is the page's first wording/, '`first` without the lead word');
});

// LIC-24 (owner 2026-12-23, checker's findings): «التفسير الميسر» is shown as it is, never copied into our text: four words
// in a row of its text of the item's verses fail an outline written from it
test('TST-112 m (mutation): four words in a row of «الميسر» for the item\'s verses fail; three do not; other verses\' text does not count', () => {
  const at = t => small({ sections: [[1, 4, '', [[1, 1, t], [2, 4, 'item two']]]] });
  has(at('\u0627\u0644\u0645\u062A\u0641\u0631\u062F \u0628\u0627\u0644\u0623\u0644\u0648\u0647\u064A\u0629 \u0648\u0627\u0644\u0631\u0628\u0648\u0628\u064A\u0629 \u0648\u0627\u0644\u0623\u0633\u0645\u0627\u0621'), /copies «التفسير الميسر»/, 'four words of 112:1 (its comma dropped)');
  has(at('\u0627\u0644\u0645\u062A\u0641\u0631\u062F \u0628\u0627\u0644\u0627\u0644\u0648\u0647\u064A\u0647 \u0648\u0627\u0644\u0631\u0628\u0648\u0628\u064A\u0647 \u0648\u0627\u0644\u0627\u0633\u0645\u0627\u0621'), /copies «التفسير الميسر»/, 'the same with hamza and ta marbuta written plainly');
  assert.deepEqual(errs(at('\u0627\u0644\u0645\u062A\u0641\u0631\u062F \u0628\u0627\u0644\u0623\u0644\u0648\u0647\u064A\u0629 \u0648\u0627\u0644\u0631\u0628\u0648\u0628\u064A\u0629')), [], 'three words');
  // the same four words under verses 2–4, whose tafsir does not hold them
  assert.deepEqual(errs(small({ sections: [[1, 4, '', [[1, 1, 'item one'], [2, 4, '\u0627\u0644\u0645\u062A\u0641\u0631\u062F \u0628\u0627\u0644\u0623\u0644\u0648\u0647\u064A\u0629 \u0648\u0627\u0644\u0631\u0628\u0648\u0628\u064A\u0629 \u0648\u0627\u0644\u0623\u0633\u0645\u0627\u0621']]]] })), [], 'another verse\'s tafsir');
  // a source of basis "earlier" (al-Baqarah, written before this rule) is not held to it
  assert.deepEqual(errs({ ...at('\u0627\u0644\u0645\u062A\u0641\u0631\u062F \u0628\u0627\u0644\u0623\u0644\u0648\u0647\u064A\u0629 \u0648\u0627\u0644\u0631\u0628\u0648\u0628\u064A\u0629 \u0648\u0627\u0644\u0623\u0633\u0645\u0627\u0621'), basis: 'earlier' }), []);
  // the pilot's items as the checker reworded them pass (3:104-105 copied six words before)
  const s3 = json('data/source/outlines/003.json'), it = s3.sections.flatMap(x => x[3]).find(x => x[0] === 104);
  assert.deepEqual(run({ ...s3, sections: s3.sections.map(x => [x[0], x[1], x[2], x[3].map(y => (y[0] === 104 ? [104, 105, '\u062C\u0645\u0627\u0639\u0629 \u062A\u062F\u0639\u0648 \u0625\u0644\u0649 \u0627\u0644\u062E\u064A\u0631 \u0648\u062A\u0623\u0645\u0631 \u0628\u0627\u0644\u0645\u0639\u0631\u0648\u0641'] : y))]) }).errors.filter(m => /copies/.test(m)).length, 1, 'the old wording of 3:104-105 fails');
  assert.ok(it && !run(s3).errors.length);
});

// CLAUDE.md rule 4, CNT-04 (reviewer 2026-12-23): the author's Quran quotations are shown from Tanzil, by reference
test('TST-112 g3: an aim that quotes the Quran ships `show`, each quotation a [[q:…]] reference resolved from Tanzil; typed Quran words in what ships fail', () => {
  const file = json('data/source/outlines/aims-biqai.json'), r = checkAims(file);
  const want = { 10: ['16:75:6-9'], 68: ['67:29:8-13'], 80: ['79:45'], 82: ['2:48:5-8'], 95: ['94:1:1-2'] };
  assert.deepEqual(file.aims.filter(x => x.show).map(x => x.sura), Object.keys(want).map(Number));
  for (const [s, refs] of Object.entries(want)) {
    const a = r.aims[s];
    assert.deepEqual([...a.text.matchAll(/\[\[q:([^\]]+)\]\]/g)].map(m => m[1]), refs, `sura ${s}: its quotations are references`);
    assert.ok(!/[()]/.test(a.text), `sura ${s}: no typed quotation left: ${a.text}`);
    // the verses referred to ship with it, the Tanzil text verbatim
    for (const [k, v] of Object.entries(a.ayat)) { const [x, y] = k.split(':').map(Number); assert.equal(v, ayat(x)[y - 1], `${s}: ${k}`); }
    assert.deepEqual(Object.keys(a.ayat), refs.map(x => x.split(':').slice(0, 2).join(':')));
  }
  // the source record keeps the book's words
  assert.ok(file.aims[94].text.includes('(\u0623\u0644\u0645 \u0646\u0634\u0631\u062D)'));
  const one = (f, re, why) => { const c = structuredClone(file); f(c.aims); const e = checkAims(c).errors; assert.ok(e.some(m => re.test(m)), why + ': ' + e.join(' | ')); };
  one(a => { delete a[94].show; }, /between parentheses is Quran words/, 'sura 95 without show: «(ألم نشرح)», two words, fails');
  one(a => { delete a[79].show; }, /not given as a reference/, 'sura 80 without show');
  one(a => { delete a[9].show; }, /of a verse it quotes, not as a reference/, 'sura 10 without show: «لا يقدر على شيء» typed');
  one(a => { a[81].show = a[81].show.replace(/\[\[q:2:48:5-8\]\]/, '[[q:2:48:5-7]] \u0634\u064A\u0626\u0627'); }, /of a verse it quotes, not as a reference/, 'two words, one of them typed beside the reference');
  one(a => { a[67].show = a[67].show.replace('67:29:8-13', '67:29:9-13'); }, /show is not the text/, 'a reference to other words than the book quotes');
  one(a => { a[67].show = a[67].show.replace('\u0628\u062A\u0639\u064A\u064A\u0646', '\u0628\u062A\u0628\u064A\u064A\u0646'); }, /show is not the text/, 'a word of the author changed');
  one(a => { a[67].show = a[67].show.replace('67:29', '67:28'); }, /not in its quotes/, 'a verse not listed');
  one(a => { a[67].show = a[67].show.replace('67:29:8-13', '67:29:8-99'); }, /does not resolve/, 'a reference out of the verse');
  one(a => { a[0].show = a[0].text.replace('\u0645\u0631\u0627\u0642\u0628\u0629', '(\u0627\u0644\u062D\u0645\u062F \u0644\u0644\u0647)'); a[0].text = a[0].show; }, /between parentheses is Quran words/, 'an unlisted two-word quotation between parentheses');
});

test('TST-112 h: the shipped files — every item in its section and its sura; al-Baqarah\'s sections all unreviewed (owner 2026-12-23, answer 6)', () => {
  for (const s of json('site/data/outlines/index.json').suras) {
    const o = json(`site/data/outlines/${pad(s)}.json`), last = meta.suras[s - 1].ayas;
    assert.equal(o.by, 'ours'); assert.equal(o.sura, s);
    let at = 1;
    for (const sec of o.sections) {
      assert.equal(sec.from, at); at = sec.to + 1;
      assert.ok(sec.to <= last);
      for (const it of sec.items) { const p = parseRef(it.range); assert.ok(p.sura === s && p.aya >= sec.from && p.ayaTo <= sec.to, `${s}: ${it.range} in ${sec.from}–${sec.to}`); }
    }
    assert.equal(at, last + 1, `sura ${s} covered`);
  }
  const b = json('site/data/outlines/002.json');
  assert.equal(b.sections.length, 20);
  assert.deepEqual([...new Set(b.sections.map(x => x.review))], ['unreviewed']);
  assert.deepEqual(b.sections.map(x => x.rub), Array.from({ length: 20 }, (_, i) => i + 1));
  for (let e = 1; e <= 10; e++) { const x = json(`site/data/exams/baqarah-${e}.json`); assert.equal(x.by, 'ours', `baqarah-${e}`); assert.equal(x.review, 'unreviewed', `baqarah-${e}`); }
});

test('TST-112 i: the exams of al-Baqarah hold the source\'s outlines, rub\' by rub\', titled as before', () => {
  const b = json('site/data/outlines/002.json'), ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع'];
  const ar = x => String(x).replace(/\d/g, d => '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'[d]);
  for (let e = 1; e <= 10; e++) {
    const blocks = json(`site/data/exams/baqarah-${e}.json`).summary.filter(x => x.kind === 'outline');
    assert.equal(blocks.length, 2);
    blocks.forEach((bl, k) => {
      const sec = b.sections[(e - 1) * 2 + k];
      assert.deepEqual(bl.items, sec.items, `baqarah-${e} rub' ${sec.rub}`);
      assert.ok(bl.title.includes(`(${ar(sec.from)}–${ar(sec.to)})`) && bl.title.endsWith(sec.title), bl.title);
      if (sec.rub <= 4) assert.ok(bl.title.startsWith('الربع ' + ORD[sec.rub - 1]));
    });
  }
});

// ---------- added by the tester ----------
test('TST-112 j: from a source that fails, the tool writes nothing and exits with an error', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kh-outl-'));
  try {
    for (const p of ['package.json', 'tools/write-outlines.mjs', 'tools/lib', 'site/assets/js/core', 'site/data/quran', 'site/data/exams', 'site/data/outlines', 'site/data/tafsir/muyassar']) cpSync(join(ROOT, p), join(dir, p), { recursive: true });
    // every sura source (a shipped file whose source is missing fails the check), the aims and the Simple-Clean text
    // (and «الميسر», which the outlines written from it are checked against, LIC-24)
    cpSync(join(ROOT, 'data/source/outlines'), join(dir, 'data/source/outlines'), { recursive: true });
    cpSync(join(ROOT, 'data/source/quran-simple-clean.txt'), join(dir, 'data/source/quran-simple-clean.txt'));
    const cli = (...a) => spawnSync(process.execPath, [join(dir, 'tools/write-outlines.mjs'), ...a], { encoding: 'utf8' });
    assert.equal(cli('--check').status, 0, 'the copy of the real sources passes');
    const shipped = () => ['site/data/outlines/002.json', 'site/data/exams/baqarah-5.json'].map(f => readFileSync(join(dir, f), 'utf8'));
    const before = shipped(), s = real2();
    s.sections[0][3][0][2] = 'changed text';
    s.sections.at(-1)[3].pop();   // a gap at the end
    writeFileSync(join(dir, 'data/source/outlines/002.json'), JSON.stringify(s));
    assert.equal(cli().status, 1);
    assert.deepEqual(shipped(), before);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('TST-112 k: ordinary spelling of a vocative or of «الصلاة والزكاة» is still a typed quotation (rule 4)', () => {
  const sc = readFileSync(join(ROOT, 'data/source/quran-simple-clean.txt'), 'utf8').split('\n');
  for (const [aya, from] of [[43, 0], [153, 0], [40, 0]]) {
    const q = sc.find(l => l.startsWith(`2|${aya}|`)).split('|')[2].split(' ').slice(from, from + 4).join(' ');
    const s = real2(), sec = s.sections.find(x => x[0] <= aya && x[1] >= aya), it = sec[3].find(x => x[0] <= aya && x[1] >= aya);
    it[2] = 'x ' + q;
    has(s, /quotes the verses by hand/, `2:${aya} ${q}`);
  }
});

// ---------- the pilot (plan step 4, 2026-12-23) ----------
test('TST-112 l: the pilot — suras 1, 3, 78 and 103–114 are written from «الميسر», ours and unreviewed, no aim in them, no reference typed into them', () => {
  const PILOT = [1, 3, 78, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114];
  const idx = json('site/data/outlines/index.json').suras;
  for (const s of PILOT) {
    assert.ok(idx.includes(s), `${s} in index.json`);
    const src = json(`data/source/outlines/${pad(s)}.json`), o = json(`site/data/outlines/${pad(s)}.json`);
    assert.equal(src.basis, 'muyassar', `${s}: basis`);
    assert.equal(src.aim, undefined, `${s}: the aim comes from aims-biqai.json, not the writer (plan step 4, rule 6)`);
    assert.equal(o.aim, undefined, `${s}: the shipped outline carries no aim (data/sura-info.json has it)`);
    assert.deepEqual([...new Set(o.sections.map(x => x.review))], ['unreviewed'], `${s}: unreviewed (CNT-01)`);
    // the sections are the sura's pieces between rub' starts (al-Imran: 11, the others: one)
    assert.equal(o.sections.length, s === 3 ? 11 : 1, `${s}: sections`);
    for (const sec of o.sections) for (const it of sec.items) assert.ok(!it.text.includes('[['), `${s} ${it.range}: no [[q:…]] in this pass (plan step 4, rule 2)`);
  }
});

// ---------- wave 1, batch 2 (plan step 5, 2026-12-24) ----------
test('TST-112 n: wave 1 — suras 4 and 5 are written from «الميسر», ours and unreviewed, after their content check: 4:157–159 is one item, 160–161 the next', () => {
  for (const [s, secs, items] of [[4, 12, 83], [5, 9, 60]]) {
    const src = json(`data/source/outlines/${pad(s)}.json`), o = json(`site/data/outlines/${pad(s)}.json`);
    assert.equal(src.basis, 'muyassar'); assert.ok(json('site/data/outlines/index.json').suras.includes(s));
    assert.equal(o.sections.length, secs, `${s}: sections`);
    assert.equal(o.sections.reduce((a, x) => a + x.items.length, 0), items, `${s}: items`);
    assert.deepEqual([...new Set(o.sections.map(x => x.review))], ['unreviewed'], `${s}: unreviewed (CNT-01)`);
    for (const sec of o.sections) { assert.ok(sec.title && sec.title.length <= LIMITS.title, `${s} ${sec.from}: a title`); for (const it of sec.items) assert.ok(!it.text.includes('[[')); }
  }
  // the checker's boundary move: verse 159 goes with 157–158 (one subject), not with 160–161
  const r = json('site/data/outlines/004.json').sections.flatMap(x => x.items.map(it => it.range));
  assert.ok(r.includes('4:157-159') && r.includes('4:160-161') && !r.includes('4:157-158') && !r.includes('4:159-161'));
});

// wave 1, batches 3 and 4 (2026-12-24). The item counts are not pinned: the content check may re-cut an item.
test('TST-112 o: wave 1 — suras 6, 7 and 8 are written from «الميسر», ours and unreviewed, titled, at the fine grain (Q4), no reference typed into them', () => {
  for (const [s, secs] of [[6, 10], [7, 10], [8, 4]]) {
    const src = json(`data/source/outlines/${pad(s)}.json`), o = json(`site/data/outlines/${pad(s)}.json`);
    assert.equal(src.basis, 'muyassar'); assert.ok(json('site/data/outlines/index.json').suras.includes(s));
    assert.equal(o.sections.length, secs, `${s}: one section per piece between rub' starts`);
    assert.deepEqual([...new Set(o.sections.map(x => x.review))], ['unreviewed'], `${s}: unreviewed (CNT-01)`);
    const n = o.sections.reduce((a, x) => a + x.items.length, 0), last = meta.suras[s - 1].ayas;
    assert.ok(last / n <= 3, `${s}: an item every two to three verses (${(last / n).toFixed(2)})`);
    for (const sec of o.sections) { assert.ok(sec.title && sec.title.length <= LIMITS.title, `${s} ${sec.from}: a title`); for (const it of sec.items) assert.ok(!it.text.includes('[[')); }
  }
});
