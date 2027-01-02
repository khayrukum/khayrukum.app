"""Ordinary fully vowelled spelling → the marks of the Uthmani mushaf that the phonetizer of tajweed-v2 reads
(quran-transcript is written for the mushaf's text only). For the Tuhfa: each hemistich is one breath, and its last
vowel is held (الغفورِ → الغفوري), as poetry is recited. Nothing here changes a text of the site: the result is only
fed to the phonetizer, word for word (one word in, one word out).

Checked on the Quran itself (check_quran): its verses in ordinary spelling, converted, against the mushaf's own text.
"""
import re

FA, DA, KA, SH, SU = '\u064e', '\u064f', '\u0650', '\u0651', '\u0652'
TAN = '\u064b\u064c\u064d'
HAR = FA + DA + KA
MARKS = HAR + TAN + SH + SU
DAG, MAD, WASL, WAW, YA = '\u0670', '\u0653', '\u0671', '\u06e5', '\u06e6'
HAMZA = 'ءأإؤئ'
IZHAR = 'ءأإهعحغخ'
MERGE = 'لرمن'
CH = re.compile(f'([^{MARKS}{DAG}])([{MARKS}{DAG}]*)')


def cells(w):
    return [[c, set(m)] for c, m in CH.findall(w)]


def text(cs):
    # the order the mushaf's text is written in: shadda, then the vowel, then the rest
    out = ''
    for c, m, *tail in cs:
        out += c + (SH if SH in m else '') + ''.join(x for x in HAR + TAN if x in m) + (SU if SU in m else '') + (DAG if DAG in m else '') + ''.join(tail)
    return out


def convert(words, poem=False):
    ws = []
    for w in words:
        w = w.replace('آ', 'ء' + FA + 'ا')
        for a, b in (('هَذ', 'هَٰذ'), ('لَكِن', 'لَٰكِن'), ('ذَلِك', 'ذَٰلِك')):
            w = w.replace(a, b)
        cs = cells(w)
        # the first alif without a hamza (hamzat wasl), after at most one or two joined letters
        i = 0
        while i < min(2, len(cs) - 1) and cs[i][0] in 'وفبكلتأ' and cs[i][1] & set(HAR) and cs[i][0] != 'ا': i += 1
        for k in range(i, -1, -1):
            if cs[k][0] != 'ا' or cs[k][1] or k + 1 >= len(cs): continue
            n = cs[k + 1]
            article = n[0] == 'ل' and k + 2 < len(cs) and cs[k + 2][0] == 'ا' and n[1] & {KA, DA}
            if k == 0 or n[1] & {SU, SH} or article or (n[0] == 'ل' and not n[1]):
                cs[k][0] = WASL
                if article: del cs[k + 2]  # «الِاتحاد», «الُاولى»: the second alif is not said
            break
        ws.append(cs)

    last = len(ws) - 1
    if poem and ws:  # the last vowel of a hemistich is held; «أَحَقّْ» is a doubled letter at a stop
        c = ws[last][-1]
        if c[1] >= {SH, SU}: c[1] -= {SU}; c[1].add(DA)
        elif c[1] & set(HAR): ws[last].append([{FA: 'ا', DA: 'و', KA: 'ي'}[next(iter(c[1] & set(HAR)))], set()])

    flat = [(i, j) for i, cs in enumerate(ws) for j in range(len(cs))]
    at = lambda p: ws[flat[p][0]][flat[p][1]]
    for p, (i, j) in enumerate(flat):
        c = at(p); end = j == len(ws[i]) - 1
        q = p + 1
        # a tanween's own alif (written after it) is not the next sound
        if c[1] & set(TAN) and q < len(flat) and flat[q][0] == i and at(q)[0] in 'اى' and not at(q)[1]: q += 1
        nxt = at(q) if q < len(flat) else None
        cross = nxt is not None and flat[q][0] != i
        if nxt is not None:
            if c[0] == 'ن' and SU in c[1] and nxt[0] not in IZHAR + WASL and (cross or nxt[0] not in 'يو'):
                c[1].discard(SU)
                if nxt[0] == 'ب': c.append('\u06e2')
                elif cross and nxt[0] in MERGE: nxt[1].add(SH)
            elif c[1] & set(TAN) and nxt[0] not in IZHAR + WASL:
                c.append('\u06e2' if nxt[0] == 'ب' else '\u06ed')
                if nxt[0] in MERGE: nxt[1].add(SH)
            elif c[0] == 'م' and SU in c[1] and cross and nxt[0] in 'مب':
                c[1].discard(SU)
                if nxt[0] == 'م': nxt[1].add(SH)
        elif c[1] & set(TAN): c.append('\u06ed')
        prev = at(p - 1) if j else None
        # the pronoun ـهُ / ـهِ between two vowels is held
        if end and c[0] == 'ه' and c[1] & {DA, KA} and prev and prev[1] & set(HAR) and cross and nxt[0] != WASL and not (prev[0] == 'ل' and SH in prev[1]):
            c.append((WAW if DA in c[1] else YA) + (MAD if nxt[0] in HAMZA else ''))
        # a long vowel before a hamza, or before a doubled or still letter in the same word
        long_ = prev and not c[1] and ((c[0] in 'اى' and FA in prev[1]) or (c[0] == 'و' and DA in prev[1]) or (c[0] == 'ي' and KA in prev[1]))
        if end and prev and c[0] == 'ى' and FA in prev[1] and not c[1] and not (cross and nxt[0] == WASL): c[1].add(DAG)
        if long_ and nxt is not None and (nxt[0] in HAMZA or (not cross and nxt[1] & {SH, SU} and nxt[0] != WASL and q < len(flat) - 1)): c.append(MAD)
        # …also «…ـوا» before a word that starts with a hamza
        if long_ and c[0] == 'و' and j == len(ws[i]) - 2 and at(q)[0] == 'ا' and not at(q)[1] and q + 1 < len(flat) and at(q + 1)[0] in HAMZA: c.append(MAD)
        # the alif written after the waw of the plural is silent
        if end and c[0] == 'ا' and not c[1] and prev and prev[0] == 'و' and not prev[1] & set(HAR) and len(ws[i]) > 2:
            c.append('\u06df')
    return [text(cs) for cs in ws]


