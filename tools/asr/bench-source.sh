#!/bin/bash
# What tools/asr/bench.py measures in the asr-bench workflow, shared by its Python and JS jobs:
#   - when .github/asr-bench-clips exists (REC-14), recordings from outside. Its first line is «self» (the reciter's
#     own clips written out as such a folder, checked against the numbers of the old way) or the name of a set, whose
#     audio and clips.json are in the private bucket's members/<set>/ — and nowhere else in the bucket. Naming a
#     members' set is the owner's decision, with their consent to what a run makes public (docs/RECITATION.md).
#     An empty or malformed first line stops the run: the file's presence is the switch here as in the workflow.
#   - else .github/asr-bench-tuhfa (REC-06): the abyat of the Tuhfa;
#   - else three of al-Minshawi's parts.
#   bench-source.sh fetch   the audio from the bucket (the workflow's R2 environment); never published
#   bench-source.sh args    the arguments of bench.py for it (with «self», writes the folder first)
set -euo pipefail
CLIPS=
if [ -f .github/asr-bench-clips ]; then
  CLIPS=$(head -1 .github/asr-bench-clips | tr -d ' \r')
  if [ "$CLIPS" != self ] && ! [[ $CLIPS =~ ^[a-z0-9][a-z0-9-]{0,39}$ ]]; then
    echo ".github/asr-bench-clips: its first line is «self» or a set's name (a-z, 0-9, -), not «$CLIPS»" >&2; exit 1
  fi
fi
PARTS="--audio audio --parts m01,m05,m61 --per-part 25"
if [ -f .github/asr-bench-tuhfa ]; then PARTS="$PARTS --tuhfa audio/tuhfa"; fi
case "${1:-}" in
  fetch)
    if [ -n "$CLIPS" ] && [ "$CLIPS" != self ]; then
      aws s3 sync "s3://khayrukum-audio/members/$CLIPS/" clips-in --only-show-errors
      echo "$(find clips-in -type f | wc -l) files" >&2
    elif [ -f .github/asr-bench-tuhfa ]; then
      # the Tuhfa recitation (folder tuhfa/ or the «…tuhfa….zip»), as the trial deployment fetches it
      mkdir -p audio; aws s3 sync s3://khayrukum-audio/tuhfa audio/tuhfa --only-show-errors
      if [ ! -d audio/tuhfa/chapter ]; then
        aws s3 ls s3://khayrukum-audio/ --recursive | awk '{ $1=$2=$3=""; sub(/^ +/, ""); print }' > keys.txt
        ZIP=$(grep -i 'tuhfa.*\.zip$' keys.txt | head -1); aws s3 cp "s3://khayrukum-audio/$ZIP" t.zip --only-show-errors && unzip -q -o t.zip -d audio
      fi
      find audio/tuhfa -name '*.mp3' | wc -l >&2
    else
      for p in m01 m05 m61; do aws s3 cp "s3://khayrukum-audio/minshawi/$p.mp3" "audio/$p.mp3" --only-show-errors; done
    fi ;;
  args)
    if [ -z "$CLIPS" ]; then echo "$PARTS"; exit 0; fi
    if [ "$CLIPS" = self ] && [ ! -f clips-in/clips.json ]; then
      python3 tools/asr/bench.py $PARTS --models "" --out /dev/null --export-clips clips-in >&2
    fi
    echo "--clips clips-in --derive" ;;
  *) echo "usage: $0 fetch|args" >&2; exit 2 ;;
esac
