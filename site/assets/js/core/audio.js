// The audio engine (ARCH-03, AUD-01…15). Exactly one HTMLAudioElement per page (AUD-03).
// AUD-53: while a turn of «الترديد» waits, a second, silent element may sound beside it (setKeep).
// API: play(item), pause(), resume(), seek(t), setRate(r), setLoop(b), playSequence(items), stop(), on(type, fn).
// item = { key, it (manifest item), title, sub, chapterOffsets?, segments?, artist?, album? }
// A CLIP is an item with `start` and `end` (seconds in its file): only that stretch plays (AUD-35). For a clip,
// state().time, state().dur and seek(t) are relative to the clip; state().abs is the time in the file.
// A sequence of clips moves on at `end`: inside the same file without touching `src` (no gap when the next
// clip starts where this one ends), and to another file by changing `src` as for whole items.
import { itemUrl, blobUrl, warm, isCached } from './audio-cache.js';
import { S } from './strings.ar.js';
import { log } from './diag.js';

const et = new EventTarget();
export const on = (type, fn) => { const h = e => fn(e.detail); et.addEventListener(type, h); return () => et.removeEventListener(type, h); };
const emit = (type, detail) => et.dispatchEvent(new CustomEvent(type, { detail }));

let el = null, slowT = null;
const st = { item: null, seq: null, idx: 0, playing: false, rate: 1, loop: false, recovered: false, blob: null, retried: false };
const isClip = item => !!item && item.end != null;
// AUD-38: right after `src` changes some browsers (Safari) still report the old file's position; until the new
// file's metadata is loaded the position is the one asked for, and no clip is ended on that stale value.
const abs = () => (el ? (sil != null ? sil : st.loading ? st.want || 0 : el.currentTime) : 0);
const rel = () => (isClip(st.item) ? Math.max(0, Math.min(abs() - st.item.start, st.item.end - st.item.start)) : abs());
export const state = () => ({ item: st.item, seq: st.seq, idx: st.idx, playing: st.playing && !!el && !el.paused && sil == null, rate: st.rate, loop: st.loop, time: rel(), abs: abs(), dur: duration() });
export const isPlaying = () => st.playing;
// TST-21: ended → playing gaps (ms)
let lastEnded = 0; export const gaps = [];

