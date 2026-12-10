// «سمّع الإجابة» (REC): the microphone, the speech worker, and the word marks. The model is fetched on the first use
// only; data/asr.json exists only in a build that carries it.
import { href } from './base.js';
import { compare } from './recite-check.js';

let info, worker = null, ready = null, seq = 0, loaded = false;
/** The model is in this page already (no download to show). */
export const isReady = () => loaded;
const waiting = new Map(), progress = new Set(), fail = new Set();
const AudioCtx = () => window.AudioContext || window.webkitAudioContext;

/** { model, bytes } when this build can check a recitation and this browser can record, else null. */
export async function available() {
  if (info === undefined) info = !navigator.mediaDevices?.getUserMedia || !window.Worker || !AudioCtx() ? null : await fetch(href('data/asr.json')).then(r => r.json()).then(j => (j.model ? j : null), () => null);
  return info;
}

function boot() {
  if (worker) return;
  worker = new Worker(href('assets/js/rec/worker.js'), { type: 'module' });
  // a worker that cannot start (missing files, an old browser) fails what waits on it, never hangs
  worker.onerror = () => { worker = null; const e = new Error('worker'); fail.forEach(f => f(e)); fail.clear(); waiting.forEach(w => w.no?.(e)); waiting.clear(); ready = null; };
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'progress') progress.forEach(f => f(m.loaded, m.total));
    else if (m.type === 'part') waiting.get(m.id)?.part?.(m);
    else if (m.type === 'heard' || (m.type === 'error' && m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); if (w) (m.type === 'heard' ? w.ok(m) : w.no(new Error(m.message))); }
  };
}

/** Starts fetching the model (once); `onProgress(loaded, total)` while it comes. */
export function prepare(onProgress) {
  boot(); if (onProgress) progress.add(onProgress);
  if (!ready) ready = new Promise((ok, no) => {
    fail.add(no);
    // a download or a model start that stops moving for a minute fails (and can be tried again), never hangs
    let dog; const pet = () => { clearTimeout(dog); dog = setTimeout(() => { worker?.terminate(); worker = null; ready = null; progress.delete(pet); no(new Error('stalled')); }, 6e4); };
    const f = ({ data: m }) => { if (m.type === 'ready') { done(); loaded = true; ok(); } else if (m.type === 'error' && !m.id) { done(); ready = null; no(new Error(m.message)); } };
    const done = () => { clearTimeout(dog); progress.delete(pet); worker?.removeEventListener('message', f); };
    progress.add(pet); pet(); worker.addEventListener('message', f); worker.postMessage({ type: 'load', model: info.model });
  });
  return ready.finally(() => onProgress && progress.delete(onProgress));
}

// the second opinion (rec/known.js): a word marked wrong or missing that the model, asked about the known word
// itself, finds likely enough was said, unclearly — it is let off as «near» (threshold: tools/asr/combine.mjs)
const soft = (c, k) => ((c === 'w' || c === 'm') && k?.[1] >= KNOWN_TH ? 'n' : c);

// REC-13: a page that is left gives the microphone back at once — a page kept in the browser's memory with an open
// microphone (back/forward cache, another tab) makes the next request on the phone fail or hang until the browser
// is closed (owner 2026-12-09 and 2026-12-10: «بتشتغل بس لما اقفل البراوزر و افتحه تاني»)
const open = new Set();
globalThis.addEventListener?.('pagehide', () => { for (const end of [...open]) end(); });

// the microphone, or 'mic' after `ms`; one that opens after that is closed again, never left on
let granted = false;
const mic = ms => new Promise((ok, no) => {
  let t = setTimeout(() => { t = 0; no(new Error('mic')); }, ms);
  const gone = () => { if (t) { clearTimeout(t); t = 0; no(new Error('mic')); } };
  globalThis.addEventListener?.('pagehide', gone, { once: true });
  navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { if (t) { clearTimeout(t); ok(s); } else s.getTracks().forEach(x => x.stop()); }, no);
});

/**
 * Starts recording; the sound goes to the worker as it comes and is heard there piece by piece (REC-08, rec/live.js).
 * onPart(marks): the marks of the words recited so far, while the recitation goes on.
 * onText(text): each piece as it was heard (FRE-02: a recitation whose text is not known beforehand).
 * → { level() 0…1, cancel(), stop() → Promise<{ words: [{ w, state, heard }], extra, score, heard }> (the grade: gradeOf) }
 * Rejects when the microphone is refused.
 */
