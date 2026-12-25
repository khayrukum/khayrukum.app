// TST-124 (unit): EX-43, RND-12 — the exam of a poem is data. tools/import-poem-exam.mjs makes the three generated
// rounds from the text of any poem and reads the four written rounds from their source files; the Jazariyya's exam as
// it is shipped; what the drills show of a text that carries an edition's punctuation; the Tuhfa's files untouched.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseRef, resolveRef, letterTokens, firstLetter } from '../../site/assets/js/core/refs.js';
import { normalizeExam, poemOf, answerRefs } from '../../site/assets/js/core/content.js';
import { itemHtml, itemText } from '../../site/assets/js/core/render.js';
import { buildPool } from '../../site/assets/js/core/random-logic.js';
import { isGradable } from '../../site/assets/js/core/registry.js';
import { validate } from '../../site/assets/js/core/schema.js';
import { lettersHtml } from '../../site/assets/js/types/first-letters.js';
import { hideHtml, STAGES } from '../../site/assets/js/types/progressive-hide.js';
import { opening, openWords, windows, SPAN } from '../../site/assets/js/types/order-verses.js';
import { loadTanzil } from '../lib/tanzil.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const tool = (name, ...args) => spawnSync(process.execPath, [path.join(ROOT, 'tools', name), ...args], { encoding: 'utf8' });
const SRC = 'data/source/poems/jazariyya/exam/';
const T = json('site/data/jazariyya/abyat.json'), X = json('site/data/exams/jazariyya.json'), IDX = json('site/data/exams/index.json'), RT = json('site/data/round-types.json');
const SH = json('site/data/jazariyya/sharh.json'), HEAD = json(SRC + 'exam.json'), N = Object.keys(T.abyat).length, ADDED = Object.keys(T.added).map(Number);
const PUNCT = /[\u060C\u061B:]/, ARABIC = /^[\u0621-\u063A\u0641-\u064A\u0671]$/;
const corpus = { verse: (s, a) => (s === 2 ? json('site/data/quran/002.json').ayat[a - 1] : json('site/data/quran/extra.json').ayat[`${s}:${a}`]), bayt: (b, p) => (p === 'jazariyya' || !p ? T.abyat[b] : undefined), review: () => 'pending', poem: () => T, chapters: T.chapters };
const bare = w => w.replace(/[\u064B-\u0652\u0670\u060C\u061B:]/g, '');
const of = type => X.questions.filter(q => q.type === type);
const TZ = loadTanzil();
const tmp = []; after(() => { for (const d of tmp) fs.rmSync(d, { recursive: true, force: true }); });
/** A folder laid out like the repository with the Jazariyya's text, sharh and exam source in it. */
function tmpRoot() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-pex-')); tmp.push(d);
  for (const f of ['data/source/poems/jazariyya', 'site/data/jazariyya']) fs.cpSync(path.join(ROOT, f), path.join(d, f), { recursive: true });
  for (const f of ['site/data/poems.json', 'site/data/exams/jazariyya.json']) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(d, f)); }
  return d;
}
const edit = (d, file, fn) => { const f = path.join(d, SRC, file), j = JSON.parse(fs.readFileSync(f, 'utf8')); fn(j); fs.writeFileSync(f, JSON.stringify(j)); };
const fails = (d, re, what) => { const r = tool('import-poem-exam.mjs', 'jazariyya', '--check', '--root', d); assert.equal(r.status, 1, what + ': ' + r.stdout); assert.match(r.stderr + r.stdout, re, what); };

// (no pinned hash: a later correction of the Tuhfa must not fail here. What is proved is that THIS work did not alter
// it — its text and sharh are what its own importers write from their sources, its exam keeps its 86 questions and
// the poems' exam importer has no source for it and never writes it.)
test('EX-43: the Tuhfa\'s exam and text are what they were — 86 questions; its text and sharh are what its importers write; the exam importer has no source for it and never writes it', () => {
  for (const t of ['import-poem.mjs', 'import-poem-sharh.mjs']) { const r = tool(t, 'tuhfa', '--check'); assert.equal(r.status, 0, t + ': ' + r.stderr + r.stdout); }
  assert.equal(json('site/data/exams/tuhfa.json').questions.length, 86);
  assert.ok(!fs.existsSync(path.join(ROOT, 'data/source/poems/tuhfa/exam')));
  const r = tool('import-poem-exam.mjs', '--all', '--check'); assert.equal(r.status, 0, r.stderr); assert.ok(!/tuhfa exam/.test(r.stdout)); assert.match(r.stdout, /jazariyya exam: \d+ questions/);
  assert.match(json('package.json').scripts.validate, /import-poem-exam\.mjs --all --check && .*import-mutashabihat\.mjs --check/, 'in npm run validate, before the writer of extra.json checks it');
});

