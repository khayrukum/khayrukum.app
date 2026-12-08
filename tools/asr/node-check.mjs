// The exported model through Transformers.js — the same library and 8-bit weights the page will use — on the clips
// written by bench.py --dump, judged by the page's own comparison.
//   node tools/asr/node-check.mjs <model dir> <clips dir> [--known] > bench-js.json ; node tools/asr/score.mjs bench-js.json
// --known: also the page's second opinion (site/assets/js/rec/known.js), for tools/asr/combine.mjs
// --live: heard as the page hears a recitation since REC-08 (site/assets/js/rec/live.js): cut at the pauses, piece by
//         piece, the second opinion per piece — to be compared with the same clips heard whole or in 30 s windows
import fs from 'node:fs';
import path from 'node:path';
import { pipeline, env } from '@huggingface/transformers';
import { knownScores, plain } from '../../site/assets/js/rec/known.js';
import { session } from '../../site/assets/js/rec/live.js';

const [dir, clips] = process.argv.slice(2).filter(a => !a.startsWith('--')); const KNOWN = process.argv.includes('--known'), LIVE = process.argv.includes('--live');
env.allowRemoteModels = false; env.localModelPath = path.dirname(path.resolve(dir));
const asr = await pipeline('automatic-speech-recognition', path.basename(dir), { dtype: 'q8' });
const cases = JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8'));
const read = f => { const b = fs.readFileSync(f); const n = (b.length - 44) / 2; const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + 2 * i) / 32768; return x; };
const out = [];
for (const c of cases) {
  const t = Date.now();
  if (LIVE) {
    const hear = async a => (await asr(a, { language: 'arabic', task: 'transcribe' }).catch(() => asr(a))).text;
    const s = session({ rate: 16000, words: c.expected, hear, known: (a, w) => knownScores(asr, a, w) }), x = read(path.join(clips, c.wav));
    for (let i = 0; i < x.length; i += 4096) s.push(x.slice(i, i + 4096));
    const r = await s.end();
    out.push({ ...c, model: 'js/' + path.basename(dir) + '+live', took: (Date.now() - t) / 1000, heard: r.text, pieces: s.pieces.map(p => +(p.audio.length / 16000).toFixed(1)), ...(r.known ? { known: { diac: r.known } } : {}) });
    continue;
  }
  // PLN-21: longer than the model's 30 s window → in windows, as the page's worker does
  const long = c.secs > 30 ? { chunk_length_s: 30, stride_length_s: 5 } : {};
  const r = await asr(read(path.join(clips, c.wav)), { language: 'arabic', task: 'transcribe', ...long }).catch(() => asr(read(path.join(clips, c.wav)), long));
  const row = { ...c, model: 'js/' + path.basename(dir), took: (Date.now() - t) / 1000, heard: r.text.trim() };
  if (KNOWN && c.secs <= 30) row.known = { diac: await knownScores(asr, read(path.join(clips, c.wav)), c.expected), plain: await knownScores(asr, read(path.join(clips, c.wav)), c.expected.map(plain)) };
  out.push(row);
}
process.stdout.write(JSON.stringify(out));
