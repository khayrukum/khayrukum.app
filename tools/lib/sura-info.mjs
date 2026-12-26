// «من مقاصد السورة» of «المختصر في تفسير القرآن الكريم» (DATA-65, CNT-05, LIC-33): the check of the stored source and the
// file the site gets from it. Used by tools/import-sura-info.mjs and tests/unit/sura-info.test.mjs.
//
// Source, data/source/mokhtasar/aims.json (cut by script from the pages of QuranEnc.com, never typed):
//   { work, publisher, source, version, updated, collected, how, terms: { url, read, text[] },
//     aims: [{ sura, text, url, page_sha256 }] }
// Shipped, site/data/sura-info.json (one file, precached, OFF-33):
//   { schema: "sura-info", version, mokhtasar: { work, publisher, source, version, updated, url },
//     suras: [{ sura, type, order, aim, biqai? }] }
//   `type` ("meccan" | "medinan") and `order` (the sura's place in the order of revelation): Tanzil's metadata,
//   data/source/quran-data.js, columns 8 and 3 (DATA-66, SUR-06) — read from the file, never typed;
//   `aim`: the source's `text`, byte for byte (QuranEnc's terms: no change, addition or deletion);
//   `biqai`: al-Biqa'i's sentence as `checkAims` below gives it (CNT-04), for every sura. The outline files
//   (site/data/outlines/NNN.json) carried it as `aim` until 2026-12-24; this file is now the only place it ships.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parseRef, resolveRef } from '../../site/assets/js/core/refs.js';
import { quranRuns, haystack, cleanText, plain, spellings, SHAMELA, BRACKET } from './outlines.mjs';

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
// al-Biqa'i's sentences were collected whole up to the longest (299, sura 29), the rest cut (CNT-04)
export const AIM_MAX = 300;
// CNT-04 / LIC-32: the book the sentences are copied from (its Shamela card); «بصائر ذوي التمييز» was the fallback, never needed
export const BOOKS = { masaid: 1404, basair: 9856 };
const AIMKEYS = ['sura', 'text', 'first', 'show', 'page_id', 'vol_page', 'url', 'cut', 'quotes'];
const QURAN = {}, ayatOf = s => (QURAN[s] ||= JSON.parse(readFileSync(new URL(`../../site/data/quran/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')).ayat);
const QC = { verse: (s, a) => (s >= 1 && s <= 114 ? ayatOf(s)[a - 1] : undefined) };
// a word reduced to its consonants: the mushaf's and the book's spellings of a quotation then agree
const skel = t => t.split(/\s+/).map(w => plain(w).replace(/[\u0627\u0648\u064A]/g, '')).filter(Boolean).join(' ');
// every two words in a row of the Quran (three spellings), for a quotation between parentheses
let BI;
const bigrams = () => {
  if (BI) return BI;
  BI = new Set(); const C = cleanText();
  for (const s of Object.keys(C)) ayatOf(+s).forEach((v, i) => { for (const f of spellings(v, C[s][i])) {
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
    if (!body.trim() || t.length > AIM_MAX) E(`${w}: empty, or more than ${AIM_MAX} characters`);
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

// The stored file this code was written against. A new download (QuranEnc's terms: follow new versions) fails until
// the version and the sha256 are changed here by hand, after the new lines were read (CONTENT-TODO §9).
export const PIN = { file: 'data/source/mokhtasar/aims.json', version: 'V1.0.0', sha256: '70595e6f3fb9df46ca452ed12bbd812af774ace358184684f0ea38ca18090696' };
export const PAGE = 'https://quranenc.com/ar/browse/arabic_mokhtasar/';
const TOP = ['work', 'publisher', 'source', 'version', 'updated', 'collected', 'how', 'terms', 'aims'], KEYS = ['sura', 'text', 'url', 'page_sha256'];
export const sha256 = b => createHash('sha256').update(b).digest('hex');

// DATA-66: Tanzil's metadata (data/source/quran-data.js, «Quran Metadata», Tanzil.info, CC BY 3.0), a row per sura:
// [start, ayas, order, rukus, name, tname, ename, type]. The file is run as it is (as tools/import-tanzil.mjs does);
// its table ends with a sentinel row that is not a sura.
export const FACTS = 'data/source/quran-data.js';
export function facts(src = readFileSync(new URL('../../' + FACTS, import.meta.url), 'utf8')) {
  const ctx = { QuranData: {} }; vm.createContext(ctx); vm.runInContext(src + '\n;globalThis.__Q = QuranData;', ctx);
  return ctx.__Q.Sura.slice(1, 115).map(r => ({ ayas: r[1], order: r[2], type: r[7] }));
}
const TYPES = { Meccan: 'meccan', Medinan: 'medinan' };

/**
 * Check the stored source (`raw`: the file's bytes) and the book of al-Biqa'i's aims (`biqai`: the parsed
 * data/source/outlines/aims-biqai.json), and give the shipped file. `F`: the rows of Tanzil's metadata (`facts()`).
 * @returns {{ errors: string[], out: object|null }} `out` is null on any error: nothing is written from a source that fails
 */
export function build(raw, biqai, pin = PIN, F = facts()) {
  const errors = [], E = m => errors.push(m);
  if (sha256(raw) !== pin.sha256) E(`mokhtasar: ${pin.file} is not the stored download (sha256 ${sha256(raw).slice(0, 12)}…, pinned ${pin.sha256.slice(0, 12)}…): a new version is read first, then pinned in tools/lib/sura-info.mjs`);
  let src; try { src = JSON.parse(Buffer.from(raw).toString('utf8')); } catch (e) { return { errors: [...errors, `mokhtasar: not JSON (${e.message})`], out: null }; }
  const extra = Object.keys(src || {}).filter(k => !TOP.includes(k));
  if (extra.length) E(`mokhtasar: unknown keys ${extra.join(', ')}`);
  for (const k of ['work', 'publisher', 'updated']) if (typeof src?.[k] !== 'string' || !src[k].trim()) E(`mokhtasar: ${k} is missing (the credit names it, LIC-33)`);
  if (src?.source !== 'QuranEnc.com') E('mokhtasar: source must be QuranEnc.com');
  if (src?.version !== pin.version) E(`mokhtasar: version ${src?.version}, pinned ${pin.version}`);
  if (!Array.isArray(src?.terms?.text) || src.terms.text.length < 2) E('mokhtasar: the terms read on the page are kept in the file');
  const list = Array.isArray(src?.aims) ? src.aims : [];
  if (list.length !== 114) E(`mokhtasar: ${list.length} aims, not 114`);
  const B = checkAims(biqai); B.errors.forEach(E);
  // DATA-66: 114 rows, each Meccan or Medinan, the orders of revelation the numbers 1…114 once each
  if (F.length !== 114 || F.some(f => !TYPES[f.type] || !Number.isInteger(f.ayas)) || F.map(f => f.order).sort((a, b) => a - b).some((o, i) => o !== i + 1)) E(`facts: ${FACTS} must give 114 suras, each Meccan or Medinan, their orders of revelation 1…114 once each`);
  const suras = [];
  list.forEach((x, k) => {
    const S = x?.sura, w = `mokhtasar sura ${S}`;
    if (S !== k + 1) { E(`mokhtasar entry ${k + 1}: sura ${S} (one per sura, in order)`); return; }
    const more = Object.keys(x).filter(c => !KEYS.includes(c));
    if (more.length) E(`${w}: unknown keys ${more.join(', ')}`);
    if (x.url !== PAGE + S) E(`${w}: url must be ${PAGE}${S}`);
    if (!/^[0-9a-f]{64}$/.test(x.page_sha256 || '')) E(`${w}: page_sha256 is the sha256 of the downloaded page`);
    const t = x.text;
    if (typeof t !== 'string' || !t.trim()) { E(`${w}: empty text`); return; }
    // nothing is repaired here: the shipped line is the source's, so the source itself must be clean
    if (t !== t.trim() || /[\n\r\t<>]/.test(t)) E(`${w}: outer white space, a line break or markup in the text`);
    if (BRACKET.test(t) || t.includes('[[')) E(`${w}: holds a Quran bracket or a reference — stop and ask the owner (the terms forbid changing it into a reference)`);
    const q = quranRuns(t);
    if (q.length) E(`${w}: «${q[0][0]}» is four Quran words in a row (${q[0][1].slice(0, 3).join(', ')}) — stop and ask the owner (rule 4; the terms forbid changing the line)`);
    suras.push({ sura: S, type: TYPES[F[k]?.type], order: F[k]?.order, aim: t, ...(B.aims[S] ? { biqai: B.aims[S] } : {}) });
  });
  if (errors.length) return { errors, out: null };
  return { errors, out: { schema: 'sura-info', version: '1.1.0', mokhtasar: { work: src.work, publisher: src.publisher, source: src.source, version: src.version, updated: src.updated, url: PAGE }, suras } };
}
export const fmt = d => JSON.stringify(d, null, 1) + '\n';
