// Material adapter for a recited poem (متن) made of chapter clips (MAT-03): ranges by chapter («الباب») or by bayt.
// The collection has one item per chapter (`chapter:N`) and segments[bayt] = [chapter index, start s, end s] inside
// that chapter's clip. See ../materials.js for the contract.
import { S } from '../strings.ar.js';
import { SR } from '../strings.range.ar.js';
import { esc, n } from '../fmt.js';
import { joinPauses } from '../refs.js';
import { loadPoems, loadPoem, loadPoemSharh, loadMeta, loadWordParts, loadWords } from '../load.js';
import * as stage from '../stage.js';
import * as R from '../range-logic.js';
import { href } from '../base.js';

// MAT-08: the poems are those of data/poems.json; the text and the sharh of each are read by its id (core/load.js).
// A list that did not arrive is the page's to report (it rejects: range.js says «تعذّر تحميل المحتوى» with «أعد المحاولة»)
const known = loadPoems;
const rowOf = (T, b) => ({ n: n(b), head: T.chapters.find(c => b >= c.from && b <= c.to).name, html: `<span class="bayt both"><span class="h">${esc(T.abyat[b][0])}</span><span class="h">${esc(T.abyat[b][1])}${T.review?.[b] && T.review[b] !== 'verified' ? ` <span class="review">${esc(S.reviewNote)}</span>` : ''}</span></span>` });

/**
 * Poems the page can show as text although their recitation is not in this build (MAT-06): for every known poem
 * that `mats` does not already play, an entry { id, title, type, m: null, read() → its rows of text }.
 */
export async function readable(mats) {
  for (const { id, audio, short } of await known()) {
    let x = mats.find(y => y.id === id); if (x?.m) continue;
    const T = await loadPoem(id).catch(() => null); if (!T) continue;
    // `quiet`: a poem that has no recitation at all (`audio: false` in data/poems.json) is not announced as «لم يُضَف صوتها بعد»
    // on the other materials' pages; its text is read at its own address (range.js)
    if (!x) mats.push(x = { id, title: T.title, type: 'poem', reciter: null, m: null, short, quiet: audio === false });
    x.read = () => T.chapters.flatMap(c => Array.from({ length: c.to - c.from + 1 }, (_, i) => rowOf(T, c.from + i)));
  }
}

