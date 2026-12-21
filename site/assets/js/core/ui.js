// Page chrome shared by every page: home link, footer, notes (GEN-08), storage warning (GEN-05),
// offline banner (OFF-24), toasts, inline confirmations (GEN-07), canonical URL (IA-01), SW, analytics.
import { S, ORIGIN, CONTACT } from './strings.ar.js';
import { esc } from './fmt.js';
import { href, here, config, build } from './base.js';
import * as store from './store.js';
import * as platform from './platform.js';
import * as swc from './sw-client.js';
import * as audio from './audio.js';
import { loadAnalytics } from './analytics.js';

export const $ = (sel, root = document) => root.querySelector(sel);
/** How a scroll made by the page moves: at once for a reader who asked for less motion. */
export const glide = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let toastBox = null;
/** role="status" toast (NFR-A11Y-04). opts: {error, sticky, timeout, action:{label, run}} */
export function toast(text, opts = {}) {
  if (!toastBox) { toastBox = document.createElement('div'); toastBox.className = 'toasts'; toastBox.setAttribute('role', 'status'); toastBox.setAttribute('aria-live', 'polite'); document.body.appendChild(toastBox); }
  const key = opts.key || text;
  [...toastBox.children].forEach(c => { if (c.dataset.key === key) c.remove(); });
  const t = document.createElement('div'); t.className = 'toast' + (opts.error ? ' error' : ''); t.dataset.key = key;
  const span = document.createElement('span'); span.textContent = text; t.appendChild(span);
  if (opts.action) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.textContent = opts.action.label; b.addEventListener('click', () => { opts.action.run(); t.remove(); }); t.appendChild(b); }
  toastBox.appendChild(t);
  if (!opts.sticky) setTimeout(() => t.remove(), opts.timeout || 8000);
  return t;
}

/** GEN-07: inline confirmation «امحُ…» + «تراجع». Renders into `box`. */
export function confirmInline(box, text, yesLabel, onYes, { danger = true } = {}) {
  box.innerHTML = `<div class="confirm" role="group"><span>${esc(text)}</span><div class="row"><button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-c="yes">${esc(yesLabel)}</button><button type="button" class="btn" data-c="no">${esc(S.undo)}</button></div></div>`;
  const close = () => { box.innerHTML = ''; };
  box.querySelector('[data-c=yes]').addEventListener('click', async () => { close(); await onYes(); });
  box.querySelector('[data-c=no]').addEventListener('click', close);
  box.querySelector('[data-c=no]').focus();
}

/** Show «نُسخت» on a button for 1.5 s (EX-15, HIS-08). */
export function flash(btn, text) { const old = btn.textContent; btn.textContent = text; setTimeout(() => { btn.textContent = old; }, 1500); }

let tuhfaBayt = null; let notesEl = null; let notesKinds = [];
/** GEN-08: set which content notes the footer shows (once the content kind is known). */
export function setNotes(kinds) { notesKinds = kinds; renderNotes(); }

/** GEN-08 prefill: the bayt currently playing or last revealed. */
export function setTuhfaContext(n) { tuhfaBayt = n; renderNotes(); }

async function renderNotes() {
  if (!notesEl) return;
  const ver = (await build())?.version || (await config()).appVersion || '';
  const parts = [`<p>${esc(S.notes.device)}</p>`];
  if (notesKinds.includes('quran')) parts.push(`<p>${esc(S.notes.mushaf)}</p>`);
  if (notesKinds.includes('tuhfa')) {
    const subject = encodeURIComponent(S.notes.mailSubject);
    const body = encodeURIComponent(S.notes.mailBody(here() + location.search || '/', ver, tuhfaBayt ? String(tuhfaBayt) : ''));
    parts.push(`<p>${esc(S.notes.tuhfa)}: <a href="mailto:${CONTACT}?subject=${subject}&amp;body=${body}">${esc(CONTACT)}</a></p>`);
  }
  notesEl.innerHTML = parts.join('');
}

/** NFR-FEEL-04: a place given by the link (`?p=`) is used once; a reload then comes back where the reader is, not to it. */
export function dropParam(k) { const u = new URL(location.href); if (!u.searchParams.has(k)) return; u.searchParams.delete(k); history.replaceState(history.state, '', u); }

/** Rewrite variants to the canonical URL (IA-01). keep = query params that belong to the canonical form. */
export function canonicalize(keep = []) {
  const u = new URL(location.href);
  let path = u.pathname.replace(/index\.html$/, '');
  const q = new URLSearchParams();
  keep.forEach(k => { if (u.searchParams.has(k)) q.set(k, u.searchParams.get(k)); });
  const qs = q.toString();
  const target = path + (qs ? '?' + qs : '') + u.hash;
  if (target !== u.pathname + u.search + u.hash) history.replaceState(history.state, '', target);
  let link = document.querySelector('link[rel=canonical]');
  if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
  link.href = ORIGIN + '/' + here() + (qs ? '?' + qs : '');
}

/**
 * Common page setup. opts: { notes: ['quran'|'tuhfa'], home: true, keep: [query params] }
 * Returns once storage is ready.
 */
