#!/usr/bin/env python3
"""Scores bench.json rows that carry `known` (bench.py --known): a word is marked when the model finds it less likely
than a threshold. For every model, text form (diac / plain) and measure (min / mean token log-probability), the
threshold is chosen on the clips as recited: the highest that leaves at least 95 % (then 100 %) of them with no mark;
the table gives how many correct clips stay clean and how often the cut or replaced word is caught there.

    known.py bench.json
"""
import json, sys
from collections import defaultdict

rows = [r for r in json.load(open(sys.argv[1], encoding='utf-8')) if r.get('known')]
by = defaultdict(list)
for r in rows:
    for v in ('diac', 'plain'):
        for mi, m in enumerate(('min', 'mean')):
            by[(r['model'].split('/')[-1], v, m)].append((r['case'], r.get('k'), [x[mi] for x in r['known'][v][:-1]]))
print('| model | text | measure | goal | threshold | correct clips clean | phone clips clean | cut word caught | replaced word caught |')
print('|---|---|---|---|---|---|---|---|---|')
for (model, v, m), xs in sorted(by.items()):
    ok = [w for c, _k, w in xs if c == 'ok']
    for goal in (0.95, 1.0):
        lows = sorted(min(w) for w in ok)  # a clip stays clean when its lowest word is above the threshold
        th = lows[int((1 - goal) * len(lows))] - 1e-6 if goal < 1 else lows[0] - 1e-6
        clean = lambda c: sum(min(w) > th for cc, _k, w in xs if cc == c) / max(1, sum(cc == c for cc, _k, _w in xs))
        caught = lambda c: sum(w[k] <= th for cc, k, w in xs if cc == c) / max(1, sum(cc == c for cc, _k, _w in xs))
        print(f'| {model} | {v} | {m} | {int(goal * 100)} % clean | {th:.2f} | {clean("ok"):.0%} | {clean("phone"):.0%} | {caught("del"):.0%} | {caught("sub"):.0%} |')
