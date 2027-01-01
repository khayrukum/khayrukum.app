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
import { RATE, MEL, padded, evenFrames, bestPath } from './ctc.mjs';

async function main() {
  const args = process.argv.slice(2), [model, config, clips] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--shard');
  const [si, sn] = (args.includes('--shard') ? args[args.indexOf('--shard') + 1] : '0/1').split('/').map(Number);
  const { WhisperFeatureExtractor } = await import('@huggingface/transformers');
  const ort = createRequire(import.meta.url)('onnxruntime-web'); ort.env.wasm.numThreads = 1;
  const meta = JSON.parse(fs.readFileSync(config, 'utf8'));
  const mel = new WhisperFeatureExtractor(MEL);
  const s = await ort.InferenceSession.create(fs.readFileSync(model), { executionProviders: ['wasm'] });
  const read = f => { const b = fs.readFileSync(f), n = (b.length - 44) / 2, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + 2 * i) / 32768; return x; };
  const cases = JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8')).filter((_, i) => i % sn === si), out = [];
  for (const c of cases) {
    const x = read(path.join(clips, c.wav)), t0 = performance.now();
    if (c.secs > 29) { process.stderr.write(`${c.key}: longer than the model's 30 s, left out\n`); continue; }
    const f = evenFrames(await mel._extract_fbank_features(padded(x)));
    const { logprobs: lp } = await s.run({ mel: new ort.Tensor('float32', f.data, f.dims), riwaya: new ort.Tensor('int64', new BigInt64Array([0n]), [1]) });
    out.push({ ...c, model: 'js/' + path.basename(model, '.onnx'), took: +((performance.now() - t0) / 1000).toFixed(3), ...bestPath(lp.data, lp.dims[1], lp.dims[2], meta.phonemes, x.length / RATE) });
  }
  process.stdout.write(JSON.stringify(out));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) await main();