test('EX-43, RND-12: the index entry — kind "poem", the poem\'s id, range 1…109 from the text, no audio; poems.json says the poem has an exam; the file is the schema\'s, ours and unreviewed', () => {
  const e = IDX.exams.find(x => x.id === 'jazariyya');
  assert.equal(e.kind, 'poem'); assert.equal(e.poem, 'jazariyya'); assert.equal(poemOf(e), 'jazariyya'); assert.deepEqual(e.range, [1, N]); assert.equal(N, 109); assert.equal(e.audio, undefined); assert.equal(e.unit, 'بيت'); assert.equal(e.status, 'published');
  assert.equal(e.short, T.title, 'one name: «سجلي» and the random exam call it by the poem\'s title'); assert.ok(e.title.endsWith(T.title));
  assert.equal(json('site/data/poems.json').poems.find(p => p.id === 'jazariyya').exam, true);
  assert.deepEqual(validate(json('schemas/exam.schema.json'), X), []); assert.equal(X.by, 'ours'); assert.equal(X.review, 'unreviewed'); assert.equal(X.source.text, T.source.sha256);
  for (const f of ['exam.json', 'chapters.json', 'bayt-topic.json', 'codes.json', 'quran-to-tuhfa.json']) { const j = json(SRC + f); assert.equal(j.by, 'ours', f); assert.equal(j.review, 'unreviewed', f); }
  // every round the Tuhfa's exam has, in its order
  assert.deepEqual(X.rounds, json('site/data/exams/tuhfa.json').rounds);
  const ex = normalizeExam(X, RT, e); assert.equal(ex.kind, 'tuhfa'); assert.equal(ex.poem, 'jazariyya');
  for (const r of ex.rounds) { assert.ok(r.title && r.intro, r.id); assert.ok(!/التحفة|للتحفة|البقرة/.test(r.title + r.intro), `${r.id}: the words of a round do not name the Tuhfa or Al-Baqarah`); }
  assert.equal(ex.rounds.find(r => r.id === 'quran-to-tuhfa').title, 'من القرآن إلى الجزرية');
});

test('EX-43: the written rounds are the source files\' questions, each with its id; the tips are ours and reach the owner\'s list (/admin/) until they are reviewed', () => {
  let tips = 0;
  for (const r of ['chapters', 'bayt-topic', 'codes', 'quran-to-tuhfa']) {
    const src = json(SRC + r + '.json'); assert.deepEqual(of(r).map(q => q.id).sort(), src.questions.map(q => `jazariyya/${r}/${q.id}`).sort(), r); assert.ok(src.questions.length >= 1, r);
    tips += of(r).filter(q => q.tip).length;
  }
  console.log(`# written rounds: ${['chapters', 'bayt-topic', 'codes', 'quran-to-tuhfa'].map(r => `${r} ${of(r).length}`).join(', ')}; ${X.questions.length} questions in all`);
  assert.equal(of('chapters').length, 22); assert.equal(of('codes').length, 24); assert.equal(of('bayt-topic').length, 36); assert.equal(of('quran-to-tuhfa').length, 20); assert.equal(X.questions.length, 175);
  assert.equal(X.questions.length, 36 + 30 + 7 + of('chapters').length + of('bayt-topic').length + of('codes').length + of('quran-to-tuhfa').length);
  // ADM-02: review.json lists every tip of this exam, by id, and is itself not precached (OFF-05d)
  const R = json('site/data/review.json'); assert.equal(R.precache, false);
  assert.deepEqual(R.exams, [{ id: 'jazariyya', tips: X.questions.filter(q => q.tip).map(q => q.id) }]); assert.equal(R.exams[0].tips.length, tips);
  assert.ok(!R.tips.some(id => id.startsWith('jazariyya/')), 'not among the look-alike tips of the two books');
  // a multi-bayt answer names abyat of the poem, each once
  for (const q of X.questions) if (q.answer.length > 1) { const bs = q.answer.map(a => parseRef(a.ref).bayt); assert.equal(new Set(bs).size, bs.length, q.id); assert.deepEqual(bs, [...bs].sort((x, y) => x - y), q.id + ': in the poem\'s order'); }
});

