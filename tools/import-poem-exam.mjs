#!/usr/bin/env node
// Writer of site/data/exams/<id>.json — the exam of a poem (EX-43) — from the poem's text and its exam source.
//
//   node tools/import-poem-exam.mjs <id> | --all  [--check] [--root <dir>]
//
// <id>: a poem of site/data/poems.json; --all: every poem that has data/source/poems/<id>/exam/exam.json (the Tuhfa
// has none: its exam file is the one ported from the first exam page, and this tool never touches it); --check: the
// site file is compared with what would be written; --root: a folder laid out like the repository (the tests' fixture).
// tools/import-poem.mjs (and, for the round of Quran examples, tools/import-poem-sharh.mjs) must have run first.
//
// The source, data/source/poems/<id>/exam/ (docs/POEM-EXAM-WRITERS.md says what a writer fills in):
//   exam.json                 { schema: "poem-exam-source", by: "ours", review, rounds: [round ids in order],
//                               roundText?, summaryTitle?, retired?, generated: { "complete-hemistich": { every, first },
//                               "next-bayt": { every, first }, chain: { groups: [[chapter numbers]…] }, added: "skip" | "ask" } }
//   chapters.json             { round: "chapters", questions: [{ id, chapter, ask, tip?, reverse? }] }
//   bayt-topic.json           { round: "bayt-topic", questions: [{ id, bayt, h?, tip }] }
//   codes.json                { round: "codes", questions: [{ id, name, bayt, tip? }] }
//   quran-to-tuhfa.json       { round: "quran-to-tuhfa", questions: [{ id, verse, words, bayt, tip?, notInSharh? }] }
// (`bayt`: a number, or a list when the answer is several abyat.)
//
// Made from the text alone — no written content (the three «generated» rounds; the five drills «رقم عشوائي», «ما رقمه؟»,
// «أوائل الحروف», «الإخفاء التدريجي», «رتّب الأبيات» are made by the exam page from the exam's range and need no data):
//   complete-hemistich   in every chapter, each `every`-th bayt from its `first` one: the first hemistich → the bayt
//   next-bayt            in every chapter, each `every`-th pair of abyat that follow each other: a bayt → the next
//   chain                one per group of chapters: the opening word of each bayt in order — as many words as tell it
//                        from every other bayt of the chain
// `added: "skip"`: abyat that are not in the text of the edition followed (`added` of the poem's file) are not asked for
// in the first two, and no question crosses them — which bayt follows the one before them depends on the edition; the
// chain and the drills keep the poem's numbering as the matn page shows it.
//
// Never typed (CLAUDE.md rule 4): a word of the poem or of the Quran in an `ask`, `tip`, `name` or a round's text is a
// token — «[[m:<id>:N|the words in plain spelling]]» (the Tuhfa: «[[t:N|…]]»), «[[q:S:A|…]]» — found in that bayt or
// verse exactly once and written as a reference with its word numbers; the edition's commas, colons and semicolons on
// a word of the poem are not part of the word (matched without them). A Quran example is [verse, words in plain
// spelling]: found once in the Tanzil text of the verse. Refused in every text of ours, whichever round it is in
// (docs/POEM-EXAM-WRITERS.md lists the same, and what cannot be caught):
//   - a quotation «…» of two words or more that is not a token;
//   - one vocalised word in «…» that is a word of the poem (any bayt), or of the question's verse;
//   - three words in a row, outside a token, that stand in a row anywhere in the poem (the names of its chapters
//     aside), or anywhere in a sura of the Tanzil text (vowel signs aside; the small alif read as written or as an alif);
//   - ﴿ ﴾, the alif of wasl «\u0671» and the Quran's annotation marks (U+06D6\u2013U+06ED) outside a token;
//   - a Latin letter or a Western digit.
// An answer is always a bayt of this poem.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, tryJson, stringify, sha256, ok, fail } from './lib/util.mjs';
import { poemFiles, listPoems, poemArgs } from './lib/poems.mjs';
import { tokens, wordIndex, baytRef } from '../site/assets/js/core/refs.js';

