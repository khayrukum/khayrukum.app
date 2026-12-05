#!/usr/bin/env python3
"""Word timing of a recitation part by forced alignment (STG-32, owner request 2026-11-29/30).

The verse starts and the phrase cues of a part are known (minshawi.json: segments[id].verses / .cues, made by
autoalign.py and checked by ear). What was missing is where each WORD starts inside a phrase; the site shared the
time of a phrase among its words by their length. This script measures it: the text of every phrase is known (the
site's Tanzil text), so a CTC acoustic model is asked only WHERE each word is, never WHAT was said.

    wordalign.py --id m01 --mp3 m01.mp3 --manifest site/data/audio/minshawi.json --quran site/data/quran --out m01.json
    wordalign.py --selftest          (the romaniser only; needs no model)

Model: torchaudio.pipelines.MMS_FA (Meta's multilingual forced-alignment model; romanised input). It needs
torch / torchaudio 2.5–2.8: `torchaudio.functional.forced_align` was removed in 2.9.

Output: { id, words: { "<verse key>": [time, word number, time, word number, …] }, report: {…} }  (seconds in the part
file, in the order heard: a word number can go back, when the reciter repeats words after a breath).
The report says how far the model is from what is already known, which is the only ground truth there is:
  - `cue`: a verse with several phrases is also aligned in ONE piece (as recited, repeats included), without telling
    the model where its pauses are; the distance between where it puts the first word of each later phrase and that phrase's known cue.
  - `low`: words the model was unsure of (their times are still inside the right phrase).
"""
import argparse, json, os, re, subprocess, sys, statistics

SR = 16000
MARK_ONLY = re.compile(r'^[ۖ-ۭ‌‍]+$')
FATHA, DAMMA, KASRA, SUKUN, SHADDA = 'َ', 'ُ', 'ِ', 'ْ', 'ّ'
TANWEEN = {'ً': 'an', 'ٌ': 'un', 'ٍ': 'in'}
VOWEL = {FATHA: 'a', DAMMA: 'u', KASRA: 'i'}
CONS = {
    'ء': "'", 'أ': "'", 'إ': "'", 'ؤ': "'", 'ئ': "'", 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh',
    'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': "'",
    'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 't',
}
DIACRITIC = set(VOWEL) | set(TANWEEN) | {SUKUN, SHADDA}


def words_of(text):
    """The words of a stored verse, as the site counts them (core/refs.js): split on spaces, pause marks dropped."""
    return [t for t in text.split(' ') if t and not MARK_ONLY.match(t)]


LETTER_NAMES = {'ا': 'alif', 'ل': 'laam', 'م': 'miim', 'ص': 'saad', 'ر': 'raa', 'ك': 'kaaf', 'ه': 'haa', 'ي': 'yaa', 'ع': "'ayn",
                'ط': 'taa', 'س': 'siin', 'ح': 'haa', 'ق': 'qaaf', 'ن': 'nuun'}
SILENT = '\u06DF\u06E0'  # small high rounded zero / upright zero: the letter under it is written, not said


def romanise(word):
    """Uthmani word → the Latin letters the model knows, close to how it is recited (not a transliteration standard)."""
    # the opening letters of a sura («الٓمٓ»): no vowel marks at all, recited by the names of the letters
    if not any(c in DIACRITIC or c == '\u0670' for c in word) and all(c in LETTER_NAMES or c in '\u0653\u0640' for c in word):
        return ''.join(LETTER_NAMES.get(c, '') for c in word)
    out = []       # pieces, one per sound
    kind = []      # 'c' consonant, 'v' vowel from a mark, 'l' long vowel letter, 'n' tanween
    n = len(word)
    def marks_after(i):
        j = i + 1; m = ''
        while j < n and (word[j] in DIACRITIC or word[j] in '\u0653\u0670\u0640'):
            m += word[j]; j += 1
        return m
    for i, c in enumerate(word):
        nxt = word[i + 1] if i + 1 < n else ''
        if nxt and nxt in SILENT:
            continue
        if c in CONS:
            # the lam of «ال» before a sun letter is written but not said: no mark on it and a shadda on the next letter
            if c == 'ل' and i > 0 and word[i - 1] in 'ٱا' and not marks_after(i) and i + 1 < n and SHADDA in marks_after(i + 1):
                continue
            out.append(CONS[c]); kind.append('c')
        elif c == SHADDA:
            # the mark may come before or after the vowel mark of the same letter
            k = len(out) - 1
            if k >= 0 and kind[k] in 'vn':
                k -= 1
            if k >= 0 and kind[k] == 'c':
                out.insert(k, out[k]); kind.insert(k, 'c')
        elif c in VOWEL:
            out.append(VOWEL[c]); kind.append('v')
        elif c in TANWEEN:
            out.append(TANWEEN[c]); kind.append('n')
        elif c in 'اآ' or c == '\u0670':  # alef, alef with madda, dagger alef: a long a
            if kind and kind[-1] == 'n':
                continue  # the alef that carries a tanween
            out.append('a'); kind.append('l')
        elif c == 'ٱ':  # alef wasla: said only when the recitation starts on it; the model copes with a missing vowel
            continue
        elif c == 'و' or c == '\u06E5':
            m = marks_after(i)
            if any(x in DIACRITIC for x in m): out.append('w'); kind.append('c')
            else: out.append('u'); kind.append('l')
        elif c in 'يى' or c == '\u06E6':
            m = marks_after(i)
            if kind and kind[-1] == 'n':
                continue
            if any(x in DIACRITIC for x in m): out.append('y'); kind.append('c')
            else: out.append('i' if c != 'ى' or (out and out[-1] == 'i') else 'a'); kind.append('l')
    return ''.join(out)


