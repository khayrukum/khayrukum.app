#!/usr/bin/env python3
"""Unattended timing of recitation part files (AUD-34): the steps of README.md in one command, for CI.

  autoalign.py plan  --timings T.json --originals names.json [--done done.json] [--force]   -> JSON list on stdout
  autoalign.py part  --id m10 --original in.mp3 --mp3 m10.mp3 --from 4:7 --to 4:63 --name N --whisper BIN --model M --out m10.json
  autoalign.py merge --timings T.json part.json [part.json ...]                              -> rewrites T.json

`plan` reads the range of a part from the name of its original file ("10-سورة النساء 7_63.mp3"); a part already in
the timings keeps its range, and `part --rebase` keeps its timings exactly, after checking that they fit this file
(the job stops when they do not: hand-checked timings are never replaced automatically). `part` writes one entry of `parts` plus a
`report` of the verses that are less certain: nothing here is corrected by hand, so those are to be checked by ear.
"""
import argparse, bisect, json, os, re, subprocess, sys, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chunkalign as CA
from chunkalign import norm, sim, text, cnt, nxt, BASM

# ---------- names ----------
SURA = [None] + re.findall(r"\[\d+, \d+, \d+, \d+, '([^']+)'", open(CA.T + 'quran-data.js', encoding='utf8').read())[:114]
AR = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')
nkey = lambda s: norm(s).replace('ال', '', 1) if norm(s).startswith('ال') else norm(s)
key = lambda sa: '%d:%d' % sa
def pkey(k): s, a = k.split(':'); return int(s), int(a)

def part_name(n, a, b):
    num = ('%02d' % n).translate(AR)
    A, B = SURA[a[0]], SURA[b[0]]
    if a[0] == b[0]:
        rng = A if (a[1] == 1 and b[1] == cnt[b[0]]) else '%s %s–%s' % (A, str(a[1]).translate(AR), str(b[1]).translate(AR))
    else:
        left = A if a[1] == 1 else '%s %s' % (A, str(a[1]).translate(AR))
        right = B if b[1] == cnt[b[0]] else '%s %s' % (B, str(b[1]).translate(AR))
        rng = '%s – %s' % (left, right)
    return 'الجزء %s – %s' % (num, rng)

def parse_original(fn, loose=False):
    """'12- سورة النساء (131-176) وسورة المائدة (1-5).mp3' -> (12, (4,131), (5,5)); None when the name is not understood."""
    m = re.match(r'\s*(\d+)\s*[-_ ]', fn)
    if not m: return None
    n = int(m.group(1)); body = re.sub(r'\.mp3$', '', fn[m.end():], flags=re.I)
    # also '16_سورة_الأنعام59_127.mp3': underscores as spaces, digits apart from letters
    body = re.sub(r'[()\[\]،,_\-]', ' ', body); body = re.sub(r'(\d+)', r' \1 ', body)
    toks = body.split(); hits = []                      # (token position, sura) : longest sura name starting at a token
    names = sorted(((nkey(SURA[s]), s) for s in range(1, 115)), key=lambda x: -len(x[0]))
    i = 0
    while i < len(toks):
        found = None
        for L in (3, 2, 1):
            cand = nkey(''.join(toks[i:i + L]))
            cand2 = nkey(re.sub('^و', '', ''.join(toks[i:i + L])))
            for nk, s in names:
                if nk and (cand == nk or cand2 == nk): found = (s, L); break
            if found: break
        if found: hits.append((i, found[0])); i += found[1]
        else: i += 1
    if not hits: return None
    def nums(lo, hi): return [int(x) for x in re.findall(r'\d+', ' '.join(toks[lo:hi]))]
    first = nums(hits[0][0], hits[1][0] if len(hits) > 1 else len(toks))
    last = nums(hits[-1][0], len(toks))
    a = (hits[0][1], first[0] if first else 1)
    b = (hits[-1][1], last[-1] if last else cnt[hits[-1][1]])
    if len(hits) > 1 and len(last) == 1 and len(first) != 1: b = (hits[-1][1], last[0])
    if not (1 <= a[1] <= cnt[a[0]] and 1 <= b[1] <= cnt[b[0]]): return None
    if not a <= b: return (n, a, None) if loose else None   # e.g. «59_27» for 59–127: the end is taken from the next part
    return n, a, b

