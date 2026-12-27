// TST-121: the text of «المقدمة الجزرية» (LIC-34) — built by tools/build-jazariyya.mjs from the edition's text
// (data/source/poems/jazariyya/text-qasim.json, Shamela book 581) and the comparison with دار المغني's print (kept
// outside Git), never typed. This file reads the source and the outputs with code of its own.
// TST-122: the source review of 2026-12-25 (added.json, source-review.json) as the builder applies it, and the sharh
// (CNT-06): what is shown and what is dropped is worked out here from those files (the verdicts) and compared with the
// outputs; the totals written beside them as numbers (21, 19, 12, 9, 7, 2, 13 books, 109) pin the review of that date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import { paginate, pageOfBayt, noted, rowsOf, ROWS } from '../../site/assets/js/core/matn-logic.js';
import { validate } from '../../site/assets/js/core/schema.js';
import { M } from '../../site/assets/js/core/strings.matn.ar.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const tool = (name, ...args) => spawnSync(process.execPath, [path.join(ROOT, 'tools', name), ...args], { encoding: 'utf8' });
const DIR = 'data/source/poems/jazariyya/';
const Q = json(DIR + 'text-qasim.json'), matn = json(DIR + 'matn.json'), meta = json(DIR + 'poem.json'), V = json(DIR + 'variants.json'), T = json('site/data/jazariyya/abyat.json');
const AD = json(DIR + 'added.json'), RV = json(DIR + 'source-review.json'), SHS = json(DIR + 'sharh.json'), SH = json('site/data/jazariyya/sharh.json');
// the verdict of the source review on a line (a hemistich's own where the two differ)
const verdict = (b, h) => RV.abyat[b]?.lines?.find(l => l.h === h)?.verdict || RV.abyat[b]?.verdict;
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const DIFF = process.env.JAZARIYYA_DIFF || '/home/claude/private-sources/jazariyya/jazariyya-diff.json';   // not in Git
const ADDED = [107, 109], N = 109, PAGES_N = 12;   // 12 fixed pages; the last holds bayt 109 alone (104–108 fill the one before)
// what the owner has recorded so far, read from poem.json: the tests hold whether the poem is verified or not
const PENDING = Object.keys(meta.review).filter(k => meta.review[k] !== 'verified').map(Number);
const VERIFIED = !!(meta.verifiedAgainst?.edition && meta.verifiedAgainst?.verifier && meta.verifiedAgainst?.date);
// a copy of the poem's source folder laid out like the repository: no test writes to a tracked file
const tmpRoot = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-jaz-')); fs.cpSync(path.join(ROOT, DIR), path.join(d, DIR), { recursive: true }); return d; };
const qOf = n => (n <= 106 ? n : 108);   // Qasim's bayt n in our numbering

test('LIC-34: 109 abyat — Qasim\'s 107 in their order and the two added abyat in their places, each two non-empty hemistichs', () => {
  assert.deepEqual(Object.keys(matn), Array.from({ length: N }, (_, i) => String(i + 1)));
  for (const [k, b] of Object.entries(matn)) { assert.ok(Array.isArray(b) && b.length === 2, 'bayt ' + k); for (const h of b) { assert.equal(typeof h, 'string'); assert.ok(h.trim().length > 3, `bayt ${k}: a hemistich is empty`); assert.equal(h, h.trim()); assert.ok(!/ {2}/.test(h), `bayt ${k}: a double space`); } }
  assert.equal(Q.abyat.length, 107);
  assert.deepEqual(Object.keys(meta.added).map(Number), ADDED); assert.deepEqual(Object.values(meta.added), ['maghni', 'maghni']);
  // the neighbours of the added abyat are Qasim's 106 and 107
  assert.ok(matn[106][0].startsWith(Q.abyat[105].a.split(' ')[0])); assert.ok(matn[108][0].startsWith(Q.abyat[106].a.split(' ')[0]));
});

