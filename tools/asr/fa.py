#!/usr/bin/env python3
"""Forced alignment of a clip on its KNOWN words with torchaudio's MMS_FA (the model of tools/audio/align/): where each
word is in the sound, and how well the sound fits it. The text is never guessed: the model is only asked where the
expected words are (romanised as tools/audio/align/wordalign.py does).

Used by tools/asr/bench.py:
  --clips --derive (REC-14): word times of a clip from outside the reciters' parts, to cut a word out or replace it;
  --fa (REC-15): the alignment as a judge of each word (handover task 4) — a word left out or changed fits badly.

Per word (word_stats): start / end (s); `score`, the mean posterior of its letters (as poemalign.py's report); `frames`,
its frames per letter (a word left out is squeezed into a few); and three goodness-of-pronunciation values, from the
forced path's log-probability minus the best free label's on each frame (0 when the model would have heard exactly
this there, very negative when the sound is something else):
  `gop`     the mean over the word's whole span, blank frames between its letters included (the value of the first
            Tuhfa run, 2026-12-11, and the one that decides whether a clip's word times can be trusted, bench.py);
  `gopl`    the mean over its letter frames only, so that the blanks do not average one wrong letter back to near 0;
  `gopmin`  the worst letter's own mean: one letter that is something else is enough to bring it down.
On five verses recited correctly (al-Minshawi, n = 5) the letter-only values were low on correct words too (worst
`gopl` −1.1 to −5, worst `gopmin` −6 to −12, against −0.3 to −0.8 for `gop`): letters the model hears otherwise than
they are romanised. tools/asr/fa-score.mjs therefore chooses among the three on half the data.

Needs torch / torchaudio 2.5–2.8 (`forced_align` was removed in 2.9). A clip longer than CHUNK seconds is heard in
pieces of CHUNK seconds (as tools/audio/align/realign.py does), so a long recording does not run out of memory.
"""
import os, sys
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio', 'align'))
from wordalign import romanise  # noqa: E402

SR = 16000
CHUNK = 30  # s; a multiple of the model's 20 ms frame, so the pieces' frames follow each other


def word_stats(lp, path, spans, lens, ratio):
    """lp: [frames, labels] log-probabilities; path: the forced label of every frame (0 = blank); spans: per letter
    (start, end, score) in frames, in order; lens: letters per word; ratio: seconds per frame → one dict per word."""
    forced = lp[np.arange(len(path)), path]
    diff = forced - lp.max(-1)  # ≤ 0: how much worse the forced letter is than the best label on that frame
    out, k = [], 0
    for n in lens:
        ss = spans[k:k + n]; k += n
        a, b = ss[0][0], ss[-1][1]
        per = [float(diff[s:e].mean()) for s, e, _ in ss]
        width = sum(e - s for s, e, _ in ss)
        out.append({'start': round(a * ratio, 3), 'end': round(b * ratio, 3),
                    'score': round(sum(sc * (e - s) for s, e, sc in ss) / max(1, width), 3),
                    'frames': round((b - a) / n, 2),
                    'gop': round(float(diff[a:b].mean()), 3),
                    'gopl': round(float(np.concatenate([diff[s:e] for s, e, _ in ss]).mean()), 3),
                    'gopmin': round(min(per), 3)})
    return out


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

    def emissions(self, audio):
        torch = self.torch; step = CHUNK * SR; parts = []
        with torch.inference_mode():
            for i in range(0, len(audio), step):
                piece = audio[i:i + step]
                if len(piece) < SR // 10 and parts:
                    break  # a sliver at the end: too short for the model, and nothing in it
                parts.append(self.model(torch.from_numpy(piece).float().unsqueeze(0))[0])
        return torch.cat(parts, dim=1)

    def __call__(self, audio, words):
        """audio: float32 mono 16 kHz; words: the expected words → [{start, end, score, frames, gop, gopmin}] or None
        when the words cannot be laid on this sound (a word with no letter the model knows, a clip too short)."""
        torch, F = self.torch, self.F
        toks = self.tokens(words)
        flat = [t for w in toks for t in w]
        if not flat or any(not w for w in toks) or len(audio) < SR // 5:
            return None
        em = self.emissions(audio)
        if em.size(1) < len(flat) + 1:
            return None
        try:
            al, sc = F.forced_align(em, torch.tensor([flat], dtype=torch.int32), blank=0)
        except Exception as e:  # a text that does not fit the sound at all
            print('  forced_align failed:', e, file=sys.stderr); return None
        lp = em[0].log_softmax(-1).numpy()  # the model's output, made log-probabilities whatever its last layer
        spans = [(x.start, x.end, x.score) for x in F.merge_tokens(al[0], sc[0].exp())]
        return word_stats(lp, al[0].numpy(), spans, [len(w) for w in toks], len(audio) / em.size(1) / SR)


def selftest():
    """word_stats on a made-up path: no model."""
    lp = np.log(np.full((10, 4), 0.1)); lp[:, 0] = np.log(0.7)  # blank is the best label everywhere…
    lp[1:3, 1] = np.log(0.7); lp[1:3, 0] = np.log(0.1)  # …but on frames 1–2, where letter 1 is best
    path = np.array([0, 1, 1, 0, 2, 2, 0, 3, 3, 0])
    w = word_stats(lp, path, [(1, 3, 0.7), (4, 6, 0.1), (7, 9, 0.1)], [1, 2], 0.02)
    assert w[0]['gop'] == w[0]['gopl'] == w[0]['gopmin'] == 0, w[0]  # letter 1 is what the model heard there
    b = float(np.log(0.1) - np.log(0.7)); bad = round(b, 3)
    # word 2 spans frames 4–8: letters 2 and 3 are not what was heard (4 frames), blank frame 6 is (0)
    assert w[1]['gop'] == round(4 * b / 5, 3) and w[1]['gopl'] == bad and w[1]['gopmin'] == bad, w[1]
    assert w[1]['frames'] == 2.5 and w[1]['start'] == 0.08 and w[1]['end'] == 0.18, w[1]
    lp2 = lp.copy(); lp2[4:6, 2] = np.log(0.7); lp2[4:6, 0] = np.log(0.1)  # now letter 2 fits, letter 3 still not
    w2 = word_stats(lp2, path, [(1, 3, 0.7), (4, 6, 0.7), (7, 9, 0.1)], [1, 2], 0.02)
    assert w2[1]['gop'] == round(2 * b / 5, 3) and w2[1]['gopl'] == round(b / 2, 3) and w2[1]['gopmin'] == bad, w2[1]  # the means fall, the worst letter does not
    print('fa selftest: ok')


if __name__ == '__main__':
    selftest()