function media() {
  if (el) return el;
  el = document.createElement('audio');
  el.preload = 'auto'; el.setAttribute('playsinline', ''); el.setAttribute('webkit-playsinline', '');
  el.className = 'sr-only';
  document.body.appendChild(el);
  // AUD-02; RNG-41: not while «الترديد» listens (the microphone opened before the first play would be taken away)
  try { const a = navigator.audioSession; if (a && a.type !== 'play-and-record') { const w = a.type; a.type = 'playback'; log('session', `${w}>${a.type}`); } } catch { /* AUD-02 */ }
  // AUD-53 «silent1»: the silent clip in this element is not the recitation playing
  el.addEventListener('playing', () => { if (sil != null) return; if (lastEnded) { gaps.push(performance.now() - lastEnded); lastEnded = 0; } st.playing = true; startPoll(); emit('change', state()); posState(); refit(); });
  // a seek asked for before the file could seek can be lost (it then plays from 0): ask again once it plays
  el.addEventListener('timeupdate', refit);
  // REC-20: a pause the page did not ask for (a call, the system, the lock screen) goes to the device's log
  // AUD-53 (review 2026-12-23): «silent1» — the system pausing the silence during a turn ends the turn, as below
  el.addEventListener('pause', () => { const sys = !asked && !el.ended; if (sys) { sysAt = performance.now(); log('pause', `${el.currentTime.toFixed(1)} ${document.visibilityState}`); } asked = 0; disarm(); still(); if (sys && kOn && sil != null) pause(); });
  // iPhone: after an interruption (a call, the car, the lock screen) the system may resume the sound without a
  // «playing» event; whatever follows the audio (the page, «وضع العرض») must not stay on where it stopped
  const wake = () => { if (sil == null && !el.paused && !timer) { st.playing = true; startPoll(); emit('change', state()); posState(); } };
  el.addEventListener('play', wake); el.addEventListener('timeupdate', wake);
  document.addEventListener('visibilitychange', () => { log('vis', `${document.visibilityState} ${el.paused ? 'paused' : 'playing'}${st.held ? ' held' : ''}`); if (document.visibilityState === 'visible' && st.item) { wake(); emit('time', state()); } });
  el.addEventListener('ended', onEnded);
  // REC-20: a new source drops a pause event still queued (stop(), a change of file): the next pause is not the page's
  el.addEventListener('emptied', () => { asked = 0; });
  el.addEventListener('error', () => { if (st.item && sil == null) mediaError(); });
  el.addEventListener('loadedmetadata', () => { st.loading = null; applyRate(); emit('change', state()); posState(); });
  // AUD-39: tell the listener when the connection keeps the audio waiting
  const slow = () => { if (!st.item || slowT) return; slowT = setTimeout(() => { slowT = null; if (st.item && el && !el.paused && el.readyState < 3) emit('toast', { text: navigator.onLine === false ? S.notCached : S.slowNet }); }, 1500); };
  const quick = () => { clearTimeout(slowT); slowT = null; };
  el.addEventListener('waiting', slow); el.addEventListener('stalled', () => { if (el.readyState < 3) slow(); });
  for (const ev of ['playing', 'canplay', 'pause', 'emptied']) el.addEventListener(ev, quick);
  el.addEventListener('ratechange', () => { disarm(); posState(); });
  el.addEventListener('timeupdate', clipWatch);
  // AUD-48: a page left while it plays lets go of its sound. On iPhone the next page otherwise waited without end for
  // its first files while the service worker still fed the old page's player (owner 2026-12-07: the hub came up
  // empty). A page brought back from the back-forward cache has lost its sound: it is loaded again, on its range.
  let left = false;
  addEventListener('pagehide', () => { if (!st.item) return; left = true; try { keep(0, 'leave'); halt(); el.removeAttribute('src'); el.load(); } catch { /* going anyway */ } });
  addEventListener('pageshow', e => { if (e.persisted && left) location.reload(); });
  initSession();
  return el;
}
function duration() { if (isClip(st.item)) return st.item.end - st.item.start; const d = el?.duration; return Number.isFinite(d) && d > 0 ? d : (st.item?.it?.dur || 0); }

function applyRate() {
  const a = el; if (!a) return;
  a.defaultPlaybackRate = st.rate; a.playbackRate = st.rate;
  // AUD-09
  a.preservesPitch = true; a.webkitPreservesPitch = true; a.mozPreservesPitch = true;
}
function revokeBlob() { if (st.blob) { URL.revokeObjectURL(st.blob); st.blob = null; } }

/** AUD-05: src + play() run synchronously inside the caller's tap handler. `from` is relative to a clip's start. */
function start(item, from = 0) {
  keep(0, 'start'); st.held = null; st.heldAt = null; if (!hold) st.pass = false;
  const a = media(); unlock();
  // the file is already loaded (AUD-35)
  const same = !!st.item && st.item.it === item.it && isClip(item) && !!a.currentSrc && !a.error;
  const at = (item.start || 0) + from;
  disarm();
  st.item = item; st.recovered = false; st.retried = false; st.want = at; st.fit = at; st.fitTried = false;
  a.loop = !!(st.loop && !st.seq && !isClip(item));
  if (same) { if (Math.abs(a.currentTime - at) > 0.3) a.currentTime = at; }
  else {
    revokeBlob();
    st.loading = item;
    a.src = itemUrl(item.it);
    if (at) { try { a.currentTime = at; } catch { /* set after metadata */ } a.addEventListener('loadedmetadata', () => { if (st.item === item && Math.abs(a.currentTime - st.want) > 0.5) a.currentTime = st.want; }, { once: true }); }
  }
  applyRate();
  const p = same && !a.paused ? null : a.play();
  emit('item', item); emit('change', state()); meta();
  if (p && p.catch) p.catch(err => {
    // handled by the error event
    if (a.error) return;
    if (err && err.name === 'AbortError') return;
    if (!st.retried) { st.retried = true; a.addEventListener('canplay', () => { if (st.item === item) a.play().catch(() => fail(item)); }, { once: true }); }
  });
  if (same) return;
  // OFF-06
  warm(item.it);
  if (navigator.onLine === false) isCached(item.it).then(c => { if (!c && st.item === item) emit('toast', { text: S.notCached }); });
}