test('LIC-34: Qasim\'s text byte for byte — a hemistich without his quotation typography is untouched; in the others only the marks «», the tatweel, the gap after a particle and the two standalone dashes are gone', () => {
  let same = 0, touched = 0; const abyatTouched = new Set();
  for (const a of Q.abyat) [a.a, a.b].forEach((src, h) => {
    const out = matn[qOf(a.n)][h];
    if (!/[\u00AB\u00BB\u0640]| - /.test(src)) { assert.equal(out, src, `bayt ${a.n}.${h + 1} has none of the marks and must be byte-identical`); same++; return; }
    touched++; abyatTouched.add(a.n);
    // every character that is not a mark or a space, in order, is the edition's
    const letters = t => t.replace(/[\u00AB\u00BB\u0640 -]/g, '');
    assert.equal(letters(out), letters(src), `bayt ${a.n}.${h + 1}: a letter or a sign changed`);
    assert.ok(!/[\u00AB\u00BB\u0640-]/.test(out), `bayt ${a.n}.${h + 1}: a mark is left`);
    // the only spaces taken out are those between a particle and the quotation it introduces (or inside the one cut word)
    const gone = src.replace(/[\u00AB\u00BB]/g, '').replace(/ - /g, ' ').split(' ').length - out.split(' ').length;
    const want = (src.match(/\u0640 \u00AB/g) || []).length + (src.match(/(^| )\u0648\u064E \u00AB/g) || []).length + (src.match(/\u0640\u00BB \u0640/g) || []).length;
    assert.equal(gone, want, `bayt ${a.n}.${h + 1}: ${gone} gaps closed, ${want} expected`);
  });
  assert.equal(same + touched, 214); assert.equal(touched, 86, 'hemistichs the rule touched'); assert.equal(abyatTouched.size, 54, 'abyat the rule touched');
  // the dashes: two in the edition, both in bayt 102, each alone between two words; none in our text
  assert.equal(Q.abyat.map(a => a.a + ' ' + a.b).join(' ').split(' - ').length - 1, 2); assert.equal(Q.abyat[101].b.split(' - ').length - 1, 2);
  assert.equal(matn[102][1], Q.abyat[101].b.replace(/ - /g, ' ')); assert.ok(!Object.values(matn).flat().some(h => h.includes('-')));
  // the edition's own punctuation is kept as it stands (reported to the owner; not ours to remove without his word)
  const count = ch => Object.values(matn).flat().join('').split(ch).length - 1, src = ch => Q.abyat.map(a => a.a + a.b).join('').split(ch).length - 1;
  for (const ch of ['\u060C', '\u061B', ':']) assert.equal(count(ch), src(ch), `«${ch}»`);
});

