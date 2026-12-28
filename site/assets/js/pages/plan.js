// «خطة الحفظ» /plan/ (PLN-01…24): new, near and far review, a page at a time, graded by the reader, the partner or the
// voice check. The model and the lists: core/hifz-logic.js. The old «خطة تثبيت البقرة» (plan:baqarah) is kept as it was
// and offered as the starting point (PLN-03).
import { S } from '../core/strings.ar.js';
import { H } from '../core/strings.hifz.ar.js';
import { esc, n } from '../core/fmt.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as rc from '../core/rec-card.js';
import { SREC } from '../core/strings.rec.ar.js';
import { loadMeta, loadQuran } from '../core/load.js';
import { tokens, isMarkToken } from '../core/refs.js';
import { qdraw } from '../core/qfont.js';
import * as L from '../core/hifz-logic.js';
import { gradeOfPage } from '../core/recite-page.js';
import { goRow } from '../core/go.js';

const KEY = 'plan:hifz', OLD = 'plan:baqarah';
const main = ui.$('#main');
let s = null, tbl, meta, old = null, voice = false, T = L.today(), DOW = L.weekday();
let view = 'today', setup = null, add = { kind: 'sura', v: 2, str: 'mid' }, mistOpen = {}, confirm = false, mapSel = null, override = false;
const Q = new Map(); // sura → its verses (Tanzil text)

const save = () => { s.at = Date.now(); return store.set(KEY, s); };
const pg = p => s.pages[p];
const suraName = x => meta.suras[x - 1].name;
function label(p) {
  const { from: a, to: b } = tbl[p - 1];
  return a[0] === b[0] ? `${suraName(a[0])} ${n(a[1])}–${n(b[1])}` : `${suraName(a[0])} ${n(a[1])} – ${suraName(b[0])} ${n(b[1])}`;
}
const verse = (x, a) => Q.get(x)?.ayat[a - 1];
// the verses of a page, in order: [[sura, aya], …]
function versesOf(p) {
  const { from, to } = tbl[p - 1]; const out = [];
  for (let x = from[0]; x <= to[0]; x++) for (let a = x === from[0] ? from[1] : 1; a <= (x === to[0] ? to[1] : meta.suras[x - 1].ayas); a++) out.push([x, a]);
  return out;
}
/** The first k words of a page (across short verses), as Tanzil has them; '' while the text is not loaded. */
function opening(p, k = 5) {
  const out = []; let c = 0;
  for (const [x, a] of versesOf(p)) {
    const t = verse(x, a); if (t == null) return '';
    if (out.length) out.push(H.sep);
    for (const w of tokens(t)) { out.push(w); if (!isMarkToken(w) && ++c >= k) return qdraw(out.join(' ')) + ' …'; }
  }
  return qdraw(out.join(' '));
}
function lastOpening(p) { const v = tbl[p - 1].to; const t = verse(...v); if (t == null) return ''; const w = tokens(t); return qdraw(w.slice(0, 4).join(' ')) + (w.length > 4 ? ' …' : ''); }
/** PLN-21: the words recited for a page (no pause signs), or null while its text is missing. */
function words(p) { const out = []; for (const [x, a] of versesOf(p)) { const t = verse(x, a); if (t == null) return null; out.push(...tokens(t).filter(w => !isMarkToken(w))); } return out; }
/** The suras of these pages are fetched (and so kept for offline use, PLN-20) before they are shown. */
async function ensure(pages) {
  const need = new Set(); for (const p of pages) { if (!tbl[p - 1]) continue; const { from, to } = tbl[p - 1]; for (let x = from[0]; x <= to[0]; x++) if (!Q.has(x)) need.add(x); }
  await Promise.all([...need].map(x => loadQuran(x).then(j => Q.set(x, j), () => {})));
  return need.size > 0;
}