test('EX-43: ids are unique and of the exam; every ref resolves; every answer is abyat of this poem inside 1…109', () => {
  const ids = X.questions.map(q => q.id); assert.equal(new Set(ids).size, ids.length);
  for (const q of X.questions) {
    assert.match(q.id, new RegExp(`^jazariyya/${q.type}/\\d{2,}$`)); assert.ok(X.rounds.includes(q.type));
    const ans = answerRefs({ answer: q.answer }); assert.ok(ans.length, q.id);
    for (const r of ans) { const p = parseRef(r); assert.equal(p.kind, 't', q.id); assert.equal(p.poem, 'jazariyya', q.id); assert.ok(p.bayt >= 1 && p.bayt <= N, q.id); }
    for (const it of [...q.prompt, ...q.answer, ...q.answer.flatMap(a => a.chain || [])]) if (it.ref) assert.ok(resolveRef(it.ref, corpus).parts[0].text.length > 0, q.id + ' ' + it.ref);
    for (const s of [q.ask, q.tip].filter(Boolean)) for (const m of s.matchAll(/\[\[(q|m):([^\]|]+)\]\]/g)) assert.ok(resolveRef(m[1] === 'q' ? m[2] : 'm:' + m[2], corpus).parts[0].text, q.id);
  }
});

test('EX-43: the generated rounds are the rule applied to the text — «أكمل البيت» each third bayt of a chapter from its second, «البيت التالي» each fourth following pair from its first, never on or across an added bayt', () => {
  const free = b => !ADDED.includes(b), wantH = [], wantN = [];
  for (const c of T.chapters) {
    const el = []; for (let b = c.from; b <= c.to; b++) if (free(b)) el.push(b); el.forEach((b, i) => { if (i % 3 === 1) wantH.push(b); });
    const pr = []; for (let b = c.from; b < c.to; b++) if (free(b) && free(b + 1)) pr.push(b); pr.forEach((b, i) => { if (i % 4 === 0) wantN.push(b); });
  }
  assert.deepEqual(HEAD.generated['complete-hemistich'], { every: 3, first: 2 }); assert.deepEqual(HEAD.generated['next-bayt'], { every: 4, first: 1 }); assert.equal(HEAD.generated.added, 'skip');
  assert.deepEqual(of('complete-hemistich').map(q => +q.id.split('/')[2]), wantH); assert.deepEqual(of('next-bayt').map(q => +q.id.split('/')[2]), wantN);
  assert.equal(wantH.length, 36); assert.equal(wantN.length, 30);
  for (const q of of('complete-hemistich')) { const b = +q.id.split('/')[2]; assert.deepEqual(q.prompt, [{ ref: `m:jazariyya:${b}:1`, dots: 'after' }]); assert.deepEqual(q.answer, [{ ref: `m:jazariyya:${b}` }]); assert.ok(free(b)); }
  for (const q of of('next-bayt')) { const b = +q.id.split('/')[2]; assert.deepEqual(q.prompt, [{ ref: `m:jazariyya:${b}` }]); assert.deepEqual(q.answer, [{ ref: `m:jazariyya:${b + 1}` }]); assert.ok(free(b) && free(b + 1), 'not across an added bayt'); assert.equal(T.chapters.find(c => b >= c.from && b <= c.to).n, T.chapters.find(c => b + 1 >= c.from && b + 1 <= c.to).n, 'inside one chapter'); }
  // every chapter is asked in «أكمل البيت»
  assert.deepEqual([...new Set(wantH.map(b => T.chapters.find(c => b >= c.from && b <= c.to).n))], T.chapters.map(c => c.n));
  assert.deepEqual(ADDED, [107, 109]);
});

