// REC-29: the trial page on a phone, over its cable: builds the speech runtime, serves tools/asr/phone/ with the models and the
// clips from folders outside the repository, and keeps what the page measures. Nothing of it is in the site.
//   node tools/asr/phone.mjs --npm <folder with esbuild and @huggingface/transformers> --khatma <dir> --tajweed <dir>
//     --whisper <dir> --clips <dir of bench.py --dump> --out <dir> [--port 8377]
//   adb reverse tcp:8377 tcp:8377      then http://localhost:8377/ on the phone (localhost: the microphone and the isolation need it)
//   node tools/asr/phone.mjs --report <result.json> …
// Only this machine can reach the server. Everything is sent «no-store»: no recording stays on the phone (LIC-35).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from '../serve.mjs';
import { chain, timed, pair, work, q } from './delays.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Runs of verses that follow one another, all with word times; in `changed`, the place of a verse gives it a cut or replaced word. */
const SETS = { short: [5, 11, 2], long: [31, 53, 3], mic: [5, 8, 0] };
export function pick(cases, [from, to, every]) {
  const by = k => c => cases.find(x => x.case === c && x.key === k), out = []; let n = 0;
  for (let i = from; i <= to; i++) { const get = by('t:' + i), ok = get('ok'), changed = every && (i - from) % every === 1 ? get(n++ % 2 ? 'sub' : 'del') : null; out.push([changed || ok, ok]); }
  return out;
}

const s1 = v => (v == null || Number.isNaN(v) ? '—' : v.toFixed(1)), mb = v => (v ? Math.round(v / 1e6) : '—'), three = a => [0.5, 0.9, 1].map(p => s1(q(a, p))).join(' / ');
/** Why a run cannot be used: the browser slows a page out of sight; a model at work before the recitation heard what had not been said. */
const notValid = r => (r.hidden ? ' — NOT VALID: the page was hidden' : r.work.some(x => !(x.start >= 0)) ? ' — NOT VALID: a model worked before the recitation began' : '');
/** What one run says, a list of [name, value]. cases: of the clips it was played from. */
export function summary(r, cases) {
  const marks = r.kind === 'khatma' ? r.first : pair(r.first, r.second), other = r.work.map(x => [x.start, x.end]), w = work(r.passes, r.secs, other);
  const rows = [['run', `${r.kind}, ${r.threads || 1} core(s)${r.mic ? ', microphone' : `, ${r.set}`}, ${s1(r.secs)} s${notValid(r)}`],
    ...Object.entries(r.models).map(([k, m]) => [`${k}: start (s), apart from ${mb(m.bytes)} MB copied in ${s1(m.transfer / 1000)} s`, s1(m.start / 1000)]),
    ...Object.entries(r.heaps).map(([k, v]) => [`${k}: its memory at the most (MB)`, mb(v)]), ['the page\'s memory as the browser counts it (MB)', r.memory?.error || mb(r.memory?.bytes)]];
  const khatma = t => rows.push([`khatma: passes; work per second of sound (s); busy`, `${w.passes}; ${w.perSecond.toFixed(2)}; ${Math.round(100 * w.busy)} %${t}`]);
  khatma(w.beside == null ? '' : `; alone ${w.alone?.toFixed(2)}, beside the second model ${w.beside.toFixed(2)}`);
  rows.push(['khatma: work per second of sound, minute by minute', w.minutes.map(x => x?.toFixed(2) ?? '—').join(', ')]);
  if (r.work.length) { const h = r.work.filter(x => x.ok && x.kind === 'hear'); rows.push([`${r.kind}: each hearing (s), half / 9 in 10 / slowest`, three(h.map(x => x.end - x.start))], [`${r.kind}: busy`, Math.round(100 * r.work.reduce((a, x) => a + x.end - x.start, 0) / r.secs) + ' %']); }
  if (r.mic) { const at = new Map(), d = []; for (const [i, m, t] of marks) if (!at.has(i)) { at.set(i, t); if (r.ends[i] != null && m !== 'wrong' && m !== 'missing' && i < r.ends.length - 1) d.push(t - r.ends[i]); } rows.push(['a word to its mark (s), estimated: half / 9 in 10 / slowest', three(d)]); return rows; }
  const c = chain(pick(cases, SETS[r.set])), t = timed(c, marks), judge = r.kind === 'tajweed' ? ' (without the time of tajweed-v2\'s judge)' : '';
  rows.push([`a word said right to its mark (s), ${t.right.length} words: half / 9 in 10 / slowest`, three(t.right)], [`a mistake to its mark (s)${judge}, ${t.bad.length} words`, three(t.bad)], [`the end of a verse to its last mark (s)${judge}, ${t.verses.length} verses`, three(t.verses)]);
  rows.push(['words changed; marked', `${t.changed}; ${t.caught}`], [r.kind === 'tajweed' ? 'words said right that khatma alone doubts' : 'words said right, marked as mistakes', t.alarms], ['words without a mark', t.unmarked]);
  return rows;
}