// ---------- parts ----------
const gradeRow = (p, src, sec) => `<div class="grade" role="group" aria-label="${esc(H.gradeGroup)}">${['ok', 'mid', 'bad'].map(k => `<button type="button" class="g ${k}" data-g="${p}" data-v="${k}" data-src="${src}" data-sec="${sec}" aria-pressed="${rc.mine(s.day.rec?.[p], s.day.g[p]) === k}">${esc(H.grades[k])}</button>`).join('')}</div>`;
function mistBlock(p) {
  const open = (pg(p).mis || []).filter(m => !m.done); let h = '';
  if (open.length) h += `<ul class="mlist">${open.map(m => `<li><span>⚠ ${esc(m.text)}</span><button type="button" aria-label="${esc(H.closeMist)}" data-mx="${p}" data-id="${esc(m.id)}">×</button></li>`).join('')}</ul>`;
  h += mistOpen[p] ? `<form class="addrow" data-mform="${p}"><input type="text" id="mi-${p}" placeholder="${esc(H.mistPh)}" aria-label="${esc(H.mistLabel)}" maxlength="120"><button class="btn small primary" type="submit">${esc(H.add)}</button></form>` : `<button type="button" class="linkbtn" data-mopen="${p}">${esc(H.mistAdd)}</button>`;
  return h;
}
const recHost = (p, sec) => ({
  max: 3e5, gradeOf: gradeOfPage, get: () => s.day.rec?.[p], set: R => { (s.day.rec ||= {})[p] = R; save(); },
  grade: g => { L.grade(s, p, g, 'voice', sec, T); save(); render(); }, render: () => render()
});
function card(p, { sec, src = 'self', sub = '', hint = '' }) {
  const g = s.day.g[p], o = opening(p), ws = voice ? words(p) : null;
  let h = `<article class="q hz${rc.mine(s.day.rec?.[p], g) ? ' r-' + g : ''}" id="pc-${p}">`;
  if (o) h += `<p class="frag qf">${esc(o)}</p>`;
  h += `<p class="muted small">${esc(H.pg(n(p), label(p) + (sub ? ' – ' + sub : '')))}</p>`;
  if (hint) h += `<p class="muted small">${esc(hint)}</p>`;
  h += goRow(p) + gradeRow(p, src, sec);   // HUB-13: listen to it, read it, be tested on it
  if (g === 'bad') h += `<p class="small">${esc(H.fixNow)}</p>`;
  if (ws) h += rc.html('pg' + p, ws, s.day.rec?.[p]).replace(`>${SREC.go}<`, `>${esc(H.voiceGo)}<`);
  return h + mistBlock(p) + '</article>';
}
const head2 = (t, tag) => `<div class="panel-head"><h2>${esc(t)}</h2>${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</div>`;
const empty = t => `<p class="hz-empty">${esc(t)}</p>`;