test('LIC-34: no Latin letter, no digit and no footnote mark in the text or in a variant; only Arabic letters, signs and the edition\'s punctuation', () => {
  const texts = [...Object.values(matn).flat(), ...[...V.variants, ...V.dropped].flatMap(v => [v.text, v.at])];
  for (const t of texts) {
    assert.ok(!/[A-Za-z0-9\u0660-\u0669\u06F0-\u06F9]/.test(t), 'a Latin letter or a digit in «' + t + '»');
    assert.ok(/^[\u0621-\u063A\u0641-\u0652 \u060C\u061B:]+$/.test(t), 'a character that is not of the poem in «' + t + '»');
  }
  // nothing of the editor's notes: the files hold only the fields named here
  for (const v of V.variants) assert.deepEqual(Object.keys(v), ['bayt', 'h', 'at', 'text', 'source']);
  for (const v of V.dropped) assert.deepEqual(Object.keys(v), ['bayt', 'h', 'at', 'text', 'source', 'verdict', 'reason', 'review']);
  assert.deepEqual(Object.keys(V), ['note', 'sources', 'variants', 'dropped']);
  for (const f of ['matn.json', 'variants.json', 'poem.json', 'added.json', 'source-review.json']) assert.ok(!/footnotes?"|qasim_footnotes|\\n/.test(fs.readFileSync(path.join(ROOT, DIR, f), 'utf8')), f);
});

test('LIC-34: the other word of دار المغني — 21 readings on 19 abyat of Qasim\'s text, each standing for a word of its hemistich; the source review decides which are shown', () => {
  const ALLV = [...V.variants, ...V.dropped].sort((a, b) => a.bayt - b.bayt || a.h - b.h);
  assert.equal(ALLV.length, 21); const every = [...new Set(ALLV.map(v => v.bayt))]; assert.equal(every.length, 19);
  assert.deepEqual(every, [8, 27, 37, 56, 58, 59, 63, 68, 74, 77, 79, 82, 88, 92, 93, 94, 98, 104, 108]);
  // verdict a: shown; verdict b: kept in `dropped` with the review's reason and date, shown nowhere
  assert.deepEqual(V.variants.map(v => [v.bayt, v.h]), ALLV.filter(v => verdict(v.bayt, v.h) === 'a').map(v => [v.bayt, v.h]));
  assert.deepEqual(V.dropped.map(v => [v.bayt, v.h]), ALLV.filter(v => verdict(v.bayt, v.h) === 'b').map(v => [v.bayt, v.h]));
  const counts = k => Object.values(RV.abyat).filter(r => r.verdict === k).length;
  assert.deepEqual([counts('a'), counts('b'), counts('c')], [12, 7, 2], 'the review\'s verdicts');
  assert.deepEqual([...new Set(V.dropped.map(v => v.bayt))], [8, 58, 63, 68, 82, 92, 93, 94]); assert.equal(V.dropped.length, 9, 'two on bayt 82; the first line of 93');
  assert.deepEqual(V.dropped.filter(v => v.bayt === 93).map(v => v.h), [1]); assert.deepEqual(V.variants.filter(v => v.bayt === 93).map(v => v.h), [2], '93 keeps its second line');
  assert.ok(V.variants.some(v => v.bayt === 74), '74: the other reading breaks the metre but is a manuscript\'s — its line stays');
  for (const v of V.dropped) { assert.equal(v.verdict, 'b'); assert.equal(v.reason, RV.abyat[v.bayt].note); assert.equal(v.review, RV.date); assert.ok(!/[A-Za-z]/.test(v.reason)); }
  const abyat = [...new Set(V.variants.map(v => v.bayt))]; assert.equal(V.variants.length, 12); assert.equal(abyat.length, 12);
  const bare = w => w.replace(/[\u060C\u061B:]/g, '');
  for (const v of ALLV) {
    assert.ok(!ADDED.includes(v.bayt)); assert.equal(v.source, 'maghni'); assert.ok([1, 2].includes(v.h));
    assert.ok(matn[v.bayt][v.h - 1].split(' ').map(bare).includes(v.at.split(' ')[0]), `bayt ${v.bayt}: «${v.at}» starts in hemistich ${v.h}`);
    assert.ok(v.text.split(' ').length <= 2, `bayt ${v.bayt}: the fewest words — «${v.text}»`); assert.notEqual(v.text, v.at);
    // `at` is our text's own word(s), vocalised as the matn has them, and stands exactly once in its hemistich (in the bayt for the one that crosses)
    const pool = (v.bayt === 63 ? matn[v.bayt].join(' ') : matn[v.bayt][v.h - 1]).split(' ').map(bare).join(' ');
    assert.equal(pool.split(v.at).length - 1, 1, `bayt ${v.bayt}: «${v.at}» once in «${pool}»`); assert.ok(/[\u064B-\u0652]/.test(v.at), 'vocalised');
  }
  assert.equal(V.variants.find(v => v.bayt === 27).text.normalize('NFC'), '\u064A\u064F\u062C\u064E\u0648\u0651\u0650\u062F\u0650'.normalize('NFC'));   // «يُجَوِّدِ», as that print has it
  assert.equal(V.variants.find(v => v.bayt === 27).at, '\u064A\u064F\u0635\u064E\u062D\u0651\u0650\u062D\u0650', 'for Qasim\'s «يُصَحِّحِ»');
  assert.deepEqual(V.sources.maghni, meta.edition.second);
  // what the site reads
  assert.deepEqual(Object.keys(T.variants).map(Number), abyat);
  for (const v of V.variants) assert.ok(T.variants[v.bayt].some(x => x.h === v.h && x.at === v.at && x.text === v.text && x.source === 'maghni'));
  assert.equal(Object.values(T.variants).flat().length, V.variants.length, 'no dropped reading reaches the site'); for (const v of V.dropped) assert.ok(!JSON.stringify(T).includes(`"${v.text}"`), `bayt ${v.bayt}: «${v.text}» is not in the site file`);
  // bayt 93: the copy's typing slip «ووزنزهم» is not a reading — the word without its waw was found only on that page too (dropped); the order is shown; the owner is told
  assert.deepEqual(ALLV.filter(v => v.bayt === 93).map(v => [v.h, v.at, v.text]), [[1, '\u0648\u064E\u0643\u064E\u0627\u0644\u064F\u0648\u0647\u064F\u0645\u0652', '\u0643\u0627\u0644\u0648\u0647\u0645'], [2, matn[93][1].split(' ').slice(3, 5).map(bare).join(' '), '\u0648\u064A\u0627 \u0648\u0647\u0627']]);
  for (const f of ['matn.json']) assert.ok(!fs.readFileSync(path.join(ROOT, DIR, f), 'utf8').includes('\u0648\u0648\u0632\u0646\u0632\u0647\u0645'), f + ': the slip is not in the text');
  assert.ok(!V.variants.some(v => v.text.includes('\u0648\u0648\u0632\u0646\u0632\u0647\u0645')) && !V.dropped.some(v => v.text.includes('\u0648\u0648\u0632\u0646\u0632\u0647\u0645')), 'nor a reading');
  // the notes for the owner: the review's, one for each of the 21, in Arabic
  assert.ok(meta.reviewFirst.includes(93)); assert.ok(meta.reviewNotes[93].includes('\u0648\u0648\u0632\u0646\u0632\u0647\u0645'), 'the note names the slip');
  assert.deepEqual(Object.keys(meta.reviewNotes).map(Number), meta.reviewFirst); for (const k of meta.reviewFirst) { assert.equal(meta.reviewNotes[k], RV.abyat[k].note, 'the review\'s note on ' + k); assert.ok(!/[A-Za-z]/.test(meta.reviewNotes[k]), 'in Arabic: it is shown to him'); }
  // a word that stands twice in its bayt is shown with the word before it, on both sides, by rule
  const dup = v => matn[v.bayt].join(' ').split(' ').map(bare).filter(w => w === v.at.split(' ').at(-1)).length > 1;
  assert.deepEqual(ALLV.filter(dup).map(v => v.bayt), [8, 104]);
  for (const v of ALLV.filter(dup)) { assert.equal(v.at.split(' ').length, 2); assert.equal(v.text.split(' ')[0], v.at.split(' ')[0], `bayt ${v.bayt}: the same word before, as our text has it`); assert.equal(matn[v.bayt][v.h - 1].split(' ').map(bare).join(' ').split(v.at).length - 1, 1); }
  assert.equal(V.dropped.find(v => v.bayt === 8).text.split(' ')[1], '\u0628\u062A\u0627'); assert.equal(V.variants.find(v => v.bayt === 104).at, matn[104][1].split(' ').slice(-2).join(' '));
  assert.deepEqual(T.added, { 107: 'maghni', 109: 'maghni' });
  assert.deepEqual(validate(json('schemas/poem-abyat.schema.json'), T), []);
});

test('LIC-34: names, editions and chapters — the chapters are the headings the four other books agree on, and tile 1…109', () => {
  assert.equal(meta.id, 'jazariyya'); assert.equal(meta.title, 'المقدمة الجزرية'); assert.equal(meta.short, 'الجزرية'); assert.equal(meta.author, 'ابن الجزري'); assert.equal(meta.by, 'للإمام ابن الجزري'); assert.equal(meta.group, 'tajweed');
  const E = meta.edition;
  assert.equal(E.editor, Q.edition.editor); assert.equal(E.print, Q.edition.edition); assert.equal(E.year, Q.edition.year); assert.equal(E.rights, Q.edition.rights); assert.equal(E.shamela, 'https://shamela.ws/book/581');
  assert.equal(E.second.id, 'maghni'); assert.equal(E.second.short, 'دار المغني'); assert.match(E.second.publisher, /^دار المغني/); assert.equal(E.second.print, 'الطبعة الأولى'); assert.match(E.second.year, /^١٤٢٢ هـ/); assert.equal(E.second.shamela, 'https://shamela.ws/book/12093');
  const C = meta.chapters; assert.equal(C.length, 18);
  let next = 1; C.forEach((c, i) => { assert.equal(c.n, i + 1); assert.equal(c.from, next); assert.ok(c.to >= c.from); assert.ok(c.name && c.short); next = c.to + 1; }); assert.equal(next, N + 1);
  // CHAPTERS (owner, 2026-12-25: «استخدم اسماء الابواب المتفق عليها»): the headings the four other books agree on —
  // `agreed` of the review's `headings` — not the edition's «في …» headings; each name is the review's own string
  const H = RV.headings, agreed = H.flatMap(h => (h.agreed === 'no agreed name' ? [] : h.agreed.split(' + ').map(p => p.replace(/ \(\d+–\d+\)$/, ''))));
  assert.deepEqual(C.map(c => c.name), agreed); assert.equal(H.length, Q.chapters.length + 1, 'a finding for each stretch the edition heads, and for 1–8');
  assert.deepEqual(C.map(c => c.short), C.map(c => c.name.replace(/^باب /, '')), 'the short name: without «باب »'); assert.ok(C.slice(1, -1).every(c => c.name.startsWith('باب ')));
  assert.deepEqual([C[0], C.at(-1)].map(c => c.name), ['المقدمة', 'خاتمة']);
  for (const c of C) { assert.deepEqual(Object.keys(c), ['n', 'name', 'short', 'from', 'to'], 'no `by` mark on a chapter'); assert.match(c.name, /^[\u0621-\u063A\u0641-\u064A ]+$/); assert.ok(!Q.chapters.some(q => q.title === c.name), 'not the edition\'s heading'); }
  // where the chapters differ from the edition's stretches: 45–51 stay under «باب اللامات», 60–64 are two chapters
  const range = n => [C[n - 1].name, C[n - 1].from, C[n - 1].to];
  assert.deepEqual(range(7), ['باب اللامات', 44, 51]); assert.deepEqual(range(9), ['باب التحذيرات', 60, 61]); assert.deepEqual(range(10), ['باب النون والميم المشددتين والميم الساكنة', 62, 64]); assert.deepEqual(range(8), ['باب الضاد والظاء', 52, 59]);
  const F = meta.chaptersFrom; assert.match(F.decision, /2026-12-25: «استخدم اسماء الابواب المتفق عليها»/); assert.match(F.rule, /not the «في …» headings of the edition followed/);
  assert.deepEqual(F.books.map(b => b[0]), ['maghni', 'rawda', 'fath', 'wafi']); for (const [, t, u] of F.books) assert.ok(meta.sourceReview.sources.some(x => x[0] === t && x[1] === u), t);
  assert.deepEqual(F.folded.map(x => [x.abyat, x.under]), [['45–51', 'باب اللامات']]); assert.match(F.folded[0].why, /three of the four/); assert.deepEqual(F.split, ['60–64']);
  // the evidence: under «اللامات» three of the four books have no heading of their own over 45–51; each chapter's name stands in at least one of the four books' headings over its abyat (without vowel signs)
  const bare = t => t.replace(/[\u064B-\u0652]/g, ''), of = h => [h.maghni, h.rawda, h.fath, h.wafi];
  assert.equal(of(H.find(h => h.abyat === '45–51')).filter(t => t.startsWith('(no heading')).length, 3);
  const loose = [];
  for (const c of C.slice(1)) { const hs = H.filter(h => { const [f, t = f] = h.abyat.split('–').map(Number); return f <= c.to && t >= c.from; }); if (!hs.some(h => of(h).some(t => bare(t).includes(c.short)))) loose.push(c.name); }
  console.log('# jazariyya chapters: names not found letter for letter in a book\'s heading (the review\'s common form of several): ' + (loose.join('، ') || 'none'));
  assert.ok(loose.length <= 2, loose.join('، '));
  assert.deepEqual(meta.sourceReview.headings, H);
  assert.equal(C.at(-1).to, 109, 'the two added abyat stand in the closing chapter');
  assert.equal(new Set(C.map(c => c.short)).size, 18, 'no two chapters share a short name (the random exam\'s chips)');
  for (const c of C) assert.ok(!/[\u064B-\u0652\[\]]/.test(c.short), c.short);
  assert.deepEqual(T.chapters, C.map(({ n, name, short, from, to }) => ({ n, name, short, from, to })));
});

test('LIC-34, DATA-17: the review state is poem.json\'s — every bayt has one; the owner\'s first list is the 19 variant abyat and the two added; the site file is the importer\'s, byte for byte', () => {
  assert.deepEqual(Object.keys(meta.review).map(Number), Array.from({ length: N }, (_, i) => i + 1));
  for (const v of Object.values(meta.review)) assert.ok(v === 'pending' || v === 'verified' || (v && typeof v === 'object'));
  assert.deepEqual(T.review, meta.review); assert.deepEqual(T.source.verifiedAgainst, meta.verifiedAgainst ?? null);
  console.log(`# jazariyya: ${PENDING.length} abyat pending, text ${VERIFIED ? 'verified' : 'not verified'}`);
  assert.deepEqual(meta.reviewFirst, [...new Set([...V.variants.map(v => v.bayt), ...V.dropped.map(v => v.bayt), ...ADDED])].sort((a, b) => a - b)); assert.equal(meta.reviewFirst.length, 21, 'what he still confirms against the print: all 21, a dropped line or not');
  // the source review checked online copies: it verifies nothing — every bayt keeps its state, the gate stays closed
  assert.equal(PENDING.length, N); assert.equal(meta.verifiedAgainst, undefined); assert.ok(!VERIFIED);
  assert.deepEqual(json('site/data/review.json').poems, [{ id: 'jazariyya', first: meta.reviewFirst, notes: meta.reviewNotes }]);
  assert.equal(tool('review-list.mjs', '--check').status, 0);
  // text and hash
  assert.deepEqual(T.abyat, matn); assert.equal(T.source.sha256, crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, DIR, 'matn.json'))).digest('hex')); assert.equal(T.source.file, 'poems/jazariyya/matn.json');
  assert.deepEqual(T.source.edition, meta.edition); assert.equal(T.schema, 'poem-abyat'); assert.equal(T.id, 'jazariyya');
  const r = tool('import-poem.mjs', 'jazariyya', '--check'); assert.equal(r.status, 0, r.stderr);
  // the list of poems: after the Tuhfa, in the same hub section; its sharh (CNT-06) and its exam (EX-43)
  const P = json('site/data/poems.json');
  assert.deepEqual(P.poems.map(p => p.id), ['tuhfa', 'jazariyya']);
  assert.deepEqual(P.poems[1], { id: 'jazariyya', group: 'tajweed', title: meta.title, short: meta.short, by: meta.by, exam: true, sharh: true, sharhPrecache: false, makharij: true, audio: false });   // (OFF-05b: its sharh is kept once read)
  assert.equal(P.poems[0].group, 'tajweed'); assert.deepEqual(P.groups, [{ id: 'tajweed', title: 'متون التجويد' }]);
  // the release gate follows poem.json: an unverified text does not reach a release, whatever is accepted for «قيد
  // المراجعة»; pending abyat block it unless that is accepted
  const g = tool('release-check.mjs', '--accept-review');
  assert.equal(/jazariyya: the text is not verified against its edition/.test(g.stderr), !VERIFIED); if (!VERIFIED) assert.equal(g.status, 1);
  const g2 = tool('release-check.mjs'); assert.equal(/jazariyya: abyat .* not verified/.test(g2.stderr), PENDING.length > 0);
  assert.doesNotMatch(g.stderr + g2.stderr, /tuhfa/, 'the Tuhfa\'s gate is as it was');
});

