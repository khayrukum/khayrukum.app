#!/usr/bin/env python3
"""Verse starts of a whole part by ONE forced alignment of its known text (torchaudio MMS_FA, with a «star» token).

autoalign.py places verses by what a small recogniser heard; on some parts (m16, m17, m20) it heard too little and many
starts are seconds — or tens of seconds — off, and verify.py, which only looks between the neighbouring starts, cannot
mend that because the neighbours are wrong too. Here the text of every verse of the part, from Tanzil, is laid on the
whole recording at once: the model is asked only WHERE each word is, never what was said. A «star» token before the
first verse, between every two verses and after the last absorbs what is not in the text (the isti'adha, a basmala,
a repeat, the closing words), so nothing has to be guessed about them.

On a part checked by ear this measures the method (how far it lands from the known starts); on a new part, with
--apply, a verse more than --limit seconds from where it is recorded is moved to where the alignment puts it
(q = 'fallback': the merge report asks for a check by ear) and its phrase cues are dropped (one phrase until re-cued).

    realign.py --timings T.json --id m17 --mp3 m17.mp3 --quran data/source/quran-uthmani.txt [--apply --limit 0.5] --out m17-realign.json
"""
import argparse, json, os, statistics, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wordalign import romanise, words_of  # noqa: E402

SR, HOP, WIN = 16000, 320, 400          # MMS_FA: one frame every 20 ms, 25 ms window
CHUNK, CTX = 30 * SR, 2 * SR            # emissions in 30 s pieces, 2 s of context on each side


def emissions(model, wave, torch):
    """Log-probabilities of the whole recording, frame f covering samples f·HOP … f·HOP+WIN (exact across pieces)."""
    n = wave.numel(); total = (n - WIN) // HOP + 1; out = []
    for a in range(0, total * HOP, CHUNK):
        lo = max(0, a - CTX); hi = min(n, a + CHUNK + CTX + WIN)
        with torch.inference_mode():
            em, _ = model(wave[lo:hi].unsqueeze(0))
        j0 = (a - lo) // HOP; m = min(CHUNK // HOP, total - a // HOP)
        out.append(em[0, j0:j0 + m])
    return torch.cat(out).unsqueeze(0)


