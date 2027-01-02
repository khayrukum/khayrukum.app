// «سمّع الإجابة» (REC): the microphone, the speech worker, and the word marks. The model is fetched on the first use
// only; data/asr.json exists only in a build that carries it.
import { href } from './base.js';
import { compare } from './recite-check.js';
import { log } from './diag.js';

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

/** Starts fetching the model (once); `onProgress(loaded, total)` while it comes. A model that cannot start on several
 *  cores (REC-16: a browser that refuses the extra workers) is started again, once, on one. */
// REC-16: several cores only where asked (`?asr=threads`, the trial smoke): on the trial site (2026-12-12) the check on
// several cores never finished, and the fallback did not see it. One core until that is understood
const many = new URLSearchParams(globalThis.location?.search || '').get('asr') === 'threads';
let single = !many, prep = null;
export function prepare(onProgress) {
  if (onProgress) progress.add(onProgress);
  // one start shared by every caller; a start that fails (a stall too: a thread that never comes may hang) is tried
  // again once on one core, and a worker lost later (ready cleared) starts anew
  if (!prep || !ready) prep = prepare1().catch(e => {
    if (single) throw e;
    single = true; worker?.terminate(); worker = null; ready = null; return prepare1();
  }).catch(e => { prep = null; throw e; });
  return prep.finally(() => onProgress && progress.delete(onProgress));
}
function prepare1() {
  boot();
  if (!ready) ready = new Promise((ok, no) => {
    fail.add(e => { done(); no(e); });
    // a download or a model start that stops moving for a minute fails (and can be tried again), never hangs
    let dog; const pet = () => { clearTimeout(dog); dog = setTimeout(() => { worker?.terminate(); worker = null; ready = null; progress.delete(pet); no(new Error('stalled')); }, 6e4); };
    const f = ({ data: m }) => { if (m.type === 'ready') { done(); loaded = true; ok(); } else if (m.type === 'error' && !m.id) { done(); ready = null; no(new Error(m.message)); } };
    const done = () => { clearTimeout(dog); progress.delete(pet); worker?.removeEventListener('message', f); };
    progress.add(pet); pet(); worker.addEventListener('message', f); worker.postMessage({ type: 'load', model: info.model, single });
  });
  return ready;
}

// the second opinion (rec/known.js): a word marked wrong or missing that the model, asked about the known word
// itself, finds likely enough was said, unclearly — it is let off as «near» (threshold: tools/asr/combine.mjs)
const soft = (c, k) => ((c === 'w' || c === 'm') && k?.[1] >= KNOWN_TH ? 'n' : c);

// REC-13: a page that is left gives the microphone back at once. One of the candidates for «the microphone is
// refused until the browser is closed» on the iPhone (owner 2026-12-09 and 2026-12-10); the others are handled in
// `record` (the audio session's type) and by asking once only (no second request outside the tap).
const open = new Set();
globalThis.addEventListener?.('pagehide', () => { for (const end of [...open]) end(); });

// the microphone, or 'mic' after `ms` or when the page is left; one that opens after that is closed again, never left on
let granted = false;
const mic = ms => new Promise((ok, no) => {
  const t0 = Date.now(), dt = () => Date.now() - t0; log('mic ask', ms);
  const done = () => { clearTimeout(t); t = 0; globalThis.removeEventListener?.('pagehide', gone); };
  const gone = () => { if (t) { done(); log('mic timeout', dt()); no(new Error('mic')); } };
  let t = setTimeout(gone, ms);
  globalThis.addEventListener?.('pagehide', gone);
  navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { log(t ? 'mic ok' : 'mic late', dt()); if (t) { done(); ok(s); } else s.getTracks().forEach(x => x.stop()); }, e => { log('mic err', `${e?.name}: ${String(e?.message).slice(0, 70)} ${dt()}`); if (t) { done(); no(e); } });
});
// iPhone: a page that has played sound keeps the audio session for playing only (core/audio.js, AUD-02), and a
// microphone asked for in that state can be refused: the session is opened for both while recording, then given back
const session = type => { try { const a = navigator.audioSession; if (!a) return null; const was = a.type; a.type = type; log('session', `${was}>${a.type}`); return was; } catch { return null; } };
// REC-20: what the phone did to the microphone while it was open (a call, Siri, a headset, the lock screen)
const watch = (stream, ac) => { for (const k of stream.getAudioTracks()) for (const e of ['ended', 'mute', 'unmute']) k.addEventListener(e, () => log('track ' + e)); ac.addEventListener?.('statechange', () => log('ctx', ac.state)); };
/**
 * RNG-40 «الترديد» by voice: the microphone's loudness only (no model, nothing recorded or sent), so the recitation
 * goes on as soon as the reader has repeated and fallen silent. → { level() 0…1 (RMS), close() }. Rejects when refused.
 * Opened on a tap (iPhone), kept open for the whole session; the audio session plays and records meanwhile.
 * onLost(): the microphone ended by itself (RNG-41).
 */
