// TST-120: a poem is data (MAT-08, DATA-67, MTN-10). The Tuhfa comes out of the generalised tools byte for byte as it
// was; a second poem — the fixture `fx` of tests/fixtures/poem/, 5 abyat in 2 chapters, never shipped — goes through
// the importers, the refs, the pages' logic and the exam code with no line of code of its own.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseRef, resolveRef, splitInline, baytRef, itemRefs } from '../../site/assets/js/core/refs.js';
import { itemHtml, itemText, answerLines, itemNumber, baytNumbers } from '../../site/assets/js/core/render.js';
import { paginate, pageOfBayt, ROWS } from '../../site/assets/js/core/matn-logic.js';
import { normalizeExam, poemOf, answerNumbers } from '../../site/assets/js/core/content.js';
import { buildPool, inRange } from '../../site/assets/js/core/random-logic.js';
import { parseBackup } from '../../site/assets/js/core/backup.js';
import { validate } from '../../site/assets/js/core/schema.js';
import { lettersRef } from '../../site/assets/js/types/first-letters.js';
import { opening } from '../../site/assets/js/types/order-verses.js';
import randomNumber from '../../site/assets/js/types/random-number.js';
import whichNumber from '../../site/assets/js/types/which-number.js';
import { loadTanzil, resolve as resolveIndep, sourceOf, collectRefs } from '../lib/tanzil.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const FX = path.join(ROOT, 'tests/fixtures/poem');
const json = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const schema = n => json(path.join(ROOT, 'schemas', n + '.schema.json'));
const tool = (name, ...args) => spawnSync(process.execPath, [path.join(ROOT, 'tools', name), ...args], { encoding: 'utf8' });
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };

// a temporary folder laid out like the repository, holding the fixture poem
let TMP, T, SH;
const tmpRoot = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-poem-')); fs.cpSync(FX, d, { recursive: true }); return d; };
before(() => {
  TMP = tmpRoot();
  const a = tool('import-poem.mjs', 'fx', '--root', TMP); assert.equal(a.status, 0, a.stderr);
  const b = tool('import-poem-sharh.mjs', 'fx', '--root', TMP); assert.equal(b.status, 0, b.stderr);
  T = json(path.join(TMP, 'site/data/fx/abyat.json')); SH = json(path.join(TMP, 'site/data/fx/sharh.json'));
});
after(() => fs.rmSync(TMP, { recursive: true, force: true }));

const tu = json(path.join(ROOT, 'site/data/tuhfa/abyat.json'));
// the corpus as content.js `loadCorpus(['quran', 'tuhfa', 'fx'])` gives it: a bare bayt is the first poem's
const corpus = () => { const P = { tuhfa: tu, fx: T }, of = p => P[p || 'tuhfa']; return { verse: () => undefined, bayt: (b, p) => of(p)?.abyat[b], review: (b, p) => of(p)?.review?.[b], poem: of, chapters: tu.chapters }; };

test('DATA-67: `m:<poem>:N[:h[:words]]` is a bayt of another poem; `t:` is the Tuhfa as it always was', () => {
  assert.deepEqual(parseRef('m:fx:3:2:1-2'), { kind: 't', poem: 'fx', bayt: 3, h: 2, words: { from: 1, to: 2 }, ref: 'm:fx:3:2:1-2' });
  assert.deepEqual(parseRef('t:16:2:3-4'), { kind: 't', poem: 'tuhfa', bayt: 16, h: 2, words: { from: 3, to: 4 }, ref: 't:16:2:3-4' });
  assert.deepEqual(parseRef('m:a-b2:7'), { kind: 't', poem: 'a-b2', bayt: 7, h: 0, words: null, ref: 'm:a-b2:7' });
  for (const bad of ['m:3', 'm::3', 'm:FX:3', 'm:fx', 'm:fx:3:0:1', 'm:fx:x', 't:fx:3']) assert.throws(() => parseRef(bad), /bad ref/, bad);
  assert.throws(() => parseRef('m:fx:3:1-2'), /needs a hemistich/);
  assert.equal(parseRef('2:27:5-9').kind, 'q'); assert.equal(parseRef('2:27:5-9').poem, undefined);
  assert.equal(baytRef(7), 't:7'); assert.equal(baytRef(7, 'tuhfa'), 't:7'); assert.equal(baytRef(7, 'fx'), 'm:fx:7');
});

test('DATA-67: a ref is resolved in its own poem, the same bayt number of two poems never mixed', () => {
  const c = corpus();
  assert.equal(resolveRef('m:fx:3:2:1-2', c).parts[0].text, T.abyat[3][1].split(' ').slice(0, 2).join(' '));
  assert.deepEqual(resolveRef('m:fx:3', c).parts.map(p => p.text), T.abyat[3]);
  assert.deepEqual(resolveRef('t:3', c).parts.map(p => p.text), tu.abyat[3]);
  assert.notDeepEqual(resolveRef('m:fx:3', c).parts.map(p => p.text), resolveRef('t:3', c).parts.map(p => p.text));
  assert.throws(() => resolveRef('m:fx:6', c), /unknown bayt 6/);
  assert.throws(() => resolveRef('m:none:1', c), /unknown bayt/);
  assert.throws(() => resolveRef('m:fx:3:2:1-9', c), /out of bounds/);
});

