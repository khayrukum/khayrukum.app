#!/bin/bash
# REC-18: the models measured beside the page's Whisper, from their publishers at a fixed version, each file checked by
# its sha256 before use. For measuring only: a model the page takes is served from our own storage (NFR-PRV-01).
#   tools/asr/tajweed-models.sh <folder>
#     tajweed/  HisnLabs/tajweed-v2, Apache-2.0 (its rule engine imam.py too), made to run in the page's onnxruntime-web
#     khatma/   adnanfet/khatma-model, CC BY 4.0 (NVIDIA FastConformer), its vocabulary from Tilawa v0.2.0 (MIT)
#     tasmee/   Golden-Quran/tasmee-engine 0.7.0 (REC-25), code Unlicense, model CC BY-SA 4.0, and its two text tools
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1/tajweed" "$1/khatma" "$1/tasmee/tools"; cd "$1"
get() { curl -fsSL --retry 3 -o "$1" "$2"; echo "$3  $1" | sha256sum -c --quiet -; }
T=https://huggingface.co/Hisnlabs/tajweed-v2/resolve/b3b0503d32b4d9a8a0447880b4564fd3e9d69c15
K=https://huggingface.co/adnanfet/khatma-model/resolve/35999927467a7ac0198cb0706e3626c7ff3f8ead
E=https://raw.githubusercontent.com/Golden-Quran/tasmee-engine/73bef5c39bb9459e1b02c45ad60d2daa8b087899
get tajweed/model-int8.onnx $T/onnx/model-int8.onnx 79cca1a2fc7ef81e325a3071a5f26cfec69203ef2c63177549065cdc1022c373
get tajweed/imam.py $T/imam.py b6914b40296226eb7cb9e906958bbe332981e86797821775d3f813dd0730911e
get tajweed/config.json $T/config.json f1351c5753a77061eb1788b0e4e8863a6e197f0a56ace0adffd2cae6db43f369
get khatma/package.bin $K/fastconformer_ar_khatma_v1.bin 67043116646830400106be8177f69823e70a90d9b3a5d96d6bb374cab9dc9b9f
get khatma/vocab.json https://github.com/yazinsai/tilawa/releases/download/v0.2.0/vocab.json c55877f3bff8bc3aaefc160e8c2fb88cb349088d092513d40210ccfe535e671b
get tasmee/package.whl https://files.pythonhosted.org/packages/08/60/1e29187248ff5b18ac3b893cc30b2b66f3c17aaf8382e3c100b70a6fc402/tasmee-0.7.0-cp39-abi3-manylinux2014_x86_64.manylinux_2_17_x86_64.manylinux_2_28_x86_64.whl 99ec0e618905c8604b723dca96ad4b711ea3dc870c63a01aa3ef9b19ba8dcb8e
get tasmee/tools/quran_phonemizer.py $E/tools/quran_phonemizer.py 2235b401a89162477d66ef40c09c3a5da9bdf5143bb09981c9e6b0225dbefbf0
get tasmee/tools/build_tables.py $E/tools/build_tables.py d94fe68f46ee2ec6f1977692e5bc3c321839ffbfd163635de8a86c58af59bb8e
python3 -m zipfile -e tasmee/package.whl tasmee && rm tasmee/package.whl
python3 "$HERE/tajweed-model.py" tajweed/model-int8.onnx tajweed/tajweed-v2.onnx
python3 "$HERE/khatma-unpack.py" khatma/package.bin khatma && rm khatma/package.bin
