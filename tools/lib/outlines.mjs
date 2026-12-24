// The outlines of «قبل أن تبدأ» (DATA-64, CNT-03): the check of one sura's source file and the file the site
// gets from it. Used by tools/write-outlines.mjs and tests/unit/outlines.test.mjs.
//
// Source, data/source/outlines/NNN.json:
//   { schema: "outlines-source", sura, basis, sections: [[from, to, title, items, reviewed?]] }
//   items: [[from, to, text, src?]], src: [[title, shamela page link]]
// Shipped, site/data/outlines/NNN.json:
//   { schema: "outline", version, by: "ours", sura, sections: [{ from, to, rub, title, review, items: [{ range, text, src? }] }] }
// A sura's aims are not here: they ship in site/data/sura-info.json (DATA-65) and are checked by tools/lib/sura-info.mjs
// (`checkAims`, moved there on 2026-12-24 when the outline files stopped carrying `aim`).
import { readFileSync } from 'node:fs';
import { parseRef, resolveRef } from '../../site/assets/js/core/refs.js';
const readJson = u => JSON.parse(readFileSync(u, 'utf8'));

// CNT-03: a title, an item's text; an item wider than `wide` Quran words is warned about.
// `text` is 120, not the plan's 110: one item of rub' 3 of al-Baqarah, moved with no word changed, has 116.
export const LIMITS = { title: 40, text: 120, wide: 250 };
export const BASIS = ['muyassar', 'earlier'];
// the keys a sura's source may have (exams, handExams: al-Baqarah's exams, EX-41)
const KEYS = ['schema', 'version', 'note', 'sura', 'basis', 'plainQuotes', 'exams', 'handExams', 'sections'];
export const SHAMELA = /^https:\/\/shamela\.ws\/book\/(\d+)\/\d+$/;
export const BRACKET = /[\uFD3E\uFD3F]/;   // ﴾ ﴿ — a Quran quotation typed by hand
const MARK = /^[\u06D6-\u06ED]+$/;  // a pause mark standing alone in the Tanzil text
// the mushaf's dagger alif as ordinary spelling writes it (السموت → السماوات)
const spoken = w => w.replace(/\u0649\u0670/g, '\u0649').replace(/\u0670/g, '\u0627');
// a word as a writer may type it: no marks, hamza seats, ta marbuta and alif maqsura folded, nothing but letters
// (… ؟ ! - – " [ ] and the like are dropped)
export const plain = w => w.replace(/[\u064B-\u0670\u065F\u06D6-\u06ED\u0640]/g, '').replace(/[\u0671\u0623\u0625\u0622]/g, '\u0627')
  .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/[\u0621\u0624\u0626]/g, '').replace(/[^\p{L}]/gu, '');
const words = ayat => ayat.join(' ').split(' ').filter(w => w && !MARK.test(w));
/** The spellings a verse is looked up in (Uthmani, Uthmani spoken, and Simple-Clean when `clean` is given), each as plain words. */
export const spellings = (verse, clean) => [plains(words([verse])), plains(words([verse]), spoken), ...(clean === undefined ? [] : [plains(words([clean]))])];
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
 * Check one sura's source. `ayat` is the sura's Tanzil text (site/data/quran/NNN.json `ayat`); `tafsir` the sura's
 * «التفسير الميسر» (read from site/data/tafsir/muyassar/ when not given), against which a source of basis "muyassar"
 * is checked (LIC-24). A source holds no `aim` (an unknown key): the aims are in data/sura-info.json (DATA-65).
 * @returns {{ errors: string[], warnings: string[], out: object|null }} `out` is the shipped file, null on errors
 */
export function checkSura(src, { meta, ayat, tafsir }) {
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
  const out = errors.length ? null : { schema: 'outline', version: '1.0.0', by: 'ours', sura: S, sections };
  return { errors, warnings, out };
}