test('EX-43: «السلسلة» — one chain per group of chapters, together every bayt of the poem once and in order (107 and 109 in their places); each opening tells its bayt from every other of its chain; no word ends on the edition\'s punctuation', () => {
  const chains = of('chain'), groups = HEAD.generated.chain.groups; assert.equal(chains.length, groups.length); assert.equal(chains.length, 7);
  assert.deepEqual(groups.flat(), T.chapters.map(c => c.n));
  const all = [];
  chains.forEach((q, i) => {
    const cs = groups[i].map(n => T.chapters[n - 1]), from = cs[0].from, to = cs.at(-1).to, ch = q.answer[0].chain;
    assert.ok(to - from + 1 <= 20, `chain ${i + 1} is ${to - from + 1} abyat: short enough to recite in one go`);
    assert.deepEqual(ch.map(c => parseRef(c.ref).bayt), Array.from({ length: to - from + 1 }, (_, k) => from + k)); all.push(...ch.map(c => parseRef(c.ref).bayt));
    for (const c of cs) assert.ok(q.ask.includes(c.short), q.id); assert.ok(q.ask.endsWith(')'));
    const texts = ch.map(c => resolveRef(c.ref, corpus).parts[0].text);
    assert.equal(new Set(texts).size, texts.length, q.id + ': two abyat open with the same words');
    for (const c of ch) { const p = parseRef(c.ref); assert.equal(p.h, 1); assert.equal(p.words.from, 1); if (p.words.to > 1) assert.ok(ch.some(o => o !== c && bare(T.abyat[parseRef(o.ref).bayt][0].split(' ').slice(0, p.words.to - 1).join(' ')) === bare(T.abyat[p.bayt][0].split(' ').slice(0, p.words.to - 1).join(' '))), `${c.ref}: more words only where another bayt of the chain opens with the same ones (vowel signs and the edition's marks aside)`); }
    for (const t of texts) assert.ok(!PUNCT.test(t.slice(-1)) && !/(^| )[\u060C\u061B:]( |$)/.test(t), `«${t}»`);
    const html = itemHtml(q.answer[0], corpus); assert.equal((html.match(/class="review"/g) || []).length, 1, 'a chain wholly under review says so once'); assert.ok(html.endsWith('</span>'));
    assert.equal(itemText(q.answer[0], corpus), texts.join(' – '));
  });
  assert.deepEqual(all, Array.from({ length: N }, (_, k) => k + 1));
  // the id of a chain is its first bayt («chain/001»), as the other generated ids: another division of the chapters
  // into groups moves no id of a chain that still begins where it did
  assert.deepEqual(chains.map(q => q.id), groups.map(g => `jazariyya/chain/${String(T.chapters[g[0] - 1].from).padStart(3, '0')}`));
  const d = tmpRoot(); edit(d, 'exam.json', j => { j.generated.chain.groups = [[1], [2], ...j.generated.chain.groups.slice(1)]; });
  const r = tool('import-poem-exam.mjs', 'jazariyya', '--root', d); assert.equal(r.status, 0, r.stderr);
  const ids = JSON.parse(fs.readFileSync(path.join(d, 'site/data/exams/jazariyya.json'), 'utf8')).questions.filter(q => q.type === 'chain').map(q => q.id);
  assert.deepEqual(ids, [chains[0].id, `jazariyya/chain/${String(T.chapters[1].from).padStart(3, '0')}`, ...chains.slice(1).map(q => q.id)], 'a group split in two: one new id, the six others as they were');
});

test('EX-43: a selection of words out of a hemistich ends without the edition\'s comma, colon or semicolon; a whole hemistich keeps its own; the Tuhfa and the Quran are not touched', () => {
  const b = Object.keys(T.abyat).map(Number).find(k => PUNCT.test(T.abyat[k][0].split(' ')[0].slice(-1)));   // a bayt whose first word carries a mark
  assert.ok(b, 'the text has such a bayt'); const w = T.abyat[b][0].split(' ')[0];
  assert.equal(resolveRef(`m:jazariyya:${b}:1:1-1`, corpus).parts[0].text, w.replace(/[\u060C\u061B:]+$/, '')); assert.equal(resolveRef(`m:jazariyya:${b}:1`, corpus).parts[0].text, T.abyat[b][0]);
  assert.deepEqual(resolveRef(`m:jazariyya:${b}`, corpus).parts.map(p => p.text), T.abyat[b]);
  const tu = json('site/data/tuhfa/abyat.json'); assert.ok(!Object.values(tu.abyat).flat().some(h => PUNCT.test(h)), 'the Tuhfa\'s text has none of these marks: nothing of it changes');
});

test('EX-43: the drills over a text with punctuation — every token is a word, a first letter is always an Arabic letter, a hidden word is a word, a card of «رتّب الأبيات» does not end on a mark; the main text only', () => {
  const variantWords = Object.values(T.variants || {}).flat().map(v => v.text);
  for (let b = 1; b <= N; b++) {
    for (const h of T.abyat[b]) for (const t of letterTokens(h, 't')) { assert.equal(t.mark, false); assert.match(t.letter, ARABIC, `bayt ${b}: «${t.word}» → «${t.letter}»`); assert.equal(t.letter, firstLetter(t.word)); assert.ok(t.word.replace(/[\u060C\u061B:]/g, '').length > 0); }
    const fl = lettersHtml(T.abyat[b], 'tuhfa', { tap: true }); assert.equal((fl.match(/class="fl"/g) || []).length, T.abyat[b].join(' ').split(' ').length); assert.ok(!/>[\u060C\u061B:]</.test(fl), `bayt ${b}: a mark shown alone`);
    const hd = hideHtml(T.abyat[b], 'tuhfa', b, { stage: STAGES, tap: true }); assert.equal((hd.match(/class="hw"/g) || []).length, T.abyat[b].join(' ').split(' ').length - 1, 'all but the first word hidden at the last stage'); assert.ok(!/>[\u060C\u061B:]</.test(hd));
    assert.ok(!PUNCT.test(opening(corpus, 'tuhfa', b, 3, 'jazariyya').replace(/ …$/, '').slice(-1)), `bayt ${b}`);
    // the words shown are the bayt's own (the main text), never the other print's word
    for (const v of T.variants?.[b] || []) assert.ok(!T.abyat[b][v.h - 1].includes(v.text) || T.abyat[b][v.h - 1].includes(v.at), `bayt ${b}`);
  }
  assert.ok(variantWords.length >= 12);
  // «رتّب الأبيات»: windows of four cover 1…109 and the four cards of each read differently
  const ws = windows(1, N); assert.equal(ws.length, 28); assert.equal(ws.at(-1) + SPAN - 1, N);
  for (const s of ws) { const k = openWords(corpus, 'tuhfa', s, 'jazariyya'); assert.equal(new Set(Array.from({ length: SPAN }, (_, i) => opening(corpus, 'tuhfa', s + i, k, 'jazariyya'))).size, SPAN, `window ${s}`); }
});

