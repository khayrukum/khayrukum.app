// «الترديد» (RNG-40, owner 2026-12-12): the recitation stops where the reciter stopped, the reader repeats what was just
// heard, and it goes on. Pure functions (tests/unit/echo.test.mjs).
//
// Where the reciter stopped: every phrase cue inside a verse (the pauses found in his recitation, STG-12) and every
// verse end. When his silences were measured (tools/audio/pauses.py) the stop is put just after the last sound before
// the pause; otherwise just before the next phrase starts (a cue is the phrase's first sound).

const EARLY = 0.3; // before a cue, with no measured silence: inside the pause that precedes it
const AFTER = 0.12; // after the start of a measured silence: the last letter is not cut

/** The silence that ends at a phrase's first sound `t`, if one was measured. */
export function silenceBefore(pauses, t) {
  if (!pauses?.length) return null;
  let lo = 0, hi = pauses.length - 1, best = null;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (pauses[m][1] <= t + 0.15) { best = m; lo = m + 1; } else hi = m - 1; }
  if (best == null) return null;
  const [s, e] = pauses[best];
  return e >= t - 0.35 && e - s >= 0.2 ? pauses[best] : null;
}
const stopBefore = (pauses, t, floor) => {
  const p = silenceBefore(pauses, t);
  return Math.max(floor, p ? Math.min(p[0] + AFTER, t - 0.05) : t - EARLY);
};

/**
 * The stops of one clip ({ start, end, entries: [{ key, s }], part: { cues: Map(key → [[t, word]]) } }), in time order,
 * as [{ at, from }]: stop at `at`, the reader repeats what was heard from `from`. The clip's own end is not here
 * (audio.js holds there: the next clip may be another file).
 */
export function stopsOf(clip, pauses = null) {
  const out = []; let from = clip.start;
  const add = (t, why) => {
    if (from + 0.6 > t - 0.05) return; // too close to the last stop: a stop there would cut into the phrase
    const at = stopBefore(pauses, t, from + 0.6);
    if (at > from + 0.5 && at < clip.end - 0.4) { out.push({ at, from, why }); from = at; }
  };
  clip.entries.forEach((e, k) => {
    if (k > 0) add(e.s, 'verse');
    for (const [t, w] of clip.part?.cues?.get(e.key) || []) if (w > 1 && t > e.s + 0.4) add(t, 'pause');
  });
  return out;
}

/** The next stop after time t (strictly: a stop just left is not taken again). */
export function nextStop(stops, t) {
  for (const x of stops) if (x.at > t + 0.08) return x;
  return null;
}

/** How long the reader is given (s of real time): the stretch at the speed heard, × factor, at least 1.5 s. */
export const waitFor = (from, at, rate = 1, factor = 1) => Math.max(1.5, ((at - from) / (rate || 1)) * factor);

/**
 * The reader's turn heard by its loudness (no model): «spoke, then was silent» → done.
 * feed(level 0…1, ms since the last call) → 'wait' | 'speaking' | 'done'. The floor is what the microphone hears in
 * the first moment of the turn (the room); speech is three times that, at least `min`.
 */
export function turn({ settle = 300, speakMs = 150, quietMs = 800, min = 0.012 } = {}) {
  let t = 0, floor = 1, th = min, state = 'wait', loud = 0, quiet = 0, spoken = 0;
  return {
    get state() { return state; },
    feed(level, dt) {
      t += dt;
      if (t <= settle) { floor = Math.min(floor, level); th = Math.max(min, floor * 3); return state; }
      if (state === 'done') return state;
      if (level >= th) { loud += dt; quiet = 0; if (loud >= speakMs) { state = 'speaking'; spoken += dt; } }
      else { loud = 0; if (state === 'speaking') { quiet += dt; if (quiet >= quietMs && spoken >= 300) state = 'done'; } }
      return state;
    },
  };
}