function vToday(pl) {
  const g = pl.gate, nw = s.set.nw; let h = '';
  if (g.state === 'open') h += `<div class="banner good">${esc(H.gateOpen(H.pages(n(nw), nw), g.weekNew ? n(g.weekNew) : ''))}</div>`;
  else if (g.state === 'full') h += `<div class="banner good">${esc(H.gateFull(n(g.weekNew)))}</div>`;
  else if (g.state === 'none') h += `<div class="banner good">${esc(H.gateNone)}</div>`;
  else h += `<div class="banner warn"><span class="grow">${esc(g.why === 'away' ? H.why.away(n(g.away)) : H.why[g.why])}</span>${!s.cur && !pl.learnedToday.length && !override ? `<button type="button" class="btn small" data-act="override">${esc(H.override)}</button>` : ''}</div>`;
  if (DOW === s.set.sday) h += `<div class="banner"><span class="grow">${esc(H.sessionToday)}</span><button type="button" class="btn small" data-tab="session">${esc(H.openSession)}</button></div>`;
  const gm = (s.gmis || []).filter(m => !m.done);
  if (gm.length) h += `<section class="stack">${head2(H.oldMist, H.oldMistTag)}<ul class="mlist">${gm.map(m => `<li><span>⚠ ${esc(m.text)}</span><button type="button" aria-label="${esc(H.closeMist)}" data-gx="${esc(m.id)}">×</button></li>`).join('')}</ul></section>`;
  // near
  const nn = pl.near.length + pl.morning.length;
  h += `<section class="stack">${head2(H.track.near, nn ? H.minutes(H.pages(n(nn), nn), n(nn * 3)) : '')}`;
  if (!nn) h += empty(H.emptyNear);
  for (const p of pl.morning) h += card(p, { sec: 'morning', sub: H.learnedAgo(T - pg(p).learned, n(T - pg(p).learned)), hint: H.morningHint });
  for (const p of pl.near) { const x = pg(p); h += card(p, { sec: 'near', sub: x.rep?.length ? H.repair : H.dayOf(n(T - x.learned)), hint: (T - x.learned >= 21 && !x.ext ? H.needCheck + ' ' : '') + (s.pages[p - 1] ? H.fromPrev : '') }); }
  h += '</section>';
  // new
  h += `<section class="stack">${head2(H.track.new, s.cur ? H.newMin : '')}`;
  if (s.cur) {
    const p = s.cur, c = s.curSteps || {}, o = opening(p);
    h += `<article class="q hz" id="pc-new">${o ? `<p class="frag qf">${esc(o)}</p>` : ''}<p class="muted small">${esc(H.pg(n(p), label(p)))}</p>${goRow(p)}<div class="stack">`;
    H.steps.forEach(([t, sub], i) => { const k = 's' + (i + 1); h += `<label class="task${c[k] ? ' checked' : ''}"><input type="checkbox" data-step="${k}"${c[k] ? ' checked' : ''}><span class="t"><span class="main">${esc(t)}</span><span class="muted small">${esc(sub)}</span></span></label>`; });
    h += `</div><p class="muted small">${esc(H.tomorrow)}</p><button type="button" class="linkbtn" data-act="later">${esc(H.later)}</button></article>`;
  } else if (pl.learnedToday.length) h += empty(H.learnedToday(n(pl.learnedToday[0])));
  else if (g.state === 'open' || override) {
    const p = L.nextNew(s, tbl);
    h += p ? `<article class="q hz"><p class="muted small">${esc(H.nextIs(n(p), label(p)))}</p>${opening(p) ? `<p class="frag qf">${esc(opening(p))}</p>` : ''}<div><button type="button" class="btn primary" data-act="startnew">${esc(H.startNew)} ←</button></div></article>` : empty(H.noMore);
  } else h += empty(g.state === 'full' ? H.waitFull : g.state === 'none' ? H.waitNone : H.waitWeak);
  h += '</section>';
  // far
  h += `<section class="stack">${head2(H.track.far, pl.far.length ? H.minutes(H.pages(n(pl.far.length), pl.far.length), n(pl.far.length * 2)) : '')}`;
  if (!pl.far.length) h += empty(H.emptyFar);
  for (const r of pl.runs) {
    const a = r[0], lo = a > 1 && s.pages[a - 1] ? lastOpening(a - 1) : '';
    h += `<p class="hz-run">${esc(H.run(n(a), r.length > 1 ? n(r[r.length - 1]) : ''))}${lo ? `${esc(H.runFrom(n(a - 1)))} <span class="qf">${esc(lo)}</span>` : ''}</p>${r.length > 1 ? goRow(a, r[r.length - 1]) : ''}`;
    for (const p of r) h += card(p, { sec: 'far', sub: pg(p).prov ? H.firstReview : H.strNow[L.strength(pg(p), T)] });
  }
  if (pl.backlog > 0) h += `<p class="muted small">${esc(H.backlog(H.pages(n(pl.backlog), pl.backlog)))} <button type="button" class="linkbtn" data-act="more">${esc(H.more)}</button></p>`;
  return h + `</section><p class="muted small">${esc(H.busy)}</p>`;
}

