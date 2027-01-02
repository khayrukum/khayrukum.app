// REC-18: a tajweed-aware CTC model (HisnLabs/tajweed-v2) on the clips written by bench.py --dump, heard as the page
// would hear them: the log-mel of the page's Transformers.js and the page's onnxruntime-web (WebAssembly, one thread).
//   node tools/asr/tajweed-check.mjs <model.onnx> <config.json> <clips dir> [--shard i/n] > tajweed.json
//   python3 tools/asr/tajweed-judge.py tajweed.json
// The model writes the Quran phonetic script (a long vowel once per count, marks for ghunna, ikhfāʾ, iqlāb, qalqala):
// each row gets `heard` (the script), `probs` and `times` (per symbol); the judging is the model's own rule engine.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const RATE = 16000, LEAD = 0.4; // the training clips start and end with 0.4 s of silence (the model's inference.py)

/** CTC best path: repeats joined, blanks (0) dropped → { heard, probs, times } — times in seconds of the clip, plus the end of the last sound. */
export function bestPath(logprobs, frames, size, symbols, secs) {
  const step = (secs + 2 * LEAD) / frames, probs = [], times = []; let heard = '', prev = 0, last = -1;
  for (let t = 0; t < frames; t++) {
    let best = 0; for (let i = 1; i < size; i++) if (logprobs[t * size + i] > logprobs[t * size + best]) best = i;
    if (best && best !== prev) { heard += symbols[best - 1]; probs.push(+Math.exp(logprobs[t * size + best]).toFixed(3)); times.push(+((t + 0.5) * step - LEAD).toFixed(3)); }
    if (best) last = t;
    prev = best;
  }
  times.push(+(last < 0 ? 0 : (last + 1) * step - LEAD).toFixed(3)); // the end of the last sound
  return { heard, probs, times };
}

async function main() {
  const args = process.argv.slice(2), [model, config, clips] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--shard');
  const [si, sn] = (args.includes('--shard') ? args[args.indexOf('--shard') + 1] : '0/1').split('/').map(Number);
  const { WhisperFeatureExtractor } = await import('@huggingface/transformers');
  const ort = createRequire(import.meta.url)('onnxruntime-web'); ort.env.wasm.numThreads = 1;
  const meta = JSON.parse(fs.readFileSync(config, 'utf8'));
  const mel = new WhisperFeatureExtractor({ feature_size: 80, sampling_rate: RATE, n_fft: 400, hop_length: 160, chunk_length: 30, n_samples: 480000, nb_max_frames: 3000 });
  const s = await ort.InferenceSession.create(fs.readFileSync(model), { executionProviders: ['wasm'] });
  const read = f => { const b = fs.readFileSync(f), n = (b.length - 44) / 2, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + 2 * i) / 32768; return x; };
  const cases = JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8')).filter((_, i) => i % sn === si), out = [];
  for (const c of cases) {
    const x = read(path.join(clips, c.wav)), t0 = performance.now(), pad = Math.floor(RATE * LEAD);
    if (c.secs > 29) { process.stderr.write(`${c.key}: longer than the model's 30 s, left out\n`); continue; }
    const y = new Float32Array(x.length + 2 * pad); y.set(x, pad);
    const f = await mel._extract_fbank_features(y), [bands, have] = f.dims, n = Math.min(3000, Math.floor(have / 2) * 2);
    const d = new Float32Array(bands * n); for (let b = 0; b < bands; b++) d.set(f.data.subarray(b * have, b * have + n), b * n);
    const { logprobs: lp } = await s.run({ mel: new ort.Tensor('float32', d, [1, bands, n]), riwaya: new ort.Tensor('int64', new BigInt64Array([0n]), [1]) });
    out.push({ ...c, model: 'js/' + path.basename(model, '.onnx'), took: +((performance.now() - t0) / 1000).toFixed(3), ...bestPath(lp.data, lp.dims[1], lp.dims[2], meta.phonemes, x.length / RATE) });
  }
  process.stdout.write(JSON.stringify(out));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) await main();
