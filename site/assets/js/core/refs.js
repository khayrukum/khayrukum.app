// Reference grammar (REQUIREMENTS §4.1) and word indexing (DATA-01).
// Pure module: no DOM, no fetch. Used by the pages and by the Node tools.

// Quranic annotation marks (pause marks, ۞, small high letters…): U+06D6–U+06ED.
const MARK_ONLY = /^[ۖ-ۭ‌‍]+$/u;

/** True when a token is made only of Quranic annotation marks (not a word, DATA-01). */
export function isMarkToken(tok) { return MARK_ONLY.test(tok); }

// DATA-68 — display only: Tanzil writes a pause sign (U+06D6–U+06DC) after a space, and drawn so it floats over the
// blank. It is drawn with the word before it, as in the printed mushaf. Counting, indexes and comparison keep the source.
const PAUSE = /^[\u06D6-\u06DC]+$/;
export const isPause = tok => PAUSE.test(tok);
export const joinPauses = text => text.replace(/ (?=[\u06D6-\u06DC]+(?: |$))/g, '');
/** The pause signs that follow token `i` of [{ word }] (letterTokens), and whether token `i` is drawn with an earlier one. */
export const pausesAfter = (ts, i) => { let s = ''; while (ts[i + 1] && isPause(ts[i + 1].word)) s += ts[++i].word; return s; };
export const pauseJoined = (ts, i) => i > 0 && isPause(ts[i].word);

// DATA-69 — display only: what the Complex's Hafs font 2.2 draws by another code than Tanzil writes. toHafs:
// sukun U+0652 → U+06E1; round zero U+06DF → U+0652; tanween U+064B–D before a small meem (an alef or alef maqsura may
// stand between) → the single vowel U+064E–0650; U+06EB (12:11 only) → U+06EC; U+06E3 (52:37 only) → U+06DC; and the
// tatweel that carries a dagger alef is dropped, as in the Complex's own text (the font makes the room itself).
// So a word may get shorter: count words, never characters, in drawn text. fromHafs is the exact inverse over the
// Tanzil text, for whole words. (No lookbehind: older iPhones cannot read it.)
const TO_HAFS = /[\u0652\u06DF\u06EB\u06E3]|\u0640(?=\u0670)|[\u064B-\u064D](?=[\u0627\u0649]?[\u06E2\u06ED])/g;
const HAFS_OF = { '\u0652': '\u06E1', '\u06DF': '\u0652', '\u06EB': '\u06EC', '\u06E3': '\u06DC', '\u0640': '', '\u064B': '\u064E', '\u064C': '\u064F', '\u064D': '\u0650' };
export const toHafs = text => text.replace(TO_HAFS, c => HAFS_OF[c]);
// Tanzil writes that tatweel after every letter but ء د ذ ر ز و ى (a hamza on a tatweel counts: 2:71)
const TATWEEL = /([\u0622-\u062E\u0633-\u063A\u0640\u0641-\u0647\u064A][\u064B-\u0655]*)\u0670/g;
const FROM_HAFS = /[\u06E1\u0652]|[\u064E-\u0650](?=[\u0627\u0649]?[\u06E2\u06ED])|(\u0645\u064E)\u06EC|(\u0635)\u06DC(?=\u064E)/g;
const TANZIL_OF = { '\u06E1': '\u0652', '\u0652': '\u06DF', '\u064E': '\u064B', '\u064F': '\u064C', '\u0650': '\u064D' };
export const fromHafs = text => text.replace(FROM_HAFS, (c, meem, sad) => (meem ? meem + '\u06EB' : sad ? sad + '\u06E3' : TANZIL_OF[c]))
  .replace(TATWEEL, '$1\u0640\u0670');

/** Split a stored text (Uthmani verse or hemistich) into tokens on spaces, without changing bytes. */
export function tokens(text) { return text.split(' ').filter(t => t.length > 0); }

/** Index of word tokens (1-based word n → token index). Quran skips mark-only tokens; Tuhfa counts every token. */
export function wordIndex(toks, kind) {
  const idx = [];
  toks.forEach((t, i) => { if (kind !== 'q' || !isMarkToken(t)) idx.push(i); });
  return idx;
}

