// The outlines of «قبل أن تبدأ» (DATA-64, CNT-03, CNT-04): the check of one sura's source file and the file the site
// gets from it. Used by tools/write-outlines.mjs and tests/unit/outlines.test.mjs.
//
// Source, data/source/outlines/NNN.json:
//   { schema: "outlines-source", sura, basis, aim?: { text, book, src }, sections: [[from, to, title, items, reviewed?]] }
//   items: [[from, to, text, src?]], src: [[title, shamela page link]]
// Shipped, site/data/outlines/NNN.json:
//   { schema: "outline", version, by: "ours", sura, aim?, sections: [{ from, to, rub, title, review, items: [{ range, text, src? }] }] }
import { readFileSync } from 'node:fs';
import { parseRef, resolveRef } from '../../site/assets/js/core/refs.js';
const readJson = u => JSON.parse(readFileSync(u, 'utf8'));

// CNT-03: a title, an item's text; CNT-04: the aim's sentence; an item wider than `wide` Quran words is warned about.
// `text` is 120, not the plan's 110: one item of rub' 3 of al-Baqarah, moved with no word changed, has 116. `aim` is 300,
// not 220: al-Biqa'i's sentences were collected whole up to the longest (299, sura 29) and only 11 cut (CNT-04).
export const LIMITS = { title: 40, text: 120, aim: 300, wide: 250 };
// CNT-04 / LIC-32: the books an aim may be copied from (their Shamela card)
export const BOOKS = { masaid: 1404, basair: 9856 };
export const BASIS = ['muyassar', 'earlier'];
// the keys a sura's source may have (exams, handExams: al-Baqarah's exams, EX-41)
const KEYS = ['schema', 'version', 'note', 'sura', 'basis', 'plainQuotes', 'exams', 'handExams', 'aim', 'sections'];
const SHAMELA = /^https:\/\/shamela\.ws\/book\/(\d+)\/\d+$/;
const BRACKET = /[\uFD3E\uFD3F]/;   // ﴾ ﴿ — a Quran quotation typed by hand
const MARK = /^[\u06D6-\u06ED]+$/;  // a pause mark standing alone in the Tanzil text
// the mushaf's dagger alif as ordinary spelling writes it (السموت → السماوات)
const spoken = w => w.replace(/\u0649\u0670/g, '\u0649').replace(/\u0670/g, '\u0627');
// a word as a writer may type it: no marks, hamza seats, ta marbuta and alif maqsura folded, nothing but letters
// (… ؟ ! - – " [ ] and the like are dropped)
const plain = w => w.replace(/[\u064B-\u0670\u065F\u06D6-\u06ED\u0640]/g, '').replace(/[\u0671\u0623\u0625\u0622]/g, '\u0627')
  .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/[\u0621\u0624\u0626]/g, '').replace(/[^\p{L}]/gu, '');
