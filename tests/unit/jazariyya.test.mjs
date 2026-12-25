// TST-121: the text of «المقدمة الجزرية» (LIC-34) — built by tools/build-jazariyya.mjs from the edition's text
// (data/source/poems/jazariyya/text-qasim.json, Shamela book 581) and the comparison with دار المغني's print (kept
// outside Git), never typed. This file reads the source and the outputs with code of its own.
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
const DIFF = process.env.JAZARIYYA_DIFF || '/home/claude/private-sources/jazariyya/jazariyya-diff.json';   // not in Git
const ADDED = [107, 109], N = 109;
// what the owner has recorded so far, read from poem.json: the tests hold whether the poem is verified or not
const PENDING = Object.keys(meta.review).filter(k => meta.review[k] !== 'verified').map(Number);
const VERIFIED = !!(meta.verifiedAgainst?.edition && meta.verifiedAgainst?.verifier && meta.verifiedAgainst?.date);
// a copy of the poem's source folder laid out like the repository: no test writes to a tracked file
const tmpRoot = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-jaz-')); fs.cpSync(path.join(ROOT, DIR), path.join(d, DIR), { recursive: true }); return d; };
const qOf = n => (n <= 106 ? n : 108);   // Qasim's bayt n in our numbering

test('LIC-34: 109 abyat — Qasim\'s 107 in their order and the two of دار المغني in their places, each two non-empty hemistichs', () => {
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
  const texts = [...Object.values(matn).flat(), ...V.variants.flatMap(v => [v.text, v.at])];
  for (const t of texts) {
    assert.ok(!/[A-Za-z0-9\u0660-\u0669\u06F0-\u06F9]/.test(t), 'a Latin letter or a digit in «' + t + '»');
    assert.ok(/^[\u0621-\u063A\u0641-\u0652 \u060C\u061B:]+$/.test(t), 'a character that is not of the poem in «' + t + '»');
  }
  // nothing of the editor's notes: the files hold only the fields named here
  for (const v of V.variants) assert.deepEqual(Object.keys(v), ['bayt', 'h', 'at', 'text', 'source']);
  assert.deepEqual(Object.keys(V), ['note', 'sources', 'variants']);
  for (const f of ['matn.json', 'variants.json', 'poem.json']) assert.ok(!/footnotes?"|qasim_footnotes|\\n/.test(fs.readFileSync(path.join(ROOT, DIR, f), 'utf8')), f);
});

test('LIC-34: the other word of دار المغني — 21 variants on 19 abyat of Qasim\'s text, each standing for a word of its hemistich', () => {
  assert.equal(V.variants.length, 21); const abyat = [...new Set(V.variants.map(v => v.bayt))]; assert.equal(abyat.length, 19);
  assert.deepEqual(abyat, [8, 27, 37, 56, 58, 59, 63, 68, 74, 77, 79, 82, 88, 92, 93, 94, 98, 104, 108]);
  const bare = w => w.replace(/[\u060C\u061B:]/g, '');
  for (const v of V.variants) {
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
  // bayt 93: the copy's typing slip «ووزنزهم» is not a reading — only the word without its waw, and the order, are shown; the owner is told
  assert.deepEqual(V.variants.filter(v => v.bayt === 93).map(v => [v.h, v.at, v.text]), [[1, '\u0648\u064E\u0643\u064E\u0627\u0644\u064F\u0648\u0647\u064F\u0645\u0652', '\u0643\u0627\u0644\u0648\u0647\u0645'], [2, matn[93][1].split(' ').slice(3, 5).map(bare).join(' '), '\u0648\u064A\u0627 \u0648\u0647\u0627']]);
  for (const f of ['variants.json', 'matn.json']) assert.ok(!fs.readFileSync(path.join(ROOT, DIR, f), 'utf8').includes('\u0648\u0648\u0632\u0646\u0632\u0647\u0645'), f + ': the slip is not in the data');
  assert.ok(meta.reviewFirst.includes(93)); assert.ok(meta.reviewNotes[93].includes('\u0648\u0648\u0632\u0646\u0632\u0647\u0645'), 'the note names the slip'); for (const k of [58, 93, 107, 109]) { assert.ok(meta.reviewNotes[k], 'a note for the owner on ' + k); assert.ok(!/[A-Za-z]/.test(meta.reviewNotes[k]), 'in Arabic: it is shown to him'); }
  // a word that stands twice in its bayt is shown with the word before it, on both sides, by rule
  const dup = v => matn[v.bayt].join(' ').split(' ').map(bare).filter(w => w === v.at.split(' ').at(-1)).length > 1;
  assert.deepEqual(V.variants.filter(dup).map(v => v.bayt), [8, 104]);
  for (const v of V.variants.filter(dup)) { assert.equal(v.at.split(' ').length, 2); assert.equal(v.text.split(' ')[0], v.at.split(' ')[0], `bayt ${v.bayt}: the same word before, as our text has it`); assert.equal(matn[v.bayt][v.h - 1].split(' ').map(bare).join(' ').split(v.at).length - 1, 1); }
  assert.equal(V.variants.find(v => v.bayt === 8).text.split(' ')[1], '\u0628\u062A\u0627'); assert.equal(V.variants.find(v => v.bayt === 104).at, matn[104][1].split(' ').slice(-2).join(' '));
  assert.deepEqual(T.added, { 107: 'maghni', 109: 'maghni' });
  assert.deepEqual(validate(json('schemas/poem-abyat.schema.json'), T), []);
});

test('LIC-34: names, editions and chapters — the chapters are the edition\'s headings and tile 1…109', () => {
  assert.equal(meta.id, 'jazariyya'); assert.equal(meta.title, 'المقدمة الجزرية'); assert.equal(meta.short, 'الجزرية'); assert.equal(meta.author, 'ابن الجزري'); assert.equal(meta.by, 'للإمام ابن الجزري'); assert.equal(meta.group, 'tajweed');
  const E = meta.edition;
  assert.equal(E.editor, Q.edition.editor); assert.equal(E.print, Q.edition.edition); assert.equal(E.year, Q.edition.year); assert.equal(E.rights, Q.edition.rights); assert.equal(E.shamela, 'https://shamela.ws/book/581');
  assert.equal(E.second.id, 'maghni'); assert.equal(E.second.short, 'دار المغني'); assert.match(E.second.publisher, /^دار المغني/); assert.equal(E.second.print, 'الطبعة الأولى'); assert.match(E.second.year, /^١٤٢٢ هـ/); assert.equal(E.second.shamela, 'https://shamela.ws/book/12093');
  const C = meta.chapters; assert.equal(C.length, 18);
  let next = 1; C.forEach((c, i) => { assert.equal(c.n, i + 1); assert.equal(c.from, next); assert.ok(c.to >= c.from); assert.ok(c.name && c.short); next = c.to + 1; }); assert.equal(next, N + 1);
  // the headings as they stand in the edition, in its order, each over the same abyat (renumbered)
  assert.deepEqual(C.slice(1).map(c => c.name), Q.chapters.map(c => c.title));
  assert.deepEqual(C.slice(1).map(c => c.from), Q.chapters.map(c => qOf(c.first)));
  assert.deepEqual(C[0], { n: 1, name: 'المقدمة', short: 'المقدمة', from: 1, to: 8, by: 'ours' }, 'abyat 1–8 have no heading in the edition: named by us, and marked');
  assert.deepEqual(C.filter(c => c.by === 'editor').map(c => c.name), Q.chapters.filter(c => c.title.startsWith('[')).map(c => c.title));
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
  assert.deepEqual(meta.reviewFirst, [...new Set([...V.variants.map(v => v.bayt), ...ADDED])].sort((a, b) => a - b)); assert.equal(meta.reviewFirst.length, 21);
  assert.deepEqual(json('site/data/review.json').poems, [{ id: 'jazariyya', first: meta.reviewFirst, notes: meta.reviewNotes }]);
  assert.equal(tool('review-list.mjs', '--check').status, 0);
  // text and hash
  assert.deepEqual(T.abyat, matn); assert.equal(T.source.sha256, crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, DIR, 'matn.json'))).digest('hex')); assert.equal(T.source.file, 'poems/jazariyya/matn.json');
  assert.deepEqual(T.source.edition, meta.edition); assert.equal(T.schema, 'poem-abyat'); assert.equal(T.id, 'jazariyya');
  const r = tool('import-poem.mjs', 'jazariyya', '--check'); assert.equal(r.status, 0, r.stderr);
  // the list of poems: after the Tuhfa, in the same hub section, no exam and no sharh yet
  const P = json('site/data/poems.json');
  assert.deepEqual(P.poems.map(p => p.id), ['tuhfa', 'jazariyya']);
  assert.deepEqual(P.poems[1], { id: 'jazariyya', group: 'tajweed', title: meta.title, short: meta.short, by: meta.by, exam: false, sharh: false, audio: false });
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
  assert.equal(rowsOf(T, 1), 1); assert.equal(rowsOf(T, 27), 2); assert.equal(rowsOf(T, 107), 2); assert.equal(rowsOf(T, 82), 3, 'two other words: two lines'); assert.equal(rowsOf(T, 93), 3);
  for (const [i, pg] of pages.entries()) { assert.ok(rows(pg) <= ROWS, `page ${i + 1}: ${rows(pg)} rows`); assert.notEqual(pg.at(-1)[0], 'h', 'a chapter title never ends a page'); }
  assert.deepEqual(pages.flat().filter(r => r[0] === 'b').map(r => r[1]), Array.from({ length: N }, (_, i) => i + 1));
  assert.equal(pageOfBayt(pages, 1), 1); assert.equal(pageOfBayt(pages, 109), pages.length); assert.equal(pages.length, 12);
  assert.equal(noted(T, 107), 'a'); assert.equal(noted(T, 109), 'a'); assert.equal(noted(T, 27), 'v'); assert.equal(noted(T, 108), 'v'); assert.equal(noted(T, 1), '');
  assert.equal(Object.keys(T.abyat).filter(b => noted(T, b)).length, 21);
  // the Tuhfa has no such line: its pages are what they were
  const tu = json('site/data/tuhfa/abyat.json'); assert.ok(Object.keys(tu.abyat).every(b => !noted(tu, b))); assert.equal(paginate(tu).length, 6);
  // the words of the two lines
  assert.equal(M.variant('يُجَوِّدِ', 'يُصَحِّحِ', 'دار المغني'), 'في طبعة دار المغني: «يُجَوِّدِ» بدل «يُصَحِّحِ»'); assert.equal(M.added('دار المغني'), 'من طبعة دار المغني، وليس في نص الطبعة المعتمدة');
});
