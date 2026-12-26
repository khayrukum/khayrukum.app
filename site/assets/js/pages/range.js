// «الاستماع والتكرار» «/range/» (MAT-01…04, RNG-01…22): the material comes from the hub (RNG-44), then a range in its
// own units, and hear it continuously, with «وضع العرض» (STG-*) and «تابِع في المصحف» (MSH-13), where its text is read
// (RNG-46). The page is generic: what a material is (verses, abyat, their text and labels) lives in its adapter
// (core/materials.js); adding a material changes data, not this page.
import { S } from '../core/strings.ar.js';
import { SR } from '../core/strings.range.ar.js';
import { esc, n, clock, rate as fmtRate, mb, dec } from '../core/fmt.js';
import { href, config } from '../core/base.js';
import * as store from '../core/store.js';
import * as ui from '../core/ui.js';
import * as audio from '../core/audio.js';
import { session } from '../core/audio-session.js';
// AUD-47: how early a clip is ended on a device that was not measured (seconds); the owner's phone gave the value
const TAIL = 0;
import { cachedCount, totalBytes, downloadAll, RECITER_KEY } from '../core/audio-cache.js';
import { loadMaterials } from '../core/materials.js';
import * as R from '../core/range-logic.js';
import { seekbar } from '../core/seekbar.js';
import * as stage from '../core/stage.js';
import * as E from '../core/echo-logic.js';
import { ear } from '../core/recite.js';
import { loadPauses } from '../core/load.js';
import { log } from '../core/diag.js';

const L = SR;
// read before the address is made canonical (IA-01)
const QUERY = new URLSearchParams(location.search);
const RESUME = QUERY.get('resume') === '1', WANT = QUERY.get('m');
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const main = ui.$('#main');
let mats = [], M = null, prefs, clips = [], items = [], flat = [], total = 0, resume = 0, bar = null, lastSave = 0, busy = false, jump = null;

// VIS-04: the name of the range chosen now (`t`) is kept with it: the hub's «آخر ما استمعت إليه» opens this one (?resume=1)
const savePrefs = () => { prefs.updatedAt = Date.now(); if (M) prefs.t = recLabel(selRecord()); return store.set('range:prefs', prefs); };
const rangeKey = () => `${M.id}|${M.key()}`;

function rebuild() {
  clips = M.build(prefs.tune);
  items = clips.map((c, i) => ({ key: 'range:' + i, it: c.part.it, start: c.start, end: c.end, title: M.label(c.first), artist: M.artist, album: M.album }));
  flat = R.flatEntries(clips); total = R.totalDur(clips); stopsAt.clear();
  M.prepare(flat, () => sync(audio.state()));
}

// ---------- playback ----------
const mine = s => !!s.item && items.includes(s.item);
const pos = s => (mine(s) ? R.rangePos(clips, s.idx, s.abs) : resume);
function current(s) {
  if (!clips.length) return null;
  if (mine(s)) return { i: s.idx, e: R.entryAt(clips[s.idx], s.abs), t: s.abs };
  const at = R.locate(clips, resume); return { i: at.i, e: R.entryAt(clips[at.i], at.t), t: at.t };
}
function play(p = 0) {
  if (!clips.length) return;
  const at = R.locate(clips, p); entered = { i: at.i, t: at.t }; // RNG-40: the reader heard from here
  audio.setRate(prefs.rate); audio.setLoop(!!prefs.loop);
  // AUD-05: inside the tap
  audio.playSequence(items, { start: at.i, from: at.t - clips[at.i].start });
}
function toggle() { guard = null; const s = audio.state(); if (mine(s)) { if (turnOn) goOn(); else audio.toggle(); } else { remember(); play(resume); } if (prefs.echo === 'v' && !mic && !micNo && !s.playing) hearOn(); }
function seekTo(p) {
  const s = audio.state(); p = Math.max(0, Math.min(p, Math.max(0, total - 0.1)));
  if (!mine(s)) { resume = p; sync(s); return; }
  const at = R.locate(clips, p), was = s.playing || !!audio.held(); entered = { i: at.i, t: at.t }; // a move during «الترديد»'s turn goes on playing
  if (at.i === s.idx) { audio.seek(at.t - clips[at.i].start); if (was && !s.playing) audio.resume(); }
  else { play(p); if (!was) audio.pause(); }
}
/** Position in the range just before the first sound of flat entry k. */
const posOf = k => { const x = flat[k]; return k === 0 ? 0 : R.rangePos(clips, x.i, Math.max(clips[x.i].start, x.e.s - 0.1)); };
/** «previous / next» verse or bayt — on the page, in «وضع العرض» and from the lock screen. */
function step(dir) {
  const s = audio.state(); const c = current(s); if (!c) return;
  let k = flat.findIndex(x => x.i === c.i && x.e === c.e);
  // RNG-21: a jump still under way counts from its target — the audio may not have reached it yet (slow connection)
  if (jump && jump.key === rangeKey() && Date.now() < jump.until && Math.abs(pos(s) - jump.p) < 1.5) k = jump.k; else jump = null;
  if (dir < 0 && !jump && c.t - c.e.s > 2) { /* restart this one */ } else k += dir;
  if (k >= flat.length) { if (!prefs.loop) return; k = 0; }
  k = Math.max(0, k);
  const p = posOf(k);
  jump = { k, p, key: rangeKey(), until: Date.now() + 8000 };
  seekTo(p);
}
function setLoop(on) { prefs.loop = on; audio.setLoop(on); savePrefs(); audio.refreshMeta(); const b = ui.$('#loop'); if (b) b.setAttribute('aria-pressed', String(on)); sync(audio.state()); }
/** The range changed (selection or fine-tune): keep playing if it was playing, from `p`. */
function apply(p = 0) {
  const s = audio.state(); const was = mine(s), playing = was && s.playing;
  rebuild(); resume = typeof p === 'function' ? p() : p; p = resume; prefs.pos = null;
  if (playing) { play(p); rememberSoon(); } else if (was) audio.stop();
  summary(); tuneUi(); dlState(); sync(audio.state());
}
function openStage(opener, opts) {
  stage.open({ opener, onToggle: toggle, onPrev: () => step(-1), onNext: () => step(1), onLoop: () => setLoop(!prefs.loop) }, opts);
  sync(audio.state());
}

