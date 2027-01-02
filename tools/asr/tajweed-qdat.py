#!/usr/bin/env python3
"""REC-18: tajweed mistakes really made by learners — obadx/qdat_bench (Apache-2.0): 159 people reciting the end of
5:109, each labelled by hand for three madds, ghunna, ikhfāʾ, qalqala.
  tajweed-qdat.py <train.parquet> --dump <dir>                      the clips for tajweed-check.mjs
  tajweed-qdat.py <train.parquet> --engine <dir> --rows rows.json   remarks by label (rows of tajweed-check.mjs)
  tajweed-qdat.py <train.parquet> --pron tilawa.json                the same for tilawa-check.mjs --pron
Caution: the model's author chose the timing of long madds on this set, so its numbers here are on the flattering side.
"""
import argparse, collections, io, json, os, sys
import numpy as np

TILAWA = {'ghunnah': 'ghunna', 'ikhfa': 'ghunna', 'qalqalah': 'qalqalah', 'NormalMaddRule': 'vowel_length', 'MonfaselMaddRule': 'vowel_length'}  # its class for each of the engine's
SURA, AYA, FROM = 5, 109, 8  # the clips are [[q:5:109:8-15]]
RULES = [  # label column, the word of 5:109 it is on (from 1; its text is read from Tanzil's file), the engine's rules, label → 'right' | 'wrong' | None (in between: shown, not counted)
    ('ghunna of the doubled nun', 'noon_moshaddadah_len', 12, {'ghunnah'}, {1: 'right', 0: 'wrong'}),
    ('ikhfāʾ', 'noon_mokhfah_len', 13, {'ikhfa'}, {2: 'right', 0: 'wrong'}),
    ('qalqala', 'qalqalah', 15, {'qalqalah'}, {1: 'right', 0: 'wrong'}),
    ('natural madd', 'laa_alif_len', 9, {'NormalMaddRule'}, {2: 'right', 0: 'wrong', 4: 'wrong', 5: 'wrong', 6: 'wrong'}),
    ('natural madd', 'allam_alif_len', 14, {'NormalMaddRule'}, {2: 'right', 0: 'wrong', 4: 'wrong', 5: 'wrong', 6: 'wrong'}),
    ('separated madd', 'separate_madd', 11, {'MonfaselMaddRule'}, {2: 'right', 4: 'right', 5: 'right', 0: 'wrong', 1: 'wrong'}),
]


def tanzil_words(sura, aya):
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
    line = next(l for l in open(os.path.join(root, 'data/source/quran-uthmani.txt'), encoding='utf-8') if l.startswith(f'{sura}|{aya}|'))
    return [w for w in line.strip().split('|')[2].split(' ') if not set(w) <= set('\u06d6\u06d7\u06d8\u06d9\u06da\u06db\u06dc\u06dd\u06de\u06e9')]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('parquet'); ap.add_argument('--dump'); ap.add_argument('--engine'); ap.add_argument('--rows', nargs='+'); ap.add_argument('--pron', nargs='+'); a = ap.parse_args()
    import pyarrow.parquet as pq
    from quran_transcript import Aya
    full = Aya(SURA, AYA).get().uthmani.split(' '); words = full[FROM - 1:]  # the phonetizer's copy of the mushaf's text
    tanzil = tanzil_words(SURA, AYA); assert len(full) == len(tanzil) == RULES[2][2], 'the words of the verse'
    t = pq.read_table(a.parquet)
    if a.dump:
        import subprocess, wave
        os.makedirs(a.dump, exist_ok=True); cases = []
        for i, r in enumerate(t.select(['audio']).to_pylist()):
            pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], input=r['audio']['bytes'], capture_output=True, check=True).stdout
            with wave.open(f'{a.dump}/{i}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(pcm)
            cases.append({'key': '5:109', 'id': i, 'case': 'ok', 'k': None, 'expected': full, 'wav': f'{i}.wav', 'secs': round(len(pcm) / 32000, 2)})
        json.dump(cases, open(a.dump + '/cases.json', 'w')); print(len(cases), 'clips,', round(sum(c['secs'] for c in cases)), 's'); return
    if a.engine: sys.path.insert(0, a.engine)
    if not a.pron: import imam
    lab = t.drop_columns(['audio']).to_pylist()
    rows = {r['id']: r for f in a.pron or a.rows for r in json.load(open(f, encoding='utf-8'))}
    got = collections.defaultdict(collections.Counter)
    for i, l in enumerate(lab):
        r = rows.get(i)
        if not r: continue
        notes = collections.defaultdict(set)
        for p in r['pron'] if a.pron else []: notes[p['i'] + 1].add(p['cls'])
        for w in [] if a.pron else imam.listen(imam.recited(words, r['heard']), r['heard'], heard_probs=r['probs'], heard_times=r['times'], min_prob=0.3, min_prob_jali=0.7, langs=('en',)):
            for x in w['notes']: notes[w['index'] + FROM].add(x['rule'])
        for name, col, k, rules, _ in RULES:
            got[col][(l[col], 'word' if 'word' in notes[k] else bool(notes[k] & ({TILAWA[x] for x in rules} if a.pron else rules)))] += 1
    print('| rule | said right: clips | wrongly remarked | done wrong: clips | caught | every label: remarked / clips |'); print('|---|---|---|---|---|---|')
    for name, col, k, rules, kind in RULES:
        c = got[col]; name = f'{name} ({tanzil[k - 1]}, {SURA}:{AYA}:{k})'; n = lambda v, x=None: sum(y for (a_, b_), y in c.items() if a_ == v and (x is None or b_ is x))
        vals = sorted({v for v, _ in c}, key=lambda v: (v is None, v)); s = {q: [v for v in vals if kind.get(v) == q] for q in ('right', 'wrong')}
        f = lambda q: (sum(n(v) for v in s[q]), sum(n(v, True) for v in s[q])); (rn, rx), (wn, wx) = f('right'), f('wrong')
        print(f'| {name} | {rn} | {rx} ({100 * rx / max(1, rn):.0f} %) | {wn} | {wx} ({100 * wx / wn:.0f} %) | ' .replace(' (0 %) | |', ' | |') if wn else f'| {name} | {rn} | {rx} ({100 * rx / max(1, rn):.0f} %) | 0 | — | ', end='')
        print(', '.join(f'{v}: {n(v, True)}/{n(v)}' for v in vals), '|')
    secs, took = (sum(r[k] for r in rows.values()) for k in ('secs', 'took')); print(f'\n{len(rows)} clips, {secs:.0f} s of sound; speed {took / secs:.2f} × real time (one thread each, four at a time)')


if __name__ == '__main__':
    main()
