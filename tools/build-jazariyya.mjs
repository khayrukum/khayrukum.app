#!/usr/bin/env node
// Writes the three source files of «المقدمة الجزرية» (LIC-34) from their inputs — by script, never typed:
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
//                                                                            text-qasim.json, added.json and
//                                                                            source-review.json is rebuilt and compared;
//                                                                            the other print's words are checked for
//                                                                            shape, place and the review's verdict
//   node tools/build-jazariyya.mjs --diff <…> --review <result.json> --date <YYYY-MM-DD>
//                                                                            first rewrites the two committed inputs
//                                                                            added.json and source-review.json from the
//                                                                            result file of a source review (below)
//
// Input 1, in the repository: data/source/poems/jazariyya/text-qasim.json — the 107 abyat of Shamela book 581
// («ت القاسم»), their chapter headings and the edition's card. The owner (2026-12-25): «القاسم في الكل» — this is the
// text of all 107. (His chapter headings stay in that file and are not the site's: see CHAPTERS.)
// Input 2, outside Git (it holds the editor's footnotes, which never enter the repository): the comparison with
// Shamela book 12093 («ط المغني») — `differing` (kind, skeleton_diff, both readings), `added_in_maghni` (two abyat),
// `maghni_card`. Only the fields named here are read; no footnote field is.
//
// What is done to Qasim's text, and nothing else (RULES below): his own typography around quoted letters and words
// is taken off — the marks «…», and the gap he opens between a one-letter particle and the quoted word after it
// («بِـ «هَا»» → «بِهَا», «وَ «تَا»» → «وَتَا»; «نِعْمَتُـ» ـهَا» → «نِعْمَتُهَا»). Every other byte is his, his commas,
// colons and semicolons included; his two standalone dashes go too (--report lists every hemistich a rule touched, old → new).
//
// Input 3, in the repository: data/source/poems/jazariyya/source-review.json — the review of the 21 abyat against the
// copies of the poem and of its sharhs on Shamela (owner, 2026-12-25: «استخدم المصادر المتاحة للشرح و مراجعة ٢١ بيت»):
// per bayt a verdict, a note for the owner in Arabic and the pages read; and the chapter headings of four books.
// It was a check against online copies, not against a printed book: no bayt becomes «verified» by it. Its verdicts
// are applied by the named rules below (VERDICT, CHAPTERS) and by nothing else:
//   a  the other word is a transmitted reading: its line stays under the bayt
//   b  the other word is found only on the Shamela page of the second print: its line is not shown; the reading is
//      kept, with the reason, in `dropped` of variants.json (source data, never shown)
//   c  the bayt is one of the two that are not in Qasim's text: its words are those of added.json
// Input 4, in the repository: data/source/poems/jazariyya/added.json — the two abyat that are not in Qasim's text
// (ours 107 and 109), each hemistich with the page it was copied from and the other pages that have the bayt. They
// are in دار المغني's print; the Shamela copy of that print has them partly unvocalised and with slips, so the
// review gave them as a sharh's page has them, fully vocalised.
// Both are written by `--review` from the review's result file — its strings copied, never retyped.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, stringify, ok, fail, warn } from './lib/util.mjs';

const argv = process.argv.slice(2), arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const CHECK = argv.includes('--check'), REPORT = argv.includes('--report'), DIFF = arg('--diff'), REVIEW = arg('--review');
// --root <dir>: a folder laid out like the repository (the tests work on a copy; nothing tracked is written by a test)
const BASE = arg('--root') ? path.resolve(arg('--root')) : ROOT;
const DIR = path.join(BASE, 'data/source/poems/jazariyya');
const OUT = { matn: path.join(DIR, 'matn.json'), variants: path.join(DIR, 'variants.json'), poem: path.join(DIR, 'poem.json') };
const IN = { added: path.join(DIR, 'added.json'), review: path.join(DIR, 'source-review.json') };
const Q = readJson(path.join(DIR, 'text-qasim.json'));
if ((!DIFF && !CHECK) || (REVIEW && (!DIFF || CHECK || !/^\d{4}-\d\d-\d\d$/.test(arg('--date') || '')))) { fail('usage: node tools/build-jazariyya.mjs --diff <jazariyya-diff.json> [--review <result.json> --date <YYYY-MM-DD>] [--check] [--report] [--root <dir>]  |  --check'); process.exit(1); }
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

