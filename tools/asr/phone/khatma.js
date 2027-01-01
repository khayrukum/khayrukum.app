// REC-29: khatma in a worker, on the cores it is told to use. → { type: 'load' } ← { type: 'ready', … } → { type: 'hear', id, x } ← { type: 'heard', id, … }
import { heap, clock, file } from './heap.js';
import * as ort from '/site/assets/asr/ort.js';
import { khatmaHeard } from '../ctc.mjs';

const at = '/phone/models/khatma/', rt = '/site/assets/asr/ort-wasm-simd-threaded';
ort.env.wasm.wasmPaths = { wasm: rt + '.wasm', mjs: rt + '.mjs' };
let s, vocab;
self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'load') {
      ort.env.wasm.numThreads = m.threads;
      const got = { bytes: 0 }, t0 = clock(); let model = await file(at + 'khatma.onnx', got), data = await file(at + 'tezine.bin', got);
      vocab = JSON.parse(new TextDecoder().decode(await file(at + 'vocab.json', got))); const t1 = clock();
      s = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], externalData: [{ path: 'tezine.bin', data }] }); model = data = null;
      self.postMessage({ type: 'ready', bytes: got.bytes, transfer: t1 - t0, start: clock() - t1, heap: heap() });
    } else {
      const start = clock(), x = m.x;
      const { log_probs: lp } = await s.run({ audio_signal: new ort.Tensor('float32', x, [1, x.length]), length: new ort.Tensor('int64', new BigInt64Array([BigInt(x.length)]), [1]) });
      const r = khatmaHeard(lp.data, lp.dims[1], lp.dims[2], vocab, x.length / 16000);
      self.postMessage({ type: 'heard', id: m.id, r, start, end: clock(), heap: heap() });
    }
  } catch (e) { self.postMessage({ type: 'error', id: m.id, message: String(e?.message || e) }); }
};
