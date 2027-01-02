// The part of «خطة الحفظ» that only reads a plan: the day number, the memory curve, a new day and today's lists
// (PLN-05/06/10/11). Split from core/hifz-logic.js (which re-exports all of it) so that a page that only shows today's
// pages — «اختبار أي مدى» (QZ-15) — does not load the whole plan (NFR-PERF-03, 2026-12-23).

export const today = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);

// PROVISIONAL constants (§3.6 of the design): to be fitted on the readers' own grades after some weeks
export const K = { a: 5.2, b: 0.14, c: 1.05, f: 2.0, target: 0.95 };
/** Recall probability after t days at stability S (the FSRS power curve). */
export const R = (t, S) => Math.pow(1 + (19 / 81) * t / S, -0.5);
/** Days until recall falls to r. */
export const I = (S, r) => S * (81 / 19) * (Math.pow(r, -2) - 1);
export const Rnow = (pg, T) => (pg.last == null ? 0.9 : R(Math.max(0, T - pg.last), pg.S));

/** PLN-10: a new day — how long the reader was away, yesterday's new page goes to the morning recall. */
export function rollDay(s, T) {
  if (s.day?.d === T) { s.day.k ||= {}; s.day.mor ||= []; return false; }
  const away = T - (s.lastSeen ?? T); s.lastSeen = T;
  if (s.cur && s.pages[s.cur] && s.pages[s.cur].learned < T) { s.cur = null; s.curSteps = {}; }
  s.day = { d: T, g: {}, prev: {}, k: {}, away, mor: Object.keys(s.pages).map(Number).filter(p => s.pages[p].t === 'new' && s.pages[p].learned < T), extra: 0 };
  return true;
}

export function nearNext(pg) {
  if (pg.rep?.length) return pg.rep[0];
  if (pg.last == null) return -Infinity;
  if (pg.learned != null && pg.last - pg.learned < 7) return pg.last + 1;
  return pg.last + Math.max(1, Math.min(7, Math.round(I(pg.S, K.target))));
}
function nearDue(s, p, T) {
  if (s.day.g[p] != null) return s.day.k[p] === 'near';
  if (s.day.mor.includes(p)) return false;
  const pg = s.pages[p]; if (pg.t !== 'near' || pg.last === T) return false;
  return T >= nearNext(pg);
}
export function farDue(s, p, T) {
  if (s.day.g[p] != null) return s.day.k[p] === 'far';
  const pg = s.pages[p]; if (pg.t !== 'far') return false;
  const t = T - pg.last; return pg.prov ? t >= pg.C : t >= Math.max(1, Math.min(pg.C, Math.round(I(pg.S, K.target))));
}

/** PLN-11: the gate on new pages. → { state: open|full|finish|hold|none, why: away|morning|weak|finish|'', weekNew } */
export function gate(s, T) {
  const ks = Object.keys(s.pages).map(Number); const P = p => s.pages[p];
  const near = ks.filter(p => P(p).t === 'near');
  const nearClean = near.length ? near.filter(p => { const h = P(p).hist; return h.length && h[h.length - 1] !== 'bad'; }).length / near.length : 1;
  const overdue = near.some(p => T - nearNext(P(p)) > 1);
  const due = ks.filter(p => s.day.g[p] == null && farDue(s, p, T)).length;
  const farPerDay = Math.max(2, Math.floor((s.set.min * 0.45) / 2));
  const morningFail = ks.some(p => { const pg = P(p); return pg.t === 'new' && pg.learned < T && pg.hist.length && pg.hist[pg.hist.length - 1] === 'bad'; });
  const away = s.day.away || 0;
  const weekNew = ks.filter(p => P(p).learned != null && T - P(p).learned < 7 && !P(p).repair).length;
  if (s.set.nw === 0) return { state: 'none', why: '', weekNew };
  if (away >= 3) return { state: 'hold', why: 'away', away, weekNew };
  if (morningFail) return { state: 'hold', why: 'morning', weekNew };
  if (nearClean < 0.6 || due > farPerDay * 3) return { state: 'hold', why: 'weak', weekNew };
  if (nearClean < 0.8 || overdue || due > farPerDay) return { state: 'finish', why: 'finish', weekNew };
  if (weekNew >= s.set.nw) return { state: 'full', why: '', weekNew };
  return { state: 'open', why: '', weekNew };
}

/** PLN-05/06: today's lists. Far review goes in consecutive runs, most fragile first within the day's budget. */
export function plan(s, T) {
  const ks = Object.keys(s.pages).map(Number).sort((a, b) => a - b); const P = p => s.pages[p];
  const near = ks.filter(p => nearDue(s, p, T));
  const morning = s.day.mor.filter(p => s.pages[p] && (s.day.g[p] == null || s.day.k[p] === 'morning'));
  const learnedToday = ks.filter(p => P(p).t === 'new' && P(p).learned === T);
  const g = gate(s, T), st = s.set;
  const nearMin = (near.length + morning.length) * 3;
  const newMin = g.state === 'open' && st.nw > 0 ? Math.round(st.min * (st.preset === 'intense' ? 0.43 : 0.33)) : 0;
  const budget = Math.max(2, Math.floor((st.min - nearMin - newMin) / 2)) + (s.day.extra || 0);
  const due = ks.filter(p => farDue(s, p, T));
  const graded = due.filter(p => s.day.g[p] != null);
  const rest = due.filter(p => s.day.g[p] == null).sort((a, b) => Rnow(P(a), T) - Rnow(P(b), T));
  const take = new Set(graded.concat(rest.slice(0, Math.max(0, budget - graded.length))));
  for (const p of [...take]) if (take.has(p + 2) && !take.has(p + 1) && P(p + 1)?.t === 'far' && s.day.g[p + 1] == null) take.add(p + 1);
  const far = [...take].sort((a, b) => a - b);
  const runs = []; for (const p of far) { const r = runs[runs.length - 1]; if (r && r[r.length - 1] === p - 1) r.push(p); else runs.push([p]); }
  return { near, morning, learnedToday, far, runs, backlog: due.length - far.length, gate: g };
}

