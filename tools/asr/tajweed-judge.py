#!/usr/bin/env python3
"""REC-18: what tajweed-v2 says about each word of the bench's clips (rows of tools/asr/tajweed-check.mjs).

  python3 tools/asr/tajweed-judge.py tajweed.json --engine <folder with the model's imam.py> [--out rows.json] [--by reader|origin]

The judge is the model's own rule engine (imam.py, Apache-2.0) at the thresholds of its own example, not tuned here.
Two kinds of remark are counted apart:
  clear     another letter or vowel, a sound or a word left out or added — what the page marks today (clips cut and
            replaced test these only)
  tajweed   madd, ghunna, ikhfāʾ, iqlāb, idghām, qalqala, shadda held too short. On a recitation taken as right every
            one of them is counted as a false alarm; in the Tuhfa, a poem, a reader need not keep every rule, so there
            these say how often the model speaks, not how often it is wrong.
The Quran's words are read by reference from quran-transcript's mushaf text (it carries the marks the phonetizer needs;
same words as the site's, checked per clip); the Tuhfa's go through tajweed_text.py.
"""
import argparse, collections, json, os, sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
MIN_PROB, MIN_PROB_CLEAR = 0.3, 0.7  # inference.py's own


def is_clear(note):
    return note['severity'] == 'jali' and note['rule'] != 'shadda' and not note['rule'].endswith('Rule')


def reference(row, abyat):
    """The expected script(s) of a clip → a function giving the one nearest to what was heard, or None if the text cannot be read."""
    import Levenshtein, imam
    key, exp = row['key'], row['expected']
    if key.startswith('t:'):
        from tajweed_text import convert
        n = [len([w for w in h.split(' ') if w]) for h in abyat[key.split(':')[1]]]
        if sum(n) != len(exp): return None
        a, b = exp[:n[0]], exp[n[0]:]
        # each hemistich's last vowel held or stopped on; or the two recited in one breath
        forms = [imam._join([(imam.expected(convert(a, p)), 0), (imam.expected(convert(b, q)), len(a))]) for p in (True, False) for q in (True, False)]
        forms += [imam.expected(convert(exp, p)) for p in (True, False)]
        return lambda heard: min(forms, key=lambda r: Levenshtein.distance(r.phonemes, heard))
    from quran_transcript import Aya
    s, n = map(int, key.split(':')); words = Aya(s, n).get().uthmani.split(' ')
    if len(words) != len(exp): return None
    return lambda heard: imam.recited(words, heard)


def judge(args):
    row, engine, abyat = args
    sys.path[:0] = [engine, HERE]
    import imam
    ref = reference(row, abyat)
    if ref is None or not row['heard']: return dict(row, marks=None)
    r = ref(row['heard']); marks = [{'clear': [], 'tajweed': []} for _ in row['expected']]
    for w in imam.listen(r, row['heard'], heard_probs=row['probs'], heard_times=row['times'], min_prob=MIN_PROB, min_prob_jali=MIN_PROB_CLEAR, langs=('en',)):
        for x in w['notes']: marks[w['index']]['clear' if is_clear(x) else 'tajweed'].append(x['rule'])
    return dict(row, marks=marks)


def table(rows, by=None):
    """One line per case, counted as score.mjs counts: false alarms on the other words, the changed word caught."""
    g = collections.OrderedDict()
    for r in rows:
        k = (r['case'], r.get(by) or '—') if by else (r['case'],)
        x = g.setdefault(k, collections.Counter()); x['n'] += 1; x['took'] += r['took']; x['secs'] += r['secs']
        if r['marks'] is None: x['unread'] += 1; continue
        others = [m for i, m in enumerate(r['marks']) if i != r['k']]
        c, t = sum(bool(m['clear']) for m in others), sum(bool(m['tajweed']) for m in others)
        x['words'] += len(others); x['c'] += c; x['t'] += t; x['clean_c'] += not c; x['clean'] += not c and not t
        if r['k'] is not None: x['caught'] += bool(r['marks'][r['k']]['clear'])
    pc = lambda a, b, d=0: f'{100 * a / b:.{d}f} %' if b else '—'
    out = [f'| case | {by + " | " if by else ""}clips | no false clear mistake | no false remark at all | clear mistakes per word | tajweed remarks per word | the changed word caught | speed (× real time) |',
           '|---|' + ('---|' if by else '') + '---|' * 7]
    for k, x in g.items():
        n = x['n'] - x['unread']
        out.append(f'| {" | ".join(k)} | {n}{" (+" + str(x["unread"]) + " not read)" if x["unread"] else ""} | {pc(x["clean_c"], n)} | {pc(x["clean"], n)} | {pc(x["c"], x["words"], 1)} | {pc(x["t"], x["words"], 1)} | {pc(x["caught"], n) if k[0] in ("del", "sub") else "—"} | {x["took"] / x["secs"]:.2f} |')
    return '\n'.join(out)


def rules(rows):
    """On the clips taken as right: how many words got each remark."""
    c = collections.Counter(x for r in rows if r['case'] == 'ok' and r['marks'] for m in r['marks'] for k in m for x in set(m[k]))
    return 'Remarks on the correct clips, words per rule: ' + (', '.join(f'{k} {v}' for k, v in c.most_common()) or 'none')


def selftest():
    """The counting on made-up marks: no model, no engine."""
    m = lambda s: [{'clear': ['letter'] * (c == 'c'), 'tajweed': ['ikhfa'] * (c == 't')} for c in s]
    row = lambda case, k, s: dict(case=case, k=k, marks=m(s) if s else None, took=1, secs=10)
    t = table([row('ok', None, '....'), row('ok', None, '..t.'), row('ok', None, 'c...'), row('ok', None, ''), row('del', 1, '.c..'), row('del', 1, '.t.c')]).split('\n')
    assert t[2] == '| ok | 3 (+1 not read) | 67 % | 33 % | 8.3 % | 8.3 % | — | 0.10 |', t[2]
    assert t[3] == '| del | 2 | 50 % | 50 % | 16.7 % | 0.0 % | 50 % | 0.10 |', t[3]  # a tajweed remark on a word cut out is not «caught»
    assert is_clear({'severity': 'jali', 'rule': 'letter'}) and not is_clear({'severity': 'khafi', 'rule': 'ikhfa'}) and not is_clear({'severity': 'jali', 'rule': 'NormalMaddRule'})
    print('tajweed-judge: the counting is right')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('rows', nargs='*'); ap.add_argument('--engine'); ap.add_argument('--selftest', action='store_true', help='the counting, on made-up marks (no model)'); ap.add_argument('--out'); ap.add_argument('--by')
    ap.add_argument('--jobs', type=int, default=max(1, min(4, (os.cpu_count() or 2) - 1)))
    a = ap.parse_args()
    if a.selftest: return selftest()
    abyat = json.load(open(os.path.join(ROOT, 'site/data/tuhfa/abyat.json'), encoding='utf-8'))['abyat']
    rows = [r for f in a.rows for r in json.load(open(f, encoding='utf-8'))]
    with ProcessPoolExecutor(a.jobs) as ex: rows = list(ex.map(judge, [(r, a.engine, abyat) for r in rows], chunksize=4))
    if a.out: json.dump(rows, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False)
    print(table(rows, a.by)); print(); print(rules(rows))


if __name__ == '__main__':
    main()