/** Parse a word selector: "5-9" | "-4" (last 4) | "4-" (4 to end) | "5". */
export function parseWords(s) {
  if (s == null || s === '') return null;
  let m;
  if ((m = /^(\d+)-(\d+)$/.exec(s))) return { from: +m[1], to: +m[2] };
  if ((m = /^-(\d+)$/.exec(s))) return { last: +m[1] };
  if ((m = /^(\d+)-$/.exec(s))) return { from: +m[1], to: 'end' };
  if ((m = /^(\d+)$/.exec(s))) return { from: +m[1], to: +m[1] };
  throw new Error('bad word selector: ' + s);
}

/**
 * Parse one reference.
 *  2:27  2:1-10  2:27:5-9  2:27:-4  2:27:4-
 *  t:16  t:16:1  t:16:2:3-4  t:16:1:-2          a bayt of the Tuhfa — for ever (saved answers and exam files hold it)
 *  m:<poem>:16  m:<poem>:16:2:3-4               a bayt of another poem (DATA-67)
 * A bayt of any poem is kind 't', with `poem` (the Tuhfa: 'tuhfa').
 */
export function parseRef(ref) {
  if (typeof ref !== 'string') throw new Error('ref must be a string');
  let m;
  if ((m = /^(?:t|m:([a-z0-9-]+)):(\d+)(?::([12]))?(?::([0-9-]+))?$/.exec(ref))) {
    const r = { kind: 't', poem: m[1] || 'tuhfa', bayt: +m[2], h: m[3] ? +m[3] : 0, words: null, ref };
    if (m[4]) { if (!r.h) throw new Error('tuhfa word range needs a hemistich: ' + ref); r.words = parseWords(m[4]); }
    return r;
  }
  if ((m = /^(\d+):(\d+)-(\d+)$/.exec(ref))) {
    return { kind: 'q', sura: +m[1], aya: +m[2], ayaTo: +m[3], words: null, ref };
  }
  if ((m = /^(\d+):(\d+)(?::([0-9-]+))?$/.exec(ref))) {
    return { kind: 'q', sura: +m[1], aya: +m[2], ayaTo: +m[2], words: m[3] ? parseWords(m[3]) : null, ref };
  }
  throw new Error('bad ref: ' + ref);
}

/** Resolve a word selector against a word count → [from,to] 1-based inclusive, or throw if out of bounds. */
export function wordSpan(sel, count) {
  if (!sel) return [1, count];
  let a, b;
  if (sel.last != null) { a = count - sel.last + 1; b = count; }
  else { a = sel.from; b = sel.to === 'end' ? count : sel.to; }
  if (!(a >= 1 && b <= count && a <= b)) throw new Error(`word range ${a}-${b} out of bounds (1-${count})`);
  return [a, b];
}

/**
 * Select words from a stored text. Returns the exact substring of tokens joined by spaces.
 * A mark token between two selected words is kept; a mark right after the last selected word is not (DATA-01).
 */
export function selectWords(text, sel, kind) {
  const toks = tokens(text);
  const wi = wordIndex(toks, kind);
  const [a, b] = wordSpan(sel, wi.length);
  return toks.slice(wi[a - 1], wi[b - 1] + 1).join(' ');
}

/** First letter of an Arabic word (no diacritics), for the «أوائل الحروف» drill. */
const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3\u06FA-\u06FC]/u;
export function firstLetter(word) { const m = LETTER.exec(word); return m ? m[0] : word; }
/** Tokens of a text as [{ word, letter, mark }] — pause marks stay as they are (they help the reciter). */
export function letterTokens(text, kind) {
  return tokens(text).map(t => (kind === 'q' && isMarkToken(t) ? { word: t, letter: t, mark: true } : { word: t, letter: firstLetter(t), mark: false }));
}

/** Number of words in a stored text. */
export function wordCount(text, kind) { return wordIndex(tokens(text), kind).length; }

