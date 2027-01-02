// A recitation heard while it is being recited (REC-08; owner 2026-12-08: «ليه مش بيظهر كلمة كلمة و التصحيح بياخد وقت
// طويل»). The model hears a whole stretch at once, never word by word, so the sound is cut at the reciter's own pauses
// and each piece is heard as soon as it ends: the marks of what was recited so far appear during the recitation, and
// little is left to hear when it stops. Pure: no worker, no DOM (used by rec/worker.js and tools/asr/node-check.mjs).
import { compare, skeleton, matched, before, again } from '../core/recite-check.js';

// seconds; levels are the root mean square of a block of samples
// min: a piece is not cut at a pause before this (the model needs words around a word, and every piece costs it a
//      whole 30 s window); max: with no pause, cut at the quietest place of the last `look` seconds;
// pause: this long below the level counts as one; the level is `rel` of the loudest block so far, never under `floor`
export const CUT = { min: 8, max: 25, look: 5, pause: 0.45, idle: 2, keep: 0.3, floor: 0.008, rel: 0.12 };

/** To 16 kHz: the mean of the samples that fall in each output sample. */
export function resample(all, rate) {
  const k = rate / 16000, out = new Float32Array(Math.floor(all.length / k));
  for (let i = 0; i < out.length; i++) { const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let sum = 0; for (let j = a; j < b; j++) sum += all[j]; out[i] = sum / (b - a); }
  return out;
}

/**
 * rate: of the blocks pushed; words: the expected words; hear(audio 16 kHz) → text; known(audio, words) → the second
 * opinion of rec/known.js or null; onPart({ marks, known, text }) after each piece: the marks (o n w m) of the words
 * recited so far, and the piece as it was heard.  → { push(block), end() → { text, known, lost, holes }, pieces }
 * REC-28: a piece that `hear` fails on is `lost`; its words are marked u (not heard), never w or m, and the rest is heard.
 */
