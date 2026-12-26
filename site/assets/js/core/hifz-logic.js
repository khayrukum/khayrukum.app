// «خطة الحفظ» (PLN-01…24): the three tracks — new («الجديد»), near («القريب»), far («البعيد») — and the memory model
// behind them. Pure: no DOM, no store; the day is a number (days since 1970 in local time). docs/MEMORIZATION-PLAN.md.
//
// A plan: { v:1, created, lastSeen, set:{preset,min,nw,sday,partner,anchor}, pages:{[page]:P}, next, cur, curSteps,
//   gmis:[{id,text,done}], day:{d,g,prev,k,away,mor,extra}, log:[{p,d,g,w,src}], ov:[{d,p}], at }
// A page P: { t:'new'|'near'|'far', S (stability, days), D (difficulty 1…10), last (day), learned (day), n (clean
//   recalls), ext (checked once by a partner or the voice), C (longest gap, days), fc (clean far reviews in a row),
//   hist (last grades), mis:[{id,text,done,ok}], prov (strength still the reader's own estimate), rep (repair days) }

import { today, K, R, I, Rnow, rollDay, nearNext, farDue, gate, plan } from './hifz-plan.js';
export { today, K, R, I, Rnow, rollDay, nearNext, farDue, gate, plan };

/** 0 = Saturday … 6 = Friday */
export const weekday = (d = new Date()) => (d.getDay() + 1) % 7;

export const PRESETS = { light: { min: 20, nw: 1 }, normal: { min: 40, nw: 2 }, intense: { min: 75, nw: 5 }, review: { min: 20, nw: 0 } };
// PLN-08: how much a grade counts. The partner and the voice check count fully; the reader's own grade counts half and
// alone never moves a page to «البعيد» (owner 2026-12-05).
export const WEIGHT = { self: 0.5, partner: 1, voice: 1 };
const S0 = { strong: 30, mid: 10, weak: 3 }, D0 = { strong: 4, mid: 5.5, weak: 7 };

export const openMist = pg => (pg.mis || []).some(m => !m.done);
export const strength = (pg, T) => { const r = Rnow(pg, T); return r >= 0.95 ? 'strong' : r >= 0.85 ? 'mid' : 'weak'; };

/** One grade into a page's strength (PLN-07). */
export function apply(pg, g, w, T) {
  const t = pg.last == null ? 0 : Math.max(0, T - pg.last), r = pg.last == null ? 0.9 : R(t, pg.S);
  const D = Math.min(10, pg.D + (openMist(pg) ? 0.5 : 0));
  if (g === 'bad') pg.S = Math.max(0.5, Math.min(pg.S, K.f * Math.pow(D, -0.1) * (Math.pow(pg.S + 1, 0.3) - 1) * Math.exp(1.5 * (1 - r))));
  else { const m = g === 'ok' ? 1 : 0.25; const Sp = pg.S * (1 + K.a * (11 - D) * Math.pow(pg.S, -K.b) * (Math.exp(K.c * (1 - r)) - 1) * m); pg.S += w * (Sp - pg.S); }
  if (w < 1 && !pg.ext) pg.S = Math.min(pg.S, 45);
  pg.D = Math.max(1, Math.min(10, pg.D + { ok: -0.2, mid: 0.3, bad: 1 }[g]));
  pg.last = T;
}

const farPage = (str, last) => ({ t: 'far', S: S0[str], D: D0[str], last, n: 0, ext: false, C: str === 'strong' ? 30 : 14, fc: 0, hist: [], mis: [], prov: true });

/** The pages of the mushaf from meta.json: [{ p, from:[s,a], to:[s,a], juz }] (index p-1). */
export function pageTable(meta) {
  const ay = s => meta.suras[s - 1].ayas; const P = meta.pages, N = P.length;
  const prev = ([s, a]) => (a > 1 ? [s, a - 1] : [s - 1, ay(s - 1)]);
  const cmp = (x, y) => x[0] - y[0] || x[1] - y[1];
  const rubStarts = meta.rubs.map(r => [r.sura, r.aya]);
  return P.map((from, i) => {
    const to = i + 1 < N ? prev(P[i + 1]) : [114, 6];
    let rub = 0; for (let k = 0; k < rubStarts.length; k++) if (cmp(rubStarts[k], from) <= 0) rub = k + 1;
    return { p: i + 1, from, to, rub, juz: Math.max(1, Math.ceil(rub / 8)) };
  });
}
export const suraPages = (tbl, s) => tbl.filter(x => x.from[0] <= s && x.to[0] >= s).map(x => x.p);
export const juzPages = (tbl, j) => tbl.filter(x => x.juz === j).map(x => x.p);

