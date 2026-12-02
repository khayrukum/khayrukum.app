// «سمّع الإجابة» (REC): the microphone, the speech worker, and the word marks. The model is fetched on the first use
// only; data/asr.json exists only in a build that carries it.
import { href } from './base.js';
import { compare } from './recite-check.js';

let info, worker = null, ready = null, seq = 0;
const waiting = new Map(), progress = new Set(), fail = new Set();

/** { model, bytes } when this build can check a recitation and this browser can record, else null. */
export async function available() {
  if (info === undefined) info = !navigator.mediaDevices?.getUserMedia || !window.Worker || !window.MediaRecorder ? null : await fetch(href('data/asr.json')).then(r => r.json()).then(j => (j.model ? j : null), () => null);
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
    const f = ({ data: m }) => { if (m.type === 'ready') { done(); ok(); } else if (m.type === 'error' && !m.id) { done(); ready = null; no(new Error(m.message)); } };
    const done = () => { clearTimeout(dog); progress.delete(pet); worker?.removeEventListener('message', f); };
    progress.add(pet); pet(); worker.addEventListener('message', f); worker.postMessage({ type: 'load', model: info.model });
  });
  return ready.finally(() => onProgress && progress.delete(onProgress));
}

/** Starts recording; → { level() 0…1, stop() → Promise<Float32Array 16 kHz> , cancel() }. Rejects when the microphone is refused. */
export async function record() {
  // iPhone Safari: an audio context made after an `await` is outside the tap and stays suspended (a flat level meter)
  const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); ac.resume?.().catch(() => {});
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { ac.close().catch(() => {}); throw e; }
  const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an); const buf = new Uint8Array(an.fftSize);
  const rec = new MediaRecorder(stream); const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start();
  const end = () => { stream.getTracks().forEach(t => t.stop()); ac.close().catch(() => {}); };
  return {
    level() { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); return m / 128; },
    cancel() { try { rec.stop(); } catch { /* already stopped */ } end(); },
    stop: () => new Promise((ok, no) => {
      rec.onstop = async () => {
        end();
        try {
          const raw = await new Blob(chunks, { type: rec.mimeType }).arrayBuffer();
          const dec = await new AC().decodeAudioData(raw);
          const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(dec.duration * 16000)), 16000);
          const src = off.createBufferSource(); src.buffer = dec; src.connect(off.destination); src.start();
          ok((await off.startRendering()).getChannelData(0));
        } catch (e) { no(e); }
      };
      rec.stop();
    })
  };
}

/** What the model heard → { words: [{ w, state, heard }], extra, score, heard, grade: 'ok'|'mid'|'bad' }. */
export async function check(audio, expected) {
  await prepare(); const id = ++seq;
  const m = await new Promise((ok, no) => {
    const t = setTimeout(() => { waiting.delete(id); no(new Error('timeout')); }, 180000);
    waiting.set(id, { ok: x => { clearTimeout(t); ok(x); }, no: e => { clearTimeout(t); no(e); } }); worker.postMessage({ type: 'hear', id, audio, model: info.model }, [audio.buffer]);
  });
  const r = compare(expected, m.text);
  const bad = r.words.filter(x => x.state === 'wrong' || x.state === 'missing').length, near = r.words.filter(x => x.state === 'near').length;
  return { ...r, heard: m.text, grade: !bad && near <= 1 ? 'ok' : bad <= Math.max(1, Math.round(r.words.length / 10)) ? 'mid' : 'bad' };
}
