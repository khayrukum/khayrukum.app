// Speech recognition for «التسميع» (REC), in a worker so that the page stays smooth.
// The model runs on the phone: the audio never leaves it. Files come from this site only and are kept by the
// service worker once fetched (never precached). A model file larger than the host allows is split into parts
// (<file>.part0, .part1, … listed in models/<name>/parts.json) and joined here.
//   → { type: 'load', model }                 ← { type: 'progress', loaded, total } … { type: 'ready' } | { type: 'error', message }
//   A recitation is heard while it goes on (REC-08, rec/live.js):
//   → { type: 'start', id, model, rate, words }   → { type: 'pcm', id, x: Float32Array at `rate` } …   → { type: 'end', id } | { type: 'drop', id }
//   ← { type: 'part', id, marks, known } after each piece   ← { type: 'heard', id, text, ms, known? } | { type: 'error', id, message }
//   Where a piece has a word wrong or missing, `known` gives its words' [lowest, mean] token log-probability in the
//   known text as written (the second opinion, rec/known.js; with the diacritics: the Quran model reads them —
//   without, it barely helps, asr-bench 2026-12-02).
import { pipeline, env } from '../../asr/transformers.js';
import { session } from './live.js';
import { knownScores } from './known.js';

const BASE = new URL('../../../', import.meta.url).href;
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = BASE + 'models/';
env.useBrowserCache = false; // the service worker keeps the files (one copy)
env.backends.onnx.wasm.wasmPaths = { wasm: BASE + 'assets/asr/ort-wasm-simd-threaded.wasm', mjs: BASE + 'assets/asr/ort-wasm-simd-threaded.mjs' };
// REC-16: with cross-origin isolation (sw.js, _headers) the model uses up to 4 cores, one left for the page
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;

let asr = null, loading = null, parts = {}, loaded = 0, total = 0;
const post = m => self.postMessage(m), live = new Map();

// joins split files; counts bytes for the progress bar
// (Transformers.js 3.x fetches with the global fetch)
const baseFetch = self.fetch.bind(self);
self.fetch = async (url, init) => {
  const u = String(url); const name = u.split('/models/')[1];
  const split = name && parts[name.split('/')[0]]?.[name.split('/').slice(1).join('/')];
  const urls = split ? Array.from({ length: split }, (_, i) => `${u}.part${i}`) : [u];
  const rs = []; for (const x of urls) { const r = await baseFetch(x, init); if (!r.ok) return r; rs.push(r); }
  const size = rs.reduce((n, r) => n + (+r.headers.get('content-length') || 0), 0); total += size;
  let i = 0, reader = null;
  const body = new ReadableStream({
    async pull(c) {
      for (;;) {
        if (!reader) { if (i >= rs.length) { c.close(); return; } reader = rs[i++].body.getReader(); }
        const { done, value } = await reader.read();
        if (done) { reader = null; continue; }
        loaded += value.byteLength; post({ type: 'progress', loaded, total }); c.enqueue(value); return;
      }
    }
  });
  return new Response(body, { status: 200, headers: { 'content-type': rs[0].headers.get('content-type') || 'application/octet-stream', ...(size ? { 'content-length': String(size) } : {}) } });
};

async function load(model, single) {
  if (single !== false) env.backends.onnx.wasm.numThreads = 1; // only an explicit «several» (recite.js) leaves the cores on
  if (!loading) loading = (async () => {
    parts[model] = await baseFetch(`${BASE}models/${model}/parts.json`).then(r => (r.ok ? r.json() : {}), () => ({}));
    asr = await pipeline('automatic-speech-recognition', model, { dtype: 'q8', device: 'wasm' });
    // REC-16: half a second of silence heard once, so that a fault of the extra cores shows here (and the page starts
    // the model again on one) rather than at the reader's first recitation; a hang counts as a fault
    const n = env.backends.onnx.wasm.numThreads, tw = Date.now(); console.info('asr: threads', n, 'isolated', self.crossOriginIsolated); // REC-16 diagnosis
    if (n > 1) await Promise.race([asr(new Float32Array(8000), { language: 'arabic', task: 'transcribe', max_new_tokens: 2 }), new Promise((_, no) => setTimeout(() => no(new Error('threads')), 30000))]); // two tokens: the encoder pass is what tests the cores
    if (n > 1) console.info('asr: warm-up on', n, 'threads in', Date.now() - tw, 'ms');
  })();
  return loading;
}

self.onmessage = async ({ data: m }) => {
  if (m.type === 'load') {
    try { await load(m.model, m.single); post({ type: 'ready' }); } catch (e) { loading = null; post({ type: 'error', message: String(e?.message || e) }); }
  } else if (m.type === 'start') {
    const t = performance.now();
    const c = { max_new_tokens: 440 }; // REC-27: with the 4 it starts from, under the decoder's 448 places
    const hear = async a => (await load(m.model), await asr(a, { ...c, language: 'arabic', task: 'transcribe' }).catch(() => asr(a, c))).text;
    live.set(m.id, { t, s: session({ rate: m.rate, words: m.words || [], hear, known: (a, w) => knownScores(asr, a, w), onPart: p => post({ type: 'part', id: m.id, ...p }) }) });
  } else if (m.type === 'pcm') live.get(m.id)?.s.push(m.x);
  else if (m.type === 'drop') { live.get(m.id)?.s.pieces.splice(0); live.delete(m.id); } // nothing more of it is heard
  else if (m.type === 'end') {
    const L = live.get(m.id); live.delete(m.id);
    try { const r = await L.s.end(); post({ type: 'heard', id: m.id, ...r, ms: Math.round(performance.now() - L.t) }); } catch (e) { post({ type: 'error', id: m.id, message: String(e?.message || e) }); }
  }
};
