#!/usr/bin/env python3
"""REC-19: HisnLabs/tajweed-v2 (Apache-2.0; 23 MB int8 ONNX on whisper-base-ar-quran) on the Quran clips of bench.py
--dump, through the authors' own code (inference.py `hear`, imam.py `recited` / `listen`): it writes what it heard
in the Quran phonetic script and judges every word of the verse — `ok`, or not, with tajweed notes. A word not ok is
marked «wrong» for tools/asr/score.mjs (the changed word caught, false alarms on correct recitation); its notes go to
`pron` for tools/asr/pron-score.mjs. Only one-verse Quran clips (key «s:a»); Hafs.

    python3 tools/asr/tajweed-check.py HisnLabs/tajweed-v2 <clips dir> > tajweed.json

The repository's code runs on the CI runner only (no secrets in that step), never here.
"""
import json, os, sys, time, wave
import numpy as np


def main():
    from huggingface_hub import snapshot_download
    repo, clips = sys.argv[1], sys.argv[2]
    d = snapshot_download(repo); sys.path.insert(0, d)
    import inference, imam
    from quran_transcript import Aya
    cases = json.load(open(os.path.join(clips, 'cases.json'), encoding='utf-8')); out = []; odd = 0
    for c in cases:
        key = c.get('key') or ''
        if not (key.count(':') == 1 and all(p.isdigit() for p in key.split(':'))): continue
        s, a = map(int, key.split(':'))
        with wave.open(os.path.join(clips, c['wav'])) as f:
            x = np.frombuffer(f.readframes(f.getnframes()), '<i2').astype(np.float32) / 32768
        t = time.time()
        heard, probs, times = inference.hear(x, 'hafs')
        words = Aya(s, a).get().uthmani.split(' ')
        ref = imam.recited(words, heard, riwaya='hafs')
        judged = list(imam.listen(ref, heard, heard_probs=probs, min_prob=0.3, min_prob_jali=0.7, langs=('en',), heard_times=times))
        took = time.time() - t
        if len(judged) != len(c['expected']):   # its words are not ours: no marks, said in the log
            odd += 1; continue
        marks = ['right' if w['ok'] else 'wrong' for w in judged]
        pron = [{'i': i, 'cls': (n.get('rule') or n.get('kind') or n['msg']['en'])[:40]} for i, w in enumerate(judged) for n in w['notes']]
        out.append({**c, 'model': 'tajweed/' + repo.split('/')[-1], 'took': took, 'heard': '', 'marks': marks, 'pron': pron})
    print(f'{repo}: {len(out)} clips judged, {odd} left out (its words differ from the verse\'s)', file=sys.stderr)
    json.dump(out, sys.stdout, ensure_ascii=False)


if __name__ == '__main__':
    main()