_fx = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ranges.json')
FIX = json.load(open(_fx, encoding='utf8')) if os.path.exists(_fx) else {}

def cmd_plan(o):
    T = json.load(open(o.timings, encoding='utf8')); known = {p['id']: p for p in T['parts']}
    bynum = {}
    for p in T['parts']: bynum[int(re.sub(r'\D', '', p['id']))] = p
    done = set(json.load(open(o.done))) if o.done else set()
    out, bad = [], []
    for fn in sorted(json.load(open(o.originals, encoding='utf8'))):
        if not fn.lower().endswith('.mp3'): continue
        m = re.match(r'\s*(\d+)', os.path.basename(fn))
        if not m: bad.append(fn); continue
        n = int(m.group(1)); kp = bynum.get(n)
        if kp: e = {'id': kp['id'], 'original': fn, 'from': kp['from'], 'to': kp['to'], 'name': kp['name'], 'known': True}
        else:
            r = parse_original(os.path.basename(fn), loose=True)
            if not r: bad.append(fn); continue
            e = {'id': 'm%02d' % n, 'original': fn, 'n': n, 'a': r[1], 'b': r[2], 'known': False}
            # a file whose name is wrong (ranges.json beside this script: {"m21": {"to": "9:35"}}) takes its range from there
            fix = FIX.get(e['id'], {})
            if 'from' in fix: e['a'] = pkey(fix['from'])
            if 'to' in fix: e['b'] = pkey(fix['to'])
        out.append(e)
    # a new part whose name gives an end before its start ends where the next part (known or new) begins
    starts = {int(re.sub(r'\D', '', p['id'])): pkey(p['from']) for p in T['parts']}
    starts.update({e['n']: e['a'] for e in out if not e['known']})
    for e in [e for e in out if not e['known']]:
        if e['b'] is None:
            nx = starts.get(e['n'] + 1)
            if nx and nx[0] == e['a'][0] and nx[1] - 1 >= e['a'][1]: e['b'] = (nx[0], nx[1] - 1)
            elif nx and nx[0] == e['a'][0] + 1 and nx[1] == 1: e['b'] = (e['a'][0], cnt[e['a'][0]])
            else: bad.append(e['original'] + ' (its end is before its start)'); continue
        e.update({'from': key(e['a']), 'to': key(e['b']), 'name': part_name(e['n'], e['a'], e['b'])})
    sel, out = out, []
    for e in sel:
        if not e['known'] and 'from' not in e: continue
        for k in ('n', 'a', 'b'): e.pop(k, None)
        if o.only and e['id'] not in o.only.split(','): continue
        if e['known'] and e['id'] + '.mp3' in done and e['id'] + '.json' in done and not o.force: continue   # a new part is processed until its timings are merged
        out.append(e)
    # the ranges of the parts must not overlap
    allp = sorted([(pkey(p['from']), pkey(p['to']), p['id']) for p in T['parts']] + [(pkey(e['from']), pkey(e['to']), e['id']) for e in out if not e['known']])
    for x, y in zip(allp, allp[1:]):
        if y[0] <= x[1]: bad.append('%s overlaps %s' % (y[2], x[2]))
    for x in bad: print('not understood: ' + x, file=sys.stderr)
    print(json.dumps(out, ensure_ascii=False))
    if bad: sys.exit(1)

# ---------- one part ----------
def run(cmd, **kw): return subprocess.run(cmd, check=True, **kw)

def encode(orig, out, cut=None, target=-18.0):
    """The site's format (AUD-34 note): MP3, mono, 24 kHz, 48 kb/s, equal loudness (one gain for the whole file to
    `target` LUFS integrated, peaks limited at -1 dB), cut at `cut` seconds (after the recitation: the closing formula is left out)."""
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', orig, '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], stderr=subprocess.PIPE, check=True).stderr.decode('utf8', 'replace')
    m = json.loads(err[err.rindex('{'):err.rindex('}') + 1])
    gain = target - float(m['input_i'])                  # as the first twelve parts were made (2026-11-28): -18 LUFS, peaks limited
    if gain != gain or abs(gain) == float('inf'): raise SystemExit('%s: no sound found in the file' % orig)
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', orig, '-vn', '-map_metadata', '-1']
    if cut: cmd += ['-t', '%.3f' % cut]
    run(cmd + ['-af', 'volume=%.2fdB,alimiter=limit=0.891:attack=5:release=50:level=disabled' % gain, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-fflags', '+bitexact', out])
    return round(gain, 2)

def probe(f): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], stdout=subprocess.PIPE, check=True).stdout)

