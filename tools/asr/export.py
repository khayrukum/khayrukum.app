#!/usr/bin/env python3
"""Export a Whisper model to ONNX in the layout Transformers.js reads (REC): <out>/<name>/{config.json, …, onnx/*.onnx}
with fp32 and 8-bit («_quantized», dtype q8) encoder and merged decoder.
    export.py --model tarteel-ai/whisper-base-ar-quran --out models
"""
import argparse, os, shutil, subprocess, sys

ap = argparse.ArgumentParser(); ap.add_argument('--model'); ap.add_argument('--out')
a = ap.parse_args()
name = a.model.split('/')[-1]; dest = os.path.join(a.out, name); tmp = dest + '.tmp'
subprocess.run([sys.executable, '-m', 'optimum.exporters.onnx', '--model', a.model, '--task', 'automatic-speech-recognition-with-past', tmp], check=True)
os.makedirs(os.path.join(dest, 'onnx'), exist_ok=True)
for f in os.listdir(tmp):
    if f.endswith('.onnx') or f.endswith('.onnx_data'):
        shutil.move(os.path.join(tmp, f), os.path.join(dest, 'onnx', f))
    else:
        shutil.move(os.path.join(tmp, f), os.path.join(dest, f))
from onnxruntime.quantization import quantize_dynamic, QuantType
from optimum.onnx import merge_decoders
O = lambda f: os.path.join(dest, 'onnx', f)
q = lambda base: quantize_dynamic(O(base + '.onnx'), O(base + '_quantized.onnx'), weight_type=QuantType.QUInt8, per_channel=False, reduce_range=False)
import onnx
from onnx import helper, TensorProto


def drop_cache_position(path):
    """Transformers.js (3.x) does not feed the decoders' cache_position input, which newer exports have. It is
    arange(past length, past length + new tokens): compute it inside the graph and drop the input."""
    m = onnx.load(path); g = m.graph
    inp = next((i for i in g.input if i.name == 'cache_position'), None)
    print(os.path.basename(path), 'inputs:', [i.name for i in g.input][:4], '…', flush=True)
    if inp is None:
        return
    past = next((i.name for i in g.input if i.name.startswith('past_key_values.') and i.name.endswith('decoder.key')), None)
    c = lambda name, v: helper.make_node('Constant', [], [name], value=helper.make_tensor(name + '_v', TensorProto.INT64, [], [v]))
    nodes = [c('cp_one', 1), c('cp_ax1', 1), c('cp_ax2', 2),
             helper.make_node('Shape', ['input_ids'], ['cp_ids_shape']),
             helper.make_node('Gather', ['cp_ids_shape', 'cp_ax1'], ['cp_new'], axis=0)]
    if past:
        nodes += [helper.make_node('Shape', [past], ['cp_past_shape']), helper.make_node('Gather', ['cp_past_shape', 'cp_ax2'], ['cp_start'], axis=0)]
    else:
        nodes += [c('cp_start', 0)]
    nodes += [helper.make_node('Add', ['cp_start', 'cp_new'], ['cp_end']),
              helper.make_node('Range', ['cp_start', 'cp_end', 'cp_one'], ['cache_position'])]
    g.input.remove(inp)
    for n in reversed(nodes):
        g.node.insert(0, n)
    onnx.checker.check_model(m)
    onnx.save(m, path)
    print(os.path.basename(path), ': cache_position computed inside', flush=True)


for f in ('decoder_model.onnx', 'decoder_with_past_model.onnx'):
    drop_cache_position(O(f))
q('encoder_model')
# the merged decoder keeps its two branches inside If nodes, which quantize_dynamic does not enter: quantize the two
# decoders, then merge the quantized ones
q('decoder_model'); q('decoder_with_past_model')
merge_decoders(O('decoder_model_quantized.onnx'), O('decoder_with_past_model_quantized.onnx'), save_path=O('decoder_model_merged_quantized.onnx'), strict=False)
for f in sorted(os.listdir(os.path.join(dest, 'onnx'))):
    print(f, os.path.getsize(os.path.join(dest, 'onnx', f)) // 1024, 'KB')
# only what the page needs
for f in os.listdir(os.path.join(dest, 'onnx')):
    if f not in ('encoder_model_quantized.onnx', 'decoder_model_merged_quantized.onnx'):
        os.remove(os.path.join(dest, 'onnx', f))
shutil.rmtree(tmp, ignore_errors=True)
