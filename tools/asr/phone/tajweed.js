// REC-29: tajweed-v2 in a worker, on the cores it is told to use: what it hears, without its judge (that is Python so far). Messages as khatma.js.
import { heap, clock, file } from './heap.js';
import * as ort from '/site/assets/asr/ort.js';
import { WhisperFeatureExtractor } from '/site/assets/asr/transformers.js';
import { MEL, RATE, padded, evenFrames, bestPath } from '../ctc.mjs';

const at = '/phone/models/tajweed/', rt = '/site/assets/asr/ort-wasm-simd-threaded';
ort.env.wasm.wasmPaths = { wasm: rt + '.wasm', mjs: rt + '.mjs' };
let s, symbols, mel;
self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'load') {
      ort.env.wasm.numThreads = m.threads;
      const got = { bytes: 0 }, t0 = clock(); let model = await file(at + 'tajweed-v2.onnx', got);
      symbols = JSON.parse(new TextDecoder().decode(await file(at + 'config.json', got))).phonemes; const t1 = clock();
      mel = new WhisperFeatureExtractor(MEL); s = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] }); model = null;
      self.postMessage({ type: 'ready', bytes: got.bytes, transfer: t1 - t0, start: clock() - t1, heap: heap() });
    } else {
      const start = clock(), f = evenFrames(await mel._extract_fbank_features(padded(m.x)));
      const { logprobs: lp } = await s.run({ mel: new ort.Tensor('float32', f.data, f.dims), riwaya: new ort.Tensor('int64', new BigInt64Array([0n]), [1]) });
      const r = bestPath(lp.data, lp.dims[1], lp.dims[2], symbols, m.x.length / RATE);
      self.postMessage({ type: 'heard', id: m.id, r, start, end: clock(), heap: heap() });
    }
  } catch (e) { self.postMessage({ type: 'error', id: m.id, message: String(e?.message || e) }); }
};