function vSession() {
  const ss = L.session(s, T), src = s.set.partner ? 'partner' : 'self';
  let h = `<div class="banner good">${esc(s.set.partner ? H.withPartner(H.days[s.set.sday]) : H.aloneSession)}</div>`;
  h += `<section class="stack">${head2(H.s1, H.s1tag)}${ss.run.length ? ss.run.map(p => card(p, { sec: 'session', src })).join('') : empty(H.s1none)}</section>`;
  h += `<section class="stack">${head2(H.s2, H.s2tag(n(ss.far.length * 2)))}${ss.far.length ? ss.far.map(p => card(p, { sec: 'session', src, sub: H.strNow[L.strength(pg(p), T)] })).join('') : empty(H.s2none)}</section>`;
  h += `<section class="stack">${head2(H.s3)}<div class="panel"><p class="muted small">${esc(H.s3txt)}</p>${ss.starts.length ? ss.starts.map(p => `<div><p class="muted small">${esc(H.pg(n(p), label(p)))}</p>${opening(p, 6) ? `<p class="frag qf">${esc(opening(p, 6))}</p>` : ''}</div>`).join('') : `<p class="muted small">${esc(H.s3none)}</p>`}</div></section>`;
  return h + `<section class="stack">${head2(H.s4)}<p class="muted small">${esc(H.s4txt)}</p></section>`;
}

function vMap() {
  const sm = L.summary(s, T); const js = [...new Set(Object.keys(s.pages).map(p => tbl[p - 1].juz))].sort((a, b) => a - b);
  let h = `<div class="panel"><p>${esc(H.sub2(H.pages(n(sm.pages), sm.pages), n(Math.round(sm.strength * 100))))}</p><div class="legend">${Object.entries(H.legend).map(([k, t]) => `<span><i class="hz-${k}"></i>${esc(t)}</span>`).join('')}</div></div>`;
  if (mapSel && s.pages[mapSel]) {
    const p = mapSel, x = pg(p), d = x.last != null ? T - x.last : null;
    h += `<div class="panel" id="mapSel"><p class="muted small">${esc(H.pg(n(p), label(p)))}</p>${opening(p) ? `<p class="frag qf">${esc(opening(p))}</p>` : ''}<p class="muted small">${esc(`${H.track[x.t]} – ${H.strNow[L.strength(x, T)]}${d != null && d >= 0 ? ' – ' + (H.lastSaid(d) || H.lastAgo(n(d))) : ''}`)}</p>${mistBlock(p)}</div>`;
  }
  for (const j of js) h += `<section class="stack"><h2>${esc(H.juzN(n(j)))}</h2><div class="hz-grid">${L.juzPages(tbl, j).map(p => { const x = s.pages[p]; const c = !x ? '' : x.t === 'new' ? 'hz-new' : x.t === 'near' ? 'hz-near' : 'hz-' + L.strength(x, T); return `<button type="button" class="hz-cell ${c}" data-cell="${p}" aria-label="${esc(H.pageN(n(p)))}">${n(p)}</button>`; }).join('')}</div></section>`;
  return h;
}