// ---------- the source review: its result file → the two committed inputs (--review) ----------
// Only the fields named here are read. A correction of the review (`change` / `changes`: hemistich, from, to, the page
// it is on) is applied to the hemistich of the second print it names, which must be that hemistich byte for byte.
if (REVIEW) {
  const R = readJson(path.resolve(REVIEW)), date = arg('--date'), cs = Object.keys(R.abyat).filter(k => R.abyat[k].verdict === 'c');
  if (cs.length !== D.added_in_maghni.length) die('--review: a verdict c for each added bayt is expected');
  const titleOf = (r, u) => (r.sources.find(s => s[1] === u) || die(`--review: the page ${u} is not among the bayt's sources`))[0];
  const addedDoc = {
    note: 'Written by tools/build-jazariyya.mjs --review — not edited by hand. The abyat that are not in the text of the edition followed (Qasim, Shamela 581): `after` = the bayt of that edition each follows, `text` = [صدر, عجز], `from` = for each hemistich the page its words were copied from, byte for byte, `replaced` = what the Shamela page of the second print («in») has for a hemistich the source review corrected, `witnesses` = the other pages read that have the bayt. No footnote of any edition is here.',
    reviewed: date,
    abyat: D.added_in_maghni.map((x, i) => {
      const hs = x.maghni.split(' \u2026 '), r = R.abyat[cs[i]]; if (hs.length !== 2 || !hs.every(Boolean)) die(`added_in_maghni ${x.maghni_n}: two hemistichs split at « … » are expected`);
      const mp = r.sources.find(s => s[1].startsWith(D.maghni_card.url + '/')) || die(`--review: bayt ${cs[i]} does not name its page of the second print`);
      const from = [1, 2].map(h => ({ h, title: mp[0], url: mp[1] })), replaced = [];
      for (const c of r.changes || [r.change]) {
        if (hs[c.h - 1] !== c.from) die(`--review: bayt ${cs[i]}, hemistich ${c.h}: «${c.from}» is not what the second print's page has`);
        replaced.push({ h: c.h, was: c.from }); hs[c.h - 1] = c.to; from[c.h - 1] = { h: c.h, title: titleOf(r, c.evidence), url: c.evidence };
      }
      return { after: x.after_qasim_n, in: 'maghni', text: hs, from, replaced, witnesses: r.sources.filter(s => !from.some(f => f.url === s[1])) };
    })
  };
  const reviewDoc = {
    note: 'Written by tools/build-jazariyya.mjs --review from the result of the source review — not edited by hand. The 21 abyat the owner checks first were read against the copies of the poem and of its sharhs on Shamela (the pages in `sources`): online copies, not printed books — nothing here verifies a bayt. `verdict`: a = the other word of the second print is a transmitted reading (its line stays), b = it is found only on that print\'s Shamela page (its line is dropped), c = one of the two added abyat, corrected (added.json); `lines` where the two hemistichs of a bayt differ in verdict; `note` = what is shown to the owner beside the bayt on /admin/ (Arabic, ours — a summary, never an editor\'s footnote text). `headings`: over each stretch of abyat that the edition followed heads, the chapter headings of four other books (the second print, «الروضة الندية», «فتح رب البرية», «الوافي») and `agreed` — the name they agree on, as the review gives it: one name, two names each with its abyat («… (60–61) + … (62–64)»), or «no agreed name» (45–51: three of the four keep those abyat under the heading before). The site\'s chapters are built from `agreed` (owner, 2026-12-25: «استخدم اسماء الابواب المتفق عليها»). `notOpened`: what the review could not read.',
    date,
    abyat: Object.fromEntries(Object.entries(R.abyat).map(([k, r]) => [k, { verdict: r.verdict, ...(r.lines ? { lines: r.lines.map(l => ({ h: l.h, verdict: l.verdict })) } : {}), note: r.note_ar, sources: r.sources.map(s => [s[0], s[1]]) }])),
    headings: R.headings.map(h => ({ abyat: h.abyat.replace(/[^0-9\u2013]/g, ''), maghni: h.maghni, rawda: h.rawda, fath: h.fath, wafi: h.wafi, agreed: h.recommended })),
    notOpened: R.not_opened
  };
  fs.writeFileSync(IN.added, stringify(addedDoc) + '\n'); fs.writeFileSync(IN.review, stringify(reviewDoc) + '\n');
  ok(`jazariyya: added.json (${addedDoc.abyat.length} abyat) and source-review.json (${Object.keys(reviewDoc.abyat).length} abyat, ${reviewDoc.headings.length} headings) written from ${path.basename(REVIEW)}`);
}
if (!fs.existsSync(IN.added) || !fs.existsSync(IN.review)) die('added.json and source-review.json are expected beside text-qasim.json (written by --review)');
const A = readJson(IN.added), Rv = readJson(IN.review);
const POEM = /^[\u0621-\u063A\u0641-\u0652 \u060C\u061B:]+$/;   // letters, vowel signs, the editions' punctuation — nothing else
const URL = /^https:\/\/shamela\.ws\/book\/\d+\/\d+$/;

