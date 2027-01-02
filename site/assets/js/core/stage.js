// «وضع العرض» (STG-*): a full-screen view that opens like a video and shows, in large type, what is being
// recited: the current verse (words from the site's Tanzil text, the phrase being heard softly marked) or the
// current bayt (two hemistichs, as everywhere on the site). The page that owns the audio feeds it:
//   open({ opener, onToggle, onPrev, onNext, onLoop, onClose })
//   show({ id, kind: 'q'|'t'|'x', ctx, num, words:[{ t, w }], spans:[[from,to]], vnum, hems:[a,b], note, label })
//   tick({ playing, loop, frac, phrase, t })   close()      isOpen()
// A view may carry t0 / t1 (start and end of its sound, in the seconds `t` is given in) and `times` (start of each
// phrase): the word being heard is then marked (STG-32).
// Text is never cut: the type shrinks to fit, and a verse too long for one screen is shown whole at a comfortable
// size and scrolls, keeping the phrase being recited in the middle (STG-27).
import { SST } from './strings.stage.ar.js';
import { esc } from './fmt.js';
import * as platform from './platform.js';
import * as store from './store.js';
import { isPause } from './refs.js';
import { qdraw } from './qfont.js';

const T = SST;
// rem — Quran never below NFR-TYP-02
const MIN = { q: 1.375, t: 1.1, x: 1.1 };
// STG-23: as large as the screen allows
const MAX = 10, STEP = 0.93, IDLE_MS = 3000;
let memo = false, taf = false, hold = 0, down = null, swiped = false;
const ready = store.get('stage:prefs').then(v => { memo = !!v?.memo; taf = !!v?.taf; }).catch(() => {});
const savePrefs = () => store.set('stage:prefs', { memo, taf, updatedAt: Date.now() }).catch(() => {});
let root = null, cb = null, view = null, phrase = -1, word = -1, lastT = null, playing = false, idleTimer = null, wasIdle = false, wasFull = false, pushed = false, ro = null;
const $ = sel => root.querySelector(sel);
export const isOpen = () => !!root;

function build() {
  const el = document.createElement('div');
  el.className = 'stage'; el.id = 'stage'; el.tabIndex = -1;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', T.title);
  el.innerHTML = `<div class="st-top"><span class="st-ctx" id="stCtx"></span><span class="st-tools fade"><button type="button" class="st-memo" data-st="memo" aria-pressed="false" hidden>${esc(T.memo)}</button><button type="button" class="st-memo" data-st="taf" aria-pressed="false" hidden>${esc(T.tafsir)}</button></span><button type="button" class="st-b fade" data-st="close" aria-label="${esc(T.close)}">✕</button></div>
  <button type="button" class="st-big" data-st="big" aria-label="${esc(T.play)}">▶</button>
  <div class="st-body" id="stBody"><div class="st-text" id="stText" lang="ar"></div></div>
  <div class="st-taf" id="stTaf" lang="ar" hidden><small>${esc(T.tafsirBy)}</small><div></div></div>
  <div class="st-bot">
    <div class="st-ctl fade"><button type="button" class="st-b" data-st="prev" aria-label="${esc(T.prev)}">→</button><button type="button" class="st-b pp" data-st="toggle" aria-label="${esc(T.play)}">▶</button><button type="button" class="st-b" data-st="next" aria-label="${esc(T.next)}">←</button><button type="button" class="st-b" data-st="loop" aria-pressed="false" aria-label="${esc(T.loop)}">↻</button></div>
    <div class="st-sub"><span id="stNum"></span></div>
    <div class="st-bar" aria-hidden="true"><i></i></div></div>`;
  return el;
}

/** Open the view. Must run inside the tap that asked for it (full screen needs a user gesture). */
export function open(handlers, opts = {}) {
  if (root) return;
  cb = handlers; view = null; phrase = -1; word = -1; playing = false; hold = 0; down = null; swiped = false;
  root = build(); document.body.appendChild(root);
  // STG-31: opened by the «resume» link, one large ▶ starts the range
  root.classList.toggle('ready', !!opts.ready);
  const app = document.getElementById('app'); if (app) app.inert = true;
  root.addEventListener('pointerdown', e => { wasIdle = root.classList.contains('idle'); down = e.isPrimary ? { x: e.clientX, y: e.clientY, t: Date.now() } : null; }, true);
  root.addEventListener('pointerup', onUp, true);
  root.addEventListener('pointercancel', () => { down = null; }, true);
  const body = root.querySelector('#stBody'); const held = () => { hold = Date.now() + 4000; };
  body.addEventListener('touchmove', held, { passive: true }); body.addEventListener('wheel', held, { passive: true });
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKey);
  root.addEventListener('focusin', wake);
  addEventListener('popstate', onPop);
  document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
  ro = new ResizeObserver(() => { if (view) relayout(); }); ro.observe($('#stBody'));
  document.fonts?.ready.then(() => { if (root && view) relayout(); });
  try { history.pushState({ ...(history.state || {}), stage: 1 }, ''); pushed = true; } catch { pushed = false; }
  wasFull = false; if (!opts.ready) platform.enterFullscreen(root).then(ok => { wasFull = ok; });
  root.focus({ preventScroll: true });
  ready.then(() => { if (!root) return; if (taf) paintTaf(); if (!memo) return; $('[data-st=memo]').setAttribute('aria-pressed', 'true'); const k = phrase; phrase = -1; mark(Math.max(0, k), lastT); });
  wake();
}