// ---------- the material (MAT-01) ----------
/** Make material `id` the current one: its own saved choice comes back (MAT-04). */
function useMaterial(id, { silent } = {}) {
  const x = mats.find(y => y.id === id && y.m) || mats.find(y => y.m);
  if (!silent && mine(audio.state())) audio.stop();
  M = x.m; prefs.m = M.id; prefs.sel[M.id] = M.init(prefs.sel[M.id]);
  if ('onOpts' in M) M.onOpts = () => { if (M === x.m) fill(); }; // RNG-04: the verses' opening words arrived
  ui.setNotes(M.notes, M.short);
  audio.useSession(session);
  store.get('ui:tail').then(v => audio.setTail(v ?? TAIL)).catch(() => {});
  store.get('ui:hold').then(audio.setKeep).catch(() => {}); // AUD-53: the way tried on /admin/
  audio.setNav(() => step(-1), () => step(1));
  // AUD-43: the lock screen and a car count the time of the range, not of the file it is read from
  audio.setClock(() => { const s = audio.state(); return mine(s) && total ? { time: pos(s), dur: total } : null; }, seekTo);
}

// ---------- rendering ----------
// HUB-16: the page of a poem is «الاستماع إلى <its short name>» (the name on its hub card), the Quran's «الاستماع والتكرار»
const titleOf = m => (m?.short ? L.titleOf(m.short) : S.titles.range);
function head() {
  ui.$('#head').innerHTML = `<h1 id="title">${esc(titleOf(mats.find(x => x.id === WANT)?.m))}</h1><span class="muted small" id="credit"></span>`;
}
function fill() {
  // RNG-44 (owner 2026-12-22, on «الاستماع إلى التحفة»: «مش عايز اشوف المادة دي خلاص ريداندانت»): the hub's card chose the
  // material; the page offers only its recitations — the Quran's reciters under «القارئ», nothing for the Tuhfa
  const here = kind(M.id), same = mats.filter(x => x.m && kind(x.id) === here), q = here === 'quran';
  ui.$$('[data-mat]').forEach(x => { const m = mats.find(y => y.id === x.dataset.mat); x.setAttribute('aria-pressed', String(x.dataset.mat === M.id)); x.hidden = kind(m.id) !== here; if (q && m.who) x.textContent = m.who; });
  for (const id of ['#matL', '#matG']) ui.$(id).hidden = same.length < 2;
  ui.$('#matL').textContent = q ? L.reciter : L.material;
  const t = titleOf(M); ui.$("#title").textContent = t; document.title = t;
  ui.$('#units').innerHTML = M.units().map(u => `<button type="button" class="chip" data-unit="${u.id}" aria-pressed="${u.id === M.unit}"${u.disabled ? ' disabled' : ''}>${esc(u.label)}</button>`).join('');
  const g = M.group(); ui.$('#groupBox').hidden = !g;
  if (g) { ui.$('#groupL').textContent = g.label; ui.$('#rGroup').innerHTML = g.options.map(o => `<option value="${esc(o.v)}"${o.v === g.value ? ' selected' : ''}>${esc(o.t)}</option>`).join(''); }
  const { l, a, b } = M.picked();
  const opts = sel => l.map((x, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(M.opt(x))}</option>`).join('');
  ui.$('#rFrom').innerHTML = opts(a); ui.$('#rTo').innerHTML = opts(b);
  ui.$('#credit').textContent = M.credit; ui.$('#cover').textContent = M.coverage();
  ui.$('#prevV').setAttribute('aria-label', M.words.prev); ui.$('#nextV').setAttribute('aria-label', M.words.next);
}
function summary() {
  const { l, a, b } = M.picked(), c = M.sum(n(R.selCount(l, a, b)), clock(total));
  ui.$('#sum').textContent = `${c} – ${L.span(M.endName(l[a], 'from'), M.endName(l[b], 'to'))}${b < a ? ' – ' + L.wrap : ''}`;
  // VIS-07: the range in one line, named as «آخر ما استمعت إليه» names it, over its count and length
  ui.$('#pickT').textContent = recLabel(selRecord()); ui.$('#pickS').textContent = c; testLink();
  shiftUi(); recentUi();
}
// ---------- quick selection (RNG-18, RNG-19) ----------
const selRecord = () => ({ m: M.id, ...M.record() });
const sameSel = (x, y) => (x.m === y.m || (isQuran(x.m) && isQuran(y.m))) &&   // AUD-51: one Quran range, whoever recites it
   x.u === y.u && x.a === y.a && x.b === y.b && x.s === y.s;
const recLabel = r => mats.find(x => x.id === r.m)?.m?.recLabel(r) || null;
/** A range that is played goes to the front of «آخر ما استمعت إليه» (8 kept, all materials together). */
function remember() {
  // the name is kept with the entry: the hub's «تابِع» shows it without loading the materials (VIS-04)
  const r = selRecord(), r0 = prefs.recent[0]; r.t = recLabel(r); if (r0 && sameSel(r0, r) && r0.t === r.t) return;
  prefs.recent = [r, ...prefs.recent.filter(x => !sameSel(x, r))].slice(0, 8); savePrefs(); recentUi(false);
}
/** A range chosen while something is playing counts once it has been heard for a moment (not every step of choosing). */
let remT = 0;
function rememberSoon() { clearTimeout(remT); remT = setTimeout(() => { const s = audio.state(); if (mine(s) && s.playing) remember(); }, 2500); }
// a row that was hidden is not opened above the player as it plays (the panel would drop under the finger,
// NFR-FEEL-03): it shows from the next visit
function recentUi(show = true) {
  const box = ui.$('#recent'); if (!box) return; const cur = selRecord();
  // RNG-43 (owner 2026-12-22: «لما اختار التحفة ليه بيعرض عليا القرءان لسه؟»): only the ranges of the material chosen (the Quran: any reciter)
  const here = kind(M.id);
  const chips = prefs.recent.map((r, i) => ({ r, i, t: recLabel(r) })).filter(x => x.t && kind(x.r.m) === here);
  box.hidden = !chips.length || (!show && box.hidden);
  ui.$('#recentChips').innerHTML = chips.map(x => `<button type="button" class="chip" data-recent="${x.i}" aria-pressed="${sameSel(x.r, cur)}">${esc(x.t)}</button>`).join('');
}
// AUD-51 (owner 2026-12-21: «اخترت الحصري و شغلت مدى مما سبق و شغل المنشاوي»): one choice of reciter — the
// Quran chip here and «قارئ المصحف» in Settings are the same (ui:reciter); a recent Quran range plays the reciter chosen now
let reciter = null;
const isQuran = id => mats.find(x => x.id === id)?.type === 'quran';
const kind = id => (isQuran(id) ? 'quran' : id);   // the Quran in any recitation is one material (RNG-43, RNG-44)
const quranNow = () => (isQuran(M?.id) ? M.id : mats.find(x => x.id === reciter && x.m)?.id) || null;
function useRecent(i) {
  const r = prefs.recent[i]; if (!r || !recLabel(r)) return;
  const id = isQuran(r.m) ? quranNow() || r.m : r.m;
  if (id !== M.id) useMaterial(id);
  M.useRecord(r);
  fill(); apply(0); savePrefs(); clearTimeout(remT); remember(); if (!(mine(audio.state()) && audio.state().playing)) play(0);
  toPlayer();
}
/** RNG-20: once the range is chosen («إلى», or a recent range), the player comes into view by itself. */
function toPlayer() {
  const el = ui.$('#pp')?.closest('.now'); if (!el) return; const r = el.getBoundingClientRect();
  if (r.top >= 0 && r.bottom <= innerHeight) return;
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: r.height > innerHeight ? 'start' : 'center' });
}
/** «المدى السابق / التالي»: the same number of items, just before or after, inside the same run. */
function shifted(dir) {
  const { l, a, b } = M.picked(); if (b < a) return null;
  const len = b - a + 1; let lo = a, hi = b; while (lo > 0 && l[lo - 1].run === l[a].run) lo--; while (hi < l.length - 1 && l[hi + 1].run === l[b].run) hi++;
  if (dir < 0 ? a === lo : b === hi) return null;
  return dir < 0 ? [Math.max(lo, a - len), Math.max(lo, a - len) + len - 1] : [Math.min(hi, b + len) - len + 1, Math.min(hi, b + len)];
}
// «اختبرني», and RNG-47 «عن السورة» (the range's first sura; a material without one has no such link)
function testLink() { for (const k of ['Test', 'About']) { const a = ui.$('#to' + k), u = M[k.toLowerCase()]?.(); if (a) { a.hidden = !u; if (u) a.href = u; } } }
function shiftUi() { const p = ui.$('#shPrev'), q = ui.$('#shNext'); if (!p) return; p.disabled = !shifted(-1); q.disabled = !shifted(1); }
function shift(dir, b) { const x = shifted(dir); if (!x) return; const y = stay(b); M.setPicked(x[0], x[1]); fill(); apply(0); savePrefs(); y(); }

// MAT-06: the text of every material whose recitation is not in this build (RNG-46: the range itself is read in
// «وضع العرض» and «المصحف»)
const readHtml = () => mats.filter(x => x.read).map(x => `<details class="panel" data-read="${esc(x.id)}"${x.id === WANT ? ' open' : ''}><summary>${esc(L.readT(x.title))}</summary><div class="txs">${x.read().map((t, i, r) => `${t.head !== r[i - 1]?.head ? `<h3 class="tx-h">${esc(t.head)}</h3>` : ''}<div class="tx"><span class="n">${esc(t.n)}</span>${t.html}</div>`).join('')}</div></details>`).join('');

function render() {
  // RNG-12: no audio in this build — say so, and offer the next step (NFR-FEEL-04)
  if (!M) {
    const K = L.noneLinks;
    main.innerHTML = `<p class="banner" id="none">${esc(L.none)}</p><div class="panel"><p>${esc(L.noneWhy)}</p><div class="row">
      <a class="btn primary" href="${href('random/?due=1')}">${esc(K.due)}</a><a class="btn" href="${href('random/')}">${esc(K.random)}</a><a class="btn" href="${href('')}">${esc(K.home)}</a></div></div>${readHtml()}`;
    return;
  }
  const soon = mats.filter(x => !x.m);
  // VIS-07 (owner 2026-12-23, «زي الصور بالظبط» / «اعملهم»): the range in one line with «غيّر المدى», then the player —
  // the play button between the verse before and after it, then its options and where to go on
  main.innerHTML = `
  <div class="panel pick"><span class="t"><b id="pickT"></b><span class="muted small" id="pickS"></span></span><button type="button" class="btn" id="pickBtn" aria-controls="rangeP">${esc(L.change)}</button></div>
  <div class="nowbar"><div class="now">
    <div class="t"><b id="nowT">${esc(L.idleT)}</b><span class="sub" id="nowS"></span></div>
    <div class="seekrow"><button type="button" class="skip" id="back5" aria-label="${esc(S.listen.back5)}">${esc(S.listen.back5t)}</button>
      <div id="seek" class="track" role="slider" tabindex="0" aria-label="${esc(S.listen.seek)}" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext=""><i class="fill"></i><i class="knob"></i></div>
      <button type="button" class="skip" id="fwd5" aria-label="${esc(S.listen.fwd5)}">${esc(S.listen.fwd5t)}</button></div>
    <div class="times"><span id="tCur">${clock(0)}</span><span id="tDur">${clock(0)}</span></div>
    <div class="ctls"><button type="button" class="rb" id="prevV">${ui.icon('i-prev')}</button><button class="ctl" type="button" id="pp" aria-label="${esc(L.play)}">${ui.icon('i-play')}</button><button type="button" class="rb" id="nextV">${ui.icon('i-next')}</button></div>
    <div class="row echo-turn" id="turn" hidden role="status"><span class="grow" id="turnT"></span><div class="meter"><span id="turnL"></span></div><button type="button" class="btn" id="turnGo">${esc(L.turnGo)}</button></div>
    <div class="chips mn"><button class="chip" type="button" id="loop" aria-pressed="${!!prefs.loop}">${ui.icon('i-repeat')}${esc(S.listen.loop)}</button><button class="chip" type="button" id="speedBtn" aria-expanded="false" aria-controls="speeds" aria-label="${esc(S.listen.speedBtn + ' ' + fmtRate(prefs.rate))}">${esc(fmtRate(prefs.rate))}</button><button class="chip" type="button" id="echoBtn" aria-expanded="false" aria-controls="echoes">${ui.icon('i-echo')}<span></span></button>
    <div class="speeds" id="speeds" role="group" aria-labelledby="spL" hidden><span id="spL">${esc(S.listen.speed)}</span>${SPEEDS.map(r => `<button type="button" class="chip" data-rate="${r}" aria-pressed="${r === prefs.rate}">${esc(fmtRate(r))}</button>`).join('')}</div>
    <div class="speeds" id="echoes" role="group" aria-labelledby="echoL" hidden><span id="echoL">${esc(L.echo)}:</span>${L.echoOpts.map(([v, t]) => `<button type="button" class="chip" data-echo="${v}" aria-pressed="false">${esc(t)}</button>`).join('')}<small>${esc(L.echoHint)}</small></div></div>
  </div></div>
  <div class="now opts"><div class="row tools"><a class="btn" id="toMushaf" href="${href('mushaf/')}" hidden>${ui.icon('i-mushaf')}${esc(L.toMushaf)}</a><a class="btn" id="toTest" hidden>${ui.icon('i-test')}${esc(S.go.test)}</a><a class="btn" id="toAbout" hidden>${esc(S.go.about)}</a></div></div>
  <div class="row"><button type="button" class="btn primary grow" id="stageBtn">${esc(L.stage)}</button></div>
  <section class="panel" id="recent" hidden aria-label="${esc(L.recent)}"><span class="muted small">${esc(L.recent)}</span><div class="chips scroll" id="recentChips"></div></section>
  <section class="panel" id="rangeP" aria-label="${esc(S.titles.range)}">
    <span class="muted small" id="matL">${esc(L.material)}</span>
    <div class="chips" id="matG" role="group" aria-labelledby="matL">${mats.map(x => `<button type="button" class="chip" data-mat="${esc(x.id)}" aria-pressed="false"${x.m ? '' : ' disabled'}>${esc(x.m ? x.m.title : x.title)}</button>`).join('')}</div>
    ${soon.length ? `<span class="muted small" id="matSoon">${esc(L.matSoon(soon.map(x => x.title).join(L.listSep)))}</span>` : ''}
    <span class="muted small" id="unitL">${esc(L.unit)}</span>
    <div class="chips" id="units" role="group" aria-labelledby="unitL"></div>
    <div class="rng" id="groupBox" hidden><label for="rGroup" id="groupL"></label><select id="rGroup" class="grow"></select></div>
    <div class="rng"><label for="rFrom">${esc(L.from)}</label><select id="rFrom" class="grow"></select></div>
    <div class="rng"><label for="rTo">${esc(L.to)}</label><select id="rTo" class="grow"></select></div>
    <div class="row"><button type="button" class="btn grow" id="shPrev">${esc(L.shPrev)}</button><button type="button" class="btn grow" id="shNext">${esc(L.shNext)}</button></div>
    <span class="muted small" id="sum"></span>
  </section>
  <details class="panel" id="tune"><summary>${esc(L.tune)}</summary><p class="muted small">${esc(L.tuneHint)}</p>
    ${[['s', L.tuneStart], ['e', L.tuneEnd]].map(([k, t]) => `<div class="kv"><span>${esc(t)}: <b id="tv-${k}"></b></span><span class="row"><button type="button" class="btn small" data-tune="${k}" data-d="-1" aria-label="${esc(L.earlier(t))}">${esc(L.minus)}</button><button type="button" class="btn small" data-tune="${k}" data-d="1" aria-label="${esc(L.later(t))}">${esc(L.plus)}</button></span></div>`).join('')}
    <div class="row"><button type="button" class="btn small" id="tuneReset">${esc(L.tuneReset)}</button></div></details>
  <div id="dl" class="small"></div>
  <p class="muted small" id="cover"></p>${readHtml()}`;
  fill(); summary(); tuneUi(); dlState(); echoUi(); armEcho();
  bar = seekbar(ui.$('#seek'), {
    now: () => ({ active: clips.length > 0, time: pos(audio.state()), dur: total }),
    seek: seekTo, skip: d => seekTo(pos(audio.state()) + d), text: (t, d) => S.listen.timeOf(clock(t), clock(d)),
    onPaint: (t, d) => { ui.$('#tCur').textContent = clock(t); ui.$('#tDur').textContent = clock(d); }
  });
  sync(audio.state()); pinUi();
}
// VIS-07: the player pinned at the foot of the screen (its place is further down) is drawn whole — rounded, the
// phone's home bar kept clear (.pin) — and its height (--bh) lifts the toasts over it and keeps a focused control
// from hiding under it (scroll-padding)
function pinUi() {
  const nb = ui.$('.nowbar'), de = document.documentElement.style; let on = false;
  const set = () => { nb.classList.toggle('pin', on); de.setProperty('--bh', on ? nb.offsetHeight + 'px' : '0px'); };
  // the root reaches far above the screen: a jump from below it to above it (a link, a focus) is still a change
  new IntersectionObserver(([e]) => { on = !e.isIntersecting && getComputedStyle(nb).position === 'sticky'; set(); }, { rootMargin: '99999px 0px -24px' }).observe(ui.$('.opts'));
  new ResizeObserver(set).observe(nb);
}
function tuneUi() {
  const c0 = clips[0], c1 = clips[clips.length - 1]; if (!c0 || !ui.$('#tv-s')) return;
  const show = d => (d ? L.tuneVal((d > 0 ? '+' : '−') + dec(Math.abs(d))) : L.tuneZero);
  ui.$('#tv-s').textContent = show(prefs.tune[c0.startKey] || 0); ui.$('#tv-e').textContent = show(prefs.tune[c1.endKey] || 0);
  ui.$('#tuneReset').disabled = !prefs.tune[c0.startKey] && !prefs.tune[c1.endKey];
}
async function dlState(progress) {
  const el = ui.$('#dl'); if (!el || busy && !progress) return;
  const parts = [...new Set(clips.map(c => c.part.it))];
  if (progress) { el.textContent = L.dlBusy(n(progress.k), n(progress.n)); return; }
  const key = rangeKey(); const k = await cachedCount(parts); if (key !== rangeKey()) return;
  el.innerHTML = k === parts.length ? esc(L.dlDone) : `<button type="button" class="linkbtn" id="dlBtn">${esc(L.dl(mb(totalBytes(parts))))}</button>`;
}
async function download() {
  if (busy) return; busy = true;
  const parts = [...new Set(clips.map(c => c.part.it))];
  dlState({ k: 0, n: parts.length });
  const r = await downloadAll(parts, { onProgress: p => dlState(p) }).catch(() => ({ failed: 1 }));
  busy = false;
  if (r.error === 'space') ui.toast(L.dlSpace, { error: true }); else if (r.failed) ui.toast(L.dlFail, { error: true });
  dlState();
}

/** Now-playing bar, «وضع العرض» and the lock-screen title follow the audio (RNG-08). */
function sync(s) {
  mushafLink();
  if (!M || !ui.$('#pp')) return;
  const on = mine(s), playing = on && s.playing, c = current(s), p = pos(s);
  const pp = ui.$('#pp'), st = playing ? 'pause' : 'play';
  if (pp.dataset.s !== st) { pp.dataset.s = st; pp.innerHTML = ui.icon('i-' + st); pp.setAttribute('aria-label', playing ? L.pause : L.play); }
  const text = c ? M.label(c.e) : '';
  const title = !c ? L.idleT : playing ? L.nowT(text) : on || p > 0 ? L.pausedT(text) : L.idleT;
  if (ui.$('#nowT').textContent !== title) ui.$('#nowT').textContent = title;
  const sub = c ? M.sub(c.e, prefs.loop) : '';
  if (ui.$('#nowS').textContent !== sub) ui.$('#nowS').textContent = sub;
  bar?.paint(p, total);
  // the lock screen and a car show the opening words of the verse, and where it is (when its text is loaded)
  const md = c && M.media?.(c.e); const mt = md ? md.title : text, ma = md ? md.place : M.artist;
  if (on && c && (s.item.title !== mt || s.item.artist !== ma)) { s.item.title = mt; s.item.artist = ma; audio.refreshMeta(); }
  if (c?.e.bayt) ui.setTuhfaContext(c.e.bayt);
  if (stage.isOpen() && c) { const v = M.view(c.e); stage.show(v); stage.tick({ playing, loop: prefs.loop, frac: total ? p / total : 0, phrase: R.phraseAt(v.times, c.t), t: c.t }); }
  if (on) { resume = p; if (!s.playing || Date.now() - lastSave > 5000) keep(); }
}
/** Remember where the reader is in this range (NFR-FEEL-04). */
// MSH-13: the same range goes on in «المصحف», from the verse being heard (the page there asks for one tap to play)
let mushafOn = false; config().then(c => { mushafOn = !!c.mushaf?.enabled; });
function mushafLink() {
  const a = ui.$('#toMushaf'); if (!a) return; const vs = flat.filter(x => x.e.sura).map(x => x.e); a.hidden = !(mushafOn && vs.length);
  if (a.hidden) return; const k = e => e.sura + ':' + e.aya, c = current(audio.state())?.e;
  a.href = href('mushaf/') + `?from=${k(vs[0])}&to=${k(vs.at(-1))}&at=${c?.sura ? k(c) : k(vs[0])}${prefs.loop ? '&loop=1' : ''}${isQuran(M.id) && mats.filter(x => x.type === 'quran' && x.m).length > 1 ? '&r=' + encodeURIComponent(M.id) : ''}`;
}
function keep() { const v = { k: rangeKey(), p: Math.round(resume * 10) / 10 }; if (prefs.pos?.k === v.k && prefs.pos.p === v.p) return; lastSave = Date.now(); prefs.pos = v; savePrefs(); }

// NFR-FEEL-03: what a control draws again above it (the material's chips, its units) may change in height; the button
// pressed stays under the finger (the page is moved by what changed above it)
function stay(q) {
  const el = () => (typeof q === 'string' ? ui.$(q) : q), y0 = el().getBoundingClientRect().top;
  return () => { const dy = el().getBoundingClientRect().top - y0; if (Math.abs(dy) > 0.5) scrollBy({ top: dy, behavior: 'instant' }); };
}
// ---------- RNG-40 «الترديد»: stop where the reciter stopped; the reader repeats; then on ----------
let mic = null, micAsk = null, micNo = false, turnOn = null, entered = null;
const stopsAt = new Map(), pz = new Map();
const factor = () => (prefs.echo === 'v' ? 1.5 : +prefs.echo || 0);
function stopsOf(i) {
  const c = clips[i]; if (!c) return [];
  const id = c.part?.cues ? c.part.id : null; if (id && !pz.has(id)) { pz.set(id, null); loadPauses(id).then(p => { pz.set(id, p); stopsAt.clear(); }); }
  if (!stopsAt.has(i)) stopsAt.set(i, E.stopsOf(c, (id && pz.get(id)) || null));
  return stopsAt.get(i);
}
function armEcho() {
  stopsAt.clear();
  audio.setHold(prefs.echo && prefs.echo !== '0' ? { next: (i, t) => (mine(audio.state()) ? E.nextStop(stopsOf(i), t)?.at ?? null : null), end: true } : null);
}
// RNG-46 (owner 2026-12-23: «الترديد ممكن يتحط في المشغل ايكون واحدة زي السرعة»): one chip in the player, its mode
// named short beside its icon and in full to a screen reader; its list opens over the player, as the speeds'
function echoUi() {
  const v = String(prefs.echo ?? '0'), b = ui.$('#echoBtn'), on = v !== '0', t = L.echoOpts.find(x => x[0] === v)?.[1] || L.echoOpts[0][1];
  b.lastChild.textContent = on ? L.echoShort[v] : L.echo; b.toggleAttribute('data-on', on); b.setAttribute('aria-label', L.echo + ': ' + t);
  for (const c of ui.$$('[data-echo]')) c.setAttribute('aria-pressed', String(c.dataset.echo === v));
}
/** Open the list of `id` (and close the other), or close both (no id). A list opened from the keyboard takes the focus.
 *  RNG-46: it is never taller than the room above its chip; in large text it scrolls inside itself. */
function menu(id, key) {
  for (const [c, l] of [['speedBtn', 'speeds'], ['echoBtn', 'echoes']]) { const el = ui.$('#' + l), on = l === id && el.hidden; el.hidden = !on; ui.$('#' + c).setAttribute('aria-expanded', String(on)); if (on) el.style.maxBlockSize = Math.max(96, el.parentNode.getBoundingClientRect().top - 16) + 'px'; if (on && key) el.querySelector('[aria-pressed=true]')?.focus(); }
}
function setEcho(v) {
  prefs.echo = v; savePrefs(); echoUi();
  if (v === 'v') { micNo = micLost; hearOn(); } else if (turnOn && mic) { goOn(); hearOff(true); keepOn(true); } else hearOff();
  if (v === '0') goOn(); armEcho();
}
// RNG-41 (owner 2026-12-16, in the car: «فضل يفتح و يقفل بسرعة» and the sound stuck when «الترديد» was turned off):
// the microphone is opened once per «بصوتك»; if the phone takes it away (a car's line, a headset, a call) it is not
// opened again — the turn falls back to the stretch's time and a half, said once — and the recitation that the audio
// session's change paused goes on by itself.
let micLost = false, micHid = false;
function hearOn() {
  if (mic || micAsk || micLost) return;
  micAsk = ear(lost).then(m => { mic = m; micNo = false; turnOn?.vis?.(); if (prefs.echo !== 'v') hearOff(); }, () => { micNo = true; ui.toast(L.echoNoMic); }).finally(() => { micAsk = null; });
}
// RNG-45: an iPhone stops the microphone of a hidden page: not lost, heard again back in view; a recitation the
// reader paused stays paused (keepOn() only guards one that plays)
function lost() { mic = null; if (document.hidden) { log('mic hidden'); micHid = true; return keepOn(); } micLost = micNo = true; ui.toast(L.echoMicLost); const t = !!turnOn; if (t) goOn(); keepOn(t || performance.now() - audio.sysPausedAt() < 2000); }   // paused by the reader: stays paused; by the phone a moment before (car, headset): goes on
/** quiet: the page is being left — nothing to keep playing. */
function hearOff(quiet) { if (!mic) return; mic.close(); mic = null; if (!quiet) keepOn(); }
/** The recitation is playing (or was just let go on): if the audio session's change pauses it within the next moment
 *  (iPhone: at once or a second later), it goes on. A pause by the reader (play/pause) cancels this. */
let guard = null;
function keepOn(go) {
  const s = audio.state(); if (!mine(s) || !(go || s.playing)) return;
  guard = { until: performance.now() + 1500, item: s.item };
  for (const ms of [400, 1200]) setTimeout(guardCheck, ms);
}
function guardCheck() {
  if (!guard || performance.now() > guard.until) { guard = null; return; }
  const n = audio.state(); if (mine(n) && n.item === guard.item && !n.playing && !audio.held() && !turnOn) audio.resume();
}
function endTurn() { if (!turnOn) return; clearTimeout(turnOn.t); clearInterval(turnOn.iv); turnOn = null; ui.$('#turn').hidden = true; }
function goOn() { const was = !!turnOn; endTurn(); if (was || audio.held()) audio.release(); }
audio.on('hold', h => {
  if (!mine(audio.state())) return;
  const c = clips[h.idx]; if (!c) return;
  const st = stopsOf(h.idx), at = h.end ? c.end : h.at;
  let from = Math.max(c.start, entered?.i === h.idx && entered.t < at ? entered.t : 0); for (const x of st) if (x.at < at - 0.05 && x.at > from) from = x.at;
  entered = null; endTurn(); turnOn = {}; const voice = prefs.echo === 'v' && mic, bar = ui.$('#turnL');
  ui.$('#turnT').textContent = voice ? L.turnVoice : L.turn; ui.$('#turn').hidden = false;
  if (voice) {
    const tr = E.turn(), t0 = performance.now(), half = E.waitFor(from, at, prefs.rate, 1.5) * 1000; let last = t0;
    // RNG-45: hidden (the phone locked), the turn takes the stretch's time and a half and the bar stands; back in view
    // the microphone is heard again. Never a dead end: a microphone that went silent still lets the recitation go on
    (turnOn.vis = () => {
      clearInterval(turnOn.iv); clearTimeout(turnOn.t); const v = !document.hidden && mic; last = performance.now(); log('turn', v ? 'voice' : 'hidden');
      if (v) turnOn.iv = setInterval(() => { const now = performance.now(), lv = mic ? mic.level() : 0; const r = tr.feed(lv, Math.min(100, now - last)); last = now; bar.style.inlineSize = Math.min(100, Math.round(lv * 400)) + '%'; if (r === 'done') goOn(); }, 50);
      turnOn.t = setTimeout(goOn, t0 + (v ? Math.max(8e3, 2 * half) : half) - performance.now());
    })();
  } else {
    const ms = E.waitFor(from, at, prefs.rate, factor()) * 1000, t0 = performance.now();
    turnOn.iv = setInterval(() => { bar.style.inlineSize = Math.min(100, Math.round(((performance.now() - t0) / ms) * 100)) + '%'; }, 100);
    turnOn.t = setTimeout(goOn, ms);
  }
});
// the reader moved on by himself (play, a seek, «التالي»): the turn ends
audio.on('change', () => { if (turnOn && !audio.held()) endTurn(); if (guard) setTimeout(guardCheck, 50); });
addEventListener('pagehide', () => { endTurn(); hearOff(true); });
document.addEventListener('visibilitychange', () => { turnOn?.vis?.(); if (!document.hidden && micHid) { micHid = false; if (prefs.echo === 'v') hearOn(); } });

function bind() {
  main.addEventListener('click', e => {
    const b = e.target.closest('button'), mn = e.target.closest('#speeds, #echoes');
    // RNG-46: a list of the player's chips lies over the player — it closes on a choice, and on a tap elsewhere
    if ((b || !mn) && b?.id !== 'speedBtn' && b?.id !== 'echoBtn') { menu(); if (mn && !e.detail) ui.$(mn.id === 'speeds' ? '#speedBtn' : '#echoBtn').focus(); }
    if (!b) return; const d = b.dataset;
    if (b.id === 'pp') return toggle();
    if (d.echo) return setEcho(d.echo);
    if (b.id === 'turnGo') return goOn();
    if (d.recent) return useRecent(+d.recent);
    if (d.mat) { if (d.mat === M.id) return; const y = stay(b); if (isQuran(M.id) && isQuran(d.mat) && prefs.sel[M.id]) prefs.sel[d.mat] = structuredClone(prefs.sel[M.id]); useMaterial(d.mat); fill(); apply(); savePrefs(); if (isQuran(d.mat)) { reciter = d.mat; store.set(RECITER_KEY, d.mat).catch(() => {}); } y(); return; }
    if (b.id === 'pickBtn') { ui.$('#rangeP').scrollIntoView({ behavior: ui.glide() }); return ui.$('#units [aria-pressed=true]')?.focus({ preventScroll: true }); }
    if (b.id === 'shPrev' || b.id === 'shNext') return shift(b.id === 'shPrev' ? -1 : 1, b);
    if (b.id === 'back5') return seekTo(pos(audio.state()) - 5);
    if (b.id === 'fwd5') return seekTo(pos(audio.state()) + 5);
    if (b.id === 'prevV') return step(-1);
    if (b.id === 'nextV') return step(1);
    if (b.id === 'loop') return setLoop(!prefs.loop);
    if (b.id === 'stageBtn') return openStage(b);
    if (b.id === 'speedBtn' || b.id === 'echoBtn') return menu(b.getAttribute('aria-controls'), !e.detail);
    if (d.rate) { prefs.rate = +d.rate; audio.setRate(prefs.rate); ui.$('#speedBtn').textContent = fmtRate(prefs.rate); ui.$('#speedBtn').setAttribute('aria-label', S.listen.speedBtn + ' ' + fmtRate(prefs.rate)); ui.$$('[data-rate]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.rate === prefs.rate))); savePrefs(); return; }
    if (d.unit) { if (d.unit === M.unit) return; const y = stay(`[data-unit="${d.unit}"]`); M.setUnit(d.unit); fill(); apply(); savePrefs(); y(); return; }
    // RNG-09: ±1 s on the start or the end of the range; hear the result at once
    if (d.tune) {
      const key = d.tune === 's' ? clips[0].startKey : clips[clips.length - 1].endKey;
      const v = Math.max(-10, Math.min(10, (prefs.tune[key] || 0) + +d.d));
      if (v) prefs.tune[key] = v; else delete prefs.tune[key];
      // playing: replay the edge that moved
      const s = audio.state(); const held = mine(s) && s.playing ? null : pos(s);
      const y = stay(b);
      apply(() => (held != null ? Math.min(held, Math.max(0, total - 0.1)) : d.tune === 's' ? 0 : Math.max(0, total - 3)));
      savePrefs(); sync(audio.state()); y(); return;
    }
    if (b.id === 'tuneReset') { const y = stay(b); delete prefs.tune[clips[0].startKey]; delete prefs.tune[clips[clips.length - 1].endKey]; apply(0); savePrefs(); y(); return; }
    if (b.id === 'dlBtn') return download();
  });
  main.addEventListener('change', e => {
    const t = e.target;
    if (t.id !== 'rGroup' && t.id !== 'rFrom' && t.id !== 'rTo') return;
    // NFR-FEEL-03: the select changed stays where it was (Safari has no scroll anchoring)
    const y = stay(t); if (t.id === 'rGroup') { M.setGroup(t.value); fill(); apply(); savePrefs(); return y(); }
    // RNG-04: the end the reader did not touch moves so that the range stays ordered and without a gap
    // (owner 2026-12-05: «لما أختار من، خلّي إلى تبقى زي من»): a new «من» starts a new range — «إلى» becomes the same
    const from = +ui.$('#rFrom').value, to = t.id === 'rFrom' ? from : +ui.$('#rTo').value;
    const [a, b] = R.linkEnds(M.list(), from, to, t.id === 'rFrom' ? 'from' : 'to');
    ui.$('#rFrom').value = String(a); ui.$('#rTo').value = String(b);
    M.setPicked(a, b); apply(); savePrefs(); y(); if (t.id === 'rTo') toPlayer();
  });
  // RNG-46: an open list closes on Escape wherever the focus is (the focus back on its chip), on a press anywhere but on
  // it and its chip (header, footer, margins too), and when the focus leaves them both
  const CH = { speeds: '#speedBtn', echoes: '#echoBtn' }, opened = () => Object.keys(CH).find(l => !ui.$('#' + l).hidden);
  const off = (t, l = opened()) => l && t instanceof Element && !t.closest(`#${l}, ${CH[l]}`) && (menu(), true);
  document.addEventListener('keydown', e => { const l = e.key === 'Escape' && opened(); if (l) { menu(); ui.$(CH[l]).focus(); } });
  document.addEventListener('pointerdown', e => off(e.target));
  main.addEventListener('focusout', e => off(e.relatedTarget));
}

/** Preferences written before materials existed (v2.5 and earlier): one Quran choice at the top level. */
function migrate(saved) {
  if (!saved || saved.sel) return saved || {};
  const { unit, P, Q, S: Su, A, recent, ...rest } = saved; const first = mats.find(x => x.type === 'quran')?.id;
  if (!first || !unit) return rest;
  return { ...rest, m: first, sel: { [first]: { unit, P, Q, S: Su, A } }, recent: (recent || []).map(r => ({ m: first, ...r })), pos: rest.pos ? { ...rest.pos, k: `${first}|${rest.pos.k}` } : null };
}

(async () => {
  await ui.initPage({ notes: [] });
  try {
    mats = (await loadMaterials()).filter(x => !x.quiet || x.id === WANT);   // MAT-06a: a poem with no recitation at all is here only when asked for
    // …and then the page is its text alone: named as its text, saying plainly that there is no recitation, with the way
    // back to its matn — not under another material's player, and not «لم يُضَف صوتها بعد»
    const qp = mats.find(x => x.quiet);
    if (qp) { mats = [qp]; ui.setNotes(['tuhfa'], qp.short); const t = L.readT(qp.title);   // GEN-08: the correction mail, by the poem's name
      document.title = t; ui.$('#head').innerHTML = `<h1 id="title">${esc(t)}</h1>`; main.innerHTML = `<p class="muted" id="noRec">${esc(L.noRecitation)}</p><div class="row"><a class="btn primary" href="${href('matn/?m=' + qp.id)}">${esc(L.matnOf(qp.title))}</a></div>${readHtml()}`; return; }
    prefs = Object.assign({ m: null, sel: {}, recent: [], loop: true, rate: 1, tune: {}, pos: null }, migrate(await store.get('range:prefs')));
    delete prefs.text;   // RNG-46: «نص المدى» is gone; its open/closed state is dropped with the next save
    if (!Array.isArray(prefs.recent)) prefs.recent = [];
    head();
    const toRead = () => ui.$('details[data-read][open]')?.scrollIntoView();
    if (!mats.some(x => x.m)) { render(); toRead(); return; }
    // AUD-51: the reciter chosen (here or in Settings) replaces the Quran of the last visit; its choice of verses goes with it
    reciter = await store.get(RECITER_KEY).catch(() => null);
    if (isQuran(prefs.m) && reciter && reciter !== prefs.m && mats.some(x => x.id === reciter && x.m)) { if (prefs.sel[prefs.m]) prefs.sel[reciter] = structuredClone(prefs.sel[prefs.m]); prefs.m = reciter; }
    // a first visit starts with the Quran; HUB-14: «?m=quran» is the Quran of the reciter chosen, «&u=P&a=…&b=…» a range in it
    const want = WANT === 'quran' ? (isQuran(prefs.m) ? prefs.m : mats.find(x => x.id === reciter && x.m)?.id || mats.find(x => x.type === 'quran' && x.m)?.id) : WANT;
    useMaterial(mats.some(x => x.id === want && x.m) ? want : prefs.m || mats.find(x => x.type === 'quran' && x.m)?.id, { silent: true });
    const given = { u: QUERY.get('u'), a: +QUERY.get('a'), b: +(QUERY.get('b') || QUERY.get('a')), ...(QUERY.get('s') ? { s: +QUERY.get('s') } : {}) };
    if (WANT && M.id === want) savePrefs();   // RNG-44: a reload stays on the material the hub's card chose
    const asked = !!given.u && !!M.recLabel(given); if (asked) { M.useRecord(given); savePrefs(); } else if (given.u) ui.toast(L.notRecorded);   // not silently another range
    rebuild();
    if (prefs.pos && prefs.pos.k === rangeKey()) resume = Math.min(prefs.pos.p || 0, Math.max(0, total - 0.1));
    render(); bind(); toRead(); if (asked) toPlayer();
    audio.setRate(prefs.rate); audio.setLoop(!!prefs.loop);
    audio.on('change', sync); audio.on('time', sync);
    audio.on('ended', () => { resume = 0; keep(); sync(audio.state()); });
    // (no write when the page is left: on iPhone a write begun there was never finished and the next page waited for
    // it, DATA-54; the place is kept every five seconds while it plays, and on every pause)
    // RNG-22: «…/range/?resume=1» (a phone automation, a home-screen shortcut) opens straight on the last range with one large ▶
    if (RESUME && clips.length) openStage(ui.$('#stageBtn'), { ready: true });
  } catch (e) { console.error(e); main.innerHTML = `<p class="banner warn" role="alert">${esc(S.loadError)}</p><p><a class="btn" href="">${esc(S.retry)}</a></p>`; }
})();