/**
 * Resolve a ref against a corpus.
 * corpus = { verse(sura, aya) → string|undefined, bayt(n, poem) → [h1,h2]|undefined }
 * Returns { kind, parts:[{n, text, h?}] } — one part per verse (ranges) or per hemistich.
 */
export function resolveRef(ref, corpus) {
  const r = typeof ref === 'string' ? parseRef(ref) : ref;
  if (r.kind === 'q') {
    const parts = [];
    for (let a = r.aya; a <= r.ayaTo; a++) {
      const v = corpus.verse(r.sura, a);
      if (v == null) throw new Error('unknown verse ' + r.sura + ':' + a);
      parts.push({ n: a, sura: r.sura, text: r.words ? selectWords(v, r.words, 'q') : v, full: !r.words });
    }
    return { kind: 'q', ref: r, parts };
  }
  const b = corpus.bayt(r.bayt, r.poem);
  if (!b) throw new Error('unknown bayt ' + r.bayt);
  if (!r.h) return { kind: 't', ref: r, parts: [{ n: r.bayt, h: 1, text: b[0] }, { n: r.bayt, h: 2, text: b[1] }], full: true };
  const h = b[r.h - 1];
  // EX-43: words picked out of a hemistich end without the edition's comma, colon or semicolon (a whole hemistich keeps its own)
  return { kind: 't', ref: r, parts: [{ n: r.bayt, h: r.h, text: r.words ? selectWords(h, r.words, 't').replace(/[\u060C\u061B:]+$/, '') : h, full: !r.words }] };
}

/** The ref of bayt n of a poem: `t:n` for the Tuhfa (and when no poem is named), `m:<poem>:n` for another (DATA-67). */
export const baytRef = (n, poem) => (poem && poem !== 'tuhfa' ? `m:${poem}:${n}` : `t:${n}`);

/** Inline tokens: "[[q:2:171:-6]]", "[[t:25:2:2-5]]", "[[q:2:54:4-6|2:54:9-10]]", "[[m:<poem>:3:2:1-2]]". */
const INLINE = /\[\[(q|t|m):([^\]]+)\]\]/g;
export function splitInline(str) {
  const out = []; let last = 0; let m;
  INLINE.lastIndex = 0;
  while ((m = INLINE.exec(str))) {
    if (m.index > last) out.push({ text: str.slice(last, m.index) });
    // the parts after the first are of the same text: «t:5|6» = t:5, t:6; «m:<poem>:5|6» = two abyat of that poem
    const pre = m[1] === 'm' ? 'm:' + m[2].split(':')[0] : m[1];
    const refs = m[2].split('|').map((x, i) => (m[1] === 'q' || x.startsWith(m[1] + ':') ? x : (i ? pre : m[1]) + ':' + x));
    out.push({ refs });
    last = m.index + m[0].length;
  }
  if (last < str.length) out.push({ text: str.slice(last) });
  return out;
}

/** Collect all refs used by an item (prompt/answer/summary item). */
export function itemRefs(item) {
  if (!item) return [];
  const out = [];
  if (item.ref) out.push(item.ref);
  if (item.refs) out.push(...item.refs);
  if (item.chain) item.chain.forEach(c => out.push(...itemRefs(c)));
  for (const k of ['note', 'text']) if (typeof item[k] === 'string') splitInline(item[k]).forEach(p => p.refs && out.push(...p.refs));
  return out;
}

/**
 * Expand chain shorthand {chainFrom, chainTo, words, override} into an explicit chain (§4.2).
 * chainTo < chainFrom gives a reversed chain.
 */
export function expandChain(item) {
  if (!item || item.chainFrom == null) return item;
  const f = parseRef(item.chainFrom), t = parseRef(item.chainTo);
  if (f.sura !== t.sura) throw new Error('chain across suras');
  const step = t.aya >= f.aya ? 1 : -1;
  const chain = [];
  for (let a = f.aya; ; a += step) {
    const key = f.sura + ':' + a;
    const w = (item.override && item.override[key]) || item.words || 2;
    chain.push({ ref: `${key}:1-${w}` });
    if (a === t.aya) break;
  }
  return { chain, sep: item.sep || ' – ' };
}
