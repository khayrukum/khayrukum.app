// Speech recognition for «التسميع» (REC), in a worker so that the page stays smooth.
// The model runs on the phone: the audio never leaves it. Files come from this site only and are kept by the
// service worker once fetched (never precached). A model file larger than the host allows is split into parts
// (<file>.part0, .part1, … listed in models/<name>/parts.json) and joined here.
//   → { type: 'load', model }                 ← { type: 'progress', loaded, total } … { type: 'ready' } | { type: 'error', message }
//   → { type: 'hear', id, audio: Float32Array (16 kHz mono), words? }   ← { type: 'heard', id, text, ms, known? } | { type: 'error', id, message }
//   With the expected `words`, and when the comparison finds a word wrong or missing, `known` gives every word's
//   [lowest, mean] token log-probability in the known text as written (the second opinion, rec/known.js; with the
//   diacritics: the Quran model reads them — without, it barely helps, asr-bench 2026-12-02).
import { pipeline, env } from '../../asr/transformers.js';
import { compare } from '../core/recite-check.js';
import { knownScores } from './known.js';

const BASE = new URL('../../../', import.meta.url).href;
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = BASE + 'models/';
env.useBrowserCache = false; // the service worker keeps the files (one copy)
env.backends.onnx.wasm.wasmPaths = { wasm: BASE + 'assets/asr/ort-wasm-simd-threaded.wasm', mjs: BASE + 'assets/asr/ort-wasm-simd-threaded.mjs' };
env.backends.onnx.wasm.numThreads = 1; // no cross-origin isolation, so no shared memory

let asr = null, loading = null, parts = {}, loaded = 0, total = 0;
const post = m => self.postMessage(m);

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

async function load(model) {
  if (!loading) loading = (async () => {
    parts[model] = await baseFetch(`${BASE}models/${model}/parts.json`).then(r => (r.ok ? r.json() : {}), () => ({}));
    asr = await pipeline('automatic-speech-recognition', model, { dtype: 'q8', device: 'wasm' });
  })();
  return loading;
}

self.onmessage = async ({ data: m }) => {
  if (m.type === 'load') {
    try { await load(m.model); post({ type: 'ready' }); } catch (e) { loading = null; post({ type: 'error', message: String(e?.message || e) }); }
  } else if (m.type === 'hear') {
    try {
      await load(m.model); const t = performance.now();
      // PLN-21: a whole page is longer than the model's 30 s window: heard in overlapping windows; the second opinion
      // (teacher forcing on the whole text) only fits one window
      const long = m.audio.length > 30 * 16000 ? { chunk_length_s: 30, stride_length_s: 5 } : null;
      const r = await asr(m.audio, { language: 'arabic', task: 'transcribe', ...long }).catch(() => asr(m.audio, long || undefined));
      const text = String(r.text || '').trim(); let known;
      if (!long && m.words?.length && compare(m.words, text).words.some(x => /^[wm]/.test(x.state))) known = await knownScores(asr, m.audio, m.words).catch(() => null);
      post({ type: 'heard', id: m.id, text, known, ms: Math.round(performance.now() - t) });
    } catch (e) { post({ type: 'error', id: m.id, message: String(e?.message || e) }); }
  }
};
