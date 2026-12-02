// «سمّع الإجابة» (REC): the microphone, the speech worker, and the word marks. The model is fetched on the first use
// only; data/asr.json exists only in a build that carries it.
import { href } from './base.js';
import { compare } from './recite-check.js';

let info, worker = null, ready = null, seq = 0, loaded = false;
/** The model is in this page already (no download to show). */
export const isReady = () => loaded;
const waiting = new Map(), progress = new Set(), fail = new Set();

/** { model, bytes } when this build can check a recitation and this browser can record, else null. */
export async function available() {
  if (info === undefined) info = !navigator.mediaDevices?.getUserMedia || !window.Worker || !(window.AudioContext || window.webkitAudioContext) ? null : await fetch(href('data/asr.json')).then(r => r.json()).then(j => (j.model ? j : null), () => null);
  return info;
}

function boot() {
  if (worker) return;
  worker = new Worker(href('assets/js/rec/worker.js'), { type: 'module' });
  // a worker that cannot start (missing files, an old browser) fails what waits on it, never hangs
  worker.onerror = () => { worker = null; const e = new Error('worker'); fail.forEach(f => f(e)); fail.clear(); waiting.forEach(w => w.no(e)); waiting.clear(); ready = null; };
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'progress') progress.forEach(f => f(m.loaded, m.total));
    else if (m.type === 'heard' || (m.type === 'error' && m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); if (w) (m.type === 'heard' ? w.ok(m) : w.no(new Error(m.message))); }
  };
}

/** Starts fetching the model (once); `onProgress(loaded, total)` while it comes. */
export function prepare(onProgress) {
  boot(); if (onProgress) progress.add(onProgress);
  if (!ready) ready = new Promise((ok, no) => {
    fail.add(no);
    // a download or a model start that stops moving for a minute fails (and can be tried again), never hangs
    let dog; const pet = () => { clearTimeout(dog); dog = setTimeout(() => { worker?.terminate(); worker = null; ready = null; progress.delete(pet); no(new Error('stalled')); }, 60000); };
    const f = ({ data: m }) => { if (m.type === 'ready') { done(); loaded = true; ok(); } else if (m.type === 'error' && !m.id) { done(); ready = null; no(new Error(m.message)); } };
    const done = () => { clearTimeout(dog); progress.delete(pet); worker?.removeEventListener('message', f); };
    progress.add(pet); pet(); worker.addEventListener('message', f); worker.postMessage({ type: 'load', model: info.model });
  });
  return ready.finally(() => onProgress && progress.delete(onProgress));
}

/** Starts recording; → { level() 0…1, stop() → Promise<Float32Array 16 kHz> , cancel() }. Rejects when the microphone is refused. */
export async function record() {
  // iPhone Safari: an audio context made after an `await` is outside the tap and stays suspended (a flat level meter)
  const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); ac.resume?.().catch(() => {});
  // the microphone: the reader may take a moment to allow it; a request that never answers fails
  let stream; try { stream = await Promise.race([navigator.mediaDevices.getUserMedia({ audio: true }), new Promise((_, no) => setTimeout(() => no(new Error('mic')), 30000))]); } catch (e) { ac.close().catch(() => {}); throw e; }
  ac.resume?.().catch(() => {});
  // the samples themselves, from the audio graph (no MediaRecorder: on iPhone its file could not always be read back)
  const src = ac.createMediaStreamSource(stream); const proc = ac.createScriptProcessor(4096, 1, 1); const mute = ac.createGain(); mute.gain.value = 0;
  const chunks = []; let peak = 0, stopped = false;
  proc.onaudioprocess = e => { if (stopped) return; const x = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(x)); let m = 0; for (let i = 0; i < x.length; i += 8) m = Math.max(m, Math.abs(x[i])); peak = m; };
  src.connect(proc); proc.connect(mute); mute.connect(ac.destination);
  const end = () => { stopped = true; try { src.disconnect(); proc.disconnect(); } catch { /* gone */ } stream.getTracks().forEach(t => t.stop()); ac.close().catch(() => {}); };
  return {
    level: () => peak,
    cancel: end,
    async stop() {
      const rate = ac.sampleRate; end();
      const n = chunks.reduce((a, c) => a + c.length, 0);
      if (n < rate / 2) throw new Error('silence'); // nothing came from the microphone
      const all = new Float32Array(n); let o = 0, top = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
      for (let i = 0; i < n; i += 4) top = Math.max(top, Math.abs(all[i]));
      // a voice reaches well above this; below it the model only «hears» what it makes up (e.g. «والمؤمنين»)
      if (top < 0.02) throw Object.assign(new Error('quiet'), { level: top });
      // to 16 kHz: the mean of the samples that fall in each output sample
      const k = rate / 16000, out = new Float32Array(Math.floor(n / k));
      for (let i = 0; i < out.length; i++) { const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let sum = 0; for (let j = a; j < b; j++) sum += all[j]; out[i] = sum / (b - a); }
      return out;
    }
  };
}

// mean token log-probability. asr-bench 2026-12-02, the page's own code and 8-bit model (node-check --known): on the
// reciter's clear voice the model alone already leaves 100 % of recited verses with no false alarm (over a phone
// 98 %); at −1 the second opinion keeps that (phone 100 %) and still catches 92 % of cut and 95 % of replaced words
// (without it 97 % / 95 %); at −2 it lets too much off (90 % / 89 %). Its gain is on unclear reading, which the
// reciter's audio does not have — to be tuned on the readers' own recordings.
export const KNOWN_TH = -1;

/** What the model heard → { words: [{ w, state, heard }], extra, score, heard, grade: 'ok'|'mid'|'bad' }. */
export async function check(audio, expected) {
  await prepare(); const id = ++seq;
  const m = await new Promise((ok, no) => {
    const t = setTimeout(() => { waiting.delete(id); no(new Error('timeout')); }, 180000);
    waiting.set(id, { ok: x => { clearTimeout(t); ok(x); }, no: e => { clearTimeout(t); no(e); } }); worker.postMessage({ type: 'hear', id, audio, words: expected, model: info.model }, [audio.buffer]);
  });
  const r = compare(expected, m.text);
  // the second opinion (rec/known.js): a word marked wrong or missing that the model, asked about the known word
  // itself, finds likely enough was said, unclearly — it is let off as «near» (threshold: tools/asr/combine.mjs)
  if (m.known) r.words.forEach((x, i) => { if ((x.state === 'wrong' || x.state === 'missing') && m.known[i]?.[1] >= KNOWN_TH) r.words[i] = { ...x, state: 'near', why: 'known' }; });
  return { ...r, heard: m.text, grade: gradeOf(r.words.map(x => x.state[0]).join('')) };
}

/** The grade of a line of word marks (o right, n near, w wrong, m missing): also after the reader changed one. */
export function gradeOf(marks) {
  const bad = [...marks].filter(c => c === 'w' || c === 'm').length, near = [...marks].filter(c => c === 'n').length;
  return !bad && near <= 1 ? 'ok' : bad <= Math.max(1, Math.round(marks.length / 10)) ? 'mid' : 'bad';
}
