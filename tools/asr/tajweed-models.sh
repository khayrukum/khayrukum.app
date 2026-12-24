#!/bin/bash
# REC-18: the models measured beside the page's Whisper, from their publishers at a fixed version, each file checked by
# its sha256 before use. For measuring only: a model the page takes is served from our own storage (NFR-PRV-01).
#   tools/asr/tajweed-models.sh <folder>
#     tajweed/  HisnLabs/tajweed-v2, Apache-2.0 (its rule engine imam.py too), made to run in the page's onnxruntime-web
#     khatma/   adnanfet/khatma-model, CC BY 4.0 (NVIDIA FastConformer), its vocabulary from Tilawa v0.2.0 (MIT)
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1/tajweed" "$1/khatma"; cd "$1"
get() { curl -fsSL --retry 3 -o "$1" "$2"; echo "$3  $1" | sha256sum -c --quiet -; }
T=https://huggingface.co/Hisnlabs/tajweed-v2/resolve/b3b0503d32b4d9a8a0447880b4564fd3e9d69c15
K=https://huggingface.co/adnanfet/khatma-model/resolve/35999927467a7ac0198cb0706e3626c7ff3f8ead
get tajweed/model-int8.onnx $T/onnx/model-int8.onnx 79cca1a2fc7ef81e325a3071a5f26cfec69203ef2c63177549065cdc1022c373
get tajweed/imam.py $T/imam.py b6914b40296226eb7cb9e906958bbe332981e86797821775d3f813dd0730911e
get tajweed/config.json $T/config.json f1351c5753a77061eb1788b0e4e8863a6e197f0a56ace0adffd2cae6db43f369
get khatma/package.bin $K/fastconformer_ar_khatma_v1.bin 67043116646830400106be8177f69823e70a90d9b3a5d96d6bb374cab9dc9b9f
get khatma/vocab.json https://github.com/yazinsai/tilawa/releases/download/v0.2.0/vocab.json c55877f3bff8bc3aaefc160e8c2fb88cb349088d092513d40210ccfe535e671b
python3 "$HERE/tajweed-model.py" tajweed/model-int8.onnx tajweed/tajweed-v2.onnx
python3 "$HERE/khatma-unpack.py" khatma/package.bin khatma && rm khatma/package.bin