/** Close the view and give the reader back the place they were at (STG-07). */
export function close() {
  if (!root) return;
  // → popstate → teardown
  if (pushed && history.state?.stage) { history.back(); return; }
  teardown();
}
function teardown() {
  if (!root) return;
  const h = cb; clearTimeout(idleTimer);
  removeEventListener('popstate', onPop);
  document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs);
  ro?.disconnect(); ro = null;
  platform.keepAwake(false); platform.exitFullscreen();
  root.remove(); root = null; cb = null; view = null; pushed = false;
  const app = document.getElementById('app'); if (app) app.inert = false;
  h?.opener?.focus?.({ preventScroll: true });
  h?.onClose?.();
}
const onPop = () => { pushed = false; teardown(); };
// Esc in real full screen
const onFs = () => { if (root && wasFull && !platform.fullscreenElement()) { wasFull = false; close(); } };

/** STG-26: a sideways swipe moves to the next (finger to the right, as turning a mushaf page) or previous verse / bayt. */
function onUp(e) {
  const d = down; down = null; if (!d || !cb) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (Math.abs(dx) < 45 || Math.abs(dx) < 1.6 * Math.abs(dy) || Date.now() - d.t > 900) return;
  // the click that may follow is part of the swipe
  swiped = true; setTimeout(() => { swiped = false; }, 350);
  const idle = wasIdle; if (dx > 0) cb.onNext(); else cb.onPrev();
  if (idle) sleep();
}
function onClick(e) {
  if (swiped) { swiped = false; return; }
  const b = e.target.closest('[data-st]');
  // STG-25: a tap on the text shows the controls, or hides them at once
  if (!b) { if (wasIdle) wake(); else sleep(); return; }
  wake();
  const a = b.dataset.st;
  if (a === 'memo') { memo = !memo; savePrefs(); b.setAttribute('aria-pressed', String(memo)); const k = phrase; phrase = -1; mark(Math.max(0, k), lastT); return; }
  if (a === 'taf') { taf = !taf; savePrefs(); paintTaf(); relayout(); return; }
  if (a === 'big' || a === 'toggle') root.classList.remove('ready');
  if (a === 'big') { cb.onToggle(); return; }
  if (a === 'close') close(); else if (a === 'toggle') cb.onToggle(); else if (a === 'prev') cb.onPrev(); else if (a === 'next') cb.onNext(); else if (a === 'loop') cb.onLoop();
}
function onKey(e) {
  wake();
  const onBtn = !!e.target.closest('button');
  if (e.key === 'Escape') { e.preventDefault(); close(); }
  // RTL: left = forward
  else if (e.key === 'ArrowLeft') { e.preventDefault(); cb.onNext(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); cb.onPrev(); }
  else if ((e.key === ' ' || e.key === 'Enter') && !onBtn) { e.preventDefault(); cb.onToggle(); }
}
/** Controls fade while playing and come back on any tap, key or focus (STG-06). */
function wake() { if (!root) return; root.classList.remove('idle'); clearTimeout(idleTimer); if (playing) idleTimer = setTimeout(sleep, IDLE_MS); }
function sleep() { if (!root) return; clearTimeout(idleTimer); root.classList.add('idle'); }

// ---------- content ----------
// DATA-68 / STG-29: a pause sign is part of the text of the word before it (no blank, no line break between); what else
// is not a word (۞, ۩) keeps a no-break space
const drawn = words => words.reduce((out, x) => { if (!x.w && out.length && isPause(x.t)) out[out.length - 1].t += x.t; else out.push({ ...x }); return out; }, []);
const wordHtml = x => `<span class="${x.w ? 'w' : 'w mk'}${memo ? ' hid' : ''}"${x.w ? ` data-w="${x.w}"` : ''}>${x.w ? '' : '\u00A0'}${esc(qdraw(x.t))}</span>`;