test('RND-12: the Jazariyya as a family of the random exam — only its questions when it alone is chosen, numbers inside the range picked (a chapter\'s chip), every question gradable there', () => {
  const e = IDX.exams.find(x => x.id === 'jazariyya'), ex = normalizeExam(X, RT, e), src = [{ id: 'jazariyya', kind: ex.kind, poem: ex.poem, range: e.range, questions: ex.questions.filter(q => isGradable(q.type, 'random')) }];
  const all = buildPool(src, { quran2: [1, 286], tuhfa: [1, 61], jazariyya: [1, N] });
  assert.equal(all.questions.length, X.questions.length); assert.equal(all.generated.length, 12);
  for (const q of [...all.questions, ...all.generated]) { assert.equal(q.src, 'jazariyya'); for (const r of answerRefs(q)) assert.equal(parseRef(r).poem, 'jazariyya'); }
  const c = T.chapters[13], one = buildPool(src, { jazariyya: [c.from, c.to] });   // «المقطوع والموصول», 15 abyat
  assert.ok(one.questions.length >= 5 && one.questions.length < all.questions.length);
  for (const q of [...one.questions, ...one.generated]) for (const r of answerRefs(q)) { const b = parseRef(r).bayt; assert.ok(b >= c.from && b <= c.to, q.id); }
  for (const q of one.generated) assert.match(q.answer[0].ref, /^m:jazariyya:\d+$/);
});

test('EX-43: a Quran example of another sura is in data/quran/extra.json, the Tanzil words — the exam pages read Al-Baqarah and that file only', () => {
  const tz = loadTanzil(), xj = json('site/data/quran/extra.json').ayat; let n = 0;
  for (const q of of('quran-to-tuhfa')) for (const it of q.prompt) { const p = parseRef(it.ref); assert.equal(p.kind, 'q'); if (p.sura !== 2) { assert.equal(xj[`${p.sura}:${p.aya}`], tz.verses.get(`${p.sura}:${p.aya}`), it.ref); n++; } assert.ok(corpus.verse(p.sura, p.aya)); assert.match(it.note, /^[\u0621-\u064A ]+ [\u0660-\u0669]+$/); }
  assert.ok(n >= 1, 'the worked example is of another sura: the path is exercised');
  // the worked example of each written round is built from what the site already has
  const q = of('quran-to-tuhfa')[0], b = parseRef(q.answer[0].ref).bayt, exm = SH.abyat[b].ex.find(e => e.ref === q.prompt[0].ref); assert.ok(exm); assert.equal(resolveRef(q.prompt[0].ref, corpus).parts[0].text, exm.w); assert.equal(q.tip.replace(/\.$/, ''), exm.note);
  assert.equal(of('chapters')[0].prompt[0].ref, `m:jazariyya:${T.chapters[0].to}:2`); assert.equal(of('chapters')[0].answer[0].ref, `m:jazariyya:${T.chapters[1].from}`); assert.ok(of('chapters')[0].tip.includes(T.chapters[1].name));
  assert.match(of('codes')[0].tip, /^«\[\[m:jazariyya:24:2:2-3\]\]»/); assert.equal(resolveRef('m:jazariyya:24:2:2-3', corpus).parts[0].text, T.abyat[24][1].split(' ').slice(1, 3).join(' ').replace(/[\u060C\u061B:]+$/, ''));
  // how many of the sharh's examples can be asked as they are: a (verse, words) pair that stands under one bayt only
  const by = new Map(); for (const [k, v] of Object.entries(SH.abyat)) for (const e of v.ex || []) by.set(e.ref, [...(by.get(e.ref) || []), +k]);
  const total = Object.values(SH.abyat).reduce((a, v) => a + (v.ex?.length || 0), 0), one = [...by.values()].filter(l => l.length === 1).length, baq = [...by.keys()].filter(r => r.startsWith('2:')).length;
  console.log(`# the sharh's Quran examples: ${total} in all, ${by.size} distinct, ${one} under one bayt only (usable as they are; ${by.size - one} under two abyat: a question with two answers), ${baq} of Al-Baqarah (no byte added to extra.json)`);
  assert.equal(total, 187); assert.equal(by.size, 177); assert.equal(one, 169); assert.equal(baq, 28);   // the figures TST-124 and docs/POEM-EXAM-WRITERS.md give
});

