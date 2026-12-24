#!/bin/bash
# REC-18: the tables of one source («quran» or «tuhfa») for the page's Whisper, khatma and tajweed-v2 on the same clips.
#   tools/asr/tajweed-bench.sh <name of the source> [clips folder] [models of tajweed-models.sh] [whisper folder]
# Prints Markdown for the run's summary (no text heard); the rows go to rows-*.json.
set -euo pipefail
join() { node -e 'const f=require("fs");process.stdout.write(JSON.stringify(process.argv.slice(1).flatMap(x=>JSON.parse(f.readFileSync(x)))))' "$@"; }
S=$1 C=${2:-clips} M=${3:-new-models} W=${4:-models/whisper-base-ar-quran} A=tools/asr
node $A/node-check.mjs "$W" "$C" --known > rows-whisper.json
# WebAssembly on one thread each: two halves side by side
for i in 0 1; do node $A/khatma-check.mjs "$M/khatma/khatma.onnx" "$M/khatma/tezine.bin" "$M/khatma/vocab.json" "$C" --shard $i/2 > "part-k$i" & P[i]=$!; done; wait ${P[0]}; wait ${P[1]}
for i in 0 1; do node $A/tajweed-check.mjs "$M/tajweed/tajweed-v2.onnx" "$M/tajweed/config.json" "$C" --shard $i/2 > "part-t$i" & P[i]=$!; done; wait ${P[0]}; wait ${P[1]}
join part-k0 part-k1 > rows-khatma.json; rm part-k?
echo "## REC-18: $S"; echo
echo "### Words: the page's Whisper and khatma, by the page's comparison"
join rows-whisper.json rows-khatma.json > part-w; node $A/score.mjs part-w --no-examples; rm part-w
echo; echo "### tajweed-v2, by its own rule engine"
python3 $A/tajweed-judge.py part-t0 part-t1 --engine "$M/tajweed" --out rows-tajweed.json; rm part-t?
echo; echo "### Each judge as it marks, and two that must agree (Whisper with the page's second opinion)"
node $A/agree.mjs "whisper=rows-whisper.json" "khatma=rows-khatma.json" "tajweed-v2=rows-tajweed.json"
echo
