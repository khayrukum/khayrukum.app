// «ملء الشاشة» of «المصحف» and «تحفة الأطفال» (kept apart from ui.js: only these two pages load it)
// «ملء الشاشة» (NFR-FEEL-08; MSH-17, owner 2026-12-21: «لما اكبر … ياخد الشاشة كاملة و الزراير تختفي و تظهر لما ندوس زي
// شاشة العرض»): the page takes the whole screen and its controls lie over it; they fade after a moment untouched and
// come back on a tap (that tap does nothing else; a swipe or a scroll is not a tap), a key or a focus; a tap on the
// page around the text hides them at once.
// MSH-22 (owner 2026-12-26: «و الزراير كبيرة و فوق و تحت»): the controls are one strip at the foot (`nav`), or — on a
// phone held sideways, in «المصحف» — buttons beside the pages, when `nav` itself is 0 px high.
// While «التسميع الحر» or the tafsir is open they stay, and the page keeps the room above the strip (measured).
import * as store from './store.js';
import { icon } from './ui.js';
// The two faces of «المصحف» and of a matn's page, the same by the same rules (NFR-FEEL-11, MSH-21, MTN-13): two are
// shown in a view WIDE; SQUAT is a view too short for a page (a phone held sideways, a short wide window); AUTO is such
// a phone, always in the layout of «ملء الشاشة»; SIDE has room for the controls beside the faces (MSH-22).
export const WIDE = '(min-width:47.5em),(min-aspect-ratio:11/10)', SQUAT = '(min-aspect-ratio:11/10) and (max-height:31.24em)',
  AUTO = SQUAT + ' and (pointer:coarse)', SIDE = '(min-aspect-ratio:8/5) and (max-height:31.24em)';
/** In a SQUAT view the faces are fitted to the height between the phone's own margins and centred; in «ملء الشاشة»
 * (`full`) that is the screen. Cleared on every other view. Set here: the stylesheet is at its budget. */
export function faceRoom(sp, full) {
  const q = matchMedia(SQUAT).matches, h = '(100dvh - var(--st) - var(--sb))', s = sp.style;
  s.blockSize = q && !full ? `calc${h}` : ''; s.alignItems = q && !full ? 'center' : ''; s.paddingLeft = q && full ? 'var(--sl)' : ''; s.paddingRight = q && full ? 'var(--sr)' : '';
  for (const pg of sp.querySelectorAll('.mt-pg')) pg.style.maxInlineSize = q ? `calc(${h}*.64)` : '';
  return q;
}
/** A sheet over the two faces' full width (`on`: the signs stand beside them), and never over a sign. */
export function between(el, on) {
  const t = el.style, v = on ? '.9rem' : '';
  // (the faces are centred between the phone's own margins: `faceRoom`)
  const edge = (to, side) => `max(50vw - (100dvh - var(--st) - var(--sb))*.64 ${to} (var(--sl) - var(--sr))/2, max(.75rem,var(${side})) + 4.5rem)`;
  t.left = on ? edge('+', '--sl') : ''; t.right = on ? edge('-', '--sr') : ''; t.paddingInline = v; t.paddingBlockEnd = on ? 'calc(.6rem + var(--sb))' : ''; t.borderInline = on ? 'var(--l1)' : '';
}
/** The type held in its box, by construction (MSH-21, MTN-13): every shown `sel` in `sp` is measured as drawn — by
 * where its letters are, not by `scrollWidth`, which need not count what passes an RTL box on the left, and not by a
 * width worked out at another size, since small type need not be a large one scaled down — and `shrink([el, share])`
 * of those over `most` of their box, again until none is (`meas`: unjustified while measured). All before a frame. */
export function holds(sp, sel, most, shrink) {
  const rg = document.createRange(); sp.classList.add('meas');
  for (let i = 0; i < 8; i++) {
    const over = [];
    for (const x of sp.querySelectorAll(sel)) {
      if (!x.offsetParent) continue;
      rg.selectNodeContents(x); const share = rg.getBoundingClientRect().width / (x.getBoundingClientRect().width || 1);
      if (share > most) over.push([x, share]);
    }
    if (!over.length) break;
    shrink(over);
  }
  sp.classList.remove('meas');
}
/** The faces' box changed (the browser's bar came or went, a sheet made room): the type is fitted to it again. */
export function boxed(sp, again) {
  let was = '';
  if (window.ResizeObserver) new ResizeObserver(([e]) => { const b = `${e.contentRect.width}x${e.contentRect.height}`; if (b !== was) { was = b; again(); } }).observe(sp);
}
/** A resize, in two kinds: `all` when the width or the number of faces changed (a turn, a window made narrower);
 * `part` for a height alone — a phone browser's own bar coming or going while the reader scrolls, which must move
 * nothing. */
