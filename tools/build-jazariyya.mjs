#!/usr/bin/env node
// Writes the three source files of «المقدمة الجزرية» (LIC-34) from the two inputs — by script, never typed:
//
//   data/source/poems/jazariyya/matn.json      the 109 abyat
//   data/source/poems/jazariyya/variants.json  the other word of دار المغني's print, where it has one
//   data/source/poems/jazariyya/poem.json      names, editions, chapters, review state
//
//   node tools/build-jazariyya.mjs --diff <jazariyya-diff.json> [--report]   write the three files
//   node tools/build-jazariyya.mjs --diff <jazariyya-diff.json> --check      write nothing; fail unless the three
//                                                                            files are byte for byte what is written
//   (… --root <dir>: a folder laid out like the repository, for the tests)
//   node tools/build-jazariyya.mjs --check                                   without the second input (it is kept
//                                                                            outside Git): everything that comes from
//                                                                            text-qasim.json is rebuilt and compared;
//                                                                            what came from the other print is checked
//                                                                            for shape and place
//
// Input 1, in the repository: data/source/poems/jazariyya/text-qasim.json — the 107 abyat of Shamela book 581
// («ت القاسم»), their chapter headings and the edition's card. The owner (2026-12-25): «القاسم في الكل» — this is the
// text of all 107.
// Input 2, outside Git (it holds the editor's footnotes, which never enter the repository): the comparison with
// Shamela book 12093 («ط المغني») — `differing` (kind, skeleton_diff, both readings), `added_in_maghni` (two abyat),
// `maghni_card`. Only the fields named here are read; no footnote field is.
//
// What is done to Qasim's text, and nothing else (RULES below): his own typography around quoted letters and words
// is taken off — the marks «…», and the gap he opens between a one-letter particle and the quoted word after it
// («بِـ «هَا»» → «بِهَا», «وَ «تَا»» → «وَتَا»; «نِعْمَتُـ» ـهَا» → «نِعْمَتُهَا»). Every other byte is his, his commas,
// colons and semicolons included; his two standalone dashes go too (--report lists every hemistich a rule touched, old → new).
// The two abyat of دار المغني's print are copied as its Shamela page has them (partly unvocalised, split at « … »).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, stringify, ok, fail, warn } from './lib/util.mjs';

const argv = process.argv.slice(2), arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const CHECK = argv.includes('--check'), REPORT = argv.includes('--report'), DIFF = arg('--diff');
// --root <dir>: a folder laid out like the repository (the tests work on a copy; nothing tracked is written by a test)
const BASE = arg('--root') ? path.resolve(arg('--root')) : ROOT;
const DIR = path.join(BASE, 'data/source/poems/jazariyya');
const OUT = { matn: path.join(DIR, 'matn.json'), variants: path.join(DIR, 'variants.json'), poem: path.join(DIR, 'poem.json') };
const Q = readJson(path.join(DIR, 'text-qasim.json'));
if (!DIFF && !CHECK) { fail('usage: node tools/build-jazariyya.mjs --diff <jazariyya-diff.json> [--check] [--report] [--root <dir>]  |  --check'); process.exit(1); }
const die = m => { fail(m); process.exit(1); };

// ---------- the rule: the editor's typography around quoted letters ----------
const RULES = [
  // a word he cuts in two to quote its first part: «نِعْمَتُـ» ـهَا → نِعْمَتُهَا
  ['a quoted part of a word rejoined', /\u0640\u00BB \u0640/g, ''],
  // a joining particle he ends with a tatweel before the quotation: بِـ «هَا» → بِهَا, كَـ «حُبِّ → كَحُبِّ
  ['particle + tatweel rejoined', /\u0640 (?=\u00AB)/g, ''],
  // the particle «وَ», which joins nothing, stood apart from the quotation: وَ «تَا» → وَتَا
  ['particle «وَ» rejoined', /(^| )(\u0648\u064E) (?=\u00AB)/g, '$1$2'],
  // the quotation marks themselves
  ['quotation marks removed', /[\u00AB\u00BB]/g, ''],
  // his dashes around an aside, each standing alone between two words (bayt 102): they would count as words
  ['standalone dashes removed', / - /g, ' ']
];
const touched = [];
function plain(text, n, h) {
  let out = text; const which = [];
  for (const [name, re, to] of RULES) { const next = out.replace(re, to); if (next !== out) which.push(name); out = next; }
  if (/[\u0640\u00AB\u00BB-]/.test(out) || / {2}|^ | $/.test(out)) die(`bayt ${n}, hemistich ${h}: a mark or a gap the rule does not know is left in «${out}»`);
  if (out !== text) touched.push({ n, h, old: text, new: out, rules: which });
  return out;
}