const sel = (id, opts, v, aria) => `<select id="${id}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${opts.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const chipSet = (attr, list, v) => `<div class="chips">${list.map(([k, t, sub]) => `<button type="button" class="chip" data-${attr}="${k}" aria-pressed="${String(v) === String(k)}">${esc(t)}${sub ? `<span class="sub"><br>${esc(sub)}</span>` : ''}</button>`).join('')}</div>`;
const strChips = (attr, v) => chipSet(attr, Object.entries(H.str).map(([k, t]) => [k, t]), v);
function addForm() {
  const a = add; const v = a.kind === 'sura' ? sel('addV', meta.suras.map(x => [x.n, `${n(x.n)} – ${x.name}`]), a.v, H.kind.sura) : a.kind === 'juz' ? sel('addV', Array.from({ length: 30 }, (_, i) => [i + 1, H.juzN(n(i + 1))]), a.v, H.kind.juz) : `<input type="text" id="addV" inputmode="numeric" aria-label="${esc(H.kind.pages)}" placeholder="${esc(H.pagesPh)}" value="${typeof a.v === 'string' ? esc(a.v) : ''}">`;
  return `<div class="addrow">${sel('addKind', Object.entries(H.kind), a.kind, H.addTitle)}${v}</div><div class="field"><label>${esc(H.strQ)}</label>${strChips('astr', a.str)}</div><div><button type="button" class="btn small primary" data-act="add">${esc(H.add)}</button></div>`;
}
const toEn = x => String(x).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, d => (d.charCodeAt(0) - 0x660) % 0x90);   // GEN-10: Arabic-Indic and Persian digits
function addGroup() {
  const a = add;
  if (a.kind === 'sura') return { label: suraName(+a.v), pages: L.suraPages(tbl, +a.v), str: a.str };
  if (a.kind === 'juz') return { label: H.juzN(n(+a.v)), pages: L.juzPages(tbl, +a.v), str: a.str };
  const m = toEn(a.v || '').match(/(\d+)\s*[-–]\s*(\d+)|(\d+)/); if (!m) return null;
  const x = +(m[1] || m[3]), y = +(m[2] || m[3]); if (!(x >= 1 && y <= tbl.length && x <= y)) return null;
  return { label: H.pgRange(n(x), n(y)), pages: Array.from({ length: y - x + 1 }, (_, i) => x + i), str: a.str };
}
function vSettings() {
  const st = s.set; const nx = L.nextNew(s, tbl) || s.next;
  let h = `<section class="panel"><div class="field"><label>${esc(H.pace)}</label>${chipSet('preset', Object.entries(H.presets).map(([k, t]) => [k, t]), st.preset)}</div>
  <div class="hz-two"><div class="field"><label for="setMin">${esc(H.minDay)}</label><input type="text" inputmode="numeric" id="setMin" value="${n(st.min)}"></div><div class="field"><label for="setNw">${esc(H.nwWeek)}</label><input type="text" inputmode="numeric" id="setNw" value="${n(st.nw)}"></div></div>
  <div class="hz-two"><div class="field"><label for="setDay">${esc(H.sdayQ)}</label>${sel('setDay', H.days.map((d, i) => [i, d]), st.sday)}</div><div class="field"><label for="setAnchor">${esc(H.anchorQ)}</label>${sel('setAnchor', H.anchors.map(a => [a, a]), st.anchor)}</div></div>
  <div class="field"><label>${esc(H.session)}</label>${chipSet('partner', [['1', H.withP], ['0', H.alone]], st.partner ? '1' : '0')}</div>
  <div class="field"><label for="setNext">${esc(H.nextQ)}</label><input type="text" inputmode="numeric" id="setNext" value="${n(nx)}"><span class="muted small">${esc(label(nx))}</span></div></section>`;
  h += `<section class="panel">${head2(H.addMore)}${addForm()}</section>`;
  h += `<section class="panel"><p class="muted small">${esc(H.weights)}</p><div id="resetBox">${confirm ? `<div class="confirm"><span>${esc(H.resetQ)}</span><div class="row"><button type="button" class="btn danger" data-act="reset2">${esc(H.resetYes)}</button><button type="button" class="btn" data-act="nocf">${esc(S.undo)}</button></div></div>` : `<button type="button" class="linkbtn" data-act="reset">${esc(H.reset)}</button>`}</div></section>`;
  return h;
}

function vSetup() {
  const st = setup; let h = '';
  if (st.from) h += `<div class="banner good">${esc(H.migrated)}</div>`;
  h += `<section class="panel">${head2(H.q1)}`;
  if (st.groups.length) h += st.groups.map((g, i) => `<div class="hz-grp"><div class="panel-head"><b>${esc(g.label)}</b><span class="tag">${esc(H.nPages(n(g.pages.length)))}</span><button type="button" class="linkbtn" aria-label="${esc(H.del)}" data-gdel="${i}">×</button></div>${strChips('gstr-' + i, g.str)}</div>`).join('');
  else h += chipSet('quick', Object.entries(H.quick), '');
  h += `<p class="muted small">${esc(H.strHelp)}</p><details${st.groups.length ? '' : ' open'}><summary class="linkbtn">${esc(H.addTitle)}</summary>${addForm()}</details></section>`;
  h += `<section class="panel">${head2(H.q2)}${chipSet('spre', Object.entries(H.presets).map(([k, t]) => [k, t, H.presetSub(n(L.PRESETS[k].min), L.PRESETS[k].nw ? n(L.PRESETS[k].nw) : '')]), st.preset)}<div class="field"><label for="stAnchor">${esc(H.anchorQ)}</label>${sel('stAnchor', H.anchors.map(a => [a, a]), st.anchor)}</div></section>`;
  const mx = Math.max(0, ...st.groups.flatMap(g => g.pages)); const nx = st.next || Math.min(tbl.length, mx + 1);
  h += `<section class="panel">${head2(H.q3)}<div class="field"><label for="stNext">${esc(H.nextQ)}</label><input type="text" inputmode="numeric" id="stNext" value="${n(nx)}"><span class="muted small" id="stNextL">${esc(label(nx))}</span></div>
  <div class="hz-two"><div class="field"><label for="stDay">${esc(H.sdayQ)}</label>${sel('stDay', H.days.map((d, i) => [i, d]), st.sday)}</div><div class="field"><label>${esc(H.partnerQ)}</label>${chipSet('spart', [['1', H.yes], ['0', H.alone]], st.partner ? '1' : '0')}</div></div></section>`;
  return h + `<div><button type="button" class="btn primary" data-act="begin">${esc(H.begin)}</button></div>`;
}

// ---------- render ----------
const bar = ui.$('#hzBar');
function render() {
  if (!s) {
    ui.$('#hzSub').textContent = H.setupSub; ui.$('#hzSub2').textContent = ''; ui.$('#hzRing').hidden = true; ui.$('#hzTabs').hidden = true; bar.hidden = true;
    main.innerHTML = vSetup(); return;
  }
  L.rollDay(s, T);
  const pl = L.plan(s, T), its = L.items(s, pl), done = its.filter(x => L.isDone(s, x)).length, sm = L.summary(s, T);
  ui.$('#hzSub').textContent = H.sub(H.days[DOW], s.set.anchor);
  ui.$('#hzSub2').textContent = sm.pages ? H.sub2(H.pages(n(sm.pages), sm.pages), n(Math.round(sm.strength * 100))) : '';
  const ring = ui.$('#hzRing'); ring.hidden = !its.length; ring.style.setProperty('--p', its.length ? (done / its.length) * 100 : 0);
  ring.setAttribute('aria-label', H.ring(n(done), n(its.length))); ui.$('#hzRingT').textContent = `${n(done)}/${n(its.length)}`;
  const tabs = ui.$('#hzTabs'); tabs.hidden = false;
  tabs.innerHTML = Object.entries(H.tabs).map(([k, t]) => `<button type="button" class="chip" data-tab="${k}" aria-pressed="${view === k}">${esc(t)}${k === 'session' && DOW === s.set.sday ? ' •' : ''}</button>`).join('');
  main.innerHTML = view === 'today' ? vToday(pl) : view === 'map' ? vMap() : view === 'session' ? vSession() : vSettings();
  const nx = its.find(x => !L.isDone(s, x));
  if (view === 'today' && its.length) {
    bar.hidden = false;
    if (nx) { const [k, p] = nx; ui.$('#hzBarT').textContent = H.next(H.track[k === 'morning' ? 'near' : k], n(p)); bar.dataset.to = k === 'new' ? 'pc-new' : 'pc-' + p; }
    else { ui.$('#hzBarT').textContent = H.allDone; bar.dataset.to = ''; }
    ui.$('#hzBarB').hidden = !bar.dataset.to;
  } else bar.hidden = true;
}
/** Re-render keeping the element the reader acted on where it was on the screen (no layout jump, NFR-FEEL). */
function stay(id, f) {
  const el = id && document.getElementById(id); const y = el ? el.getBoundingClientRect().top : null;
  f(); render();
  const el2 = id && document.getElementById(id); if (el2 && y != null) window.scrollBy(0, el2.getBoundingClientRect().top - y);
}

// ---------- events ----------
function bind() {
  document.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.tab) { view = d.tab; render(); scrollTo({ top: 0 }); return; }
    if (t.id === 'hzBarB') { const el = bar.dataset.to && document.getElementById(bar.dataset.to); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (d.g) { const p = +d.g, g = rc.pick(recHost(p), s.day.g[p], d.v); stay('pc-' + p, () => { if (g !== s.day.g[p]) { L.grade(s, p, d.v, d.src, d.sec, T); save(); } }); ui.$(`[data-g="${p}"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); return; }
    if (d.rec) { const p = +d.rec.slice(2); const sec = s.day.k[p] || ui.$(`[data-g="${p}"]`)?.dataset.sec || 'other'; await rc.tap(d.rec, words(p), recHost(p, sec)); return; }
    if (d.rw != null) { const p = +d.for.slice(2); rc.retag(d.for, +d.rw, recHost(p, s.day.k[p] || 'other')); return; }
    if (d.mopen) { mistOpen[d.mopen] = 1; render(); ui.$('#mi-' + d.mopen)?.focus(); return; }
    if (d.mx) { const m = (pg(+d.mx).mis || []).find(x => x.id === d.id); if (m) m.done = true; save(); stay('pc-' + d.mx, () => {}); return; }
    if (d.gx) { const m = s.gmis.find(x => x.id === d.gx); if (m) m.done = true; save(); render(); return; }
    if (d.cell) { mapSel = +d.cell; await ensure([mapSel]); render(); ui.$('#mapSel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    if (d.astr) { add.str = d.astr; render(); return; }
    if (d.preset) { s.set.preset = d.preset; Object.assign(s.set, { min: L.PRESETS[d.preset].min, nw: L.PRESETS[d.preset].nw }); save(); render(); return; }
    if (d.partner) { s.set.partner = d.partner === '1'; save(); render(); return; }
    // set-up
    if (setup) {
      if (d.quick) { setup.groups.push(d.quick === 'juz30' ? { label: H.quick.juz30, pages: L.juzPages(tbl, 30), str: 'mid' } : { label: H.quick.s2, pages: L.suraPages(tbl, 2), str: 'mid' }); render(); return; }
      const gs = Object.keys(d).find(k => k.startsWith('gstr-')); if (gs) { setup.groups[+gs.slice(5)].str = d[gs]; render(); return; }
      if (d.gdel) { setup.groups.splice(+d.gdel, 1); render(); return; }
      if (d.spre) { setup.preset = d.spre; Object.assign(setup, L.PRESETS[d.spre]); render(); return; }
      if (d.spart) { setup.partner = d.spart === '1'; render(); return; }
    }
    switch (d.act) {
      case 'begin': {
        const v = +toEn(ui.$('#stNext').value); setup.next = v >= 1 && v <= tbl.length ? v : null;
        setup.anchor = ui.$('#stAnchor').value; setup.sday = +ui.$('#stDay').value;
        s = L.start(setup, T); setup = null; await save(); view = 'today';
        await ensure(Object.keys(s.pages).map(Number).concat(L.nextNew(s, tbl) || [])); render(); scrollTo({ top: 0 }); return;
      }
      case 'add': { const g = addGroup(); if (!g) return; if (setup) setup.groups.push(g); else { L.addPages(s, g.pages, g.str, T); await save(); await ensure(g.pages); } add = { kind: 'sura', v: 2, str: 'mid' }; render(); return; }
      case 'startnew': { const p = L.nextNew(s, tbl); if (!p) return; L.startNew(s, p, T, override); override = false; await save(); await ensure([p, p + 1]); render(); ui.$('#pc-new')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      case 'later': L.cancelNew(s); save(); render(); return;
      case 'override': override = true; render(); return;
      case 'more': s.day.extra = (s.day.extra || 0) + 4; save(); render(); return;
      case 'reset': confirm = true; render(); ui.$('#resetBox button')?.focus(); return;
      case 'nocf': confirm = false; render(); return;
      case 'reset2': await store.del(KEY); s = null; confirm = false; setup = newSetup(); view = 'today'; render(); scrollTo({ top: 0 }); return;
    }
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-mform]'); if (!f) return; e.preventDefault();
    const p = +f.dataset.mform, v = ui.$('#mi-' + p)?.value.trim();
    if (v) { const x = pg(p); x.mis = (x.mis || []).concat({ id: store.uuid(), text: v, done: false }); x.D = Math.min(10, x.D + 0.5); save(); }
    mistOpen[p] = 0; stay(mapSel === p && view === 'map' ? 'mapSel' : 'pc-' + p, () => {});
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.step) { s.curSteps ||= {}; s.curSteps[t.dataset.step] = t.checked; save(); stay('pc-new', () => {}); return; }
    if (t.id === 'addKind') { add = { ...add, kind: t.value, v: t.value === 'sura' ? 2 : t.value === 'juz' ? 30 : '' }; render(); return; }
    if (t.id === 'addV') { add.v = t.value; return; }
    if (setup) {
      if (t.id === 'stNext') { const v = +toEn(t.value); if (v >= 1 && v <= tbl.length) { setup.next = v; ui.$('#stNextL').textContent = label(v); } }
      if (t.id === 'stDay') setup.sday = +t.value; if (t.id === 'stAnchor') setup.anchor = t.value; return;
    }
    if (!s) return;
    if (t.id === 'setMin') s.set.min = Math.max(5, Math.min(240, +toEn(t.value) || s.set.min));
    else if (t.id === 'setNw') s.set.nw = Math.max(0, Math.min(14, +toEn(t.value) || 0));
    else if (t.id === 'setDay') s.set.sday = +t.value;
    else if (t.id === 'setAnchor') s.set.anchor = t.value;
    else if (t.id === 'setNext') { const v = +toEn(t.value); if (v >= 1 && v <= tbl.length) s.next = v; else return; ensure([s.next]).then(render); }
    else return;
    save(); render();
  });
  document.addEventListener('input', e => { if (e.target.id === 'addV') add.v = e.target.value; });
}

