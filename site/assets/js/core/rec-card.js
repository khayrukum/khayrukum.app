// «سمّع الإجابة» on a question card (REC-04…06), shared by the exam and the random exam. The page says where the
// result is kept and what a grade does (`host`); the recitation in progress lives here: { id, phase, R, p, s, t }.
import { SREC } from './strings.rec.ar.js';
import { esc, n } from './fmt.js';
import * as ui from './ui.js';
import * as rec from './recite.js';
import { refText, qdraw } from './render.js';
import { tokens, isMarkToken } from './refs.js';

export const available = rec.available;
let live = null, hold = 0;
const folded = new Set();
// a tap outside the card of an open result folds it, in place (not a tap on the player's bar: the reader may be
// comparing). What is under the finger stays where it was (NFR-FEEL): the page is moved by what the lowest
// folded result above the tap gave up. A tap on the result's own line is the reader's choice, and kept
document.addEventListener('click', e => {
  const t = e.target, own = t.closest('summary')?.parentNode; if (t.closest('.nowbar, .toasts')) return;
  if (own?.dataset.recd) folded[own.open ? 'add' : 'delete'](own.dataset.recd);
  const ds = ui.$$('details.rec-d[open]').filter(d => !(d.closest('.q, #rq') || d.parentNode).contains(t)), bot = d => d.getBoundingClientRect().bottom;
  const a = ds.filter(d => bot(d) <= e.clientY).pop(), y = a && bot(a);
  for (const d of ds) { folded.add(d.dataset.recd); d.open = false; }
  if (a) scrollBy(0, bot(a) - y);
}, true); // before the page's own handler draws the card again

const near = e => e?.scrollIntoView({ block: 'nearest', behavior: ui.glide() }); // only as far as needed
const seen = e => { const r = e?.getBoundingClientRect(); return r && r.bottom > 0 && r.top < innerHeight; };

// EX-44 (owner 2027-01-01, «ا تمام»): after a tap on «اكشف الإجابة», when a long asked verse has pushed the answer off
// the screen, the page goes down until «الإجابة» is a third from the top. Only «أكمل بعد الآية» has that second label
export function showAnswer(card) {
  const h = card.querySelectorAll('.ans-h')[1]; if (!h) return;
  const y = h.getBoundingClientRect().top, line = (card.querySelectorAll('.al .frag')[1] || h).getClientRects()[0];
  if (y < 0 || line.bottom > innerHeight - (ui.$('.toasts')?.offsetHeight || 0)) scrollBy({ top: y - innerHeight / 3, behavior: ui.glide() });
}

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

const part = (ws, s) => [...s].map((c, i) => `<span class="rw ${c}">${esc(qdraw(ws[i] || ''))}</span>`).join(' ');

export function html(id, ws, R) {
  const L = SREC; const me = live?.id === id;
  let h = '<div class="rec">';
  if (me) h += `<p class="muted small" id="recMsg" aria-live="polite">${esc(msg())}</p>${live.phase === 'rec' ? '<div class="meter"><span id="recLvl"></span></div>' : ''}<p class="rec-w" id="recLive">${part(ws, live.s || '')}</p>`;
  // REC-05: a word's mark can be changed by tapping it (right → near → wrong → missing → right); the grade follows
  // REC-11: the result folds when the reader goes on to anything else, and opens again by a tap on its line
  else if (R?.s) h += `<details class="rec-d" data-recd="${esc(id)}"${folded.has(id) ? '' : ' open'}><summary>${esc(L.result)}</summary><p class="rec-w">${R.s.split('').map((c, i) => `<button type="button" class="rw ${c}" data-rw="${i}" data-for="${esc(id)}" aria-label="${esc(`${ws[i] || ''}: ${L.legend['onwmu'.indexOf(c)]}`)}">${esc(qdraw(ws[i] || ''))}</button>`).join(' ')}</p><p class="muted small">${esc(L.tapHint)}</p><p class="small rec-key">${L.legend.slice(0, R.s.includes('u') ? 5 : 4).map((x, i) => `<span class="rw ${'onwmu'[i]}">${esc(x)}</span>`).join(' – ')}</p>${R.heard ? `<p class="muted small">${esc(L.heard)} ${esc(R.heard)}</p>` : ''}</details>`;
  if (R?.err && !me) h += `<p class="small" role="alert">${esc(R.err)}</p>`;
  return h + `<button type="button" class="btn mic${me && live.phase === 'rec' ? ' on' : ''}" data-rec="${esc(id)}"${me && live.phase !== 'rec' ? ' disabled' : ''}>${esc(me && live.phase === 'rec' ? L.stop : R?.s ? L.again : L.go)}</button></div>`;
}

// REC-28: a word not heard (u) is judged by no one: while one is left there is no grade, and the card says why
const lost = s => { const k = s.split('u').length - 1; return k ? SREC.lost(n(k)) : undefined; };

// REC-28: after a try with a part not heard no grade button shows pressed (the stored grade stays) until one is pressed
export const mine = (R, g) => (R?.err && R.s?.includes('u') ? '' : g);
/** A tap on the grade button `v` while `g` is stored → the grade to set (null: taken back). */
export const pick = (h, g, v) => { const R = h.get(), w = mine(R, g); if (w !== g) h.set({ ...R, err: 0 }); return w === v ? null : v; };