export async function ear(onLost) {
  const ac = new (AudioCtx())(); ac.resume?.().catch(() => {});
  const t0 = Date.now(), was = session('play-and-record');
  let stream; try { stream = await mic(granted ? 8e3 : 3e4); granted = true; } catch (e) { granted = false; if (was) session(was); ac.close().catch(() => {}); try { e.ms = Date.now() - t0; } catch { /* frozen */ } throw e; }
  ac.resume?.().catch(() => {}); watch(stream, ac);
  const src = ac.createMediaStreamSource(stream), an = ac.createAnalyser(), mute = ac.createGain(); an.fftSize = 1024; mute.gain.value = 0;
  src.connect(an); an.connect(mute); mute.connect(ac.destination); const buf = new Float32Array(an.fftSize);
  let shut = false;
  const close = () => { if (shut) return; shut = true; open.delete(close); try { src.disconnect(); an.disconnect(); } catch { /* gone */ } stream.getTracks().forEach(t => t.stop()); ac.close().catch(() => {}); if (was) session(was === 'play-and-record' ? was : 'playback'); }; // RNG-41: the recitation plays on
  open.add(close);
  // RNG-41: the phone took the microphone away (a car or a headset took the line, a call): closed, and said once
  for (const t of stream.getAudioTracks()) t.addEventListener('ended', () => { if (shut) return; close(); onLost?.(); });
  return { level: () => { if (shut) return 0; an.getFloatTimeDomainData(buf); let q = 0; for (let i = 0; i < buf.length; i++) q += buf[i] * buf[i]; return Math.sqrt(q / buf.length); }, close };
}
/** What the browser said when it refused or failed, for the reader to pass on: « (Name: message, 120 ms)». */
export const why = e => (e?.name ? ` (${e.name}${e.message ? ': ' + String(e.message).slice(0, 70) : ''}${e.ms != null ? ', ' + e.ms + ' ms' : ''})` : '');

/**
 * Starts recording; the sound goes to the worker as it comes and is heard there piece by piece (REC-08, rec/live.js).
 * onPart(marks): the marks of the words recited so far, while the recitation goes on.
 * onText(text, lost): each piece as it was heard (FRE-02: a recitation whose text is not known beforehand); lost: it could not be.
 * REC-28: a word not heard has the state «unheard» (mark u).
 * → { level() 0…1, cancel(), stop() → Promise<{ words: [{ w, state, heard }], extra, score, heard }> (the grade: gradeOf) }
 * Rejects when the microphone is refused.
 */
export async function record(expected, onPart, onText) {
  // iPhone Safari: an audio context made after an `await` is outside the tap and stays suspended (a flat level meter)
  const ac = new (AudioCtx())(); ac.resume?.().catch(() => {});
  // the microphone: the reader may take a moment to allow it; a request that never answers fails (REC-10: 30 s the
  // first time, 8 s once it was allowed on this page). Asked once only: a second request would be outside the tap.
  const t0 = Date.now(), was = session('play-and-record');
  let stream; try { stream = await mic(granted ? 8e3 : 3e4); granted = true; } catch (e) { granted = false; if (was) session(was); ac.close().catch(() => {}); try { e.ms = Date.now() - t0; } catch { /* frozen */ } throw e; }
  ac.resume?.().catch(() => {}); watch(stream, ac);
  let stopped = false, src, proc, t1 = 0;
  const end = () => { stopped = true; open.delete(end); try { src?.disconnect(); proc?.disconnect(); } catch { /* gone */ } stream.getTracks().forEach(t => t.stop()); ac.close().catch(() => {}); if (was) session(was === 'play-and-record' ? was : 'playback'); }; // RNG-41: the recitation plays on
  open.add(end);
  try {
  // the samples themselves, from the audio graph (no MediaRecorder: on iPhone its file could not always be read back)
  src = ac.createMediaStreamSource(stream); proc = ac.createScriptProcessor(4096, 1, 1); const mute = ac.createGain(); mute.gain.value = 0;
  boot(); const id = ++seq, rate = ac.sampleRate; let peak = 0, top = 0, n = 0;
  worker.postMessage({ type: 'start', id, model: info.model, rate, words: expected });
  waiting.set(id, { part: m => { onPart?.([...m.marks].map((c, i) => soft(c, m.known[i])).join('')); onText?.(m.text || '', m.lost); } });
  proc.onaudioprocess = e => { if (stopped) return; const x = new Float32Array(e.inputBuffer.getChannelData(0)); let m = 0; for (let i = 0; i < x.length; i += 4) m = Math.max(m, Math.abs(x[i])); peak = m; top = Math.max(top, m); n += x.length; worker?.postMessage({ type: 'pcm', id, x }, [x.buffer]); };
  src.connect(proc); proc.connect(mute); mute.connect(ac.destination); t1 = performance.now(); log('rec start', rate);
  const drop = () => { waiting.get(id)?.no?.(new Error('cancelled')); waiting.delete(id); worker?.postMessage({ type: 'drop', id }); };
  return {
    level: () => peak,
    cancel() { end(); drop(); log('rec cancel'); },
    async stop() {
      end(); log('rec stop', `got ${n} want ${Math.round((performance.now() - t1) * rate / 1e3)}`);
      if (n < rate / 2) { drop(); throw new Error('silence'); } // nothing came from the microphone
      // a voice reaches well above this; below it the model only «hears» what it makes up (e.g. «والمؤمنين»)
      if (top < 0.02) { drop(); throw Object.assign(new Error('quiet'), { level: top }); }
      await prepare();
      const m = await new Promise((ok, no) => {
        // what is left to hear when the recitation stops: the last piece, more on a slow phone
        const t = setTimeout(() => { no(new Error('timeout')); drop(); }, 18e4 + n / rate * 2e3);
        waiting.set(id, { ...waiting.get(id), ok: x => { clearTimeout(t); ok(x); }, no: e => { clearTimeout(t); no(e); } }); worker.postMessage({ type: 'end', id });
      });
      const r = compare(expected, m.text, false, false, new Set(m.holes));
      for (const i of m.lost || []) r.words[i].state = 'unheard';
      if (m.known) r.words.forEach((x, i) => { const c = soft(x.state[0], m.known[i]); if (c !== x.state[0]) r.words[i] = { ...x, state: 'near', why: 'known' }; });
      return { ...r, heard: m.text };
    }
  };
  } catch (e) { end(); throw e; } // a microphone opened and then a failure: it is not left on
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