function newSetup() {
  const m = L.migrateDraft(old, tbl);
  return {
    groups: m ? m.groups.map(g => ({ label: H.pairLabel(n(2 * g.pair - 1), n(2 * g.pair)), pages: g.pages, str: g.str })) : [],
    mist: m ? m.mist : [], from: !!m, preset: 'normal', min: 40, nw: 2, sday: 6, partner: true, anchor: H.anchors[0], next: null
  };
}

(async () => {
  await ui.initPage({ notes: ['quran'] });
  try {
    meta = await loadMeta(); tbl = L.pageTable(meta);
    [s, old] = await Promise.all([store.get(KEY), store.get(OLD)]);
    voice = !!(await rc.available().catch(() => null));
    if (!s) setup = newSetup();
    await ensure(s ? Object.keys(s.pages).map(Number).concat(L.nextNew(s, tbl) || []) : [2, 50, 562]);
    bind(); render();
    if (s) { const nx = L.items(s, L.plan(s, T)).find(x => !L.isDone(s, x)); const el = nx && document.getElementById(nx[0] === 'new' ? 'pc-new' : 'pc-' + nx[1]); if (el && el.getBoundingClientRect().top > innerHeight * 0.8) el.scrollIntoView({ block: 'center' }); }
    ui.onRefresh(async () => { T = L.today(); DOW = L.weekday(); const x = await store.get(KEY); if (x && (!s || (x.at || 0) > (s.at || 0))) { s = x; setup = null; await ensure(Object.keys(s.pages).map(Number)); } render(); });
  } catch (e) { console.error(e); main.innerHTML = `<p class="banner warn">${esc(S.loadError)}</p>`; }
})();
