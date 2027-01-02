// REC-26: khatma following the clips of bench.py --dump word by word (tools/asr/stream.mjs), in the page's onnxruntime-web
// on one thread, against a clock: how many marks are right, and how long after a word its mark appears.
//   node tools/asr/stream-check.mjs <model.onnx> <weights file> <vocab.json> <clips dir> [--shard i/n] [--load 0.1] [--set hop=1,window=8] > live.json
//   node tools/asr/stream-check.mjs --delay live.json …      the delays, a table (of node-check.mjs --live too: the waiting
//                                                            for the end of a piece alone, without the time it takes to hear it)
// --load: what a pass costs, in seconds per second of sound (0.1: a laptop's or the runner's single thread; 0.4: a
//   machine four times slower). The clock is counted from it, not measured, so that a run can be repeated.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { wordsOfFrames } from './khatma-check.mjs';
import { follower, play, LIVE } from './stream.mjs';

/** Where each word of a clip ends (s): `at` (its words' starts and the end) of the clip it was made from, and its length. */
export function ends(c, ok) {
  if (!ok?.at) return null;
  const e = ok.at.slice(1), k = c.k, d = c.secs - ok.secs; // a word cut or replaced moves the ones after it
  return k == null ? e : e.map((x, i) => (i < k ? x : i === k && c.case === 'del' ? ok.at[k] : x + d));
}

const q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN);
/** The delays: every word of the clips recited right; the changed word of the others, when it was marked. */
export function delays(rows) {
  const by = new Map(rows.filter(r => r.case === 'ok').map(r => [r.part + r.key, r])), g = new Map();
  for (const r of rows) {
    const e = ends(r, by.get(r.part + r.key)); if (!e) continue;
    const x = g.get(r.case) || { d: [], n: 0 }; g.set(r.case, x);
    const once = new Set(); // a mark may be corrected later (rec/live.js): the first one counts
    for (const [w, m, t] of r.shown) if (!once.has(w) && (r.k == null ? w < e.length - 1 : w === r.k && (m === 'wrong' || m === 'missing'))) { once.add(w); x.d.push(t - e[w]); }
    x.n++;
  }
  const f = v => (Number.isNaN(v) ? '—' : v.toFixed(1) + ' s');
  return ['| case | clips | marks timed | half within | 9 of 10 within | the slowest |', '|---|---|---|---|---|---|',
    ...[...g].map(([c, x]) => `| ${c} | ${x.n} | ${x.d.length} | ${f(q(x.d, 0.5))} | ${f(q(x.d, 0.9))} | ${f(q(x.d, 1))} |`)].join('\n');
}

async function main() {
  const args = process.argv.slice(2), opt = n => args.includes(n) ? args[args.indexOf(n) + 1] : null;
  if (args[0] === '--delay') { console.log(delays(args.slice(1).flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8'))))); return; }
  const [model, weights, vocabFile, clips] = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
  const [si, sn] = (opt('--shard') || '0/1').split('/').map(Number), load = +(opt('--load') || 0.1);
  const set = { ...LIVE, ...Object.fromEntries((opt('--set') || '').split(',').filter(Boolean).map(x => x.split('=')).map(([k, v]) => { if (!(k in LIVE)) throw new Error(`--set: ${k}?`); return [k, +v]; })) };
  const ort = createRequire(import.meta.url)('onnxruntime-web'); ort.env.wasm.numThreads = 1;
  const vocab = JSON.parse(fs.readFileSync(vocabFile, 'utf8')), blank = Object.keys(vocab).length - 1;
  const s = await ort.InferenceSession.create(fs.readFileSync(model), { executionProviders: ['wasm'], externalData: [{ path: path.basename(weights), data: fs.readFileSync(weights) }] });
  const read = f => { const b = fs.readFileSync(f), n = (b.length - 44) / 2, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + 2 * i) / 32768; return x; };
  const out = [];
  for (const c of JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8')).filter((_, i) => i % sn === si)) {
    const x = read(path.join(clips, c.wav)), secs = x.length / 16000; let took = 0, sound = 0;
    const hear = async (a, b) => {
      const y = x.slice(Math.floor(a * 16000), Math.floor(b * 16000)), t = performance.now();
      const { log_probs: lp } = await s.run({ audio_signal: new ort.Tensor('float32', y, [1, y.length]), length: new ort.Tensor('int64', new BigInt64Array([BigInt(y.length)]), [1]) });
      took += (performance.now() - t) / 1000; sound += y.length / 16000;
      const [, frames, size] = lp.dims, ids = [];
      for (let f = 0; f < frames; f++) { let m = 0; for (let i = 1; i < size; i++) if (lp.data[f * size + i] > lp.data[f * size + m]) m = i; ids.push(m); }
      const step = y.length / 16000 / frames; let l = ids.length - 1; while (l >= 0 && ids[l] === blank) l--;
      return { ...wordsOfFrames(ids, vocab, blank, step), end: (l + 1) * step };
    };
    const f = follower(c.expected, set), r = await play(f, secs, hear, n => n * load, set.hop);
    out.push({ ...c, model: 'khatma-live', took, sound, passes: r.passes, busy: r.busy, heard: '', marks: f.marks, shown: r.marks });
  }
  process.stdout.write(JSON.stringify(out));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) await main();
