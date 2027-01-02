// Exams and the corpus they are drawn from: exam files normalised, the Quran and the poems as one accessor
// (DATA-1x/2x). The loaders of the data files are in load.js.
import { getJson } from './base.js';
import { expandChain, parseRef } from './refs.js';
import { S } from './strings.ar.js';
import { n as fmtN } from './fmt.js';
import { loadIndex, loadRoundTypes, loadQuran, loadPoem } from './load.js';

/**
 * DATA-67: the poem an exam-index entry is about, or null for a Quran exam: `kind: "poem"` names it in `poem`;
 * `kind: "tuhfa"` is the Tuhfa's entry as it has always been written.
 */
export const poemOf = e => (e?.kind === 'poem' ? e.poem : e?.kind === 'tuhfa' ? 'tuhfa' : null);

/**
 * Corpus accessor used by refs.resolveRef. Missing texts resolve to undefined. `kinds` = 'quran' and poem ids; the
 * first poem named is the one `bayt(n)`, `review(n)` and `chapters` speak of when no poem is given (MAT-08).
 */
export async function loadCorpus(kinds = ['quran', 'tuhfa']) {
  const Q = kinds.includes('quran'), ids = kinds.filter(k => k !== 'quran');
  const [q, x, ...ts] = await Promise.all([
    Q ? loadQuran(2).catch(() => null) : null,
    // EX-33: the verses of other suras the look-alike questions compare with
    Q ? getJson('data/quran/extra.json').catch(() => null) : null,
    ...ids.map(id => loadPoem(id).catch(() => null))
  ]);
  const t = ts[0] || null, of = p => (p ? ts[ids.indexOf(p)] : t);
  return {
    quran: q, tuhfa: t, poem: of,
    verse: (s, a) => (s === 2 && q ? q.ayat[a - 1] : x?.ayat[`${s}:${a}`]),
    bayt: (b, p) => of(p)?.abyat[b],
    review: (b, p) => of(p)?.review?.[b],
    chapters: t ? t.chapters : []
  };
}

/** Published exams from the index, in order. */
export async function publishedExams() { return (await loadIndex()).exams.filter(e => e.status === 'published'); }

/**
 * Load and normalize an exam file:
 * - chain shorthands expanded (§4.2);
 * - `pages` questions get their generated ask (DATA-21);
 * - rounds carry title/intro from round-types.json, overridable by the exam (EX-06).
 */
export async function loadExam(entry) {
  const [raw, rt] = await Promise.all([getJson('data/exams/' + entry.file), loadRoundTypes()]);
  return normalizeExam(raw, rt, entry);
}

export function normalizeExam(raw, rt, entry) {
  // `kind` is the family of the text: 'quran', or 'tuhfa' for a poem — any poem (the word is in saved answers and in
  // round-types.json, so it stays); which poem is `poem`
  const poem = poemOf(entry), kind = poem ? 'tuhfa' : 'quran';
  const types = new Map(rt.types.map(t => [t.id, t]));
  const rounds = raw.rounds.map(id => {
    const t = types.get(id) || { id, title: {}, intro: {}, gradable: { exam: true, random: true } };
    const o = raw.roundText?.[id] || {};
    return { id, title: o.title || t.title[kind] || t.title.quran || id, intro: o.intro || t.intro[kind] || t.intro.quran || '', gradable: t.gradable };
  });
  const questions = raw.questions.map(q => {
    const x = { ...q, src: entry.id, kind }; if (poem) x.poem = poem;
    x.answer = (q.answer || []).map(a => (a.chainFrom != null ? expandChain(a) : a));
    if (q.type === 'pages' && q.page && !q.ask) x.ask = q.page.dir === 'back' ? S.exam.pagesAskBack(fmtN(q.page.from), fmtN(q.page.to)) : S.exam.pagesAsk(fmtN(q.page.from), fmtN(q.page.to));
    return x;
  });
  return { ...raw, entry, kind, poem, rounds, questions, byId: new Map(questions.map(q => [q.id, q])) };
}

/** All answer refs of a question (for ranges, slips and snapshots). */
export function answerRefs(q) {
  const out = [];
  for (const a of q.answer || []) {
    if (a.ref) out.push(a.ref);
    if (a.refs) out.push(...a.refs);
    if (a.chain) a.chain.forEach(c => { if (c.ref) out.push(c.ref); if (c.refs) out.push(...c.refs); });
  }
  return out;
}

/** Distinct verse/bayt numbers of a question's answer, in order. */
export function answerNumbers(q) {
  const seen = []; for (const r of answerRefs(q)) { const p = parseRef(r); const k = p.kind === 'q' ? p.aya : p.bayt; if (!seen.includes(k)) seen.push(k); }
  return seen;
}

/** Rub' list of a sura from meta: [{n, from, to}] clipped to the sura (PL-01). */
export function suraRubs(meta, sura = 2) {
  const ayas = meta.suras.find(s => s.n === sura)?.ayas;
  const out = [];
  meta.rubs.forEach((r, i) => {
    const next = meta.rubs[i + 1];
    const startS = r.sura, endS = next ? (next.aya === 1 ? next.sura - 1 : next.sura) : sura;
    if (startS > sura || endS < sura) return;
    const from = startS < sura ? 1 : r.aya;
    const to = next && next.sura === sura ? next.aya - 1 : ayas;
    if (from <= to) out.push({ n: r.n, from, to });
  });
  return out;
}
