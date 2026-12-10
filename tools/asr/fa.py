#!/usr/bin/env python3
"""Forced alignment of a clip on its KNOWN words with torchaudio's MMS_FA (the model of tools/audio/align/): where each
word is in the sound, and how well the sound fits it. The text is never guessed: the model is only asked where the
expected words are (romanised as tools/audio/align/wordalign.py does).

Used by tools/asr/bench.py:
  --clips --derive (REC-14): word times of a clip from outside the reciters' parts, to cut a word out or replace it;
  --fa (REC-15): the alignment as a judge of each word (handover task 4) — a word left out or changed fits badly.

Per word: start / end (s), `score` (mean posterior of its letters, as poemalign.py's report), `frames` (its frames per
letter: a word left out is squeezed into a few frames), and `gop` (goodness of pronunciation: the mean, over its
frames, of the forced path's log-probability minus the best free label's — 0 when the model would have heard exactly
these letters there, very negative when the sound is something else).

Needs torch / torchaudio 2.5–2.8 (`forced_align` was removed in 2.9).
"""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio', 'align'))
from wordalign import romanise  # noqa: E402

SR = 16000


class Aligner:
    def __init__(self):
        import torch, torchaudio
        self.torch = torch; self.F = torchaudio.functional
        torch.set_num_threads(max(1, os.cpu_count() or 1))
        bundle = torchaudio.pipelines.MMS_FA
        self.model = bundle.get_model(with_star=False).eval()
        self.dict = bundle.get_dict(star=None)

    def tokens(self, words):
        return [[self.dict[c] for c in romanise(w) if c in self.dict] for w in words]

    def __call__(self, audio, words):
        """audio: float32 mono 16 kHz; words: the expected words → [{start, end, score, frames, gop}] or None when the
        words cannot be laid on this sound (a word with no letter the model knows, a clip too short)."""
        torch, F = self.torch, self.F
        toks = self.tokens(words)
        flat = [t for w in toks for t in w]
        if not flat or any(not w for w in toks) or len(audio) < SR // 5:
            return None
        with torch.inference_mode():
            em, _ = self.model(torch.from_numpy(audio).float().unsqueeze(0))
        if em.size(1) < len(flat) + 1:
            return None
        try:
            al, sc = F.forced_align(em, torch.tensor([flat], dtype=torch.int32), blank=0)
        except Exception as e:  # a text that does not fit the sound at all
            print('  forced_align failed:', e, file=sys.stderr); return None
        lp = em[0].log_softmax(-1)  # the model's output, made log-probabilities whatever its last layer
        path, best = al[0], lp.max(-1).values
        forced = lp.gather(1, path.unsqueeze(1).long()).squeeze(1)
        spans = F.merge_tokens(path, sc[0].exp())
        ratio = len(audio) / em.size(1) / SR
        out, k = [], 0
        for w in toks:
            ss = spans[k:k + len(w)]; k += len(w)
            a, b = ss[0].start, ss[-1].end
            n = sum(x.end - x.start for x in ss)
            out.append({'start': round(a * ratio, 3), 'end': round(b * ratio, 3),
                        'score': round(sum(x.score * (x.end - x.start) for x in ss) / max(1, n), 3),
                        'frames': round((b - a) / len(w), 2),
                        'gop': round(float((forced[a:b] - best[a:b]).mean()), 3)})
        return out
