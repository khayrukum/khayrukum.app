// Pure random-exam logic (RND-05, RND-06). Unit-tested.
import { parseRef, baytRef } from './refs.js';
import { shuffle, numberChoices } from './choices.js';
export { shuffle, numberChoices };

const refsOf = q => {
  const out = [];
  for (const a of q.answer || []) { if (a.ref) out.push(a.ref); if (a.refs) out.push(...a.refs); (a.chain || []).forEach(c => { if (c.ref) out.push(c.ref); if (c.refs) out.push(...c.refs); }); }
  return out;
};
/** True when every answer ref falls inside the selected range of its family. */
export function inRange(q, ranges) {
  const refs = refsOf(q);
  if (!refs.length) return false;
  return refs.every(r => {
    const p = parseRef(r);
    // a poem that has no range of its own in `ranges` is not limited (RND-12 gives each poem its range)
    const [a, b] = (p.kind === 'q' ? ranges.quran2 : ranges[p.poem]) || [1, Infinity];
    const lo = p.kind === 'q' ? p.aya : p.bayt, hi = p.kind === 'q' ? p.ayaTo : p.bayt;
    return lo >= a && hi <= b;
  });
}

/**
 * sources: [{id, kind, poem?, range:[a,b], questions:[gradable-in-random questions]}] — `kind` 'quran' | 'tuhfa' (a
 * poem; `poem` says which, the Tuhfa when absent)
 * ranges: {quran2:[a,b], tuhfa:[a,b], <poem id>:[a,b]}
 * Returns { questions, generated } where generated are up to 6 random-number questions per source (RND-05).
 */
export function buildPool(sources, ranges, rnd = Math.random) {
  const questions = []; const generated = [];
  for (const s of sources) {
    const fam = s.kind === 'tuhfa' ? s.poem || 'tuhfa' : 'quran2';
    const [ra, rb] = ranges[fam] || s.range;
    questions.push(...s.questions.filter(q => q.type !== 'random-number' && inRange(q, ranges)));
    const lo = Math.max(ra, s.range[0]), hi = Math.min(rb, s.range[1]);
    const nums = []; for (let x = lo; x <= hi; x++) nums.push(x);
    for (const type of ['random-number', 'which-number']) {
      if (type === 'which-number' && nums.length < 4) continue; // four choices need four numbers
      shuffle(nums.slice(), rnd).slice(0, 6).forEach(num => generated.push({
        id: `${s.id}/${type}/${num}`, type, src: s.id, kind: s.kind, ...(s.poem ? { poem: s.poem } : {}), number: num,
        answer: [{ ref: s.kind === 'tuhfa' ? baytRef(num, s.poem) : `2:${num}` }]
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
 * Pick n questions with an equal share for every family (`fam(q)`: the Quran, each poem — RND-13), and inside a family an
 * equal share for every source, so that neither the ten exams of Al-Baqarah nor a poem with many questions crowds out the
 * others. A family or a source that runs short gives its unused share to the rest. Without `fam`: one family.
 */
export function pickBalanced(list, n, rnd = Math.random, fam = () => '') {
  const fams = new Map();
  for (const q of shuffle(list.slice(), rnd)) {
    const f = fam(q); if (!fams.has(f)) fams.set(f, new Map());
    const by = fams.get(f); if (!by.has(q.src)) by.set(q.src, []); by.get(q.src).push(q);
  }
  // each family hands out its questions source by source, in turn
  const turns = shuffle([...fams.values()].map(by => { const groups = shuffle([...by.values()], rnd), line = []; while (groups.some(g => g.length)) for (const g of groups) if (g.length) line.push(g.pop()); return line.reverse(); }), rnd);
  const out = [];
  while (out.length < n && turns.some(t => t.length)) for (const t of turns) { if (out.length >= n) break; if (t.length) out.push(t.pop()); }
  return out;
}