// ---------- Qasim's 107 abyat ----------
if (Q.abyat.length !== 107 || Q.abyat.some((a, i) => a.n !== i + 1)) die('text-qasim.json: 107 abyat numbered 1…107 are expected');
const qasim = Q.abyat.map(a => [plain(a.a, a.n, 1), plain(a.b, a.n, 2)]);

// ---------- the second input, or what the committed files say came from it ----------
const D = DIFF ? readJson(path.resolve(DIFF)) : null;
const old = { matn: fs.existsSync(OUT.matn) ? readJson(OUT.matn) : null, poem: fs.existsSync(OUT.poem) ? readJson(OUT.poem) : null, variants: fs.existsSync(OUT.variants) ? readJson(OUT.variants) : null };
if (!D && !(old.matn && old.poem && old.variants)) die('--check without --diff compares with the three committed files; one is missing');

// the two abyat of the other print: [after which of Qasim's abyat, [صدر, عجز]]
const added = D
  ? D.added_in_maghni.map(x => { const hs = x.maghni.split(' \u2026 '); if (hs.length !== 2 || !hs.every(Boolean)) die(`added_in_maghni ${x.maghni_n}: two hemistichs split at « … » are expected`); return [x.after_qasim_n, hs]; })
  : Object.keys(old.poem.added).map(k => [+k - 1 - Object.keys(old.poem.added).filter(j => +j < +k).length, old.matn[k]]);
if (added.length !== 2 || added[0][0] !== 106 || added[1][0] !== 107) die('two added abyat, after Qasim\'s 106 and after his 107, are expected');

// ---------- matn.json: 1…109 ----------
const abyat = [], newN = {}, addedN = [];
qasim.forEach((b, i) => { abyat.push(b); newN[i + 1] = abyat.length; for (const [after, hs] of added) if (after === i + 1) { abyat.push(hs); addedN.push(abyat.length); } });
if (abyat.length !== 109) die(`${abyat.length} abyat, 109 are expected`);
const matnText = '{\n' + abyat.map((b, i) => `  ${JSON.stringify(String(i + 1))}: ${JSON.stringify(b)}`).join(',\n') + '\n}\n';

