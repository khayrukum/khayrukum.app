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
- 2026-12-02 — REC-06 measured (asr-bench with `.github/asr-bench-tuhfa`, Ahmad Mahdi's recitation, 61 abyat × 4 cases): correct abyat without a false alarm — Tarteel base 38 % (14.2 % of words wrongly flagged), Whisper base 21 % (20.1 %), Whisper small 62 % (7.2 %); a cut or replaced word is caught 93–97 % by all. None is good enough to grade the Tuhfa: on the Quran the chosen model wrongs no correct verse. Held until a model fit for recited poetry, or another way (scoring the known text directly), is found.
