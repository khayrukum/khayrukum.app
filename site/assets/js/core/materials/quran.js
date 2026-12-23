// Material adapter for a Quran recitation made of part files (MAT-02, RNG-01…22, AUD-34/35): ranges by page,
// rub', sura or verse. See ../materials.js for the contract.
import { S } from '../strings.ar.js';
import { SR } from '../strings.range.ar.js';
import { esc, n } from '../fmt.js';
import { loadMeta, loadQuran, loadTafsir, loadWordParts, loadWords } from '../content.js';
import { pageOf } from '../pages.js';
import { href } from '../base.js';
import { tokens, isMarkToken } from '../refs.js';
import * as R from '../range-logic.js';
import * as stage from '../stage.js';

// Uthmani signs a car or lock-screen font may lack: the wasla alif as a plain alif; the small high and low signs
// (U+06D6–U+06ED), the dagger alif and the tatweel dropped. Shown there only; the page keeps the Tanzil text.
const plain = t => t.replace(/\u0671/g, '\u0627').replace(/[\u06D6-\u06ED\u0670\u0640]/g, '');

export async function create(info, col, reciter) {
  const L = SR;
  const meta = await loadMeta(); const idx = R.buildIndex(col);
  const lists = { P: R.coveredUnits(meta, idx, 'P'), Q: R.coveredUnits(meta, idx, 'Q'), S: R.coveredWholeSuras(meta, idx), A: R.coveredSuras(meta, idx) };
  // RNG-17
  for (const u of ['P', 'S']) if (lists[u].length) lists[u] = [...lists[u], ...R.extraUnits(idx, lists[u])];
  if (!lists.A.length) return null;
  const texts = new Map(), views = new Map(), tafs = new Map(), wds = new Map();
  const timed = new Set(await loadWordParts());
  const suraName = s => meta.suras[s - 1].name;
  let sel = null;

  function list() {
    if (sel.unit !== 'A') return lists[sel.unit];
    const su = lists.A.find(x => x.sura === sel.A.sura) || lists.A[0];
    return su.ayas.map(a => ({ n: a.n, run: a.run, from: [su.sura, a.n], to: [su.sura, a.n] }));
  }
  function picked() {
    const l = list(); const cur = sel.unit === 'A' ? [sel.A.from, sel.A.to] : sel[sel.unit];
    const at = v => Math.max(0, l.findIndex(x => x.n === v));
    return { l, a: at(cur[0]), b: at(cur[1]) };
  }
  function setPicked(a, b) { const l = list(); if (sel.unit === 'A') { sel.A.from = l[a].n; sel.A.to = l[b].n; } else sel[sel.unit] = [l[a].n, l[b].n]; }
  const idOf = (x, end) => (x.extra ? x.n : x[end].join(':'));
  const shortOf = (u, x, sura) => (x.extra ? L.extra[x.extra.id] : u === 'P' ? L.page(n(x.n)) : u === 'Q' ? L.rub(n(x.n)) : u === 'S' ? suraName(x.n) : L.verse(suraName(sura), n(x.n)));
  const ends = r => {
    const l = r.u === 'A' ? null : lists[r.u]; const su = r.u === 'A' ? lists.A.find(x => x.sura === r.s) : null;
    return [r.u === 'A' ? su?.ayas.find(x => x.n === r.a) : l?.find(x => x.n === r.a), r.u === 'A' ? su?.ayas.find(x => x.n === r.b) : l?.find(x => x.n === r.b)];
  };

  function view(e) {
    if (views.has(e.key)) return views.get(e.key);
    let v;
    const q = texts.get(e.sura || e.bas);
    // RNG-17: its text is not from the mushaf
    if (e.extra) v = { id: e.key, kind: 'x', label: L.extra[e.id], ctx: info.title, num: '', times: [0] };
    else if (e.pre) v = { id: e.key, kind: 'x', label: L.istiadha, ctx: '', num: '', times: [0] };
    // the text is on its way (local data)
    else if (!q) return { id: e.key + '?', kind: 'x', label: '', ctx: L.optS(suraName(e.sura || e.bas)), num: '', times: [0] };
    else {
      let w = 0; const words = tokens(e.bas ? q.basmala : q.ayat[e.aya - 1]).map(t => (isMarkToken(t) ? { t, w: 0 } : { t, w: ++w }));
      const ph = R.phraseSpans(idx.parts[e.part].cues.get(e.key), w);
      v = e.bas ? { id: e.key, kind: 'q', words, spans: ph.spans, times: ph.times, ctx: L.optS(suraName(e.bas)), num: L.basmala(suraName(e.bas)) }
        : { id: e.key, kind: 'q', sura: e.sura, aya: e.aya, taf: tafs.get(e.sura)?.ayat[e.aya - 1] || '', words, spans: ph.spans, times: ph.times, vnum: `﴿${n(e.aya)}﴾`, ctx: L.optS(suraName(e.sura)), num: `${L.optA(n(e.aya))} – ${L.page(n(pageOf(meta, e.sura, e.aya).page))}` };
    }
    // STG-32: where its sound starts and ends in the part file
    const nx = idx.parts[e.part].entries[e.i + 1]; v.t0 = e.s; v.t1 = nx ? nx.s : idx.parts[e.part].end;
    // STG-34: [time, word, time, word, …] as measured, when this part has been measured
    v.ev = wds.get(e.part)?.[e.key] || null;
    v.part = e.part; v.key = e.key;
    views.set(e.key, v); return v;
  }

  const asked = new Set();
  function optA(a) {
    const su = sel.A.sura, q = texts.get(su);
    if (!q) { if (!asked.has(su)) { asked.add(su); loadQuran(su).then(t => { texts.set(su, t); self.onOpts?.(); }).catch(() => {}); } return L.optA(n(a)); }
    const w = tokens(q.ayat[a - 1] || '').filter(t => !isMarkToken(t));
    return L.optAw(n(a), plain(w.slice(0, 4).join(' ')), w.length > 4);
  }
  const self = {
    id: info.id, title: L.matQuran, album: info.title, artist: reciter?.name || '', credit: L.credits[info.id] || S.credit[reciter?.credit?.replace(/^credit\./, '')] || '', notes: ['quran'],
    words: { prev: L.prev, next: L.next, prevT: L.prevT, nextT: L.nextT },
    init(saved) {
      const su = lists.A[0];
      sel = Object.assign({ unit: lists.P.length ? 'P' : 'A', P: [lists.P[0]?.n, lists.P[0]?.n], Q: [lists.Q[0]?.n, lists.Q[0]?.n], S: [lists.S[0]?.n, lists.S[0]?.n], A: { sura: su.sura, from: su.ayas[0].n, to: su.ayas[su.ayas.length - 1].n } }, saved || {});
      if (!lists[sel.unit]?.length) sel.unit = 'A';
      const { a, b } = picked(); setPicked(...R.linkEnds(list(), a, b, 'to'));
      return sel;
    },
    // RNG-03: only what is covered
    units: () => ['P', 'Q', 'S', 'A'].map(u => ({ id: u, label: L.units[u], disabled: !lists[u].length })),
    get unit() { return sel.unit; },
    setUnit(u) { sel.unit = u; },
    group: () => (sel.unit !== 'A' ? null : { label: L.sura, value: String(sel.A.sura), options: lists.A.map(su => ({ v: String(su.sura), t: su.name })) }),
    setGroup(v) { const su = lists.A.find(x => x.sura === +v); sel.A = { sura: su.sura, from: su.ayas[0].n, to: su.ayas[su.ayas.length - 1].n }; },
    list, picked, setPicked,
    key() { const { l, a, b } = picked(); return `${sel.unit}:${idOf(l[a], 'from')}-${idOf(l[b], 'to')}`; },
    // RNG-04 (owner 2026-12-05: «حاول توضح بداية الآية»): a verse is listed with its opening words once its sura's text is here
    onOpts: null,
    opt: x => (x.extra ? L.extra[x.extra.id] : sel.unit === 'S' ? L.optS(suraName(x.n)) : sel.unit === 'A' ? optA(x.n) : L[sel.unit === 'P' ? 'optP' : 'optQ'](n(x.n), suraName(x.from[0]), n(x.from[1]))),
    endName: (x, end) => (x.extra ? L.extra[x.extra.id] : L.verse(suraName(x[end][0]), n(x[end][1]))),
    sum: (count, dur) => L.sum[sel.unit](count, dur),
    /** The selection as a record that survives new parts being added: unit + the `n` of both ends (+ the sura for verses). */
    record() { const cur = sel.unit === 'A' ? [sel.A.from, sel.A.to] : sel[sel.unit]; return { u: sel.unit, a: cur[0], b: cur[1], ...(sel.unit === 'A' ? { s: sel.A.sura } : {}) }; },
    recLabel(r) { const [A, B] = ends(r); if (!A || !B) return null; return r.a === r.b ? shortOf(r.u, A, r.s) : L.span(shortOf(r.u, A, r.s), shortOf(r.u, B, r.s)); },
    useRecord(r) { sel.unit = r.u; if (r.u === 'A') sel.A = { sura: r.s, from: r.a, to: r.b }; else sel[r.u] = [r.a, r.b]; },
    // VIS-07 «اختبرني»: «اختبار أي مدى» on the pages of the range, the address of core/go.js `go.test` (HUB-13; not
    // imported: «المدى» is at its JS budget, NFR-PERF-03; tests/e2e/visual.test.mjs holds the two to the same form); none for the khatm du'a,
    // none for a range that wraps past the end of the mushaf (RNG-16, b < a): no one span of pages stands for it
    test() { const { l, a, b } = picked(); if (b < a) return null; const x = l[a].from && pageOf(meta, ...l[a].from).page, y = l[b].to && pageOf(meta, ...l[b].to).page; return x && y ? href(`quiz/?by=page&from=${x}&to=${y}`) : null; },
    build(tune) { const { l, a, b } = picked(); return R.buildRange(meta, idx, l, a, b, tune); },
    label: e => (e.extra ? L.extra[e.id] : e.pre ? L.istiadha : e.bas ? L.basmala(suraName(e.bas)) : L.label(suraName(e.sura), n(e.aya))),
    // the lock screen / car display: the opening words of the verse (the owner recites from them), then where it is
    media(e) {
      const q = e.sura && texts.get(e.sura); if (!q) return null;
      const w = tokens(q.ayat[e.aya - 1]).filter(t => !isMarkToken(t));
      return { title: L.media(plain(w.slice(0, 5).join(' ')), w.length > 5), place: L.label(suraName(e.sura), n(e.aya)) };
    },
    sub: (e, loop) => (e.sura ? L.sub(n(pageOf(meta, e.sura, e.aya).page), loop) : ''),
    prepare(flat, refresh) {
      views.clear();
      for (const k of new Set(flat.map(x => x.e.part))) {
        const id = idx.parts[k].id; if (!timed.has(id) || wds.has(k)) continue;
        wds.set(k, null);
        loadWords(id).then(w => { wds.set(k, w); for (const v of views.values()) if (v.part === k && w[v.key]) stage.setWords(v.id, v.ev = w[v.key]); }).catch(() => {});
      }
      for (const s of new Set(flat.map(x => x.e.sura || x.e.bas).filter(Boolean))) {
        if (!texts.has(s)) loadQuran(s).then(q => { texts.set(s, q); views.clear(); refresh(); }).catch(() => {});
        // STG-30
        if (!tafs.has(s)) { tafs.set(s, null); loadTafsir(s).then(t => { tafs.set(s, t); for (const v of views.values()) if (v.sura === s && v.aya && !v.taf) stage.setTafsir(v.id, v.taf = t.ayat[v.aya - 1] || ''); }).catch(() => {}); }
      }
    },
    view,
    text(e) {
      if (e.extra || e.pre) return null; const q = texts.get(e.sura || e.bas); if (!q) return null;
      return { n: e.bas ? '' : n(e.aya), head: L.optS(suraName(e.sura || e.bas)), html: `<span class="qt" lang="ar">${esc(e.bas ? q.basmala : q.ayat[e.aya - 1])}</span>` };
    },
    coverage() {
      return L.covered(lists.A.map(su => {
        if (su.ayas.length === meta.suras[su.sura - 1].ayas) return su.name;
        const runs = []; for (const a of su.ayas) { const r = runs[runs.length - 1]; if (r && r.run === a.run) r.b = a.n; else runs.push({ run: a.run, a: a.n, b: a.n }); }
        return runs.map(r => L.coveredPart(su.name, n(r.a), n(r.b))).join(L.listSep);
      }).join(L.listSep)) + ' ' + L.accuracy;
    }
  };
  return self;
}