/** PLN-03: the old «خطة تثبيت البقرة» (plan:baqarah) as a draft set-up — the reader confirms it; the old plan is kept. */
export function migrateDraft(old, tbl) {
  if (!old || !Array.isArray(old.done)) return null;
  const hist = old.history || [], groups = [];
  for (let pr = 1; pr <= 10; pr++) {
    const pages = tbl.filter(x => (x.rub === 2 * pr - 1 || x.rub === 2 * pr) && x.from[0] <= 2 && x.to[0] >= 2).map(x => x.p);
    const h = hist.filter(x => x.pair === pr), clean = h.length && h[h.length - 1].clean === true;
    groups.push({ pair: pr, pages, str: old.done.includes(pr) && clean ? 'strong' : 'mid' });
  }
  const mist = (old.mistakes || []).filter(m => m && !m.deleted).map(m => (typeof m === 'string' ? m : m.text)).filter(Boolean);
  return { groups, mist };
}

/** PLN-02: a new plan from the set-up. The first review of every page is spread over its cycle in mushaf order. */
export function start(st, T) {
  const pages = {}; const all = [];
  for (const g of st.groups) for (const p of g.pages) if (!pages[p]) { pages[p] = farPage(g.str, null); all.push(p); }
  all.sort((a, b) => a - b);
  all.forEach((p, i) => { const C = pages[p].C; pages[p].last = T - C + Math.floor((i * C) / Math.max(1, all.length)); });
  const mx = all.length ? all[all.length - 1] : 0;
  return {
    v: 1, created: T, lastSeen: T,
    set: { preset: st.preset, min: +st.min, nw: +st.nw, sday: +st.sday, partner: !!st.partner, anchor: st.anchor },
    pages, next: st.next || Math.min(604, mx + 1) || 1, cur: null, curSteps: {},
    gmis: (st.mist || []).map((text, i) => ({ id: 'o' + i, text, done: false })),
    day: { d: T, g: {}, prev: {}, k: {}, away: 0, mor: [], extra: 0 }, log: [], ov: []
  };
}

/** Pages added to a running plan (PLN-04). */
export function addPages(s, pages, str, T) { for (const p of pages) if (!s.pages[p]) s.pages[p] = farPage(str, T - 7); }

/** Today's items in order, for the ring and «التالي». */
export function items(s, pl) {
  const a = [...pl.morning.map(p => ['morning', p]), ...pl.near.map(p => ['near', p])];
  if (s.cur) a.push(['new', s.cur]);
  return a.concat(pl.far.map(p => ['far', p]));
}
export const isDone = (s, [k, p]) => (k === 'new' ? !!(s.curSteps?.s4 && s.curSteps?.s5) : s.day.g[p] != null);

/** PLN-07/09: a grade of a page today. The first grade of the day counts; tapping it again clears it; another grade
 * replaces it. `sec` is the list it was given in (it stays there for the day). → false when nothing changed. */