test('EX-43: the importer fails on what a writer must not do — typed matn, a typed verse, words found nowhere or twice, an answer outside the poem, an example the sharh does not give, a Latin digit, an id used twice or retired, chapters left out of the chains, a round it does not know', () => {
  const ok = tmpRoot(); let r = tool('import-poem-exam.mjs', 'jazariyya', '--check', '--root', ok); assert.equal(r.status, 0, r.stderr);
  const cases = [
    ['codes.json', j => { j.questions[0].tip = '«' + T.abyat[24][1].split(' ').slice(1, 3).join(' ') + '»: \u0627\u0644\u0642\u0627\u0641'; }, /is not a token \(DATA-02\)/, 'two words of the bayt quoted by hand'],
    ['codes.json', j => { j.questions[0].tip = T.abyat[24][0].replace(/[\u064B-\u0652\u060C:]/g, ''); }, /three words in a row of the poem/, 'the hemistich typed without its vowels'],
    ['codes.json', j => { j.questions[0].tip = '«' + T.abyat[24][1].split(' ')[0] + '»'; }, /typed by hand/, 'one vocalised word of the bayt'],
    // (the reviewer of step 5: the poem and the Quran are compared whole, in every text of ours of every round)
    ['chapters.json', j => { j.questions[0].ask += ' ' + bare(T.abyat[30][0]); }, /three words in a row of the poem/, 'a hemistich typed into the ask of «الأبواب»'],
    ['chapters.json', j => { j.questions[0].tip = bare(T.abyat[70][1]); }, /three words in a row of the poem/, 'a hemistich typed into the tip of «الأبواب»'],
    ['chapters.json', j => { j.questions[0].tip = bare(T.abyat[30][0].split(' ').slice(-2).join(' ') + ' ' + T.abyat[30][1].split(' ')[0]); }, /three words in a row of the poem/, 'three words across the two hemistichs'],
    ['codes.json', j => { j.questions[0].tip = bare(T.abyat[30][1]); }, /three words in a row of the poem/, 'a hemistich of another bayt in a tip of «الرموز»'],
    ['codes.json', j => { j.questions[0].name = bare(T.abyat[30][1]); }, /three words in a row of the poem/, 'a hemistich as the name asked for'],
    ['codes.json', j => { j.questions[0].tip = bare(T.abyat[30][1]).split(' ').join(' \u2014 '); }, /three words in a row of the poem/, 'a hemistich with a dash between its words'],
    ['codes.json', j => { j.questions[0].tip = bare(T.abyat[30][1]).split(' ').map(w => '(' + w + ')').join(' \u0661 '); }, /three words in a row of the poem/, 'a hemistich with brackets and digits between its words'],
    ['codes.json', j => { j.questions[0].tip = bare(T.abyat[30][1]).split(' ').map(w => w[0] + '\u200C' + w.slice(1)).join(' '); }, /invisible character/, 'a hemistich with a zero-width character inside each word'],
    ['codes.json', j => { j.questions[0].tip = '\u201C' + bare(T.abyat[30][1]).split(' ').slice(0, 2).join(' ') + '\u201D'; }, /Latin quotation mark/, 'two words of the poem in Latin quotation marks'],
    ['codes.json', j => { j.questions[0].tip = TZ.verses.get('112:1'); }, /three words in a row of the Quran/, 'a whole verse typed as the Tanzil text has it'],
    ['codes.json', j => { j.questions[0].tip = TZ.verses.get('2:2').replace(/[\u064B-\u0652\u06D6-\u06ED]/g, '').replace(/\u0670/g, '\u0627').replace(/\u0671/g, '\u0627').replace(/ +/g, ' '); }, /three words in a row of the Quran/, 'a verse typed in everyday spelling (the small alif an alif)'],
    ['chapters.json', j => { j.questions[0].tip = TZ.verses.get('108:1').replace(/[\u064B-\u0652\u0670]/g, ''); }, /three words in a row of the Quran/, 'a verse typed without its signs, in a tip of «الأبواب»'],
    ['bayt-topic.json', j => { j.questions[0].tip = TZ.verses.get('103:1') + ' ' + TZ.verses.get('103:2').split(' ').slice(0, 2).join(' '); }, /three words in a row of the Quran/, 'words across the end of a verse'],
    ['codes.json', j => { j.questions[0].tip = '«' + T.abyat[30][0].split(' ')[0].replace(/[\u060C\u061B:]/g, '') + '»'; }, /typed by hand/, 'one vocalised word of another bayt'],
    ['codes.json', j => { j.questions[0].tip = '\uFD3F[[q:2:5|\u0645\u0646 \u0631\u0628\u0647\u0645]]\uFD3E'; }, /outside a token/, 'the Quran\'s brackets'],
    ['codes.json', j => { j.questions[0].tip = '\u0671\u0644\u0644\u0647'; }, /outside a token/, 'the alif of wasl'],
    ['codes.json', j => { j.questions[0].tip = '\u0642\u0627\u0644\u0648\u0627\u06DF'; }, /outside a token/, 'a mark of the Quran\'s text'],
    ['exam.json', j => { j.roundText.summary.intro = bare(T.abyat[30][1]); }, /three words in a row of the poem/, 'a round\'s own words'],
    ['codes.json', j => { j.questions[0].tip = '«[[m:jazariyya:24|\u0642\u0637\u0628 \u0642\u0637\u0628]]»'; }, /found 0 times in bayt 24/, 'words that are not in the bayt'],
    ['codes.json', j => { j.questions[0].tip = '«[[m:jazariyya:300|\u0642\u0637\u0628]]»'; }, /no bayt 300/, 'a token of a bayt the poem does not have'],
    ['codes.json', j => { j.questions[0].tip = '«[[t:24|\u0642\u0637\u0628 \u062C\u062F]]»'; }, /names this poem/, 'a token of another poem'],
    ['codes.json', j => { j.questions[0].bayt = 110; }, /bayt must be a bayt of the poem/, 'an answer outside the poem'],
    ['codes.json', j => { j.questions[0].name += ' 5'; }, /Latin letter or a Western digit/, 'a Western digit'],
    ['codes.json', j => { j.questions.push({ ...j.questions[0] }); }, /the id is used twice/, 'an id twice'],
    ['codes.json', j => { j.by = 'someone'; }, /by "ours"/, 'not marked ours'],
    ['bayt-topic.json', j => { delete j.questions[0].tip; }, /the tip is the answer/, 'a topic question without its topic'],
    ['chapters.json', j => { j.questions[0].chapter = 18; }, /a chapter that has one after it/, 'the last chapter has no next'],
    ['chapters.json', j => { j.questions[0].chapter = 2; }, /does not name its chapter/, 'the ask names another chapter'],
    ['quran-to-tuhfa.json', j => { j.questions[0].words = '\u0644\u064E\u0647\u064E\u0628\u064D'; }, /plain spelling/, 'the Quran word typed with its vowels'],
    ['quran-to-tuhfa.json', j => { j.questions[0].words = '\u0643\u062A\u0627\u0628'; }, /found 0 times in 111:3/, 'words that are not in the verse'],
    ['quran-to-tuhfa.json', j => { j.questions[0].verse = '2:2'; j.questions[0].words = '\u0641\u064A\u0647'; }, /found 2 times in 2:2|is not an example of the sharh/, 'words found twice, or not the sharh\'s example'],
    ['quran-to-tuhfa.json', j => { j.questions[0].bayt = 25; }, /is not an example of the sharh under bayt 25/, 'the example under another bayt'],
    ['quran-to-tuhfa.json', j => { j.questions[0].verse = '115:1'; }, /not a verse of the Tanzil text/, 'no such verse'],
    ['quran-to-tuhfa.json', j => { j.questions[0].tip = '«\u0644\u064E\u0647\u064E\u0628\u064D»'; }, /typed by hand/, 'the verse\'s word typed in the tip'],
    ['exam.json', j => { j.generated.chain.groups.pop(); }, /must name every chapter once/, 'chapters left out of the chains'],
    ['exam.json', j => { j.rounds.push('pages'); }, /is not a round of a poem's exam/, 'a round of the Quran exams'],
    ['exam.json', j => { j.retired = ['jazariyya/codes/01']; }, /retired id is used again/, 'a retired id'],
    ['exam.json', j => { j.generated['next-bayt'] = { every: 0, first: 1 }; }, /needs \{ every, first \}/, 'a rule that is not a rule'],
    ['exam.json', j => { j.generated.added = 'ask'; }, /is not what the importer writes/, 'a changed rule is a changed exam: --check says the site file is stale']
  ];
  for (const [file, fn, re, what] of cases) { const d = tmpRoot(); edit(d, file, fn); fails(d, re, what); }
  // the names of the chapters are not the poem: an ask may say a name of three words or more — every chapter's does
  assert.ok(T.chapters.some(c => c.short.split(' ').length >= 3)); assert.ok(json(SRC + 'chapters.json').questions.some(q => T.chapters[q.chapter - 1].short.split(' ').length >= 3 && q.ask.includes(T.chapters[q.chapter - 1].short)));
  // an example the sharh does not give passes once the writer says why
  const d = tmpRoot(); edit(d, 'quran-to-tuhfa.json', j => { j.questions[0].bayt = 25; j.questions[0].notInSharh = '\u0645\u062B\u0627\u0644 \u062C\u062F\u064A\u062F'; });
  r = tool('import-poem-exam.mjs', 'jazariyya', '--root', d); assert.equal(r.status, 0, r.stderr); assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'site/data/exams/jazariyya.json'), 'utf8')).questions.find(q => q.type === 'quran-to-tuhfa').answer[0].ref, 'm:jazariyya:25');
  // a written round with nothing written is not a tab; a round file whose round is not in exam.json fails
  const e = tmpRoot(); edit(e, 'codes.json', j => { j.questions = []; }); r = tool('import-poem-exam.mjs', 'jazariyya', '--root', e); assert.equal(r.status, 0, r.stderr);
  assert.ok(!JSON.parse(fs.readFileSync(path.join(e, 'site/data/exams/jazariyya.json'), 'utf8')).rounds.includes('codes'));
  const f = tmpRoot(); edit(f, 'exam.json', j => { j.rounds = j.rounds.filter(x => x !== 'codes'); }); r = tool('import-poem-exam.mjs', 'jazariyya', '--root', f); assert.equal(r.status, 1); assert.match(r.stderr, /codes\.json is there, but "codes" is not in the rounds/);
  // a text with a mark standing alone is refused: it would be a word, and a first letter, in the drills
  const g = tmpRoot(), af = path.join(g, 'site/data/jazariyya/abyat.json'), aj = JSON.parse(fs.readFileSync(af, 'utf8')); aj.abyat[5][0] = aj.abyat[5][0].replace(' ', ' \u060C '); fs.writeFileSync(af, JSON.stringify(aj));
  r = tool('import-poem-exam.mjs', 'jazariyya', '--root', g); assert.equal(r.status, 1); assert.match(r.stderr, /bayt 5, hemistich 1: «\u060C» is not a word/);
});

