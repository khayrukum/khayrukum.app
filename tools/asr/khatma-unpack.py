#!/usr/bin/env python3
"""REC-18: adnanfet/khatma-model (CC BY 4.0, from NVIDIA's Arabic FastConformer) out of its own package, for onnxruntime.
The package: «KFC1», the length of a JSON header, the header, the ONNX graph, then every weight matrix in 4 bits (blocks
of `bs`, a scale per block `sb`, and `sk`, the scale of its row in 8 bits). The header carries the sha256 of the weights
once unpacked; nothing is written unless they match it.
  tools/asr/khatma-unpack.py fastconformer_ar_khatma_v1.bin <out dir>   → khatma.onnx, tezine.bin (its external weights)
"""
import hashlib, json, os, sys
import numpy as np


def unpack(b):
    n = int.from_bytes(b[4:8].tobytes(), 'little')
    if b[:4].tobytes() != b'KFC1': sys.exit('not a khatma package')
    h = json.loads(b[8:8 + n].tobytes()); at = 8 + n
    part = lambda r, t: b[at + r[0]:at + r[0] + r[1]].copy().view(t)
    out = np.zeros(h['tezine']['velicina'], np.int8)
    for m in h['matrice']:
        q = part(m['b'], np.uint8)
        v = np.stack([(q & 15).astype(np.int8) - 8, (q >> 4).astype(np.int8) - 8], -1).reshape(m['N'], m['nb'], m['bs']).astype(np.float32)
        sb, sk = part(m['sb'], '<f4').reshape(m['N'], m['nb'], 1), part(m['sk'], '<f4').reshape(m['N'], 1, 1)
        x = np.clip(np.rint(v * (sb / sk)), -128, 127).astype(np.int8).reshape(m['N'], -1)[:, :m['K']]
        out[m['izlaz']:m['izlaz'] + m['N'] * m['K']] = x.T.reshape(-1)
    if hashlib.sha256(out.tobytes()).hexdigest() != h['tezine']['sha256']: sys.exit('khatma: the unpacked weights do not match their sha256')
    return part(h['graf'], np.uint8), out


if __name__ == '__main__':
    graph, weights = unpack(np.fromfile(sys.argv[1], np.uint8)); os.makedirs(sys.argv[2], exist_ok=True)
    graph.tofile(os.path.join(sys.argv[2], 'khatma.onnx')); weights.tofile(os.path.join(sys.argv[2], 'tezine.bin'))
    print(f'khatma: {graph.size + weights.size} bytes unpacked, the weights match their sha256')
