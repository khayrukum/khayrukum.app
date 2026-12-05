// «استمع إلى الإجابة» (EX-11 for the Quran, owner request 2026-12-02): the answer of a Quran question in the
// reciter's voice — the verses from its first to its last reference, cut from the recitation parts as the range is.
import { S } from './strings.ar.js';
import { SANS } from './strings.rec.ar.js';
import { esc } from './fmt.js';
import * as audio from './audio.js';
import { collectionsOfType } from './audio-cache.js';

let col = null; // the first Quran recitation, or null when the build has none
export async function init() { col = (await collectionsOfType('quran').catch(() => []))[0] || null; return !!col; }

const verses = q => (q.answer || []).flatMap(a => [a.ref, ...(a.refs || []), ...(a.chain || []).flatMap(c => [c.ref, ...(c.refs || [])])])
  .filter(r => typeof r === 'string' && /^\d+:\d+/.test(r)).map(r => r.split(':').slice(0, 2).map(Number));
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
const at = k => { for (const it of col.items) { const v = col.segments?.[it.id.replace(/^part:/, '')]?.verses; const i = v ? v.findIndex(x => x[0] === k) : -1; if (i >= 0) return { it, v, i }; } return null; };

/** The clips of a question's answer — from the boundary before its first verse to the one after its last, one per
 *  recitation part it crosses — or null (not Quran, or a verse not recorded). */
function clips(q) {
  if (!col) return null;
  const vs = verses(q).sort(cmp); if (!vs.length) return null;
  const a = at(vs[0].join(':')), b = at(vs[vs.length - 1].join(':')); if (!a || !b) return null;
  const end = (p, i) => (i + 1 < p.v.length ? p.v[i + 1][1] : p.it.end || p.it.dur);
  if (a.it === b.it) return [{ it: a.it, start: a.v[a.i][1], end: end(b, b.i) }];
  return [{ it: a.it, start: a.v[a.i][1], end: end(a, a.v.length - 1) }, { it: b.it, start: b.v[0][1], end: end(b, b.i) }];
}

const key = q => 'ans:' + q.id;
export const playing = q => !!(audio.state().playing && audio.state().item?.key?.startsWith(key(q) + '#'));

/** The button, or '' when the answer cannot be heard. */
export function button(q) {
  if (!clips(q)) return '';
  const on = playing(q);
  return `<button type="button" class="play" data-ans="${esc(q.id)}" aria-pressed="${on}">${esc(on ? S.exam.stop : SANS.listen)}</button>`;
}

export function toggle(q) {
  if (playing(q)) { audio.stop(); return; }
  const c = clips(q); if (!c) return;
  const name = col.reciter?.name || '';
  audio.playSequence(c.map((x, i) => ({ key: `${key(q)}#${i}`, it: x.it, start: x.start, end: x.end, title: SANS.title, artist: name, album: col.title || '' })));
}

/** Keeps every answer button's label in step with what is playing. */
export function sync() {
  document.querySelectorAll('[data-ans]').forEach(b => {
    const on = !!audio.state().playing && (audio.state().item?.key || '').startsWith('ans:' + b.dataset.ans + '#');
    b.setAttribute('aria-pressed', String(on)); b.textContent = on ? S.exam.stop : SANS.listen;
  });
}
