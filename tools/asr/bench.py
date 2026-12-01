#!/usr/bin/env python3
"""Which speech model can check a recitation (REC, owner request 2026-11-30: «تصحيح تلقائي»)?

The test material is Minshawi's own recitation, so the correct text of every clip is known, and the measured word
times (data/audio/words/) let us make mistakes in it on purpose:
  ok     the verse as recited                          → every word must come out right
  phone  the same through a phone-like channel + noise → same
  del    one word cut out                              → that word must come out missing / wrong
  sub    one word replaced by a word of another verse  → that word must come out wrong
The model only writes what it heard; core/recite-check.js (the page's own code) decides per word (score.mjs).

  bench.py --audio <dir with mNN.mp3> --parts m01,m61 --models a,b --out bench.json [--per-part 30]
"""
import argparse, json, os, random, subprocess, sys, time
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio', 'align'))
from wordalign import words_of  # noqa: E402

SR = 16000
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def phone(x, rng):
    from scipy.signal import butter, sosfilt
    sos = butter(4, [300, 3400], btype='band', fs=SR, output='sos')
    y = sosfilt(sos, x).astype(np.float32)
    rms = float(np.sqrt(np.mean(y ** 2)) + 1e-9)
    return (y + rng.normal(0, rms * 10 ** (-20 / 20), y.shape)).astype(np.float32)  # noise 20 dB below the voice


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--audio'); ap.add_argument('--parts'); ap.add_argument('--models'); ap.add_argument('--out')
    ap.add_argument('--per-part', type=int, default=30)
    a = ap.parse_args()
    rng = random.Random(7); nrng = np.random.default_rng(7)
    man = json.load(open(os.path.join(ROOT, 'site/data/audio/minshawi.json'), encoding='utf-8'))
    suras = {}
    def sura(n):
        if n not in suras:
            suras[n] = json.load(open(os.path.join(ROOT, 'site/data/quran', f'{n:03d}.json'), encoding='utf-8'))
        return suras[n]
    cases = []
    for pid in a.parts.split(','):
        wave = load(os.path.join(a.audio, pid + '.mp3'))
        words = json.load(open(os.path.join(ROOT, 'site/data/audio/words', pid + '.json'), encoding='utf-8'))['words']
        verses = man['segments'][pid]['verses']
        item = next(it for it in man['items'] if it['id'] == 'part:' + pid)
        pool = []  # (key, text words, [(t, w)], end)
        for i, v in enumerate(verses):
            key = v[0]
            if ':' not in key or key not in words:
                continue
            s, n = map(int, key.split(':'))
            ws = words_of(sura(s)['ayat'][n - 1]); ev = words[key]
            pairs = [(ev[j], ev[j + 1]) for j in range(0, len(ev), 2)]
            nums = [w for _t, w in pairs]
            end = verses[i + 1][1] if i + 1 < len(verses) else (item.get('end') or item['dur'])
            if 4 <= len(ws) <= 30 and nums == list(range(1, len(ws) + 1)) and end - v[2] < 28:
                pool.append((key, ws, pairs, v[2], end))
        rng.shuffle(pool)
        donors = [(p[0], p[2]) for p in pool]
        for key, ws, pairs, start, end in pool[:a.per_part]:
            clip = lambda t0, t1: wave[int(t0 * SR):int(t1 * SR)]
            full = clip(start, end)
            k = rng.randrange(1, len(ws) - 1)  # a middle word (0-based index): never the first or the last
            tk, tk1 = pairs[k][0], pairs[k + 1][0]
            cases.append(dict(part=pid, key=key, case='ok', k=None, expected=ws, audio=full))
            cases.append(dict(part=pid, key=key, case='phone', k=None, expected=ws, audio=phone(full, nrng)))
            cases.append(dict(part=pid, key=key, case='del', k=k, expected=ws, audio=np.concatenate([clip(start, tk), clip(tk1, end)])))
            dk, dp = rng.choice([d for d in donors if d[0] != key])
            j = rng.randrange(0, len(dp) - 1)
            cases.append(dict(part=pid, key=key, case='sub', k=k, expected=ws, donor=f'{dk} word {j + 1}',
                              audio=np.concatenate([clip(start, tk), clip(dp[j][0], dp[j + 1][0]), clip(tk1, end)])))
    print(f'{len(cases)} clips', file=sys.stderr)

    import torch
    from transformers import pipeline
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    out = []
    for name in a.models.split(','):
        t0 = time.time()
        asr = pipeline('automatic-speech-recognition', model=name, device='cpu')
        load_s = time.time() - t0
        # older fine-tunes carry the language in forced_decoder_ids and refuse the `language` argument
        gk = {'language': 'arabic', 'task': 'transcribe'}
        try:
            asr({'raw': cases[0]['audio'], 'sampling_rate': SR}, generate_kwargs=gk)
        except ValueError:
            gk = {}
        for c in cases:
            t1 = time.time()
            r = asr({'raw': c['audio'], 'sampling_rate': SR}, generate_kwargs=gk)
            out.append({'model': name, **{k: v for k, v in c.items() if k != 'audio'}, 'secs': round(len(c['audio']) / SR, 2),
                        'took': round(time.time() - t1, 2), 'heard': r['text'].strip()})
        print(f'{name}: load {load_s:.1f} s, {len(cases)} clips in {time.time() - t0:.0f} s', file=sys.stderr, flush=True)
    json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