def main():
    ap = argparse.ArgumentParser()
    for x in ('--timings', '--id', '--mp3', '--quran', '--out'): ap.add_argument(x)
    ap.add_argument('--apply', action='store_true'); ap.add_argument('--limit', type=float, default=0.5)
    ap.add_argument('--to', help='lay the text on through this verse (a part whose file goes on past its last verse)')
    ap.add_argument('--print', action='store_true', help='print the part as re-placed (to take it from the log)')
    a = ap.parse_args()
    import numpy as np, torch, torchaudio
    import torchaudio.functional as F
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    T = json.load(open(a.timings, encoding='utf-8')); part = next(p for p in T['parts'] if p['id'] == a.id); V = part['verses']
    Q = {}
    for line in open(a.quran, encoding='utf-8'):
        p = line.rstrip('\n').split('|')
        if len(p) == 3 and p[0].isdigit(): Q[f'{int(p[0])}:{int(p[1])}'] = p[2]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.mp3, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    wave = torch.from_numpy(np.frombuffer(raw, dtype=np.float32).copy())
    bundle = torchaudio.pipelines.MMS_FA; model = bundle.get_model(with_star=True); model.eval(); D = bundle.get_dict(star='*')
    STAR = D['*']
    em = emissions(model, wave, torch)
    # the verses, and the basmala before a sura («bas7»): its text is that of 1:1
    keys = [k for k in V if ':' in k or k.startswith('bas')]
    text = lambda k: Q['1:1'] if k.startswith('bas') else Q[k]
    if a.to:  # the verses after the last one, in the Tanzil order, through --to; their starts are only known from here
        order = list(Q); i = order.index(keys[-1]) + 1; j = order.index(a.to) + 1
        for k in order[i:j]: V[k] = {'boundary': None, 'start': None, 'q': 'fallback'}; keys.append(k)
        part['to'] = a.to
    flat, owner = [STAR], [None]          # owner: (verse, 'first'|'last'|None) of each token
    for k in keys:
        toks = [t for w in words_of(text(k)) for t in [D[c] for c in romanise(w) if c in D]]
        for i, t in enumerate(toks):
            flat.append(t); owner.append((k, i == 0, i == len(toks) - 1))
        flat.append(STAR); owner.append(None)
    print(f'{a.id}: {em.size(1)} frames, {len(flat)} tokens', file=sys.stderr, flush=True)
    al, sc = F.forced_align(em, torch.tensor([flat], dtype=torch.int32), blank=0)
    spans = F.merge_tokens(al[0], sc[0].exp())
    sec = HOP / SR
    first, last, prob = {}, {}, {}
    for sp, ow in zip(spans, owner):
        if ow is None: continue
        k, isf, isl = ow
        if isf: first[k] = round(sp.start * sec, 2)
        if isl: last[k] = round(sp.end * sec, 2)
        prob.setdefault(k, []).append(sp.score)
    rows = []
    for k in keys:
        got = first[k]; rec = V[k]['start']
        rows.append([k, rec, got, round(got - rec, 2) if rec is not None else None, round(statistics.mean(prob[k]), 2)])
    d = sorted(abs(r[3]) for r in rows if r[3] is not None)
    far = [r for r in rows if r[3] is None or abs(r[3]) > a.limit]
    moved = []
    if a.apply and far:
        fx = {r[0] for r in far}
        for i, k in enumerate(keys):
            if k not in fx: continue
            prev = V[keys[i - 1]] if i else V[next(x for x in V)]
            lo = prev['start'] if i else 0.0
            nxt = V[keys[i + 1]]['start'] if i + 1 < len(keys) and keys[i + 1] not in fx else (first[keys[i + 1]] if i + 1 < len(keys) else (part.get('end') or part['duration']))
            st = first[k]
            bd = round(max(lo + 0.05, last.get(keys[i - 1], st - 0.3) if i else st - 0.3, st - 0.6), 2)
            bd = min(bd, st)
            if not (lo < bd <= st < nxt):
                print(f'{a.id}: {k} not moved ({lo} < {bd} <= {st} < {nxt})', file=sys.stderr); continue
            V[k] = {'boundary': bd, 'start': st, 'q': 'fallback'}; moved.append(k)
        mv = set(moved)
        part['cues'] = sorted([[V[c[1]]['start'], c[1], 0] if c[1] in mv and c[2] == 0 else c for c in part['cues'] if not (c[1] in mv and c[2] != 0)], key=lambda c: c[0])
        open(a.timings, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, separators=(',', ':')) + '\n')
    if a.print and a.apply:
        print('PART-JSON ' + json.dumps(part, ensure_ascii=False, separators=(',', ':')))
    if a.to:
        print('EXTENDED ' + json.dumps([r for r in rows if r[1] is None or r[0] == keys[-1]], ensure_ascii=False))
    lastk = keys[-1]
    rep = {'id': a.id, 'verses': len(rows), 'median': d[len(d) // 2], 'p90': d[int(0.9 * len(d))],
           'within0.5': round(sum(x <= 0.5 for x in d) / len(d), 3), 'lastEnd': last[lastk], 'end': part.get('end'),
           'lowProb': [[r[0], r[4]] for r in rows if r[4] < 0.3], 'far': far, 'moved': moved, 'rows': rows}
    json.dump(rep, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False)
    print(json.dumps({k: v for k, v in rep.items() if k != 'rows'} | {'far': [f'{r[0]} {r[3]:+}' for r in far if r[3] is not None]}, ensure_ascii=False))


if __name__ == '__main__':
    main()