async function main() {
  const args = process.argv.slice(2), opt = n => (args.includes(n) ? args[args.indexOf(n) + 1] : null), need = n => path.resolve(opt(n) || (() => { throw new Error(`${n}?`); })());
  const clips = need('--clips'), cases = JSON.parse(fs.readFileSync(path.join(clips, 'cases.json'), 'utf8'));
  if (args.includes('--report')) { for (const f of args.slice(args.indexOf('--report') + 1).filter(a => a.endsWith('.json'))) console.log('\n' + summary(JSON.parse(fs.readFileSync(f, 'utf8')), cases).map(r => `| ${r.join(' | ')} |`).join('\n')); return; }
  const npm = need('--npm'), out = need('--out'), port = +(opt('--port') || 8377); fs.mkdirSync(out, { recursive: true });
  const rt = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-')), dist = path.join(npm, 'node_modules/onnxruntime-web/dist');
  const bundle = (from, to) => execFileSync(path.join(npm, 'node_modules/.bin/esbuild'), [from, '--bundle', '--format=esm', '--minify', '--platform=browser', '--target=es2020', '--alias:onnxruntime-web/webgpu=onnxruntime-web/wasm', '--legal-comments=none', `--outfile=${path.join(rt, to)}`], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_PATH: path.join(npm, 'node_modules') } });
  fs.writeFileSync(path.join(rt, 'ort-entry.js'), "export * from 'onnxruntime-web/wasm';\n");
  bundle(path.join(ROOT, 'tools/asr/phone/transformers-entry.js'), 'transformers.js'); bundle(path.join(rt, 'ort-entry.js'), 'ort.js');
  for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) fs.copyFileSync(path.join(dist, f), path.join(rt, f));
  const map = [['/site/assets/asr/', rt], ['/site/models/whisper-base-ar-quran/', need('--whisper')], ['/phone/models/khatma/', need('--khatma')], ['/phone/models/tajweed/', need('--tajweed')], ['/phone/clips/', clips]];
  const inner = new Map(map.map(([u, d]) => [u, createServer(d, { cacheControl: 'no-store' })]));
  const json = (res, o) => { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Opener-Policy': 'same-origin' }); res.end(JSON.stringify(o)); };
  const intercept = (req, res, u) => {
    if (u.pathname === '/') { res.writeHead(302, { Location: '/tools/asr/phone/' }); res.end(); return true; }
    if (req.method === 'POST') {
      let b = ''; req.on('data', d => { b += d; if (b.length > 2e7) req.destroy(); });
      req.on('end', () => {
        try {
          const o = JSON.parse(b), at = new Date().toISOString();
          if (u.pathname === '/phone/event') { console.log(at, o.id, o.step); fs.appendFileSync(path.join(out, 'events.jsonl'), JSON.stringify({ at, ...o }) + '\n'); }
          else { const f = path.join(out, String(o.id).replace(/[^\w-]/g, '') + '.json'); fs.writeFileSync(f, JSON.stringify(o)); console.log(at, 'result', f); }
          res.writeHead(204);
        } catch (e) { console.log('bad post', e.message); res.writeHead(400); } res.end();
      }); return true;
    }
    if (u.pathname === '/phone/chain.json') { const s = u.searchParams.get('set'); json(res, s === 'check' ? cases.filter((_, i) => i % 23 === 0) : pick(cases, SETS[s] || SETS.short)); return true; }
    const m = map.find(([p]) => u.pathname.startsWith(p)); if (m) { req.url = '/' + u.pathname.slice(m[0].length); inner.get(m[0]).emit('request', req, res); return true; }
    if (!/^\/(site|tools\/asr)\//.test(u.pathname)) { res.writeHead(404); res.end(); return true; }
  };
  const end = () => { fs.rmSync(rt, { recursive: true, force: true }); process.exit(); }; process.on('SIGINT', end); process.on('SIGTERM', end);
  createServer(ROOT, { intercept, cacheControl: 'no-store' }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/ (this machine only)`));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) await main();