/** Show a verse, a bayt or a label. The same `id` again changes nothing. */
export function show(v) {
  if (!root || (view && view.id === v.id)) return;
  view = v; phrase = -1; word = -1; lastT = null; hold = 0;
  const mb = $('[data-st=memo]'); mb.hidden = v.kind !== 'q'; mb.setAttribute('aria-pressed', String(memo));
  paintTaf();
  root.dataset.kind = v.kind;
  $('#stCtx').textContent = v.ctx || ''; $('#stNum').textContent = v.num || '';
  const tx = $('#stText');
  if (v.kind === 'q') tx.innerHTML = drawn(v.words).map((x, i) => (i && x.w ? ' ' : '') + wordHtml(x)).join('') + (v.vnum ? `\u00A0<span class="w vnum" data-w="${v.words.reduce((m, x) => Math.max(m, x.w || 0), 0)}v">${esc(v.vnum)}</span>` : '');
  else if (v.kind === 't') {
    // a bayt: every word of both hemistichs, numbered through
    let k = 0; v.words = []; const hem = h => h.split(' ').filter(Boolean).map(t => { v.words.push({ t, w: ++k }); return `<span class="w" data-w="${k}">${esc(t)}</span>`; }).join(' ');
    tx.innerHTML = `<span class="bayt both"><span class="h">${hem(v.hems[0])}</span><span class="h">${hem(v.hems[1])}${v.note ? ` <span class="review">${esc(v.note)}</span>` : ''}</span></span>`;
    v.spans = [[1, k]];
  }
  else tx.innerHTML = `<span class="st-label">${esc(v.label || '')}</span>`;
  relayout();
  // short fade; off under reduced motion
  tx.classList.remove('in'); void tx.offsetWidth; tx.classList.add('in');
}

/** STG-30: «التفسير الميسر» under the verse, in small type, in its own scrolling box; the verse is fitted in what is left.
 *  STG-35: for a bayt, our explanation with its examples (`tafHtml`, built from escaped text and the Tanzil text). */