const { root, check, all, ids } = poemArgs();
const examDir = id => path.join(root, 'data/source/poems', id, 'exam');
const todo = all ? listPoems(root).map(p => p.id).filter(id => fs.existsSync(path.join(examDir(id), 'exam.json'))) : ids;
if (!todo.length && !all) { fail('usage: node tools/import-poem-exam.mjs <id> | --all [--check] [--root <dir>]'); process.exit(1); }

const PUNCT = /[\u060C\u061B:]/g;                       // the edition's comma, semicolon and colon on a word of a poem
const HARAKAT = /[\u064B-\u0652]/;
const plain = w => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[\u0671\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A');
const pw = w => plain(w.replace(PUNCT, ''));            // a word of a poem, as it is compared
const AR = n => String(n).replace(/\d/g, d => String.fromCharCode(0x0660 + +d));
const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671]/;
const ROUNDS_GEN = ['complete-hemistich', 'next-bayt', 'chain'], ROUNDS_WRITTEN = ['chapters', 'bayt-topic', 'codes', 'quran-to-tuhfa'];
const ROUNDS_DRILL = ['random-number', 'which-number', 'first-letters', 'progressive-hide', 'order-verses'];

// the Tanzil text, as tools/import-poem-sharh.mjs reads it (the basmala prefixed to verse 1 is not part of the verse)
const TZ = new Map(); let basm = null;
for (const line of fs.readFileSync(path.join(ROOT, 'data/source/quran-uthmani.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue; const [s, a, ...r] = line.replace(/\r$/, '').split('|'); let t = r.join('|');
  if (s === '1' && a === '1') basm = t; if (a === '1' && s !== '1' && s !== '9' && basm && t.startsWith(basm + ' ')) t = t.slice(basm.length + 1);
  TZ.set(`${s}:${a}`, t);
}
const SURAS = readJson(path.join(ROOT, 'site/data/quran/meta.json')).suras;
// every run of three words of the Tanzil text, sura by sura (a run may cross the end of a verse), vowel signs off —
// as written (the small alif dropped) and as a writer would type it (the small alif an alif; «\u0621\u0627» an alif)
const QMARK = /[\uFD3E\uFD3F\u0671\u06D6-\u06ED]/;
const three = (w, set) => { for (let i = 0; i + 3 <= w.length; i++) set.add(w[i] + ' ' + w[i + 1] + ' ' + w[i + 2]); };
const qPlain = w => plain(w).replace(/\u0621\u0627/g, '\u0627'), qTyped = w => qPlain(w.replace(/\u0670/g, '\u0627'));
const Q3 = new Set();
{ const bySura = new Map(); for (const [k, t] of TZ) { const s = k.split(':')[0]; if (!bySura.has(s)) bySura.set(s, []); bySura.get(s).push(...tokens(t).filter(x => LETTER.test(x))); }
  for (const w of bySura.values()) { three(w.map(qPlain), Q3); three(w.map(qTyped), Q3); } }

let bad = 0;
/** Where `want` (plain spelling) stands in a text: the 1-based word numbers [from, to] of every place it is found. */
function find(text, kind, want) {
  const toks = tokens(text), idx = wordIndex(toks, kind), ws = idx.map(i => (kind === 'q' ? plain(toks[i]) : pw(toks[i]))), w = want.trim().split(/\s+/).map(kind === 'q' ? plain : pw);
  const hits = []; for (let i = 0; i + w.length <= ws.length; i++) if (w.every((x, k) => ws[i + k] === x)) hits.push([i + 1, i + w.length]);
  return hits;
}
const span = ([a, b]) => (a === b ? String(a) : `${a}-${b}`);

for (const id of todo) {
  const F = poemFiles(id, root), dir = examDir(id), rel = f => path.relative(root, path.join(dir, f)), start = bad;
  const E = m => { fail(`${id} exam: ${m}`); bad++; };
  const T = tryJson(F.abyat);
  if (!T) { E(`${F.rel.abyat} is missing (run node tools/import-poem.mjs ${id})`); continue; }
  const src = tryJson(path.join(dir, 'exam.json'));
  if (!src) { E(`${rel('exam.json')} is missing or not JSON`); continue; }
  const N = Object.keys(T.abyat).length, added = new Set(Object.keys(T.added || {}).map(Number)), ref = (b, rest = '') => baytRef(b, id) + rest;
  const tok = F.legacy ? 't' : `m:${id}`;                 // how this poem is named in a token and a ref
  const chOf = b => T.chapters.find(c => b >= c.from && b <= c.to);
  if (src.schema !== 'poem-exam-source' || src.by !== 'ours' || !['unreviewed', 'reviewed'].includes(src.review)) E(`${rel('exam.json')}: schema "poem-exam-source", by "ours" and review "unreviewed" | "reviewed" are expected (CNT-01)`);
  // the text itself: every token of a hemistich is a word — a punctuation mark never stands alone (it would be shown
  // as a word, and as a first letter, in the drills)
  for (const [b, hs] of Object.entries(T.abyat)) hs.forEach((h, i) => { for (const t of tokens(h)) if (!LETTER.test(t)) E(`bayt ${b}, hemistich ${i + 1}: «${t}» is not a word (a mark standing alone)`); });

  const G = src.generated || {}, skip = G.added !== 'ask', free = b => !(skip && added.has(b));
  if (!['skip', 'ask', undefined].includes(G.added)) E(`${rel('exam.json')}: generated.added is "skip" or "ask"`);
  const rounds = src.rounds || [], questions = [], seen = new Set(), retired = new Set(src.retired || []);
  for (const r of rounds) if (!['summary', ...ROUNDS_GEN, ...ROUNDS_WRITTEN, ...ROUNDS_DRILL].includes(r)) E(`${rel('exam.json')}: round "${r}" is not a round of a poem's exam`);
  if (new Set(rounds).size !== rounds.length) E(`${rel('exam.json')}: a round is named twice`);
  const push = q => {
    if (seen.has(q.id)) E(`${q.id}: the id is used twice`); if (retired.has(q.id)) E(`${q.id}: a retired id is used again`);
    seen.add(q.id); questions.push(q);
  };
  const step = name => { const o = G[name] || {}; if (!(Number.isInteger(o.every) && o.every >= 1 && Number.isInteger(o.first) && o.first >= 1)) { E(`${rel('exam.json')}: generated["${name}"] needs { every, first } (whole numbers from 1)`); return null; } return o; };
  const p3 = b => String(b).padStart(3, '0');

  // ---------- made from the text ----------
  if (rounds.includes('complete-hemistich')) {
    const o = step('complete-hemistich');
    if (o) for (const c of T.chapters) {
      const el = []; for (let b = c.from; b <= c.to; b++) if (free(b)) el.push(b);
      el.forEach((b, i) => { if (i >= o.first - 1 && (i - (o.first - 1)) % o.every === 0) push({ id: `${id}/complete-hemistich/${p3(b)}`, type: 'complete-hemistich', prompt: [{ ref: ref(b, ':1'), dots: 'after' }], answer: [{ ref: ref(b) }] }); });
    }
  }
  if (rounds.includes('next-bayt')) {
    const o = step('next-bayt');
    if (o) for (const c of T.chapters) {
      const el = []; for (let b = c.from; b < c.to; b++) if (free(b) && free(b + 1)) el.push(b);
      el.forEach((b, i) => { if (i >= o.first - 1 && (i - (o.first - 1)) % o.every === 0) push({ id: `${id}/next-bayt/${p3(b)}`, type: 'next-bayt', prompt: [{ ref: ref(b) }], answer: [{ ref: ref(b + 1) }] }); });
    }
  }
  if (rounds.includes('chain')) {
    const groups = G.chain?.groups;
    if (!Array.isArray(groups) || !groups.length) E(`${rel('exam.json')}: generated.chain.groups is a list of lists of chapter numbers`);
    else {
      // the groups are runs of chapters that follow each other, and together they are the whole poem, once
      const flat = groups.flat();
      if (JSON.stringify(flat) !== JSON.stringify(T.chapters.map(c => c.n))) E(`${rel('exam.json')}: generated.chain.groups must name every chapter once, in order (${T.chapters.length} chapters)`);
      else groups.forEach(g => {
        const cs = g.map(n => T.chapters[n - 1]), from = cs[0].from, to = cs.at(-1).to;
        const open = Array.from({ length: to - from + 1 }, (_, i) => tokens(T.abyat[from + i][0]).map(pw));
        const chain = open.map((w, i) => {
          let k = 1; while (k < w.length && open.some((o, j) => j !== i && o.slice(0, k).join(' ') === w.slice(0, k).join(' '))) k++;
          return { ref: ref(from + i, `:1:1-${k}`) };
        });
        // the id is the chain's first bayt: a change of the groups moves no other chain's id
        push({ id: `${id}/chain/${p3(from)}`, type: 'chain', ask: `${cs.map(c => c.short || c.name).join('\u060C ')} (${AR(from)}\u2013${AR(to)})`,
          prompt: [{ ref: ref(from, `:1:1-${Math.min(2, open[0].length)}`) }, { text: '\u2190', dots: 'after' }], answer: [{ chain, sep: ' \u2013 ' }] });
      });
    }
  }

  // ---------- written rounds ----------
  // the whole poem, as it is compared: its words, and every run of three of them (a run may cross a hemistich or a bayt)
  const POEM_W = new Set(), POEM3 = new Set();
  { const w = Object.values(T.abyat).flat().flatMap(h => tokens(h).map(pw)).filter(Boolean); for (const x of w) POEM_W.add(x); three(w, POEM3); }
  // the names of the chapters are the editor's headings, not the poem: a text of ours may say them
  const NAMES = [...new Set(T.chapters.flatMap(c => [c.name, c.short]).filter(Boolean).map(x => x.split(/\s+/).map(w => pw(w.replace(/[\[\]]/g, ''))).filter(Boolean).join(' ')))].sort((x, y) => y.length - x.length);
  /** A text of ours: its tokens become references; typed matn, typed Quran, Latin letters and Western digits fail. */
  function ours(text, where, { verse = null } = {}) {
    if (typeof text !== 'string' || !text.trim()) { E(`${where}: an Arabic text is expected`); return ''; }
    const out = text.replace(/\[\[(q|t|m:[a-z0-9-]+):([0-9:]+)\|([^\]]+)\]\]/g, (allm, k, at, want) => {
      if (k === 'q') {
        const v = TZ.get(at); if (!v) { E(`${where}: ${allm}: no verse ${at} in the Tanzil text`); return allm; }
        const hits = find(v, 'q', want); if (hits.length !== 1) { E(`${where}: ${allm}: found ${hits.length} times in ${at}`); return allm; }
        return `[[q:${at}:${span(hits[0])}]]`;
      }
      if (k !== tok) { E(`${where}: ${allm}: a token of this exam names this poem (${tok})`); return allm; }
      const b = +at; if (!T.abyat[b]) { E(`${where}: ${allm}: the poem has no bayt ${at}`); return allm; }
      const hits = T.abyat[b].flatMap((h, i) => find(h, 't', want).map(x => [i + 1, x]));
      if (hits.length !== 1) { E(`${where}: ${allm}: found ${hits.length} times in bayt ${b} (the words must stand in one hemistich, once)`); return allm; }
      return `[[${tok}:${b}:${hits[0][0]}:${span(hits[0][1])}]]`;
    });
    const bare = out.replace(/\[\[[^\]]+\]\]/g, '\u0001');
    if (/\[\[|\]\]/.test(bare)) E(`${where}: a token is not «[[${tok}:N|words]]» or «[[q:S:A|words]]»`);
    if (/[A-Za-z0-9]/.test(bare)) E(`${where}: a Latin letter or a Western digit (numbers are written ${AR(123)})`);
    if (/[\p{Cf}\u08D3-\u08FF\uFB50-\uFD3D\uFD40-\uFDFF\uFE70-\uFEFF"\u201C\u201D\u2018\u2019]/u.test(bare.replace(/\u0001/g, ''))) E(`${where}: an invisible character, a presentation form, a mark of the Quran's text or a Latin quotation mark — type plain Arabic letters and quote with « » only`);
    if (QMARK.test(bare)) E(`${where}: \uFD3F \uFD3E, the alif of wasl or a mark of the Quran's text outside a token — Quran words are typed by hand nowhere; use «[[q:S:A|words]]»`);
    for (const m of bare.matchAll(/«([^«»]+)»/g)) {
      if (m[1].includes('\u0001')) continue;
      const w = m[1].split(/\s+/).filter(x => LETTER.test(x));
      if (w.length >= 2) E(`${where}: the quotation «${m[1]}» is not a token (DATA-02)`);
      else if (w.length && HARAKAT.test(m[1]) && (POEM_W.has(pw(w[0])) || (verse && find(TZ.get(verse), 'q', w[0]).length))) E(`${where}: «${m[1]}» is the poem's or the verse's word typed by hand — use a token`);
    }
    // three words in a row of the poem or of the Quran, outside a token
    for (const seg of bare.split('\u0001')) {
      const all = seg.replace(/\u0640/g, '').replace(/[^\u0621-\u063A\u0641-\u0652\u0670\u0671]/g, ' ').split(/\s+/).map(x => pw(x)).filter(Boolean);
      // against the poem: without the chapters' names
      let s = ' ' + all.join(' ') + ' '; for (const nm of NAMES) s = s.split(' ' + nm + ' ').join(' \u0001 ');
      for (const part of s.split('\u0001')) { const w = part.trim().split(' ').filter(Boolean); for (let i = 0; i + 3 <= w.length; i++) { const r = w.slice(i, i + 3).join(' '); if (POEM3.has(r)) E(`${where}: «${r}» is three words in a row of the poem, typed by hand — use a token`); } }
      const q = all.map(qPlain); for (let i = 0; i + 3 <= q.length; i++) { const r = q.slice(i, i + 3).join(' '); if (Q3.has(r)) E(`${where}: «${r}» is three words in a row of the Quran, typed by hand — use a token`); }
    }
    return out;
  }
  const bayts = (q, where) => { const l = Array.isArray(q.bayt) ? q.bayt : [q.bayt]; if (!l.length || !l.every(b => Number.isInteger(b) && T.abyat[b])) { E(`${where}: bayt must be a bayt of the poem (1\u2026${N}), or a list of them`); return null; } return l; };
  const WRITE = {
    chapters(q, w) {
      const c = T.chapters[q.chapter - 1], rev = !!q.reverse;
      if (!c || (rev ? q.chapter < 2 : q.chapter >= T.chapters.length)) { E(`${w}: chapter ${q.chapter}: ${rev ? 'a chapter that has one before it' : 'a chapter that has one after it'} is expected`); return null; }
      const ask = ours(q.ask, w + '.ask'), sh = c.short || c.name;
      if (!ask.includes(sh)) E(`${w}.ask does not name its chapter «${sh}»`);
      // forward: the end of the chapter → the first bayt of the next; reverse: the first bayt of the chapter → the bayt before it
      return rev ? { ask, prompt: [{ ref: ref(c.from, ':1'), dots: 'after' }], answer: [{ ref: ref(c.from - 1) }] }
        : { ask, prompt: [{ ref: ref(c.to, ':2'), dots: 'before' }], answer: [{ ref: ref(c.to + 1) }] };
    },
    'bayt-topic'(q, w) {
      const l = bayts(q, w); if (!l) return null; const h = q.h ?? 1;
      if (l.length !== 1 || ![1, 2].includes(h)) { E(`${w}: one bayt, and h 1 or 2`); return null; }
      if (!q.tip) E(`${w}: the tip is the answer to «what is this bayt about» — it is expected`);
      return { prompt: [{ ref: ref(l[0], ':' + h), dots: h === 1 ? 'after' : 'before' }], answer: [{ ref: ref(l[0]) }] };
    },
    codes(q, w) {
      const l = bayts(q, w); if (!l) return null;
      return { prompt: [{ text: ours(q.name, w + '.name') }], answer: l.map(b => ({ ref: ref(b) })) };
    },
    'quran-to-tuhfa'(q, w) {
      const l = bayts(q, w); if (!l) return null;
      const m = /^(\d+):(\d+)$/.exec(q.verse || ''), v = m && TZ.get(q.verse);
      if (!v) { E(`${w}: verse "${q.verse}" is not a verse of the Tanzil text (sura:aya)`); return null; }
      if (typeof q.words !== 'string' || HARAKAT.test(q.words)) { E(`${w}: words are written in plain spelling, without vowel signs (the Tanzil words are cut by the tool)`); return null; }
      const hits = find(v, 'q', q.words);
      if (hits.length !== 1) { E(`${w}: «${q.words}» found ${hits.length} times in ${q.verse}`); return null; }
      const r = `${q.verse}:${span(hits[0])}`;
      // the example is one the sharh gives under the bayt it is answered by — or the writer says why it is not
      const sharh = tryJson(F.sharhOut)?.abyat || {};
      if (!l.some(b => (sharh[b]?.ex || []).some(e => e.ref === r)) && !(typeof q.notInSharh === 'string' && q.notInSharh.trim())) E(`${w}: ${r} is not an example of the sharh under bayt ${l.join(', ')} — check the bayt, or say why in "notInSharh"`);
      return { prompt: [{ ref: r, note: `${SURAS[+m[1] - 1].name} ${AR(+m[2])}` }], answer: l.map(b => ({ ref: ref(b) })), verse: q.verse };
    }
  };
  const counts = {};
  for (const round of ROUNDS_WRITTEN) {
    const file = round + '.json', doc = tryJson(path.join(dir, file));
    if (!rounds.includes(round)) { if (doc) E(`${rel(file)} is there, but "${round}" is not in the rounds of exam.json`); continue; }
    if (!doc) { E(`${rel(file)} is missing or not JSON (round "${round}" is in exam.json)`); continue; }
    if (doc.round !== round || doc.by !== 'ours' || !['unreviewed', 'reviewed'].includes(doc.review) || !Array.isArray(doc.questions)) { E(`${rel(file)}: round "${round}", by "ours", review and questions are expected (CNT-01)`); continue; }
    for (const q of doc.questions) {
      const w = `${rel(file)} ${q.id}`;
      if (!/^\d{2,}$/.test(q.id || '')) { E(`${w}: id is two digits or more ("01")`); continue; }
      const x = WRITE[round](q, w); if (!x) continue;
      const { verse, ...body } = x, l = Array.isArray(q.bayt) ? q.bayt : q.bayt ? [q.bayt] : [];
      const tip = q.tip ? ours(q.tip, w + '.tip', { verse }) : null;
      push({ id: `${id}/${round}/${q.id}`, type: round, ...(body.ask ? { ask: body.ask } : {}), prompt: body.prompt, answer: body.answer, ...(tip ? { tip } : {}) });
    }
    counts[round] = doc.questions.length;
  }
  // a written round with nothing written yet is not a round of the exam (no empty tab)
  const shown = rounds.filter(r => !ROUNDS_WRITTEN.includes(r) || counts[r] > 0);
  const order = new Map(shown.map((r, i) => [r, i]));
  questions.sort((a, b) => order.get(a.type) - order.get(b.type) || a.id.localeCompare(b.id));

  const roundText = {};
  for (const [k, v] of Object.entries(src.roundText || {})) {
    if (!rounds.includes(k)) { E(`${rel('exam.json')}: roundText.${k} is not one of the rounds`); continue; }
    roundText[k] = { ...(v.title ? { title: ours(v.title, `roundText.${k}.title`) } : {}), ...(v.intro ? { intro: ours(v.intro, `roundText.${k}.intro`) } : {}) };
  }
  const out = {
    schema: 'exam', version: src.version || '1.0.0', id, by: src.by, review: src.review,
    source: { tool: 'tools/import-poem-exam.mjs', dir: path.relative(root, dir).split(path.sep).join('/'), text: T.source?.sha256 || sha256(JSON.stringify(T.abyat)) },
    // «قبل أن تبدأ»: the chapters of the poem, by the names its text file gives them
    summary: shown.includes('summary') ? [{ kind: 'chapters', title: ours(src.summaryTitle, 'summaryTitle'), items: T.chapters.map(c => ({ chapter: c.n, text: c.name })) }] : [],
    rounds: shown, roundText, questions, retired: [...retired].sort()
  };
  if (bad > start) continue;
  const text = stringify(out) + '\n', dest = path.join(root, 'site/data/exams', id + '.json');
  if (check) { if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== text) { E(`site/data/exams/${id}.json is not what the importer writes (run node tools/import-poem-exam.mjs ${id})`); continue; } }
  else { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, text); }
  const per = shown.filter(r => r !== 'summary' && !ROUNDS_DRILL.includes(r)).map(r => `${r} ${questions.filter(q => q.type === r).length}`).join(', ');
  ok(`${id} exam: ${questions.length} questions (${per}); drills over 1\u2013${N}: ${shown.filter(r => ROUNDS_DRILL.includes(r)).join(', ')} ${check ? '\u2014 matches the source' : '\u2014 written'}`);
}
if (bad) process.exit(1);
