// REC-26, REC-29: how long after a word its mark appears, and what the hearing costs. Pure, and without Node's modules: shared
// by the bench (stream-check.mjs) and the phone page (tools/asr/phone/).
/** Where each word of a clip ends (s): `at` (its words' starts and the end) of the clip it was made from, and its length. */
export function ends(c, ok) {
  if (!ok?.at) return null;
  const e = ok.at.slice(1), k = c.k, d = c.secs - ok.secs; // a word cut or replaced moves the ones after it
  return k == null ? e : e.map((x, i) => (i < k ? x : i === k && c.case === 'del' ? ok.at[k] : x + d));
}

/** The value `p` of the way up a list (0.5: half of them are within it). */
export const q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN);
/** The delays: every word of the clips recited right; the changed word of the others, when it was marked. */
export function delays(rows) {
  const by = new Map(rows.filter(r => r.case === 'ok').map(r => [r.part + r.key, r])), g = new Map();
  for (const r of rows) {
    const e = ends(r, by.get(r.part + r.key)); if (!e) continue;
    const x = g.get(r.case) || { d: [], n: 0 }; g.set(r.case, x);
    const once = new Set(); // a mark may be corrected later (rec/live.js): the first one counts
    for (const [w, m, t] of r.shown) if (!once.has(w) && (r.k == null ? w < e.length - 1 : w === r.k && (m === 'wrong' || m === 'missing'))) { once.add(w); x.d.push(t - e[w]); }
    x.n++;
  }
  const f = v => (Number.isNaN(v) ? '—' : v.toFixed(1) + ' s');
  return ['| case | clips | marks timed | half within | 9 of 10 within | the slowest |', '|---|---|---|---|---|---|',
    ...[...g].map(([c, x]) => `| ${c} | ${x.n} | ${x.d.length} | ${f(q(x.d, 0.5))} | ${f(q(x.d, 0.9))} | ${f(q(x.d, 1))} |`)].join('\n');
}

/** What the passes cost: of the rows of stream-check.mjs, by case. → a table, or '' when nothing was heard in passes. */
export function busyTable(rows) {
  const g = new Map();
  for (const r of rows) if (r.sound) { const x = g.get(r.case) || { secs: 0, sound: 0, took: 0, busy: 0, done: 0 }; g.set(r.case, x); for (const k in x) x[k] += r[k]; }
  if (!g.size) return '';
  return ['| case | sound heard per second of recitation | measured: work per second of sound | busy, from the start until the last pass is done |', '|---|---|---|---|',
    ...[...g].map(([c, x]) => `| ${c} | ${(x.sound / x.secs).toFixed(1)} s | ${(x.took / x.sound).toFixed(2)} s | ${Math.round(100 * x.busy / x.done)} % |`)].join('\n');
}

const NAME = { o: 'right', n: 'near', w: 'wrong', m: 'missing', u: 'unheard' };
/**
 * The marks of the page's Whisper as they are shown: show(marks (o n w m u), the second opinion per word, the moment).
 * th: as recite.js lets a word off that the known text finds likely enough. → shown: [[word, mark, when]], a mark once until it changes
 */
export function appearing(th) {
  const shown = [], last = [];
  return { shown, show: (marks, known, now) => [...marks].forEach((m, i) => { const v = NAME[(m === 'w' || m === 'm') && known?.[i]?.[1] >= th ? 'n' : m]; if (last[i] !== v) { last[i] = v; shown.push([i, v, now]); } }) };
}

const mistake = m => m === 'wrong' || m === 'missing';

/** Clips of one reader said one after another: [[clip, the correct clip it was made from], …] → the words and where each ends (s). */
export function chain(list) {
  const c = { words: [], ends: [], verses: [], secs: 0 };
  for (const [x, ok] of list) {
    const e = ends(x, ok), from = c.words.length; if (!e) throw new Error(`${x.key}: no word times`);
    c.words.push(...x.expected); c.ends.push(...e.map(t => t + c.secs));
    c.verses.push({ key: x.key, case: x.case, from, to: c.words.length, start: c.secs, bad: x.k == null ? null : from + x.k }); c.secs += x.secs;
  }
  return c;
}

/**
 * marks: [[word, mark, when it appeared]] of a chain, in the order they appeared; the first mark of a word counts.
 * → the delays (s) of the words said right, of the changed words when marked as mistakes, and of whole verses (from the end
 * of the last word to the last mark). The last word, and the last verse, are settled by the end of the sound: not counted.
 */
export function timed(c, marks) {
  const at = new Map(), r = { right: [], bad: [], verses: [], alarms: 0, caught: 0, changed: 0, unmarked: 0 }, last = c.words.length - 1;
  for (const [w, m, t] of marks) if (!at.has(w)) at.set(w, [m, t]);
  for (const v of c.verses) {
    let end = 0; r.changed += v.bad != null;
    for (let w = v.from; w < v.to; w++) {
      const x = at.get(w); if (!x) { r.unmarked++; end = NaN; continue; }
      const [m, t] = x, d = t - c.ends[w]; end = Math.max(end, t);
      if (w === v.bad) { if (mistake(m)) { r.caught++; if (w !== last) r.bad.push(d); } } else if (mistake(m)) r.alarms++; else if (w !== last) r.right.push(d);
    }
    if (!Number.isNaN(end) && v.to - 1 !== last) r.verses.push(end - c.ends[v.to - 1]);
  }
  return r;
}

/**
 * The pair (tools/asr/agree.mjs: a word is a mistake only when both mark it) as it would show: a word the first judge hears
 * right is marked at once; a mistake waits until the second has judged the word («unheard» is no judgement).
 */
export function pair(first, second) {
  return first.flatMap(([w, m, t]) => {
    if (!mistake(m)) return [[w, m, t]];
    const s = second.filter(x => x[0] === w && x[1] !== 'unheard'), had = s.filter(x => x[2] <= t).at(-1), x = had || s.find(y => y[2] > t);
    return x ? [[w, mistake(x[1]) ? m : 'right', Math.max(t, x[2])]] : [];
  });
}

/** passes: [{ from, to: the sound heard; start, end: when }]; secs: the recitation; other: when a second model was at work. */
export function work(passes, secs, other = []) {
  const took = p => p.reduce((a, x) => a + x.end - x.start, 0), per = p => (p.length ? took(p) / p.reduce((a, x) => a + x.to - x.from, 0) : null);
  const beside = x => other.reduce((a, [s, e]) => a + Math.max(0, Math.min(e, x.end) - Math.max(s, x.start)), 0) > (x.end - x.start) / 2;
  const minutes = []; for (const x of passes) (minutes[Math.floor(x.start / 60)] ||= []).push(x);
  return { passes: passes.length, perSecond: per(passes), busy: took(passes) / secs, alone: per(passes.filter(x => !beside(x))), beside: per(passes.filter(beside)), minutes: [...minutes].map(x => per(x || [])) };
}
