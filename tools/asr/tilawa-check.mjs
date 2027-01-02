// REC-19: Tilawa v3 (@tilawa/core, MIT; docs/RECITATION.md) on the clips written by bench.py --dump — its own engine
// following a declared passage word by word, as the page would use it — judged by the same table as the other models
// (tools/asr/score.mjs reads the marks it gives instead of comparing a text).
//   node tools/asr/tilawa-check.mjs <clips dir> --tier lite|full [--pron] > tilawa.json
// --pron: also «Pronunciation Mode» (harakat, shadda, madd, tafkheem, ghunna, qalqalah: the v5 word verifier);
//         its notes go to `pron` for tools/asr/pron-score.mjs.
// Only Quran clips are followed: one verse (key «s:a») or verses in order («s:a-b», tools/asr/real-sets.py); the Tuhfa
// is not in Tilawa's reference and is left out. --shard i/n: a part of the clips, to run several side by side.
// REC-25: with @tilawa/core 3 (Tilawa v6: one tier, `lite`, its verifier always on) the rows are named tilawa-v6.
// Telemetry is off (NFR-PRV-01); the model comes from tilawa.dev into TILAWA_CACHE_DIR, checked against its sha256.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createTilawa } from '@tilawa/core/node';
import { isMarkToken } from '../../site/assets/js/core/refs.js';

const args = process.argv.slice(2), clips = args.find((a, i) => !a.startsWith('--') && !['--tier', '--min', '--shard'].includes(args[i - 1]));
const TIER = args.includes('--tier') ? args[args.indexOf('--tier') + 1] : 'lite', PRON = args.includes('--pron');
// --min <c>: the policy's minConfidence (default 0.6): how sure it must be before it confirms a mistake
const MIN = args.includes('--min') ? +args[args.indexOf('--min') + 1] : null;
const V6 = +createRequire(import.meta.url)('@tilawa/core/package.json').version.split('.')[0] >= 3;
const tilawa = await createTilawa({ tier: TIER, telemetry: false, threads: 2, ...(PRON || V6 ? {} : { wordVerifier: false }), cacheDir: process.env.TILAWA_CACHE_DIR || '.tilawa' });
if (PRON && !(V6 ? tilawa.model?.verifier : tilawa.model?.wordVerifier)) throw new Error('the word verifier of «Pronunciation Mode» did not load');
const [SI, SN] = (args.includes('--shard') ? args[args.indexOf('--shard') + 1] : '0/1').split('/').map(Number);
const cases = JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8')).filter((_, i) => i % SN === SI);
const words = (s, a) => JSON.parse(fs.readFileSync(new URL(`../../site/data/quran/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')).ayat[a - 1].split(' ').filter(w => w && !isMarkToken(w)).length;
const read = f => { const b = fs.readFileSync(f); const n = (b.length - 44) / 2; const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + 2 * i) / 32768; return x; };
const MEM = { wrong_word: 'wrong', omitted_word: 'missing', skipped_passage: 'missing' };
const out = [];
for (const c of cases) {
  const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(c.key || ''); if (!m) continue;
  const s = +m[1], a = +m[2], z = +(m[3] || a), first = new Map(); let n = 0; for (let v = a; v <= z; v++) { first.set(v, n); n += z > a ? words(s, v) : 0; }
  const x = read(path.join(clips, c.wav)), t = Date.now(), ev = [];
  const session = tilawa.startMemorization({ surah: s, fromAyah: a, toAyah: z }, { confirm: { after: 'next-word' }, ...(MIN != null ? { minConfidence: MIN } : {}), ...(PRON ? { pronunciation: true } : {}) });
  session.subscribe(e => { if (e.type === 'checker' || (e.type === 'position' && e.state === 'locked')) ev.push(e); });
  for (let i = 0; i < x.length; i += 4800) await session.pushAudio(x.subarray(i, i + 4800), 16000);
  await session.end();
  const marks = c.expected.map(() => 'right'), pron = [], raw = []; let added = 0;
  for (const e of session.mistakes()) {
    raw.push([e.errorClass, e.location ? `${e.location.surah}:${e.location.ayah}:${e.location.word}` : '?']);
    const here = e.location && e.location.surah === s && first.has(e.location.ayah), i = here ? first.get(e.location.ayah) + e.location.word - 1 : -1;
    if (MEM[e.errorClass]) { if (i >= 0 && i < marks.length) { if (e.errorClass === 'skipped_passage') marks.fill('missing', i, first.get(e.location.ayah + 1) ?? marks.length); else marks[i] = MEM[e.errorClass]; } }
    else if (e.errorClass === 'added_word') added++;
    else if (i >= 0) pron.push({ i, cls: e.errorClass });
  }
  const locked = ev.find(e => e.type === 'position');
  out.push({ ...c, model: `tilawa${V6 ? '-v6' : ''}/${TIER}${PRON ? '+pron' : ''}${MIN != null ? '@' + MIN : ''}`, took: (Date.now() - t) / 1000, heard: '', marks, added, pron, raw, lockedMs: locked?.timeMs ?? null, ...(locked ? {} : { unheard: true }) });   // never followed: not «clean» (score.mjs)
  session.dispose();
}
await tilawa.dispose();
process.stdout.write(JSON.stringify(out));
