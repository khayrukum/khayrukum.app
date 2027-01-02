#!/usr/bin/env python3
"""REC-18: HisnLabs/tajweed-v2 for the page's own runtime. Its 8-bit file uses ConvInteger, which the onnxruntime-web of
Transformers.js 3.8.1 (1.22-dev) does not have. Its two convolutions become ordinary float Conv with the same weights
(dequantized): 23 → 26 MB; everything else is unchanged. The two files are then compared on the same input.
  tools/asr/tajweed-model.py model-int8.onnx model-page.onnx"""
import sys
import numpy as np, onnx
from onnx import helper, numpy_helper as nh
m = onnx.load(sys.argv[1]); g = m.graph
init = {i.name: i for i in g.initializer}
prod = {o: n for n in g.node for o in n.output}
use = {}
for n in g.node:
    for i in n.input: use.setdefault(i, []).append(n)
drop, new = [], []
for n in [n for n in g.node if n.op_type == 'ConvInteger']:
    dq = prod[n.input[0]]; assert dq.op_type == 'DynamicQuantizeLinear'
    w = nh.to_array(init[n.input[1]]).astype(np.int32)
    zp = nh.to_array(init[n.input[3]]).astype(np.int32) if len(n.input) > 3 and n.input[3] else np.int32(0)
    cast, = use[n.output[0]]; assert cast.op_type == 'Cast'
    mul, = use[cast.output[0]]; assert mul.op_type == 'Mul'
    sc = next(i for i in mul.input if i != cast.output[0]); sm = prod[sc]; assert sm.op_type == 'Mul'  # x_scale * w_scale
    ws = next(i for i in sm.input if i in init); ws = nh.to_array(init[ws])
    f = ((w - (zp.reshape(-1, 1, 1) if zp.ndim and zp.size > 1 else zp)) * (ws.reshape(-1, 1, 1) if ws.size > 1 else ws)).astype(np.float32)
    name = n.name + '_w'; g.initializer.append(nh.from_array(f, name))
    at = {a.name: helper.get_attribute_value(a) for a in n.attribute}
    c = helper.make_node('Conv', [dq.input[0], name], [mul.output[0]], name=n.name + '_float', **at)
    i = list(g.node).index(n); g.node.remove(n); g.node.insert(i, c)
    for d in (cast, mul, sm): g.node.remove(d)
    if not any(o in x.input for x in g.node for o in dq.output): g.node.remove(dq)
    print(n.name, w.shape, at)
used = {i for n in g.node for i in n.input}
for i in [i for i in g.initializer if i.name not in used]: g.initializer.remove(i)
onnx.checker.check_model(m); onnx.save(m, sys.argv[2])
import os, onnxruntime as ort
a, b = (ort.InferenceSession(p, providers=['CPUExecutionProvider']) for p in sys.argv[1:3])
x = {'mel': np.random.default_rng(1).normal(0, .5, (1, 80, 800)).astype(np.float32), 'riwaya': np.array([0])}
A, B = a.run(None, x)[0], b.run(None, x)[0]
assert (A.argmax(-1) == B.argmax(-1)).mean() > .99
print('size', os.path.getsize(sys.argv[2]), 'largest difference on noise', float(abs(np.exp(A) - np.exp(B)).max()), 'same best symbols', float((A.argmax(-1) == B.argmax(-1)).mean()))