// ---------- variants.json: the other word, for the abyat whose difference is a word ----------
// the comparison's own folding (its `method`): no vowel signs, tatweel, punctuation or quotation marks; أ إ آ ٱ → ا
const skel = w => w.replace(/[\u064B-\u0652\u0670\u0640\u060C\u061B:\u00AB\u00BB-]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627');
const bare = w => w.replace(/^[\u060C\u061B:]+|[\u060C\u061B:]+$/g, '');
// Two skeleton differences listed inside a «word» bayt are spellings of the same word (the hamza of «الأداء», the
// article of «الاعراف» written out): the owner's rule is that spelling is not shown. Named here, not guessed.
const SPELLING_ONLY = { 63: ['\u0627\u0644\u0627\u062F\u0627\u0621'], 94: ['\u0627\u0644\u0627\u0639\u0631\u0627\u0641'] };
// A word of the second print's Shamela copy that is a typing slip of the copy, not a reading (the lead, 2026-12-25):
// it is read as the word it stands for, so it is not shown as a difference. The bayt stays in `reviewFirst`, with a
// note for the owner (REVIEW_NOTES).
const SLIPS = { 93: { '\u0648\u0648\u0632\u0646\u0632\u0647\u0645': '\u0648\u0648\u0632\u0646\u0648\u0647\u0645' } };   // «ووزنزهم» for «ووزنوهم»
// (for the owner, shown on «/admin/» beside the bayt: Modern Standard Arabic)
const REVIEW_NOTES = {
  58: 'في الشطر الأول «بِوَيْلٌ» بعد وصل الباء بالكلمة (في الطبعة: بِـ «وَيْلٌ»، والكلمة على حكايتها من القرآن). قابِلها بالمطبوع.',
  93: 'في نسخة الشاملة من طبعة دار المغني «ووزنزهم»، وهو خطأ طباعي في النسخة فلم يُعرَض قراءةً؛ المعروض «كالوهم» بلا واو، وترتيب «ويا وها». راجِع الكلمتين في المطبوع.',
  107: 'هذا البيت في طبعة دار المغني وحدها، منقول كما في صفحتها في الشاملة، وبعضه غير مشكول.',
  109: 'هذا البيت في طبعة دار المغني وحدها، منقول كما في صفحتها في الشاملة غير مشكول، وفيه «واله» كما كُتبت هناك.'
};
/** The runs where two word lists differ (longest common subsequence): [{ q: [i…], m: [j…] }]. */
function runs(a, b) {
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0, cur = null;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { cur = null; i++; j++; continue; }
    if (!cur) out.push(cur = { q: [], m: [] });
    if (j < b.length && (i === a.length || L[i][j + 1] >= L[i + 1][j])) cur.m.push(j++); else cur.q.push(i++);
  }
  return out;
}
let variants = [];
if (D) {
  const wordKinds = D.differing.filter(x => x.kind === 'word' || x.kind === 'word+order');
  for (const x of wordKinds) {
    const n = newN[x.n], hs = abyat[n - 1], mh = x.maghni.split(' \u2026 ');
    if (mh.length !== 2) die(`differing ${x.n}: the other reading is not two hemistichs`);
    const qw = hs.flatMap((h, k) => h.split(' ').map(w => ({ w, h: k + 1 }))).filter(t => skel(t.w)), mw = mh.flatMap(h => h.split(' ')).filter(w => skel(w));
    const slip = SLIPS[x.n] || {}, fix = w => slip[w] || w;
    const qs = qw.map(t => skel(t.w)), ms = mw.map(w => fix(skel(w))), rs = runs(qs, ms);
    // an entry of skeleton_diff, with a slip read as its word and the words both sides then share taken off its ends
    const trim = d => { const q = d.qasim.split(' ').filter(Boolean), m = d.maghni.split(' ').filter(Boolean).map(fix); while (q.length && m.length && q[0] === m[0]) { q.shift(); m.shift(); } while (q.length && m.length && q.at(-1) === m.at(-1)) { q.pop(); m.pop(); } return { qasim: q.join(' '), maghni: m.join(' ') }; };
    const skip = SPELLING_ONLY[x.n] || [], want = x.skeleton_diff.filter(d => !skip.includes(d.maghni)).map(trim).filter(d => d.qasim || d.maghni);
    // the word(s) of our text the other reading stands for: where the two readings differ, and found exactly once in
    // its hemistich (in the bayt, for the one that runs from the end of a hemistich into the next)
    const once = qi => { const hsOf = [...new Set(qi.map(i => qw[i].h))], pool = qw.map((t, i) => [t, i]).filter(([t]) => hsOf.includes(t.h)).map(([, i]) => i), want = qi.map(i => qs[i]).join(' '); let k = 0; for (let a = 0; a + qi.length <= pool.length; a++) if (pool.slice(a, a + qi.length).map(i => qs[i]).join(' ') === want) k++; if (k !== 1) die(`differing ${x.n}: «${want}» is found ${k} times in hemistich ${hsOf.join('+')}, once is expected`); };
    // a word that stands more than once in the bayt («بِهَا» in 8, «الحَرَكَهْ» in 104) would not tell the reader which one
    // is meant: the word before it in its hemistich (the one after it, for a first word) goes into both sides, as our
    // text has it — «تُكْتَبْ بتا» for «تُكْتَبْ بِهَا»
    const times = qi => { const want = qi.map(i => qs[i]).join(' '); let k = 0; for (let a = 0; a + qi.length <= qs.length; a++) if (qs.slice(a, a + qi.length).join(' ') === want) k++; return k; };
    const put = (qi, mi) => {
      let pre = '', post = '';
      if (times(qi) > 1) { const a = qi[0] - 1, b = qi.at(-1) + 1; if (a >= 0 && qw[a].h === qw[qi[0]].h) { pre = bare(qw[a].w) + ' '; qi = [a, ...qi]; } else if (b < qw.length && qw[b].h === qw[qi[0]].h) { post = ' ' + bare(qw[b].w); qi = [...qi, b]; } else die(`differing ${x.n}: no neighbour to tell which «${qs[qi[0]]}» is meant`); mi = { ctx: true, js: mi }; }
      once(qi);
      variants.push({ bayt: n, h: qw[qi[0]].h, at: qi.map(i => bare(qw[i].w)).join(' '), text: pre + (mi.ctx ? mi.js : mi).map(j => mw[j]).join(' ') + post, source: 'maghni' });
    };
    const moved = want.filter(d => !d.qasim || !d.maghni);
    for (const d of want.filter(d => d.qasim && d.maghni)) {
      const r = rs.find(r => r.q.map(i => qs[i]).join(' ') === d.qasim && r.m.map(j => ms[j]).join(' ') === d.maghni);
      if (!r) die(`differing ${x.n}: «${d.qasim}» / «${d.maghni}» of skeleton_diff is not where the two readings differ`);
      put(r.q, r.m);
    }
    // a word that stands elsewhere in the other print (skeleton_diff: once with no Qasim side, once with no Maghni
    // side): the fewest words that show the order — from the word to the place it left, in each text
    if (moved.length) {
      const ins = moved.find(d => !d.qasim), del = moved.find(d => !d.maghni);
      if (moved.length !== 2 || !ins || !del || ins.maghni !== del.qasim) die(`differing ${x.n}: a moved word is expected as one pair in skeleton_diff`);
      const W = ins.maghni, qi = qs.lastIndexOf(W), mi = ms.indexOf(W);
      const span = []; for (let j = mi + 1; j < ms.length && qs.slice(0, qi).includes(ms[j]) && !rs.some(r => r.m.includes(j) && r.q.length); j++) span.push(j);
      if (qi < 0 || mi < 0 || !span.length) die(`differing ${x.n}: the moved word «${W}» is not found in both readings`);
      put(Array.from({ length: span.length + 1 }, (_, k) => qi - span.length + k), [mi, ...span]);
    }
  }
  variants.sort((a, b) => a.bayt - b.bayt || a.h - b.h);
  if (new Set(variants.map(v => v.bayt)).size !== wordKinds.length) die('a «word» bayt has no variant');
} else variants = old.variants.variants;
const second = D
  ? { id: 'maghni', short: D.maghni_card.publisher.replace(/ \u0644\u0644\u0646\u0634\u0631 \u0648\u0627\u0644\u062A\u0648\u0632\u064A\u0639$/, ''), publisher: D.maghni_card.publisher, print: '\u0627\u0644\u0637\u0628\u0639\u0629 ' + D.maghni_card.edition, year: D.maghni_card.year, shamela: D.maghni_card.url }
  : old.poem.edition.second;