const words = ayat => ayat.join(' ').split(' ').filter(w => w && !MARK.test(w));
const plains = (vw, f = x => x) => vw.map(w => plain(f(w))).filter(Boolean).join(' ');
// the Tanzil Simple-Clean text (data/source/quran-simple-clean.txt), a second spelling made independently of the
// Uthmani one: «الصلاة», «يا أيها», «السماوات» as they are typed. Verse 1 of each sura loses the basmala it is given.
let CLEAN;
export function cleanText() {
  if (CLEAN) return CLEAN;
  CLEAN = {};
  for (const l of readFileSync(new URL('../../data/source/quran-simple-clean.txt', import.meta.url), 'utf8').split('\n')) {
    const [s, a, t] = l.split('|'); if (!t) continue;
    (CLEAN[+s] ||= [])[+a - 1] = +a === 1 && +s !== 1 ? t.replace(/^\u0628\u0633\u0645 \u0627\u0644\u0644\u0647 \u0627\u0644\u0631\u062D\u0645\u0646 \u0627\u0644\u0631\u062D\u064A\u0645 /, '') : t;
  }
  return CLEAN;
}
/** The verses a..b of sura S in the three spellings (Uthmani, Uthmani spoken, Simple-Clean), one string to look up in. */
export const haystack = (ayat, S, a = 1, b = ayat.length, clean = cleanText()[S]) => {
  const vw = words(ayat.slice(a - 1, b));
  return ' ' + plains(vw) + '  ' + plains(vw, spoken) + '  ' + plains(words(clean.slice(a - 1, b))) + ' ';
};
// LIC-24: «التفسير الميسر» is shown verbatim only, never reworded into our text. Its text of verses a..b of sura S
// (site/data/tafsir/muyassar/NNN.json, one text per verse; a text shared by verses that go together counted once), as
// one string to look up in like `haystack`.
const TAF = {};
export const tafsirOf = S => (TAF[S] ||= readJson(new URL(`../../site/data/tafsir/muyassar/${String(S).padStart(3, '0')}.json`, import.meta.url)).ayat);
export const tafsirHay = (S, a, b, taf = tafsirOf(S)) => ' ' + [...new Set(taf.slice(a - 1, b))].map(t => t.split(/\s+/).map(plain).filter(Boolean).join(' ')).join(' ') + ' ';
const runs = text => text.split(/\[\[[^\]]*\]\]/).map(t => t.split(/\s+/).map(plain).filter(Boolean));
/** The first four words in a row of `text` that `hay` holds, or null. `[[…]]` references are not text and break a run. */
export function quoted(text, hay) {
  for (const said of runs(text)) for (let i = 0; i + 4 <= said.length; i++) { const r = said.slice(i, i + 4).join(' '); if (hay.includes(' ' + r + ' ')) return r; }
  return null;
}
// every four words in a row of the Quran, in the three spellings → the verses that hold them
let GRAMS;
const grams = () => {
  if (GRAMS) return GRAMS;
  GRAMS = new Map(); const C = cleanText();
  for (const s of Object.keys(C)) {
    const U = readJson(new URL(`../../site/data/quran/${String(s).padStart(3, '0')}.json`, import.meta.url)).ayat;
    U.forEach((v, i) => { for (const f of [plains(words([v])), plains(words([v]), spoken), plains(words([C[s][i]]))]) {
      const w = f.split(' '); for (let j = 0; j + 4 <= w.length; j++) { const g = w.slice(j, j + 4).join(' '), k = `${s}:${i + 1}`, x = GRAMS.get(g); if (!x) GRAMS.set(g, [k]); else if (!x.includes(k)) x.push(k); }
    } });
  }
  return GRAMS;
};
/** Every run of four words of `text` found anywhere in the Quran: [[run, [verse keys]]]. */
export const quranRuns = text => { const G = grams(), out = []; for (const said of runs(text)) for (let i = 0; i + 4 <= said.length; i++) { const r = said.slice(i, i + 4).join(' '); if (G.has(r)) out.push([r, G.get(r)]); } return out; };

const rangeOf = (s, f, t) => (f === t ? `${s}:${f}` : `${s}:${f}-${t}`);
/** The rub' that holds verse a of sura s (meta.rubs is in order). */
export const rubAt = (meta, s, a) => { let r = 1; for (const x of meta.rubs) if (x.sura < s || (x.sura === s && x.aya <= a)) r = x.n; return r; };

/**
 * Check one sura's source. `ayat` is the sura's Tanzil text (site/data/quran/NNN.json `ayat`); `aim` is the sura's aim
 * from the book's file (checkAims), shipped when the sura has a file; `tafsir` the sura's «التفسير الميسر» (read from
 * site/data/tafsir/muyassar/ when not given), against which a source of basis "muyassar" is checked (LIC-24).
 * @returns {{ errors: string[], warnings: string[], out: object|null }} `out` is the shipped file, null on errors
 */
