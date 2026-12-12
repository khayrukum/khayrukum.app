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
- 2026-12-10 — REC-14 (handover task 3): the bench measures the group's own recordings (below). REC-15 (task 4): forced alignment of the known text as the judge.
- 2026-12-11 — REC-15, first run on the Tuhfa (61 abyat, JS job, [run 48709471552](https://github.com/khayrukum/khayrukum.app/actions/runs/48709471552); thresholds chosen on half the abyat, numbers from the other half; the same reader on both sides). Correct abyat with no false alarm / over a phone / cut word caught / replaced word caught: the page as it runs (second opinion at −1, the whole set) 43 % / 26 % / 93 % / 93 %; model text **and** alignment (gop ≥ −0.75) 67 % / 67 % / 93 % / 60 %; alignment alone 37 % / 47 % / 93 % / 40 %. The handover's «≈62 %» was the second opinion at −3 (62 % / 46 % / 90 % / 90 % here). A signal to build on, not something to ship: the replaced word is missed more, the acceptance target is far, MMS_FA does not fit a phone, and the cautions below hold. Next: the same run with the letter-only values `gopl` / `gopmin` and the page's second opinion as the base («page and alignment»).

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