test('DATA-67: inline tokens, items and answer lines of an `m:` ref', () => {
  const c = corpus();
  assert.deepEqual(splitInline('a «[[m:fx:3:2:1-2]]» b «[[t:25:2:2-5]]» c «[[q:2:54:4-6|2:54:9-10]]»').map(p => p.refs || p.text),
    ['a «', ['m:fx:3:2:1-2'], '» b «', ['t:25:2:2-5'], '» c «', ['2:54:4-6', '2:54:9-10'], '»']);
  assert.deepEqual(splitInline('[[m:fx:1:1|m:fx:2:1]]')[0].refs, ['m:fx:1:1', 'm:fx:2:1']);
  assert.deepEqual(splitInline('[[t:1:1|2:1]]')[0].refs, ['t:1:1', 't:2:1'], 'the Tuhfa shorthand as before');
  assert.deepEqual(splitInline('[[m:fx:1:1|2:1]]')[0].refs, ['m:fx:1:1', 'm:fx:2:1'], 'the same shorthand stays in its poem');
  assert.deepEqual(itemRefs({ ref: 'm:fx:2', note: 'x [[m:fx:3:1]]' }), ['m:fx:2', 'm:fx:3:1']);
  assert.equal(itemText({ ref: 'm:fx:2' }, c), T.abyat[2].join(' – '));
  assert.match(itemHtml({ text: 'x', note: '«[[m:fx:3:2:1-2]]»' }, c), /frag t/);
  assert.equal(itemNumber({ ref: 'm:fx:4:1' }), '٤');
  assert.deepEqual(baytNumbers([{ ref: 'm:fx:4:1' }, { refs: ['m:fx:5'] }]), [4, 5]);
  assert.match(answerLines([{ ref: 'm:fx:2' }], c), /class="bayt both"/, 'a whole bayt of another poem is set as a bayt');
  // DATA-17: the note «قيد المراجعة» follows the review status of that poem's bayt
  assert.match(itemHtml({ ref: 'm:fx:4' }, c), /قيد المراجعة/); assert.doesNotMatch(itemHtml({ ref: 'm:fx:3' }, c), /قيد المراجعة/);
  assert.doesNotMatch(itemHtml({ ref: 't:4' }, c), /قيد المراجعة/, 'bayt 4 of the Tuhfa is not bayt 4 of the fixture');
});