export function checkSura(src, { meta, ayat, aim: bookAim, tafsir }) {
  const errors = [], warnings = [], E = m => errors.push(m), W = m => warnings.push(m);
  const S = src?.sura, at0 = `outline ${String(S).padStart(3, '0')}`;
  if (src?.schema !== 'outlines-source') E(`${at0}: schema must be "outlines-source"`);
  if (!Number.isInteger(S) || S < 1 || S > 114) { E(`${at0}: sura must be 1…114`); return { errors, warnings, out: null }; }
  const extra = Object.keys(src).filter(k => !KEYS.includes(k));
  if (extra.length) E(`${at0}: unknown keys ${extra.join(', ')}`);
  const hay = (a, b) => haystack(ayat, S, a, b);
  if (!BASIS.includes(src.basis)) E(`${at0}: basis must be one of ${BASIS.join(', ')}`);
  const LAST = meta.suras[S - 1].ayas, corpus = { verse: (s, a) => (s === S ? ayat[a - 1] : undefined) };
  // DATA-64: the sections are the pieces of the sura cut at the rub' starts inside it
  const cuts = [1, ...meta.rubs.filter(r => r.sura === S && r.aya > 1).map(r => r.aya)];
  const secs = Array.isArray(src.sections) ? src.sections : [];
  if (!secs.length) E(`${at0}: no sections`);
  let at = 1;
  const sections = secs.map((sec, k) => {
    const [f, t, title, items, reviewed, ...more] = Array.isArray(sec) ? sec : [], w = `${at0} section ${f}–${t}`;
    if (!Number.isInteger(f) || !Number.isInteger(t) || t < f || t > LAST || more.length) { E(`${at0} section ${k + 1}: must be [from, to, title, items, reviewed?] inside 1–${LAST}`); return null; }
    if (f !== at) E(`${w}: should start at ${at} (the sections tile the sura, in order, no gap and no overlap)`);
    if (!cuts.includes(f)) E(`${w}: starts neither at a rub' start nor at the sura's first verse`);
    for (const c of cuts) if (c > f && c <= t) E(`${w}: rub' ${rubAt(meta, S, c)} starts inside it, at ${c}`);
    at = t + 1;
    if (typeof title !== 'string' || title.length > LIMITS.title) E(`${w}: the title must be text of ${LIMITS.title} characters at most`);
    else if (!title && cuts.length > 1) W(`${w}: no title`);
    if (typeof title === 'string' && BRACKET.test(title)) E(`${w}: the title holds a typed Quran bracket`);
    const qt = typeof title === 'string' && Number.isInteger(f) && quoted(title, hay(f, t));
    if (qt) E(`${w}: the title «${title}» quotes the verses by hand: «${qt}» (rule 4)`);
    if (reviewed !== undefined && reviewed !== true) E(`${w}: reviewed is true or absent`);
    let ia = f, prev = null;
    const list = (Array.isArray(items) ? items : []).map(it => {
      const [a, b, text, srcs, ...rest] = Array.isArray(it) ? it : [], iw = `${at0} ${a}–${b}`;
      if (!Number.isInteger(a) || !Number.isInteger(b) || b < a || rest.length) { E(`${w}: an item must be [from, to, text, src?]`); return null; }
      if (a !== ia) E(`${iw}: should start at ${ia} (the items tile their section)`);
      ia = b + 1;
      if (typeof text !== 'string' || !text.trim()) { E(`${iw}: empty text`); return null; }
      if (text.length > LIMITS.text) E(`${iw}: ${text.length} characters, more than ${LIMITS.text}`);
      if (text === prev) E(`${iw}: repeats the item before it`);
      prev = text;
      if (BRACKET.test(text)) E(`${iw}: holds a typed Quran bracket (rule 4)`);
      const vw = words(ayat.slice(a - 1, b)), q = quoted(text, hay(a, b));
      if (q) E(`${iw}: «${text}» quotes the verses by hand: «${q}» (rule 4)`);
      const tq = src.basis === 'muyassar' && quoted(text, tafsirHay(S, a, b, tafsir));
      if (tq) E(`${iw}: «${text}» copies «التفسير الميسر» of its verses: «${tq}» (LIC-24: four words in a row)`);
      if (vw.length > LIMITS.wide) W(`${iw}: covers ${vw.length} Quran words (more than ${LIMITS.wide})`);
      // a [[q:…]] reference is to a verse of the item
      for (const m of text.matchAll(/\[\[q:([^\]]+)\]\]/g)) {
        let p; try { p = parseRef(m[1]); resolveRef(m[1], corpus); } catch (e) { E(`${iw}: [[q:${m[1]}]] does not resolve (${e.message})`); continue; }
        if (p.sura !== S || p.aya < a || p.ayaTo > b) E(`${iw}: [[q:${m[1]}]] is outside the item's verses`);
      }
      if (srcs !== undefined && !(Array.isArray(srcs) && srcs.length && srcs.every(x => Array.isArray(x) && x.length === 2 && typeof x[0] === 'string' && x[0] && SHAMELA.test(x[1])))) E(`${iw}: src must be [[title, shamela page link]]`);
      return { range: rangeOf(S, a, b), text, ...(srcs ? { src: srcs } : {}) };
    }).filter(Boolean);
    if (!list.length) E(`${w}: no items`);
    else if (ia !== t + 1) E(`${w}: its items end at ${ia - 1}`);
    return { from: f, to: t, rub: rubAt(meta, S, f), title: typeof title === 'string' ? title : '', review: reviewed ? 'reviewed' : 'unreviewed', items: list };
  }).filter(Boolean);
  if (secs.length && at !== LAST + 1) E(`${at0}: the sections end at ${at - 1}, the sura at ${LAST}`);
  // CNT-04: the author's own sentence, copied from the book's page
  let aim;
  if (src.aim !== undefined) {
    const { text, book, src: link, ...rest } = src.aim || {};
    if (Object.keys(rest).length) E(`${at0} aim: unexpected ${Object.keys(rest).join(', ')}`);
    if (!(book in BOOKS)) E(`${at0} aim: book must be one of ${Object.keys(BOOKS).join(', ')}`);
    else if (SHAMELA.exec(link || '')?.[1] !== String(BOOKS[book])) E(`${at0} aim: src must be a page of shamela.ws/book/${BOOKS[book]}`);
    if (typeof text !== 'string' || !text.trim()) E(`${at0} aim: empty text`);
    else {
      if (text.length > LIMITS.aim) E(`${at0} aim: ${text.length} characters, more than ${LIMITS.aim} (cut at the end of a clause, with «…»)`);
      if (BRACKET.test(text) || text.includes('[[')) E(`${at0} aim: holds a Quran bracket or reference (cut before the quotation)`);
      const q = quoted(text, hay());
      if (q) E(`${at0} aim: quotes the sura: «${q}» (cut before the quotation)`);
    }
    if (bookAim) E(`${at0} aim: the aim of this sura comes from data/source/outlines/aims-biqai.json`);
    aim = { text, book, src: link };
  } else aim = bookAim;
  const out = errors.length ? null : { schema: 'outline', version: '1.0.0', by: 'ours', sura: S, ...(aim ? { aim } : {}), sections };
  return { errors, warnings, out };
}

