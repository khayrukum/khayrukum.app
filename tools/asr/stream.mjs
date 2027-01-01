// REC-26: a recitation followed word by word with a model that hears a whole stretch at once (khatma, a CTC model): it is
// asked again and again about the sound so far, and a word is marked once what follows it has settled it.
// Pure: no model, no audio file, no DOM (tools/asr/stream-check.mjs runs it; the page could).
import { compare, skeleton } from '../../site/assets/js/core/recite-check.js';
import { CUT } from '../../site/assets/js/rec/live.js';

// seconds. hop: the least time between two passes; window: a longer stretch is cut at a word already marked, `back`
// marked words before the first one that is not; quiet: silence after the last word heard that settles it too;
// confirm: passes in a row that must find the same mistake before it is marked; in a row: of the passes that judged that word
//   (one that did not reach it does not count, for or against). The last pass, when the recitation has ended, marks at once. A word heard right is marked at once,
//   unless there is a doubt about it: an earlier pass heard words beyond its place that did not fit without it. The
//   model knows the text, and in one pass of many it may write a word that was not said.
// start: 1 with a microphone: no mistake is marked before a word of the text has been heard right, as khatma writes a short
//   word for silence and for noise too (REC-29). 0 on clips, which begin with the recitation.
export const LIVE = { hop: 1, window: 8, back: 2, quiet: 0.6, confirm: 2, start: 0 };

/** Which heard word (its number) each compared word was heard as; -1 when it was not heard. */
export function places(cmp, heard) {
  const H = heard.map(skeleton); let j = 0, last = -1, lastText = null;
  return cmp.map(w => {
    if (!w.heard) return -1;
    if (w.heard === lastText && last >= 0 && !w.heard.includes(' ') && H[j] !== w.heard) return last; // two expected words heard as one
    const first = w.heard.split(' ')[0]; let k = j; while (k < H.length && H[k] !== first) k++;
    if (k === H.length) return -1;
    last = k; lastText = w.heard; j = k + w.heard.split(' ').length; return k;
  });
}

/**
 * words: the expected words. → { pass({ heard, times, end }, from, now, over) → [[word, mark, now]] the words settled
 * by this pass; from: where the next pass should start hearing (s); marks }
 * heard / times: the words heard and the second each starts at, counted from `from`; end: when the last sound ended;
 * now: the second of the recitation heard up to; over: the recitation has ended.
 */
export function follower(words, opt = {}) {
  const o = { ...LIVE, ...opt }, marks = words.map(() => null), seen = words.map(() => [null, 0]), doubt = new Set();
  let base = 0, from = 0;
  const next = () => { const i = marks.indexOf(null); return i < 0 ? words.length : i; };
  return {
    marks,
    get from() { return from; },
    /** Nothing was said before t: hear from there. Only before the first pass. */
    skip(t) { from = Math.max(from, t); },
    pass({ heard, times, end }, now, over = false) {
      const keep = heard.split(/\s+/).filter(Boolean).map((w, i) => [w, times[i]]).filter(([w]) => skeleton(w));
      // the last word heard may be half said: it is left out until a word follows it, or silence (else the comparison
      // glues the half to the word before it)
      if (!over && now - (from + end) < o.quiet) keep.pop();
      const H = keep.map(x => x[0]), rest = words.slice(base), out = [];
      if (!H.length && !over) return out;
      const c = compare(rest, H.join(' '), !over), at = places(c.words, H), upto = over ? rest.length : c.done, good = m => m === 'ok' || m === 'near';
      if (o.start && !over && !marks.some(Boolean) && !c.words.slice(0, upto).some(w => good(w.state))) return out;
      for (let i = next() - base; i < upto; i++) {
        const g = base + i, m = c.words[i].state; if (marks[g]) continue;
        const fine = good(m), kind = fine ? 'good' : 'bad', s = seen[g];
        seen[g] = [kind, s[0] === kind ? s[1] + 1 : 1];
        if (!fine) doubt.add(g);
        if (!over && (!fine || doubt.has(g)) && seen[g][1] < o.confirm) break; // the words after it wait: they are judged by their order
        marks[g] = m === 'ok' ? 'right' : m; out.push([g, marks[g], now]);
      }
      // words heard past the last one that fits: was the next word left out?
      const used = Math.max(-1, ...at.slice(0, c.done)); if (used >= 0 && used < H.length - 1 && base + c.done < words.length) doubt.add(base + c.done);
      // the sound of words long marked is not heard again
      const first = next();
      if (now - from > o.window && first - o.back > base) {
        for (let b = first - o.back; b > base; b--) { const k = at[b - base]; if (k >= 0 && good(c.words[b - base].state)) { from += keep[k][1]; base = b; break; } }
      }
      return out;
    }
  };
}

/**
 * The recitation played against a clock: a pass begins when the last one is done and `hop` has gone by, hears the sound
 * from `f.from` to that moment, and its marks appear when it is done. cost(seconds heard) → seconds it takes.
 * hear(a, b) → { heard, times, end } of the sound between two moments. → { marks: [[word, mark, when it appears]], passes,
 * busy: the time the passes take, done: when the last one is }
 */
export async function play(f, secs, hear, cost, hop = LIVE.hop) {
  const out = []; let t = hop, free = 0, passes = 0, busy = 0;
  for (;;) {
    const now = Math.min(t, secs), over = now >= secs, from = f.from, r = await hear(from, now), c = cost(now - from);
    free = Math.max(now, free) + c; passes++; busy += c; // the last pass too waits for the one before it
    for (const [w, m] of f.pass(r, now, over)) out.push([w, m, free]);
    if (over) return { marks: out, passes, busy, done: free };
    t = Math.max(t + hop, free);
  }
}

/**
 * REC-29: the same, live: the clock is the real one and the sound is still coming. now() → the second of the recitation;
 * until(t) → when it is t, or the recitation has ended; secs() → its length, Infinity while it goes on; hear as in `play`.
 * onMarks([[word, mark, …]], the moment they are known); voice, with a microphone: the second a voice was first heard, or null:
 * nothing is heard before it, and of the silence up to it only the end (CUT.keep); when none was found, the whole at the end.
 * → the passes: [{ from, to, start, end }]
 */
export async function follow(f, { now, until, secs, hear, hop = LIVE.hop, onMarks, voice = () => 0 }) {
  const passes = []; let t = hop;
  for (;;) {
    await until(Math.min(t, secs()));
    const start = now(), to = Math.min(start, secs()), over = to >= secs(), v = voice();
    if (v === null && !over) { t = start + hop; continue; }
    if (!passes.length) f.skip((v ?? 0) - CUT.keep);
    const from = f.from, r = await hear(from, to), end = now();
    passes.push({ from, to, start, end });
    const m = f.pass(r, to, over); if (m.length) onMarks?.(m, end);
    if (over) return passes;
    t = Math.max(t + hop, end);
  }
}

/** REC-29: when a voice is first heard: `VOICE` seconds in a row above the page's level (CUT), so that a click is none. Blocks as they come. */
export function listener(rate, VOICE = 0.25) {
  let n = 0, peak = 0, since = null, at = null;
  return {
    at: () => at,
    push(x) {
      let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
      const r = Math.sqrt(s / (x.length || 1)), t = n / rate; peak = Math.max(peak, r); n += x.length;
      if (r < Math.max(CUT.floor, CUT.rel * peak)) since = null; else { since ??= t; if (at === null && n / rate - since >= VOICE) at = since; }
    }
  };
}