export function resized(all, part) {
  const key = () => document.documentElement.clientWidth + ' ' + matchMedia(WIDE).matches;
  let was = key(), t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { const k = key(), same = k === was; was = k; (same ? part : all)(); }, 120); });
}
/** The strip's words, never cut (MSH-22): what would not fit in its two lines is said short (beside the faces the chip
 * has its own padding under the words: two lines there are whole). */
export function said(el, whole, short) {
  el.textContent = whole;
  if (el.scrollHeight > el.clientHeight + 1 + parseFloat(getComputedStyle(el).paddingBottom)) el.textContent = short;
}
/** MSH-22: a control shown by its sign — the icon, and its name for a screen reader and a pointer that rests on it. */
export function sign(b, id, name) {
  const k = id + name; if (b._k === k) return;   // (asked at every tick of a recitation: drawn again only when it changes)
  b._k = k; b.innerHTML = icon(id); b.setAttribute('aria-label', name); b.title = name;
}
/** …or by its word, where a sign would not say it. */
export function word(b, text) { b._k = null; b.textContent = text; b.removeAttribute('aria-label'); b.removeAttribute('title'); }
let barsRO = null, barsMO = null, idleT = null, offIdle = null, barsOn = false;
// MSH-19: once, on a phone held upright, how to turn the page; a tap on the hint puts it away
export async function swipeHint(nav, text) {
  if (!matchMedia('(max-width:47.49em) and (max-aspect-ratio:11/10)').matches || await store.get('ui:swipeHint')) return;
  store.set('ui:swipeHint', 1);
  const h = document.createElement('button'); h.type = 'button'; h.className = 'btn primary swh'; h.textContent = `${text} \u00d7`;
  h.onclick = () => h.remove(); nav.append(h);
}
/** MSH-24, MTN-12 (owner 2026-12-27): while `open()`, a tap anywhere outside `box` closes it and does nothing else —
 * no page turn, button or link. `pass(target)`: a tap left alone. A click no pointer made (`detail` 0:
 * the keyboard, a screen reader) is no such tap, nor is one whose pointer went down inside `box` (a mouse that selected
 * its text and was let go outside). Call it before `immBars`, so it hears the click first. */
