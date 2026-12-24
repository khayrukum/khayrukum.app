#!/usr/bin/env python3
"""REC-18: recordings of real reciters with the mistakes marked, from sets published online, as clips for the bench's
judges (tilawa-check.mjs, khatma-check.mjs, node-check.mjs, tajweed-check.mjs), scored by tools/asr/real-score.mjs.
The sets are read from local copies and stay local: no sound and no text heard goes into Git or a public log.
  real-sets.py sobolev  <folder: metadata.jsonl and its audio>          <out dir>
  real-sets.py nurlingo <folder: data/test.jsonl, audio/test.parquet>   <out dir>
sobolev   sobolev210/quran-recitation-errors-test (MIT): short clips, a reviewer's marks on words (letters, tajweed, …).
          Kept: Hafs, reviewed, its words as many as the verse's, every marked word found.
nurlingo  nurlingo/quran-recitation-events (CC BY 4.0): passages by two readers who consented; words changed, left out or
          added, marked by reading a machine's transcript against the text — not by ear: some may be the machine's.
Rows: key («s:a» or «s:a-b»), expected (the site's words), events [{ label, mistake, words: numbers in expected }].
"""
import ast, json, os, subprocess, sys, wave

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
PAUSE = set('ۖۗۘۙۚۛۜ۝۞۩')
_suras = {}


def verse(s, a):
    if s not in _suras: _suras[s] = json.load(open(os.path.join(ROOT, f'site/data/quran/{s:03d}.json'), encoding='utf-8'))['ayat']
    return [w for w in _suras[s][a - 1].split() if not set(w) <= PAUSE]


def wav(path, out, data=None):
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-' if data else path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], input=data, capture_output=True, check=True).stdout
    with wave.open(out, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(pcm)
    return round(len(pcm) / 32000, 2)


def mushaf_words(tokens):
    """Ordinary spelling's words → the number of the mushaf's word each is in (the vocative particle is joined to its noun there); and how many."""
    at, i = [], 0
    for t in tokens:
        at.append(i); i += t not in ('يا', 'ويا')
    return at, i


def sobolev(src, out):
    n = 0
    for r in (json.loads(x) for x in open(os.path.join(src, 'metadata.jsonl'), encoding='utf-8') if x.strip()):
        if r['riwayah'] != 'Hafs' or r['reviewer_id'] == 'not reviewed': continue
        ws, exp = r['text'].replace('\ufeff', '').split(), verse(int(r['surah']), int(r['ayah']))
        er = r['errors'] if isinstance(r['errors'], dict) else ast.literal_eval(r['errors'])
        ev = [{'label': '+'.join(er[w]), 'mistake': True, 'words': [i]} for i, w in enumerate(ws) if w in er]
        if len(ws) != len(exp) or len(ev) < len(er): continue
        yield {'key': f"{int(r['surah'])}:{int(r['ayah'])}", 'case': 'real', 'k': None, 'reader': r['recording_id'][:8], 'expected': exp, 'events': ev,
               'wav': f'{n}.wav', 'secs': wav(os.path.join(src, r['file_name']), os.path.join(out, f'{n}.wav'))}; n += 1


def nurlingo(src, out):
    import pyarrow.parquet as pq
    sound = {r['case_id']: r for r in pq.read_table(os.path.join(src, 'audio/test.parquet')).to_pylist()}
    for c in (json.loads(x) for x in open(os.path.join(src, 'data/test.jsonl'), encoding='utf-8')):
        if c['case_id'] not in sound: continue
        exp, at, ids = [], {}, []
        for u in c['units']:
            if not u['ayah_id']: continue
            s, a = int(u['ayah_id'][:3]), int(u['ayah_id'][3:]); ws = verse(s, a); m, n = mushaf_words(u['reference_tokens'])
            if n != len(ws): sys.exit(f"{c['case_id']}: the words of {s}:{a} are not the site's")
            at[u['ayah_id']] = (len(exp), m, len(ws)); exp += ws; ids.append((s, a))
        ev = []
        for e in c['events']:
            r = e.get('reference') or {}; words = []
            if r.get('ayah_id') in at:
                o, m, n = at[r['ayah_id']]; p, q = r['span']
                words = sorted({o + m[j] for j in range(p, min(q, len(m)))}) or [o + (m[p] if p < len(m) else n - 1)]
            ev.append({'label': e['label'], 'mistake': e['label'].endswith('mistake'), 'words': words})
        (s, a), (_, b) = ids[0], ids[-1]; f = c['case_id'] + '.wav'
        yield {'key': f'{s}:{a}' if a == b else f'{s}:{a}-{b}', 'case': 'real', 'k': None, 'reader': sound[c['case_id']]['reciter'], 'expected': exp, 'events': ev,
               'wav': f, 'secs': wav(None, os.path.join(out, f), sound[c['case_id']]['audio']['bytes'])}


if __name__ == '__main__':
    if len(sys.argv) != 4 or sys.argv[1] not in ('sobolev', 'nurlingo'): sys.exit(__doc__)
    os.makedirs(sys.argv[3], exist_ok=True); rows = list({'sobolev': sobolev, 'nurlingo': nurlingo}[sys.argv[1]](sys.argv[2], sys.argv[3]))
    json.dump(rows, open(os.path.join(sys.argv[3], 'cases.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print(f"{len(rows)} recordings, {sum(r['secs'] for r in rows) / 60:.0f} min, {sum(e['mistake'] for r in rows for e in r['events'])} mistakes marked", file=sys.stderr)