def chunks_and_asr(mp3, d, noise, whisper, model, threads):
    os.makedirs(d, exist_ok=True)
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', mp3, '-af', 'silencedetect=noise=%ddB:d=0.5' % noise, '-f', 'null', '-'], stderr=subprocess.PIPE, check=True).stderr.decode('utf8', 'replace')
    full = os.path.join(d, 'full.wav')
    run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', mp3, '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', full])
    w = wave.open(full); sr = w.getframerate(); N = w.getnframes(); dur = N / sr
    v = [float(x) for x in re.findall(r'silence_(?:start|end): ([0-9.]+)', err)]
    st = [0.0] + v[1::2]; en = v[0::2] + [dur]
    ch = [(s, e) for s, e in zip(st, en) if e - s > 0.35]
    json.dump(ch, open(os.path.join(d, 'chunks.json'), 'w'))
    files = []
    for i, (s, e) in enumerate(ch):
        a = max(0, s - 0.2); b = min(dur, e + 0.2)
        w.setpos(int(a * sr)); data = w.readframes(int((b - a) * sr))
        f = os.path.join(d, '%04d.wav' % i); o = wave.open(f, 'wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes(data); o.close(); files.append(f)
    w.close(); os.remove(full)
    for k in range(0, len(files), 200):                  # the recogniser writes NNNN.wav.json beside each file
        args = [whisper, '-m', model, '-l', 'ar', '-t', str(threads), '-np', '-nt', '-oj', '-mc', '0']
        for f in files[k:k + 200]: args += ['-f', f]
        r = subprocess.run(args, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        if r.returncode: raise SystemExit('the recogniser stopped with code %d: %s' % (r.returncode, r.stderr.decode('utf8', 'replace')[-600:]))
    for f in files: os.remove(f)
    return ch, dur

def hyp(d, i):
    try: tx = ''.join(s['text'] for s in json.load(open(os.path.join(d, '%04d.wav.json' % i), encoding='utf8'))['transcription'])
    except Exception: tx = ''
    return [norm(w) for w in tx.split() if norm(w)]

def words_marks():
    W, MK = {}, {}
    for l in open(CA.T + 'quran-simple-clean.txt', encoding='utf8'):
        q = l.rstrip('\n').split('|')
        if len(q) != 3: continue
        s, a = int(q[0]), int(q[1]); t = q[2]
        if a == 1 and s != 1 and t.startswith(BASM): t = t[len(BASM):]
        ws = []; marks = set()
        for tok in t.split():
            if norm(tok): ws.append(norm(tok))
            elif ws: marks.add(len(ws))
        W[key((s, a))] = ws; MK[key((s, a))] = marks
    return W, MK

def recue(c, ch, d):                                     # recue.py for one part
    W, MK = words_marks(); starts = [x[0] for x in ch]; last = {}
    for q in c['CUES']:
        t, k, idx = q
        if k not in W or idx == 0: last[k] = max(last.get(k, -1), idx); continue
        ci = bisect.bisect_right(starts, t + 0.05) - 1
        if ci < 0 or abs(starts[ci] - t) > 0.1: last[k] = idx; continue
        h = hyp(d, ci); ref = W[k]; lead = 0
        if idx < len(ref):
            for pos, w in enumerate(h[:8]):
                if sim(w, ref[idx]) >= 0.6: lead = pos; break
        new = max(idx - lead, last.get(k, -1) + 1, 1); m = MK[k]
        if new not in m:
            for dd in (1, -1):
                if new + dd in m and new + dd > last.get(k, -1) and 0 < new + dd < len(ref): new += dd; break
        q[2] = new; last[k] = new

def fixcues(c):                                          # fixcues.py for one part
    ks = [k for k in c if k not in ('END', 'CUES') and c[k]]; ks.sort(key=lambda k: c[k][1])
    span = {k: (c[k][1], c[ks[i + 1]][1] if i + 1 < len(ks) else c['END']) for i, k in enumerate(ks)}
    cues = [q for q in c['CUES'] if q[1] in span and span[q[1]][0] - 0.05 <= q[0] < span[q[1]][1] - 0.05]
    have = {q[1] for q in cues if abs(q[0] - span[q[1]][0]) < 0.06}
    for k in ks:
        if k not in have: cues.append([c[k][1], k, 0])
    cues.sort(key=lambda q: (q[0], 0 if q[2] == 0 else 1)); out = []; last = {}
    for q in cues:
        if q[1] in last and q[2] <= last[q[1]]: continue
        last[q[1]] = q[2]; out.append(q)
    c['CUES'] = out

def build_part(o, ch, dur, d):
    a, b = pkey(getattr(o, 'from')), pkey(o.to)
    out, keys, end, acc, nm = CA.run(d, a, b)
    kname = lambda k: key(k) if isinstance(k[0], int) else k[0] + str(k[1])
    c = {'END': end, 'CUES': [[t, kname(k), i] for t, k, i in CA.run.cues]}
    order = [kname(k) for k in keys]
    for k in keys: c[kname(k)] = list(out[k]) if out[k] else None
    report = {'matched': round(acc, 3), 'words': list(nm), 'unplaced': [], 'uncertain': [], 'pace': []}
    # a verse that could not be placed: spread it between its neighbours (q = fallback)
    i = 0
    while i < len(order):
        if c[order[i]] is not None: i += 1; continue
        j = i
        while j < len(order) and c[order[j]] is None: j += 1
        lo = c[order[i - 1]][1] if i > 0 else 0.0
        hi = c[order[j]][0] if j < len(order) else end
        for n, k in enumerate(order[i:j]):
            t = round(lo + (hi - lo) * (n + 1) / (j - i + 1), 2); c[k] = [t, t, 'fallback']; report['unplaced'].append(k)
        i = j
    # verse starts must go forward
    prev = -1.0
    for k in order:
        v = c[k]
        if v[1] <= prev: v[1] = round(prev + 0.05, 2); v[0] = min(v[0], v[1]); v[2] = 'fallback'; report['unplaced'].append(k)
        v[0] = min(max(v[0], 0.0), v[1]); prev = v[1]
        if not str(v[2]).startswith(('ok',)) and v[2] != 'fallback': v[2] = 'amb' if v[2] != 'nopause' else 'nopause'
        if v[2] != 'ok': report['uncertain'].append([k, v[1], v[2]])
    if end <= prev: end = c['END'] = round(min(dur, prev + 1), 2)
    before = [e for _, e in ch if e <= end + 0.01]
    if before and before[-1] > prev: end = c['END'] = min(end, round(before[-1] + 0.3, 2))
    recue(c, ch, d); fixcues(c)
    # pace check (README step 6): seconds per letter of a verse against the median of the part
    W, _ = words_marks(); rate = []
    for n, k in enumerate(order):
        if k not in W: continue
        nxt_t = c[order[n + 1]][1] if n + 1 < len(order) else end
        L = sum(len(w) for w in W[k]) or 1; rate.append((k, (nxt_t - c[k][1]) / L))
    if rate:
        med = sorted(r for _, r in rate)[len(rate) // 2] or 1e-6
        report['pace'] = [[k, round(r / med, 2)] for k, r in rate if r / med < 0.45 or r / med > 2.2]
    part = {'id': o.id, 'file': o.id + '.mp3', 'name': o.name, 'from': getattr(o, 'from'), 'to': o.to, 'duration': round(dur, 2), 'end': min(round(end, 2), int(dur * 100) / 100),
            'verses': {k: {'boundary': c[k][0], 'start': c[k][1], 'q': c[k][2]} for k in order}, 'cues': c['CUES']}
    return part, report

def compare(prev, auto):
    """A part that already has (hand-checked) timings: do they fit this file? Compares the verse starts of a fresh
    automatic alignment with the kept ones. The kept timings are never changed here: `fits` False stops the job."""
    ds = [(prev['verses'][k]['start'], auto['verses'][k]['start'] - prev['verses'][k]['start'], k) for k in prev['verses']
          if k in auto['verses'] and prev['verses'][k].get('q', 'ok') == 'ok' and auto['verses'][k]['q'] == 'ok']
    med = lambda xs: sorted(xs)[len(xs) // 2]
    if len(ds) < 10: return {'fits': False, 'why': 'too few verses to compare', 'compared': len(ds)}
    ds.sort(); xs = [x for _, x, _ in ds]
    d = med(xs); mad = med([abs(x - d) for x in xs])
    n = max(3, len(ds) // 3); drift = med(xs[-n:]) - med(xs[:n])
    far = sum(1 for x in xs if abs(x - d) > 1.0)
    run5 = max(abs(med(xs[i:i + 5]) - d) for i in range(len(xs) - 4))      # a stretch of verses that moved together
    info = {'shift': round(d, 2), 'spread': round(mad, 2), 'drift': round(drift, 2), 'compared': len(ds), 'far': far, 'stretch': round(run5, 2),
            'odd': [k for _, x, k in ds if abs(x - d) > 0.3]}
    why = ('the file starts %.2f s away from the copy the timings were made on' % d if abs(d) > 0.3 else
           'the automatic alignment disagrees with the kept timings over a stretch of verses' if (mad > 0.25 or abs(drift) > 0.4 or run5 > 0.3 or far > max(2, len(ds) // 20)) else None)
    tail = [k for k in list(prev['verses'])[-2:] if k in info['odd']]
    if why is None and tail: why = 'the last verses (%s) are not where the kept timings say: the file would be cut in the wrong place' % ', '.join(tail)
    return dict(info, fits=why is None, **({'why': why} if why else {}))

def cmd_part(o):
    d = o.work or (o.id + '.work'); gain = 0.0
    if o.chunks: ch = [tuple(x) for x in json.load(open(os.path.join(d, 'chunks.json')))]; dur = o.duration or ch[-1][1]
    else:
        if o.original: gain = encode(o.original, o.mp3); print('%s: gain %+.2f dB' % (o.id, gain))
        # pauses are found at the level of the original (the threshold follows the gain)
        ch, _ = chunks_and_asr(o.mp3, d, int(round(o.noise + gain)), o.whisper, o.model, o.threads)
        dur = probe(o.mp3)
    part, report = build_part(o, ch, dur, d)
    prev = next((p for p in json.load(open(o.rebase, encoding='utf8'))['parts'] if p['id'] == o.id), None) if o.rebase else None
    if prev:                                             # hand-checked timings are kept as they are, or the job stops
        cmp = compare(prev, part)
        print('%s: kept timings %s: %s' % (o.id, 'fit this file' if cmp['fits'] else 'DO NOT fit this file', json.dumps(cmp, ensure_ascii=False)))
        if not cmp['fits']: print('%s: %s. Nothing is written for this part: decide by ear, then run again with new timings or another file.' % (o.id, cmp['why']), file=sys.stderr); sys.exit(3)
        part = json.loads(json.dumps(prev)); report = {'matched': report['matched'], 'words': report['words'], 'unplaced': [], 'uncertain': [], 'pace': [], 'known': cmp}
    elif report['matched'] < o.min_match: print('%s: too few words recognised (%.0f%%): wrong range or wrong file?' % (o.id, report['matched'] * 100), file=sys.stderr); sys.exit(2)
    report['cut'] = None
    if o.original and not o.chunks:                      # the published file stops after the recitation (and its extras)
        lastk = list(part['verses'])[-1]
        last = max([part['end']] + [x['end'] for x in part.get('extras', [])])
        cut = last + (0.5 if part.get('extras') else 0.3)   # the encoder adds about 0.05 s: duration = end + 0.35, as in the first parts
        sure = prev is not None or (part['verses'][lastk]['q'] == 'ok' and lastk not in report['unplaced'])
        if sure and cut < dur - 0.05:
            encode(o.original, o.mp3, cut=cut); dur = probe(o.mp3); report['cut'] = round(cut, 2)
            if not prev:
                part['duration'] = round(dur, 2); floor2 = int(dur * 100) / 100; part['end'] = min(part['end'], floor2)
            elif abs(dur - prev['duration']) > 0.5 or part['end'] > dur: print('%s: the cut file is %.2f s, the timings say %.2f s' % (o.id, dur, prev['duration']), file=sys.stderr); sys.exit(3)
        elif prev and (dur < part['end'] or abs(dur - prev['duration']) > 0.5): print('%s: the file is %.2f s, the timings say %.2f s' % (o.id, dur, prev['duration']), file=sys.stderr); sys.exit(3)
        elif not prev and not sure: report['uncut'] = 'the end of the recitation is not certain: the file was not cut'
    print('%s: %d verses, words matched %.0f%%, unplaced %d, uncertain %d, pace outliers %d, file %.2f s%s' % (o.id, len(part['verses']), report['matched'] * 100, len(set(report['unplaced'])), len(report['uncertain']), len(report['pace']), dur, '' if report['cut'] or o.chunks or not o.original else ' (NOT cut)'))
    json.dump({'part': part, 'report': report}, open(o.out, 'w', encoding='utf8'), ensure_ascii=False)

def cmd_merge(o):
    T = json.load(open(o.timings, encoding='utf8')); parts = {p['id']: p for p in T['parts']}; lines = []
    for f in o.parts:
        x = json.load(open(f, encoding='utf8')); p, r = x['part'], x['report']
        at = lambda k: '%s (%d:%02d)' % (k, p['verses'][k]['start'] // 60, p['verses'][k]['start'] % 60)
        if r.get('known'):                               # a part with hand-checked timings: its timings are never replaced here
            c = r['known']
            lines.append('### %s — %s\n\nTimings kept as they are; they fit this file (offset %+.2f s, spread %.2f s, %d verses compared).\n' % (p['id'], p['name'], c['shift'], c['spread'], c['compared']))
            if c.get('odd'): lines.append('To check by ear (the automatic start is more than 0.3 s from the kept one): ' + ', '.join(at(k) for k in c['odd'] if k in p['verses']) + '\n')
            continue
        if p['id'] in parts and not o.replace: lines.append('### %s — %s\n\nAlready in the timings: left as it is (use --replace to time it again).\n' % (p['id'], p['name'])); continue
        parts[p['id']] = p
        lines.append('### %s — %s\n\nWords matched: %.0f%%. Verses: %d.%s\n' % (p['id'], p['name'], r['matched'] * 100, len(p['verses']), (' **' + r['uncut'] + '.**') if r.get('uncut') else ''))
        chk = sorted({k for k in r['unplaced']} | {k for k, _, _ in r['uncertain']} | {k for k, _ in r['pace']}, key=lambda k: p['verses'][k]['start'])
        if chk: lines.append('To check by ear: ' + ', '.join(at(k) for k in chk) + '\n')
    T['parts'] = sorted(parts.values(), key=lambda p: pkey(p['from']))
    open(o.timings, 'w', encoding='utf8').write(json.dumps(T, ensure_ascii=False, separators=(',', ':')) + '\n')
    print('\n'.join(lines) or 'No new part.')

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest='cmd', required=True)
    p = sp.add_parser('plan'); p.add_argument('--timings', required=True); p.add_argument('--originals', required=True); p.add_argument('--done'); p.add_argument('--only'); p.add_argument('--force', action='store_true')
    p = sp.add_parser('part'); p.add_argument('--id', required=True); p.add_argument('--mp3'); p.add_argument('--from', required=True); p.add_argument('--to', required=True); p.add_argument('--name', required=True)
    p.add_argument('--whisper'); p.add_argument('--model'); p.add_argument('--threads', type=int, default=4); p.add_argument('--noise', type=int, default=-35); p.add_argument('--work'); p.add_argument('--out', required=True)
    p.add_argument('--chunks', action='store_true', help='reuse chunks.json and the transcripts already in --work'); p.add_argument('--duration', type=float); p.add_argument('--min-match', type=float, default=0.5); p.add_argument('--original', help='the original file: --mp3 is written from it (equal loudness, cut after the recitation)'); p.add_argument('--rebase', help='timings file: a part that is already there keeps its timings, after a check that they fit this file')
    p = sp.add_parser('merge'); p.add_argument('--timings', required=True); p.add_argument('--replace', action='store_true'); p.add_argument('parts', nargs='+')
    o = ap.parse_args(); {'plan': cmd_plan, 'part': cmd_part, 'merge': cmd_merge}[o.cmd](o)