test('EX-43: any poem — the fixture poem of 5 abyat in 2 chapters gets its generated rounds from an exam.json alone, with `t:`-free refs of its own', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khayr-pex-fx-')); tmp.push(d); fs.cpSync(path.join(ROOT, 'tests/fixtures/poem'), d, { recursive: true });
  assert.equal(tool('import-poem.mjs', 'fx', '--root', d).status, 0);
  const dir = path.join(d, 'data/source/poems/fx/exam'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'exam.json'), JSON.stringify({ schema: 'poem-exam-source', by: 'ours', review: 'unreviewed', rounds: ['complete-hemistich', 'next-bayt', 'chain', 'which-number'], generated: { 'complete-hemistich': { every: 1, first: 1 }, 'next-bayt': { every: 1, first: 1 }, chain: { groups: [[1, 2]] } } }));
  const r = tool('import-poem-exam.mjs', '--all', '--root', d); assert.equal(r.status, 0, r.stderr + r.stdout);
  const x = JSON.parse(fs.readFileSync(path.join(d, 'site/data/exams/fx.json'), 'utf8')); assert.deepEqual(validate(json('schemas/exam.schema.json'), x), []);
  assert.deepEqual(x.questions.filter(q => q.type === 'complete-hemistich').map(q => q.answer[0].ref), [1, 2, 3, 4, 5].map(b => `m:fx:${b}`));
  assert.deepEqual(x.questions.filter(q => q.type === 'next-bayt').map(q => q.prompt[0].ref), ['m:fx:1', 'm:fx:2', 'm:fx:4'], 'never from the last bayt of a chapter into the next chapter');
  assert.equal(x.questions.find(q => q.type === 'chain').answer[0].chain.length, 5); assert.deepEqual(x.summary, []); assert.deepEqual(x.rounds, ['complete-hemistich', 'next-bayt', 'chain', 'which-number']);
  assert.equal(tool('import-poem-exam.mjs', 'fx', '--check', '--root', d).status, 0);
});
