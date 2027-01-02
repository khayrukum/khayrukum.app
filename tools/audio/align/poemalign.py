#!/usr/bin/env python3
"""Word timing of a recited poem (STG-34 for «تحفة الأطفال»): where each word of each bayt starts in its chapter clip.

The start and end of every bayt inside its chapter clip are known (site/data/audio/tuhfa.json: segments[bayt] =
[chapter index, start, end]); the words are the site's own text of the bayt (site/data/tuhfa/abyat.json), numbered
through both hemistichs as the reading view numbers them. A CTC model is asked only where each word is.

    poemalign.py --dir local-audio/tuhfa --manifest site/data/audio/tuhfa.json --text site/data/tuhfa/abyat.json --out tuhfa.json

Output: { id: "tuhfa", words: { "b<n>": [time, word, …] }, report } — seconds in the chapter clip.
The report gives, per bayt, how far the model puts its first word from the known start of the bayt (`lead`), the only
ground truth there is, and the words it was unsure of.
"""
import argparse, json, os, statistics, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wordalign import romanise  # noqa: E402

SR = 16000


def words_of(hems):
    return [t for h in hems for t in h.split(' ') if t]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir'); ap.add_argument('--manifest'); ap.add_argument('--text'); ap.add_argument('--out')
    a = ap.parse_args()
    import numpy as np, torch, torchaudio
    import torchaudio.functional as F
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    man = json.load(open(a.manifest, encoding='utf-8')); T = json.load(open(a.text, encoding='utf-8'))
    bundle = torchaudio.pipelines.MMS_FA
    model = bundle.get_model(with_star=False); model.eval()
    DICT = bundle.get_dict(star=None)
    waves = {}

    def wave(ci):
        if ci not in waves:
            f = os.path.join(a.dir, 'chapter', f'{ci + 1:02d}.mp3')
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
            waves[ci] = torch.from_numpy(np.frombuffer(raw, dtype=np.float32).copy())
        return waves[ci]

    words, lead, low, skipped = {}, [], [], []
    for b in sorted(man['segments'], key=int):
        ci, s, e = man['segments'][b]
        ws = words_of(T['abyat'][b])
        toks = [[DICT[ch] for ch in romanise(w) if ch in DICT] for w in ws]
        W = wave(ci); i0, i1 = max(0, int((s - 0.25) * SR)), min(W.numel(), int((e + 0.1) * SR))
        flat = [t for w in toks for t in w]
        if any(not w for w in toks) or i1 - i0 < SR // 5:
            skipped.append(b); continue
        with torch.inference_mode():
            em, _ = model(W[i0:i1].unsqueeze(0))
        try:
            al, sc = F.forced_align(em, torch.tensor([flat], dtype=torch.int32), blank=0)
        except Exception as err:
            print('  forced_align failed:', b, err, file=sys.stderr); skipped.append(b); continue
        spans = F.merge_tokens(al[0], sc[0].exp()); ratio = (i1 - i0) / em.size(1) / SR; t0 = i0 / SR
        ev, k = [], 0
        for j, w in enumerate(toks):
            ss = spans[k:k + len(w)]; k += len(w)
            t = t0 + ss[0].start * ratio
            score = sum(x.score * (x.end - x.start) for x in ss) / max(1, sum(x.end - x.start for x in ss))
            if score < 0.35:
                low.append([b, j + 1, round(score, 2)])
            ev += [round(t, 2), j + 1]
        lead.append([b, round(ev[0] - s, 2)])
        ev[0] = round(s, 2)  # the bayt starts where it was measured to start (the clip boundaries are checked)
        for i in range(2, len(ev), 2):  # never backwards
            ev[i] = max(ev[i], ev[i - 2])
        words['b' + b] = ev
        print(f'  bayt {b}: {len(ws)} words', file=sys.stderr, flush=True)

    ab = sorted(abs(x[1]) for x in lead)
    report = {'abyat': len(words), 'skipped': skipped, 'lowCount': len(low), 'low': low[:60],
              'lead': {'median': ab[len(ab) // 2] if ab else None, 'over0.3': [x for x in lead if abs(x[1]) > 0.3]}}
    json.dump({'schema': 'recitation-words', 'version': '2', 'id': 'tuhfa', 'model': 'torchaudio MMS_FA', 'words': words, 'report': report},
              open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps({'id': 'tuhfa', **report}, ensure_ascii=False))


if __name__ == '__main__':
    main()