// the two abyat that are not Qasim's: [after which of his abyat, [صدر, عجز]] — from added.json
const added = A.abyat.map(x => {
  if (!(Array.isArray(x.text) && x.text.length === 2 && x.text.every(h => typeof h === 'string' && POEM.test(h) && h === h.trim() && !/ {2}/.test(h)))) die(`added.json: the bayt after ${x.after} is not two hemistichs of the poem's letters`);
  if (!(Array.isArray(x.from) && x.from.length === 2 && x.from.every((f, i) => f.h === i + 1 && f.title && URL.test(f.url)))) die(`added.json: the bayt after ${x.after} does not say the page each hemistich was copied from`);
  if (x.in !== 'maghni') die('added.json: `in` names the second print');
  return [x.after, x.text];
});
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
// it is read as the word it stands for, so it is not shown as a difference. The bayt stays in `reviewFirst`, with the
// review's note for the owner.
const SLIPS = { 93: { '\u0648\u0648\u0632\u0646\u0632\u0647\u0645': '\u0648\u0648\u0632\u0646\u0648\u0647\u0645' } };   // «ووزنزهم» for «ووزنوهم»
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
} else variants = [...old.variants.variants, ...(old.variants.dropped || []).map(({ bayt, h, at, text, source }) => ({ bayt, h, at, text, source }))].sort((a, b) => a.bayt - b.bayt || a.h - b.h);

// ---------- VERDICT: the source review decides which of them is shown ----------
const verdictOf = v => { const r = Rv.abyat[v.bayt]; return r?.lines?.find(l => l.h === v.h)?.verdict || r?.verdict; };
const all = variants, dropped = [];
variants = [];
for (const v of all) {
  const k = verdictOf(v);
  if (k === 'a') variants.push(v);
  // (the reason is the review's own note on the bayt, as the owner reads it)
  else if (k === 'b') dropped.push({ ...v, verdict: 'b', reason: Rv.abyat[v.bayt].note, review: Rv.date });
  else die(`source-review.json: bayt ${v.bayt}, hemistich ${v.h} has another word and no verdict a or b`);
}
if (!D && JSON.stringify(dropped.map(d => [d.bayt, d.h])) !== JSON.stringify((old.variants.dropped || []).map(d => [d.bayt, d.h]))) die('variants.json: `dropped` is not the readings of verdict b');
for (const [k, r] of Object.entries(Rv.abyat)) {
  if (!['a', 'b', 'c'].includes(r.verdict) || !r.note || /[A-Za-z]/.test(r.note) || !r.sources?.length || !r.sources.every(s => s[0] && URL.test(s[1]))) die(`source-review.json: bayt ${k} needs a verdict a, b or c, a note in Arabic and its pages`);
  const isAdded = added.some(([after], i) => after + i + 1 === +k);
  if ((r.verdict === 'c') !== isAdded) die(`source-review.json: verdict c is for the added abyat, and only for them (bayt ${k})`);
  if (r.verdict !== 'c' && !all.some(v => v.bayt === +k)) die(`source-review.json: bayt ${k} has no other word to judge`);
}
const second = D
  ? { id: 'maghni', short: D.maghni_card.publisher.replace(/ \u0644\u0644\u0646\u0634\u0631 \u0648\u0627\u0644\u062A\u0648\u0632\u064A\u0639$/, ''), publisher: D.maghni_card.publisher, print: '\u0627\u0644\u0637\u0628\u0639\u0629 ' + D.maghni_card.edition, year: D.maghni_card.year, shamela: D.maghni_card.url }
  : old.poem.edition.second;
const variantsDoc = {
  note: 'Written by tools/build-jazariyya.mjs — not edited by hand. For each bayt where the print of the second edition has another WORD (not another spelling or spacing): the bayt (numbered as matn.json), the hemistich, the word(s) of our text it stands for (`at`) and the other reading as that print\'s Shamela page has it (`text`, never completed or corrected). `variants` are shown under their bayt. `dropped` are not shown anywhere: the source review (source-review.json, its date in `review`) found them only on the Shamela page of that print (verdict b) — kept here with the reason so the decision can be traced and undone. No footnote of any edition is here.',
  sources: { maghni: second },
  variants,
  dropped
};

