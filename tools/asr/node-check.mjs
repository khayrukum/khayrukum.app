// The exported model through Transformers.js — the same library and 8-bit weights the page will use — on the clips
// written by bench.py --dump, judged by the page's own comparison.
//   node tools/asr/node-check.mjs <model dir> <clips dir> [--known] > bench-js.json ; node tools/asr/score.mjs bench-js.json
// --known: also the page's second opinion (site/assets/js/rec/known.js), for tools/asr/combine.mjs
// --live: heard as the page hears a recitation since REC-08 (site/assets/js/rec/live.js): cut at the pauses, piece by
//         piece, the second opinion per piece — to be compared with the same clips heard whole or in 30 s windows
import fs from 'node:fs';
import path from 'node:path';
import { pipeline, env } from '@huggingface/transformers';
import { compare } from '../../site/assets/js/core/recite-check.js';
import { hear, knownScores, plain } from '../../site/assets/js/rec/known.js';
import { session } from '../../site/assets/js/rec/live.js';
import { KNOWN_TH } from '../../site/assets/js/core/recite.js';

const [dir, clips] = process.argv.slice(2).filter(a => !a.startsWith('--')); const KNOWN = process.argv.includes('--known'), LIVE = process.argv.includes('--live');
env.allowRemoteModels = false; env.localModelPath = path.dirname(path.resolve(dir));
const asr = await pipeline('automatic-speech-recognition', path.basename(dir), { dtype: 'q8' });
const cases = JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8'));
const read = f => { const b = fs.readFileSync(f); const n = (b.length - 44) / 2; const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + 2 * i) / 32768; return x; };
const out = [];
for (const c of cases) {
  const t = Date.now();
  if (LIVE) {
    let broke = null; // live.js keeps an error for end(): the wait below must see it
    const listen = async a => { try { return await hear(asr, a); } catch (e) { broke = e; throw e; } };
    // REC-26: `shown` — each mark and the second of the recitation it appears at, were a piece heard in no time
    const NAME = { o: 'right', n: 'near', w: 'wrong', m: 'missing' }, shown = [], last = []; let now = 0, parts = 0;
    const show = (l, kn) => l.forEach((m, i) => { const v = NAME[(m === 'w' || m === 'm') && kn?.[i]?.[1] >= KNOWN_TH ? 'n' : m]; if (last[i] !== v) { last[i] = v; shown.push([i, v, now]); } });
    const x = read(path.join(clips, c.wav)), s = session({ rate: 16000, words: c.expected, hear: listen, known: (a, w) => knownScores(asr, a, w), onPart: p => { parts++; show([...p.marks], p.known); } });
    for (let i = 0; i < x.length; i += 4096) {
      s.push(x.slice(i, i + 4096)); now = Math.min(x.length, i + 4096) / 16000;
      for (const t1 = Date.now(); parts < s.pieces.length && !broke;) { if (Date.now() - t1 > 120000) throw new Error(`${c.key} ${c.case}: a piece not heard in two minutes`); await new Promise(r => setTimeout(r, 2)); }
    }
    // a piece the model failed on, or was stopped on (REC-27), the last one too: the page has no marks for that piece (REC-28); here the
    // whole clip counts as not heard
    const r = await s.end().catch(e => { broke ||= e; });
    if (broke) { process.stderr.write(`${c.key} ${c.case}: not heard: ${String(broke.message).slice(0, 80)}\n`); out.push({ ...c, model: 'js/' + path.basename(dir) + '+live', took: (Date.now() - t) / 1000, heard: '', shown, pieces: [], unheard: true }); continue; }
    show(compare(c.expected, r.text).words.map(w => w.state[0]), r.known);
    out.push({ ...c, model: 'js/' + path.basename(dir) + '+live', took: (Date.now() - t) / 1000, heard: r.text, shown, pieces: s.pieces.map(p => +(p.audio.length / 16000).toFixed(1)), ...(r.known ? { known: { diac: r.known } } : {}) });
    continue;
  }
  // PLN-21: longer than the model's 30 s window → in windows, as the page's worker does
  const long = c.secs > 30 ? { chunk_length_s: 30, stride_length_s: 5 } : {};
  let text = null; try { text = await hear(asr, read(path.join(clips, c.wav)), long); } catch (e) { if (e.message !== 'limit') throw e; process.stderr.write(`${c.key} ${c.case}: not heard: ${e.message}\n`); }
  const row = { ...c, model: 'js/' + path.basename(dir), took: (Date.now() - t) / 1000, heard: (text || '').trim(), ...(text === null ? { unheard: true } : {}) };
  if (KNOWN && text !== null && c.secs <= 30) row.known = { diac: await knownScores(asr, read(path.join(clips, c.wav)), c.expected), plain: await knownScores(asr, read(path.join(clips, c.wav)), c.expected.map(plain)) };
  out.push(row);
}
process.stdout.write(JSON.stringify(out));
