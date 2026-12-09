// «سمّع الإجابة» on a question card (REC-04…06), shared by the exam and the random exam. The page says where the
// result is kept and what a grade does (`host`); the recitation in progress lives here: { id, phase, R, p, s }.
import { SREC } from './strings.rec.ar.js';
import { esc, n } from './fmt.js';
import * as ui from './ui.js';
import * as rec from './recite.js';
import { refText } from './render.js';
import { tokens, isMarkToken } from './refs.js';

export const available = rec.available;
let live = null;

/** The words a Quran question's answer is recited with (Tanzil text, no pause signs), or null when it is not text. */
export function words(q, corpus) {
  if (!q?.answer?.length) return null;
  const refs = it => (it.chain ? it.chain.flatMap(refs) : it.ref ? [it.ref] : it.refs || null);
  const all = q.answer.map(refs); if (all.some(x => !x || x.some(r => r == null || /^t:/.test(r)))) return null;
  return all.flat().flatMap(r => tokens(refText(r, corpus)).filter(t => !isMarkToken(t)));
}

// what the reader is told while reciting / being checked: the one-time model download shows its progress throughout
const msg = () => { const L = SREC; const ld = live.p != null ? L.loading(n(live.p)) : ''; return live.phase === 'rec' ? (ld ? `${L.listening} ${ld}` : L.listening) : ld || L.checking; };
const say = () => { const m = ui.$('#recMsg'); if (m) m.textContent = msg(); };
// the page cannot grant itself the microphone once it was refused: where to allow it, by browser
const micHow = () => { const u = navigator.userAgent, H = SREC.micHow; return /CriOS/.test(u) ? H.crios : /iPhone|iPad/.test(u) ? H.ios : H.other; };

const part = (ws, s) => [...s].map((c, i) => `<span class="rw ${c}">${esc(ws[i] || '')}</span>`).join(' ');

export function html(id, ws, R) {
  const L = SREC; const me = live?.id === id;
  let h = '<div class="rec">';
  if (me) h += `<p class="muted small" id="recMsg" aria-live="polite">${esc(msg())}</p>${live.phase === 'rec' ? '<div class="meter"><span id="recLvl"></span></div>' : ''}<p class="rec-w" id="recLive">${part(ws, live.s || '')}</p>`;
  // REC-05: a word's mark can be changed by tapping it (right → near → wrong → missing → right); the grade follows
  else if (R?.s) h += `<p class="rec-w">${R.s.split('').map((c, i) => `<button type="button" class="rw ${c}" data-rw="${i}" data-for="${esc(id)}" aria-label="${esc(`${ws[i] || ''}: ${L.legend['onwm'.indexOf(c)]}`)}">${esc(ws[i] || '')}</button>`).join(' ')}</p><p class="muted small">${esc(L.tapHint)}</p><p class="small rec-key">${L.legend.map((x, i) => `<span class="rw ${'onwm'[i]}">${esc(x)}</span>`).join(' – ')}</p><p class="muted small">${esc(L.heard)} ${esc(R.heard || '')}</p>`;
  if (R?.err && !me) h += `<p class="small" role="alert">${esc(R.err)}</p>`;
  return h + `<button type="button" class="btn mic${me && live.phase === 'rec' ? ' on' : ''}" data-rec="${esc(id)}"${me && live.phase !== 'rec' ? ' disabled' : ''}>${esc(me && live.phase === 'rec' ? L.stop : R?.s ? L.again : L.go)}</button></div>`;
}

/** A tap: record, or stop and check. host: { get, set, grade, render, max? (ms), gradeOf? } */
export async function tap(id, ws, host) {
  const E = SREC; const fail = err => { live = null; host.set({ ...(host.get() || {}), err }); host.render(); };
  if (live?.id === id && live.phase === 'rec') {
    if (!live.R) { live = null; host.render(); return; } // the microphone is still opening: the tap gives it up (REC-10)
    const R = live.R; live.phase = 'check'; host.render();
    try {
      const r = await R.stop();
      const marks = r.words.map(x => x.state[0]).join(''); live = null;
      // heard little of it (a weak microphone, a noise): the marks are shown, no grade is set
      if (marks.length >= 4 && [...marks].filter(c => c === 'm').length >= 0.6 * marks.length) { host.set({ s: marks, heard: r.heard, err: E.unclear }); host.render(); }
      else { host.set({ s: marks, heard: r.heard }); host.grade((host.gradeOf || rec.gradeOf)(marks)); }
    } catch (e) { fail(e?.message === 'silence' ? E.noSound : e?.message === 'quiet' ? E.quiet(n(Math.round(100 * e.level))) : E.failed + (e?.message ? ` (${String(e.message).slice(0, 60)})` : '')); }
    ui.$(`[data-rec="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); return;
  }
  if (live?.R) live.R.cancel();
  live = { id, phase: 'rec', p: rec.isReady() ? null : 0 };
  const was = host.get(); if (was?.err) { const { err, ...rest } = was; host.set(rest); }
  // the model starts coming at the first tap (REC-03), while the reader recites
  rec.prepare((a, b) => { if (live?.id === id && b) { live.p = Math.min(99, Math.floor(100 * a / b)); say(); } }).then(() => { if (live?.id === id) { live.p = null; say(); } }, () => {});
  // REC-08: the marks of what was recited so far come while the recitation goes on
  const pending = rec.record(ws, s => { if (live?.id !== id) return; live.s = s; const el = ui.$('#recLive'); if (el) el.innerHTML = part(ws, s); if (s.length >= ws.length && live.R && live.phase === 'rec') tap(id, ws, host); /* REC-09: the last word was heard */ }); host.render();
  let R; try { R = await pending; } catch (e) { fail(e?.message === 'mic' ? E.failed + ' (mic)' : E.noMic + (e?.name && e.name !== 'NotAllowedError' ? ` (${e.name})` : ' ' + micHow())); return; }
  if (live?.id !== id) { R.cancel(); return; }
  live.R = R;
  const tick = () => { const el = ui.$('#recLvl'); if (!live || live.id !== id || live.phase !== 'rec' || !el) return; el.style.inlineSize = Math.round(100 * Math.min(1, live.R.level() * 2)) + '%'; requestAnimationFrame(tick); };
  host.render(); tick();
  setTimeout(() => { if (live?.id === id && live.phase === 'rec') tap(id, ws, host); }, host.max || 12e4);
}

/** A tap on a word of the result: its mark moves on, and the grade is set again from the marks. */
export function retag(id, i, host) {
  const R = host.get(); if (!R?.s || i >= R.s.length) return;
  const next = { o: 'n', n: 'w', w: 'm', m: 'o' }[R.s[i]]; const s = R.s.slice(0, i) + next + R.s.slice(i + 1);
  host.set({ ...R, s, fixed: true, err: undefined }); host.grade((host.gradeOf || rec.gradeOf)(s));
  ui.$(`[data-rw="${i}"][data-for="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}

/** Leaving the question (the random exam moves on): a recitation in progress is dropped. */
export function drop() { if (live?.R) live.R.cancel(); live = null; }
