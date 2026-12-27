#!/bin/bash
# REC-18: the tables of one source («quran», «tuhfa», or a reader of REC-24: «tuhfa-r1») for the page's Whisper, khatma and tajweed-v2 on the same clips.
#   tools/asr/tajweed-bench.sh <name of the source> [clips folder] [models of tajweed-models.sh] [whisper folder]
# REC-25: Tasmee Engine too, and Tilawa v6 on the Quran (it knows no other text).
# REC-26: last, khatma following the same clips word by word (stream-check.mjs) beside the page's Whisper piece by piece.
# Prints Markdown for the run's summary (no text heard); the rows go to rows-*.json.
set -euo pipefail
join() { node -e 'const f=require("fs");process.stdout.write(JSON.stringify(process.argv.slice(1).flatMap(x=>JSON.parse(f.readFileSync(x)))))' "$@"; }
S=$1 C=${2:-clips} M=${3:-new-models} W=${4:-models/whisper-base-ar-quran} A=tools/asr
node $A/node-check.mjs "$W" "$C" --known > rows-whisper.json
# WebAssembly on one thread each: two halves side by side
for i in 0 1; do node $A/khatma-check.mjs "$M/khatma/khatma.onnx" "$M/khatma/tezine.bin" "$M/khatma/vocab.json" "$C" --shard $i/2 > "part-k$i" & P[i]=$!; done; wait ${P[0]}; wait ${P[1]}
for i in 0 1; do node $A/tajweed-check.mjs "$M/tajweed/tajweed-v2.onnx" "$M/tajweed/config.json" "$C" --shard $i/2 > "part-t$i" & P[i]=$!; done; wait ${P[0]}; wait ${P[1]}
join part-k0 part-k1 > rows-khatma.json; rm part-k?
for i in 0 1; do python3 $A/tasmee-check.py "$M/tasmee" "$C" --shard $i/2 > "part-s$i" & P[i]=$!; done; wait ${P[0]}; wait ${P[1]}
join part-s0 part-s1 > rows-tasmee.json; rm part-s?
MORE=("tasmee=rows-tasmee.json")
if [ "$S" = quran ]; then TILAWA_TELEMETRY=0 node $A/tilawa-check.mjs "$C" --tier lite > rows-tilawa.json; MORE+=("tilawa-v6=rows-tilawa.json"); fi
echo "## REC-18: $S"; echo
# clips from outside: a word is cut or replaced only where every word could be placed, so the cases differ in number
node -e 'const n={};for(const c of JSON.parse(require("fs").readFileSync(process.argv[1])))n[c.case]=(n[c.case]||0)+1;console.log("Clips: "+Object.entries(n).map(x=>x.join(" ")).join(", ")+"\n")' "$C/cases.json"
echo "### Words: the page's Whisper and khatma, by the page's comparison"
join rows-whisper.json rows-khatma.json > part-w; node $A/score.mjs part-w --no-examples; rm part-w
echo; echo "### tajweed-v2, by its own rule engine"
python3 $A/tajweed-judge.py part-t0 part-t1 --engine "$M/tajweed" --out rows-tajweed.json; rm part-t?
echo; echo "### REC-25: Tasmee Engine, and on the Quran Tilawa v6, by their own graders"
join "${MORE[@]#*=}" > part-m; node $A/score.mjs part-m --no-examples; rm part-m
echo; echo "Tasmee: its notes on vowels, madd, ghunna and qalqala"; echo; node $A/pron-score.mjs rows-tasmee.json
echo; echo "### Each judge as it marks, and two that must agree (Whisper with the page's second opinion)"
node $A/agree.mjs "whisper=rows-whisper.json" "khatma=rows-khatma.json" "tajweed-v2=rows-tajweed.json" "${MORE[@]}"
echo
# --load: the clock of a machine as fast as this one, and of one four times slower (a guess at a phone, until one is tried)
for L in 0.1 0.4; do
  for i in 0 1; do node $A/stream-check.mjs "$M/khatma/khatma.onnx" "$M/khatma/tezine.bin" "$M/khatma/vocab.json" "$C" --load $L --shard $i/2 > "part-l$i" & P[i]=$!; done; wait ${P[0]}; wait ${P[1]}
  join part-l0 part-l1 > "rows-khatma-live-$L.json"; rm part-l?
done
node $A/node-check.mjs "$W" "$C" --live > rows-whisper-live.json
echo "### REC-26: heard while it is recited"
for L in 0.1 0.4; do echo; echo "khatma word by word, a second of sound costing $L s: from the end of a word to its mark"; echo; node $A/stream-check.mjs --delay "rows-khatma-live-$L.json"; done
echo; echo "The page's Whisper, piece by piece: the same, without the time it takes to hear a piece"; echo; node $A/stream-check.mjs --delay rows-whisper-live.json
echo; node $A/agree.mjs "khatma-live=rows-khatma-live-0.1.json" "khatma-live-slow=rows-khatma-live-0.4.json" "whisper-live=rows-whisper-live.json" "tajweed-v2=rows-tajweed.json" "whisper=rows-whisper.json"
echo