def phrase_spans(cues, count):
    """As core/range-logic.js phraseSpans: [(first word, last word, start time)], 1-based, covering 1…count once."""
    starts, times = [], []
    for t, w0 in cues or []:
        w = min(count, max(1, w0)) if starts else 1
        if starts and w <= starts[-1]:
            continue
        starts.append(w); times.append(t)
    if not starts:
        return None
    return [(w, (starts[k + 1] - 1 if k + 1 < len(starts) else count), times[k]) for k, w in enumerate(starts)]


def selftest():
    cases = {'بِسْمِ': 'bismi', 'ٱللَّهِ': 'llahi', 'ٱلرَّحْمَـٰنِ': 'rrahmaani', 'ٱلرَّحِيمِ': 'rrahiimi', 'ٱلْحَمْدُ': 'lhamdu',
             'ٱلْعَـٰلَمِينَ': "l'aalamiina", 'مَـٰلِكِ': 'maaliki', 'يَوْمِ': 'yawmi', 'إِيَّاكَ': "'iyyaaka", 'نَعْبُدُ': "na'budu",
             'ٱلصِّرَٰطَ': 'ssiraata', 'ٱلَّذِينَ': 'lladhiina', 'قَبْلِى': 'qablii', 'هُدًى': 'hudan', 'ءَالِهَةً': "'aalihatan", 'ذَٰلِكَ': 'dhaalika',
             'الٓمٓ': 'aliflaammiim', 'ٱتَّخَذُوا۟': 'ttakhadhuu', 'مُّعْرِضُونَ': "mmu'riduuna"}
    bad = [(w, romanise(w), want) for w, want in cases.items() if romanise(w) != want]
    for w, got, want in bad:
        print(f'romanise({w}) = {got}, expected {want}')
    assert words_of('ءَالِهَةً ۖ قُلْ') == ['ءَالِهَةً', 'قُلْ']
    assert phrase_spans([(1.0, 1), (5.0, 4)], 6) == [(1, 3, 1.0), (4, 6, 5.0)]
    print('selftest:', 'ok' if not bad else f'{len(bad)} differences')
    return 1 if bad else 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--selftest', action='store_true')
    ap.add_argument('--id'); ap.add_argument('--mp3'); ap.add_argument('--manifest'); ap.add_argument('--quran'); ap.add_argument('--out')
    a = ap.parse_args()
    if a.selftest:
        sys.exit(selftest())

    import numpy as np, torch, torchaudio
    import torchaudio.functional as F
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    man = json.load(open(a.manifest, encoding='utf-8'))
    item = next(it for it in man['items'] if it['id'] == 'part:' + a.id)
    seg = man['segments'][a.id]
    end_of_part = item.get('end') or item['dur']
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.mp3, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    wave = torch.from_numpy(np.frombuffer(raw, dtype=np.float32).copy())
    bundle = torchaudio.pipelines.MMS_FA
    model = bundle.get_model(with_star=False); model.eval()
    DICT = bundle.get_dict(star=None)

    suras = {}
    def sura(n):
        if n not in suras:
            suras[n] = json.load(open(os.path.join(a.quran, f'{n:03d}.json'), encoding='utf-8'))
        return suras[n]
    def text_of(key):
        if key.startswith('bas'):
            return sura(int(key[3:]))['basmala']
        if ':' in key:
            s, v = key.split(':'); return sura(int(s))['ayat'][int(v) - 1]
        return None  # «pre0» (the isti'adha) and extras: no text of ours

    def emission(t0, t1):
        i0, i1 = max(0, int(t0 * SR)), min(wave.numel(), int(t1 * SR))
        if i1 - i0 < SR // 5:
            return None
        with torch.inference_mode():
            em, _ = model(wave[i0:i1].unsqueeze(0))
        return em, i0 / SR, (i1 - i0) / em.size(1) / SR

    def fit(E, words):
        """The words laid on an emission: ([(start s, score)] per word, how well the whole path fits). None when impossible."""
        em, t0, ratio = E
        toks = [[DICT[ch] for ch in romanise(w) if ch in DICT] for w in words]
        flat = [t for w in toks for t in w]
        if not flat or any(not w for w in toks) or em.size(1) < len(flat) + 1:
            return None
        try:
            al, sc = F.forced_align(em, torch.tensor([flat], dtype=torch.int32), blank=0)
        except Exception as e:  # a text that does not fit the sound
            print('  forced_align failed:', e, file=sys.stderr); return None
        spans = F.merge_tokens(al[0], sc[0].exp())
        out, k = [], 0
        for w in toks:
            ss = spans[k:k + len(w)]; k += len(w)
            out.append((t0 + ss[0].start * ratio, sum(x.score * (x.end - x.start) for x in ss) / max(1, sum(x.end - x.start for x in ss))))
        return out, float(sc[0].sum())  # log-likelihood of the whole path: every frame, blanks included

    cues = {}
    for t, key, w in seg.get('cues') or []:
        cues.setdefault(key, []).append((t, w))
    verses = seg['verses']
    # Readings of the same sound are compared by the log-likelihood of their paths (same frames, so comparable). The
    # model is «peaky»: leaving a spoken word out costs only its few letter frames, so the measure is the total, not a
    # mean, and a reading with more words must gain at least GAIN per added word.
    BACK = 8
    probe = []
    events, cue_err, low, done, skipped, lead, cue_detail, repeats = {}, [], [], 0, [], [], [], []
    for vi, (key, _boundary, start, *_rest) in enumerate(verses):
        text = text_of(key)
        if text is None:
            continue
        ws = words_of(text); n = len(ws)
        nxt = verses[vi + 1][1] if vi + 1 < len(verses) else end_of_part  # the pause before the next verse
        spans = phrase_spans(cues.get(key), n) or [(1, n, start)]
        ev, said = [], []  # (time, word number) in the order heard; `said` = the (first, last) word of each phrase as recited
        for pi, (w0, w1, t) in enumerate(spans):
            last = pi + 1 == len(spans)
            t_end = nxt if last else spans[pi + 1][2]
            E = emission(max(0.0, t - 0.25), min(end_of_part, t_end + 0.1))
            base = fit(E, ws[w0 - 1:w1]) if E else None
            if base is None:
                skipped.append(f'{key} words {w0}-{w1}'); said.append((w0, w1, False)); continue
            # A reciter who stops for breath inside a verse often goes on PAST the cue's text before the pause, and after it
            # starts again a few words back. The cue marks where the second start is, so the sound of this phrase may hold
            # more words than its span (and begin before its first word). Try those readings; keep one only when it fits
            # the sound clearly better.
            best, s0, e0 = base, w0, w1

            def reach(cands, least=2):
                """cands: [(words added, fit)] in order of growing text, the first being the plain reading. How many added words
                are really in the sound. An unsaid word costs 25–90 at once; said words cost about nothing (the model is
                peaky: a word left out loses only a few frames), so the likelihood stays level and then falls off a cliff.
                Allow 15 once and 6 per word below the best so far; then drop last words that each cost more than 10; a
                single added word is not believed at the end (a cue may sit one word off); at the start it is, because the
                model has already heard the cue's word late."""
                top_k, top = 0, cands[0][1][1]; ok_k = 0
                for k, c in cands[1:]:
                    if c[1] >= top - 15 - 6 * (k - top_k):
                        ok_k = k
                    else:
                        break
                    if c[1] > top:
                        top_k, top = k, c[1]
                by = dict(cands)
                while ok_k > 0 and by[ok_k][1] - by[ok_k - 1][1] < -10:
                    ok_k -= 1
                return ok_k if ok_k >= least else 0

            if not last:
                cands = [(0, base)]
                for e in range(w1 + 1, n + 1):
                    c = fit(E, ws[w0 - 1:e])
                    if not c:
                        break
                    cands.append((e - w1, c))
                k = reach(cands)
                if k:
                    best, e0 = dict(cands)[k], w1 + k
                if len(probe) < 40:
                    probe.append([key, pi + 1, 'end', w0, w1, [round(c[1], 1) for _k, c in cands][:14], k])
            # the model hears this phrase's first word clearly later than its cue: the sound starts before that word
            if pi > 0 and best[0][0][0] - t > 0.6:
                cands = [(0, best)]
                for s_ in range(w0 - 1, max(0, w0 - 1 - BACK), -1):
                    c = fit(E, ws[s_ - 1:e0])
                    if not c:
                        break
                    cands.append((w0 - s_, c))
                k = reach(cands, least=1)
                if k:
                    best, s0 = dict(cands)[k], w0 - k
                probe.append([key, pi + 1, 'start', w0, w1, [round(c[1], 1) for _k, c in cands], k])
            if (s0, e0) != (w0, w1):
                repeats.append([key, pi + 1, w0, w1, s0, e0, round(base[1], 1), round(best[1], 1)])
            got = best[0]
            if s0 == w0:
                lead.append([key, w0, round(got[0][0] - t, 2)])
            for j, g in enumerate(got):
                tw = t if (j == 0 and s0 == w0) else g[0]  # the first word of a phrase starts at its cue: that was heard and checked
                ev.append((tw, s0 + j))
                if g[1] < 0.35:
                    low.append([key, s0 + j, round(g[1], 2)])
            said.append((s0, e0, True))
        if not ev:
            skipped.append(f'{key} (whole verse)'); continue
        ev.sort(key=lambda x: x[0])
        have = {w for _t, w in ev}
        for w in range(1, n + 1):  # a word of a failed phrase: placed between its neighbours so that nothing is missing
            if w not in have:
                before = [x for x in ev if x[1] < w]; after = [x for x in ev if x[1] > w]
                lo = before[-1][0] if before else start; hi = after[0][0] if after else nxt
                ev.append(((lo + hi) / 2, w)); ev.sort(key=lambda x: x[0])
        events[key] = [v for tw, w in ev for v in (round(tw, 2), w)]
        done += n
        # ground truth check: the verse as recited (repeats included) in one piece, the pauses not given
        if len(spans) > 1 and all(x[2] for x in said):
            E = emission(max(0.0, start - 0.25), min(end_of_part, nxt + 0.1))
            seq = [w for (s_, e_, _ok) in said for w in range(s_, e_ + 1)]
            whole = fit(E, [ws[w - 1] for w in seq]) if E else None
            if whole:
                pos = 0
                for pi, (s_, e_, _ok) in enumerate(said):
                    if pi and s_ == spans[pi][0]:
                        d = round(whole[0][pos][0] - spans[pi][2], 2)
                        cue_err.append(d); cue_detail.append([key, s_, round(spans[pi][2], 2), d])
                    pos += e_ - s_ + 1
        if vi % 10 == 0:
            print(f'  {a.id}: {key} ({vi + 1}/{len(verses)})', file=sys.stderr, flush=True)
    words = events

    ab = sorted(abs(x) for x in cue_err)
    pct = lambda p: ab[min(len(ab) - 1, int(p * len(ab)))] if ab else None
    report = {
        'words': done, 'verses': len(words), 'skipped': skipped, 'low': low[:200], 'lowCount': len(low),
        'cueDetail': [x for x in cue_detail if abs(x[3]) > 0.3], 'repeats': repeats, 'probe': probe, 'lead': {'n': len(lead), 'over0.5': [x for x in lead if abs(x[2]) > 0.5], 'median': round(statistics.median([x[2] for x in lead]), 2) if lead else None},
        'cue': {'n': len(ab), 'median': pct(0.5), 'p90': pct(0.9), 'max': ab[-1] if ab else None, 'within0.3': round(sum(1 for x in ab if x <= 0.3) / len(ab), 3) if ab else None,
                'bias': round(statistics.mean(cue_err), 3) if cue_err else None},
    }
    json.dump({'schema': 'recitation-words', 'version': '2', 'id': a.id, 'model': 'torchaudio MMS_FA', 'words': words, 'report': report}, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps({'id': a.id, **report, 'low': report['low'][:10], 'skipped': skipped[:10], 'cueDetail': report['cueDetail'][:20], 'repeats': len(repeats)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
