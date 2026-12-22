// «ملء الشاشة» of «المصحف» and «تحفة الأطفال» (kept apart from ui.js: only these two pages load it)
// «ملء الشاشة» (NFR-FEEL-08; MSH-17, owner 2026-12-21: «لما اكبر … ياخد الشاشة كاملة و الزراير تختفي و تظهر لما ندوس زي
// شاشة العرض»): the page takes the whole screen and the bars lie over it; they fade after a moment untouched and come
// back on a tap (that tap does nothing else), a key or a focus; a tap on the page around the text hides them at once.
// While «التسميع الحر» or the tafsir is open the bars stay, and the page keeps the room between them (measured).
import * as store from './store.js';
let barsRO = null, barsMO = null, idleT = null, offIdle = null, barsOn = false;
// MSH-19: once, on a phone held upright, how to turn the page; a tap on the hint puts it away
export async function swipeHint(nav, text) {
  if (!matchMedia('(max-width:47.49em) and (max-aspect-ratio:11/10)').matches || await store.get('ui:swipeHint')) return;
  store.set('ui:swipeHint', 1);
  const h = document.createElement('button'); h.type = 'button'; h.className = 'btn primary swh'; h.textContent = `${text} \u00d7`;
  h.onclick = () => h.remove(); nav.append(h);
}
const ACT = 'button, a, .w, input, select, textarea, label, summary, [role=button], [data-b], [data-bayt]';
const IDLE_MS = 3000;
// MSH-18: «ملء الشاشة» has its own history entry, so the phone's «رجوع» closes it instead of leaving the page
let closeImm = null;
addEventListener('popstate', () => { if (!history.state?.imm && document.body.classList.contains('mt-imm')) closeImm?.(); });
function immEntry(on) {
  if (on) { if (!history.state?.imm) history.pushState({ ...history.state, imm: 1 }, ''); }
  else if (history.state?.imm) history.back();
}
export function immBars(on, nav, top, close) {
  closeImm = close; immEntry(on);
  const b = document.body, s = b.style; barsRO?.disconnect(); barsMO?.disconnect(); barsRO = barsMO = null; offIdle?.(); offIdle = null;
  barsOn = on; clearTimeout(idleT); if (b.classList.contains('mt-idle')) b.classList.remove('mt-idle');
  if (!on) { for (const v of ['--nb', '--nt', '--bb']) s.removeProperty(v); return; }
  const keep = () => b.classList.contains('mu-free') || b.classList.contains('mu-open') || b.classList.contains('mt-sh');
  const set = () => {
    s.setProperty('--bb', nav.offsetHeight + 'px');
    if (!keep()) { s.removeProperty('--nb'); s.removeProperty('--nt'); return; }
    s.setProperty('--nb', nav.offsetHeight + 'px'); if (top && !top.hidden && top.offsetHeight) s.setProperty('--nt', top.offsetHeight + 'px'); else s.removeProperty('--nt');
  };
  // (a button reached by the keyboard keeps them; one only tapped does not)
  const kbd = () => { const a = document.activeElement; if (!a || !(nav.contains(a) || top?.contains(a))) return false; try { return a.matches(':focus-visible'); } catch { return false; } };  // (old Safari: no :focus-visible)
  const sleep = () => { clearTimeout(idleT); if (barsOn && !keep() && !kbd() && !b.classList.contains('mt-idle')) b.classList.add('mt-idle'); };
  // (classList.remove writes the attribute even when the class is not there, which the observer below would see)
  const wake = () => { if (b.classList.contains('mt-idle')) b.classList.remove('mt-idle'); clearTimeout(idleT); if (barsOn) idleT = setTimeout(sleep, IDLE_MS); };
  let swallow = false, later = false;
  // a tap on a word or a button does what it does, and the bars come back after it (not under the finger, where they
  // would take the tap); elsewhere the tap only brings the bars back
  const down = e => {
    const idle = b.classList.contains('mt-idle') && e.isPrimary, act = !!e.target.closest?.(ACT);
    swallow = idle && !act; later = idle && act; if (!later) wake();
  };
  const click = e => {
    if (later) { later = false; setTimeout(wake, 0); }
    if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); return; }   // the tap that brought the bars back
    if (!keep() && e.target.closest?.('.mt-sp') && !e.target.closest(ACT)) sleep();
  };
  const key = () => { swallow = later = false; wake(); };
  const cancel = () => { swallow = later = false; };   // a swipe or a scroll: no click follows
  document.addEventListener('pointerdown', down, true); document.addEventListener('click', click, true);
  document.addEventListener('keydown', key, true); document.addEventListener('focusin', key, true); document.addEventListener('pointercancel', cancel, true);
  offIdle = () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('click', click, true); document.removeEventListener('keydown', key, true); document.removeEventListener('focusin', key, true); document.removeEventListener('pointercancel', cancel, true); };
  set(); barsRO = new ResizeObserver(set); barsRO.observe(nav); if (top) barsRO.observe(top);
  let kept = keep();
  // a sheet opened or closed: the room for it, the bars, then the timer again
  barsMO = new MutationObserver(() => { set(); if (keep() !== kept) { kept = keep(); wake(); } });
  barsMO.observe(b, { attributes: true, attributeFilter: ['class'] });
  wake();
}