const variantsDoc = {
  note: 'Written by tools/build-jazariyya.mjs — not edited by hand. For each bayt where the print of the second edition has another WORD (not another spelling or spacing): the bayt (numbered as matn.json), the hemistich, the word(s) of our text it stands for (`at`) and the other reading as that print\'s Shamela page has it (`text`, never completed or corrected). No footnote of any edition is here.',
  sources: { maghni: second },
  variants
};

// ---------- poem.json ----------
// chapter headings as text-qasim.json has them, re-ranged to the 109 numbering. Abyat 1–8 stand before the first
// heading of the edition: their chapter is named by us. A short name is the heading without its vowel signs, its
// brackets and its opening «في (معرفة)»; a short name used twice is numbered.
const noSigns = t => t.replace(/[\u064B-\u0652\u0670]/g, '');
const shortOf = t => noSigns(t).replace(/^\[|\]$/g, '').replace(/^\u0641\u064A (\u0645\u0639\u0631\u0641\u0629 )?/, '');
const AR = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
const INTRO = '\u0627\u0644\u0645\u0642\u062F\u0645\u0629';   // «المقدمة» — ours: the edition has no heading over abyat 1–8
const heads = [{ name: INTRO, short: INTRO, from: 1, to: newN[Q.chapters[0].first] - 1, by: 'ours' }, ...Q.chapters.map((c, i) => {
  const next = Q.chapters[i + 1];
  return { name: c.title, short: shortOf(c.title), from: newN[c.first], to: next ? newN[next.first] - 1 : abyat.length, ...(/^\[.*\]$/.test(c.title) ? { by: 'editor' } : {}) };
})];
{ const seen = {}; for (const h of heads) (seen[h.short] ||= []).push(h); for (const [t, same] of Object.entries(seen)) if (same.length > 1) same.forEach((x, k) => { x.short = `${t} (${AR[k + 1]})`; }); }
const chapters = heads.map((h, i) => ({ n: i + 1, ...h }));
const E = Q.edition;
const sameText = (n, b) => !!old.matn?.[n] && old.matn[n][0] === b[0] && old.matn[n][1] === b[1];
const poemDoc = {
  id: 'jazariyya',
  group: 'tajweed',
  title: Q.work,
  short: Q.work.split(' ').slice(1).join(' '),
  author: Q.author,
  by: '\u0644\u0644\u0625\u0645\u0627\u0645 ' + Q.author,   // «للإمام …» — ours, in the style of the Tuhfa's «للشيخ …»
  note: 'Written by tools/build-jazariyya.mjs from text-qasim.json and the comparison with the second print — not edited by hand, but for `review` and `verifiedAgainst` (DATA-17: the review state lives here; the tool keeps what this file says for every bayt whose text has not changed). `chapters[].by`: "ours" = named by us (the edition has no heading there), "editor" = a heading the editor added in brackets. `added`: abyat that are not in the text of the edition followed, and the edition they come from. `reviewFirst`: what the owner checks first — the abyat with another word in the second print, and the added ones; `reviewNotes`: what to look at in some of them.',
  edition: { title: E.title, shamela_title: E.shamela_title, editor: E.editor, publisher: E.publisher, place: E.place, print: E.edition, year: E.year, rights: E.rights, shamela: Q.source, second },
  chapters,
  added: Object.fromEntries(addedN.map(n => [n, 'maghni'])),
  reviewFirst: [...new Set([...variants.map(v => v.bayt), ...addedN])].sort((a, b) => a - b),
  reviewNotes: REVIEW_NOTES,
  // DATA-17: every bayt shows «قيد المراجعة» until the owner has read it. A state recorded here is kept only while the
  // text it was given to is the same: a bayt whose two hemistichs differ from the matn.json that was there goes back
  // to pending, and a record that the whole text was verified is dropped when any bayt changed.
  review: Object.fromEntries(abyat.map((b, i) => [i + 1, sameText(i + 1, b) ? old.poem?.review?.[i + 1] ?? 'pending' : 'pending'])),
  ...(old.poem?.verifiedAgainst && abyat.every((b, i) => sameText(i + 1, b)) ? { verifiedAgainst: old.poem.verifiedAgainst } : {})
};
if (chapters[0].from !== 1 || chapters.at(-1).to !== 109 || chapters.some((c, i) => i && c.from !== chapters[i - 1].to + 1)) die('the chapters do not tile 1…109');

