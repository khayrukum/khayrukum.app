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