def check_quran(n=300, seed=7, show=3):
    import random
    import imam
    from quran_transcript import Aya
    rng = random.Random(seed); same = words = wrong = err = 0; shown = 0; counted = 0
    import Levenshtein
    dist = tot = 0
    for _ in range(n):
        s = rng.randrange(1, 115); x = Aya(s, 1).get(); a = rng.randrange(1, x.num_ayat_in_sura + 1); x = Aya(s, a).get()
        u, m = x.uthmani.split(' '), x.imlaey.split(' ')
        if len(u) != len(m): continue  # ordinary spelling parts the vocative particle from its noun
        counted += 1
        ref = imam.expected(u).phonemes
        try: got = imam.expected(convert(m)).phonemes
        except Exception as e:
            err += 1; print('error', s, a, type(e).__name__, str(e)[:80]); continue
        same += ref == got; dist += Levenshtein.distance(ref, got); tot += len(ref)
        if ref != got and shown < show: shown += 1; print(s, a, '\n  ', ' '.join(convert(m))[:160], '\n  ', x.uthmani[:160], '\n  ', [(ref[i:j], got[k:l]) for t, i, j, k, l in Levenshtein.opcodes(ref, got) if t != 'equal'][:8])
    print(f'verses compared {counted}, the same script {same}, errors {err}, symbols that differ {100 * dist / max(1, tot):.2f} %', flush=True)
    return 100 * dist / max(1, tot)


def check_tuhfa(engine):
    """Every hemistich of the site's Tuhfa is read: no error, no symbol the model does not know, no word without a sound."""
    import json, os
    import imam
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
    known = set(json.load(open(os.path.join(engine, 'config.json'), encoding='utf-8'))['phonemes'])
    halves = [h.split(' ') for hs in json.load(open(os.path.join(root, 'site/data/tuhfa/abyat.json'), encoding='utf-8'))['abyat'].values() for h in hs]
    bad = []
    for h in halves:
        try: r = imam.expected(convert(h, poem=True)); ok = not set(r.phonemes) - known and all(z > a for a, z in r.spans) and len(r.words) == len(h)
        except Exception: ok = False
        if not ok: bad.append(' '.join(h))
    print(f'Tuhfa: {len(halves) - len(bad)} of {len(halves)} hemistichs read', *bad, sep='\n  ', flush=True)
    return not bad


if __name__ == '__main__':  # tajweed_text.py <folder of imam.py and config.json> [verses]: the two checks (docs/RECITATION.md)
    import sys
    sys.path.insert(0, sys.argv[1]); same = check_quran(int(sys.argv[2]) if len(sys.argv) > 2 else 300)
    sys.exit(0 if check_tuhfa(sys.argv[1]) and same < 1 else 1)