function paintTaf() {
  const el = $('#stTaf'), b = $('[data-st=taf]'); const q = view?.kind === 'q', t = q ? view.taf : view?.tafHtml || '';
  b.hidden = !t; b.setAttribute('aria-pressed', String(taf)); b.textContent = q ? T.tafsir : T.sharh;
  const showIt = !!(taf && t);
  if (showIt) {
    el.firstElementChild.textContent = q ? T.tafsirBy : T.sharhBy;
    const sp = el.lastElementChild, k = view.id + ':' + t.length;
    if (sp.dataset.k !== k) { if (q) sp.textContent = t; else sp.innerHTML = t; sp.dataset.k = k; el.scrollTop = 0; }
  }
  el.hidden = !showIt;
}
/** A view's tafsir arrived after it was shown (the file was still loading). */
/** Measured word times of a view arrived after it was shown. */
export function setWords(id, ev) { if (root && view && view.id === id) { view.ev = ev; word = -1; } }
export function setTafsir(id, t) { if (root && view && view.id === id && !view.taf) { view.taf = t; paintTaf(); relayout(); } }
/** STG-35: the explanation of a bayt arrived after it was shown. */
export function setSharh(id, h) { if (root && view && view.id === id && !view.tafHtml) { view.tafHtml = h; paintTaf(); relayout(); } }
const setSize = f => $('#stText').style.setProperty('--fs', f.toFixed(3) + 'rem');
function fits() {
  const b = $('#stBody'), t = $('#stText');
  if (t.scrollHeight > b.clientHeight + 1 || t.scrollWidth > b.clientWidth + 1) return false;
  // a hemistich must not run into the other
  return [...t.querySelectorAll('.h')].every(h => h.scrollWidth <= h.clientWidth + 1);
}
/** Largest size from MAX down to `min` at which the visible text fits; false when even `min` does not. */
function shrink(min) {
  for (let f = MAX; f > min; f *= STEP) { setSize(f); if (fits()) return true; }
  setSize(min); return fits();
}
function relayout() {
  if (!root || !view) return;
  const tx = $('#stText'); const body = $('#stBody'); const kind = view.kind; const min = MIN[kind];
  tx.classList.remove('wrap'); body.classList.remove('scroll'); body.scrollTop = 0;
  if (shrink(min)) { /* the whole text fits on one screen */ }
  // let a hemistich wrap before going smaller
  else if (kind === 't') { tx.classList.add('wrap'); if (!shrink(min)) shrink(0.8); }
  // STG-27: shown whole at a comfortable size; it scrolls and follows the recitation
  else if (kind === 'q') {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    setSize(Math.max(min, Math.min(3.1, Math.sqrt(body.clientWidth * body.clientHeight) / 12 / rem)));
    body.classList.add('scroll');
  }
  else shrink(0.8);
  const keep = phrase; phrase = -1; mark(Math.max(0, keep), lastT);
}
/** Keep the phrase being recited in the middle of a scrolling verse, unless the reader has just scrolled it. */
function follow() {
  const body = $('#stBody'); if (!body.classList.contains('scroll') || Date.now() < hold) return;
  const on = body.querySelectorAll('.w.on'); const first = on[0] || (phrase <= 0 ? body.querySelector('.w') : null); if (!first) return;
  const br = body.getBoundingClientRect(), H = body.clientHeight;
  const a = first.getBoundingClientRect().top - br.top + body.scrollTop, b = (on[on.length - 1] || first).getBoundingClientRect().bottom - br.top + body.scrollTop;
  const top = Math.max(0, Math.min(body.scrollHeight - H, b - a > H * 0.8 ? a - H * 0.12 : (a + b) / 2 - H / 2));
  if (Math.abs(top - body.scrollTop) > 4) body.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
// STG-32: the word being heard. No word timings exist: the time of a phrase is shared among its words by their
// length (letters, longer for a madd or a shadda), which follows the recitation closely enough to read along.
const wLen = w => 1 + w.replace(/[^\u0621-\u064A\u0671]/g, '').length + 1.5 * (w.split('\u0653').length - 1) + 0.5 * (w.split('\u0651').length - 1);
function wordAt(k, t) {
  // STG-34: measured word times win over the estimate; a word number may go back (words repeated after a breath)
  // nothing is marked before the first word is heard, also when «التالي» / «السابق» park the player at a verse's start
  // (owner 2026-12-05: «أول كلمة بتبقى ملونة حتى لو لم تقرأ بعد»)
  if (view.ev && t != null) { let w = -1; for (let i = 0; i < view.ev.length && (i ? view.ev[i] - 0.05 <= t : view.ev[i] + 0.05 < t); i += 2) w = view.ev[i + 1]; return w; }
  const [a, b] = view.spans[k]; const p0 = (k && view.times?.[k]) || view.t0, p1 = view.times?.[k + 1] ?? view.t1;
  if (t != null && t <= p0 + 0.05) return -1;
  if (t == null || !(p1 > p0)) return a;
  const ws = view.words.filter(x => x.w >= a && x.w <= b);
  let f = Math.max(0, Math.min(0.9999, (t - p0) / Math.max(0.2, p1 - p0))) * ws.reduce((m, x) => m + wLen(x.t), 0);
  for (const x of ws) { f -= wLen(x.t); if (f < 0) return x.w; }
  return b;
}
/** Mark the word being recited and bring it into view; with «تسميع» on, what has not been recited yet stays blurred (STG-28). */
function mark(k, t) {
  if (!root || !view || !view.spans) return;
  const span = view.spans[k] || view.spans[0]; if (!span) return; if (!view.spans[k]) k = 0;
  // paused on a view whose words were not heard yet (a jump, «التالي» / «السابق», verse or bayt): no word is marked
  const w = !playing && word < 0 ? -1 : wordAt(k, t);
  if (k === phrase && w === word) return; phrase = k; word = w;
  const tx = $('#stText'); const ws = [...tx.querySelectorAll('.w')];
  let last = 0;
  ws.forEach(el => {
    const n = parseInt(el.dataset.w || '0', 10) || 0; if (n) last = n; const at = n || last; const vn = el.classList.contains('vnum');
    el.classList.toggle('on', at === w && !vn);
    el.classList.toggle('hid', memo && view.kind === 'q' && !vn && at >= span[0]);
  });
  follow();
}

/** Playback state from the owning page, a few times a second. frac = progress 0…1; phrase = index into spans. */
export function tick(s) {
  if (!root) return;
  if (s.playing !== playing) { playing = s.playing; platform.keepAwake(playing); wake(); }
  const pp = $('[data-st=toggle]'); const sym = s.playing ? '⏸' : '▶';
  if (pp.textContent !== sym) { pp.textContent = sym; pp.setAttribute('aria-label', s.playing ? T.pause : T.play); }
  $('[data-st=loop]').setAttribute('aria-pressed', String(!!s.loop));
  $('.st-bar > i').style.setProperty('--w', (Math.max(0, Math.min(1, s.frac || 0)) * 100).toFixed(2) + '%');
  if (s.phrase != null) { lastT = s.t; mark(s.phrase, s.t); }
}