export function session({ rate, words, hear, known, onPart }) {
  let blocks = [], lv = [], peak = 0, failed = null, deaf = null, q = Promise.resolve();
  const pieces = [], kn = []; // { audio, state: 0 waits, 1 being heard, 2 heard, 3 could not be; text, from, to, op }
  const secs = b => b.reduce((a, x) => a + x.length, 0) / rate, thr = () => Math.max(CUT.floor, CUT.rel * peak);
  const tail = () => { let k = 0; while (k < lv.length && lv[lv.length - 1 - k] < thr()) k++; return k; };
  const bad = (c, a, b) => c.words.slice(a, b).some(x => x.state === 'wrong' || x.state === 'missing');

  // REC-28: the span of a lost piece begins after the last word matched by what was heard before it (`before`), and
  // ends before the first two words in a row matched by a piece heard after it (a piece of one word only when it is
  // the text's last word); with none, where what is judged ends. A lone match does not end it. Where that piece begins with words said again (the
  // last ones before the loss, or its own first ones) and they would leave words unmatched, they do not end it either
  const skels = t => t.split(/\s+/).map(skeleton).filter(Boolean);
  const unheard = (c, k) => {
    const hit = matched(c), out = [], H = []; let from = -1, cut = 0;
    const span = to => { for (let i = from; i < to; i++) out.push(i); from = -1; };
    for (const p of pieces.slice(0, k)) {
      if (p.state === 3) { if (from < 0) { from = before(c, hit.filter(i => c.words[i].j < H.length)) + 1; cut = H.length; } continue; }
      const w = skels(p.text), o = H.length; H.push(...w);
      if (from < 0) continue;
      const m = hit.filter(i => c.words[i].j >= o && c.words[i].j < H.length), at = j => m.find(i => c.words[i].j >= o + j && (m.includes(i + 1) || (w.length === 1 && i === c.words.length - 1)));
      let a = at(0);
      const r = again(w, H.slice(0, cut));
      if (r && a !== undefined && m.at(-1) - a >= m.filter(i => i >= a).length) a = at(r);
      if (a !== undefined) span(a);
    }
    if (from >= 0) span(c.done);
    return out;
  };

  // the first k pieces as heard, and where among their words a piece was lost
  const said = k => pieces.slice(0, k).map(x => x.text).filter(Boolean).join(' ');
  const holes = k => new Set(pieces.slice(0, k).flatMap((p, i) => (p.state === 3 ? [skels(said(i)).length] : [])));

  // the second opinion on one piece, about the words it was heard to hold (none after a lost one: its words begin in the gap)
  async function opinion(i, c, last) {
    const p = pieces[i]; if (!p || p.state === 3 || pieces[i - 1]?.state === 3) return; const to = last ? words.length : p.to;
    if (p.op || !known || to <= p.from || !bad(c, p.from, to)) return;
    p.op = true; const sc = await Promise.resolve(known(p.audio, words.slice(p.from, to))).catch(() => null);
    if (sc) sc.forEach((v, j) => { kn[p.from + j] = v; });
  }
  const kick = () => {
    q = q.then(async () => {
      for (let p; (p = pieces.find(x => !x.state));) {
        p.state = 1; let t = '';
        try { t = await hear(p.audio); p.state = 2; } catch (e) { p.state = 3; deaf ||= e; }
        p.text = String(t || '').trim();
        if (!words.length || p.state === 3) p.audio = null; // no text to ask a second opinion about (FRE): a long recitation does not keep its sound
        const i = pieces.indexOf(p); if (i < 0) break; // dropped
        const at = holes(i + 1), c = compare(words, said(i + 1), true, false, at);
        p.from = i ? pieces[i - 1].to : 0; p.to = Math.max(p.from, c.done);
        if (p.state === 2) await opinion(i - 1, c); // its end is settled now that the next piece is heard
        const m = c.words.slice(0, c.done).map(x => x.state[0]); for (const k of unheard(c, i + 1)) m[k] = 'u';
        onPart?.({ marks: m.join(''), known: kn.slice(0, c.done), text: p.text, lost: p.state === 3 }); // text: this piece as heard (FRE-02)
      }
    }).catch(e => { failed ||= e; });
  };
  // the first k blocks become a piece (silence alone is dropped); a piece still waiting takes it in while both fit
  function cut(k) {
    const part = blocks.splice(0, k), voiced = lv.splice(0, k).some(v => v >= thr());
    if (!voiced || !part.length) return;
    const all = new Float32Array(part.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of part) { all.set(x, o); o += x.length; }
    const a = resample(all, rate), w = pieces[pieces.length - 1];
    if (w && !w.state && w.audio.length + a.length <= CUT.max * 16000) { const j = new Float32Array(w.audio.length + a.length); j.set(w.audio); j.set(a, w.audio.length); w.audio = j; }
    else pieces.push({ audio: a, state: 0 });
    kick();
  }
  return {
    pieces,
    push(x) {
      let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
      const r = Math.sqrt(s / (x.length || 1)); peak = Math.max(peak, r); blocks.push(x); lv.push(r);
      const d = secs(blocks), t = tail(), per = d / blocks.length, voiced = lv.some(v => v >= thr());
      if (voiced && d >= CUT.min && t * per >= CUT.pause) cut(blocks.length - Math.floor(t / 2));
      else if (d >= CUT.max) { const from = Math.max(1, blocks.length - Math.ceil(CUT.look / per)); let at = from; for (let i = from; i < lv.length; i++) if (lv[i] < lv[at]) at = i; cut(at + 1); }
      else if (!voiced && d >= CUT.idle) { const k = blocks.length - Math.ceil(CUT.keep / per); blocks.splice(0, k); lv.splice(0, k); }
    },
    async end() {
      if (!pieces.length) lv = lv.map(() => 1); // too low to tell voice from silence: heard whole
      cut(blocks.length); await q; if (failed) throw failed;
      if (deaf && !pieces.some(p => p.state === 2)) throw deaf; // nothing at all was heard
      const at = holes(pieces.length), text = said(pieces.length), c = compare(words, text, false, false, at);
      if (words.length) for (let i = 0; i < pieces.length; i++) await opinion(i, c, i === pieces.length - 1);
      return { text, known: kn.length ? Array.from({ length: words.length }, (_, i) => kn[i] || null) : undefined, lost: unheard(c, pieces.length), holes: [...at] };
    }
  };
}
