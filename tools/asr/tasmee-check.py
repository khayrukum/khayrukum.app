#!/usr/bin/env python3
"""REC-25: Tasmee Engine (Golden Quran; code Unlicense, model CC BY-SA 4.0) on the clips of bench.py --dump.

  python3 tools/asr/tasmee-check.py <folder> <clips> [--shard i/n] > rows.json
  python3 tools/asr/tasmee-check.py <folder> --check      the tables: the Quran's as published, the Tuhfa's whole
  python3 tools/asr/tasmee-check.py --selftest            what does not need the engine
<folder> is tasmee/ of tools/asr/tajweed-models.sh: the published Python package (its authors: the same C engine and
verdicts as the WebAssembly build a page would use) and its two text tools.

Its own grader marks the words, following the clip as a microphone would give it. A word it calls wrong, or never
reached, is a mark (`marks`); a wrong vowel, madd, ghunna or qalqala is a note beside them (`pron`, pron-score.mjs).
It grades against a table of sounds. The Quran's comes with it. For the Tuhfa the same tools make one from the site's
text (tajweed_text.py gives them the mushaf's spelling), in the forms a bayt may be recited in, as tajweed-judge.py does;
the form nearest to what was heard is the one graded. `took` is the grading alone.
"""
import argparse, json, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
MARK = {'correct': 'right', 'harakat': 'right', 'wrong': 'wrong', 'pending': 'missing', 'current': 'missing'}
# the last vowel of each hemistich held or stopped on; or the two recited in one breath
FORMS = [(p, q) for p in (True, False) for q in (True, False)] + [True, False]
FIRST = 2  # form f of bayt n is «sura» FIRST + f, «aya» n of the table given to the engine


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        old, row = row, [i]
        for j, y in enumerate(b, 1): row.append(min(old[j] + 1, row[-1] + 1, old[j - 1] + (x != y)))
    return row[-1]


def result(words, n):
    """Its words → marks and notes; not graded when it counts the words of the verse otherwise (four verses, its README)."""
    if len(words) != n: return dict(marks=None, pron=[], unheard=True)
    return dict(marks=[MARK[w.status] for w in words], pron=[dict(i=w.index, cls=w.reason) for w in words if w.status == 'harakat'])


def span(words):
    """Words in the mushaf's spelling, one breath → (sounds, where each word ends): as main() of its build_tables.py."""
    import build_tables as bt
    from quran_phonemizer import encode, phonemize
    p = bt.convert(encode(phonemize(' '.join(words)))); skel, at = bt.phon_skeleton(p)
    skels = [bt.word_skeleton(w) for w in words]; land, _ = bt.align(''.join(skels), skel); cuts, pos = [], 0
    for r in skels:
        pos += len(r); last = cuts[-1] if cuts else 0
        if not pos: cuts.append(last); continue
        z = land[pos - 1] + 1
        cuts.append(max(last, at[z] if z < len(at) else len(p)))
    cuts[-1] = len(p)
    return p, cuts


def tuhfa_table():
    from tajweed_text import convert
    abyat = json.load(open(os.path.join(ROOT, 'site/data/tuhfa/abyat.json'), encoding='utf-8'))['abyat']; out = {}
    for n, halves in abyat.items():
        a, b = ([w for w in h.split(' ') if w] for h in halves)
        for f, form in enumerate(FORMS):
            if isinstance(form, tuple):
                (p, c), (q, d) = span(convert(a, form[0])), span(convert(b, form[1])); p, c = p + q, c + [len(p) + x for x in d]
            else: p, c = span(convert(a + b, form))
            out[f'{FIRST + f}:{n}'] = dict(p=p, cuts=c)
    return out, abyat


def use(folder):
    sys.path[:0] = [folder, os.path.join(folder, 'tools'), HERE]
    import tasmee
    return tasmee


def check(folder):
    import random
    use(folder)
    import build_tables as bt
    from quran_phonemizer import load
    text = load(os.path.join(ROOT, 'data/source/quran-uthmani.txt')); own = json.load(open(os.path.join(folder, 'tasmee/data/word_spans.json'), encoding='utf-8'))
    some = random.Random(5).sample(sorted(text), 300); got = {(s, a): span(bt.words(s, a, text[s, a])) for s, a in some}
    bad = [f'{s}:{a}' for (s, a), (p, c) in got.items() if own[f'{s}:{a}'] != dict(p=p, cuts=c)]
    assert not bad, f'not the published table: {bad}'
    table, abyat = tuhfa_table()
    empty = [k for k, v in table.items() if len(v['cuts']) != len(' '.join(abyat[k.split(':')[1]]).split()) or any(z <= a for a, z in zip([0] + v['cuts'], v['cuts']))]
    assert not empty, f'a word without a sound: {empty}'
    print(f'tasmee: 300 verses as in its published table; {len(abyat)} abyat of the Tuhfa in {len(FORMS)} forms, no word without a sound')


def selftest():
    from types import SimpleNamespace as W
    ws = [W(index=i, status=s, reason=r) for i, (s, r) in enumerate([('correct', None), ('harakat', 'madd'), ('wrong', None), ('current', None), ('pending', None)])]
    assert result(ws, 5) == dict(marks=['right', 'right', 'wrong', 'missing', 'missing'], pron=[dict(i=1, cls='madd')]), 'a vowel or a madd is a note, not a word mistaken'
    assert result(ws, 6) == dict(marks=None, pron=[], unheard=True), 'another count of words: not graded, not clean'
    assert (distance('', 'ab'), distance('abc', 'axc'), distance('abc', 'bc')) == (2, 1, 1)
    print('tasmee-check: selftest ok')


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('folder', nargs='?'); ap.add_argument('clips', nargs='?'); ap.add_argument('--shard', default='0/1')
    ap.add_argument('--check', action='store_true'); ap.add_argument('--selftest', action='store_true'); a = ap.parse_args()
    if a.selftest: return selftest()
    folder = os.path.abspath(a.folder)
    if a.check: return check(folder)
    tasmee = use(folder); model = tasmee.Model(); i, n = map(int, a.shard.split('/'))
    cases = json.load(open(os.path.join(a.clips, 'cases.json'), encoding='utf-8')); table = None
    if any(c['key'].startswith('t:') for c in cases):  # one set of clips is the Quran's or the Tuhfa's, never both
        assert all(c['key'].startswith('t:') for c in cases); table, _ = tuhfa_table()
        raw = json.dumps(table, ensure_ascii=False).encode(); tasmee._table_handle = tasmee._lib.tsm_table_parse(raw, len(raw))
        assert tasmee._table_handle, 'the engine did not read the table'
    out = []
    for c in cases[i::n]:
        wav = os.path.join(a.clips, c['wav']); s, v = c['key'].split(':'); v = int(v)
        if table:
            heard = ''.join(tasmee.transcribe(wav, model)); s = min(range(FIRST, FIRST + len(FORMS)), key=lambda f: distance(table[f'{f}:{v}']['p'], heard))
        t = time.time(); words = tasmee.check(wav, int(s), v, v, model=model)[0].words
        out.append(dict(c, model='tasmee', heard='', took=time.time() - t, **result(words, len(c['expected']))))
    json.dump(out, sys.stdout, ensure_ascii=False)


if __name__ == '__main__':
    main()
