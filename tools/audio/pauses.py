#!/usr/bin/env python3
"""Where the reciter is silent (RNG-40, «الترديد»): the silences of one recitation file, as the echo mode stops there.

  python3 tools/audio/pauses.py --id m01 --mp3 part.mp3 --manifest site/data/audio/minshawi.json --out m01.json
  python3 tools/audio/pauses.py --selftest

The file is decoded to 8 kHz mono (ffmpeg), its loudness taken every 20 ms; a frame is silent when it is 12 dB under
the loud part of the file (its 90th percentile) and at most 6 dB over its floor (its 5th percentile) — a level of
the file itself, since a radio recording has its own hiss. A silence is a run of silent frames of 0.2 s or more.
Written: [[start, end], …] in seconds (two decimals). The report says how many verse starts of the manifest fall in
a silence: nearly all should (the reciter breathes between verses), which checks the level.
Nothing here is audio: only times.
"""
import argparse, json, subprocess, sys

import numpy as np

RATE, HOP, MIN = 8000, 160, 0.2  # 20 ms frames


def envelope(pcm):
    n = len(pcm) // HOP
    x = pcm[: n * HOP].astype(np.float32).reshape(n, HOP)
    return 10 * np.log10(np.mean(x * x, axis=1) + 1e-3)


def silences(db, hop_s=HOP / RATE, min_s=MIN):
    lo, hi = np.percentile(db, 5), np.percentile(db, 90)
    th = min(hi - 12, lo + 6) if hi - lo > 18 else lo + (hi - lo) / 3
    quiet = db < th
    out, i, n = [], 0, len(quiet)
    while i < n:
        if not quiet[i]:
            i += 1
            continue
        j = i
        while j < n and quiet[j]:
            j += 1
        if (j - i) * hop_s >= min_s:
            out.append([round(i * hop_s, 2), round(j * hop_s, 2)])
        i = j
    return out, float(th)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.int16)


def starts(manifest, pid):
    """The verse starts of this part in the manifest (to check the level)."""
    m = json.load(open(manifest))
    seg = (m.get('segments') or {}).get(pid) or {}
    return [v[2] for v in seg.get('verses', []) if len(v) > 2 and v[2] is not None]


def selftest():
    t = np.arange(RATE * 6) / RATE
    x = (np.sin(2 * np.pi * 220 * t) * 8000).astype(np.int16)
    x[RATE * 2: int(RATE * 2.5)] = 0          # 0.5 s of silence at 2 s
    x[RATE * 4: int(RATE * 4.1)] = 0          # 0.1 s: too short
    x = x + np.random.default_rng(1).integers(-30, 30, len(x)).astype(np.int16)  # hiss
    s, _ = silences(envelope(x))
    assert len(s) == 1 and abs(s[0][0] - 2.0) < 0.05 and abs(s[0][1] - 2.5) < 0.05, s
    print('selftest ok', s)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--id'); a.add_argument('--mp3'); a.add_argument('--manifest'); a.add_argument('--out')
    a.add_argument('--selftest', action='store_true')
    o = a.parse_args()
    if o.selftest:
        return selftest()
    db = envelope(decode(o.mp3))
    sil, th = silences(db)
    vs = starts(o.manifest, o.id) if o.manifest else []
    hit = sum(1 for v in vs if any(s - 0.15 <= v <= e + 0.3 for s, e in sil))
    lens = sorted(e - s for s, e in sil)
    json.dump({'schema': 'recitation-pauses', 'version': '1', 'id': o.id, 'pauses': sil}, open(o.out, 'w'), separators=(',', ':'))
    rep = {'id': o.id, 'pauses': len(sil), 'level_db': round(th, 1), 'verse_starts': len(vs),
           'verse_starts_in_a_pause': hit, 'median_s': round(lens[len(lens) // 2], 2) if lens else None,
           'over_0_4_s': sum(1 for x in lens if x >= 0.4)}
    print(json.dumps(rep, ensure_ascii=False))


if __name__ == '__main__':
    sys.exit(main())
