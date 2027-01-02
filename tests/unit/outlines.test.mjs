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
import { checkSura, cleanText, haystack, LIMITS, quoted, quoted3, copied, forms, tafsirOf } from '../../tools/lib/outlines.mjs';
import { inlineHtml } from '../../site/assets/js/core/render.js';
// the aims' checker lives with the file that ships them since 2026-12-24 (g2–g4 below test it on al-Biqa'i's source)
import { checkAims } from '../../tools/lib/sura-info.mjs';
import { parseRef } from '../../site/assets/js/core/refs.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const json = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const meta = json('site/data/quran/meta.json');
const pad = s => String(s).padStart(3, '0');
const AYAT = {}, ayat = s => (AYAT[s] ||= json(`site/data/quran/${pad(s)}.json`).ayat);   // read once: no test changes it
// a source built by `skeleton` with no basis named is checked as one written from «الميسر» (the three-word rule holds
// for it; a source of basis "earlier" is exempt, lead 2026-12-24) against an empty «الميسر», so that Quran words placed
// in it are judged by the Quran rules alone
const NOTAF = new WeakSet();
const run = (src, s = src.sura) => checkSura(src, { meta, ayat: ayat(s), ...(NOTAF.has(src) ? { tafsir: [] } : {}) });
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

test('TST-112 e (mutation): four words in a row of the item\'s verses, as the Simple-Clean text spells them, with any punctuation between, fail; three do not in al-Baqarah\'s source (basis "earlier", lead 2026-12-24; «v» has them fail elsewhere); two do not', () => {
  const src = real2();
  assert.equal(src.basis, 'earlier');
  const base = new Set(errs(src));
  assert.equal(base.size, 0, 'the source passes as it is');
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
      assert.ok(!errs(s).some(m => /three words in a row/.test(m)), `three words: the four-word rule only for basis "earlier": ${item[2]}`);
      item[2] = 'x ' + vw.slice(i, i + 2).join(' ') + ' y';
      assert.ok(!errs(s).some(m => !base.has(m) && /quotes the verses by hand/.test(m)), `two words are not a quotation: ${item[2]}`);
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
  const r = run(s), base = errs(real2());
  assert.deepEqual(r.errors.filter(m => !base.includes(m)), []);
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
  assert.deepEqual(run({ ...s3, sections: s3.sections.map(x => [x[0], x[1], x[2], x[3].map(y => (y[0] === 104 ? [104, 105, '\u062C\u0645\u0627\u0639\u0629 \u062A\u062F\u0639\u0648 \u0625\u0644\u0649 \u0627\u0644\u062E\u064A\u0631 \u0648\u062A\u0623\u0645\u0631 \u0628\u0627\u0644\u0645\u0639\u0631\u0648\u0641'] : y))]) }).errors.filter(m => /^outline 003 104–105: .*copies/.test(m)).length, 1, 'the old wording of 3:104-105 fails');
  assert.ok(it && !run(s3).errors.some(m => /^outline 003 104–105:/.test(m)));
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
test('TST-112 l: the pilot — suras 1, 3, 78 and 103–114 are written from «الميسر», ours and unreviewed, no aim in them, no reference but the list of 3:33 (2026-12-24)', () => {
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
    // plan step 4, rule 2: no [[q:…]] in the pilot; since the wide check (2026-12-24) the four names 3:33 lists in its own order are one
    for (const sec of o.sections) for (const it of sec.items) assert.ok(!it.text.replace('[[q:3:33:4-9]]', '').includes('[['), `${s} ${it.range}: no other [[q:…]]`);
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

// ---------- the wide check (lead 2026-12-24: what the content checkers kept finding by hand) ----------
// A source of any sura that passes: its sections cut at the rub' starts, one filler item each; `put` places one item.
const skeleton = (S, basis) => {
  const last = meta.suras[S - 1].ayas, cuts = [1, ...meta.rubs.filter(r => r.sura === S && r.aya > 1).map(r => r.aya)];
  const s = { schema: 'outlines-source', sura: S, basis: basis || 'muyassar', sections: cuts.map((f, i) => [f, (cuts[i + 1] ?? last + 1) - 1, '', [[f, (cuts[i + 1] ?? last + 1) - 1, 'filler ' + f]]]) };
  if (!basis) NOTAF.add(s);
  return s;
};
const put = (S, a, b, text, basis) => {
  const s = skeleton(S, basis), sec = s.sections.find(x => x[0] <= a && x[1] >= b);
  sec[3] = [...(a > sec[0] ? [[sec[0], a - 1, 'before']] : []), [a, b, text], ...(b < sec[1] ? [[b + 1, sec[1], 'after']] : [])];
  return s;
};
const q3 = (S, a, b, text) => quoted3(text, ayat(S), S, a, b);
const AL = /^\u0627\u0644/, TA = /\u062A$/, ALIF = /\u0627$/;
// the words i..i+n-1 of verse a of sura S as the Simple-Clean text spells them, each changed by `f`
const sc = (S, a, i, n, f = x => x) => scWords(S, a, a).slice(i, i + n).map(f).join(' ');
const at = (S, a, re) => scWords(S, a, a).findIndex(w => re.test(w));

test('TST-112 p: three words in a row of the item\'s own verses fail however they are attached: و / ف / ب / ل / ك / ال dropped or added on either side', () => {
  for (const S of [1, 33, 112]) assert.deepEqual(errs(skeleton(S)), [], `the skeleton of sura ${S} passes`);
  // 33:72 names three things in the verse's own order («…ات و… و…»): the article and the و dropped, or other letters attached
  const i = at(33, 72, /^\u0627\u0644\u0633\u0645\u0627\u0648\u0627\u062A$/), bare = w => w.replace(/^\u0648/, '').replace(AL, '');
  assert.ok(i > 0);
  for (const [why, text] of [['as it is', sc(33, 72, i, 3)], ['bare', sc(33, 72, i, 3, bare)], ['و added to the bare words', sc(33, 72, i, 3, w => '\u0648' + bare(w))],
    ['ب and ل attached', sc(33, 72, i, 3, (w, k) => (k ? '\u0648\u0644\u0644' : '\u0628\u0627\u0644') + bare(w))], ['ف and ك attached', sc(33, 72, i, 3, (w, k) => (k ? '\u0641\u0643\u0627\u0644' : '\u0643') + bare(w))]]) {
    assert.ok(q3(33, 72, 72, text), `${why}: ${text}`);
    has(put(33, 72, 72, 'x ' + text + ' y'), /33 72–72: .*quotes the verses by hand: .*three words in a row of its own verses/, why);
    // the same words under other verses are no quotation of them
    assert.deepEqual(errs(put(33, 70, 71, 'x ' + text + ' y')), [], why + ', under 70–71');
  }
  // two of the three, a word of ours between them: no run
  assert.equal(q3(33, 72, 72, sc(33, 72, i, 2) + ' x ' + sc(33, 72, i + 2, 1)), null);
  // a source of basis "earlier" (al-Baqarah) is exempt from the three-word rule, a title of it too; four words still fail in it
  assert.deepEqual(errs(put(33, 72, 72, 'x ' + sc(33, 72, i, 3) + ' y', 'earlier')), [], 'three words, basis "earlier"');
  { const e = skeleton(33, 'earlier'); e.sections.find(x => x[0] <= 72 && x[1] >= 72)[2] = sc(33, 72, i, 3); assert.deepEqual(errs(e), [], 'a title of three words, basis "earlier"'); }
  has(put(33, 72, 72, 'x ' + sc(33, 72, i - 1, 4) + ' y', 'earlier'), /33 72–72: .*quotes the verses by hand: .*\(rule 4\)$/, 'four words, basis "earlier"');
  // the stripped and the whole form are both kept: a letter that belongs to the word is not taken for an attached one
  const f = w => [...forms(w)];
  assert.deepEqual(f('\u0648\u0644\u064A'), ['\u0648\u0644\u064A', '\u0644\u064A'], '«ولي»: whole, and without its و; never «ي»');
  assert.deepEqual(f('\u0643\u0627\u0646'), ['\u0643\u0627\u0646'], '«كان» stays whole');
  assert.deepEqual(f('\u0628\u0647'), ['\u0628\u0647'], '«به» stays whole');
  assert.deepEqual(f('\u0625\u0630\u0627'), ['\u0627\u0630\u0627'], '«إذا» is not «إذ»');
  assert.ok(f('\u0628\u0627\u0644\u0639\u0644\u0645').includes('\u0639\u0644\u0645') && !f('\u0641\u0627\u0639\u0644\u0645').includes('\u0639\u0644\u0645'), '«بالعلم» has «علم», «فاعلم» has not');
});

test('TST-112 q: three words in a row fail in the mushaf\'s spelling and in the ordinary one: open ta, alif maqsura, the alif of tanwin, dagger alifs', () => {
  // final ت / ة: «نعمت» of 14:34 and «امرأت» of 66:10 typed with a ta marbuta
  let i = at(14, 34, /^\u0646\u0639\u0645\u062A$/);
  assert.ok(i > 0 && q3(14, 34, 34, sc(14, 34, i, 3, w => w.replace(TA, '\u0629'))), 'نعمت / نعمة');
  i = at(66, 10, /^\u0627\u0645\u0631\u0623\u062A$/);
  assert.ok(i > 0 && q3(66, 10, 10, sc(66, 10, i, 3, w => w.replace(TA, '\u0629'))), 'امرأت / امرأة');
  // …but a verb's ta is no ta marbuta: «كسبت» of 30:41 is not «كسبه»
  i = at(30, 41, /^\u0643\u0633\u0628\u062A$/);
  assert.ok(i > 1 && q3(30, 41, 41, sc(30, 41, i - 2, 3)), 'the verse\'s own three words');
  assert.equal(q3(30, 41, 41, sc(30, 41, i - 2, 3, w => w.replace(TA, '\u0647'))), null, 'كسبت / كسبه');
  // ى / ي: 2:2
  i = at(2, 2, /^\u0647\u062F\u0649$/);
  assert.ok(i > 0 && q3(2, 2, 3, sc(2, 2, i, 2, w => w.replace(/\u0649/g, '\u064A')) + ' ' + sc(2, 3, 0, 1)), 'هدى / هدي, across two verses of the item');
  // the alif of tanwin dropped: the end of 33:65
  const end = scWords(33, 65, 65).slice(-3), bare = end.map(w => (w.length > 3 ? w.replace(ALIF, '') : w));
  assert.equal(bare.filter((w, k) => w !== end[k]).length, 2, 'two of the three end with the alif of tanwin');
  assert.ok(q3(33, 64, 66, bare.join(' ')), 'tanwin alif dropped');
  has(put(33, 64, 66, 'x ' + bare.join(' ')), /three words in a row of its own verses/, 'tanwin alif dropped, in a source');
  // dagger alifs: «السموات» (one typed), «السموت» (the mushaf's letters, its marks dropped), «السماوات»
  i = at(33, 72, /^\u0627\u0644\u0633\u0645\u0627\u0648\u0627\u062A$/);
  const rest = sc(33, 72, i + 1, 2);
  for (const sky of ['\u0627\u0644\u0633\u0645\u0648\u0627\u062A', '\u0627\u0644\u0633\u0645\u0627\u0648\u062A', '\u0627\u0644\u0633\u0645\u0648\u062A', '\u0627\u0644\u0633\u0645\u0627\u0648\u0627\u062A', '\u0633\u0645\u0648\u0627\u062A'])
    assert.ok(q3(33, 72, 72, sky + ' ' + rest), sky);
  // every verse of the Quran: three words of it in the mushaf's letters, the marks dropped, are caught (sampled: one run a verse)
  let n = 0;
  for (let S = 1; S <= 114; S++) { const A = ayat(S); A.forEach((v, k) => {
    const w = v.split(' ').filter(x => !MARK.test(x)).map(typed); if (w.length < 3) return;
    const j = (k * 5) % (w.length - 2); n++;
    assert.ok(quoted3(w.slice(j, j + 3).join(' '), A, S, k + 1, k + 1), `${S}:${k + 1} ${w.slice(j, j + 3).join(' ')}`);
  }); }
  assert.ok(n > 5800, n + ' verses');
});

test('TST-112 r: a title that holds three words in a row of its section fails; the same words in another section\'s title do not', () => {
  const i = at(33, 72, /^\u0627\u0644\u0633\u0645\u0627\u0648\u0627\u062A$/), text = sc(33, 72, i, 3, w => w.replace(/^\u0648/, '').replace(AL, ''));
  const s = skeleton(33), k = s.sections.findIndex(x => x[0] <= 72 && x[1] >= 72);
  s.sections[k][2] = text;
  has(s, /the title «.*» quotes the verses by hand: .*three words in a row of its section/, 'a title');
  const o = skeleton(33); o.sections[0][2] = text;
  assert.deepEqual(errs(o), [], 'another section');
});

// our own words that a looser comparison took for the verses' (the checkers' false alarms): none of them is a run
test('TST-112 s: different words are not one word — the known false alarms pass', () => {
  // 38:65–66: «مالك» is not «مُلك» (38:10 has «ملك السماوات والأرض»), though the mushaf writes «مالك» of 1:4 with the same letters
  assert.equal(q3(38, 1, 88, 'مالك السماوات والأرض القوي'), null);
  assert.ok(q3(38, 10, 10, sc(38, 10, at(38, 10, /^\u0645\u0644\u0643$/), 3)), 'the verse\'s own «ملك …» is one');
  assert.ok(q3(1, 4, 4, '\u0645\u0627\u0644\u0643 ' + sc(1, 4, 1, 2)) && q3(1, 4, 4, '\u0645\u0644\u0643 ' + sc(1, 4, 1, 2)), '1:4 in both spellings');
  for (const [S, a, b, text] of [
    [38, 65, 66, 'أمر الرسول أن يعلن أنه منذر، وأن المعبود الحق هو الله المتفرد القاهر، مالك السماوات والأرض القوي الكثير المغفرة'],
    [29, 24, 25, 'همّ قوم إبراهيم بقتله أو تحريقه وإنجاء الله له من النار، وقوله إن أوثانهم مودة دنيوية تنقلب يوم القيامة تبرؤًا ولعنًا'],
    [47, 19, 19, 'أمر النبي بالعلم بأنه لا معبود بحق غير الله، وبالاستغفار لذنبه وللمؤمنين والمؤمنات، وعلم الله بتصرّف الناس ومستقرّهم'],
    [33, 64, 66, 'لعن الكافرين وخلودهم في السعير بلا وليّ أو نصير، وتمنّيهم حين تُقلَّب الوجوه في النار لو أطاعوا الله والرسول'],
    [33, 64, 66, 'لا وليّ لهم ولا نصير'],
    [35, 15, 17, 'افتقار الناس إلى الله وغناه عنهم، وقدرته على إذهابهم والإتيان بخلق جديد بلا عسر'],
  ]) { assert.equal(q3(S, a, b, text), null, `${S}:${a} ${text}`); assert.deepEqual(errs(put(S, a, b, text)), [], `${S}:${a} in a source`); }
  // the title «الفقر إلى الله» over 35:15: «الفقراء», which ends with a hamza, is another word
  const s = skeleton(35), k = s.sections.findIndex(x => x[0] <= 15 && x[1] >= 15);
  s.sections[k][2] = 'الفقر إلى الله، وورثة الكتاب، وأهل النار';
  assert.deepEqual(errs(s), []);
  assert.ok(q3(35, 15, 15, sc(35, 15, at(35, 15, /^\u0627\u0644\u0641\u0642\u0631\u0627\u0621$/), 3)), 'the verse\'s own words are one');
});

test('TST-112 t: a run that cannot be avoided is given as a [[q:…]] reference: it passes, ships as written and is drawn from Tanzil', () => {
  const text = 'عرض الأمانة على «[[q:33:72:5-7]]» فأبت حملها وخافت منها، وحمل الإنسان لها وهو ظلوم جهول';
  const A = ayat(33), r = run(put(33, 72, 72, text, 'muyassar'));
  assert.deepEqual(r.errors, []);
  assert.equal(r.out.sections.flatMap(x => x.items).find(x => x.range === '33:72').text, text);
  const words = A[71].split(' ').filter(w => !MARK.test(w)).slice(4, 7).join(' ');
  const html = inlineHtml(text, { verse: (s, a) => (s === 33 ? A[a - 1] : undefined) });
  assert.ok(html.includes(`<span class="frag qf" lang="ar">${words}</span>`) && !html.includes('[['), html);
  // the same words typed in the reference's place fail
  has(put(33, 72, 72, text.replace(/\[\[[^\]]+\]\]/, words.split(' ').map(typed).join(' ')), 'muyassar'), /quotes the verses by hand/, 'typed instead');
  has(put(33, 72, 72, text.replace('72:5-7', '71:1-2'), 'muyassar'), /outside the item's verses/, 'a reference to another verse');
});

test('TST-112 u: «الميسر» — four words in a row fail though «السموات» is typed «السماوات» or the alif of tanwin is dropped; «مالك» is not «مُلك»', () => {
  // 33:72: «الميسر» writes «على السموات والأرض والجبال»
  const SKY = '\u0627\u0644\u0633\u0645\u0648\u0627\u062A', t72 = tafsirOf(33)[71].split(/\s+/), i = t72.indexOf(SKY);
  assert.ok(i > 0);
  const four = [t72[i - 1], '\u0627\u0644\u0633\u0645\u0627\u0648\u0627\u062A', t72[i + 1], t72[i + 2]].join(' ');
  assert.equal(quoted(four, haystack([''], 33, 1, 1, [tafsirOf(33)[71]])), null, 'the plain comparison misses it');
  assert.ok(copied(four, 33, 72, 72));
  has(put(33, 72, 72, 'x ' + four, 'muyassar'), /copies «التفسير الميسر»/, 'in a source written from it');
  assert.ok(!errs(put(33, 72, 72, 'x ' + four, 'earlier')).some(m => /copies/.test(m)), 'a source of basis "earlier" is not held to it');
  assert.equal(copied([t72[i - 1], '\u0627\u0644\u0633\u0645\u0627\u0648\u0627\u062A', t72[i + 1]].join(' '), 33, 72, 72), null, 'three words');
  assert.equal(copied(four, 33, 70, 71), null, 'other verses');
  // the alif of tanwin: a word «الميسر» writes with it, typed without
  const T = tafsirOf(3); let done = 0;
  for (let a = 0; a < T.length && !done; a++) { const w = T[a].split(/\s+/), k = w.findIndex((x, j) => j > 0 && j + 2 < w.length && /\u064B\u0627$/.test(x) && x.length > 5 && w.slice(j - 1, j + 3).every(y => /^[\u0621-\u0652]+$/.test(y)));
    if (k < 0) continue; done++;
    const said = [w[k - 1], w[k].replace(/\u064B\u0627$/, ''), w[k + 1], w[k + 2]].join(' ');
    assert.ok(copied(said, 3, a + 1, a + 1), said); }
  assert.equal(done, 1);
  // «مُلك السموات والأرض وما» in «الميسر»: «مالك السماوات والأرض وما» is another sentence, «ملك السماوات والأرض وما» is it
  const a = T.findIndex(x => x.replace(/[\u064B-\u0652]/g, '').includes('\u0645\u0644\u0643 ' + SKY)) + 1;
  assert.ok(a > 0);
  const w = T[a - 1].split(/\s+/), j = w.findIndex((x, n) => x.replace(/[\u064B-\u0652]/g, '') === '\u0645\u0644\u0643' && w[n + 1] === SKY), tail = '\u0627\u0644\u0633\u0645\u0627\u0648\u0627\u062A ' + w[j + 2] + ' ' + w[j + 3];
  assert.ok(copied('\u0645\u0644\u0643 ' + tail, 3, a, a));
  assert.equal(copied('\u0645\u0627\u0644\u0643 ' + tail, 3, a, a), null);
});

test('TST-112 v (mutation): over a whole sura, three words in a row of each item\'s verses fail as they are, with a letter attached and with the article dropped; two never do', () => {
  for (const S of [2, 36]) {
    const src = skeleton(S), cuts = src.sections.map(x => [x[0], x[1]]);
    let tried = 0;
    for (const [f, t] of cuts) for (let a = f; a <= t; a += 3) {
      const vw = scWords(S, a, a).filter(w => !MARK.test(w)).slice(a === 1 && S !== 1 ? 4 : 0);
      if (vw.length < 5) continue;
      const i = (a * 7) % (vw.length - 3), three = vw.slice(i, i + 3);
      const muts = [three, ['\u0648' + three[0].replace(/^[\u0648\u0641](?=..)/, ''), three[1], three[2]], three.map(w => (w.replace(AL, '').length >= 3 ? w.replace(AL, '') : w)), [three[0], three[1], '\u0641' + three[2]]];
      for (const m of muts) {
        tried++;
        const e = errs(put(S, a, a, 'x ' + m.join(' ') + ' y'));
        assert.ok(e.some(x => /three words in a row of its own verses/.test(x)), `missed ${S}:${a} ${m.join(' ')}`);
      }
      assert.deepEqual(errs(put(S, a, a, 'x ' + three.slice(0, 2).join(' ') + ' y ' + three[2])), [], `two words and one apart ${S}:${a}`);
    }
    assert.ok(tried > (S === 2 ? 300 : 80), tried + ' mutations');
  }
});

// ---------- all 114 (plan step 5 closed, 2026-12-24) ----------
test('TST-112 w: every sura has its outline — 114 sources and shipped files, al-Baqarah alone of basis "earlier", all unreviewed, a section for every piece between rub\' starts, no item of three verses\' words', () => {
  assert.deepEqual(json('site/data/outlines/index.json').suras, Array.from({ length: 114 }, (_, i) => i + 1));
  let sections = 0, items = 0;
  for (let s = 1; s <= 114; s++) {
    const src = json(`data/source/outlines/${pad(s)}.json`), o = json(`site/data/outlines/${pad(s)}.json`);
    assert.equal(src.basis, s === 2 ? 'earlier' : 'muyassar', `${s}: basis`);
    assert.equal(o.sections.length, 1 + meta.rubs.filter(r => r.sura === s && r.aya > 1).length, `${s}: sections`);
    assert.deepEqual([...new Set(o.sections.map(x => x.review))], ['unreviewed'], `${s}: unreviewed (CNT-01)`);
    if (o.sections.length > 1 && s !== 2) for (const sec of o.sections) assert.ok(sec.title, `${s} ${sec.from}: a title`);
    sections += o.sections.length; items += o.sections.reduce((a, x) => a + x.items.length, 0);
    // the wide rule over the shipped text, al-Baqarah left to its review
    if (s !== 2) for (const sec of o.sections) for (const it of sec.items) { const [, a, b] = it.range.match(/:(\d+)(?:-(\d+))?$/); assert.equal(quoted3(it.text, ayat(s), s, +a, +(b || a)), null, `${s} ${it.range}`); }
  }
  assert.equal(sections, 313);
  assert.ok(items > 2700, items + ' items');
});
