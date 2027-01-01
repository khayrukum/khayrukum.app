# Recitation by voice: exams, «السرد», the memorisation map and the plan

Owner request 2026-11-30 / 2026-12-01: «الاختبار كله ممكن يكون أوتوماتد، وعايزين نزود فيتشر للتسميع أو السرد عموماً
لمتابعة الحفظ للمصحف كله والتحفة، ونغير خطة الحفظ عشان تبقى تفاعلية أكتر». His decisions (2026-12-01):

| Question | Decision |
|---|---|
| How the app follows a long recitation | **Live**: the text stays hidden and appears word by word as it is recited; a wrong or skipped word, or a long stop, is marked at once |
| How the app knows what is memorised | **From the recitations themselves**: every page / bayt recited is recorded with its result; a map of the 604 pages and the 61 abyat shows متقن / يحتاج إلى مراجعة / لم يُسمَّع |
| What changes in the plan | the daily **wird is chosen by the app** (new + weakest, spaced review); **repetitions count only when recited**; it covers **the whole mushaf and the Tuhfa**; the **Friday session** uses the app as the checker (or helps the partner mark mistakes) |

## Principles

- The speech model runs **on the phone** (no audio leaves it; works offline once downloaded). It is downloaded once,
  when the reader first chooses to recite, never before (the precache stays small).
- The model never decides alone what is right: it hears; the page compares with the **expected text from Tanzil**
  and marks each word right / close / wrong / missing. The reader can always correct a grade.
- A recitation check must not wrong a correct reader. The model is chosen by measurement, not by its card:
  `tools/asr/bench.py` (workflow `asr-bench`) makes test clips from Minshawi's recitation, where the text is known
  and the measured word times allow mistakes on purpose (a word cut out, a word replaced, a phone-like channel).
- Rule 5 holds: the Tuhfa recitation is never published before the written permission; reciting the Tuhfa by voice
  needs no recitation audio at all.

## Stages

1. **Model** — measure candidates (Whisper fine-tunes by Tarteel; FastConformer CTC models fine-tuned on Quran),
   pick the one with the fewest false alarms on correct recitation that still catches a skipped or changed word,
   and that a phone can run. A CTC model is preferred for live following: it scores the expected words directly.
2. **Exams by voice** — «سمّع الإجابة» on every question whose answer is recited text; the grade is set from the
   word marks and can be changed.
3. **«السرد»** — choose a range (page, rub', juz', surah; chapters or abyat of the Tuhfa), recite with the text
   hidden; live marks; a summary of mistakes; the result is recorded per page / bayt.
4. **«خريطة الحفظ»** — 604 pages and 61 abyat coloured from the recorded results (with their age).
5. **The plan** — daily wird from the map (new pages, then the weakest and the longest unrecited), repetitions
   counted from recitations, the Friday session with the app as checker.

Each stage is tried on the trial address first (DEP-11), then reviewed with the owner.

## Status