// ---------- poem.json ----------
// CHAPTERS (owner, 2026-12-25 14:43: «استخدم اسماء الابواب المتفق عليها»): the chapters are the headings the four
// other books agree on — `agreed` of source-review.json's `headings` — not Qasim's «في …» headings:
//   one name                         a chapter over that stretch of abyat
//   «A (a–b) + B (c–d)»              two chapters, each over its abyat (60–61 and 62–64)
//   «no agreed name»                 no chapter starts there: the abyat stay under the chapter before (45–51 under
//                                    «باب اللامات», as three of the four books have them)
// The short name is the name without its opening «باب ». Nothing is typed here: every name is the review's string.
const BAB = '\u0628\u0627\u0628 ', NONE = 'no agreed name', heads = [], folded = [], split = [];
for (const h of Rv.headings) {
  const [from, to = from] = h.abyat.split('\u2013').map(Number), parts = h.agreed.split(' + ');
  if (!(from >= 1 && to >= from) || typeof h.agreed !== 'string') die(`source-review.json: heading ${h.abyat} needs its abyat and \`agreed\``);
  if (h.agreed === NONE) { if (!heads.length) die('source-review.json: the first stretch has no agreed name'); heads.at(-1).to = to; folded.push(h.abyat); continue; }
  if (parts.length === 1) { heads.push({ name: h.agreed, from, to }); continue; }
  const got = parts.map(p => /^(.+) \((\d+)\u2013(\d+)\)$/.exec(p) || die(`source-review.json: heading ${h.abyat}: «${p}» is not «name (from–to)»`)).map(m => ({ name: m[1], from: +m[2], to: +m[3] }));
  if (got[0].from !== from || got.at(-1).to !== to) die(`source-review.json: heading ${h.abyat}: its parts do not cover it`);
  heads.push(...got); split.push(h.abyat);
}
for (const h of heads) { if (!/^[\u0621-\u063A\u0641-\u064A ]+$/.test(h.name)) die(`source-review.json: «${h.name}» is not a heading in Arabic letters`); h.short = h.name.startsWith(BAB) ? h.name.slice(BAB.length) : h.name; }
if (new Set(heads.map(h => h.short)).size !== heads.length) die('two chapters share a short name');
const chapters = heads.map(({ name, short, from, to }, i) => ({ n: i + 1, name, short, from, to }));
const E = Q.edition;
// the four books whose headings the review compared, by the key source-review.json gives each
const BOOK = { maghni: 'https://shamela.ws/book/12093', rawda: 'https://shamela.ws/book/17065', fath: 'https://shamela.ws/book/21580', wafi: 'https://shamela.ws/book/37615' };
// the page the words of the added abyat are from (one page for all of them, or the builder says so), for «عن التطبيق»
const pagesOf = [...new Set(A.abyat.flatMap(x => x.from.map(f => f.url)))], addedFrom = { title: A.abyat[0].from[0].title, shamela: pagesOf[0], ...(pagesOf.length > 1 ? { also: pagesOf.slice(1) } : {}) };
const reviewFirst = [...new Set([...all.map(v => v.bayt), ...addedN])].sort((a, b) => a - b);
if (JSON.stringify(reviewFirst) !== JSON.stringify(Object.keys(Rv.abyat).map(Number))) die('source-review.json: its abyat are not the abyat with another word and the added ones');
// the books the review read: each once, with its Shamela address
const books = []; for (const r of Object.values(Rv.abyat)) for (const [t, u] of r.sources) { const b = u.replace(/\/\d+$/, ''); if (!books.some(x => x[1] === b)) books.push([t, b]); }
const sameText = (n, b) => !!old.matn?.[n] && old.matn[n][0] === b[0] && old.matn[n][1] === b[1];
const poemDoc = {
  id: 'jazariyya',
  group: 'tajweed',
  title: Q.work,
  short: Q.work.split(' ').slice(1).join(' '),
  author: Q.author,
  by: '\u0644\u0644\u0625\u0645\u0627\u0645 ' + Q.author,   // «للإمام …» — ours, in the style of the Tuhfa's «للشيخ …»
  note: 'Written by tools/build-jazariyya.mjs from text-qasim.json, added.json, source-review.json and the comparison with the second print — not edited by hand, but for `review` and `verifiedAgainst` (DATA-17: the review state lives here; the tool keeps what this file says for every bayt whose text has not changed). `chaptersFrom`: where the chapters are from — the headings the four other books agree on, not the edition\'s own. `added`: abyat that are not in the text of the edition followed, and the edition that has them; `edition.addedFrom`: the page their words were copied from. `reviewFirst`: what the owner checks first against the print — the abyat where the second print has another word (shown or dropped), and the added ones; `reviewNotes`: what the source review found in each, for him. `sourceReview`: that review — its date, the books read (online copies on Shamela, not the print: it verifies nothing, `review` stays as it was), the verdict per bayt (a = the other word stays under the bayt, b = dropped, c = an added bayt, corrected) and, for each stretch of abyat the edition heads, the headings of the four other books with the name they agree on.',
  edition: { title: E.title, shamela_title: E.shamela_title, editor: E.editor, publisher: E.publisher, place: E.place, print: E.edition, year: E.year, rights: E.rights, shamela: Q.source, second, addedFrom },
  chapters,
  // (the owner's word and what follows from it, for whoever reads the file)
  chaptersFrom: {
    decision: 'owner, 2026-12-25: «استخدم اسماء الابواب المتفق عليها»',
    rule: 'The chapters are the headings the four other books agree on (`sourceReview.headings[].agreed`), not the «في …» headings of the edition followed (those stay in text-qasim.json). `short` is the name without its opening «باب ».',
    books: ['maghni', 'rawda', 'fath', 'wafi'].map(k => [k, (books.find(b => b[1] === BOOK[k]) || die(`source-review.json: the book ${k} was not read`))[0], BOOK[k]]),
    folded: folded.map(a => ({ abyat: a, under: chapters.find(c => { const [f, t = f] = a.split('\u2013').map(Number); return c.from <= f && c.to >= t; }).name, why: 'no agreed name; three of the four books keep these abyat under the heading before' })),
    split
  },
  added: Object.fromEntries(addedN.map(n => [n, 'maghni'])),
  reviewFirst,
  reviewNotes: Object.fromEntries(reviewFirst.map(n => [n, Rv.abyat[n].note])),
  sourceReview: {
    date: Rv.date,
    against: 'online copies on Shamela, not a printed book',
    sources: books,
    abyat: Object.fromEntries(reviewFirst.map(n => [n, Rv.abyat[n].lines ? { verdict: Rv.abyat[n].verdict, lines: Rv.abyat[n].lines } : Rv.abyat[n].verdict])),
    headings: Rv.headings
  },
  // DATA-17: every bayt shows «قيد المراجعة» until the owner has read it. A state recorded here is kept only while the
  // text it was given to is the same: a bayt whose two hemistichs differ from the matn.json that was there goes back
  // to pending, and a record that the whole text was verified is dropped when any bayt changed.
  review: Object.fromEntries(abyat.map((b, i) => [i + 1, sameText(i + 1, b) ? old.poem?.review?.[i + 1] ?? 'pending' : 'pending'])),
  ...(old.poem?.verifiedAgainst && abyat.every((b, i) => sameText(i + 1, b)) ? { verifiedAgainst: old.poem.verifiedAgainst } : {})
};
if (chapters[0].from !== 1 || chapters.at(-1).to !== 109 || chapters.some((c, i) => i && c.from !== chapters[i - 1].to + 1)) die('the chapters do not tile 1…109');

// ---------- shape of what came from the second print (also all that --check can say of it without the input) ----------
for (const v of [...variants, ...dropped]) {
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
  console.log('\nDropped (verdict b):'); for (const v of dropped) console.log(`${v.bayt}.${v.h}  ${v.at}  |  ${v.text}`);
  console.log('\nChapters:'); for (const c of chapters) console.log(`${c.n}. ${c.from}–${c.to}  ${c.name}  (${c.short})`);
}
if (bad) process.exit(1);
if (!D) warn('checked without the second input: the other print\'s words (shown and dropped) were compared for shape, place and verdict only');
ok(`jazariyya: 109 abyat (107 of the edition followed + ${addedN.join(', ')} from added.json), ${variants.length} variants in ${new Set(variants.map(v => v.bayt)).size} abyat (${dropped.length} more dropped by the source review of ${Rv.date}), ${chapters.length} chapters ${CHECK ? 'match the inputs' : 'written'}`);
