#!/usr/bin/env python3
"""A recitation published one file per verse (everyayah.com) → part files like al-Minshawi's, with exact verse times
(AUD-51, owner 2026-12-20: «الحصري … ابدأ ب١»: the Husary murattal).

  perayah.py part  --timings T.json --id h05 --base URL --cache DIR --out-dir DIR
  perayah.py merge --out H.json --reciter NAME --edition NAME DIR/h*.json

A part takes the verse range of the part of the same number in T.json (al-Minshawi's), so both reciters are cut the
same way. Its verse files are decoded and laid end to end, unchanged; the basmala before a sura is the file of 1:1
(none before Al-Fatiha, whose 1:1 is the basmala, nor before At-Tawba). Because the files are joined, every verse
start is known: `start` = the first sound of its file, `boundary` = the middle of the silence between the last sound
of the file before and that first sound. The part is then brought to the loudness of al-Minshawi's parts (one gain
for the whole file, −18 LUFS, peaks limited) and written as MP3 mono 24 kHz 48 kb/s.
"""
import argparse, array, glob, json, math, os, subprocess, sys, time, urllib.error, urllib.request

SR = 24000
WIN = int(SR * 0.02)                      # 20 ms

def run(cmd, **kw): return subprocess.run(cmd, check=True, **kw)

def fetch(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 0: return
    for i in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'khayrukum-recitation-import (+https://khayrukum.app)'})
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read(); want = r.headers.get('Content-Length')
            if want is not None and int(want) != len(body): raise IOError('cut short: %d of %s bytes' % (len(body), want))
            with open(dest + '.tmp', 'wb') as f: f.write(body)
            os.replace(dest + '.tmp', dest); time.sleep(0.15); return     # gently: one file at a time
        except urllib.error.HTTPError as e:
            if e.code == 404: raise SystemExit('%s: not found' % url)
            if i == 4: raise SystemExit('%s: %s' % (url, e))
        except Exception as e:
            if i == 4: raise SystemExit('%s: %s' % (url, e))
        time.sleep(2 + 3 * i)

def pcm(mp3):
    """Decoded samples, mono 24 kHz, 16-bit."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], stdout=subprocess.PIPE, check=True).stdout
    a = array.array('h'); a.frombytes(raw); return a

def sound_edges(a):
    """(first, last) sample of sound: 20 ms windows louder than 35 dB under the file's loud level (its 95th percentile)."""
    n = len(a) // WIN
    if n == 0: return 0, len(a)
    try:
        import numpy as np
        v = np.frombuffer(a.tobytes(), dtype=np.int16)[:n * WIN].astype(np.float64).reshape(n, WIN)
        rms = list(np.sqrt((v * v).mean(axis=1)))
    except ImportError:
        rms = [math.sqrt(sum(x * x for x in a[i * WIN:(i + 1) * WIN]) / WIN) for i in range(n)]
    loud = sorted(rms)[int(0.95 * (n - 1))]
    th = max(loud * 10 ** (-35 / 20), 30.0)
    on = [i for i, r in enumerate(rms) if r > th]
    if not on: return 0, len(a)
    return on[0] * WIN, min(len(a), (on[-1] + 1) * WIN)

def keys_of(frm, to, cnt):
    s0, a0 = map(int, frm.split(':')); s1, a1 = map(int, to.split(':'))
    out = []
    for s in range(s0, s1 + 1):
        for a in range(a0 if s == s0 else 1, (a1 if s == s1 else cnt[s]) + 1):
            if a == 1 and s not in (1, 9): out.append(('bas%d' % s, (1, 1)))
            out.append(('%d:%d' % (s, a), (s, a)))
    return out

def counts(quran):
    cnt = {}
    for l in open(quran, encoding='utf8'):
        p = l.rstrip('\n').split('|')
        if len(p) == 3 and p[0].isdigit(): cnt[int(p[0])] = max(cnt.get(int(p[0]), 0), int(p[1]))
    return cnt