test('MAT-08: the Tuhfa comes out of the generalised importers byte for byte as the site has it', () => {
  for (const [name, args] of [['import-poem.mjs', ['--all', '--check']], ['import-poem-sharh.mjs', ['--all', '--check']]]) { const r = tool(name, ...args); assert.equal(r.status, 0, r.stdout + r.stderr); }
  // and written anew in an empty folder from the same sources: nothing is read from the file that was there (DATA-17 —
  // here one that says every bayt is pending and names an edition), only its version
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-tuhfa-'));
  try {
    for (const f of ['data/source/tuhfa-tashkeel.json', 'data/source/tuhfa-sharh.json', 'data/source/poems/tuhfa/poem.json', 'site/data/poems.json', 'site/data/tuhfa/abyat.json']) copy(path.join(ROOT, f), path.join(d, f));
    fs.writeFileSync(path.join(d, 'site/data/tuhfa/abyat.json'), JSON.stringify({ version: tu.version, review: { 1: 'pending', 26: 'pending' }, source: { verifiedAgainst: { edition: 'x', verifier: 'y', date: 'z' } } }));
    for (const name of ['import-poem.mjs', 'import-poem-sharh.mjs']) { const r = tool(name, 'tuhfa', '--root', d); assert.equal(r.status, 0, r.stdout + r.stderr); }
    for (const f of ['site/data/tuhfa/abyat.json', 'site/data/tuhfa/sharh.json']) assert.ok(fs.readFileSync(path.join(d, f)).equals(fs.readFileSync(path.join(ROOT, f))), f + ' is byte-identical');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  assert.equal(tu.schema, 'tuhfa-abyat'); assert.equal(tu.source.file, 'tuhfa-tashkeel.json'); assert.equal(Object.keys(tu.abyat).length, 61); assert.equal(tu.chapters.length, 10);
  assert.deepEqual(validate(schema('poem-abyat'), tu), [], 'the Tuhfa file in its first shape is a valid poem file');
});

test('MAT-08: site/data/poems.json lists the Tuhfa first, in the words of its own files', () => {
  const P = json(path.join(ROOT, 'site/data/poems.json'));
  assert.deepEqual(validate(schema('poems'), P), []);
  assert.equal(P.poems[0].id, 'tuhfa');
  const meta = json(path.join(ROOT, 'data/source/poems/tuhfa/poem.json'));
  for (const k of ['title', 'short', 'by']) assert.equal(P.poems[0][k], meta[k]);
  assert.equal(P.poems[0].title, tu.title);
  assert.ok(!fs.existsSync(path.join(ROOT, 'site/data/fx')), 'the fixture poem is not in the site');
  assert.ok(P.poems.every(p => p.id !== 'fx'));
  assert.ok(validate(schema('poems'), { ...P, poems: [{ ...P.poems[0], id: 'Bad Id' }] }).length > 0);
});

test('MAT-08: the fixture poem through import-poem — the text byte for byte, the poem\'s words, its chapters', () => {
  const src = json(path.join(FX, 'data/source/poems/fx/matn.json')), meta = json(path.join(FX, 'data/source/poems/fx/poem.json'));
  assert.deepEqual(validate(schema('poem-abyat'), T), []);
  assert.equal(T.schema, 'poem-abyat'); assert.equal(T.id, 'fx');
  for (const k of ['title', 'short', 'author', 'by']) assert.equal(T[k], meta[k]);
  assert.deepEqual(T.abyat, src); assert.deepEqual(Object.keys(T.abyat), ['1', '2', '3', '4', '5']);
  assert.deepEqual(T.chapters, meta.chapters); assert.deepEqual(T.review, { 4: 'pending' });
  assert.equal(T.source.file, 'poems/fx/matn.json'); assert.deepEqual(T.source.edition, meta.edition); assert.equal(T.source.verifiedAgainst, null);
  assert.match(T.source.sha256, /^[0-9a-f]{64}$/);
  assert.equal(tool('import-poem.mjs', '--all', '--check', '--root', TMP).status, 0, '--all reads the folder\'s own poems.json');
});

test('MAT-08: import-poem refuses a poem whose files do not agree, and --check a file that was edited', () => {
  const run = edit => { const d = tmpRoot(); try { edit(d); return tool('import-poem.mjs', 'fx', '--root', d); } finally { fs.rmSync(d, { recursive: true, force: true }); } };
  const meta = d => path.join(d, 'data/source/poems/fx/poem.json'), matn = d => path.join(d, 'data/source/poems/fx/matn.json');
  const change = (p, f) => { const x = json(p); f(x); fs.writeFileSync(p, JSON.stringify(x)); };
  let r = run(d => change(meta(d), x => { x.chapters[1].from = 5; })); assert.equal(r.status, 1); assert.match(r.stderr, /must start at 4/);
  r = run(d => change(meta(d), x => { x.chapters[1].to = 4; })); assert.equal(r.status, 1); assert.match(r.stderr, /end at bayt 4, the poem has 5/);
  r = run(d => change(matn(d), x => { x[3] = [x[3][0]]; })); assert.equal(r.status, 1); assert.match(r.stderr, /bayt 3 is not two hemistichs/);
  r = run(d => change(matn(d), x => { x[7] = x[5]; delete x[5]; })); assert.equal(r.status, 1); assert.match(r.stderr, /numbered 1…N/);
  r = run(d => change(meta(d), x => { x.id = 'other'; })); assert.equal(r.status, 1);
  r = run(d => change(meta(d), x => { delete x.by; })); assert.equal(r.status, 1); assert.match(r.stderr, /by is missing/);
  r = tool('import-poem.mjs', 'quran', '--root', TMP); assert.notEqual(r.status, 0, 'a folder of site/data/ that is something else is not a poem id');
  // --check: nothing is written, an edited site file is caught
  const d = tmpRoot();
  try {
    assert.equal(tool('import-poem.mjs', 'fx', '--check', '--root', d).status, 1, 'not imported yet');
    assert.ok(!fs.existsSync(path.join(d, 'site/data/fx/abyat.json')), '--check writes nothing');
    assert.equal(tool('import-poem.mjs', 'fx', '--root', d).status, 0); assert.equal(tool('import-poem.mjs', 'fx', '--check', '--root', d).status, 0);
    const f = path.join(d, 'site/data/fx/abyat.json'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('صَدْرُ', 'صَدْرَ'));
    assert.equal(tool('import-poem.mjs', 'fx', '--check', '--root', d).status, 1, 'one vowel changed in the site file');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('MAT-08: the fixture sharh through import-poem-sharh — examples cut from Tanzil, quoted words from the poem', () => {
  const tz = loadTanzil().verses;
  assert.equal(SH.schema, 'poem-sharh'); assert.equal(SH.id, 'fx'); assert.equal(SH.by, 'ours'); assert.equal(SH.review, 'unreviewed');
  assert.deepEqual(Object.keys(SH.abyat), ['1', '2', '3', '4', '5']);
  const e = SH.abyat[1].ex[0];
  assert.equal(e.ref, '1:2:1-2'); assert.equal(e.w, tz.get('1:2').split(' ').slice(0, 2).join(' '), 'the example is the Tanzil text');
  assert.ok(e.note.includes(tz.get('1:2').split(' ').slice(2, 4).join(' ')), '[[q:…|…]] in a note became the Tanzil words');
  assert.ok(SH.abyat[1].m.includes(T.abyat[1][0].split(' ').slice(1).join(' ')), '[[m:fx:1|…]] became the poem\'s own words');
  assert.doesNotMatch(JSON.stringify(SH), /\[\[[qtm]:/, 'no token is left');
  assert.deepEqual(SH.abyat[1].src, [['كتاب التجربة (ص ٥١)', 'https://shamela.ws/book/581/51']]);
  assert.equal(SH.abyat[3].ex[0].w, tz.get('112:1').split(' ').slice(2, 4).join(' '));
  assert.equal(tool('import-poem-sharh.mjs', 'fx', '--check', '--root', TMP).status, 0);
  assert.equal(tool('import-poem-sharh.mjs', '--all', '--check', '--root', TMP).status, 0);
});

test('MAT-08: import-poem-sharh fails on typed Quran, typed matn, an example not found once, a bad source', () => {
  const run = edit => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-sharh-')); try { fs.cpSync(TMP, d, { recursive: true }); const p = path.join(d, 'data/source/poems/fx/sharh.json'), x = json(p); edit(x.abyat); fs.writeFileSync(p, JSON.stringify(x)); return tool('import-poem-sharh.mjs', 'fx', '--root', d); } finally { fs.rmSync(d, { recursive: true, force: true }); } };
  let r = run(a => { a[2].m += ' «' + T.abyat[2][0] + '»'; }); assert.equal(r.status, 1); assert.match(r.stderr, /typed by hand — use \[\[m:fx:N\|…\]\]/);
  r = run(a => { a[2].ex = [['1:2', 'الحمد لله', 'انظر «' + loadTanzil().verses.get('1:2').split(' ')[0] + '»']]; }); assert.equal(r.status, 1); assert.match(r.stderr, /the verse typed by hand/);
  r = run(a => { a[2].ex = [['1:2', 'كلمة ليست فيها', 'x']]; }); assert.equal(r.status, 1); assert.match(r.stderr, /found 0 times/);
  r = run(a => { a[2].ex = [['1:1', 'الرحمن الرحيم', 'x'], ['2:2', 'لا', 'x']]; }); assert.equal(r.status, 0, 'found once each: ' + r.stderr);
  r = run(a => { a[2].ex = [['109:3', 'ما', 'x'], ['2:255', 'ما', 'x']]; }); assert.equal(r.status, 1); assert.match(r.stderr, /found \d+ times in 2:255/);
  r = run(a => { a[2].m = 'x [[m:fx:9|صدر البيت]]'; }); assert.equal(r.status, 1); assert.match(r.stderr, /not found/);
  r = run(a => { a[2].src = [['كتاب', 'https://example.com/1']]; }); assert.equal(r.status, 1); assert.match(r.stderr, /src is not/);
  r = run(a => { delete a[5]; }); assert.equal(r.status, 1); assert.match(r.stderr, /bayt 5: no explanation/);
});

test('CNT-06: a poem\'s word is quoted without the edition\'s punctuation — «بَرْقٍ،» is found as «برق», the comma is not part of what is quoted', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-punct-'));
  try {
    fs.cpSync(TMP, d, { recursive: true });
    // the fixture's bayt 2 as an edition would print it: a comma after its second word, a colon after its last, a semicolon in the second hemistich
    const mp = path.join(d, 'data/source/poems/fx/matn.json'), m = json(mp), w = m[2][0].split(' ');
    m[2] = [[w[0], w[1] + '\u060C', ...w.slice(2, -1), w.at(-1) + ':'].join(' '), m[2][1].replace(' ', '\u061B ')]; fs.writeFileSync(mp, JSON.stringify(m));
    assert.equal(tool('import-poem.mjs', 'fx', '--root', d).status, 0);
    const sp = path.join(d, 'data/source/poems/fx/sharh.json'), x = json(sp), plain = t => t.replace(/[\u064B-\u0652]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627');
    const [p0, p1, p2] = w.map(plain), last = plain(w.at(-1)), h2 = plain(json(mp)[2][1].split(' ')[0]).replace('\u061B', '');
    x.abyat[2].m = `أ [[m:fx:2|${p1}]] ب [[m:fx:2|${p0} ${p1} ${p2}]] ج [[m:fx:2|${last}]] د [[m:fx:2|${h2}]] هـ [[q:1:2|الحمد لله]]`; fs.writeFileSync(sp, JSON.stringify(x));
    const r = tool('import-poem-sharh.mjs', 'fx', '--root', d); assert.equal(r.status, 0, r.stderr);
    const got = json(path.join(d, 'site/data/fx/sharh.json')).abyat[2].m, tz = loadTanzil().verses.get('1:2').split(' ').slice(0, 2).join(' ');
    assert.equal(got, `أ ${w[1]} ب ${w[0]} ${w[1]}\u060C ${w[2]} ج ${w.at(-1)} د ${json(mp)[2][1].split(' ')[0].replace('\u061B', '')} هـ ${tz}`, 'one word: no comma; three words: the comma between them stays, as the poem has it; no mark at the end of what is quoted');
    // the poem's own text is untouched by this: the site file still has the punctuation
    assert.deepEqual(json(path.join(d, 'site/data/fx/abyat.json')).abyat[2], json(mp)[2]);
    // a word that is not in the bayt is still not found
    x.abyat[2].m = '[[m:fx:2|كلمة]]'; fs.writeFileSync(sp, JSON.stringify(x)); const r2 = tool('import-poem-sharh.mjs', 'fx', '--root', d); assert.equal(r2.status, 1); assert.match(r2.stderr, /not found/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  // and in the real poem: a bayt of the Jazariyya whose words carry the edition's commas is quoted in its sharh without them
  const J = json(path.join(ROOT, 'site/data/jazariyya/sharh.json')), src = json(path.join(ROOT, 'data/source/poems/jazariyya/sharh.json')), JT = json(path.join(ROOT, 'site/data/jazariyya/abyat.json'));
  let quoted = 0;
  for (const [b, e] of Object.entries(src.abyat)) for (const t of e.m.matchAll(/\[\[m:jazariyya:(\d+)\|([^\]]+)\]\]/g)) { quoted++; assert.ok(JT.abyat[t[1]], `bayt ${b} quotes bayt ${t[1]}`); }
  assert.ok(quoted > 50, quoted + ' quotations of the poem in its sharh'); for (const e of Object.values(J.abyat)) assert.doesNotMatch(e.m, /[\u060C\u061B:]»/, 'no quotation ends with the edition\'s mark');
});

test('MTN-02 for any poem: the fixture in fixed pages', () => {
  const pages = paginate(T);
  assert.deepEqual(pages, [[['t'], ['h', 1], ['b', 1], ['b', 2], ['b', 3], ['h', 2], ['b', 4], ['b', 5]]]);
  assert.equal(pageOfBayt(pages, 5), 1); assert.equal(pageOfBayt(pages, 6), 0);
  // a long poem: 107 abyat in 18 chapters keeps the rules (every bayt once, no page over its rows, no title at a foot)
  const long = { chapters: Array.from({ length: 18 }, (_, i) => ({ n: i + 1, from: i * 6 + 1, to: i === 17 ? 107 : i * 6 + 6 })) };
  const lp = paginate(long);
  assert.deepEqual(lp.flat().filter(r => r[0] === 'b').map(r => r[1]), Array.from({ length: 107 }, (_, i) => i + 1));
  for (const pg of lp) { assert.ok(pg.reduce((a, r) => a + (r[0] === 't' ? 2 : 1), 0) <= ROWS); assert.notEqual(pg.at(-1)[0], 'h'); }
});

test('DATA-67: an exam of `kind: "poem"` is normalised as the Tuhfa\'s is, and says which poem', () => {
  const rt = json(path.join(ROOT, 'site/data/round-types.json')), entry = json(path.join(FX, 'site/data/exams/index-entry.json')), raw = json(path.join(FX, 'site/data/exams/fx.json'));
  const index = json(path.join(ROOT, 'site/data/exams/index.json'));
  assert.deepEqual(validate(schema('exam-index'), { ...index, exams: [...index.exams, entry] }), [], 'the index takes an entry of kind "poem"');
  assert.deepEqual(validate(schema('exam'), raw), []);
  assert.equal(poemOf(entry), 'fx'); assert.equal(poemOf({ kind: 'tuhfa' }), 'tuhfa'); assert.equal(poemOf({ kind: 'quran' }), null); assert.equal(poemOf(undefined), null);
  const ex = normalizeExam(raw, rt, entry);
  assert.equal(ex.kind, 'tuhfa', 'the family of a poem: the bayt unit, the poems\' round titles'); assert.equal(ex.poem, 'fx');
  assert.ok(ex.questions.every(q => q.kind === 'tuhfa' && q.poem === 'fx' && q.src === 'fx'));
  assert.equal(ex.rounds.find(r => r.id === 'next-bayt').title, rt.types.find(t => t.id === 'next-bayt').title.tuhfa);
  assert.deepEqual(answerNumbers(ex.byId.get('fx/next-bayt/02')), [5]);
  const c = corpus();
  for (const q of ex.questions) for (const it of [...q.prompt, ...q.answer]) assert.ok(resolveRef(it.ref, c).parts.every(p => Object.values(T.abyat).flat().some(h => h.includes(p.text))), q.id + ' is drawn from the fixture');
  // the Tuhfa's own exam: as before, and its poem named
  const te = index.exams.find(e => e.id === 'tuhfa'), tx = normalizeExam(json(path.join(ROOT, 'site/data/exams/tuhfa.json')), rt, te);
  assert.equal(te.kind, 'tuhfa'); assert.equal(tx.kind, 'tuhfa'); assert.equal(tx.poem, 'tuhfa'); assert.equal(tx.questions.length, 86);
  assert.ok(tx.questions.every(q => q.kind === 'tuhfa' && q.poem === 'tuhfa'));
  const qx = normalizeExam(json(path.join(ROOT, 'site/data/exams/baqarah-1.json')), rt, index.exams[0]);
  assert.equal(qx.kind, 'quran'); assert.equal(qx.poem, null); assert.ok(qx.questions.every(q => !('poem' in q)));
});

test('MAT-08: the generated questions of a poem point at that poem (the type modules and the random pool)', () => {
  const c = corpus();
  assert.equal(lettersRef({ kind: 'tuhfa', poem: 'fx', number: 2 }), 'm:fx:2');
  assert.equal(lettersRef({ kind: 'tuhfa', poem: 'tuhfa', number: 2 }), 't:2'); assert.equal(lettersRef({ kind: 'tuhfa', number: 2 }), 't:2', 'a saved question without `poem` is the Tuhfa\'s');
  assert.equal(lettersRef({ kind: 'quran', number: 2 }), '2:2');
  // («رقم عشوائي»: the question is made by `buildPool` — below; the type shows the answer of its poem)
  assert.ok(randomNumber.answerView({ kind: 'tuhfa', poem: 'fx', number: 2 }, { corpus: c }).includes(T.abyat[2][0])); assert.ok(randomNumber.answerView({ kind: 'tuhfa', number: 2 }, { corpus: c }).includes(tu.abyat[2][0]));
  assert.ok(whichNumber.render({ kind: 'tuhfa', poem: 'fx', number: 2 }, { corpus: c }).includes(T.abyat[2][0]));
  assert.ok(whichNumber.render({ kind: 'tuhfa', number: 2 }, { corpus: c }).includes(tu.abyat[2][0]));
  assert.ok(opening(c, 'tuhfa', 2, 6, 'fx').startsWith(T.abyat[2][0].split(' ')[0])); assert.ok(opening(c, 'tuhfa', 2).startsWith(tu.abyat[2][0].split(' ')[0]));

  const qs = [{ id: 'fx/next-bayt/01', type: 'next-bayt', answer: [{ ref: 'm:fx:2' }] }, { id: 'fx/next-bayt/02', type: 'next-bayt', answer: [{ ref: 'm:fx:5' }] }];
  const tq = [{ id: 'tuhfa/next-bayt/01', type: 'next-bayt', answer: [{ ref: 't:2' }] }, { id: 'tuhfa/next-bayt/09', type: 'next-bayt', answer: [{ ref: 't:40' }] }];
  const sources = [{ id: 'fx', kind: 'tuhfa', poem: 'fx', range: [1, 5], questions: qs }, { id: 'tuhfa', kind: 'tuhfa', poem: 'tuhfa', range: [1, 61], questions: tq }];
  const p = buildPool(sources, { quran2: [1, 20], tuhfa: [1, 61], fx: [1, 5] }, () => 0.3);
  assert.deepEqual(p.questions.map(q => q.id), ['fx/next-bayt/01', 'fx/next-bayt/02', 'tuhfa/next-bayt/01', 'tuhfa/next-bayt/09']);
  const g = p.generated.filter(x => x.src === 'fx');
  assert.ok(g.length > 0 && g.every(x => x.kind === 'tuhfa' && x.poem === 'fx' && x.answer[0].ref === `m:fx:${x.number}` && x.number >= 1 && x.number <= 5));
  assert.equal(g.filter(x => x.type === 'which-number').length, 5);
  assert.ok(p.generated.filter(x => x.src === 'tuhfa').every(x => x.answer[0].ref === `t:${x.number}`));
  // each poem has its own range: narrowing one does not touch the other
  const n = buildPool(sources, { quran2: [1, 20], tuhfa: [1, 61], fx: [1, 3] }, () => 0.3);
  assert.deepEqual(n.questions.map(q => q.id), ['fx/next-bayt/01', 'tuhfa/next-bayt/01', 'tuhfa/next-bayt/09']);
  assert.ok(n.generated.filter(x => x.src === 'fx').every(x => x.number <= 3)); assert.equal(n.generated.filter(x => x.src === 'fx' && x.type === 'which-number').length, 0, 'four choices need four abyat');
  const m = buildPool(sources, { quran2: [1, 20], tuhfa: [1, 10], fx: [1, 5] }, () => 0.3);
  assert.deepEqual(m.questions.map(q => q.id), ['fx/next-bayt/01', 'fx/next-bayt/02', 'tuhfa/next-bayt/01']);
  assert.equal(inRange({ answer: [{ ref: 'm:fx:4' }] }, { quran2: [1, 20], tuhfa: [1, 2], fx: [1, 5] }), true);
  assert.equal(inRange({ answer: [{ ref: 't:4' }] }, { quran2: [1, 20], tuhfa: [1, 2], fx: [1, 5] }), false);
  // a source written before poems (no `poem`) is the Tuhfa, as its saved sets are
  const old = buildPool([{ id: 'tuhfa', kind: 'tuhfa', range: [1, 61], questions: tq }], { quran2: [1, 20], tuhfa: [1, 61] }, () => 0.3);
  assert.ok(old.generated.every(x => x.answer[0].ref === `t:${x.number}` && !('poem' in x)));
});

test('MTN-10: a backup may carry the place in another poem (`ui:matn:<id>`), beside the Tuhfa\'s `ui:matn`', () => {
  const data = { format: 'khayrukum-backup', schema: 1, exportedAt: 1, kv: { 'ui:matn': { p: 3, imm: false }, 'ui:matn:fx': { p: 1, imm: true } }, events: [] };
  assert.deepEqual(parseBackup(JSON.stringify(data)).errors, []);
  assert.equal(parseBackup(JSON.stringify({ ...data, kv: { 'ui:matn': { p: 3, imm: false } } })).ok, true, 'a backup made before poems were data');
  for (const k of ['ui:matn:', 'ui:matn:FX', 'ui:matn:a b', 'ui:other:fx']) assert.equal(parseBackup(JSON.stringify({ ...data, kv: { [k]: { p: 1 } } })).ok, false, k);
});

test('MAT-08, NFR-PERF-03: the listening page and the mushaf read their texts without carrying the exam code', () => {
  const JS = path.join(ROOT, 'site/assets/js');
  const graph = (file, seen = new Set()) => { if (seen.has(file)) return seen; seen.add(file); for (const m of fs.readFileSync(file, 'utf8').matchAll(/^\s*import\s+(?:[^'"]*?from\s+)?['"](\.[^'"]+)['"]/gm)) graph(path.resolve(path.dirname(file), m[1]), seen); return seen; };
  for (const page of ['range.js', 'mushaf.js', 'matn.js', 'sura.js', 'settings.js']) assert.ok(!graph(path.join(JS, 'pages', page)).has(path.join(JS, 'core/content.js')), page + ' does not import core/content.js');
  assert.ok(graph(path.join(JS, 'pages/range.js')).has(path.join(JS, 'core/load.js')));
  // nothing in the code reads a poem's file by a typed path any more, but «عن التطبيق» (its edition line, step 3 of the plan)
  const typed = [...graph(path.join(JS, 'pages/range.js')), ...graph(path.join(JS, 'pages/matn.js')), ...graph(path.join(JS, 'pages/exam.js')), ...graph(path.join(JS, 'pages/random.js')), ...graph(path.join(JS, 'pages/history.js'))].filter(f => /data\/tuhfa\//.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual([...new Set(typed)].map(f => path.relative(JS, f)), []);
});

test('DATA-17: the review state has one source, poem.json — an edit there reaches the site file, one in the site file is refused', () => {
  const d = tmpRoot(), meta = path.join(d, 'data/source/poems/fx/poem.json'), out = path.join(d, 'site/data/fx/abyat.json');
  const change = f => { const x = json(meta); f(x); fs.writeFileSync(meta, JSON.stringify(x)); };
  try {
    assert.equal(tool('import-poem.mjs', 'fx', '--root', d).status, 0);
    assert.deepEqual(json(out).review, { 4: 'pending' }); assert.equal(json(out).source.verifiedAgainst, null);
    // the source changes while the output exists: bayt 4 verified, bayt 2 pending, the text read against the print
    const rec = { edition: 'نسخة التجربة', verifier: 'المراجِع', date: '2026-12-25' };
    change(x => { x.review = { 2: 'pending', 4: 'verified' }; x.verifiedAgainst = rec; });
    assert.equal(tool('import-poem.mjs', 'fx', '--check', '--root', d).status, 1, 'the site file is stale until the importer runs');
    assert.equal(tool('import-poem.mjs', 'fx', '--root', d).status, 0);
    assert.deepEqual(json(out).review, { 2: 'pending', 4: 'verified' }, 'the output follows the source, not what it held');
    assert.deepEqual(json(out).source.verifiedAgainst, rec);
    // the state removed from the source is removed from the site file
    change(x => { delete x.review; delete x.verifiedAgainst; });
    assert.equal(tool('import-poem.mjs', 'fx', '--root', d).status, 0);
    assert.deepEqual(json(out).review, {}); assert.equal(json(out).source.verifiedAgainst, null);
    // a state typed into the site file is not the importer's: --check fails, and the next run writes the source's again
    const x = json(out); x.review = { 1: 'verified' }; fs.writeFileSync(out, JSON.stringify(x, null, 2) + '\n');
    assert.equal(tool('import-poem.mjs', 'fx', '--check', '--root', d).status, 1);
    assert.equal(tool('import-poem.mjs', 'fx', '--root', d).status, 0); assert.deepEqual(json(out).review, {});
    // a state on a bayt the poem does not have, or a word that is not a state
    change(x => { x.review = { 9: 'pending' }; }); let r = tool('import-poem.mjs', 'fx', '--root', d); assert.equal(r.status, 1); assert.match(r.stderr, /review\.9/);
    change(x => { x.review = { 2: 'done' }; }); r = tool('import-poem.mjs', 'fx', '--root', d); assert.equal(r.status, 1); assert.match(r.stderr, /review\.2/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  // the Tuhfa: its three abyat are verified in its poem.json, which is what the site file says
  assert.deepEqual(json(path.join(ROOT, 'data/source/poems/tuhfa/poem.json')).review, tu.review);
});

test('LIC-34, LIC-11: a poem whose text has no verification record blocks a release; pending abyat block it as the Tuhfa\'s do', () => {
  const d = tmpRoot(), meta = path.join(d, 'data/source/poems/fx/poem.json');
  const set = f => { const x = json(meta); f(x); fs.writeFileSync(meta, JSON.stringify(x)); assert.equal(tool('import-poem.mjs', 'fx', '--root', d).status, 0); };
  const gate = (...a) => tool('release-check.mjs', '--root', d, ...a);
  const env = (k, v) => spawnSync(process.execPath, [path.join(ROOT, 'tools/release-check.mjs'), '--root', d], { encoding: 'utf8', env: { ...process.env, [k]: v } });
  try {
    // every bayt verified, but no record of who read it against which print
    set(x => { x.review = {}; delete x.verifiedAgainst; });
    let r = gate(); assert.equal(r.status, 1); assert.match(r.stderr, /fx: the text is not verified against its edition/);
    r = gate('--accept-review'); assert.equal(r.status, 1, 'accepting «قيد المراجعة» is not accepting an unverified text');
    assert.equal(env('OWNER_ACCEPTS_REVIEW', '1').status, 1);
    r = gate('--accept-unverified', 'other'); assert.equal(r.status, 1, 'the owner\'s word is per poem');
    r = gate('--accept-unverified', 'fx'); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout + r.stderr, /without a verification record/);
    assert.equal(env('OWNER_ACCEPTS_UNVERIFIED', 'fx').status, 0);
    // a record that lacks a part is no record
    set(x => { x.verifiedAgainst = { edition: 'نسخة التجربة', verifier: '', date: '2026-12-25' }; }); assert.equal(gate().status, 1);
    set(x => { x.verifiedAgainst = { edition: 'نسخة التجربة', verifier: 'المراجِع', date: '2026-12-25' }; });
    r = gate(); assert.equal(r.status, 0, r.stderr);
    // LIC-11 for any poem: a pending bayt blocks, the owner's acceptance lets it through with a warning
    set(x => { x.review = { 4: 'pending' }; });
    r = gate(); assert.equal(r.status, 1); assert.match(r.stderr, /fx: abyat 4 not verified/);
    r = gate('--accept-review'); assert.equal(r.status, 0, r.stderr);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  // the site as it is passes or fails by the same rule: every poem after the Tuhfa needs its record
  for (const p of json(path.join(ROOT, 'site/data/poems.json')).poems) {
    const a = json(path.join(ROOT, 'site/data', p.id, 'abyat.json')), va = a.source.verifiedAgainst;
    if (a.schema === 'poem-abyat' && !(va?.edition && va?.verifier && va?.date)) { const r = tool('release-check.mjs', '--accept-review'); assert.equal(r.status, 1, p.id + ' must block the release'); assert.match(r.stderr, new RegExp(p.id + ': the text is not verified')); }
  }
});

test('TST-120: the tests\' own resolver (tests/lib/tanzil.mjs) reads `m:<poem>:…` refs, in the poem named', () => {
  const tz = loadTanzil(), poems = id => (id === 'fx' ? T.abyat : null);
  assert.deepEqual(resolveIndep('m:fx:3', tz, tu.abyat, poems), [{ key: 'm:fx:3:1', text: T.abyat[3][0] }, { key: 'm:fx:3:2', text: T.abyat[3][1] }]);
  assert.deepEqual(resolveIndep('m:fx:3:2:1-2', tz, tu.abyat, poems), [{ key: 'm:fx:3:2', text: T.abyat[3][1].split(' ').slice(0, 2).join(' ') }]);
  assert.deepEqual(resolveIndep('t:3', tz, tu.abyat, poems).map(p => p.text), tu.abyat[3], '`t:` is the Tuhfa');
  assert.notEqual(resolveIndep('m:fx:3:1', tz, tu.abyat, poems)[0].text, resolveIndep('t:3:1', tz, tu.abyat, poems)[0].text);
  assert.equal(sourceOf('m:fx:3:2', tz, tu.abyat, poems), T.abyat[3][1]); assert.equal(sourceOf('t:3:2', tz, tu.abyat, poems), tu.abyat[3][1]); assert.equal(sourceOf('2:5', tz, tu.abyat, poems), tz.verses.get('2:5'));
  assert.throws(() => resolveIndep('m:fx:6', tz, tu.abyat, poems), /no bayt/); assert.throws(() => resolveIndep('m:none:1', tz, tu.abyat, poems), /no poem/);
  assert.throws(() => resolveIndep('m:fx:3:2:1-9', tz, tu.abyat, poems), /out of/); assert.throws(() => resolveIndep('m:FX:3', tz, tu.abyat, poems), /bad ref/);
  // and agrees with the app's resolver on every ref of the fixture's exam, which it collects
  const refs = collectRefs(json(path.join(FX, 'site/data/exams/fx.json')), 'fx.json');
  assert.ok(refs.length >= 6 && refs.every(r => r.ref.startsWith('m:fx:')), refs.map(r => r.ref).join(' '));
  assert.ok(refs.some(r => r.path.endsWith('(inline)')), 'the inline token of a tip is collected');
  for (const { ref } of refs) assert.deepEqual(resolveRef(ref, corpus()).parts.map(p => p.text), resolveIndep(ref, tz, tu.abyat, poems).map(p => p.text), ref);
  assert.deepEqual(collectRefs('[[m:fx:1:1|2:1]] [[t:1:1|2:1]]', 'x').map(r => r.ref), ['m:fx:1:1', 'm:fx:2:1', 't:1:1', 't:2:1']);
});

test('MAT-08: the loaders keep a poem and its sharh under keys of their own — a poem id never answers with another file', async () => {
  // every address answers with its own name; with the first keys ('p' + id) the poem `m` was the list of poems ('pm')
  // and the poem `z2` the pauses of part 2 ('pz' + part)
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = async u => { const f = String(u).replace(/^.*\/data\//, '').replace(/\?.*$/, ''); asked.push(f); return new Response(JSON.stringify(f === 'poems.json' ? { poems: [{ id: 'm' }] } : { file: f, parts: [], words: {}, pauses: ['pauses of ' + f] }), { headers: { 'content-type': 'application/json' } }); };
  try {
    const L = await import('../../site/assets/js/core/load.js?keys');
    assert.deepEqual(await L.loadPoems(), [{ id: 'm' }]);
    assert.equal((await L.loadPoem('m')).file, 'm/abyat.json', 'the poem `m` is not the list of poems');
    assert.deepEqual(await L.loadPauses('2'), ['pauses of audio/words/2.json']);
    assert.equal((await L.loadPoem('z2')).file, 'z2/abyat.json', 'the poem `z2` is not the pauses of part 2');
    assert.equal((await L.loadPoemSharh('m')).file, 'm/sharh.json'); assert.equal((await L.loadPoem()).file, 'tuhfa/abyat.json'); assert.equal((await L.loadPoemSharh()).file, 'tuhfa/sharh.json');
    for (const id of ['index', 'rt', 'meta', 'oi', 'wdi', 'q2', 'taf2', 'o2', 'wd2']) assert.equal((await L.loadPoem(id)).file, id + '/abyat.json', id);
    // each file is read once
    await L.loadPoem('m'); await L.loadPoemSharh('m'); assert.equal(asked.filter(f => f === 'm/abyat.json').length, 1); assert.equal(asked.filter(f => f === 'm/sharh.json').length, 1);
  } finally { globalThis.fetch = real; }
});
