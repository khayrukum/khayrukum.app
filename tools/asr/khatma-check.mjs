// REC-18: a CTC model that writes words (adnanfet/khatma-model, a FastConformer) on the clips written by bench.py --dump,
// through onnxruntime-web (WebAssembly, one thread), to be scored as Whisper is (tools/asr/score.mjs).
//   node tools/asr/khatma-check.mjs <model.onnx> <weights file or -> <vocab.json> <clips dir> [--shard i/n] [--ort <folder with node_modules>] > khatma.json
// The model takes the sound itself (its log-mel is inside the graph) and gives one symbol of its vocabulary per 80 ms.
// --ort: another onnxruntime-web than the page's, for a model that needs a newer one.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/** CTC best path over a word-piece vocabulary («▁» starts a word) → { heard, times: seconds at which each word starts } */
export function wordsOfFrames(ids, vocab, blank, step) {
  let text = '', prev = blank; const times = [];
  ids.forEach((i, t) => {
    if (i !== prev && i !== blank) { const p = vocab[i] ?? ''; if (p.startsWith('▁') || !text) times.push(+(t * step).toFixed(2)); text += p; }
    prev = i;
  });
  return { heard: text.replaceAll('▁', ' ').replace(/\s+/g, ' ').trim(), times };
}

async function main() {
  const args = process.argv.slice(2), opt = n => args.includes(n) ? args[args.indexOf(n) + 1] : null;
  const [model, weights, vocabFile, clips] = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
  const [si, sn] = (opt('--shard') || '0/1').split('/').map(Number);
  const ort = createRequire(opt('--ort') ? path.resolve(opt('--ort'), 'package.json') : import.meta.url)('onnxruntime-web'); ort.env.wasm.numThreads = 1;
  const vocab = JSON.parse(fs.readFileSync(vocabFile, 'utf8')), blank = Object.keys(vocab).length - 1;
  const t0 = performance.now();
  const s = await ort.InferenceSession.create(fs.readFileSync(model), { executionProviders: ['wasm'], ...(weights !== '-' ? { externalData: [{ path: path.basename(weights), data: fs.readFileSync(weights) }] } : {}) });
  process.stderr.write(`onnxruntime-web ${ort.env.versions.web}: loaded in ${Math.round(performance.now() - t0)} ms\n`);
  const read = f => { const b = fs.readFileSync(f), n = (b.length - 44) / 2, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + 2 * i) / 32768; return x; };
  const out = [];
  for (const c of JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8')).filter((_, i) => i % sn === si)) {
    const x = read(path.join(clips, c.wav)), t = performance.now();
    const { log_probs: lp } = await s.run({ audio_signal: new ort.Tensor('float32', x, [1, x.length]), length: new ort.Tensor('int64', new BigInt64Array([BigInt(x.length)]), [1]) });
    const took = +((performance.now() - t) / 1000).toFixed(3), [, frames, size] = lp.dims, ids = [];
    for (let f = 0; f < frames; f++) { let b = 0; for (let i = 1; i < size; i++) if (lp.data[f * size + i] > lp.data[f * size + b]) b = i; ids.push(b); }
    out.push({ ...c, model: 'js/' + path.basename(model, '.onnx'), took, ...wordsOfFrames(ids, vocab, blank, x.length / 16000 / frames) });
  }
  process.stdout.write(JSON.stringify(out));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) await main();
