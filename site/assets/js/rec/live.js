// A recitation heard while it is being recited (REC-08; owner 2026-12-08: «ليه مش بيظهر كلمة كلمة و التصحيح بياخد وقت
// طويل»). The model hears a whole stretch at once, never word by word, so the sound is cut at the reciter's own pauses
// and each piece is heard as soon as it ends: the marks of what was recited so far appear during the recitation, and
// little is left to hear when it stops. Pure: no worker, no DOM (used by rec/worker.js and tools/asr/node-check.mjs).
import { compare } from '../core/recite-check.js';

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
 * recited so far, and the piece as it was heard.  → { push(block), end() → { text, known }, pieces }
 */
export function session({ rate, words, hear, known, onPart }) {
  let blocks = [], lv = [], peak = 0, failed = null, q = Promise.resolve();
  const pieces = [], kn = []; // { audio, state: 0 waits, 1 being heard, 2 heard; text, from, to, op }
  const secs = b => b.reduce((a, x) => a + x.length, 0) / rate, thr = () => Math.max(CUT.floor, CUT.rel * peak);
  const tail = () => { let k = 0; while (k < lv.length && lv[lv.length - 1 - k] < thr()) k++; return k; };
  const bad = (c, a, b) => c.words.slice(a, b).some(x => x.state === 'wrong' || x.state === 'missing');

  // the second opinion on one piece, about the words it was heard to hold
  async function opinion(i, c, last) {
    const p = pieces[i]; if (!p) return; const to = last ? words.length : p.to;
    if (p.op || !known || to <= p.from || !bad(c, p.from, to)) return;
    p.op = true; const sc = await Promise.resolve(known(p.audio, words.slice(p.from, to))).catch(() => null);
    if (sc) sc.forEach((v, j) => { kn[p.from + j] = v; });
  }
  const kick = () => {
    q = q.then(async () => {
      for (let p; (p = pieces.find(x => !x.state));) {
        p.state = 1; p.text = String(await hear(p.audio) || '').trim(); p.state = 2;
        if (!words.length) p.audio = null; // no text to ask a second opinion about (FRE): a long recitation does not keep its sound
        const i = pieces.indexOf(p), c = compare(words, pieces.slice(0, i + 1).map(x => x.text).join(' '), true);
        p.from = i ? pieces[i - 1].to : 0; p.to = Math.max(p.from, c.done);
        await opinion(i - 1, c); // its end is settled now that the next piece is heard
        onPart?.({ marks: c.words.slice(0, c.done).map(x => x.state[0]).join(''), known: kn.slice(0, c.done), text: p.text }); // text: this piece as heard (FRE-02)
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
      const text = pieces.map(p => p.text).join(' ').trim(), c = compare(words, text);
      if (words.length) for (let i = 0; i < pieces.length; i++) await opinion(i, c, i === pieces.length - 1);
      return { text, known: kn.length ? Array.from({ length: words.length }, (_, i) => kn[i] || null) : undefined };
    }
  };
}
