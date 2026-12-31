// TST-151 (REC-27): Whisper is stopped before its decoder runs out of places, and a piece it was stopped on is not heard:
// on the page and in the bench
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const words = ['باب', 'واسع', 'كرسي', 'نافذة'], url = s => 'data:text/javascript,' + encodeURIComponent(s);
/**
 * Transformers.js with a stand-in for the model. As the real one (3.8.1, `generate`): `streamer.put` is called once for the
 * tokens it starts from and once for each token it writes, then `end`; it stops at `max_new_tokens`; past the 448 places
 * of its decoder it fails. What is wrong in the way it is asked is said, and fails every test: a first attempt without
 * the language or the task, no limit, a limit that would cut a long piece short or does not fit.
 * hears: which attempt hears, 1 (with the language) or 2; writes: for each piece in turn, how many tokens it would write if
 * it were left alone: the words, then the last one again and again.
 */
const MODEL = (hears, writes) => url(`
  export const env = { backends: { onnx: { wasm: {} } } };
  let piece = 0; const said = ${JSON.stringify(words)}, asked = m => { process.stderr.write('ASKED WRONG: ' + m); process.exit(3); };
  export const pipeline = async () => async (audio, o = {}) => {
    const cap = o.max_new_tokens, first = 'language' in o || 'task' in o; globalThis.attempts = (globalThis.attempts || 0) + 1;
    if (first ? o.language !== 'arabic' || o.task !== 'transcribe' : ${hears} === 1) asked('the first attempt without its language or task');
    if (!(cap >= 400)) asked('a limit of ' + cap); if (cap + 4 > 448) asked('no room for ' + cap);
    o.streamer?.put([[1n, 2n, 3n, 4n]]);
    if (first && ${hears} === 2) throw new Error('this attempt fails');
    const n = Math.min(cap, ${JSON.stringify(writes)}[piece++]);
    for (let i = 0; i < n; i++) o.streamer?.put([[5n]]);
    o.streamer?.end();
    return { text: said.concat(Array(Math.max(0, n - said.length)).fill(said.at(-1))).join(' ') };
  };`);
const hooks = (...a) => `import { register } from 'node:module'; register(${JSON.stringify(url(`export const resolve = (s, c, next) => (/(^@huggingface|asr)\\/transformers(\\.js)?$/.test(s) ? { url: ${JSON.stringify(MODEL(...a))}, shortCircuit: true } : next(s, c));`))});`;
const node = async args => JSON.parse((await promisify(execFile)(process.execPath, args, { maxBuffer: 1 << 24 })).stdout);

/** `secs` of voice; two stretches have a second of silence between them, where rec/live.js cuts (its pieces are 8 s or more). */
const sound = secs => Float32Array.from({ length: secs.reduce((a, s) => a + s + 1, -1) * 16000 }, (_, i) => (i / 16000 >= secs[0] && i / 16000 < secs[0] + 1 && secs[1] ? 0 : Math.sin(i / 5) / 4));

/** The page's own worker (rec/worker.js): the last thing it posts for this sound, and how many times the model was asked. */
const page = (hears, writes, secs = [3]) => node(['--input-type=module', '-e', `${hooks(hears, writes)}
  const out = []; console.info = () => {}; globalThis.self = globalThis; globalThis.fetch = async () => new Response('', { status: 404 });
  let done; const end = new Promise(r => { done = r; });
  globalThis.postMessage = m => { out.push(m); if (m.type === 'heard' || m.type === 'error') done(); };
  await import(${JSON.stringify(new URL('../../site/assets/js/rec/worker.js', import.meta.url).href)});
  const say = data => self.onmessage({ data }), sound = ${sound}, x = sound(${JSON.stringify(secs)});
  await say({ type: 'start', id: 1, model: 'm', rate: 16000, words: ${JSON.stringify(secs.length > 1 ? [...words, ...words] : words)} });
  for (let i = 0; i < x.length; i += 4096) await say({ type: 'pcm', id: 1, x: x.slice(i, i + 4096) });
  await say({ type: 'end', id: 1 }); await end;
  process.stdout.write(JSON.stringify({ ...out.at(-1), attempts: globalThis.attempts }));`]);

/** The bench's script (tools/asr/node-check.mjs) on a clip of three seconds: its row. */
async function bench(t, hears, writes, ...flags) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'limit-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const x = sound([3]), wav = Buffer.alloc(44 + 2 * x.length); x.forEach((v, i) => wav.writeInt16LE(Math.round(v * 32767), 44 + 2 * i));
  fs.writeFileSync(path.join(dir, 'a.wav'), wav);
  fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([{ key: 'k', case: 'ok', wav: 'a.wav', secs: 3, expected: words }]));
  return (await node(['--import', url(hooks(hears, writes)), fileURLToPath(new URL('../../tools/asr/node-check.mjs', import.meta.url)), 'm', dir, ...flags]))[0];
}

for (const hears of [1, 2]) {
  const at = `heard at attempt ${hears}`;
  test(`TST-151: the page: a piece the model ends by itself gives its text, up to one token under the limit (${at})`, async () => {
    for (const n of [4, 439]) {
      const m = await page(hears, [n]);
      assert.equal(m.type, 'heard', m.message); assert.equal(m.text.split(' ').length, n); assert.deepEqual(m.lost, []); assert.equal(m.attempts, hears);
    }
  });
  test(`TST-151: the page: a piece stopped by the limit is refused, and not asked for again (${at})`, async () => {
    const m = await page(hears, [5000]);
    assert.equal(m.type, 'error'); assert.match(m.message, /limit/); assert.equal(m.attempts, hears);
  });
  test(`TST-151: the bench: the same, whole and piece by piece (${at})`, async t => {
    for (const flags of [[], ['--live']]) {
      const [ok, stopped] = await Promise.all([bench(t, hears, [439], ...flags), bench(t, hears, [5000], ...flags)]);
      assert.ok(!ok.unheard); assert.equal(ok.heard.split(' ').length, 439);
      assert.equal(stopped.unheard, true); assert.equal(stopped.heard, '');
    }
  });
}

test('TST-151: the page: one piece of two stopped by the limit — its words are not heard, the others keep their marks (REC-28)', async () => {
  const m = await page(2, [5000, 4], [9, 4]);
  assert.equal(m.type, 'heard', m.message); assert.deepEqual(m.text.split(' '), words); assert.ok(m.lost.length > 0, 'no word is lost');
});
