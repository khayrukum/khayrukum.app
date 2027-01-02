#!/usr/bin/env python3
"""REC-19: a CTC speech model in ONNX from Hugging Face on the clips written by bench.py --dump, decoded greedily,
for tools/asr/score.mjs (the same rows as tools/asr/node-check.mjs: what the model heard, how long it took).

    python3 tools/asr/ctc-check.py <hf repo id> <clips dir> > ctc.json
    python3 tools/asr/ctc-check.py <hf repo id> --inspect      # its files, the ONNX graphs' inputs and outputs

The repositories differ (raw audio in or features, the vocabulary in tokens.txt, vocab.json or a SentencePiece
model): what this script takes for each is printed to the log, and a repository it cannot read stops it with its
files listed. Run in the asr-bench workflow (onnxruntime on the runner's CPU: a guide to speed, not the phone's).
"""
import json, os, sys, time, wave
import numpy as np


def pick_onnx(d):
    fs = [os.path.join(r, f) for r, _, n in os.walk(d) for f in n if f.endswith('.onnx')]
    # the smallest graph that is a whole model (no «encoder»/«decoder» pair): int8 before fp32
    whole = [f for f in fs if not any(k in os.path.basename(f).lower() for k in ('decoder', 'joiner', 'preprocessor'))]
    return sorted(whole or fs, key=os.path.getsize)


def vocab(d):
    for r, _, n in os.walk(d):   # a list of the CTC tokens, when the repository names it so (tilawi: quran_ctc_tokens.json)
        for f in n:
            if f.endswith('tokens.json'):
                v = json.load(open(os.path.join(r, f), encoding='utf-8'))
                if isinstance(v, dict): v = v.get('tokens') or v.get('vocab') or [v[k] for k in sorted(v, key=lambda k: int(k))] if all(str(k).isdigit() for k in v) else v.get('tokens')
                if isinstance(v, list): return [t if isinstance(t, str) else str(t) for t in v], os.path.join(r, f)
    for r, _, n in os.walk(d):
        for f in n:
            p = os.path.join(r, f)
            if f in ('tokens.txt', 'vocab.txt'):
                toks = {}
                for i, line in enumerate(open(p, encoding='utf-8')):
                    parts = line.rstrip('\n').rsplit(' ', 1)
                    if len(parts) == 2 and parts[1].isdigit(): toks[int(parts[1])] = parts[0]
                    else: toks[i] = line.rstrip('\n')
                return [toks.get(i, '') for i in range(max(toks) + 1)], p
            if f == 'vocab.json':
                v = json.load(open(p, encoding='utf-8'))
                if isinstance(v, dict):   # token → id, or id → token
                    inv = {int(i): t for t, i in v.items()} if all(isinstance(i, int) for i in v.values()) else {int(k): t for k, t in v.items() if str(k).isdigit()}
                    return [inv.get(i, '') for i in range(max(inv) + 1)], p
                return v, p
    for r, _, n in os.walk(d):
        for f in n:
            if f.endswith('.model'):
                import sentencepiece as spm
                sp = spm.SentencePieceProcessor(model_file=os.path.join(r, f))
                return [sp.id_to_piece(i) for i in range(sp.get_piece_size())], os.path.join(r, f)
    return None, None


def read(p):
    with wave.open(p) as w: return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768


def main():
    from huggingface_hub import snapshot_download
    import onnxruntime as ort
    repo = sys.argv[1]; d = snapshot_download(repo)
    files = sorted(os.path.relpath(os.path.join(r, f), d) for r, _, n in os.walk(d) for f in n)
    print(f'{repo}: {len(files)} files: {", ".join(files)[:1500]}', file=sys.stderr)
    graphs = pick_onnx(d)
    for g in graphs[:4]:
        s = ort.InferenceSession(g, providers=['CPUExecutionProvider'])
        print(f'  {os.path.relpath(g, d)} ({os.path.getsize(g) / 1e6:.0f} MB): in ' + ', '.join(f'{i.name}{i.shape}:{i.type}' for i in s.get_inputs())
              + ' / out ' + ', '.join(f'{o.name}{o.shape}:{o.type}' for o in s.get_outputs()), file=sys.stderr)
    if '--inspect' in sys.argv:
        for f in ('inference.py', 'config.json'):   # how the authors run it, to write its reader next
            p = os.path.join(d, f)
            if os.path.exists(p): print(f'--- {f} ---\n' + ''.join(open(p, encoding='utf-8').readlines()[:160]), file=sys.stderr)
        return
    voc, vp = vocab(d)
    if not graphs or not voc: sys.exit(f'{repo}: no ONNX graph or vocabulary found')
    g = graphs[0]; s = ort.InferenceSession(g, providers=['CPUExecutionProvider'], sess_options=opts(ort))
    ins = s.get_inputs(); a = ins[0]
    if a.type != 'tensor(float)' or (len(a.shape) == 3 and a.shape[1] not in (1, None, 'batch')):
        sys.exit(f'{repo}: {os.path.basename(g)} takes {a.name}{a.shape}: features, not raw audio — not handled yet')
    blank = next((i for i, t in enumerate(voc) if t in ('<blk>', '<blank>', '<pad>', '[PAD]')), None)
    nout = s.get_outputs()[0].shape[-1]
    if blank is None: blank = nout - 1 if isinstance(nout, int) and nout == len(voc) + 1 else 0
    print(f'  using {os.path.relpath(g, d)}, vocabulary {os.path.relpath(vp, d)} ({len(voc)}), blank {blank}', file=sys.stderr)
    clips = sys.argv[2]; cases = json.load(open(os.path.join(clips, 'cases.json'), encoding='utf-8')); out = []
    for c in cases:
        x = read(os.path.join(clips, c['wav'])); t = time.time()
        feed = {a.name: x[None, :] if len(a.shape) == 2 else x[None, None, :]}
        for i in ins[1:]:
            feed[i.name] = np.array([len(x)], dtype=np.int64 if 'int64' in i.type else np.int32)
        lp = s.run(None, feed)[0][0]
        ids = lp.argmax(-1); text, prev = [], None
        for k in ids:
            k = int(k)
            if k != prev and k != blank and k < len(voc): text.append(voc[k])
            prev = k
        heard = ''.join(text).replace('▁', ' ').replace('|', ' ').strip()
        out.append({**c, 'model': 'ctc/' + repo.split('/')[-1], 'took': time.time() - t, 'heard': ' '.join(heard.split())})
    print(f'  {len(out)} clips; first: «{out[0]["heard"] if out else ""}»', file=sys.stderr)
    json.dump(out, sys.stdout, ensure_ascii=False)


def opts(ort):
    o = ort.SessionOptions(); o.intra_op_num_threads = 2; return o   # two cores, as a phone gives a page


if __name__ == '__main__':
    main()