- 2026-12-02 — stage 1, round 1: Tarteel Whisper base chosen for the exams (REC-02). FastConformer CTC models for live following: the Quran fine-tune (Muno459/fastconformer-quran, no-profit licence) is gated — it needs the owner's Hugging Face account to accept its licence; NVIDIA's Arabic base could not be loaded yet.
- 2026-12-02 — stage 2 built (REC-01…05), on the trial address once the model export is in R2.
- 2026-12-02 — REC-06 measured (asr-bench with `.github/asr-bench-tuhfa`, the reference reciter's recitation, 61 abyat × 4 cases): correct abyat without a false alarm — Tarteel base 38 % (14.2 % of words wrongly flagged), Whisper base 21 % (20.1 %), Whisper small 62 % (7.2 %); a cut or replaced word is caught 93–97 % by all. None is good enough to grade the Tuhfa: on the Quran the chosen model wrongs no correct verse. Held until a model fit for recited poetry, or another way (scoring the known text directly), is found.
- 2026-12-10 — REC-14 (handover task 3): the bench measures the group's own recordings (below). REC-15 (task 4): forced alignment of the known text as the judge.
- 2026-12-11 — REC-15, first run on the Tuhfa (61 abyat, JS job, [run 48709471552](https://github.com/khayrukum/khayrukum.app/actions/runs/48709471552); thresholds chosen on half the abyat, numbers from the other half; the same reader on both sides). Correct abyat with no false alarm / over a phone / cut word caught / replaced word caught: the page as it runs (second opinion at −1, the whole set) 43 % / 26 % / 93 % / 93 %; model text **and** alignment (gop ≥ −0.75) 67 % / 67 % / 93 % / 60 %; alignment alone 37 % / 47 % / 93 % / 40 %. The handover's «≈62 %» was the second opinion at −3 (62 % / 46 % / 90 % / 90 % here). A signal to build on, not something to ship: the replaced word is missed more, the acceptance target is far, MMS_FA does not fit a phone, and the cautions below hold. Next: the same run with the letter-only values `gopl` / `gopmin` and the page's second opinion as the base («page and alignment»).
- 2026-12-12 — REC-15 again on `894a2cb` (owner's run, PR #15): the page with the alignment 87 % / 90 % / 90 % / 80 % against the page alone 37 % / 33 % / 93 % / 90 % — thresholds chosen after run 1 on about 30 abyat, to be confirmed on a fresh set. Merged into `v1`.
- 2026-12-12 — stage 1, round 2 (owner: word-by-word checking of the Quran with a small CTC model, aligned on the known verse): the candidates surveyed, below. Not yet measured.
- 2026-12-13 — Tilawa v3 `lite` tried locally (`@tilawa/core` 2.4.0 in Node, onnxruntime-node 1.31.1, network blocked, telemetry off, the model's sha256 checked; a laptop CPU), on five verses of al-Minshawi (2:2–2:6) and the bench's cases made from them (`--clips --derive`): correct 5/5 and phone 5/5 with no warning, cut word caught 4/5 (2:2: `omitted_word` on the next word), replaced word caught 5/5 (as `wrong_word` or `omitted_word`). Its word list is ours word for word on these verses. It follows the reciter while a word is said (a word is reached a median 0.8 s before its end); a mistake is first suspected 0.7–2.6 s after the changed word starts and confirmed 1.6–6.4 s after (confirmation waits for the next word); 0.07–0.08 × real time on one thread. **Provisional, n = 5, and al-Minshawi is most likely in its training data** (an EveryAyah set): the pipeline works, the numbers say nothing yet. A fair measurement needs a reciter it has not heard.
- 2026-12-13 — REC-17: the «0 % clean heard piece by piece» of the Tuhfa runs was a counting error of `combine.mjs` (clips with no word marked had no second opinion and were left out), not a fault of `rec/live.js`: in run 48709471552 the plain comparison gave 31 % / 16 % heard piece by piece and 31 % / 16 % heard whole, with the same texts. Checked locally on the five verses with the page's model (exported by `tools/asr/export.py`): each clip is heard as one piece, the same text as whole; at very low recording levels (loudest block ≈ 0.01) `live.js` drops part of the voice as silence (its level floor 0.008) — not the cause here, a thing to watch on quiet phones.
- 2026-12-22/23 — REC-19, asr-bench runs 51139087252, 51143174307 and the third on d1b3885 (job `engines`; al-Minshawi m01, m05, m61, 62 verses × ok/phone/del/sub; the Tuhfa, 61 abyat; whole clips; speed on the runner's two cores). **The page's model** (whisper-base, with its second opinion): the Quran 100 % / 100 % clean, cut 97 %, replaced 97 %; the Tuhfa 31 % / 16 % clean, 95 % / 93 % caught. **Tilawa v3** (`lite`, `full`, minConfidence 0.6 or 0.4 alike): the Quran 100 % / 100 % clean, cut 65–66 %, replaced 50–53 %, locked on the verse after ≈ 0.9 s, 0.04–0.06 × real time; most changed words it left unmarked drew no report at all (spliced audio may read as recitation to it — to check on real mistakes). Its «Pronunciation Mode» put notes on 21 % of al-Minshawi's correct verses (3 % of words: ghunna, tafkheem, qalqalah). **tilawi-fastconformer-quran** (CC BY 4.0, 88 MB, greedy CTC, 0.03 × real time): the Quran 92 % / 98 % clean, cut 92 %, replaced 84 %; **the Tuhfa 74 % / 44 % clean, cut 97 %, replaced 92 %** — the best on the Tuhfa so far (whisper-base 31 % / 16 %). **HisnLabs/tajweed-v2** (Apache-2.0, 23 MB int8; its authors' `hear` + `imam.listen`, a word not «ok» as a mark): the Quran 87 % / 77 % clean, cut 95 %, replaced 89 %, 0.02 × real time; notes on correct recitation 2.2 % of words (mostly «letter», then shadda, idgham with ghunna). Next: tilawi heard as it streams (CTC frames give word times) and in the page (onnxruntime-web ≥ 1.24 for ConvInteger); recordings with real tajweed and memorization mistakes to measure catching.

## Small CTC models for word-by-word checking (survey, 2026-12-12)

The owner's limits: a licence that allows any use (CC BY-NC and the like only by the owner's decision), about
100 MB or less after 8-bit compression, faster than the recitation on one or two cores, run in the page. What the
model cards and the Hugging Face API say on 2026-12-12; nothing below is measured by us yet. Their accuracy figures are
the authors' own, on different test sets, and cannot be compared with one another or with ours.

| Model | Kind, size | Licence | Download (8-bit) | In the page | Notes |
|---|---|---|---|---|---|
| [**Tilawa v3**](https://github.com/yazinsai/tilawa) ([model card](https://github.com/yazinsai/tilawa/blob/main/docs/model-card.md)) `full` / `lite` | **streaming** Zipformer2, phonemes every 40 ms, several heads (speech / silence, word boundary, confidence) | weights CC BY 4.0 (credit «Tilawa (tilawa.dev)» and its sources), engine `@tilawa/core` MIT | **68 MB / 25 MB** | the engine itself (TypeScript, no dependencies; onnxruntime-web ≥ 1.19 beside it): it follows a **declared passage** word by word and emits `wrong_word`, `omitted_word`, `added_word`, `skipped_passage` as they happen | what the owner's task describes. Their held-out figures: 98.3 % of warnings real, 0 on 225 clean clips, 81–83 % of mistakes caught, word starts 68–70 ms after the real start (median). Training sources listed per model, non-commercial and Quran-Lab sources excluded; some older sources carry no licence tag (their note). **For us:** `telemetry: false` (it reports usage counts to tilawa.dev by default — NFR-PRV-01); the model, its 8.5 MB Quran reference (`ref-v3`, phonemized from Tanzil) and the runtime self-hosted from R2, never from tilawa.dev; Hafs only, adults, no hadr; the Quran only (not the Tuhfa) |
| [`TheGreatQuran/QuranKarim-SpeechToText-onnxModel`](https://huggingface.co/TheGreatQuran/QuranKarim-SpeechToText-onnxModel) | FastConformer CTC, ≈115 M | CC BY 4.0 | 87 MB (int4 + int8) | ONNX Runtime directly | fine-tuned from `mohammed/fastconformer-quran-ar` on EveryAyah; offline (whole clip) |
| [`muhdur/tilawi-fastconformer-quran`](https://huggingface.co/muhdur/tilawi-fastconformer-quran) | FastConformer CTC, ≈115 M | CC BY 4.0 (attribution) | 88 MB (int4 MatMul, int8 conv) | ONNX Runtime directly: raw 16 kHz audio in (preprocessing inside the graph), log-probabilities out over 1,025 SentencePiece tokens | NVIDIA's Arabic model fine-tuned on Quran recitation; used on phones by the Tilawi app; verse found for 599 of 600 EveryAyah verses (card). ONNX Runtime Web runs int4 MatMul slowly (Khatma's note): may need an int8 repack |
| [`adnanfet/khatma-model`](https://huggingface.co/adnanfet/khatma-model) | the same graph, repacked | CC BY 4.0 | 89 MB | built for ONNX Runtime Web in a worker; needs ONNX Runtime Web ≥ 1.24.2 (ConvInteger) | its own package format, unpacked before the session: the format has to be read from Khatma's code |
| [`Abdou/quran-asr-small`](https://huggingface.co/Abdou/quran-asr-small) | Conformer CTC, 33 M | MIT — but trained partly on [`IqraEval/Iqra_train`](https://huggingface.co/datasets/IqraEval/Iqra_train) (CC BY-NC 4.0 on Hugging Face; 21 h of 1,532 h): **owner's decision** | 36 MB | ONNX Runtime directly; input 80-dim Kaldi fbank (the bundle has a Kaldi fbank: Transformers.js's speaker feature extractor) | bare Uthmani letters, 31 tokens with a word separator — what a word-by-word match needs; 4.49 % WER on the Quran-Lab benchmark, 10.45 % on its phone clips (card); offline model (whole clip), live by re-reading the last seconds |
| [`Abdou/quran-asr-tiny`](https://huggingface.co/Abdou/quran-asr-tiny) | Conformer CTC, 16 M | as above | 19 MB | as above | 6.94 % WER (card); the smallest and fastest |
| [`jodijhouranda/ayata-quran-ctc-v2`](https://huggingface.co/jodijhouranda/ayata-quran-ctc-v2) | wav2vec2-base CTC, ≈95 M | Apache 2.0 (base [`HamzaSidhu786/wav2vec2-base-word-by-word-quran-asr`](https://huggingface.co/HamzaSidhu786/wav2vec2-base-word-by-word-quran-asr) Apache 2.0) | 95 MB | **Transformers.js as it is** (wav2vec2 CTC pipeline) after an export into its layout | training data not stated (neither card): where the audio came from is unknown; no measured accuracy on a public set |
| [`nvidia/stt_ar_fastconformer_hybrid_large_pcd_v1.0`](https://huggingface.co/nvidia/stt_ar_fastconformer_hybrid_large_pcd_v1.0) | FastConformer hybrid, ≈115 M | CC BY 4.0 | ≈90–120 MB after our own export | ONNX Runtime directly | the base of the first two; trained with EveryAyah; general Arabic too |
| [`mohammed/fastconformer-quran-ar`](https://huggingface.co/mohammed/fastconformer-quran-ar) | FastConformer, **cache-aware streaming**, ≈115 M | CC BY 4.0 | needs our export | ONNX Runtime directly | streaming: words as they are said with no re-reading — the lowest delay of the list, if it exports and fits |

Not kept: [`facebook/mms-*`](https://huggingface.co/facebook/mms-1b-all) (CC BY-NC, 300 M–1 B);
[`Muno459/fastconformer-quran`](https://huggingface.co/Muno459/fastconformer-quran) and
[`Quran-Lab/zipformer_p-arabic-v3`](https://huggingface.co/Quran-Lab/zipformer_p-arabic-v3) (No-Profit Licence, gated;
the second is streaming, 73 MB int8 — worth the owner's look, as the app is free); [`mostafanewir70/quran-recitation-ctc-onnx`](https://huggingface.co/mostafanewir70/quran-recitation-ctc-onnx)
(Apache on a CC BY-NC base, 241 MB); [`mrmuminov/quran-fastconformer-ctc-ar`](https://huggingface.co/mrmuminov/quran-fastconformer-ctc-ar)
(CC BY 4.0, but its int8 file is 174 MB); `tifa613/itqan-muaalem-mini-onnx` (AGPL, phonemes, 133 MB); the wav2vec2-large
and w2v-BERT models (300 M and more).

**Proposed for the measurement (stage 1, round 2, task 2 of the owner's list):** **Tilawa v3** `lite` and `full` (a
streaming model with its own word-by-word checker, licence CC BY 4.0; measured through `@tilawa/core` in Node on our
clips, its mistakes mapped onto our word indices for the four numbers, its `position` events against our word times
for the delay); `tilawi-fastconformer-quran` (licence clear, made for phones, raw audio in; aligned on the known
verse as in REC-15); and `quran-asr-small` (the smallest CTC model, measured, but used only if the owner accepts its
training data) — `ayata-quran-ctc-v2` (Transformers.js as it is) and `mohammed/fastconformer-quran-ar` (streaming, if
its export works) as fallbacks. Each is measured in the JS
job on the four cases, its delay per word (ms from the end of a word to its mark) and its speed on one and two threads.

## Tajweed, a lighter word model, and real mistakes (REC-18, 2026-12-22/23)

**The bench** (job `tajweed`, `.github/asr-bench-tajweed`; [run 51395047293](https://github.com/khayrukum/khayrukum.app/actions/runs/51395047293), 2026-12-23):
al-Minshawi's 62 verses and the 61 abyat, the same clips as REC-19; khatma and tajweed-v2 in the page's own onnxruntime-web
(1.22-dev, WebAssembly, one thread). «A + B»: a word is marked only when both mark it; tajweed-v2 counts with its clear
mistakes only (letter, vowel, a sound or word left out or added), at its authors' thresholds; nothing was tuned here.

| the Tuhfa | correct, no false mark | over a phone | cut word caught | replaced word caught | words wrongly marked, all clips |
|---|---|---|---|---|---|
| whisper-base, comparison alone | 31 % | 16 % | 95 % | 95 % | 20.2 % |
| khatma (= tilawi) | 72 % | 46 % | 98 % | 93 % | 8.1 % |
| tajweed-v2 | 20 % | 8 % | 93 % | 92 % | 20.2 % |
| whisper-base + khatma | 84 % | 66 % | 93 % | 90 % | 4.7 % |
| **khatma + tajweed-v2** | **93 %** | **69 %** | **92 %** | **87 %** | **2.8 %** |

| the Quran | correct, no false mark | over a phone | cut word caught | replaced word caught | words wrongly marked, all clips |
|---|---|---|---|---|---|
| whisper-base, comparison alone | 100 % | 98 % | 97 % | 95 % | 0.7 % |
| khatma (= tilawi) | 94 % | 100 % | 92 % | 84 % | 1.1 % |
| tajweed-v2 | 89 % | 77 % | 97 % | 85 % | 3.0 % |
| whisper-base + khatma | 100 % | 100 % | 90 % | 82 % | 0.2 % |
| khatma + tajweed-v2 | 100 % | 100 % | 89 % | 71 % | 0.2 % |

- **For the Tuhfa, khatma + tajweed-v2 is the best so far that could fit a phone** (the page today, with its second opinion:
  43 % / 26 % / 93 % / 93 %, REC-15). The two err on different words. It costs both downloads, 89 + 26 MB, a little over the
  100 MB asked for, and about 0.17 × real time on one thread of the runner; tajweed-v2's judge would have to be written in JS.
- **For the Quran the page's model stays ahead**: requiring two to agree loses replaced words.
- **Tajweed remarks on the Tuhfa are not usable yet**: of the correct reference recitation, 26 % of the words get one (ikhfāʾ,
  ghunna, idghām first), none of the 61 abyat is without. A poem is not held to every rule, and its rules here come from a
  converted text. On al-Minshawi's correct verses it is 0.6 % of the words.
- Cautions: one reciter each; cut and replaced words are made, not real mistakes (real ones below); the pair was picked
  from this table, one voice only (two more below, REC-24); the `whisper` rows of the run's last table are without the second opinion (a
  fault of `agree.mjs`, fixed after the run), and are named so here.

On a laptop, same runtime:

- **HisnLabs/tajweed-v2** (Apache-2.0). Its 8-bit file does not load in the page's runtime (no `ConvInteger` before
  1.24); with its two convolutions in float (`tajweed-model.py`, 23 → 26 MB) it does. About 0.1 × real time on the
  laptop; not tried on a phone. Its judge (`imam.py`) is Python: a page would need it, and the phonetizer behind it, in JS.
- **The Tuhfa's text**: the phonetizer reads the mushaf's spelling only. `tajweed_text.py` turns ordinary spelling into
  it: all 122 hemistichs are read; on 280 Quran verses in ordinary spelling, 0.4 % of the symbols differ from the
  mushaf's own.
- **adnanfet/khatma-model** (CC BY 4.0, 89 MB to download, 133 MB in memory once unpacked): it loads in the page's
  runtime as it is, though its card asks for 1.24.2. About 0.15 × real time. **It is tilawi**: both were made from the
  same file (`fastconformer_full_mixed.onnx`, sha256 `4767182c…`, which is tilawi's own file and Tilawa v0.2.0's); khatma
  stores its 4-bit matrices in 8 bits. So the REC-19 numbers of tilawi stand for it, and tilawi has a form that runs in
  the page's present runtime.

**Other reciters (REC-24, 2026-12-25; [run 51697570327](https://github.com/khayrukum/khayrukum.app/actions/runs/51697570327)).** The
Tuhfa by two more people, from public recordings, for measuring only: the job fetches them from their source, checks each file, cuts
them by bayt and drops them. Nothing of them is in Git, R2 or the site.

| reader | source | licence as stated there | the recording |
|---|---|---|---|
| `r1` | [an archive.org item](https://archive.org/details/mohamadelhoofy) | Public Domain Mark 1.0, set by the uploader: a label, not a licence | 9 files, 12.5 s a bayt |
| `r2` | [an archive.org item](https://archive.org/details/tuhfatul_athfal) | none stated | a file per bayt, 9.0 s a bayt |

Both say the chapters' titles, which are left out; `r2` reads bayt 59 last. 61 abyat clear and over a phone; a word cut or replaced in
61 abyat of the reference recitation, 53 of `r1` and 42 of `r2` (those whose every word could be placed). Whisper with the page's
second opinion. In each cell: correct with no false mark / the same over a phone / cut word caught / replaced word caught.

| judge | the reference recitation | `r1` | `r2` |
|---|---|---|---|
| whisper-base, as the page | 43 % / 26 % / 93 % / 93 % | 15 % / 2 % / 96 % / 98 % | 70 % / 46 % / 93 % / 93 % |
| khatma | 72 % / 46 % / 98 % / 93 % | 33 % / 7 % / 96 % / 94 % | 75 % / 62 % / 90 % / 90 % |
| tajweed-v2 | 20 % / 8 % / 93 % / 92 % | 3 % / 2 % / 77 % / 74 % | 57 % / 36 % / 98 % / 86 % |
| **khatma + tajweed-v2** | **93 % / 69 % / 92 % / 87 %** | **62 % / 33 % / 74 % / 70 %** | **95 % / 90 % / 88 % / 79 %** |
| whisper-base + khatma | 87 % / 74 % / 92 % / 89 % | 62 % / 13 % / 92 % / 92 % | 97 % / 92 % / 88 % / 86 % |
| whisper-base + tajweed-v2 | 75 % / 64 % / 89 % / 85 % | 38 % / 26 % / 75 % / 74 % | 92 % / 80 % / 93 % / 81 % |

- **The voice decides more than the pair does.** On `r2` khatma + tajweed-v2 is as good as on the reference recitation, and better over a
  phone; on `r1` over a third of the correct abyat get a false mark, and two thirds over a phone. It cannot be promised to every
  reader yet.
- **Why `r1` is hard is not known.** Not the pace: played 1.4 times faster (as fast as `r2`; tried on a laptop) the pair gives 59 % and
  38 %. Each of the three models marks it more, so it is not one model's weakness.
- **whisper-base + khatma comes close, with a model the page already has** and no judge to write in JS: over the three voices it catches
  as many cut words or more, and more of the replaced ones. Clear, it is behind on the reference recitation (87 % against 93 %); over a phone it is a
  little ahead on two voices and well behind on `r1` (13 % against 33 %).
- The same run repeated the Quran parts of the reference recitation with the second opinion: the page's Whisper 100 % / 100 % / 92 % / 97 %, with khatma
  100 % / 100 % / 85 % / 82 %. On the Quran the page's model alone stays ahead.
- The words were checked with the models, and by ear where both models of the pair marked the same word for both readers (`t:19`, word 4:
  read as in our text, so the fault is the models'). Cautions: two readers, the phone is simulated, cut and replaced words are made, and the
  readers' cut words are only in the abyat that could be aligned.

**Tasmee Engine and Tilawa v6 (REC-25, 2026-12-26; asked on PR #18).** Read first, then measured:

| | Tasmee Engine 0.7.0 | Tilawa v6 (`@tilawa/core` 3.0.0) |
|---|---|---|
| source | [Golden-Quran/tasmee-engine](https://github.com/Golden-Quran/tasmee-engine) | [yazinsai/tilawa](https://github.com/yazinsai/tilawa) |
| licence | code Unlicense; model CC BY-SA 4.0 (credit it; a changed model is shared alike) | MIT, with credits |
| download | 24.6 MB model, 1.7 MB table, 0.1 MB engine | 25.7 + 13.7 MB models, 2.3 MB reference, onnxruntime-web beside them |
| in a page | its own C engine as WebAssembly, no onnxruntime; not on npm, built with Emscripten | onnxruntime-web 1.19 or later |
| checks | words; vowels, a madd not said, some ghunna and qalqala | words; vowels, letters and tajweed when asked |
| the Tuhfa | with a table of our own making | not in its reference |

- **«Tilawa v5» is not a new release**: it is the word verifier inside `@tilawa/core` 2.5, measured above; the sizes 25 and 68 MB are v3's. v6
  replaced both on 2026-12-24. Its authors report that it catches fewer of real learners' mistakes than 2.5 (42 of 70 against 58) and warns less on long clean recitation.
- Tasmee is published for more than Android; its authors say every build gives the same verdicts. Measured here through its Python package, not in a page.

The clips of REC-24 and the Quran parts of the reference recitation ([run 52006436342](https://github.com/khayrukum/khayrukum.app/actions/runs/52006436342)). In each cell, as above: correct with no false mark /
over a phone / cut word caught / replaced word caught:

| judge, the Tuhfa | the reference recitation | `r1` | `r2` |
|---|---|---|---|
| Tasmee | 2 % / 0 % / 95 % / 98 % | 0 % / 0 % / 98 % / 100 % | 3 % / 2 % / 100 % / 98 % |
| Tasmee + khatma | 79 % / 56 % / 93 % / 93 % | 43 % / 11 % / 96 % / 94 % | 90 % / 75 % / 90 % / 88 % |
| Tasmee + tajweed-v2 | 36 % / 16 % / 90 % / 92 % | 13 % / 5 % / 75 % / 74 % | 69 % / 46 % / 98 % / 86 % |
| Tasmee + whisper-base | 52 % / 39 % / 92 % / 93 % | 21 % / 5 % / 94 % / 98 % | 84 % / 59 % / 93 % / 93 % |
| whisper-base + khatma, the same run | 87 % / 75 % / 92 % / 90 % | 62 % / 13 % / 92 % / 92 % | 97 % / 92 % / 88 % / 88 % |
| khatma + tajweed-v2 (as above) | 93 % / 69 % / 92 % / 87 % | 62 % / 33 % / 74 % / 70 % | 95 % / 90 % / 88 % / 79 % |

| judge, the Quran | alone | with khatma | with whisper-base |
|---|---|---|---|
| Tasmee | 97 % / 90 % / 87 % / 89 % | 100 % / 100 % / 82 % / 77 % | 100 % / 100 % / 85 % / 85 % |
| Tilawa v6 | 100 % / 100 % / 82 % / 55 % | 100 % / 100 % / 77 % / 50 % | 100 % / 100 % / 79 % / 53 % |
| whisper-base, as the page | 100 % / 100 % / 92 % / 97 % | 100 % / 100 % / 85 % / 82 % | — |

- **Tasmee does not follow the Tuhfa.** Of the words of the correct abyat it marks 44 % for the reference recitation, 60 % for `r1` and 32 % for
  `r2`, so nearly every bayt has a false mark, and the high «caught» says little: it marks too much. Its model was trained on Quran recitation
  only, and it writes other sounds than those recited. The table is not the cause: the same code gives its published table, sound for sound, on 300 verses.
- **Beside khatma it leaves fewer correct abyat clean than tajweed-v2 does**, on the three voices and over a phone, though it lets fewer changed
  words through, above all on `r1`. So Tasmee does not join the two pairs to be compared on the trial page:
  khatma + tajweed-v2, ahead when clear on the reference recitation and over a phone on `r1`, and whisper-base + khatma, ahead on `r2`
  and over a phone on the reference recitation.
- **On the Quran neither is ahead of the page's Whisper.** Tilawa v6 gives no false mark in 248 clips, but misses nearly half of the replaced words
  (v3 caught 65–66 % of the cut and 50–53 % of the replaced). Tasmee catches more, but over a phone only 90 % of the correct verses stay
  without a false mark.
- **Fast**: on the runner Tasmee takes 0.03–0.04 × real time and Tilawa v6 0.05–0.06 (in Python and Node, not in a page).
- In the bench a replaced word could be the same word again, which nobody can catch. It had not happened in any clip measured before, and no longer can (`donor.py`).
- Cautions: the reference recitation may be in the training data of both (they name large public collections); cut and replaced words are made, and the phone simulated.

**Which rows vary.** The same clips give Whisper a few points more or less from one machine to the next: whisper-base + khatma on `r1` 62 % / 13 %,
57 % / 16 %, 66 % / 18 % and 62 % / 13 % in four runs. Tilawa v6 moves by a point or two. khatma and tajweed-v2 came out the same in every run and on
the laptop, as long as the runtime is the page's (onnxruntime-web 1.22): on 1.31.1 khatma alone gives 36 % / 10 % on `r1` instead of 33 % / 7 %. A first
run of REC-25 (51994798184) had that newer version by mistake, so its khatma and tajweed-v2 rows are not used; the job now stops if the
version is not the page's. A difference of a few points between two Whisper rows is not a finding.

**khatma word by word (REC-26, 2026-12-27; [run 52163677821](https://github.com/khayrukum/khayrukum.app/actions/runs/52163677821)).** The
page hears a recitation in pieces of at least 8 seconds, so the marks of a whole verse appear together, after a pause. khatma was asked
instead about every second, about the last 5 to 8 seconds. From the end of a word to its mark, half of the words / nine in ten, in seconds:

| correct recitation | khatma, 0.1 s of work per second of sound | khatma, 0.4 s (a machine four times slower) | the page's Whisper: the wait for its piece alone |
|---|---|---|---|
| the Quran, clear (settings chosen on five of its verses) | 1.1 / 2.2 | 3.5 / 6.6 | 5.4 / 13.0 |
| the Quran, over a phone | 1.3 / 2.2 | 3.7 / 6.4 | 5.3 / 13.0 |
| the Tuhfa, reference recitation, clear | 1.1 / 2.3 | 3.1 / 5.8 | 5.2 / 8.9 |
| the same, over a phone | 1.7 / 4.9 | 4.5 / 8.0 | 5.2 / 8.9 |
| `r1`, clear (counted again) | 1.5 / 4.3 | 4.7 / 12.3 | 5.6 / 10.5 |
| `r1`, over a phone (counted again) | 3.3 / 6.8 | 8.8 / 14.3 | 5.6 / 10.5 |
| `r2`, clear (settings chosen on a quarter of it) | 1.2 / 2.0 | 3.1 / 5.3 | 4.5 / 7.7 |
| `r2`, over a phone | 1.4 / 3.4 | 3.5 / 6.2 | 4.5 / 7.7 |

**A fault in the bench's clock, found and corrected on 2027-01-01 (TST-160):** the last pass of a clip was counted as if it began before the one before it was done. The marks
do not change. Only `r1` was counted again; the other rows are still those of the run, and at the slow setting they are too short: on `r1` by up to 2 s for half of the
words and 2.6 s for nine in ten. At 0.1 the difference is 0.4 s at most.

Whisper then needs time to hear the piece, not counted here: about 2 s on a laptop in Node on several cores, but about 7 s in a browser on one core, as the page
runs it, and 4 to 5 s more where the second opinion is asked. A mistake is marked later than a right word: 3 to 5 s
after it (6 to 8 s at the slow setting by the old clock; on `r1`, counted again, 10.2 s for a cut word and 9.6 s for a replaced one); these are medians: nine in ten of the words cut from
the Quran take up to 13.5 s at the slow setting, by the old clock.

**What these delays leave out:** the last word of every clip is not timed; each clip is one verse or bayt, and its end settles the marks still waiting, so
no continuous page was measured (REC-29 joins abyat, and the delays are longer); only mistakes that did get a mark are timed; the time to take in the
sound and to draw the mark is not counted.

The marks, correct with no false mark / over a phone / cut word caught / replaced word caught:

| judge | the Quran | the Tuhfa, reference | `r1` | `r2` |
|---|---|---|---|---|
| khatma word by word | 98 % / 100 % / 84 % / 90 % | 72 % / 56 % / 97 % / 92 % | 44 % / 13 % / 94 % / 92 % | 84 % / 75 % / 88 % / 90 % |
| the same at the slow setting | 100 % / 98 % / 85 % / 90 % | 79 % / 56 % / 98 % / 92 % | 43 % / 13 % / 96 % / 96 % | 87 % / 70 % / 88 % / 90 % |
| khatma on the whole clip (above) | 94 % / 100 % / 92 % / 84 % | 72 % / 46 % / 98 % / 93 % | 33 % / 7 % / 96 % / 94 % | 75 % / 62 % / 90 % / 90 % |
| the page's Whisper, piece by piece | 100 % / 100 % / 92 % / 97 % | 43 % / 25 % / 95 % / 93 % | 18 % / 2 % / 96 % / 98 % | 69 % / 43 % / 93 % / 90 % |
| khatma word by word + tajweed-v2 on the whole clip | 100 % / 100 % / 81 % / 77 % | 92 % / 77 % / 90 % / 85 % | 69 % / 38 % / 72 % / 72 % | 97 % / 92 % / 86 % / 76 % |

- **On the Tuhfa word by word is no worse than hearing the whole clip, and better over a phone**: fewer false marks, about as many mistakes
  caught. A word gets several chances to be heard right, which is part of the reason. It makes fewer false marks
  there than the page's Whisper, but that is not yet good enough: on `r1` it still marks 56 % of the correct abyat, and 87 % over a phone. It is faster at the runner's speed
  only: at the slow setting `r1` over a phone waits longer than with Whisper (8.8 / 14.3 s against 5.6 / 10.5 s), though Whisper's figure has no computing time in it.
- **On the Quran the page's Whisper still catches more** (92 % and 97 % against 84 % and 90 %): khatma knows the text and sometimes writes a word
  that was cut out. The rule of two passes lowers this; it does not end it.
- **Alone it still marks too many correct abyat** (28 % on the reference recitation). As a pair it would show its marks at once and have tajweed-v2 confirm
  them at the end of the bayt; the phone page (REC-29) shows such a word as waiting until then.
- **It keeps a machine busy**: each second of recitation is heard five to six times at 0.1 and three times at 0.4, where passes come less often. Counted again on the laptop:
  46–56 % of the time at 0.1 (`r1`, `r2`) and 90–93 % at 0.4 (`r1`); measured there, a pass costs 0.10–0.15 s per second of sound. `--delay` prints both.
- Cautions: for the speed on a real phone see REC-29 below; the settings were chosen on five Quran verses and 16 abyat of `r2`; the ends of words come from
  the word times or forced alignment, with the pause after a word counted in it.

**A fault found on the way, in the way the page calls Whisper.** On one clip of 228 (`r1`, bayt 52 with a word cut out, on a laptop; not on the runner) Whisper
repeated the same words until it passed the 448 places of its decoder, and the call failed. The page made the same call without a limit
(`rec/worker.js`; the exported model's `max_length` is 1024), so by its code a reader would have got an error instead of the marks of that recitation. It has not
been seen on the page itself. With `max_new_tokens: 440` the same clip is heard to its end, but what is heard is mostly
the repeated words: judged, they gave 4 false mistakes in 9 words, against 3 in 9 on the same reader's correct recitation of that bayt. So the page has the limit since
2026-12-30, and a piece stopped by it counts as not heard (REC-27).

**On a real phone (REC-29, 2027-01-01).** A Samsung Galaxy A36 (SM-A366B, 8 cores, about 8 GB, Android 17), Chrome 159.0.8154.112, on its cable and so on USB power.
The page (`tools/asr/phone.mjs`) runs the same runtime as the site's and, for Whisper, the site's own `rec/worker.js`. It plays seven abyat of `r1` one after another at the speed
they were said (90 s, three words cut out or replaced) and notes when each mark is drawn. In seconds, half / nine in ten / the slowest:

| what marks | cores | khatma's work per second of sound | a word said right → its mark | the end of a bayt → its last mark | a changed word → its mark | memory of the page's process, at the most |
|---|---|---|---|---|---|---|
| khatma alone | 1 | 0.27 | 22.0 / 34.8 / 38.9 | 25.8 / 38.9 / 38.9 | 24.7 / 35.7 / 35.7 | 534 MB |
| khatma alone | 2 | 0.14 | 7.4 / 21.8 / 27.1 | 12.1 / 19.6 / 19.6 | 5.7 / 15.4 / 15.4 | 503 MB |
| khatma alone, three runs | 4 | 0.08 | 2.9 / 9.5 / 11.4, 1.9 / 5.4 / 10.2, 4.0 / 11.6 / 16.9 | 4.4, 5.1, 8.4 / 12.4 / 12.4 | 4.7, 3.8, 4.6 / 4.9–5.4 | 503–510 MB |
| khatma + tajweed-v2 | 1 | 0.27 | 11.5 / 26.8 / 33.3 | 19.5 / 38.3 / 38.3 | 24.5 / 41.6 / 41.6 | 692 MB |
| khatma + tajweed-v2, two runs | 4 | 0.09 | 2.8 / 13.3 / 18.7, 3.4 / 8.3 / 14.2 | 7.4 / 15.0, 8.6 / 12.9 | 17.3 / 18.4, 16.3 / 17.8 | 672–675 MB |
| the same, the slow run | 4 | 0.23 | 9.2 / 24.2 / 31.4 | 16.9 / 36.2 / 36.2 | 25.3 / 39.5 / 39.5 | 1,485 MB |
| whisper-base + khatma | 1 | 0.28 | 35.0 / 52.0 / 71.7 | 56.2 / 93.6 / 93.6 | 45.8 / 82.6 / 82.6 | 1,041 MB |
| whisper-base + khatma | 4 | 0.22 | 46.2 / 59.2 / 60.9 | 50.9 / 62.8 / 62.8 | 52.2 / 62.7 / 62.7 | 1,115 MB |

Starting, apart from copying the files: khatma 3.5–4.4 s, tajweed-v2 0.6 s, Whisper 1.0 s (4.3 s on 4 cores). The files: 133 MB unpacked (89 MB packed), 26 MB, 118 MB.
With tajweed-v2, khatma's doubts wait for it; its judge is Python and not in the page, so every doubt counts as confirmed and **the judge's time is missing from that
pair: its row is about speed, not about which marks are right.**

- **khatma keeps up with a reciter only on 4 cores.** On one core it is asked about a long stretch, takes as long as the recitation itself, and the marks fall 20 to 40 s behind.
  The site uses one core today (REC-16). Here 2 and 4 cores ran without hanging; that does not explain the hang on the trial site (REC-16).
- **khatma + tajweed-v2 is the pair that can be live**: on 4 cores right words are marked about as soon as with khatma alone, and tajweed-v2 takes 2 s for a bayt (3 s on one core).
- **whisper-base + khatma cannot**, on this phone: a piece takes Whisper 12 s on one core and its second opinion about 9 s more, 180 % of the time of the recitation; on 4 cores the two
  fight for the same cores and it is no sooner. Whisper's first call for each piece fails, as with the copy noted in PR #21, which costs 0.2–0.3 s here. The two do fit in memory.
- **Joined abyat wait longer than single clips** (the owner's point on PR #20): the same reader's single clips give 1.5 / 4.3 s in the bench at 0.1, the seven abyat joined 4.2 / 10.5 s. The words
  after a doubtful one wait for it, and the stretch heard again grows, up to 31 s. A limit on it is not tried.
- **Heat**: 23 abyat, 282 s, khatma + tajweed-v2 on 4 cores: the work per second of sound stayed 0.09–0.10 in every minute, at most 34 °C and 693 MB. Right words 2.2 / 7.2 / 11.0 s; 7 of 8 changed words marked.
- **One run of seven on 4 cores without Whisper was slow**, for a cause not found: about 22 s into the recitation the work tripled for a minute, while the memory went from 590 to 1,485 MB and back.
- **The marks**: all three changed words were marked in every short run; khatma alone also marked 7 to 11 of the 57 words said right, as in the bench on this reader.
- **With the microphone** (one person reciting four abyat, khatma alone on 4 cores; a single try, the ends of the words estimated): a word to its mark 2.9 / 5.0 / 5.4 s. The word changed on purpose
  was marked; a change of harakat was not, since the comparison drops them. Two of 32 words said right were probably marked wrongly, by the reciter's memory: the first of bayt 5 and the seventh of bayt 8.
  **The first was marked before the recitation had begun**: khatma writes a word of a letter or two for silence and for noise of any loudness (20 sounds tried on a laptop), and two passes agreed on it.
  Since then, with a microphone, nothing is heard before a voice is, and no mistake is marked before a word of the text has been heard right.
  Tried on the laptop only, with the real model and 8 s of noise before two abyat: in 6 tries on `r1` the first word was marked wrongly in 3 without the two rules and in none with them, and in none of 12 more on `r1` and `r2`.
  In a loud room only the second rule helps: noise at 0.015 was itself taken for a voice.
  Leaving out the silence saves a third of the work; of 220 words said right 19 were marked wrongly with it and 15 without, too close to tell apart.
- Cautions: one phone, on USB power; one reader, the hardest of the three; the Quran not measured on the phone; a browser in front with the screen kept on. The browser's own count of
  memory gives no answer with several cores, so the memory is the process's, read over the cable.

Repeat: `tools/asr/phone.mjs` (its head says how). The recordings are not in the repository, and no sound leaves the page (LIC-35).

**Tajweed mistakes really made** — [obadx/qdat_bench](https://huggingface.co/datasets/obadx/qdat_bench) (Apache-2.0), 159
learners, the end of 5:109, labelled by hand (`tajweed-qdat.py`). The model's author measured the model on this set and
set its long-madd timing with it, so these are on the flattering side:

| rule | tajweed-v2: caught | wrongly remarked | Tilawa «Pronunciation Mode»: caught | wrongly remarked |
|---|---|---|---|---|
| ghunna ([[q:5:109:12]]) | 31 of 41 (76 %) | 1 of 118 | 10 of 41 (24 %) | 12 of 118 |
| qalqala ([[q:5:109:15]]) | 44 of 58 (76 %) | 0 of 101 | 26 of 58 (45 %) | 9 of 101 |
| ikhfāʾ ([[q:5:109:13]]) | 22 of 94 (23 %) | 0 of 64 | 17 of 94 (18 %) | 1 of 64 |
| natural madd ([[q:5:109:9]], [[q:5:109:14]]) | no such mistake in the set | 22 of 313 | — | 0 of 313 |
| separated madd ([[q:5:109:11-12]]) | no such mistake in the set | 7 of 136 | — | 0 of 136 |

Tilawa: `@tilawa/core` 2.5.1, `lite` and its word verifier, offline; it has no class for ikhfāʾ, its ghunna note is counted.

In at least 38 of the 94 clips with a clear nun the model itself wrote a hidden one: no threshold recovers these.

**Ordinary people on their phones** — [sobolev210/quran-recitation-errors-test](https://huggingface.co/datasets/sobolev210/quran-recitation-errors-test)
(MIT as published there; its card does not say how the voices were collected, so it is used for measuring only): the
161 clips in Hafs that a reviewer marked and whose words match the verse, from 31 recordings; 43 words marked:

| judge | correct clips with no mark | unmarked words marked | marked words caught |
|---|---|---|---|
| whisper-base, as the page | 87 of 123 (71 %) | 10.6 % | 5 of 43 |
| khatma | 89 of 123 (72 %) | 12.5 % | 3 of 43 |
| tajweed-v2, letters and vowels only | 55 of 122 (45 %) | 25.0 % | 18 of 43 |
| whisper-base and tajweed-v2 agree | 100 of 122 (82 %) | 7.3 % | 3 of 43 |
| Tilawa v3 `lite` | 121 of 122 (99 %) | 0.2 % | 0 of 43 |

The labels are one reviewer's, mostly; a clip all three judges mark may be badly cut. So far: tajweed-v2 is a candidate for
remarks on ghunna and qalqala beside the word check, not for the word check itself; khatma is as good as whisper-base
here at a fraction of the work.

**Does Tilawa miss changed words because our cut audio is unnatural?** (asked on PR #17). No: it misses them in real
recitation too. [nurlingo/quran-recitation-events](https://huggingface.co/datasets/nurlingo/quran-recitation-events) (CC BY 4.0,
two readers who consented), 75 passages, 67 minutes, 71 words or phrases changed, left out or added:

| judge | passages with no mistake, left clean | words wrongly marked | caught | changed | left out | added |
|---|---|---|---|---|---|---|
| Tilawa v3 `lite` | 27 of 29 | 0.6 % | 7 of 71 (10 %) | 4 of 52 | 3 of 16 | 0 of 3 |
| khatma (= tilawi), by the page's comparison | 17 of 29 | 7.1 % | 30 of 71 (42 %) | 11 of 52 | 16 of 16 | 3 of 3 |

The mistakes were marked by reading a machine's transcript, not by ear, so some of the 52 «changed» may be the machine's
own. khatma, which hears for itself, confirms 30 of the 71; an earlier run of Tilawa (2.4.0) caught 4 of those 30. 11 of the 16 left out
are the end of a passage, where a reader may simply have stopped: a follower cannot call that a mistake.
Tilawa is quiet rather than right: good for following the place, not for finding mistakes.

Repeat: `real-sets.py` (the sets, from local copies), then `tilawa-check.mjs` / `khatma-check.mjs`, then `real-score.mjs`.

Looked at and not used: IqraEval/QuranMB.v2 (CC BY-NC 4.0: sound only, no text or labels published);
RetaSy/quranic_audio_dataset (no licence stated, and in tajweed-v2's training).

**Quran Muaalem's licence is stated**: the Quran Muaalem License 1.0 (Apache-2.0 with conditions: a free path for those
who cannot pay, no advertisements, a notice that it is an AI). It covers models distilled from it; tajweed-v2 was
distilled and published (6 Nov 2026) while the teacher's card said MIT (changed 11 Dec 2026). **Not measured:** no version
under 100 MB was found (2026-12-23): 120 MB (`jadl1/…-int8-inline`, TFLite), 133 MB (`tifa613/itqan-muaalem-mini-onnx`,
AGPL-3.0, from CC BY-NC data), 156 MB (`Rdz21/muaalem-onnx`).

## Measuring recordings from outside (REC-14, REC-15)

The group's recordings are private: they go to the bucket, never to Git or an artifact (`.gitignore` keeps every
audio format and the bench's audio folders out of Git).

### What becomes public, and the consent it needs

The repository is public, and so are the asr-bench run's log, summary and artifacts. A run on members' recordings
makes public:
- the **tables**: per model, case, reader number (`r12`) and origin, how many clips and how many were judged right;
- the **set's name** (`set`, shown as `part`) and, in the artifacts (`bench.json`, `js-*.json`, `live-*.json`, kept
  **1 day** in this mode), for every clip: its reader number, its reference (`2:255`, `t:12`), the words expected,
  **what the model heard**, its word marks and alignment values. The summary carries no «heard» examples in this mode
  (`score.mjs --no-examples`).

It never makes public: the audio, a name (readers are numbers; file names start with them; `set` and `note` must
carry no name either), anything that links a number to a person (that list stays with the owner, outside Git).

So a member's written consent (handover task 1) must cover: that their recitation is measured; that what the model
heard of it, with their reader number and the reference recited, is public for a day in the run's artifacts, and that
anyone may download it in that day and keep it (taking it down later does not take back a copy); that the
tables with their number stay public with the run (its log and summary, kept by GitHub as long as the repository
keeps runs); and that totals may be quoted in the repository's docs, where they stay — without reader numbers (the
rule for every report of a members' set). Measuring a members' set — naming it in
`.github/asr-bench-clips` — is the owner's decision. **The owner deletes `members/<set>/` from the bucket** when the
measurement is reported, or when the consent's period ends (its length is the owner's decision, handover), whichever
comes first; a member who withdraws is taken out of the set before the next run.

### How

1. One folder per set in the bucket under `members/`, e.g. `members/tuhfa-1/`: the audio files (wav, mp3, m4a, ogg,
   webm, flac; each named from its reader's number and the reference only, e.g. `r1-t12.m4a`, `r2-2-255.m4a`, `r2-2-255-b.m4a` for a
   second take — any other name is refused, and a refused file is named in the public log by its place in the list only) and a `clips.json`:
   ```json
   { "schema": "asr-clips", "version": "1", "set": "tuhfa-1",
     "items": [
       { "file": "r1-t12.m4a", "reader": "r1", "ref": "t:12", "case": "ok" },
       { "file": "r2-2-255.m4a", "reader": "r2", "ref": "2:255", "case": "del", "word": 5 } ] }
   ```
   `reader` is a number kept apart from names; `ref` is a reference (`2:255`, `2:1-3`, `2:255:3-9`, `t:12`,
   `t:12:2`), never the text; `del` / `sub` mark a real mistake and the word it is on, counted from 1 **inside the
   reference** (for `2:255:3-9`, word 1 is the verse's third word).
   `node tools/asr/clips.mjs <folder> --no-files` checks the file before uploading.
2. On the `asr-bench` branch, `.github/asr-bench-clips` holds the set's name (`tuhfa-1`, read from `members/tuhfa-1/`
   only). `self` instead measures the reciter's own clips through the same path: its `ok` / `phone` must match the
   usual tables. The file's presence is the switch; an empty or malformed first line stops the run.
3. `.github/asr-bench-fa` adds the forced-alignment judge (REC-15) to the JS job's tables.

### Reading the numbers (cautions)

1. **The word times favour the alignment.** The bench cuts and replaces words at word times made by MMS_FA — the
   Tuhfa's (`poemalign.py`) and al-Minshawi's too (`tools/audio/align/wordalign.py`, imported by
   `tools/audio/import-words.mjs`) — and REC-15 judges with the same model: a cut at its own boundaries is easy for it.
2. **Derived cases are chosen by the judge's own statistic.** `--derive` cuts `del` / `sub` only from clips whose
   every word has gop ≥ −1.5 (`FA_TRUST`, bench.py), and the same model and statistic then judge them. The tables show
   `origin: recorded` and `derived` apart, and the log says how many clips were not cut.
3. **Who is measured.** With one reader, the halves of `fa-score.mjs` are by text: the reader, and a replaced word's
   donor, are on both sides, so the numbers hold for the readers measured. With members' sets the halves are by reader.
4. **Size.** `FA_TRUST` and the 5-verse trial (al-Minshawi 2:2–6) are n = 5 and provisional: there, correct words had
   gop −0.3 to −0.8 at worst and words cut out −1.4 to −5.6; the letter-only values (`gopl`, `gopmin`) were as low on
   correct words as on replaced ones. Only the Tuhfa and members' runs count.
5. **The phone.** MMS_FA (≈300 M parameters) is too big for the page: a good number means a small aligning model has
   to be found or made (owner decision).
