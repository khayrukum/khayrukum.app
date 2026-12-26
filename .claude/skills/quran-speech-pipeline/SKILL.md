---
name: "quran-speech-pipeline"
description: "Use when working on the khayrukum recitation audio and voice check: forced alignment of reciter timings, on-device Whisper recitation check, benchmarking ASR models in GitHub Actions, and choosing thresholds."
---

# Recitation audio and the voice check

Heavy compute runs in GitHub Actions on the repo (the workspace cannot reach Hugging Face or the audio store). Audio files live in Cloudflare R2 (`khayrukum-audio`), never in Git.

## Reciter timings (al-Minshawi parts)
- Source: `data/source/recitation/minshawi-timings.json` → `tools/audio/import-recitation.mjs --id minshawi` → `site/data/audio/minshawi.json` (items `part:mNN`, `segments[mNN].verses = [[key, boundary, start], …]`). Word times: `tools/audio/import-words.mjs`.
- Verse starts are placed by forced alignment (torchaudio MMS_FA with the star token, 30 s chunks with 2 s context): `tools/audio/align/realign.py` (`--apply --limit`, `--to KEY` to extend, `--print` for a PART-JSON line when artifacts fail to download — parse it from the job log). Include basmala keys (`bas*`, text of 1:1). Moved verses get `q:'fallback'`; ask the owner to check those by ear. Part names are file numbers, not mushaf juz'.

## The on-device check (REC-01…07)
- Tarteel `whisper-base-ar-quran`, Transformers.js 3.8.1 in a module worker; PCM via AudioContext + ScriptProcessor resampled to 16 kHz (MediaRecorder fails on iPhone); errors `silence` / `quiet(level)`; `compare()` in `core/recite-check.js`; grade from marks (`gradeOf`); if ≥60 % of ≥4 words are missing, show marks without a grade. Tapping a word cycles right → near → wrong → missing.
- Second opinion (`rec/known.js`): when a word is marked wrong/missing, one decoder pass over the KNOWN text (teacher forcing, prefix `<|startoftranscript|><|ar|><|transcribe|><|notimestamps|>`) gives each word's mean token log-prob; let it off as «near» at ≥ −1 (text as written, with diacritics; without them the Quran model barely helps). Audio > 30 s → no second opinion.
- The model and runtime must stay offline across deploys (`khayr-asr-v1`, `khayr-data-v1`); Settings «حمّل كل التلاوات» also fetches the model.

## Benchmarking
- `asr-bench` workflow runs on pushes to branch `asr-bench`: `.github/asr-bench-models` (comma list; one matrix job per model, two-hour limit each), `.github/asr-bench-tuhfa` (Tuhfa clips), `.github/asr-bench-js` (exported models in R2 run through the page's own Transformers.js code via `tools/asr/node-check.mjs --known`). Tables: `score.mjs`, `known.py`, `combine.mjs` (thresholds for the second opinion).
- **Trust only the JS job for decisions**: the Python pipeline gave 38 % clean on recited verses where the phone code gives 100 %. Report clean-without-false-alarm on correct and phone-quality clips, and catch rate of cut and replaced words.
- Before adopting a model check its licence (CC BY-NC = non-commercial, owner's decision), size on a phone, and run the JS job on it. Large general models (e.g. 4B Voxtral) do not fit a phone tab.
- Tuhfa recognition is not good enough yet (≈62 % clean with the second opinion); options are a soft mode without auto-grade, or fine-tuning (owner decides cost: Kaggle free or rented GPU; data from recordings with clear rights, ideally the group's own).

## After deploying
The trial workflow's smoke test plays al-Minshawi into a fake microphone on the live site and checks marks and grade; a failing smoke step means the worker or model broke — read its log before anything else.