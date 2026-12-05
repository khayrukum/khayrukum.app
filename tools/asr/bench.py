#!/usr/bin/env python3
"""Which speech model can check a recitation (REC, owner request 2026-11-30: «تصحيح تلقائي»)?

The test material is Minshawi's own recitation, so the correct text of every clip is known, and the measured word
times (data/audio/words/) let us make mistakes in it on purpose:
  ok     the verse as recited                          → every word must come out right
  phone  the same through a phone-like channel + noise → same
  del    one word cut out                              → that word must come out missing / wrong
  sub    one word replaced by a word of another verse  → that word must come out wrong
The model only writes what it heard; core/recite-check.js (the page's own code) decides per word (score.mjs).

  bench.py --audio <dir with mNN.mp3> --parts m01,m61 --models a,b --out bench.json [--per-part 30]
"""
import argparse, json, os, random, subprocess, sys, time
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio', 'align'))
from wordalign import words_of  # noqa: E402

SR = 16000
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def phone(x, rng):
    from scipy.signal import butter, sosfilt
    sos = butter(4, [300, 3400], btype='band', fs=SR, output='sos')
    y = sosfilt(sos, x).astype(np.float32)
    rms = float(np.sqrt(np.mean(y ** 2)) + 1e-9)
    return (y + rng.normal(0, rms * 10 ** (-20 / 20), y.shape)).astype(np.float32)  # noise 20 dB below the voice