export async function initPage(opts = {}) {
  canonicalize(opts.keep || []);
  // NFR-FEEL, no dead ends (owner 2026-12-08, iPhone: an empty page after leaving a playing range): a page that has
  // not drawn itself after 12 s says so and offers to load again; the number tells where it stopped (1 the device's
  // storage, 2 its data)
  let at = 1;
  // (a link to the page itself: pressing it loads the page again)
  setTimeout(() => { const m = $('#main'); if (m && !m.childElementCount) m.innerHTML = `<a class="btn" role="alert" href="">${esc(S.loadError)} (${at})</a>`; }, 12e3);
  const home = $('#homelink');
  if (home && opts.home !== false) home.innerHTML = `<a href="${href('')}">${esc(S.home)}</a>`;
  const foot = $('#footer');
  if (foot) {
    foot.className = 'stack';
    foot.innerHTML = `<div class="notes" id="notes"></div><nav class="foot" aria-label="${esc(S.site)}"><a href="${href('settings/')}">${esc(S.footer.settings)}</a><a href="${href('about/')}">${esc(S.footer.about)}</a><a href="${href('privacy/')}">${esc(S.footer.privacy)}</a></nav>`;
    notesEl = $('#notes'); notesKinds = opts.notes || []; renderNotes();
  }
  const persistent = await store.ready(); at = 2;
  if (!persistent) { const w = document.createElement('div'); w.className = 'banner warn'; w.setAttribute('role', 'alert'); w.textContent = S.storageBlocked; place(w); }
  // OFF-24 offline banner
  const ob = document.createElement('div'); ob.className = 'banner offline'; ob.setAttribute('role', 'status'); ob.textContent = S.offline; ob.hidden = navigator.onLine !== false;
  place(ob);
  addEventListener('online', () => { ob.hidden = true; }); addEventListener('offline', () => { ob.hidden = false; });
  audio.on('toast', t => toast(t.text, { error: t.error }));
  swc.register({ toast });
  // DATA-53: ask for persistent storage on first run
  if (persistent && !(await store.get('ui:persistAsked'))) { platform.persist(); store.set('ui:persistAsked', { at: Date.now() }); }
  loadAnalytics();
  return persistent;
}

/** Banners live before #main so page renders never wipe them. */
function place(el) { const m = $('#main'); if (m) m.before(el); else document.body.prepend(el); }

/** Throttled refresh on visibility and cross-tab changes (DATA-54). */
export function onRefresh(fn) {
  let t = null; const run = () => { clearTimeout(t); t = setTimeout(fn, 50); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { store.invalidate(); run(); } });
  store.onMessage(m => { if (m && (m.type === 'kv' || m.type === 'events' || m.type === 'wipe')) run(); });
}

// «ملء الشاشة» (NFR-FEEL-08; MSH-17, owner 2026-12-21: «لما اكبر … ياخد الشاشة كاملة و الزراير تختفي و تظهر لما ندوس زي
// شاشة العرض»): the page takes the whole screen and the bars lie over it; they fade after a moment untouched and come
// back on a tap (that tap does nothing else), a key or a focus; a tap on the page around the text hides them at once.
// While «التسميع الحر» or the tafsir is open the bars stay, and the page keeps the room between them (measured).
let barsRO = null, barsMO = null, idleT = null, offIdle = null;
const IDLE_MS = 3000;
export function immBars(on, nav, top) {
  const b = document.body, s = b.style; barsRO?.disconnect(); barsMO?.disconnect(); barsRO = barsMO = null; offIdle?.(); offIdle = null;
  clearTimeout(idleT); if (b.classList.contains('mt-idle')) b.classList.remove('mt-idle');
  if (!on) { for (const v of ['--nb', '--nt', '--bb']) s.removeProperty(v); return; }
  const keep = () => b.classList.contains('mu-free') || b.classList.contains('mu-open');
  const set = () => {
    s.setProperty('--bb', nav.offsetHeight + 'px');
    if (!keep()) { s.removeProperty('--nb'); s.removeProperty('--nt'); return; }
    s.setProperty('--nb', nav.offsetHeight + 'px'); if (top && !top.hidden && top.offsetHeight) s.setProperty('--nt', top.offsetHeight + 'px'); else s.removeProperty('--nt');
  };
  // (a button reached by the keyboard keeps them; one only tapped does not)
  const kbd = () => { const a = document.activeElement; return !!a && (nav.contains(a) || !!top?.contains(a)) && a.matches(':focus-visible'); };
  const sleep = () => { clearTimeout(idleT); if (!keep() && !kbd() && !b.classList.contains('mt-idle')) b.classList.add('mt-idle'); };
  // (classList.remove writes the attribute even when the class is not there, which the observer below would see)
  const wake = () => { if (b.classList.contains('mt-idle')) b.classList.remove('mt-idle'); clearTimeout(idleT); idleT = setTimeout(sleep, IDLE_MS); };
  let swallow = false, later = false;
  // a tap on a word or a button does what it does, and the bars come back after it (not under the finger, where they
  // would take the tap); elsewhere the tap only brings the bars back
  const down = e => {
    const idle = b.classList.contains('mt-idle') && e.isPrimary, act = !!e.target.closest?.('button, a, .w, input, select, [data-b]');
    swallow = idle && !act; later = idle && act; if (!later) wake();
  };
  const click = e => {
    if (later) { later = false; setTimeout(wake, 0); }
    if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); return; }   // the tap that brought the bars back
    if (!keep() && e.target.closest?.('.mt-sp') && !e.target.closest('button, a, .w, input, select, [data-b], [data-bayt]')) sleep();
  };
  const key = () => wake();
  document.addEventListener('pointerdown', down, true); document.addEventListener('click', click, true);
  document.addEventListener('keydown', key, true); document.addEventListener('focusin', key, true);
  offIdle = () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('click', click, true); document.removeEventListener('keydown', key, true); document.removeEventListener('focusin', key, true); };
  set(); barsRO = new ResizeObserver(set); barsRO.observe(nav); if (top) barsRO.observe(top);
  barsMO = new MutationObserver(() => { set(); if (keep()) wake(); }); barsMO.observe(b, { attributes: true, attributeFilter: ['class'] });
  wake();
}
