// Pure random-exam logic (RND-05, RND-06). Unit-tested.
import { parseRef, baytRef } from './refs.js';
import { shuffle, numberChoices } from './choices.js';
import { KINDS, ord, at, unit, unitOf } from './span-logic.js';
export { shuffle, numberChoices };

const refsOf = q => {
  const out = [];
  for (const a of q.answer || []) { if (a.ref) out.push(a.ref); if (a.refs) out.push(...a.refs); (a.chain || []).forEach(c => { if (c.ref) out.push(c.ref); if (c.refs) out.push(...c.refs); }); }
  return out;
};
/** A poem's question: true when every bayt of its answer is inside the poem's range (a verse it cites is not limited;
 *  a poem with no range of its own in `ranges` is not limited either, RND-12). The Quran's questions: `quranPool`. */
export function inRange(q, ranges) {
  const refs = refsOf(q);
  return !!refs.length && refs.every(r => { const p = parseRef(r), [a, b] = ranges[p.poem] || [1, Infinity]; return p.kind === 'q' || (p.bayt >= a && p.bayt <= b); });
}

/**
 * The pool of the poems (RND-05). sources: [{id, kind, poem?, range:[a,b], questions:[gradable-in-random questions]}]
 * (`poem` says which, the Tuhfa when absent); ranges: {<poem id>:[a,b]}.
 * Returns { questions, generated } where generated are up to 6 «رقم عشوائي» and 6 «ما رقمه؟» per source.
 */
export function buildPool(sources, ranges, rnd = Math.random) {
  const questions = []; const generated = [];
  for (const s of sources) {
    const [ra, rb] = ranges[s.poem || 'tuhfa'] || s.range;
    questions.push(...s.questions.filter(q => q.type !== 'random-number' && inRange(q, ranges)));
    const lo = Math.max(ra, s.range[0]), hi = Math.min(rb, s.range[1]);
    const nums = []; for (let x = lo; x <= hi; x++) nums.push(x);
    for (const type of ['random-number', 'which-number']) {
      if (type === 'which-number' && nums.length < 4) continue; // four choices need four numbers
      shuffle(nums.slice(), rnd).slice(0, 6).forEach(num => generated.push({
        id: `${s.id}/${type}/${num}`, type, src: s.id, kind: s.kind, ...(s.poem ? { poem: s.poem } : {}), number: num, answer: [{ ref: baytRef(num, s.poem) }]
      }));
    }
  }
  return { questions, generated };
}