/** AUD-06: on a media error, play from a blob URL at the same position; then give up with a toast. */
async function mediaError(pos = el?.currentTime || st.want || 0) {
  const item = st.item; if (!item) return; log('mediaError', `${el?.error?.code ?? '-'} ${(+pos).toFixed(1)}${st.blob ? ' blob' : ''}`);
  if (st.blob) return fail(item);
  try {
    const b = await blobUrl(item.it);
    if (st.item !== item) { URL.revokeObjectURL(b); return; }
    st.blob = b; st.loading = item; st.want = pos; el.src = b; applyRate();
    el.addEventListener('loadedmetadata', () => { try { el.currentTime = pos; } catch { /* ignore */ } }, { once: true });
    await el.play();
  } catch { fail(item); }
}
function fail(item) {
  if (st.item !== item) return;
  st.loading = null;
  st.playing = false; st.item = null; st.seq = null; stopPoll();
  emit('toast', { text: navigator.onLine === false ? S.notCached : S.audioError, error: true });
  emit('change', state());
}

function onEnded() {
  const item = st.item; if (!item) return;
  const d = item.it?.dur || duration();
  // AUD-07: early end (e.g. a broken range response): reload from a blob, seek, resume — once per item.
  if (d && el.currentTime < d - 1.5 && !st.recovered) { st.recovered = true; const pos = el.currentTime; st.blob = null; mediaError(pos); return; }
  if (isClip(item)) return clipEnd();
  lastEnded = performance.now();
  if (st.seq) {
    let i = st.idx + 1;
    if (i >= st.seq.length) { if (!st.loop) return finish(); i = 0; }
    st.idx = i; start(st.seq[i]); prefetchNext(); return; // AUD-03: change src inside `ended`
  }
  finish();
}
/** AUD-35: a clip reached its `end` — next clip, the same range again (loop), or stop at the end of the range. */
let clipTimer = null;
function clipEnd() {
  disarm(); if (st.held) return; // a queued «ended» after the end hold
  // RNG-40: «الترديد» holds at the end of the clip too, and goes on from the next one when released
  if (hold?.end && !st.held && !st.pass) { halt(); st.held = { end: true }; st.holdT = Date.now(); log('hold end'); keep(1); emit('hold', { idx: st.idx, at: st.item.end, end: true }); return; }
  st.held = null; st.pass = false;
  const seq = st.seq;
  if (seq) {
    let i = st.idx + 1;
    if (i >= seq.length) { if (!st.loop) return clipStop(); i = 0; }
    st.idx = i; if (seq[i].it !== st.item.it) lastEnded = performance.now();
    start(seq[i]); prefetchNext(); return;
  }
  if (st.loop) return start(st.item);
  clipStop();
}
function clipStop() { halt(); finish(); }
// REC-20: the page's own pauses, so that the others can be told apart
let asked = 0; const halt = () => { if (!el.paused) asked = 1; el.pause(); };
const disarm = () => { clearTimeout(clipTimer); clipTimer = null; clearTimeout(holdTimer); holdTimer = null; };
// RNG-40 «الترديد»: setHold({ next(idx, t) → time of the next stop in clip idx after t (or null), end: hold at a clip's
// end too }) — the player pauses there and emits 'hold' { idx, at, end }; release() goes on (from the next clip after
// an end). setHold(null) turns it off. Pressing play while held goes on the same way.
let hold = null, holdTimer = null;
// AUD-53 (plan 2026-12-22 step 2; owner 2026-12-23: on his locked iPhone only «الترديد» stops the sound): a page with
// nothing sounding is suspended within seconds when the phone is locked, so the turn's timer never fired. While a turn
// waits the page keeps sounding: `silent2` (default) a second element loops a silent clip, the recitation's own stays
// paused at its place; `silent1` the same element plays it and goes back to its place after; `timer` nothing (before
// AUD-53). Chosen on /admin/ «تجربة الشاشة المقفلة» (kv `ui:hold`) until the owner's trial picks one; each logged.
// The lock screen says «playing» only while the silence really sounds (held.s; not with `timer`).
// AUD-53 (review 2026-12-23): battery — a turn that sounds silence longer than KEEP_MAX (nothing let it go on) ends
// as a pause, logged «keep cap»
let keepM = 'silent2', ka = null, ku = 0, kn = '', kOn = 0, kp = 0, kT = 0, sil = null; const KEEP_MAX = 3 * 60e3;
export const setKeep = m => { keepM = m || 'silent2'; };
// the player is not playing: also when a change of `src` dropped the queued «pause» event (silent1)
function still() { st.playing = false; stopPoll(); emit('change', state()); posState(); }
// iPhone refuses play() to an element never started in a tap: the second element is made once and started (then
// paused) inside the reader's tap on play — start(), resume(), «الترديد» turned on — and serves every turn after
// REC-20: the system pausing the silence during a turn goes to the log. AUD-53 (review 2026-12-23): and ends the turn
// as the reader's pause does — the recitation stays paused. Else the turn's timer let it go on by itself after a call,
// Siri, headphones pulled out or a car gone, perhaps on the phone's speaker.
const kStop = () => { if (ka && !ka.paused) { kp = 1; ka.pause(); } };
const mk = u => (ka ||= Object.assign(new Audio(u), { loop: true, onpause: () => { if (kp) kp = 0; else if (kOn) { log('pause keep', document.visibilityState); pause(); } } }));
function unlock() {
  try {
    if (ku || keepM !== 'silent2' || !hold) return; const u = sess?.silence(); if (!u) return;
    ku = 1; mk(u).play().then(() => { if (!kOn) kStop(); log('keep unlock'); }, e => { if (e.name === 'NotAllowedError') ku = 0; if (kn !== e.name) log('keep unlock no', kn = e.name); });
  } catch { /* never in the way of the recitation */ }
}
function keep(on, why) {
  try {
    // REC-20: a turn ended by a seek, a stop, another item or the reader's pause, not by release()
    if (!on && st.held && !st.held.p) log('release', `${Date.now() - st.holdT} ${why}`);
    if (on) {
      const u = keepM !== 'timer' && sess?.silence(); if (!u) return log('keep', keepM);
      kOn = 1; st.held.s = 1; clearTimeout(kT); kT = setTimeout(() => { if (kOn) { log('keep cap'); pause(); } }, KEEP_MAX);
      if (keepM === 'silent1') { sil = el.currentTime; el.src = u; el.loop = true; still(); } else document.body.append(mk(u));
      (sil != null ? el : ka).play().then(() => log('keep', keepM), e => { log('keep no', e.name); if (st.held) { st.held.s = 0; posState(); } });
    } else if (kOn) {
      kOn = 0; clearTimeout(kT); log('keep off'); if (ka?.isConnected) { kStop(); ka.remove(); }
      const p = sil; sil = null; if (p == null || !st.item) return;
      halt(); el.loop = false; st.loading = st.item; st.want = p; el.src = st.blob || itemUrl(st.item.it);
      try { el.currentTime = p; } catch { /* after metadata */ } el.addEventListener('loadedmetadata', () => { el.currentTime = st.want; }, { once: true });
      still();
    }
  } catch { /* never in the way of the recitation */ }
}
function holdAt(at) { disarm(); halt(); st.holdT = Date.now(); log('hold', at.toFixed(1)); st.held = { at }; st.heldAt = at; keep(1); emit('hold', { idx: st.idx, at, end: false }); }
export const setHold = h => { hold = h || null; unlock(); if (!hold) { keep(0, 'off'); st.held = null; st.pass = false; st.heldAt = null; } };
// a turn the reader paused (the lock screen's pause) is over for the page; play goes on as «أكمل»
/** RNG-41: when the phone (not the page) last paused the recitation — a car or headset takes the microphone a moment after. */
let sysAt = -1e9;
export const sysPausedAt = () => sysAt;
export const held = () => (st.held?.p ? null : st.held);
export function release() { const h = st.held; if (!h) return play1(); st.held = null; keep(0); log('release', Date.now() - st.holdT); if (h.end) { if (st.item) { st.pass = true; clipEnd(); } } else play1(); }
/**
 * Ends a clip exactly at `end`. `timeupdate` alone is too coarse (up to 250 ms late: the next verse's first sound
 * would be heard), so once less than half a second of playing time is left a one-shot timer is set for exactly that
 * time. It is cleared on pause, seek and clip change. The check on `timeupdate` and on the poll stays as the
 * fallback where timers are throttled (background tabs).
 */
