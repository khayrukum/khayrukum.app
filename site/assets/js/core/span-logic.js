// Pure span arithmetic over the Quran; a verse is [sura, aya].
export const KINDS = ['rub', 'page', 'sura', 'juz'];

const cache = new WeakMap();

function tables(meta) {
  let t = cache.get(meta);
  if (t) return t;
  const cum = [];
  let total = 0;
  for (const s of meta.suras) { cum.push(total); total += s.ayas; }
  t = { cum, total, starts: {} };
  cache.set(meta, t);
  return t;
}

/** 0-based position of a verse in the whole Quran. */
export function ord(meta, s, a) {
  return tables(meta).cum[s - 1] + a - 1;
}

// Index of the last entry <= x in a sorted array (-1 if none).
function floor(arr, x) {
  let lo = 0, hi = arr.length - 1, r = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (arr[m] <= x) { r = m; lo = m + 1; } else hi = m - 1;
  }
  return r;
}

/** The verse at a position. */
export function at(meta, i) {
  const k = floor(tables(meta).cum, i);
  return [k + 1, i - tables(meta).cum[k] + 1];
}

// Sorted start positions of every unit of a kind (null for unknown kinds).
function starts(meta, kind) {
  const t = tables(meta);
  if (t.starts[kind]) return t.starts[kind];
  let r = null;
  if (kind === 'rub') r = meta.rubs.map((x) => ord(meta, x.sura, x.aya));
  else if (kind === 'page') r = meta.pages.map(([s, a]) => ord(meta, s, a));
  else if (kind === 'sura') r = t.cum;
  else if (kind === 'juz') r = starts(meta, 'rub').filter((_, i) => i % 8 === 0);
  if (r) t.starts[kind] = r;
  return r;
}

/** How many units of a kind exist (0 for an unknown kind). */
export function count(meta, kind) {
  const st = starts(meta, kind);
  return st ? st.length : 0;
}

/** Unit n (1-based) -> { kind, n, from, to }, or null. */
export function unit(meta, kind, n) {
  const st = starts(meta, kind);
  if (!st || !Number.isInteger(n) || n < 1 || n > st.length) return null;
  const end = n < st.length ? st[n] - 1 : tables(meta).total - 1;
  return { kind, n, from: at(meta, st[n - 1]), to: at(meta, end) };
}

/** Units a...b of one kind (either order) -> { from, to }. */
export function span(meta, kind, a, b) {
  const lo = unit(meta, kind, Math.min(a, b));
  const hi = unit(meta, kind, Math.max(a, b));
  return lo && hi ? { from: lo.from, to: hi.to } : null;
}

/** All verses from..to inclusive, in order; empty if from is after to. */
export function verses(meta, from, to) {
  const out = [];
  const end = ord(meta, to[0], to[1]);
  for (let i = ord(meta, from[0], from[1]); i <= end; i++) out.push(at(meta, i));
  return out;
}

/** Number n of the unit of a kind that holds the verse. */
export function unitOf(meta, kind, s, a) {
  const st = starts(meta, kind);
  return st ? floor(st, ord(meta, s, a)) + 1 : 0;
}

/** Suras touched by a span, in order. */
export function surasOf(meta, from, to) {
  const out = [];
  for (let s = from[0]; s <= to[0]; s++) out.push(s);
  return out;
}