/** RND-06: avoid the same source and type twice in a row where possible (greedy). */
export function orderSet(list) {
  const rest = list.slice(); const out = [];
  while (rest.length) {
    const last = out[out.length - 1];
    let i = last ? rest.findIndex(q => !(q.src === last.src && q.type === last.type)) : 0;
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}


/**
 * RND-14, RND-15: the Quran's questions over a span of the mushaf `c` ({ from: [sura, aya], to }, core/span-logic.js),
 * counted from `meta` and `K` (data/quran/next-prompts.json) alone — no sura is read. Candidates
 * { id, type, src, sura, aya, rub }:
 * - the written questions of the exams (`written`: [{ id, sura, range, questions }], gradable ones) that belong to a
 *   verse of the span by the rule of «اختبار أي مدى» (QZ-11 / EX-40: the first verse of the answer that is the exam's
 *   own), under their own ids; not «أكمل بعد الآية»: the generated one of the same verse stands for it;
 * - made from the verse, any sura, `q/<s>:<a>/<type>`, src 'quran': «أكمل بعد الآية» (not a verse with K = 0, nor the
 *   last of the mushaf), «ما رقمها؟» (not in a sura of fewer than four verses) and «رقم عشوائي».
 */
export function quranPool(meta, K, c, written = []) {
  const out = [], a = ord(meta, ...c.from), z = ord(meta, ...c.to);
  for (const e of written) for (const q of e.questions) {
    const [lo, hi] = e.range, v = refsOf(q).map(r => parseRef(r).aya), x = v.find(k => k >= lo && k <= hi) ?? (v[0] < lo ? lo : hi), o = ord(meta, e.sura, x);
    if (q.type !== 'next' && o >= a && o <= z) out.push({ id: q.id, type: q.type, src: e.id, sura: e.sura, aya: x, rub: unitOf(meta, 'rub', e.sura, x) });
  }
  for (let i = a; i <= z; i++) {
    const [s, v] = at(meta, i), N = meta.suras[s - 1].ayas, rub = unitOf(meta, 'rub', s, v);
    for (const type of ['next', 'which-number', 'random-number']) {
      if (type === 'next' ? !K[s]?.[v - 1] || (s > 113 && v === N) : type === 'which-number' && N < 4) continue;
      out.push({ id: `q/${s}:${v}/${type}`, type, src: 'quran', sura: s, aya: v, rub });
    }
  }
  return out;
}

/**
 * RND-16: the span the Quran is asked from — the one saved (`prefs.span` { kind, a, b }), or, for a reader of the ten
 * chips, the one his saved `src` and `ranges.quran2` say. The exams he chose are joined into runs of exams in a row,
 * each cut to the saved range; the LARGEST run (the first on a tie) is his span, never the hull of them all: the whole
 * of Al-Baqarah → «بالسورة» 2; a part of it → the rub's that are exactly it, else the units (rub's or pages, whichever
 * hold more of it) that lie INSIDE it — never a verse he had not chosen; a part smaller than a page → the page(s) that
 * hold it. `cut: 1` on the result when other runs were left out (the page says so once). `exams`: the Quran's [{ id, range }].
 */
export function spanOf(meta, prefs, exams) {
  const p = prefs.span, N = meta.suras[1].ayas, r = prefs.ranges?.quran2 || [1, N], runs = [];
  if (p && KINDS.includes(p.kind) && unit(meta, p.kind, p.a) && unit(meta, p.kind, p.b) && p.a <= p.b) return { kind: p.kind, a: p.a, b: p.b };
  for (const e of exams.filter(e => (prefs.src || []).includes(e.id)).sort((x, y) => x.range[0] - y.range[0])) {
    const l = runs[runs.length - 1], a = Math.max(r[0], e.range[0]), b = Math.min(r[1], e.range[1]);
    if (a > b) continue; if (l && a <= l[1] + 1) l[1] = Math.max(l[1], b); else runs.push([a, b]);
  }
  let best = { kind: 'sura', a: 2, b: 2 }, most = 0;
  // (chosen exams that do not meet the saved range: the saved range is what he had asked for)
  const lost = !runs.length && (r[0] > 1 || r[1] < N) && exams.some(e => (prefs.src || []).includes(e.id));
  if (lost) runs.push([Math.max(1, r[0]), Math.min(N, r[1])]);
  if (!runs.length) return best;
  const [lo, hi] = runs.reduce((m, x) => (x[1] - x[0] > m[1] - m[0] ? x : m)), cut = lost || runs.length > 1 ? { cut: 1 } : {};
  if (lo <= 1 && hi >= N) return best;
  for (const kind of ['rub', 'page']) {
    let a = unitOf(meta, kind, 2, lo), b = unitOf(meta, kind, 2, hi);
    if (ord(meta, ...unit(meta, kind, a).from) < ord(meta, 2, lo)) a++;
    if (ord(meta, ...unit(meta, kind, b).to) > ord(meta, 2, hi)) b--;
    const k = a > b ? 0 : ord(meta, ...unit(meta, kind, b).to) - ord(meta, ...unit(meta, kind, a).from) + 1;
    if (k > most) { most = k; best = { kind, a, b, ...cut }; }
  }
  return most ? best : { kind: 'page', a: unitOf(meta, 'page', 2, lo), b: unitOf(meta, 'page', 2, hi), ...cut };
}
/** RND-16: the part of a span inside Al-Baqarah as `ranges.quran2` holds it ([from, to]), or null: an older build reads it. */
export function inBaqarah(meta, c) {
  return c.from[0] > 2 || c.to[0] < 2 ? null : [c.from[0] < 2 ? 1 : c.from[1], c.to[0] > 2 ? meta.suras[1].ayas : c.to[1]];
}

/**
 * The whole list dealt with an equal share at every level of `keys` (RND-13: the material — the Quran, each poem —
 * then the source; RND-15: inside the Quran the rub', then the kind of question), so that neither a long sura nor a
 * poem with many questions crowds out the others: at each level the groups hand out their questions in turn, and one
 * that runs short gives its turns to the rest. The first n of it are the set.
 */
export function pickBalanced(list, n, rnd = Math.random, keys = [q => q.src]) {
  const deal = (l, [k, ...rest]) => {
    if (!k) return l;
    const by = new Map(), out = []; for (const q of l) { const x = k(q); if (by.has(x)) by.get(x).push(q); else by.set(x, [q]); }
    const lines = shuffle([...by.values()].map(g => deal(g, rest)), rnd);
    for (let i = 0; out.length < l.length; i++) for (const g of lines) if (i < g.length) out.push(g[i]);
    return out;
  };
  return deal(shuffle(list.slice(), rnd), keys).slice(0, n);
}
/**
 * The first n of a deal that pass `ok` (RND-17: their text is on the device). RND-15: a question made from a verse
 * never shares a set with another question of that verse — it is passed over, and when a written question meets one
 * made from its verse, the written one takes that place; a second written question of a verse waits (`late`) and comes
 * in only when no other verse is left. So a span with fewer verses than `n` gives a shorter set, not a verse twice.
 * RND-13: the materials (`key`) draw in turn, and one whose question was passed over draws again at once, so that
 * costs it no turn; one with nothing left gives its turns to the rest.
 */
export function take(line, n, ok = () => true, key = q => q.poem || '') {
  const by = new Map(), out = [], late = [], seen = new Map();
  for (const q of line) { const m = key(q); if (by.has(m)) by.get(m).push(q); else by.set(m, [q]); }
  const ls = [...by.values()].map(l => ({ l, i: 0 }));
  for (let live = 1; live && out.length < n;) {
    live = 0;
    for (const g of ls) while (g.i < g.l.length && out.length < n) {
      const q = g.l[g.i++]; if (!ok(q)) continue;
      const v = q.rub && q.sura + ':' + q.aya, h = v && seen.get(v);
      if (!h) { if (v) seen.set(v, q); out.push(q); live = 1; break; }
      if (q.src !== 'quran') { if (h.src === 'quran') { out[out.indexOf(h)] = q; seen.set(v, q); } else late.push(q); }
    }
  }
  return out.concat(late.slice(0, n - out.length));
}
