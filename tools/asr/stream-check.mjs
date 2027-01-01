// REC-26: khatma following the clips of bench.py --dump word by word (tools/asr/stream.mjs), in the page's onnxruntime-web
// on one thread, against a clock: how many marks are right, and how long after a word its mark appears.
//   node tools/asr/stream-check.mjs <model.onnx> <weights file> <vocab.json> <clips dir> [--shard i/n] [--load 0.1] [--set hop=1,window=8] > live.json
//   node tools/asr/stream-check.mjs --delay live.json …      the delays and how busy the machine is, two tables (of node-check.mjs --live too: the waiting
//                                                            for the end of a piece alone, without the time it takes to hear it)
// --load: what a pass costs, in seconds per second of sound (0.1: a laptop's or the runner's single thread; 0.4: a
//   machine four times slower). The clock is counted from it, not measured, so that a run can be repeated.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { khatmaHeard } from './ctc.mjs';
import { delays, busyTable } from './delays.mjs';
import { follower, play, LIVE } from './stream.mjs';

async function main() {
  const args = process.argv.slice(2), opt = n => args.includes(n) ? args[args.indexOf(n) + 1] : null;
  if (args[0] === '--delay') { const rows = args.slice(1).flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8'))), busy = busyTable(rows); console.log(delays(rows) + (busy && '\n\n' + busy)); return; }
  const [model, weights, vocabFile, clips] = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
  const [si, sn] = (opt('--shard') || '0/1').split('/').map(Number), load = +(opt('--load') || 0.1);
  const set = { ...LIVE, ...Object.fromEntries((opt('--set') || '').split(',').filter(Boolean).map(x => x.split('=')).map(([k, v]) => { if (!(k in LIVE)) throw new Error(`--set: ${k}?`); return [k, +v]; })) };
  const ort = createRequire(import.meta.url)('onnxruntime-web'); ort.env.wasm.numThreads = 1;
  const vocab = JSON.parse(fs.readFileSync(vocabFile, 'utf8'));
  const s = await ort.InferenceSession.create(fs.readFileSync(model), { executionProviders: ['wasm'], externalData: [{ path: path.basename(weights), data: fs.readFileSync(weights) }] });
  const read = f => { const b = fs.readFileSync(f), n = (b.length - 44) / 2, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + 2 * i) / 32768; return x; };
  const out = [];
  for (const c of JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8')).filter((_, i) => i % sn === si)) {
    const x = read(path.join(clips, c.wav)), secs = x.length / 16000; let took = 0, sound = 0;
    const hear = async (a, b) => {
      const y = x.slice(Math.floor(a * 16000), Math.floor(b * 16000)), t = performance.now();
      const { log_probs: lp } = await s.run({ audio_signal: new ort.Tensor('float32', y, [1, y.length]), length: new ort.Tensor('int64', new BigInt64Array([BigInt(y.length)]), [1]) });
      took += (performance.now() - t) / 1000; sound += y.length / 16000;
      return khatmaHeard(lp.data, lp.dims[1], lp.dims[2], vocab, y.length / 16000);
    };
    const f = follower(c.expected, set), r = await play(f, secs, hear, n => n * load, set.hop);
    out.push({ ...c, model: 'khatma-live', took, sound, passes: r.passes, busy: r.busy, done: r.done, heard: '', marks: f.marks, shown: r.marks });
  }
  process.stdout.write(JSON.stringify(out));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) await main();