function refit() {
  if (sil != null) return;
  // a seek into a file that cannot be sought stays «seeking» for ever: that case is handled below
  const it = st.item; if (!isClip(it) || st.fit == null || (el.seeking && el.seekable.length) || st.loading) return;
  const w = st.fit, t = el.currentTime;
  // inside the clip: the seek held once the sound has moved on from where it was asked (a browser can report the
  // asked time before the seek is done, and then play from 0)
  if (!(t < it.start - 1 || t > it.end + 1)) { if (t > w + 0.3) st.fit = null; return; }
  // a server that does not answer Range requests (the first visit, before the service worker serves the file):
  // the start of the clip cannot be sought yet, so the clip plays from the whole file as a blob (AUD-06), muted till then
  const can = [...Array(el.seekable.length).keys()].some(i => el.seekable.start(i) <= w && w <= el.seekable.end(i));
  if (can && !st.fitTried) { st.fitTried = true; el.currentTime = w; return; }
  st.fit = null; if (!st.blob) { el.muted = true; mediaError(w).finally(() => { el.muted = false; }); }
}
// AUD-47: a phone goes on sounding for a moment after it is told to pause, so the first sound of the next verse was
// heard at the end of a clip (owner 2026-12-06, on his phone's own speaker). A clip is therefore ended `tail` seconds
// of real time early; the value is the device's (measured by ear on /admin/, kept as `ui:tail`).
let tail = 0; export const setTail = v => { tail = Math.max(0, Math.min(1, +v || 0)); };
function clipWatch() {
  const item = st.item; if (sil != null || !isClip(item) || !el || el.paused || el.seeking || st.loading) return;
  // RNG-40: a stop inside the clip (where the reciter stopped), with the same one-shot timer as the clip's end
  const h = hold?.next(st.idx, Math.max(el.currentTime, st.heldAt ?? 0));
  if (h != null && h < item.end) {
    const r = (h - el.currentTime) / (el.playbackRate || 1) - tail;
    if (r <= 0) return holdAt(h);
    if (r < 0.5 && !holdTimer) holdTimer = setTimeout(() => { holdTimer = null; if (st.item === item && !el.paused) holdAt(h); }, r * 1000);
  }
  const rem = (item.end - el.currentTime) / (el.playbackRate || 1) - tail;
  if (rem <= 0) return clipEnd();
  if (rem < 0.5 && !clipTimer) clipTimer = setTimeout(() => { clipTimer = null; if (st.item === item && !el.paused) clipEnd(); }, rem * 1000);
}
function finish() { keep(0, 'end'); st.held = null; st.pass = false; st.heldAt = null; st.playing = false; st.item = null; st.seq = null; stopPoll(); emit('change', state()); emit('ended'); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none'; }
// AUD-11
function prefetchNext() { if (!st.seq) return; for (let k = 1; k <= (isClip(st.item) ? 1 : 3); k++) { const x = st.seq[(st.idx + k) % st.seq.length]; if (x && (st.idx + k < st.seq.length || st.loop)) warm(x.it); } }

// ---------- public API ----------
export function play(item, opts = {}) { st.seq = null; st.idx = 0; start(item, opts.from || 0); }
export function playSequence(items, opts = {}) { if (!items.length) return; st.seq = items; st.idx = opts.start || 0; start(items[st.idx], opts.from || 0); prefetchNext(); }
export function pause() { if (st.held) { keep(0, 'pause'); st.held.p = 1; emit('change', state()); posState(); } if (el) halt(); }
function play1() { if (el && st.item) { const p = el.play(); if (p) p.catch(() => mediaError()); } }
export function resume() { unlock(); if (st.held) return release(); play1(); }
export function toggle() { if (st.playing) pause(); else resume(); }
export function stop() { keep(0, 'stop'); st.loading = null; if (el) { halt(); el.removeAttribute('src'); el.load(); } revokeBlob(); finish(); }
export function seek(t) {
  if (!el || !st.item) return; keep(0, 'seek'); st.held = null; st.heldAt = null;
  const d = duration(); t = Math.max(0, Math.min(t, Math.max(0, d - 0.1))) + (isClip(st.item) ? st.item.start : 0);
  disarm();
  const s = el.seekable; let ok = !s || s.length === 0;
  for (let i = 0; s && i < s.length; i++) if (t >= s.start(i) && t <= s.end(i)) ok = true;
  // AUD-10
  if (!ok && !st.blob) { mediaError(t); return; }
  st.want = t; el.currentTime = t; emit('change', state()); posState();
}
// the lock screen's ±5 s: on the page's own clock (AUD-43: the range's, as its ±5 buttons); a turn of «الترديد» it ends
// goes on, as «التالي»
export const skip = d => { const c = clock?.now(), h = held(); if (c && clock.seek) return clock.seek(c.time + d); seek(rel() + d); if (h) play1(); };
export function setRate(r) { st.rate = r; applyRate(); emit('change', state()); }
export function setLoop(b) { st.loop = !!b; if (el) el.loop = !!(st.loop && !st.seq && !isClip(st.item)); emit('change', state()); }
/** A page may take over «previous / next» (the lock screen's buttons too): setNav(prevFn, nextFn); setNav() restores the default. */
let nav = null; export const setNav = (p, n) => { nav = p && n ? { p, n } : null; };
/** AUD-43: a page that plays a range over several clips gives the lock screen and a car the range's own clock:
 *  setClock(() => ({ time, dur }), seekFn); setClock() restores the clip's. */
let clock = null; export const setClock = (now, seekFn) => { clock = now ? { now, seek: seekFn } : null; };
export function next() { if (nav) return nav.n(); if (st.seq) { const i = Math.min(st.seq.length - 1, st.idx + 1); st.idx = i; start(st.seq[i]); } else if (st.item?.chapterOffsets) jumpChapter(1); }
export function prev() { if (nav) return nav.p(); if (st.seq) { const i = Math.max(0, st.idx - 1); st.idx = i; start(st.seq[i]); } else if (st.item?.chapterOffsets) jumpChapter(-1); }
function jumpChapter(dir) {
  const offs = st.item.chapterOffsets, t = el.currentTime;
  let i = offs.findIndex((o, k) => t >= o && (k === offs.length - 1 || t < offs[k + 1]));
  i = Math.max(0, Math.min(offs.length - 1, i + dir)); seek(offs[i] + 0.01);
}

// ---------- polling (AUD-13): ≥ 4 updates/s while playing, none when idle ----------
let timer = null;
function startPoll() { if (!timer) timer = setInterval(() => { clipWatch(); emit('time', state()); }, 200); }
function stopPoll() { clearInterval(timer); timer = null; emit('time', state()); }

// ---------- Media Session (AUD-14): core/audio-session.js, given by the page that wants it (useSession), so
// that a page which only plays an answer stays inside its size budget ----------
let sess = null, mkSess = null;
export const useSession = make => { mkSess = make; };
function initSession() {
  if (mkSess) sess = mkSess({ st, el: () => el, artwork: () => null, clock: () => clock, duration, rel, resume, pause, stop, skip, prev, next, seek });
}
const meta = () => sess?.meta(), posState = () => sess?.pos();
export const refreshMeta = meta;