// `pass(target)`: a tap the page answers itself while the sheet is open — on another verse or bayt, which changes the
// sheet to it, and on the same one, which closes it (owner 2026-12-27 21:30 Cairo: «المفروض يغير الشرح للبيت الجديد»).
export function tapOut(open, box, close, pass) {
  // (iOS Safari makes no click on plain text for a listener on `document` alone)
  for (const x of document.body.children) x.addEventListener('click', () => {});
  let from = null;
  document.addEventListener('pointerdown', e => { from = e.target; }, true);
  document.addEventListener('click', e => {
    if (!e.detail || !open() || box.contains(e.target) || box.contains(from) || pass?.(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation(); close();
  }, true);
}
/** MSH-24, MTN-12 (owner 2026-12-27: «لما بدوس فا اي مكان عشان الشرح يقفل بيحصل كده», an empty half of a screen):
 * after a sheet closes the page is as it was before it opened — no room is kept, and the reader's scroll is given back.
 * `keep()` as a sheet opens from closed; `close(el, shut)`: `shut()`, then back there. Where that place no longer holds
 * (no sheet was opened by a tap, the phone turned) or does not show `el` (the verse or bayt), `el` is brought in.
 * `sp`: the faces' place, which scrolls instead of the document in «ملء الشاشة»; `nav`: the strip at the foot. */
export function spot(sp, nav) {
  let at = null;
  const own = () => getComputedStyle(sp).position === 'fixed';
  const key = () => `${document.documentElement.clientWidth} ${own()}`;
  return {
    keep() { at = { k: key(), y: own() ? sp.scrollTop : scrollY }; },
    close(el, shut) {
      const a = at; at = null; shut();
      // (after `immBars` has answered the sheet's class, which may change the faces' height in «ملء الشاشة»)
      queueMicrotask(() => {
        const same = a?.k === key();
        if (same) (own() ? sp : window).scrollTo({ top: a.y, behavior: 'instant' });
        if (!el?.getClientRects().length) return;
        const b = el.getBoundingClientRect();
        if (same && b.bottom > 0 && b.top < innerHeight) return;
        el.style.scrollMarginBlockEnd = /fixed|sticky/.test(getComputedStyle(nav).position) ? nav.offsetHeight + 'px' : '';
        el.scrollIntoView({ block: 'nearest', behavior: 'instant' }); el.style.scrollMarginBlockEnd = '';
      });
    }
  };
}
const ACT = 'button, a, .w, input, select, textarea, label, summary, [role=button], [data-b], [data-bayt]';
const IDLE_MS = 3000, TAP_MS = 700, TAP_PX = 20;   // (a page turns after 50 px: a tap is well under it)
// MSH-18: «ملء الشاشة» has its own history entry, so the phone's «رجوع» closes it instead of leaving the page
// (`own`: the entry taken back by the page itself is not the reader's «رجوع» — the layout may still be on, MSH-21)
let closeImm = null, own = false;
addEventListener('popstate', () => { if (own) own = false; else if (!history.state?.imm && document.body.classList.contains('mt-imm')) closeImm?.(); });
function immEntry(on) {
  if (on) { if (!history.state?.imm) history.pushState({ ...history.state, imm: 1 }, ''); }
  else if (history.state?.imm) { own = true; history.back(); }
}
/** `entry`: whether the reader chose «ملء الشاشة» (MSH-21: the layout can be on without his choice, and then has no history entry). */
export function immBars(on, nav, close, entry = on) {
  closeImm = close; immEntry(entry);
  const b = document.body, s = b.style; barsRO?.disconnect(); barsMO?.disconnect(); barsRO = barsMO = null; offIdle?.(); offIdle = null;
  barsOn = on; clearTimeout(idleT); if (b.classList.contains('mt-idle')) b.classList.remove('mt-idle');
  if (!on) { for (const v of ['--nb', '--bb']) s.removeProperty(v); return; }
  const keep = () => b.classList.contains('mu-free') || b.classList.contains('mu-open');
  // (controls beside the pages take no room: `--nb` is then left at the phone's own foot margin, not written as 0 —
  // the faces would move by half of that margin when «التسميع الحر» or a sheet opens, NFR-FEEL-03)
  const set = () => {
    const h = nav.offsetHeight; s.setProperty('--bb', h + 'px');
    if (h && keep()) s.setProperty('--nb', h + 'px'); else s.removeProperty('--nb');
  };
  // (a button reached by the keyboard keeps them; one only tapped does not)
  const kbd = () => { const a = document.activeElement; if (!a || !nav.contains(a)) return false; try { return a.matches(':focus-visible'); } catch { return false; } };  // (old Safari: no :focus-visible)
  const sleep = () => { clearTimeout(idleT); if (barsOn && !keep() && !kbd() && !b.classList.contains('mt-idle')) b.classList.add('mt-idle'); };
  // (classList.remove writes the attribute even when the class is not there, which the observer below would see)
  const wake = () => { if (b.classList.contains('mt-idle')) b.classList.remove('mt-idle'); clearTimeout(idleT); if (barsOn) idleT = setTimeout(sleep, IDLE_MS); };
  // MSH-17 (owner 2026-12-26: «ولما اسوايب مايظهرش الزراير؟»): the hidden bars come back on a real tap only — the
  // click of a pointer that went up near where it went down, soon after. A swipe that turns the page and a scroll
  // (the browser cancels the pointer, no click follows) leave them hidden. That tap does nothing else; on a word or
  // a button it does what it does and the bars come after it (not under the finger, where they would take the tap).
  // While the bars are shown, a touch keeps them.
  let tap = null;
  const down = e => {
    const idle = b.classList.contains('mt-idle');
    tap = idle && e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp, act: !!e.target.closest?.(ACT) } : null;
    if (!idle) wake();
  };
  const click = e => {
    const t = tap; tap = null;
    // (a click with no pointer before it and no count is a screen reader's or a switch's: it wakes them as a tap does)
    if (t ? e.timeStamp - t.t <= TAP_MS && Math.hypot(e.clientX - t.x, e.clientY - t.y) <= TAP_PX : !e.detail && b.classList.contains('mt-idle')) {
      if (t ? t.act : e.target.closest?.(ACT)) setTimeout(wake, 0);
      else { wake(); e.preventDefault(); e.stopPropagation(); return; }   // the tap that brought the bars back
    }
    if (!keep() && e.target.closest?.('.mt-sp') && !e.target.closest(ACT)) sleep();
  };
  const key = () => { tap = null; wake(); };
  const cancel = () => { tap = null; };   // a scroll or a second finger: not a tap
  const evs = [['pointerdown', down], ['click', click], ['keydown', key], ['focusin', key], ['pointercancel', cancel]];
  for (const [ev, f] of evs) document.addEventListener(ev, f, true);
  offIdle = () => { for (const [ev, f] of evs) document.removeEventListener(ev, f, true); };
  set(); barsRO = new ResizeObserver(set); barsRO.observe(nav);
  let kept = keep();
  // a sheet opened or closed: the room for it, the bars, then the timer again
  barsMO = new MutationObserver(() => { set(); if (keep() !== kept) { kept = keep(); wake(); } });
  barsMO.observe(b, { attributes: true, attributeFilter: ['class'] });
  wake();
}
