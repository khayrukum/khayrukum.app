#!/usr/bin/env python3
"""Second opinion on the verse starts of a part (after autoalign.py), by forced alignment (torchaudio MMS_FA).

For every verse, the text of the verse before it and of the verse itself is laid on the sound from the start of the
verse before to the start of the verse after; where the model puts the first word of the verse is compared with the
recorded start. On parts checked by ear this gives the method's own spread; on a new part, a verse far from it is
worth a listen — and with --fix, a verse more than --limit seconds away is moved there (q = 'fallback').

    verify.py --timings T.json --id m17 --mp3 m17.mp3 --quran data/source/quran-uthmani.txt [--fix --limit 1.0] --out m17-verify.json
"""
import argparse, json, os, statistics, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wordalign import romanise, words_of  # noqa: E402

SR = 16000


def main():
    ap = argparse.ArgumentParser()
    for x in ('--timings', '--id', '--mp3', '--quran', '--out'): ap.add_argument(x)
    ap.add_argument('--fix', action='store_true'); ap.add_argument('--limit', type=float, default=1.0)
    a = ap.parse_args()
    import numpy as np, torch, torchaudio
    import torchaudio.functional as F
    T = json.load(open(a.timings, encoding='utf-8')); part = next(p for p in T['parts'] if p['id'] == a.id); V = part['verses']
    Q = {}
    for line in open(a.quran, encoding='utf-8'):
        p = line.rstrip('\n').split('|')
        if len(p) == 3 and p[0].isdigit(): Q[f'{int(p[0])}:{int(p[1])}'] = p[2]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.mp3, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    wave = torch.from_numpy(np.frombuffer(raw, dtype=np.float32).copy())
    bundle = torchaudio.pipelines.MMS_FA; model = bundle.get_model(with_star=False); model.eval(); D = bundle.get_dict(star=None)
    keys = [k for k in V if ':' in k]; end = part.get('end') or part['duration']
    rows = []
    for i, k in enumerate(keys):
        if i == 0:
            continue
        pk = keys[i - 1]; t0 = V[pk]['start']; t1 = V[keys[i + 1]]['start'] if i + 1 < len(keys) else end
        ws = [(pk, w) for w in words_of(Q[pk])] + [(k, w) for w in words_of(Q[k])]
        toks = [[D[c] for c in romanise(w) if c in D] for _k, w in ws]
        i0, i1 = int(max(0, t0 - 0.3) * SR), int(min(end, t1 + 0.2) * SR)
        if any(not t for t in toks) or i1 - i0 < SR:
            continue
        with torch.inference_mode():
            em, _ = model(wave[i0:i1].unsqueeze(0))
        flat = [t for w in toks for t in w]
        if em.size(1) < len(flat) + 1:
            rows.append([k, V[k]['start'], None, None]); continue
        al, sc = F.forced_align(em, torch.tensor([flat], dtype=torch.int32), blank=0)
        spans = F.merge_tokens(al[0], sc[0].exp()); ratio = (i1 - i0) / em.size(1) / SR
        j = sum(len(t) for (kk, _w), t in zip(ws, toks) if kk == pk)
        got = round(i0 / SR + spans[j].start * ratio, 2)
        rows.append([k, V[k]['start'], got, round(got - V[k]['start'], 2)])
    d = sorted(abs(r[3]) for r in rows if r[3] is not None)
    far = [r for r in rows if r[3] is not None and abs(r[3]) > a.limit]
    moved = []
    if a.fix:
        for k, st, got, diff in far:
            i = keys.index(k)
            lo = V[keys[i - 1]]['start']; hi = V[keys[i + 1]]['boundary'] if i + 1 < len(keys) else end
            if lo < got - 0.3 and got < hi:
                V[k] = {'boundary': round(max(lo + 0.05, got - 0.3), 2), 'start': got, 'q': 'fallback'}; moved.append(k)
        if moved:
            fx = set(moved)
            part['cues'] = sorted([[V[c[1]]['start'], c[1], 0] if c[1] in fx and c[2] == 0 else c for c in part['cues'] if not (c[1] in fx and c[2] != 0)], key=lambda c: c[0])
            open(a.timings, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, separators=(',', ':')) + '\n')
    rep = {'id': a.id, 'verses': len(rows), 'median': d[len(d) // 2] if d else None, 'p90': d[int(0.9 * len(d))] if d else None,
           'within0.5': round(sum(x <= 0.5 for x in d) / len(d), 3) if d else None, 'far': far, 'moved': moved}
    json.dump(rep, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False)
    print(json.dumps({**rep, 'far': [f'{r[0]} {r[3]:+}' for r in far]}, ensure_ascii=False))


if __name__ == '__main__':
    main()
