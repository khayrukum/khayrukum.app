// The «second opinion» of REC-05 (owner 2026-12-02: «لو قرأت بشكل مش واضح بيطلع غلط»): how likely the model finds each
// word of the KNOWN answer, given the sound — one decoder pass over the expected words (teacher forcing), as
// tools/asr/bench.py's Known does. Shared by the speech worker and tools/asr/node-check.mjs (--known).
// asr: a Transformers.js speech pipeline (Whisper); words: the expected words; → [[lowest, mean] token log-prob] per
// word, or null when the sound is longer than the model hears at once (30 s).
const PREFIX = ['<|startoftranscript|>', '<|ar|>', '<|transcribe|>', '<|notimestamps|>'];
export const plain = w => w.replace(/\u0671/g, '\u0627').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '');

export async function knownScores(asr, audio, words) {
  if (audio.length > 30 * 16000 || !words.length) return null;
  const { model, processor, tokenizer } = asr; const tid = t => tokenizer.model.tokens_to_ids.get(t);
  const ids = PREFIX.map(tid), spans = [];
  if (ids.some(x => x == null)) return null;
  for (const w of words) { const t = tokenizer.encode(' ' + w, { add_special_tokens: false }); spans.push([ids.length, ids.length + t.length]); ids.push(...t); }
  if (ids.length > 440) return null; // more than the decoder takes at once (448 places)
  // the Tensor class is taken from the features: the page's Transformers.js build exports only `pipeline` and `env`
  const { input_features } = await processor(audio); const Tensor = input_features.constructor;
  const { logits } = await model({ input_features, decoder_input_ids: new Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]) });
  const V = logits.dims[2], L = logits.data, tl = [];
  for (let p = 0; p + 1 < ids.length; p++) { // log-softmax of row p at the token that follows
    let mx = -Infinity; for (let j = p * V; j < (p + 1) * V; j++) if (L[j] > mx) mx = L[j];
    let s = 0; for (let j = p * V; j < (p + 1) * V; j++) s += Math.exp(L[j] - mx);
    tl.push(L[p * V + ids[p + 1]] - mx - Math.log(s));
  }
  return spans.map(([a, b]) => { const s = tl.slice(a - 1, b - 1); return s.length ? [Math.min(...s), s.reduce((x, y) => x + y, 0) / s.length] : [0, 0]; });
}

/**
 * REC-27: one piece of sound → its text; asked without the language where the model does not take one. At most LIMIT tokens:
 * with those it starts from (4 at most), under the decoder's 448 places. A piece on which the model had to be stopped is
 * refused: it was repeating itself, and its words say nothing about the reader (rec/live.js then holds it for not heard,
 * REC-28). Told by counting: Transformers.js calls `put` once for the tokens it starts from and once a token, then `end`
 * (once a window, where `more` cuts a long sound into windows). Refused after both attempts, or the second would run too.
 */
export const LIMIT = 440;
export async function hear(asr, audio, more) {
  let n, full;
  const o = () => { n = full = 0; return { ...more, max_new_tokens: LIMIT, streamer: { put() { if (++n > LIMIT) full = 1; }, end() { n = 0; } } }; };
  const { text } = await asr(audio, { ...o(), language: 'arabic', task: 'transcribe' }).catch(() => asr(audio, o()));
  if (full) throw new Error('limit');
  return text;
}
