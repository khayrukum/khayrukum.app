// REC-29: Transformers.js as tools/asr/vendor.mjs gives it to the site's rec/worker.js, which runs here unchanged. Only
// this differs: each time the model works, the worker also says when, for how long, and how large its memory is; and the trial
// of several cores (two tokens, REC-16) is asked again without the language, as `hear` is, since a model exported without the
// list of languages refuses it, and the site would go back to one core without having tried them.
import { heap, clock } from './heap.js';
import { pipeline as real, env, WhisperFeatureExtractor } from '@huggingface/transformers';
export { env, WhisperFeatureExtractor };
export const pipeline = async (...a) => {
  const asr = await real(...a);
  const run = async (kind, sound, f) => { const start = clock(); let ok = false; try { const r = await f(); ok = true; return r; } finally { self.postMessage({ type: 'work', kind, sound, ok, start, end: clock(), heap: heap() }); } };
  const model = (...x) => run('known', 0, () => asr.model(...x));
  return new Proxy(asr, { apply: (t, _, x) => run('hear', x[0].length / 16000, () => (x[1]?.max_new_tokens === 2 ? t(...x).catch(() => t(x[0], { max_new_tokens: 2 })) : t(...x))), get: (t, k) => (k === 'model' ? model : Reflect.get(t, k)) });
};