test('LIC-34: the three source files are what tools/build-jazariyya.mjs writes — from the repository alone, and from both inputs where the second is at hand', () => {
  let r = tool('build-jazariyya.mjs', '--check'); assert.equal(r.status, 0, r.stdout + r.stderr);
  if (fs.existsSync(DIFF)) { r = tool('build-jazariyya.mjs', '--diff', DIFF, '--check'); assert.equal(r.status, 0, r.stdout + r.stderr); }
  assert.equal(tool('build-jazariyya.mjs').status, 1, 'without --check it needs the second input');
  // on a copy (--root): a changed letter of the text is caught without the second input
  const d = tmpRoot(), f = path.join(d, DIR, 'matn.json');
  try {
    assert.equal(tool('build-jazariyya.mjs', '--check', '--root', d).status, 0);
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('\u064A\u064E\u0642\u064F\u0648\u0644\u064F', '\u064A\u064E\u0642\u064F\u0648\u0644\u064E'));   // «يَقُولُ» → «يَقُولَ» in bayt 1
    r = tool('build-jazariyya.mjs', '--check', '--root', d); assert.equal(r.status, 1); assert.match(r.stderr, /matn\.json is not what/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('DATA-17, LIC-34: the review state follows the text, not the number — a bayt whose text changed goes back to pending, and the record of the whole text is dropped', t => {
  if (!fs.existsSync(DIFF)) return t.skip('the second input is kept outside Git: the builder cannot write without it');
  const d = tmpRoot(), pj = path.join(d, DIR, 'poem.json'), mj = path.join(d, DIR, 'matn.json'), rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
  const build = () => { const r = tool('build-jazariyya.mjs', '--diff', DIFF, '--root', d); assert.equal(r.status, 0, r.stdout + r.stderr); };
  try {
    // the owner has read abyat 5 and 102 and the whole text is recorded as verified
    const rec = { edition: 'x', verifier: 'y', date: '2026-12-26' }, p0 = rd(pj); p0.review[5] = 'verified'; p0.review[102] = { state: 'verified', by: 'y' }; p0.verifiedAgainst = rec; fs.writeFileSync(pj, JSON.stringify(p0));
    build();
    assert.equal(rd(pj).review[5], 'verified'); assert.deepEqual(rd(pj).review[102], { state: 'verified', by: 'y' }); assert.deepEqual(rd(pj).verifiedAgainst, rec, 'the text is the same: what was recorded is kept');
    assert.equal(Object.values(rd(pj).review).filter(v => v === 'pending').length, Object.values(p0.review).filter(v => v === 'pending').length);
    // the text of bayt 5 that was verified was another text (as when a rule of the builder changes it)
    const m0 = rd(mj); m0[5] = [m0[5][0] + '\u060C', m0[5][1]]; fs.writeFileSync(mj, JSON.stringify(m0));
    build();
    assert.equal(rd(pj).review[5], 'pending', 'bayt 5 is to be read again'); assert.deepEqual(rd(pj).review[102], { state: 'verified', by: 'y' }, 'bayt 102 did not change');
    assert.equal(rd(pj).verifiedAgainst, undefined, 'the whole text is no longer the text that was verified');
    assert.deepEqual(rd(mj)[5], matn[5], 'and the text is the builder\'s again');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  // nothing tracked was written
  assert.equal(tool('build-jazariyya.mjs', '--check').status, 0);
});

test('LIC-34, MTN-02: the fixed pages — a bayt takes a row more for each line under it, no page holds more than its rows, every bayt is on one page', () => {
  const pages = paginate(T);
  const rows = pg => pg.reduce((k, r) => k + (r[0] === 't' ? 2 : r[0] === 'b' ? 1 + (T.added?.[r[1]] ? 1 : (T.variants?.[r[1]] || []).length) : 1), 0);
  assert.equal(rowsOf(T, 1), 1); assert.equal(rowsOf(T, 27), 2); assert.equal(rowsOf(T, 107), 2); assert.equal(rowsOf(T, 82), 1, 'its two other words were dropped: no line'); assert.equal(rowsOf(T, 93), 2, 'one of its two lines is left');
  assert.equal(rowsOf({ variants: { 5: [{}, {}] } }, 5), 3, 'two other words: two lines');
  for (const [i, pg] of pages.entries()) { assert.ok(rows(pg) <= ROWS, `page ${i + 1}: ${rows(pg)} rows`); assert.notEqual(pg.at(-1)[0], 'h', 'a chapter title never ends a page'); }
  assert.deepEqual(pages.flat().filter(r => r[0] === 'b').map(r => r[1]), Array.from({ length: N }, (_, i) => i + 1));
  assert.equal(pageOfBayt(pages, 1), 1); assert.equal(pageOfBayt(pages, 109), pages.length); assert.equal(pages.length, PAGES_N);
  assert.equal(noted(T, 107), 'a'); assert.equal(noted(T, 109), 'a'); assert.equal(noted(T, 27), 'v'); assert.equal(noted(T, 108), 'v'); assert.equal(noted(T, 1), '');
  assert.equal(Object.keys(T.abyat).filter(b => noted(T, b)).length, new Set(V.variants.map(v => v.bayt)).size + ADDED.length); assert.equal(noted(T, 8), '', 'a dropped line is no line');
  // the Tuhfa has no such line: its pages are what they were
  const tu = json('site/data/tuhfa/abyat.json'); assert.ok(Object.keys(tu.abyat).every(b => !noted(tu, b))); assert.equal(paginate(tu).length, 6);
  // the words of the two lines
  assert.equal(M.variant('يُجَوِّدِ', 'يُصَحِّحِ', 'دار المغني'), 'في طبعة دار المغني: «يُجَوِّدِ» بدل «يُصَحِّحِ»'); assert.equal(M.added('دار المغني'), 'ليس في نص الطبعة المعتمدة؛ وهو في طبعة دار المغني وبعض الشروح');
});

// ---------- TST-122: the source review of 2026-12-25 and the sharh ----------
test('LIC-34: the two added abyat are added.json\'s — fully vocalised, each hemistich with the page it was copied from; the builder reads them without the private input', () => {
  assert.deepEqual(AD.abyat.map(x => x.after), [106, 107]); assert.deepEqual(AD.abyat.map(x => x.text), ADDED.map(b => matn[b]));
  // the text, by its hash (the strings were copied from the review's result by the builder, never typed — nor here)
  assert.equal(sha(JSON.stringify(ADDED.map(b => matn[b]))), '05c92f9d7b162edeafb881f44f8ac5fc9c8f4d8cc3fb225392b5b3049f089b1f');
  for (const b of ADDED) for (const h of matn[b]) { assert.ok(h.split(' ').every(w => /[\u064B-\u0652]/.test(w)), `bayt ${b}: every word carries its signs — «${h}»`); assert.match(h, /^[\u0621-\u063A\u0641-\u0652 ]+$/); }
  assert.ok(matn[107][0].endsWith('\u0641\u0650\u064A \u0627\u0644\u0652\u0639\u064E\u062F\u064E\u062F\u0652'), '107: «فِي الْعَدَدْ»'); assert.ok(!matn[107][0].includes('\u0628\u0627\u0644\u0639\u062F\u062F'));
  assert.ok(matn[109][0].endsWith('\u0648\u064E\u0622\u0644\u0650\u0647\u0650'), '109: «وَآلِهِ», the madda the copy had lost');
  for (const x of AD.abyat) {
    assert.equal(x.in, 'maghni'); assert.deepEqual(x.from.map(f => f.h), [1, 2]);
    for (const f of x.from) assert.match(f.url, /^https:\/\/shamela\.ws\/book\/\d+\/\d+$/);
    for (const r of x.replaced) { assert.notEqual(r.was, x.text[r.h - 1]); assert.equal(x.from[r.h - 1].url, 'https://shamela.ws/book/21580/85', 'a corrected hemistich is from «فتح رب البرية»'); }
    assert.ok(x.witnesses.some(w => w[1] === 'https://shamela.ws/book/17065/136'), '«الروضة الندية» has it too');
  }
  assert.deepEqual(AD.abyat.map(x => x.replaced.map(r => r.h)), [[1], [1, 2]]);
  assert.deepEqual(meta.edition.addedFrom.shamela, 'https://shamela.ws/book/21580/85'); assert.equal(meta.edition.addedFrom.title, AD.abyat[0].from[0].title); assert.deepEqual(T.source.edition.addedFrom, meta.edition.addedFrom);
  assert.deepEqual(meta.added, { 107: 'maghni', 109: 'maghni' }, 'the print that has them is still named');
  // on a copy: a changed letter of an added bayt is caught with no second input, and so is a missing page
  const d = tmpRoot(), f = path.join(d, DIR, 'added.json');
  try {
    const a = JSON.parse(fs.readFileSync(f, 'utf8')); a.abyat[1].text[0] = a.abyat[1].text[0].replace('\u0622', '\u0627'); fs.writeFileSync(f, JSON.stringify(a));
    let r = tool('build-jazariyya.mjs', '--check', '--root', d); assert.equal(r.status, 1); assert.match(r.stderr, /matn\.json is not what/);
    delete a.abyat[1].from; fs.writeFileSync(f, JSON.stringify(a)); r = tool('build-jazariyya.mjs', '--check', '--root', d); assert.equal(r.status, 1); assert.match(r.stderr, /does not say the page/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('LIC-34: poem.json records the source review — its date, the books read with their Shamela addresses, the verdict of each of the 21 — and that it was not the print', () => {
  const R = meta.sourceReview; assert.equal(R.date, '2026-12-25'); assert.equal(R.date, RV.date); assert.match(R.against, /online copies.*not a printed book/);
  assert.deepEqual(Object.keys(R.abyat).map(Number), meta.reviewFirst);
  for (const [k, v] of Object.entries(R.abyat)) assert.deepEqual(v, RV.abyat[k].lines ? { verdict: RV.abyat[k].verdict, lines: RV.abyat[k].lines } : RV.abyat[k].verdict);
  assert.deepEqual(R.abyat[93], { verdict: 'a', lines: [{ h: 1, verdict: 'b' }, { h: 2, verdict: 'a' }] }); assert.equal(R.abyat[107], 'c'); assert.equal(R.abyat[109], 'c');
  for (const [t, u] of R.sources) { assert.ok(t); assert.match(u, /^https:\/\/shamela\.ws\/book\/\d+$/); }
  assert.equal(new Set(R.sources.map(s => s[1])).size, R.sources.length);
  for (const r of Object.values(RV.abyat)) for (const [, u] of r.sources) assert.ok(R.sources.some(s => u.startsWith(s[1] + '/')), u);
  for (const b of ['https://shamela.ws/book/581', 'https://shamela.ws/book/12093', 'https://shamela.ws/book/17065', 'https://shamela.ws/book/21580']) assert.ok(R.sources.some(s => s[1] === b), b);
  // a verdict changed in the input changes what is shown: on a copy, bayt 27's line is dropped by a `b`
  const d = tmpRoot(), f = path.join(d, DIR, 'source-review.json');
  try {
    const x = JSON.parse(fs.readFileSync(f, 'utf8')); x.abyat[27].verdict = 'b'; fs.writeFileSync(f, JSON.stringify(x));
    let r = tool('build-jazariyya.mjs', '--check', '--root', d); assert.equal(r.status, 1, 'the committed files no longer follow the review'); assert.match(r.stderr, /variants\.json|dropped/);
    x.abyat[27].verdict = 'c'; fs.writeFileSync(f, JSON.stringify(x)); r = tool('build-jazariyya.mjs', '--check', '--root', d); assert.equal(r.status, 1); assert.match(r.stderr, /no verdict a or b|verdict c is for the added/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('CNT-06: the sharh of the Jazariyya — ours and unreviewed, every bayt explained, every chapter that can have an example has one, every source a Shamela page; the site file is the importer\'s', () => {
  assert.equal(SHS.by, 'ours'); assert.equal(SHS.review, 'unreviewed'); assert.equal(SHS.checked, '2026-12-25'); assert.match(SHS.note, /not taken from a published sharh/); assert.match(SHS.note, /Not yet reviewed by the owner or a teacher/);
  assert.deepEqual(Object.keys(SHS.abyat), Object.keys(matn)); assert.deepEqual(Object.keys(SH.abyat), Object.keys(matn));
  assert.equal(SH.schema, 'poem-sharh'); assert.equal(SH.id, 'jazariyya'); assert.equal(SH.by, 'ours'); assert.equal(SH.review, 'unreviewed'); assert.equal(SH.source.sha256, sha(fs.readFileSync(path.join(ROOT, DIR, 'sharh.json'))));
  const books = new Set();
  for (const [k, e] of Object.entries(SH.abyat)) {
    assert.ok(e.m.length > 30, `bayt ${k} has an explanation`); assert.ok(e.m.length <= 700, `bayt ${k}: ${e.m.length} characters`); assert.doesNotMatch(e.m, /\[\[|\]\]|[A-Za-z]/, `bayt ${k}: no token and no Latin letter is left`);
    assert.ok(e.src?.length >= 1 && e.src.length <= 3, `bayt ${k}: its sources`);
    for (const [t, u] of e.src) { assert.match(u, /^https:\/\/shamela\.ws\/book\/\d+\/\d+$/); books.add(t.replace(/ \([^)]*\)$/, '')); }
    for (const x of e.ex || []) { assert.match(x.ref, /^\d+:\d+:\d+(-\d+)?$/); assert.ok(x.w && x.note); assert.doesNotMatch(x.note, /\[\[|[A-Za-z]/); }
  }
  // the note names the books the links cite, and no other
  for (const b of books) assert.ok(SHS.note.includes(`«${b}»`), b); assert.equal((SHS.note.match(/«[^»]+»/g) || []).length - 2, books.size, 'the two other quotations are the owner\'s words and «not reviewed»');
  // chapters: the opening and the close have no Quran example to give; every chapter between them has at least one
  const withEx = c => { let k = 0; for (let b = c.from; b <= c.to; b++) k += SH.abyat[b].ex?.length || 0; return k; };
  const none = meta.chapters.filter(c => !withEx(c)).map(c => c.n); console.log(`# jazariyya sharh: ${Object.values(SH.abyat).reduce((k, e) => k + (e.ex?.length || 0), 0)} examples; chapters without one: ${none.join(', ') || 'none'}`);
  assert.ok(none.every(k => k === 1 || k === 18), 'chapters without an example: ' + none.join(', '));
  let r = tool('import-poem-sharh.mjs', 'jazariyya', '--check'); assert.equal(r.status, 0, r.stderr);
  assert.match(json('package.json').scripts.validate, /import-poem-sharh\.mjs --all --check/, 'and `npm run validate` checks it');
  // what quotes a bayt the review corrected is the corrected text (nothing depends on the old word numbering of 107 / 109)
  for (const b of ADDED) assert.ok(!JSON.stringify(SH.abyat[b]).includes(AD.abyat[ADDED.indexOf(b)].replaced[0].was));
  // the exam (EX-43) names words of 107 and 109 by number in its last chain: it is the importer's file from this very text — a
  // text that changes makes it stale, and `--check` fails until it is written again
  assert.equal(json('site/data/exams/jazariyya.json').source.text, T.source.sha256); r = tool('import-poem-exam.mjs', 'jazariyya', '--check'); assert.equal(r.status, 0, r.stderr);
});

test('CNT-06: tools/set-poem-sharh.mjs swaps the content in one command — the same entries give the same two files; a typed verse in the new content stops it', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-jsh-')), cp = f => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(d, f)); };
  try {
    for (const f of [DIR + 'poem.json', DIR + 'matn.json', DIR + 'sharh.json', 'site/data/poems.json', 'site/data/jazariyya/abyat.json', 'site/data/tuhfa/abyat.json']) cp(f);
    const merged = path.join(d, 'merged.json'); fs.writeFileSync(merged, JSON.stringify({ abyat: SHS.abyat }));
    let r = tool('set-poem-sharh.mjs', 'jazariyya', merged, '--checked', SHS.checked, '--root', d); assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const f of [DIR + 'sharh.json', 'site/data/jazariyya/sharh.json']) assert.ok(fs.readFileSync(path.join(d, f)).equals(fs.readFileSync(path.join(ROOT, f))), f + ' is byte-identical');
    const x = { abyat: structuredClone(SHS.abyat) }; x.abyat[1].m += ' «' + matn[1][0] + '»'; fs.writeFileSync(merged, JSON.stringify(x));
    r = tool('set-poem-sharh.mjs', 'jazariyya', merged, '--checked', SHS.checked, '--root', d); assert.equal(r.status, 1); assert.match(r.stderr, /typed by hand — use \[\[m:jazariyya:N\|…\]\]/);
    assert.equal(tool('set-poem-sharh.mjs', 'jazariyya', merged, '--root', d).status, 1, 'the date of the second reading is asked for');
    assert.equal(tool('set-poem-sharh.mjs', 'tuhfa', merged, '--checked', SHS.checked, '--root', d).status, 1, 'the Tuhfa\'s sharh is not written by it');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