// CNT-04: the aims of «مصاعد النظر» (book 1404), data/source/outlines/aims-biqai.json:
//   { book, card, aims: [{ sura, text, first?, show?, page_id, vol_page, url, cut, quotes? }] } — one per sura, `text` the
//   author's sentence as the page has it (the source record), `cut` when it was cut at the end of its first clause,
//   `quotes` the verses («sura:aya») it quotes, and then `show`: the same sentence with each quotation given as a
//   `[[q:…]]` reference to those verses (CLAUDE.md rule 4: no Quran words typed on the site, not even the author's).
// The book's lead words («ومقصودها:», «مقصودها:», «ومقصودها،», «والمقصود من هذه السورة:», and before them «وأحسن من
// هذا:» / «وأحسن من هذا، أن يقال:» where the author gives a second wording he prefers) go (the quiz says whose aim it
// is); a cut sentence ends with «…»; nothing else changes. Where the shipped wording is the one the author calls better
// (owner 2026-12-23, Q7: suras 50 and 114), `first` keeps the first wording of the page, for the record; it is not shown.
// A sentence that stops before its meaning completes is carried on to where it does, cut there (owner, Q6). What ships is `show` when there is one, else `text`, with the
// Tanzil text of the verses it refers to (`ayat`, as data/quran/extra.json does for the exams, EX-33). The tool fails
// when `show` is not `text` with its quotations swapped for references (letters compared without vowels, alif, waw and
// ya), a reference is not to a listed verse, or what ships holds Quran words not given as a reference: four in a row
// from anywhere in the Quran, two in a row from a listed verse, or two in a row of the Quran between parentheses.
export const LEAD = /^(?:\u0648\u0623\u062D\u0633\u0646 \u0645\u0646 \u0647\u0630\u0627(?:\u060C \u0623\u0646 \u064A\u0642\u0627\u0644)?:\s*)?(?:(?:\u0648?\u0645\u0642\u0635\u0648\u062F\u0647\u0627|\u0648\u0627\u0644\u0645\u0642\u0635\u0648\u062F \u0645\u0646 \u0647\u0630\u0647 \u0627\u0644\u0633\u0648\u0631\u0629)\s*[:\u060C]\s*)?/;
const AIMKEYS = ['sura', 'text', 'first', 'show', 'page_id', 'vol_page', 'url', 'cut', 'quotes'];
const QURAN = {}, ayatOf = s => (QURAN[s] ||= readJson(new URL(`../../site/data/quran/${String(s).padStart(3, '0')}.json`, import.meta.url)).ayat);
const QC = { verse: (s, a) => (s >= 1 && s <= 114 ? ayatOf(s)[a - 1] : undefined) };
// a word reduced to its consonants: the mushaf's and the book's spellings of a quotation then agree
const skel = t => t.split(/\s+/).map(w => plain(w).replace(/[\u0627\u0648\u064A]/g, '')).filter(Boolean).join(' ');
// every two words in a row of the Quran (three spellings), for a quotation between parentheses
let BI;
const bigrams = () => {
  if (BI) return BI;
  BI = new Set(); const C = cleanText();
  for (const s of Object.keys(C)) ayatOf(+s).forEach((v, i) => { for (const f of [plains(words([v])), plains(words([v]), spoken), plains(words([C[s][i]]))]) {
    const w = f.split(' '); for (let j = 0; j + 2 <= w.length; j++) BI.add(w[j] + ' ' + w[j + 1]);
  } });
  return BI;
};
/** @returns {{ errors: string[], aims: Object<number, object>, quotes: [number, string, string[]][] }} */
export function checkAims(file) {
  const errors = [], E = m => errors.push(m), aims = {}, quotes = [];
  if (!SHAMELA.test(file?.card + '/1') || SHAMELA.exec(file.card + '/1')[1] !== String(BOOKS.masaid)) E(`aims: card must be shamela.ws/book/${BOOKS.masaid}`);
  const list = Array.isArray(file?.aims) ? file.aims : [];
  list.forEach((x, k) => {
    const S = x?.sura, w = `aims-biqai sura ${S}`, extra = Object.keys(x || {}).filter(c => !AIMKEYS.includes(c));
    if (S !== k + 1) { E(`aims-biqai entry ${k + 1}: sura ${S} (one per sura, in order)`); return; }
    if (extra.length) E(`${w}: unknown keys ${extra.join(', ')}`);
    if (SHAMELA.exec(x.url || '')?.[1] !== String(BOOKS.masaid) || !x.url.endsWith('/' + x.page_id)) E(`${w}: url must be shamela.ws/book/${BOOKS.masaid}/<page_id>`);
    if (typeof x.cut !== 'boolean') E(`${w}: cut is true or false`);
    const t = typeof x.text === 'string' ? x.text : '', body = t.replace(LEAD, '');
    if (body === t) { E(`${w}: does not begin with the book's lead word («ومقصودها:»)`); return; }
    if (!body.trim() || t.length > LIMITS.aim) E(`${w}: empty, or more than ${LIMITS.aim} characters`);
    if (BRACKET.test(t) || t.includes('[[')) E(`${w}: holds a Quran bracket or reference`);
    if (x.first !== undefined && (typeof x.first !== 'string' || x.first.replace(LEAD, '') === x.first || !/^\u0648\u0623\u062D\u0633\u0646 \u0645\u0646 \u0647\u0630\u0627/.test(t))) E(`${w}: first is the page's first wording, kept when text is the one the author calls better («وأحسن من هذا»)`);
    const listed = x.quotes || [];
    for (const [r, at] of quranRuns(body)) {
      if (at.some(v => listed.includes(v))) quotes.push([S, r, at.filter(v => listed.includes(v))]);
      else E(`${w}: «${r}» is Quran words (${at.slice(0, 3).join(', ')}${at.length > 3 ? '…' : ''}) not listed in its quotes`);
    }
    // what the site shows: `show`, its quotations as references to the listed verses, resolved from Tanzil
    let shown = body, flat = body; const ayat = {};
    if (x.show !== undefined) {
      const sb = typeof x.show === 'string' ? x.show.replace(LEAD, '') : '';
      if (!sb || sb === x.show) { E(`${w}: show must be the text with the same lead word`); return; }
      if (BRACKET.test(sb)) E(`${w}: show holds a Quran bracket`);
      let ok = true;
      flat = sb.replace(/\[\[([^\]]*)\]\]/g, (m, ref) => {
        try {
          if (!ref.startsWith('q:')) throw new Error('not a Quran reference');
          const p = parseRef(ref.slice(2)), r = resolveRef(ref.slice(2), QC);
          for (let a = p.aya; a <= p.ayaTo; a++) { const v = `${p.sura}:${a}`; if (!listed.includes(v)) E(`${w}: show refers to ${v}, not in its quotes`); ayat[v] = QC.verse(p.sura, a); }
          return ' ' + r.parts.map(q => q.text).join(' ').split(' ').map(x => '\u0001' + x).join(' ') + ' ';   // \u0001: a word given by reference
        } catch (e) { ok = false; E(`${w}: show ${m} does not resolve (${e.message})`); return ' '; }
      });
      if (ok && skel(flat) !== skel(body)) E(`${w}: show is not the text with its quotations as references`);
      shown = sb;
    }
    if (quranRuns(shown).length) E(`${w}: shows Quran words not given as a reference: «${quranRuns(shown)[0][0]}» (rule 4)`);
    const two = listed.map(v => { const [s, a] = v.split(':').map(Number), c = cleanText()[s]?.[a - 1] ?? ''; const ay = QC.verse(s, a) ?? ''; return haystack([ay], s, 1, 1, [c]); });
    // two words in a row of a quoted verse, one of them at least typed (a typed word beside a reference counts)
    const seq = flat.split(/\s+/).map(x => [plain(x), x[0] !== '\u0001']).filter(x => x[0]);
    for (let i = 0; i + 2 <= seq.length; i++) { const r = seq[i][0] + ' ' + seq[i + 1][0]; if ((seq[i][1] || seq[i + 1][1]) && two.some(h => h.includes(' ' + r + ' '))) E(`${w}: shows «${r}» of a verse it quotes, not as a reference (rule 4)`); }
    for (const m of shown.replace(/\[\[[^\]]*\]\]/g, ' ').matchAll(/\(([^()]*)\)/g)) {
      const pw = m[1].split(/\s+/).map(plain).filter(Boolean);
      for (let i = 0; i + 2 <= pw.length; i++) if (bigrams().has(pw[i] + ' ' + pw[i + 1])) E(`${w}: «(${m[1].trim()})» between parentheses is Quran words, not a reference (rule 4)`);
    }
    aims[S] = { text: shown.replace(LEAD, '') + (x.cut ? '\u2026' : ''), book: 'masaid', src: x.url, ...(Object.keys(ayat).length ? { ayat } : {}) };
  });
  if (list.length !== 114) E(`aims-biqai: ${list.length} aims, not 114`);
  return { errors, aims, quotes };
}
