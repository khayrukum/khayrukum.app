// TST-151 (REC-27): Whisper repeating itself is stopped before its decoder runs out of places, on the page and in the bench
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const words = ['باب', 'واسع', 'كرسي', 'نافذة'], url = s => 'data:text/javascript,' + encodeURIComponent(s);
// Transformers.js with a model that says the words, then its last word again and again: a token a word, after the 4 it
// starts with, until it is told to stop; its decoder has 448 places (the fault as seen: «idx=448 must be within …»).
// refuse: the attempt that fails whatever it is told — the first is the one with a language — so that the other must hear.
const MODEL = refuse => url(`
  export const env = { backends: { onnx: { wasm: {} } } };
  export const pipeline = async () => async (audio, o = {}) => {
    if (${refuse} === (o.language ? 1 : 2)) throw new Error('this attempt fails');
    const said = ${JSON.stringify(words)}, places = 4 + (o.max_new_tokens ?? 1020);
    if (places > 448) throw new Error('idx=448 must be within the inclusive range [-448,447]');
    return { text: said.concat(Array(places - 4 - said.length).fill(said.at(-1))).join(' ') };
  };`);
const hooks = refuse => url(`export const resolve = (s, c, next) => (/(^@huggingface|asr)\\/transformers(\\.js)?$/.test(s) ? { url: ${JSON.stringify(MODEL(refuse))}, shortCircuit: true } : next(s, c));`);

/** The page's worker itself (rec/worker.js) with this model: what it posts for three seconds of sound. */
const WORKER = refuse => `
  import { register } from 'node:module'; register(${JSON.stringify(hooks(refuse))});
  const out = []; console.info = () => {}; globalThis.self = globalThis; globalThis.fetch = async () => new Response('', { status: 404 });
  let done; const end = new Promise(r => { done = r; });
  globalThis.postMessage = m => { out.push(m); if (m.type === 'heard' || m.type === 'error') done(); };
  await import(${JSON.stringify(new URL('../../site/assets/js/rec/worker.js', import.meta.url).href)});
  const say = data => self.onmessage({ data }), x = Float32Array.from({ length: 48000 }, (_, i) => Math.sin(i / 5) / 4);
  await say({ type: 'start', id: 1, model: 'm', rate: 16000, words: ${JSON.stringify(words)} });
  await say({ type: 'pcm', id: 1, x }); await say({ type: 'end', id: 1 }); await end;
  process.stdout.write(JSON.stringify(out.at(-1)));`;
const node = async args => JSON.parse((await promisify(execFile)(process.execPath, args, { maxBuffer: 1 << 24 })).stdout);
const starts = t => t.split(' ').slice(0, words.length);

for (const [name, refuse] of [['at the first attempt', 2], ['at the second attempt', 1]]) test(`TST-151: the page hears a piece the model repeats itself on (${name})`, async () => {
  const m = await node(['--input-type=module', '-e', WORKER(refuse)]);
  assert.equal(m.type, 'heard', m.message);
  assert.deepEqual(starts(m.text), words);
  assert.deepEqual(m.lost ?? [], []);
});

for (const [name, refuse] of [['at the first attempt', 2], ['at the second attempt', 1]]) test(`TST-151: the bench hears it as the page does, whole and piece by piece (${name})`, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'limit-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const wav = Buffer.alloc(44 + 2 * 48000); for (let i = 0; i < 48000; i++) wav.writeInt16LE(Math.round(8000 * Math.sin(i / 5)), 44 + 2 * i);
  fs.writeFileSync(path.join(dir, 'a.wav'), wav);
  fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([{ key: 'k', case: 'ok', wav: 'a.wav', secs: 3, expected: words }]));
  const run = (...a) => node(['--import', url(`import { register } from 'node:module'; register(${JSON.stringify(hooks(refuse))});`), fileURLToPath(new URL('../../tools/asr/node-check.mjs', import.meta.url)), 'm', dir, ...a]);
  for (const [r] of await Promise.all([run(), run('--live')])) {
    assert.ok(!r.unheard, r.model); assert.deepEqual(starts(r.heard), words, r.model);
  }
});
