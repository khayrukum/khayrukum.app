// REC-18, REC-26, REC-29: what the frames of a CTC model say, and the sound as the model takes it. Pure, and without Node's
// modules: shared by the bench (khatma-check.mjs, tajweed-check.mjs, stream-check.mjs) and the phone page (tools/asr/phone/).
/** The likeliest symbol of each frame. */
export function likeliest(scores, frames, size) {
  const ids = []; for (let f = 0; f < frames; f++) { let m = 0; for (let i = 1; i < size; i++) if (scores[f * size + i] > scores[f * size + m]) m = i; ids.push(m); }
  return ids;
}

/** CTC best path over a word-piece vocabulary («▁» starts a word) → { heard, times: seconds at which each word starts } */
export function wordsOfFrames(ids, vocab, blank, step) {
  let text = '', prev = blank; const times = [];
  ids.forEach((i, t) => {
    if (i !== prev && i !== blank) { const p = vocab[i] ?? ''; if (p.startsWith('▁') || !text) times.push(+(t * step).toFixed(2)); text += p; }
    prev = i;
  });
  return { heard: text.replaceAll('▁', ' ').replace(/\s+/g, ' ').trim(), times };
}

/** What khatma heard: its scores per frame → { heard, times, end: when the last sound ended }, in seconds of the sound given. */
export function khatmaHeard(scores, frames, size, vocab, secs) {
  const ids = likeliest(scores, frames, size), blank = Object.keys(vocab).length - 1, step = secs / frames; let l = ids.length - 1; while (l >= 0 && ids[l] === blank) l--;
  return { ...wordsOfFrames(ids, vocab, blank, step), end: (l + 1) * step };
}

export const RATE = 16000, LEAD = 0.4; // the training clips start and end with 0.4 s of silence (the model's inference.py)

/** CTC best path: repeats joined, blanks (0) dropped → { heard, probs, times } — times in seconds of the clip, plus the end of the last sound. */
export function bestPath(logprobs, frames, size, symbols, secs) {
  const step = (secs + 2 * LEAD) / frames, probs = [], times = [], ids = likeliest(logprobs, frames, size); let heard = '', prev = 0, last = -1;
  for (let t = 0; t < frames; t++) {
    const best = ids[t];
    if (best && best !== prev) { heard += symbols[best - 1]; probs.push(+Math.exp(logprobs[t * size + best]).toFixed(3)); times.push(+((t + 0.5) * step - LEAD).toFixed(3)); }
    if (best) last = t;
    prev = best;
  }
  times.push(+(last < 0 ? 0 : (last + 1) * step - LEAD).toFixed(3)); // the end of the last sound
  return { heard, probs, times };
}

/** The mel spectrogram as tajweed-v2 takes it (an even number of frames, 3000 at most), from the features of the sound with its silence. */
export function evenFrames(f) {
  const [bands, have] = f.dims, n = Math.min(3000, Math.floor(have / 2) * 2), d = new Float32Array(bands * n);
  for (let b = 0; b < bands; b++) d.set(f.data.subarray(b * have, b * have + n), b * n);
  return { data: d, dims: [1, bands, n] };
}
export const MEL = { feature_size: 80, sampling_rate: RATE, n_fft: 400, hop_length: 160, chunk_length: 30, n_samples: 480000, nb_max_frames: 3000 };
/** The sound with the silence the model expects at both ends. */
export function padded(x) { const pad = Math.floor(RATE * LEAD), y = new Float32Array(x.length + 2 * pad); y.set(x, pad); return y; }