def cmd_part(o):
    T = json.load(open(o.timings, encoding='utf8'))
    num = o.id[1:]; ref = next(p for p in T['parts'] if p['id'][1:] == num)
    cnt = counts(o.quran)
    os.makedirs(o.cache, exist_ok=True); os.makedirs(o.out_dir, exist_ok=True)
    allpcm = array.array('h'); verses = {}; cues = []; edges = []; prev_end = 0.0; t0 = time.time()
    for k, (s, a) in keys_of(ref['from'], ref['to'], cnt):
        f = os.path.join(o.cache, '%03d%03d.mp3' % (s, a))
        fetch('%s/%03d%03d.mp3' % (o.base.rstrip('/'), s, a), f)
        x = pcm(f); lo, hi = sound_edges(x); off = len(allpcm) / SR
        start = off + lo / SR; bd = (prev_end + start) / 2 if verses else 0.0
        # no silence found before the verse (its file starts with sound, or the last one ended without a pause)
        tight = bool(verses) and start - prev_end < 0.05
        if lo < WIN or hi >= len(x) - WIN: edges.append(k)
        verses[k] = {'boundary': round(bd, 2), 'start': round(start, 2), 'q': 'nopause' if tight else 'ok'}
        cues.append([round(start, 2), k, 0])
        allpcm.extend(x); prev_end = off + hi / SR
    wav = os.path.join(o.out_dir, o.id + '.wav')
    import wave
    with wave.open(wav, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(allpcm.tobytes())
    mp3 = os.path.join(o.out_dir, o.id + '.mp3')
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', wav, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], stderr=subprocess.PIPE, check=True).stderr.decode('utf8', 'replace')
    m = json.loads(err[err.rindex('{'):err.rindex('}') + 1]); gain = -18.0 - float(m['input_i'])
    run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-af', 'volume=%.2fdB,alimiter=limit=0.891:attack=5:release=50:level=disabled' % gain,
         '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-fflags', '+bitexact', mp3])
    os.remove(wav)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3], stdout=subprocess.PIPE, check=True).stdout)
    end = math.floor(min(dur - 0.01, prev_end + 0.3) * 100) / 100     # never past the file's end, also after rounding
    name = ref['name']
    part = {'id': o.id, 'file': o.id + '.mp3', 'name': name, 'from': ref['from'], 'to': ref['to'], 'duration': round(dur, 2), 'end': end, 'verses': verses, 'cues': cues}
    json.dump(part, open(os.path.join(o.out_dir, o.id + '.json'), 'w', encoding='utf8'), ensure_ascii=False)
    print('%s: %s → %s, %d entries, %.0f s, gain %.1f dB, %.0f s to build' % (o.id, ref['from'], ref['to'], len(verses), dur, gain, time.time() - t0))
    # a verse file whose sound touches its start or end: the silence test did not work there (noise, or a file cut short)
    if edges: print('  sound at a file edge: %d of %d (%s)' % (len(edges), len(verses), ' '.join(edges[:20])))
    # (not an error: the files are joined, so a file's first sound is its verse's start even with no silence before it —
    #  the teaching edition's files are cut close, AUD-52; the count is for a look by ear)

def cmd_merge(o):
    new = {p['id']: p for p in (json.load(open(f, encoding='utf8')) for f in o.parts)}
    # --base: the timings made before (a run that only made some parts again keeps the others)
    old = {p['id']: p for p in json.load(open(o.base, encoding='utf8'))['parts']} if o.base and os.path.exists(o.base) else {}
    parts = sorted({**old, **new}.values(), key=lambda p: p['id'])
    T = {'schema': 'recitation-timings', 'version': '1', 'reciter': o.reciter, 'edition': o.edition,
         'note': 'Made by tools/audio/align/perayah.py from one file per verse: start = first sound of the verse file, boundary = middle of the silence before it; exact, not recognised (q is ok throughout). Cues: one per verse, at its start, word 0.',
         'parts': parts}
    open(o.out, 'w', encoding='utf8').write(json.dumps(T, ensure_ascii=False, separators=(',', ':')) + '\n')
    print('%s: %d parts, %d verse entries' % (o.out, len(parts), sum(len(p['verses']) for p in parts)))

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest='cmd', required=True)
    p = sp.add_parser('part'); p.add_argument('--timings', required=True); p.add_argument('--id', required=True); p.add_argument('--base', required=True)
    p.add_argument('--cache', required=True); p.add_argument('--out-dir', required=True); p.add_argument('--quran', default='data/source/quran-uthmani.txt')
    m = sp.add_parser('merge'); m.add_argument('--out', required=True); m.add_argument('--reciter', required=True); m.add_argument('--edition', required=True); m.add_argument('--base'); m.add_argument('parts', nargs='+')
    o = ap.parse_args(); (cmd_part if o.cmd == 'part' else cmd_merge)(o)