export function grade(s, p, g, src, sec, T) {
  const pg0 = s.pages[p]; if (!pg0) return false;
  if (s.day.g[p] === g && src !== 'voice') {
    if (s.day.prev[p]) s.pages[p] = s.day.prev[p];
    delete s.day.g[p]; delete s.day.prev[p]; delete s.day.k[p]; s.log = s.log.filter(e => !(e.p === p && e.d === T)); return true;
  }
  if (s.day.prev[p]) s.pages[p] = structuredClone(s.day.prev[p]); else s.day.prev[p] = structuredClone(pg0);
  const q = s.pages[p], w = WEIGHT[src] ?? WEIGHT.self;
  apply(q, g, w, T); q.prov = false;
  q.hist = (q.hist || []).concat(g).slice(-12); q.n = (q.n || 0) + (g === 'ok' ? 1 : 0); if (w >= 1 && g === 'ok') q.ext = true;
  for (const m of q.mis || []) if (!m.done && g === 'ok') { m.ok = (m.ok || 0) + 1; if (m.ok >= 3) m.done = true; }
  if (q.t === 'new' && q.learned < T) { if (g !== 'bad') q.t = 'near'; }
  else if (q.t === 'near') {
    if (q.rep?.length) { if (g === 'bad') q.rep = [T + 1, T + 2, T + 3, T + 5, T + 9, T + 16]; else q.rep.shift(); }
    else if (g === 'bad' && T - q.learned > 7) q.rep = [T + 1, T + 2, T + 3];
    const h = q.hist.slice(-3);
    if (q.repair && !q.rep?.length && h.slice(-2).every(x => x === 'ok')) { q.t = 'far'; q.repair = false; q.fc = 0; }
    else if (T - q.learned >= 30 && q.n >= 8 && h.length === 3 && h.every(x => x === 'ok') && q.S >= 21 && q.ext && !q.rep?.length) { q.t = 'far'; q.C = 30; q.fc = 0; }
  } else if (q.t === 'far') {
    const h = q.hist.slice(-2);
    if (g === 'bad' && (w >= 1 || (h.length === 2 && h.every(x => x === 'bad')))) { q.t = 'near'; q.repair = true; q.rep = [T + 1, T + 2, T + 3, T + 5, T + 9, T + 16]; q.learned ??= T - 31; }
    if (g === 'ok') { q.fc = (q.fc || 0) + 1; if (q.fc >= 2) q.C = 30; } else q.fc = 0;
  }
  s.day.g[p] = g; s.day.k[p] = sec || 'other';
  s.log = s.log.filter(e => !(e.p === p && e.d === T)); s.log.push({ p, d: T, g, w, src: src || 'self' });
  if (s.log.length > 3000) s.log = s.log.slice(-3000);
  return true;
}

/** PLN-12: the next new page: after the last one, else — the end of the mushaf reached (Juz' Amma) — juz' by juz' upward. */
export function nextNew(s, tbl) {
  let p = s.next; while (p <= tbl.length && s.pages[p]) p++;
  if (p <= tbl.length) return p;
  for (let j = 30; j >= 1; j--) { const q = juzPages(tbl, j).find(x => !s.pages[x]); if (q) return q; }
  return null;
}
export function startNew(s, p, T, override) {
  s.pages[p] = { t: 'new', S: 1, D: 5, last: null, learned: T, n: 0, ext: false, C: 14, fc: 0, hist: [], mis: [] };
  s.cur = p; s.curSteps = {}; s.next = p + 1; if (override) s.ov.push({ d: T, p });
}
export function cancelNew(s) {
  const p = s.cur; if (!p) return; const pg = s.pages[p];
  if (pg?.t === 'new' && !pg.hist.length) delete s.pages[p];
  s.next = Math.min(s.next, p); s.cur = null; s.curSteps = {};
}

/** PLN-13: the weekly session: this week's new pages as one run with the two before, the weakest far pages, three starts. */
export function session(s, T) {
  const ks = Object.keys(s.pages).map(Number).sort((a, b) => a - b); const P = p => s.pages[p];
  const wk = ks.filter(p => P(p).learned != null && T - P(p).learned < 7 && P(p).learned < T && !P(p).repair);
  const run = wk.length ? [...new Set([wk[0] - 2, wk[0] - 1, ...wk].filter(p => p > 0 && s.pages[p]))] : [];
  const weak = ks.filter(p => P(p).t === 'far' && !run.includes(p)).sort((a, b) => Rnow(P(a), T) - Rnow(P(b), T));
  const far = weak.slice(0, 10).sort((a, b) => a - b);
  const pool = weak.slice(0, 20); const starts = [];
  for (let i = 0; i < Math.min(3, pool.length); i++) { const q = pool[(T * 7 + i * 11) % pool.length]; if (!starts.includes(q)) starts.push(q); }
  return { run, far, starts };
}

/** Pages memorized (not «new») and the mean recall now. */
export function summary(s, T) {
  const mem = Object.values(s.pages).filter(x => x.t !== 'new');
  return { pages: mem.length, strength: mem.length ? mem.reduce((a, x) => a + Rnow(x, T), 0) / mem.length : 0 };
}