class NemoCTC:
    """A NeMo FastConformer CTC model exported to ONNX (log-mel input), e.g. «ctc:Muno459/fastconformer-quran».
    The preprocessing follows NeMo's AudioToMelSpectrogramPreprocessor with the values of the repo's config."""

    def __init__(self, repo):
        import onnxruntime as ort, yaml
        from huggingface_hub import hf_hub_download, list_repo_files
        files = list_repo_files(repo); print(repo, 'files:', files, file=sys.stderr)
        pick = lambda *names: next((f for n in names for f in files if f.endswith(n)), None)
        onnx = pick('model.onnx', 'nvidia_ctc_int8.onnx', '.onnx')
        self.sess = ort.InferenceSession(hf_hub_download(repo, onnx), providers=['CPUExecutionProvider'])
        print(repo, 'onnx', onnx, 'inputs', [(i.name, i.shape) for i in self.sess.get_inputs()], 'outputs', [(o.name, o.shape) for o in self.sess.get_outputs()], file=sys.stderr)
        cfg = {}
        c = pick('model_config.yaml', 'config.yaml')
        if c:
            cfg = yaml.safe_load(open(hf_hub_download(repo, c))).get('preprocessor', {}) or {}
        self.cfg = cfg; print(repo, 'preprocessor', cfg, file=sys.stderr)
        sp = pick('tokenizer.model', '.model')
        tok = pick('tokens.txt', 'vocab.txt')
        if sp:
            import sentencepiece as spm
            self.sp = spm.SentencePieceProcessor(model_file=hf_hub_download(repo, sp)); self.vocab = None
        else:
            self.sp = None; self.vocab = [l.rstrip('\n').split(' ')[0] for l in open(hf_hub_download(repo, tok), encoding='utf-8')]

    def features(self, x):
        import torch, torchaudio
        c = self.cfg; sr = 16000
        win = int(c.get('window_size', 0.025) * sr); hop = int(c.get('window_stride', 0.01) * sr); n_fft = c.get('n_fft') or 512
        nm = c.get('features', 80)
        t = torch.from_numpy(x).float()
        t = torch.cat([t[:1], t[1:] - 0.97 * t[:-1]])
        X = torch.stft(t, n_fft=n_fft, hop_length=hop, win_length=win, window=torch.hann_window(win, periodic=False), center=True, pad_mode='constant', return_complex=True)
        P = X.abs() ** 2
        fb = torchaudio.functional.melscale_fbanks(n_fft // 2 + 1, 0.0, sr / 2, nm, sr, norm='slaney', mel_scale='slaney')
        M = torch.log(fb.T @ P + 2 ** -24)
        n = 1 + len(x) // hop
        M = M[:, :n]
        M = (M - M.mean(1, keepdim=True)) / (M.std(1, keepdim=True) + 1e-5)
        return M.unsqueeze(0).numpy().astype(np.float32), np.array([M.shape[1]], dtype=np.int64)

    def __call__(self, x):
        feats, n = self.features(x)
        ins = self.sess.get_inputs(); feed = {ins[0].name: feats}
        if len(ins) > 1:
            feed[ins[1].name] = n
        lp = self.sess.run(None, feed)[0][0]
        ids = lp.argmax(-1); blank = lp.shape[-1] - 1; out, prev = [], -1
        for i in ids:
            if i != prev and i != blank:
                out.append(int(i))
            prev = i
        if self.sp:
            return self.sp.decode(out)
        return ''.join(self.vocab[i] for i in out).replace('\u2581', ' ').strip()


PLAIN = str.maketrans({'\u0671': '\u0627'})
def plain(w):
    import re
    return re.sub('[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]', '', w.translate(PLAIN))


class Known:
    """How likely the model finds each word of the KNOWN text, given the sound (teacher forcing: one decoder pass over
    the expected words). A word the reader left out or changed should be unlikely; a word said right, likely — whatever
    the model would have written by itself. Per word: [lowest token log-probability, mean], for the text as written
    (`diac`) and without diacritics (`plain`)."""

    def __init__(self, repo):
        import torch
        from transformers import WhisperProcessor, WhisperForConditionalGeneration
        self.torch = torch; self.p = WhisperProcessor.from_pretrained(repo); self.m = WhisperForConditionalGeneration.from_pretrained(repo).eval()
        t = self.p.tokenizer; self.t = t
        self.prefix = t.convert_tokens_to_ids(['<|startoftranscript|>', '<|ar|>', '<|transcribe|>', '<|notimestamps|>']); self.eot = t.eos_token_id

    def __call__(self, audio, words):
        torch = self.torch
        with torch.inference_mode():
            f = self.p(audio, sampling_rate=SR, return_tensors='pt').input_features
            enc = self.m.model.encoder(f)
            res = {}
            for v, ws in (('diac', words), ('plain', [plain(w) for w in words])):
                ids, spans = list(self.prefix), []
                for w in ws:
                    t = self.t.encode(' ' + w, add_special_tokens=False); spans.append((len(ids), len(ids) + len(t))); ids += t
                ids.append(self.eot)
                lg = self.m(encoder_outputs=enc, decoder_input_ids=torch.tensor([ids[:-1]])).logits[0]
                lp = torch.log_softmax(lg.float(), -1); tl = lp[torch.arange(len(ids) - 1), torch.tensor(ids[1:])].tolist()
                res[v] = [[round(min(tl[a - 1:b - 1]), 3), round(sum(tl[a - 1:b - 1]) / (b - a), 3)] for a, b in spans] + [[round(tl[-1], 3)] * 2]
        return res


def tuhfa_cases(folder, rng, nrng):
    """REC-06: the 61 abyat of «تحفة الأطفال» as recited (the recording itself is never published; only what the
    models heard is kept). Same four cases as the Quran: as recited, over a phone, a word cut out, a word replaced."""
    man = json.load(open(os.path.join(ROOT, 'site/data/audio/tuhfa.json'), encoding='utf-8'))
    text = json.load(open(os.path.join(ROOT, 'site/data/tuhfa/abyat.json'), encoding='utf-8'))['abyat']
    words = json.load(open(os.path.join(ROOT, 'site/data/audio/words/tuhfa.json'), encoding='utf-8'))['words']
    waves, pool, cases = {}, [], []
    for b, (ci, s, e) in sorted(man['segments'].items(), key=lambda x: int(x[0])):
        if ci not in waves: waves[ci] = load(os.path.join(folder, 'chapter', f'{ci + 1:02d}.mp3'))
        ws = [t for h in text[b] for t in h.split(' ') if t]; ev = words.get('b' + b)
        if not ev: continue
        pairs = [(ev[j], ev[j + 1]) for j in range(0, len(ev), 2)]
        if [w for _t, w in pairs] != list(range(1, len(ws) + 1)): continue
        pool.append(('t:' + b, ws, pairs, s, e, ci))
    donors = [(p[0], p[2], p[5]) for p in pool]
    for key, ws, pairs, start, end, ci in pool:
        W = waves[ci]; clip = lambda t0, t1, W=W: W[int(t0 * SR):int(t1 * SR)]
        full = clip(start, end); k = rng.randrange(1, len(ws) - 1); tk, tk1 = pairs[k][0], pairs[k + 1][0]
        cases.append(dict(part='tuhfa', key=key, case='ok', k=None, expected=ws, audio=full))
        cases.append(dict(part='tuhfa', key=key, case='phone', k=None, expected=ws, audio=phone(full, nrng)))
        cases.append(dict(part='tuhfa', key=key, case='del', k=k, expected=ws, audio=np.concatenate([clip(start, tk), clip(tk1, end)])))
        dk, dp, dci = rng.choice([d for d in donors if d[0] != key]); j = rng.randrange(0, len(dp) - 1); D = waves[dci]
        cases.append(dict(part='tuhfa', key=key, case='sub', k=k, expected=ws, donor=f'{dk} word {j + 1}',
                          audio=np.concatenate([clip(start, tk), D[int(dp[j][0] * SR):int(dp[j + 1][0] * SR)], clip(tk1, end)])))
    return cases


def page_cases(pid, wave, words, verses, item, sura, rng, nrng, limit):
    """Whole pages of the Madinah mushaf in this part (PLN-21): the plan checks a page recited in one go. Cases: as
    recited, over a phone, one middle word cut out (k), one middle verse left out (gap: its word indices)."""
    meta = json.load(open(os.path.join(ROOT, 'site/data/quran/meta.json'), encoding='utf-8'))
    starts = [tuple(p) for p in meta['pages']]
    page_of = {}
    for i, v in enumerate(verses):
        if ':' not in v[0]:
            continue
        s, n = map(int, v[0].split(':')); p = sum(1 for x in starts if x <= (s, n)); page_of.setdefault(p, []).append(i)
    out = []
    pages = sorted(page_of)
    rng.shuffle(pages)
    for p in pages:
        idx = page_of[p]
        keys = [verses[i][0] for i in idx]
        s0, n0 = map(int, keys[0].split(':'))
        if (s0, n0) != starts[p - 1] or p == len(starts):
            continue  # the part does not hold the page from its start
        nxt = starts[p]
        last = verses[idx[-1]]; s1, n1 = map(int, last[0].split(':'))
        if (sura(s1)['ayat'] and n1 != len(sura(s1)['ayat']) and (s1, n1 + 1) != nxt) or idx[-1] + 1 >= len(verses):
            continue  # the part ends inside the page
        if any(k not in words for k in keys):
            continue
        t0 = verses[idx[0]][2]; t1 = verses[idx[-1] + 1][1]
        if not 40 <= t1 - t0 <= 240:
            continue
        ws, spans = [], []
        for i, k in zip(idx, keys):
            s, n = map(int, k.split(':')); w = words_of(sura(s)['ayat'][n - 1]); spans.append((len(ws), len(ws) + len(w), i)); ws += w
        clip = lambda a, b: wave[int(a * SR):int(b * SR)]
        full = clip(t0, t1); key = f'page {p}'
        out.append(dict(part=pid, key=key, case='ok', k=None, expected=ws, audio=full))
        out.append(dict(part=pid, key=key, case='phone', k=None, expected=ws, audio=phone(full, nrng)))
        mid = spans[len(spans) // 2]; ev = words[verses[mid[2]][0]]; pairs = [(ev[j], ev[j + 1]) for j in range(0, len(ev), 2)]
        if len(pairs) >= 3 and [w for _t, w in pairs] == list(range(1, mid[1] - mid[0] + 1)):
            j = rng.randrange(1, len(pairs) - 1)
            out.append(dict(part=pid, key=key, case='del', k=mid[0] + j, expected=ws, audio=np.concatenate([clip(t0, pairs[j][0]), clip(pairs[j + 1][0], t1)])))
        if len(spans) >= 3:
            g = spans[len(spans) // 2]; a0 = verses[g[2]][1]; a1 = verses[g[2] + 1][1]
            out.append(dict(part=pid, key=key, case='skipv', k=None, gap=[g[0], g[1]], expected=ws, audio=np.concatenate([clip(t0, a0), clip(a1, t1)])))
        if len(out) >= 4 * limit:
            break
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--audio'); ap.add_argument('--parts'); ap.add_argument('--models'); ap.add_argument('--out')
    ap.add_argument('--per-part', type=int, default=30)
    ap.add_argument('--known', action='store_true', help='also score the known text word by word (teacher forcing): rows get `known`')
    ap.add_argument('--tuhfa', help='the Tuhfa recitation folder (chapter/NN.mp3): its abyat instead of the Quran parts (REC-06)')
    ap.add_argument('--pages', type=int, default=0, help='whole mushaf pages instead of verses (PLN-21): up to N pages per part, as recited, over a phone, a word cut, a verse left out')
    ap.add_argument('--dump', help='also write the clips as <dir>/<n>.wav and <dir>/cases.json (for tools/asr/node-check.mjs)')
    a = ap.parse_args()
    rng = random.Random(7); nrng = np.random.default_rng(7)
    man = json.load(open(os.path.join(ROOT, 'site/data/audio/minshawi.json'), encoding='utf-8'))
    suras = {}
    def sura(n):
        if n not in suras:
            suras[n] = json.load(open(os.path.join(ROOT, 'site/data/quran', f'{n:03d}.json'), encoding='utf-8'))
        return suras[n]
    cases = []
    if a.tuhfa:
        cases = tuhfa_cases(a.tuhfa, rng, nrng)
    for pid in ([] if a.tuhfa else a.parts.split(',')):
        wave = load(os.path.join(a.audio, pid + '.mp3'))
        words = json.load(open(os.path.join(ROOT, 'site/data/audio/words', pid + '.json'), encoding='utf-8'))['words']
        verses = man['segments'][pid]['verses']
        item = next(it for it in man['items'] if it['id'] == 'part:' + pid)
        pool = []  # (key, text words, [(t, w)], end)
        for i, v in enumerate(verses):
            key = v[0]
            if ':' not in key or key not in words:
                continue
            s, n = map(int, key.split(':'))
            ws = words_of(sura(s)['ayat'][n - 1]); ev = words[key]
            pairs = [(ev[j], ev[j + 1]) for j in range(0, len(ev), 2)]
            nums = [w for _t, w in pairs]
            end = verses[i + 1][1] if i + 1 < len(verses) else (item.get('end') or item['dur'])
            if 4 <= len(ws) <= 30 and nums == list(range(1, len(ws) + 1)) and end - v[2] < 28:
                pool.append((key, ws, pairs, v[2], end))
        if a.pages:
            cases += page_cases(pid, wave, words, verses, item, sura, rng, nrng, a.pages)
            continue
        rng.shuffle(pool)
        donors = [(p[0], p[2]) for p in pool]
        for key, ws, pairs, start, end in pool[:a.per_part]:
            clip = lambda t0, t1: wave[int(t0 * SR):int(t1 * SR)]
            full = clip(start, end)
            k = rng.randrange(1, len(ws) - 1)  # a middle word (0-based index): never the first or the last
            tk, tk1 = pairs[k][0], pairs[k + 1][0]
            cases.append(dict(part=pid, key=key, case='ok', k=None, expected=ws, audio=full))
            cases.append(dict(part=pid, key=key, case='phone', k=None, expected=ws, audio=phone(full, nrng)))
            cases.append(dict(part=pid, key=key, case='del', k=k, expected=ws, audio=np.concatenate([clip(start, tk), clip(tk1, end)])))
            dk, dp = rng.choice([d for d in donors if d[0] != key])
            j = rng.randrange(0, len(dp) - 1)
            cases.append(dict(part=pid, key=key, case='sub', k=k, expected=ws, donor=f'{dk} word {j + 1}',
                              audio=np.concatenate([clip(start, tk), clip(dp[j][0], dp[j + 1][0]), clip(tk1, end)])))
    print(f'{len(cases)} clips', file=sys.stderr)
    if a.dump:
        import wave as W
        os.makedirs(a.dump, exist_ok=True); meta = []
        for i, c in enumerate(cases):
            with W.open(os.path.join(a.dump, f'{i}.wav'), 'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
                w.writeframes((np.clip(c['audio'], -1, 1) * 32767).astype('<i2').tobytes())
            meta.append({k: v for k, v in c.items() if k != 'audio'} | {'wav': f'{i}.wav', 'secs': round(len(c['audio']) / SR, 2)})
        json.dump(meta, open(os.path.join(a.dump, 'cases.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    if not a.models:
        json.dump([], open(a.out, 'w')); return

    import torch
    from transformers import pipeline
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    out = []
    for name in a.models.split(','):
        t0 = time.time()
        if name.startswith('ctc:'):
            try:
                m = NemoCTC(name[4:])
            except Exception as e:  # a gated repo, a missing file: report and go on with the next model
                print(f'{name}: cannot be loaded: {type(e).__name__}: {str(e)[:200]}', file=sys.stderr); continue
            asr = lambda d, generate_kwargs=None, m=m: {'text': m(d['raw'])}
        else:
            asr = pipeline('automatic-speech-recognition', model=name, device='cpu')
        load_s = time.time() - t0
        # older fine-tunes carry the language in forced_decoder_ids and refuse the `language` argument
        gk = {'language': 'arabic', 'task': 'transcribe'}
        try:
            asr({'raw': cases[0]['audio'], 'sampling_rate': SR}, generate_kwargs=gk)
        except ValueError:
            gk = {}
        kn = Known(name) if a.known and not name.startswith('ctc:') else None
        for c in cases:
            t1 = time.time()
            r = asr({'raw': c['audio'], 'sampling_rate': SR}, generate_kwargs=gk)
            row = {'model': name, **{k: v for k, v in c.items() if k != 'audio'}, 'secs': round(len(c['audio']) / SR, 2),
                   'took': round(time.time() - t1, 2), 'heard': r['text'].strip()}
            if kn: row['known'] = kn(c['audio'], c['expected'])
            out.append(row)
        print(f'{name}: load {load_s:.1f} s, {len(cases)} clips in {time.time() - t0:.0f} s', file=sys.stderr, flush=True)
    json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