export async function create(info, col, reciter) {
  const L = SR, P = SR.poem;
  const pm = (await known()).find(x => x.id === info.id); if (!pm) return null;
  const T = await loadPoem(pm.id);
  // parts = the chapter clips, entries = their abyat in order
  const parts = [];
  for (const c of T.chapters) {
    const it = col.byId.get(`chapter:${c.n}`); if (!it) continue;
    const part = { id: `c${c.n}`, it, n: parts.length, ch: c, end: it.dur, entries: [] };
    for (let b = c.from; b <= c.to; b++) { const seg = col.segments?.[b]; if (!seg || seg[0] !== c.n - 1) continue; part.entries.push({ key: `b${b}`, part: part.n, i: part.entries.length, s: seg[1], b: seg[1], end: seg[2], bayt: b }); }
    if (part.entries.length) parts.push(part);
  }
  if (!parts.length) return null;
  const all = parts.flatMap(p => p.entries);
  // STG-34: measured word times of the abyat, when there are some (fetched on first use)
  let wd = null, wdAsked = false; const timed = (await loadWordParts()).includes(info.id);
  const lists = { C: parts.map(p => ({ n: p.ch.n, run: 1, from: p.entries[0].bayt, to: p.entries[p.entries.length - 1].bayt, part: p })), B: all.map(e => ({ n: e.bayt, run: 1, from: e.bayt, to: e.bayt })) };
  const chapterOf = b => T.chapters.find(c => b >= c.from && b <= c.to);
  // STG-35: the explanation of a bayt in «وضع العرض» — ours; its examples' words were cut from the Tanzil text by
  // tools/import-poem-sharh.mjs (any sura, also one the site does not carry)
  let sh = null, shAsked = false;
  function sharhOf(b) {
    const x = sh?.abyat?.[b]; if (!x) return '';
    const ex = (x.ex || []).map(({ ref, w, note }) => { const [s, a] = ref.split(':').map(Number); return `<li><span class="qf">${esc(joinPauses(w))}</span><small>${esc(P.exWhere(sh.meta.suras[s - 1].name, n(a)))} – ${esc(note)}</small></li>`; }).join('');
    return `<p>${esc(x.m)}</p>${ex ? `<p class="st-exh">${esc(P.examples)}</p><ul class="st-ex">${ex}</ul>` : ''}`;
  }
  function askSharh() {
    if (shAsked || !pm.sharh) return; shAsked = true;
    Promise.all([loadPoemSharh(pm.id), loadMeta()]).then(([x, meta]) => {
      sh = { ...x, meta }; for (const e of all) stage.setSharh(e.key, sharhOf(e.bayt));
    }).catch(() => { shAsked = false; });
  }
  let sel = null;

  const list = () => lists[sel.unit];
  function picked() { const l = list(); const at = v => Math.max(0, l.findIndex(x => x.n === v)); return { l, a: at(sel[sel.unit][0]), b: at(sel[sel.unit][1]) }; }
  const shortOf = (u, x) => (u === 'C' ? T.chapters[x.n - 1].name : P.bayt(n(x.n)));
  /**
   * Clips of abyat from..to: one per chapter clip. By chapter a clip is the whole file (its title is recited before
   * the first bayt); by bayt it runs from the start of its first bayt to the end of its last.
   */
  function clipsOf(from, to, whole, tune) {
    const out = [];
    for (const p of parts) {
      const es = p.entries.filter(e => e.bayt >= from && e.bayt <= to); if (!es.length) continue;
      const first = es[0], last = es[es.length - 1];
      const startKey = `${info.id}/${p.id}/${first.key}/s`, endKey = `${info.id}/${p.id}/${last.key}/e`;
      const max = p.it.dur || p.end;
      let start = (whole && first.i === 0 ? 0 : first.s) + (tune[startKey] || 0), end = (whole && last.i === p.entries.length - 1 ? max : last.end) + (tune[endKey] || 0);
      end = Math.min(max, Math.max(end, last.s + 0.5)); start = Math.max(0, Math.min(start, end - 0.5));
      out.push({ part: p, start, end, entries: es, first, last, startKey, endKey });
    }
    return out;
  }

  return {
    id: info.id, title: info.title, album: info.title, artist: reciter?.name || '', credit: S.credit[reciter?.credit?.replace(/^credit\./, '')] || '', notes: ['tuhfa'], short: pm.short,
    words: { prev: P.prev, next: P.next, prevT: P.prevT, nextT: P.nextT },
    init(saved) {
      sel = Object.assign({ unit: 'C', C: [lists.C[0].n, lists.C[0].n], B: [lists.B[0].n, lists.B[0].n] }, saved || {});
      if (!lists[sel.unit]) sel.unit = 'C';
      return sel;
    },
    units: () => ['C', 'B'].map(u => ({ id: u, label: P.units[u], disabled: false })),
    get unit() { return sel.unit; },
    setUnit(u) { sel.unit = u; },
    group: () => null, setGroup() {},
    list, picked,
    setPicked(a, b) { const l = list(); sel[sel.unit] = [l[a].n, l[b].n]; },
    key() { const { l, a, b } = picked(); return `${sel.unit}:${l[a].n}-${l[b].n}`; },
    opt: x => (sel.unit === 'C' ? P.optC(n(x.n), T.chapters[x.n - 1].name) : P.optB(n(x.n), T.abyat[x.n][0])),
    endName: (x, end) => (sel.unit === 'C' ? T.chapters[x.n - 1].name : P.bayt(n(x[end]))),
    sum: (count, dur) => P.sum[sel.unit](count, dur),
    record() { return { u: sel.unit, a: sel[sel.unit][0], b: sel[sel.unit][1] }; },
    recLabel(r) { const l = lists[r.u]; const A = l?.find(x => x.n === r.a), B = l?.find(x => x.n === r.b); if (!A || !B) return null; return P.rec(info.title, r.a === r.b ? shortOf(r.u, A) : L.span(shortOf(r.u, A), shortOf(r.u, B))); },
    useRecord(r) { sel.unit = r.u; sel[r.u] = [r.a, r.b]; },
    test: () => href('exam/?id=' + info.id),   // VIS-07 «اختبرني»: the poem's exam, as core/go.js `go.tuhfa.test` (HUB-13)
    build(tune) { const { l, a, b } = picked(); return R.selection(l, a, b).flatMap(([i, j]) => clipsOf(l[i].from, l[j].to, sel.unit === 'C', tune)); },
    label: e => P.label(chapterOf(e.bayt).name, n(e.bayt)),
    sub: (e, loop) => P.sub(T.abyat[e.bayt][0], loop),
    media: e => ({ title: T.abyat[e.bayt][0], place: P.label(chapterOf(e.bayt).name, n(e.bayt)) }),
    prepare() { if (!timed || wdAsked) return; wdAsked = true; loadWords(info.id).then(w => { wd = w; for (const e of all) if (w['b' + e.bayt]) stage.setWords(e.key, w['b' + e.bayt]); }).catch(() => {}); },
    view(e) { const c = chapterOf(e.bayt); return { id: e.key, kind: 't', hems: T.abyat[e.bayt], note: T.review?.[e.bayt] && T.review[e.bayt] !== 'verified' ? S.reviewNote : '', ctx: S.listen.stageCtx(T.title, n(c.n), c.name), num: S.listen.stageNum(n(e.bayt)), times: [0], t0: e.s, t1: e.end, ev: wd?.['b' + e.bayt] || null, tafHtml: (askSharh(), sharhOf(e.bayt)) }; },
    coverage: () => P.kicker
  };
}