/** A tap: record, or stop and check. host: { get, set, grade, render, max? (ms), gradeOf? } */
export async function tap(id, ws, host, auto) {
  const E = SREC, mic = () => ui.$(`[data-rec="${CSS.escape(id)}"]`); let me = live; const fail = err => { if (live !== me) return; live = null; host.set({ ...(host.get() || {}), err }); host.render(); };
  if (me?.id === id && me.phase === 'check') return;
  if (me?.id === id) {
    clearTimeout(me.t);
    if (!me.R) { live = null; host.render(); return; } // the microphone is still opening: the tap gives it up (REC-10)
    me.phase = 'check'; host.render();
    // the marks of a finished recitation; little of it heard (a weak microphone, a noise), or a part not heard: no grade
    const done = (s, heard) => {
      const here = seen(mic()); // a reader who went on while it was checked is not pulled back
      live = null; folded.delete(id);
      // REC-09: a tap meant for «انتهيت» that lands just after the recitation ended by itself starts nothing
      if (auto) hold = Date.now() + 1500;
      const err = lost(s) || (s.length >= 4 && s.split('m').length - 1 >= 0.6 * s.length ? E.unclear : undefined);
      host.set({ s, heard, err }); if (err) host.render(); else host.grade((host.gradeOf || rec.gradeOf)(s));
      // EX-44: the answer opens above the marks — when the last marked word is off the screen it is brought into view
      if (here) near(ui.$(`[data-for="${CSS.escape(id)}"]:last-child`));
    };
    try {
      const r = await me.R.stop(); if (live !== me) return;
      done(r.words.map(x => x.state[0]).join(''), r.heard);
    } catch (e) {
      if (live !== me) return;
      // REC-28: the end failed after marks had come: they stay, the rest was not heard (silence and quiet give no marks)
      if (me.s && e?.message !== 'quiet') done(me.s.padEnd(ws.length, 'u'), '');
      else { if (auto) hold = Date.now() + 1500; fail(e?.message === 'silence' ? E.noSound : e?.message === 'quiet' ? E.quiet(n(Math.round(100 * e.level))) : E.failed + (e?.message && e.message !== 'limit' ? ` (${String(e.message).slice(0, 60)})` : '')); }
    }
    mic()?.focus({ preventScroll: true }); return;
  }
  if (Date.now() < hold) return;
  if (me) { clearTimeout(me.t); me.R?.cancel(); }
  // one recitation is one object: what comes late from an earlier one (its microphone, its marks, its timer) is told apart
  me = live = { id, phase: 'rec', p: rec.isReady() ? null : 0, host };
  const was = host.get(); if (was?.err) { const { err, ...rest } = was; host.set(rest); }
  // the model starts coming at the first tap (REC-03), while the reader recites
  rec.prepare((a, b) => { if (live === me && b) { me.p = Math.min(99, Math.floor(100 * a / b)); say(); } }).then(() => { if (live === me) { me.p = null; say(); } }, () => {});
  // REC-08: the marks of what was recited so far come as it goes on. REC-09: when they reach the last word, and the
  // last two words were heard (a stumble that only looks like the end is not it), it ends by itself
  const pending = rec.record(ws, s => {
    if (live !== me) return; me.s = s; const el = ui.$('#recLive'), m = ui.$('.mic.on'), was = seen(m);
    if (el) el.innerHTML = part(ws, s);
    // REC-12: the page follows the recitation: the last words marked and «انتهيت» under them stay in view — unless
    // the reader had scrolled the button away on purpose
    if (was) near(m);
    if (s.length >= ws.length && !/[wmu]/.test(s.slice(-2)) && me.R && me.phase === 'rec') tap(id, ws, host, 1);
  }); host.render();
  let R; try { R = await pending; } catch (e) { fail(e?.message === 'mic' ? E.micSlow : e?.name === 'NotAllowedError' ? E.noMic + ' ' + micHow() + rec.why(e) : E.micFail + rec.why(e)); return; } // REC-13: what the browser said, for the reader to pass on
  if (live !== me) { R.cancel(); return; }
  me.R = R;
  const tick = () => { const el = ui.$('#recLvl'); if (live !== me || me.phase !== 'rec' || !el) return; el.style.inlineSize = Math.round(100 * Math.min(1, R.level() * 2)) + '%'; requestAnimationFrame(tick); };
  host.render(); tick();
  me.t = setTimeout(() => { if (live === me && me.phase === 'rec') tap(id, ws, host); }, host.max || 12e4);
}

/** A tap on a word of the result: its mark moves on, and the grade is set again from the marks. */
export function retag(id, i, host) {
  const R = host.get(); if (!R?.s || i >= R.s.length) return;
  folded.delete(id); const next = { o: 'n', n: 'w', w: 'm', m: 'o', u: 'o' }[R.s[i]]; const s = R.s.slice(0, i) + next + R.s.slice(i + 1);
  const err = lost(s); host.set({ ...R, s, fixed: true, err }); if (err) host.render(); else host.grade((host.gradeOf || rec.gradeOf)(s));
  ui.$(`[data-rw="${i}"][data-for="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}

/** Leaving the question (the random exam moves on): a recitation in progress is dropped. */
// REC-13: the page is left — the microphone is closed (core/recite.js), and the card must not come back saying it listens
globalThis.addEventListener?.('pagehide', () => { if (live) { const h = live.host; drop(); h?.render(); } });
export function drop() { clearTimeout(live?.t); live?.R?.cancel(); live = null; }
