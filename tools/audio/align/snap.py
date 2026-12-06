#!/usr/bin/env python3
"""Put a less certain verse start on the pause it belongs to.

Verse starts placed by forced alignment (q = fallback) or between two candidates (amb, nopause) are often half a
second to a second late: the end of the verse before is then cut inside the first word of this one (owner
2026-12-06, after setting thirty of them by ear on /admin/: «معظم الايات بتقطع متاخر في اخرها و بييجي اول الاية
اللي بعدها»). A verse of this reciter begins after a pause. For every such verse the pauses of the file
(ffmpeg silencedetect) are searched from 2.5 s before its start to 0.6 s after; the verse is put on the first
sound after the pause that ends nearest to 0.6 s before the start, the boundary on the middle of that pause.
A verse with no pause in reach is left as it is and stays on the review list.

    snap.py --timings T.json --id m16 --mp3 m16.mp3 [--truth owner-shifts.json] [--noise -35] [--apply]

--truth: the starts the owner set by ear (where each was, where he put it): the same rule is run from where each
was and compared with where he put it. Prints one SNAP-JSON line per part (the part as re-placed) with --apply.
"""
import argparse, json, re, statistics, subprocess, sys


def silences(mp3, noise, d=0.18):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', mp3, '-af', f'silencedetect=noise={noise}dB:d={d}', '-f', 'null', '-'], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([-\d.]+)', out)]; en = [float(x) for x in re.findall(r'silence_end: ([-\d.]+)', out)]
    return list(zip(st, en))


def levels(mp3, t0, t1, step=0.1):
    """dB of each `step` of the sound between t0 and t1 (what is there to hear around a start)."""
    import array, math
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-ss', '%.2f' % max(0, t0), '-t', '%.2f' % (t1 - t0), '-i', mp3, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
    a = array.array('h'); a.frombytes(raw[:len(raw) // 2 * 2]); n = int(16000 * step); out = []
    for i in range(0, len(a) - n + 1, n):
        r = math.sqrt(sum(x * x for x in a[i:i + n]) / n) / 32768
        out.append(round(20 * math.log10(r), 0) if r > 0 else -99)
    return out


def pick(sil, cur, lo=2.5, hi=0.6, aim=0.6):
    c = [s for s in sil if cur - lo <= s[1] <= cur + hi]
    return min(c, key=lambda s: abs(s[1] - (cur - aim))) if c else None


def main():
    ap = argparse.ArgumentParser()
    for x in ('--timings', '--id', '--mp3', '--truth'): ap.add_argument(x)
    ap.add_argument('--noise', type=float, default=-35); ap.add_argument('--apply', action='store_true')
    a = ap.parse_args()
    T = json.load(open(a.timings, encoding='utf-8')); part = next(p for p in T['parts'] if p['id'] == a.id); V = part['verses']; keys = list(V)
    sil = silences(a.mp3, a.noise)
    if a.truth:
        rows = [t for t in json.load(open(a.truth, encoding='utf-8'))['verses'] if t['part'] == a.id]
        for t in rows:
            s = pick(sil, t['was']); got = round(s[1], 2) if s else None
            print('TRUTH %s %s was %.2f owner %.2f rule %s diff %s' % (a.id, t['key'], t['was'], t['start'], got, round(got - t['start'], 2) if got is not None else None))
            if a.noise == -35: print('LEVELS %s %s from %.1f s before where it was, 0.1 s steps (dB): %s' % (a.id, t['key'], 2.0, ' '.join('%d' % x for x in levels(a.mp3, t['was'] - 2.0, t['was'] + 1.0))))
    moved, left = [], []
    for i, k in enumerate(keys):
        v = V[k]
        if i == 0 or v.get('q') in (None, 'ok'): continue
        s = pick(sil, v['start'])
        prev = V[keys[i - 1]]; nxt = V[keys[i + 1]]['start'] if i + 1 < len(keys) else (part.get('end') or part['duration'])
        if not s: left.append(k); continue
        st = round(s[1], 2); bd = round(max(prev['start'] + 0.05, (s[0] + s[1]) / 2), 2)
        if not (prev['start'] < bd <= st < nxt): left.append(k); continue
        moved.append([k, v['start'], st, round(st - v['start'], 2)])
        if a.apply:
            V[k] = {'boundary': bd, 'start': st, 'q': v['q']}
            part['cues'] = sorted([[st, c[1], 0] if c[1] == k and c[2] == 0 else c for c in part['cues'] if not (c[1] == k and c[2] != 0 and c[0] <= st) and not (c[1] == keys[i - 1] and c[0] >= bd)], key=lambda c: c[0])
    d = [m[3] for m in moved]
    print('%s: %d pauses; %d less certain starts: %d put on a pause (median move %s s), %d left: %s' % (a.id, len(sil), len(moved) + len(left), len(moved), round(statistics.median(d), 2) if d else '-', len(left), ' '.join(left)))
    print('MOVES %s %s' % (a.id, json.dumps(moved)))
    if a.apply: print('SNAP-JSON ' + json.dumps(part, ensure_ascii=False, separators=(',', ':')))


if __name__ == '__main__':
    main()
