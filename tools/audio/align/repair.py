#!/usr/bin/env python3
"""Repair the verse starts of a part where autoalign.py could not place them (several verses on the same time).

autoalign.py places verses by matching what a small recogniser heard; where it hears too little, verses collapse onto
one time and validate-data rejects the part («boundary … is not after the one before it»). Here the text of the verses
between two good starts is laid on the sound by forced alignment (torchaudio MMS_FA, as wordalign.py), which never
needs to recognise anything: each verse starts where its first word is found. Their phrase cues are dropped (a verse
without cues is one phrase) and they are marked q = 'fallback' so that the merge report asks for a check by ear.

    repair.py --report m17.json --mp3 m17.mp3 --quran data/source/quran-uthmani.txt     (rewrites the report in place)
"""
import argparse, json, os, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wordalign import romanise, words_of  # noqa: E402

SR = 16000


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--report'); ap.add_argument('--mp3'); ap.add_argument('--quran')
    a = ap.parse_args()
    R = json.load(open(a.report, encoding='utf-8')); part = R['part']; V = part['verses']; keys = list(V)
    bad = [i for i in range(1, len(keys)) if V[keys[i]]['boundary'] <= V[keys[i - 1]]['boundary']]
    if not bad:
        # a report repaired before 'fallback' was used
        n = sum(1 for k in keys if V[k].get('q') == 'uncertain')
        for k in keys:
            if V[k].get('q') == 'uncertain': V[k]['q'] = 'fallback'
        if n: json.dump(R, open(a.report, 'w', encoding='utf-8'), ensure_ascii=False)
        print(part['id'], ': nothing to repair' + (f' ({n} marked fallback)' if n else '')); return
    runs = []
    for i in bad:
        if runs and i == runs[-1][-1] + 1: runs[-1].append(i)
        else: runs.append([i])

    import numpy as np, torch, torchaudio
    import torchaudio.functional as F
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.mp3, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    wave = torch.from_numpy(np.frombuffer(raw, dtype=np.float32).copy())
    bundle = torchaudio.pipelines.MMS_FA; model = bundle.get_model(with_star=False); model.eval(); DICT = bundle.get_dict(star=None)
    # the Tanzil text itself (the site's sura files of a new part are written later, by the merge)
    T = {}
    for line in open(a.quran, encoding='utf-8'):
        p = line.rstrip('\n').split('|')
        if len(p) == 3 and p[0].isdigit(): T[f'{int(p[0])}:{int(p[1])}'] = p[2]
    text = lambda k: T[k]

    end = part.get('end') or part['duration']; fixed = []
    for run in runs:
        lo, hi = run[0] - 1, run[-1] + 1                     # the good verse before the run, the first good one after it
        t0 = V[keys[lo]]['start']; t1 = V[keys[hi]]['boundary'] if hi < len(keys) else end
        seq = [(k, w) for k in keys[lo:hi] if ':' in k for w in words_of(text(k))]
        toks = [[DICT[c] for c in romanise(w) if c in DICT] for _k, w in seq]
        i0, i1 = int(max(0, t0 - 0.2) * SR), int(min(end, t1 + 0.1) * SR)
        with torch.inference_mode():
            em, _ = model(wave[i0:i1].unsqueeze(0))
        al, sc = F.forced_align(em, torch.tensor([[t for w in toks for t in w]], dtype=torch.int32), blank=0)
        spans = F.merge_tokens(al[0], sc[0].exp()); ratio = (i1 - i0) / em.size(1) / SR
        first, j = {}, 0
        for (k, _w), tk in zip(seq, toks):
            if k not in first: first[k] = i0 / SR + spans[j].start * ratio
            j += len(tk)
        prev = V[keys[lo]]['boundary']
        for i in run:
            k = keys[i]; st = round(first[k], 2); bd = round(max(prev + 0.05, st - 0.3), 2)
            if not (prev < bd <= st < t1):
                print(f'{part["id"]}: {k} still cannot be placed ({prev} < {bd} <= {st} < {t1})', file=sys.stderr); sys.exit(1)
            V[k] = {'boundary': bd, 'start': st, 'q': 'fallback'}; prev = bd; fixed.append(k)
    # cues: the start cue of a repaired verse moves with it, its phrase cues go
    fx = set(fixed)
    part['cues'] = sorted([[V[c[1]]['start'], c[1], 0] if c[1] in fx and c[2] == 0 else c for c in part['cues'] if not (c[1] in fx and c[2] != 0)], key=lambda c: c[0])
    R['report'].setdefault('uncertain', []).extend([k, V[k]['start'], 'repaired by forced alignment'] for k in fixed)
    json.dump(R, open(a.report, 'w', encoding='utf-8'), ensure_ascii=False)
    print(part['id'], ': repaired', ', '.join(f'{k} at {V[k]["start"]}' for k in fixed))


if __name__ == '__main__':
    main()