// ---------- shape of what came from the second print (also all that --check can say of it without the input) ----------
for (const v of variants) {
  const hs = abyat[v.bayt - 1];
  if (!hs || ![1, 2].includes(v.h) || v.source !== 'maghni' || !v.text || !v.at) die(`variants: bad entry ${JSON.stringify(v)}`);
  if (addedN.includes(v.bayt)) die(`variants: bayt ${v.bayt} is not Qasim's`);
  if (!v.at.split(' ').every(w => hs.join(' ').split(' ').map(bare).includes(w)) || !hs[v.h - 1].split(' ').map(bare).includes(v.at.split(' ')[0])) die(`variants: «${v.at}» is not in hemistich ${v.h} of bayt ${v.bayt}`);
  if (/[A-Za-z0-9\u0660-\u0669\n]/.test(v.text)) die(`variants: bayt ${v.bayt}: more than words in «${v.text}»`);
}

// ---------- write, or compare ----------
const files = [[OUT.matn, matnText], [OUT.variants, stringify(variantsDoc) + '\n'], [OUT.poem, stringify(poemDoc) + '\n']];
let bad = 0;
for (const [f, text] of files) {
  const rel = path.relative(BASE, f);
  if (CHECK) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text) { fail(`${rel} is not what tools/build-jazariyya.mjs writes`); bad++; } } else fs.writeFileSync(f, text);
}
if (REPORT) {
  console.log(`\nThe rule touched ${touched.length} hemistichs of ${new Set(touched.map(t => t.n)).size} abyat (Qasim's number → ours; old → new):`);
  for (const t of touched) console.log(`${t.n}${newN[t.n] !== t.n ? '→' + newN[t.n] : ''}.${t.h}  ${t.old}\n      ${t.new}   [${t.rules.join('; ')}]`);
  const left = {}; for (const b of qasim) for (const h of b) for (const ch of h.match(/[\u060C\u061B:]/g) || []) left[ch] = (left[ch] || 0) + 1;
  console.log('\nLeft as the edition has them (its punctuation, not touched by the rule): ' + Object.entries(left).map(([c, k]) => `«${c}» ×${k}`).join(', '));
  console.log('\nVariants:'); for (const v of variants) console.log(`${v.bayt}.${v.h}  ${v.at}  |  ${v.text}`);
  console.log('\nChapters:'); for (const c of chapters) console.log(`${c.n}. ${c.from}–${c.to}  ${c.name}  (${c.short})${c.by ? '  [' + c.by + ']' : ''}`);
}
if (bad) process.exit(1);
if (!D) warn('checked without the second input: the two added abyat and the variants were compared for shape and place only');
ok(`jazariyya: 109 abyat (107 of the edition followed + ${addedN.join(', ')} of the second print), ${variants.length} variants in ${new Set(variants.map(v => v.bayt)).size} abyat, ${chapters.length} chapters ${CHECK ? 'match the inputs' : 'written'}`);