export async function record(expected, onPart, onText) {
  // iPhone Safari: an audio context made after an `await` is outside the tap and stays suspended (a flat level meter)
  const ac = new (AudioCtx())(); ac.resume?.().catch(() => {});
  // the microphone: the reader may take a moment to allow it; a request that never answers fails
  // (REC-10) once it was allowed on this page it opens at once: one that does not within 5 s is asked for again
  let stream; try { stream = await (granted ? mic(5e3).catch(e => { if (e.message !== 'mic') throw e; return mic(8e3); }) : mic(3e4)); granted = true; } catch (e) { granted = false; ac.close().catch(() => {}); throw e; }
  ac.resume?.().catch(() => {});
  // the samples themselves, from the audio graph (no MediaRecorder: on iPhone its file could not always be read back)
  const src = ac.createMediaStreamSource(stream); const proc = ac.createScriptProcessor(4096, 1, 1); const mute = ac.createGain(); mute.gain.value = 0;
  boot(); const id = ++seq, rate = ac.sampleRate; let peak = 0, top = 0, n = 0, stopped = false;
  worker.postMessage({ type: 'start', id, model: info.model, rate, words: expected });
  waiting.set(id, { part: m => { onPart?.([...m.marks].map((c, i) => soft(c, m.known[i])).join('')); onText?.(m.text || ''); } });
  proc.onaudioprocess = e => { if (stopped) return; const x = new Float32Array(e.inputBuffer.getChannelData(0)); let m = 0; for (let i = 0; i < x.length; i += 4) m = Math.max(m, Math.abs(x[i])); peak = m; top = Math.max(top, m); n += x.length; worker?.postMessage({ type: 'pcm', id, x }, [x.buffer]); };
  src.connect(proc); proc.connect(mute); mute.connect(ac.destination);
  const end = () => { stopped = true; open.delete(end); try { src.disconnect(); proc.disconnect(); } catch { /* gone */ } stream.getTracks().forEach(t => t.stop()); ac.close().catch(() => {}); };
  open.add(end);
  const drop = () => { waiting.get(id)?.no?.(new Error('cancelled')); waiting.delete(id); worker?.postMessage({ type: 'drop', id }); };
  return {
    level: () => peak,
    cancel() { end(); drop(); },
    async stop() {
      end();
      if (n < rate / 2) { drop(); throw new Error('silence'); } // nothing came from the microphone
      // a voice reaches well above this; below it the model only «hears» what it makes up (e.g. «والمؤمنين»)
      if (top < 0.02) { drop(); throw Object.assign(new Error('quiet'), { level: top }); }
      await prepare();
      const m = await new Promise((ok, no) => {
        // what is left to hear when the recitation stops: the last piece, more on a slow phone
        const t = setTimeout(() => { no(new Error('timeout')); drop(); }, 18e4 + n / rate * 2e3);
        waiting.set(id, { ...waiting.get(id), ok: x => { clearTimeout(t); ok(x); }, no: e => { clearTimeout(t); no(e); } }); worker.postMessage({ type: 'end', id });
      });
      const r = compare(expected, m.text);
      if (m.known) r.words.forEach((x, i) => { const c = soft(x.state[0], m.known[i]); if (c !== x.state[0]) r.words[i] = { ...x, state: 'near', why: 'known' }; });
      return { ...r, heard: m.text };
    }
  };
}

// mean token log-probability. asr-bench 2026-12-02, the page's own code and 8-bit model (node-check --known): on the
// reciter's clear voice the model alone already leaves 100 % of recited verses with no false alarm (over a phone
// 98 %); at −1 the second opinion keeps that (phone 100 %) and still catches 92 % of cut and 95 % of replaced words
// (without it 97 % / 95 %); at −2 it lets too much off (90 % / 89 %). Its gain is on unclear reading, which the
// reciter's audio does not have — to be tuned on the readers' own recordings.
export const KNOWN_TH = -1;

/** The grade of a line of word marks (o right, n near, w wrong, m missing): also after the reader changed one. */
export function gradeOf(marks) {
  const bad = [...marks].filter(c => c === 'w' || c === 'm').length, near = [...marks].filter(c => c === 'n').length;
  return !bad && near <= 1 ? 'ok' : bad <= Math.max(1, Math.round(marks.length / 10)) ? 'mid' : 'bad';
}
