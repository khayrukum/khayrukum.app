# A piece of a recitation that could not be heard — plan (2026-12-28)

Planner's plan for the developer (one or two passes, a smaller model). Branch `v1` at `bbda279`. No app code here.

## 1. Goal

Not an owner request: the fault was found by reading the code in the review of PR #20 and was **not reproduced**.
The owner's standing rules decide the design:

- CLAUDE.md rule 1 / §7.0: «nothing the reader did is ever lost», «no dead ends».
- FRE-06: «nothing is lost by a failure».
- Owner 2026-12-02 (REC-05): «لو قرأت بشكل مش واضح بيطلع غلط» — what the model did not hear is not the reader's mistake.
- Owner 2026-12-27 (NFR-FEEL-11): «خليك دايما كونسيستنت» — every place that hears a recitation behaves the same.

Goal: whenever the recognition call for one piece of the sound fails, for any reason (out of memory, a worker lost, a
timeout, a model that cannot load), the reader sees which words were **not heard**, is never marked or graded for
them, keeps everything that was heard, and is told how to recite that part again.

Out of scope: the collaborator's cap on the model's output (`max_new_tokens: 440`, `rec/worker.js`, REC-27 / TST-151,
his own PR). **This plan does not touch `rec/worker.js`.**

## 2. What exists today (read, not run)

How a piece is heard: `rec/live.js` `session()` cuts the sound at pauses; `kick()` hears the waiting pieces in one
promise chain. `rec/worker.js:70` already tries a piece twice (`asr(a, o).catch(() => asr(a))`).

What a failed piece does in `rec/live.js` today (lines 39–50, 71–76):
- the throw leaves the loop; the piece stays `state: 1` with `text: undefined` and **its sound stays in the worker**
  until `end` / `drop`; `failed` is set;
- pieces cut later are still heard and reported (`onPart`), with the failed piece simply absent from the text;
- pieces still waiting when the recitation ends on silence are never heard (`cut()` returns before `kick()`);
- `end()` throws `failed` → the worker posts `error` → `core/recite.js` rejects `stop()`.

What is kept in memory: with known words (cards) every piece's 16 kHz sound until `end` (for the second opinion);
in «التسميع الحر» (`words = []`) a heard piece's sound is dropped at once (line 43). Nothing is written to disk and
nothing leaves the device (REC-01). So an automatic second attempt is possible (and already made by the worker); a
«retry hearing» after the result would need the sound kept longer — not in this plan (see §6).

Every place that hears a recitation, on a failed call today:

| Place | Code | Today |
|---|---|---|
| Question cards — exams, «اختبار أي مدى», «الاختبار العشوائي» (REC-04) | `core/rec-card.js:249` | During the recitation the failed piece's words can show as «لم تُقرأ». At the end: «تعذّر التصحيح. أعد المحاولة. (…)», no marks, no grade, the earlier result kept. Honest, but the whole recitation is lost. |
| «سمّع الصفحة» in «خطة الحفظ» (PLN-21, up to 5 min) | `pages/plan.js:66` → the same card | The same: one failed piece loses a whole page's recitation. |
| «التسميع الحر» in «المصحف» (FRE) | `pages/mushaf.js:317–329`, `core/free-logic.js` | The error from `stop()` is dropped once a place is known (line 324 reads it only when no place was found). Middle: the next piece is found further on and the words between are marked `m` «لم تُقرأ» (`free-logic.js:130`, `:153`, when the gap is ≤ 50 words) — whole verses show as skipped, and a verse partly in the gap is **graded with those marks and saved** (`quiz:g`, history, the plan's page grade). Start: the place is found from the next piece, nothing wrong is saved, no message. End: `close()` marks a last verse's 1–2 words left as `m` and it is graded and saved; otherwise the verse is left ungraded, no message. Every piece: «تعذّر التصحيح. أعد المحاولة.» in the status line and the mushaf back. A 60 s wait at the end (`late`) behaves like «end». |
| «الترديد» in the player (RNG-40) | `pages/range.js:361`, `recite.js` `ear()` | Loudness only, no recognition call: not affected. |
| Tuhfa / Jazariyya | — | No voice check exists (REC-06 is a SHOULD, not built; `exam.js:120`, `random.js:217` ask `kind === 'quran'`). |
| Settings | `pages/settings.js:103` | Only downloads the model: not a hearing place. |

Requirements touched: REC-05, REC-08, FRE-05, FRE-06, PLN-21. Highest ids in use: REC-26, FRE-08, TST-150. REC-27 and
TST-151 are the collaborator's. New here: **REC-28**, **FRE-09**, **TST-152**, **TST-153**, **TST-154**.

## 3. The rule (REC-28, one for every place)

> A word is judged only from sound that was heard. A piece that could not be heard (after the worker's second
> attempt) makes its words «لم تُسمَع» — a fifth mark `u`, never `w` or `m`, counted in no grade. Everything else that
> was heard is shown as usual. No grade is set or saved for a unit (a verse in «التسميع الحر», the answer on a card, the
> page in the plan) that holds an unheard word; the other units are saved as usual. One line says that a part was not
> heard and how to recite it again. Only when nothing at all was heard does the reader get «تعذّر التصحيح. أعد المحاولة.».

Why «no grade for a unit with an unheard word» and not «a grade over the heard words»:
1. FRE-05 already says «A verse recited in part is not graded»; a verse heard in part is the same case, and
   `verses()` already asks for every word of a verse.
2. A grade is kept as if the whole verse was recalled (`quiz:g`, the history, the plan's weights). «متقن» over half a
   verse is as untrue as «ضعيف» for words that were said.
3. Nothing is lost by it: the other verses are saved; on a card the reader can recite again, tap the unheard words
   (REC-05), or use the grade buttons under the card.

What the reader sees and what is saved, per case:

| A piece fails… | Cards and «سمّع الصفحة» | «التسميع الحر» |
|---|---|---|
| in the middle | Its words are `u`; the rest marked as usual; the line `SREC.lost`; **no grade**; the marks are kept with the attempt (REC-05) and survive a reload. | Its words are `u` on the page (up to 200 words between the last word judged and the next place); its verses are listed «لم تُسمَع» with no grade and nothing saved; the other verses graded and saved; the page of the plan is not counted (a verse of it has no grade). The line `fr.unheard` with the count. |
| at the start | The leading words are `u`; as above. | The place is found from the next piece; the words before it stay as FRE-08 shows them (not judged); the line `fr.unheard` without a count. |
| at the end (also a timeout / the 60 s wait) | The trailing words are `u`; as above. When the last call itself fails after marks had come, the marks so far are shown and the rest is `u`. | `close()` does **not** mark the last words `m`; the rest of the verse being recited is `u`; that verse has no grade; the line. |
| every piece | «تعذّر التصحيح. أعد المحاولة.» as today (the earlier result of the card stays). | As today: the same line in the status line, the mushaf back. |

«Recite that part again»: no new button. On a card the button is already «سمّع مرة أخرى». In «التسميع الحر» the
verse buttons of the sheet already turn to the verse's page and «سمّع مرة أخرى» starts from any place; the other
verses' grades are already saved, so reciting only the unheard verses is enough.

## 4. Steps

Pass 1 = steps 1 and 2. Pass 2 = steps 3 and 4. The tester tests after each step.

### Step 1 — the pure logic (REC-28, FRE-09; TST-152)

Files: `site/assets/js/rec/live.js`, `site/assets/js/core/free-logic.js`, `tests/unit/live.test.mjs`,
`tests/unit/free.test.mjs`.

`rec/live.js`
- In `kick()`, catch the failure of `hear` **inside** the loop: the piece gets `state: 3`, `text: ''`, `audio: null`,
  `from = to = (i ? pieces[i - 1].to : 0)`; remember the first error; go on with the next piece.
- The unheard words (with known words only): for each piece of `state: 3`, the run of `missing` words that begins at
  its `from` in the comparison (in the open form: below `c.done`). One small helper, used for `onPart` and for `end()`.
- `onPart` is also called for a failed piece: `{ marks, known, text: '', lost: true }`; in `marks` the unheard words
  are `u`.
- No second opinion for the piece that follows a failed one (its `from` is the start of the gap).
- `end()`: when no piece was heard and one failed, throw the first error (as today). Otherwise return
  `{ text, known, lost: [word indexes] }` (`lost` is `[]` with no words). An error that is not from `hear` still throws.
- The worker spreads these objects into its messages already: no change in `rec/worker.js`.

`core/free-logic.js`
- `session()`: `lost()` — «a piece was not heard here»: sets `gap`, counts `lostN` (getter).
- While `gap` is set: where the words between `pos` and a place found further on are marked `m` today (lines 130 and
  153), they are marked `u`, up to `REP` words instead of `GAP`; in the «fits» branch the leading missing words are
  `u`; `gap` is cleared when a piece is placed.
- `close()` with `gap` set: no `m`; the words from `pos` to the end of the verse being recited are `u`.
- `verses()`: a verse with a `u` is `{ s, a, g, v, marks, unheard: true }` — no grade.

TST-152 (unit, `hear` made to reject on a chosen piece; the existing tests stay as they are):
- `live.test.mjs`: three verses in three pieces — (a) the second rejects: `end()` resolves, `lost` is exactly the
  second verse's indexes, the `onPart` marks have `u` there and never `m`, the third piece was heard, no piece keeps
  its sound; (b) the first; (c) the last; (d) all three: `end()` rejects with the error; (e) words `[]`: resolves,
  `onPart` came once with `lost: true`.
- `free.test.mjs`: (a) `lost()` between two pieces one verse apart: the gap is `u`, `verses()` gives it `unheard`
  with no grade, the verses around keep their grades; (b) without `lost()` the same feed gives `m` as today;
  (c) `lost()` before the place is known: no `u`, no `m`, `lostN === 1`; (d) `lost()` then `close()` two words before
  a verse's end: `u`, not `m`, the verse has no grade; (e) a gap of 120 words after `lost()` is `u`.

Budgets: `live.js` is not in a page graph; `free-logic.js` is in the mushaf graph only. About +0.75 KB.

### Step 2 — the cards (REC-28; TST-153)

Files: `site/assets/js/core/recite.js`, `site/assets/js/core/rec-card.js`,
`site/assets/js/core/strings.rec.ar.js`, `tests/e2e/recite.test.mjs` (one case in `tests/e2e/quiz-voice.test.mjs`).

- `recite.js`: the `part` handler passes `onText(text, lost)`; `stop()` sets `state: 'unheard'` on the words of
  `m.lost` (before the second opinion) so that their mark is `u`.
- `rec-card.js`:
  - a result with a `u`: `host.set({ s, heard, err: SREC.lost(count) })`, `host.render()`, **no** `host.grade` (the
    path of `unclear`, line 247, placed before it);
  - `stop()` rejects (not `silence` / `quiet`) after marks had come (`me.s`): the same, with `me.s` and `u` for the
    rest; with no marks, `SREC.failed` as today;
  - `retag`: `u → o`; while a `u` is left the line stays and no grade is set; when the last one is gone the grade
    follows as today;
  - the label of a `u` word and a fifth entry of the key, the key showing it only when the result has a `u`.
- Strings (فصحى), `SREC`:
  - `legend[4]`: «لم تُسمَع»
  - `lost: k =>` «تعذّر سماع جزء من تلاوتك (كلماته: ${k})، فلم أضع تقديرًا. أعد التسميع، أو اضغط كل كلمة قرأتها منه.»
- Before the change, grep the repo for other readers of a result's `s` (today only `rec-card.js` and `mushaf.js`
  know the letters `onwm`).

TST-153 (Playwright, 390×844, the stand-in worker of `recite.test.mjs`):
- `heard` with a middle run left out of `text` and `lost: [those indexes]`: those words have the class `u` and the
  label «…: لم تُسمَع», none of them `m`; the alert has the count; no grade button is pressed and no history event is
  written; after a reload the marks and the line are there; tapping each `u` word once sets the grade and removes the line.
- the same with the run at the start, and at the end.
- `part` with marks for the first half, then `error` at `end`: the first half keeps its marks, the rest is `u`, no grade.
- `error` with no `part`: «تعذّر التصحيح» as today (the existing test, unchanged).
- the plan's «سمّع الصفحة»: a lost run → no review of the page is recorded, the line shows, the grade buttons still work.
- `quiz-voice.test.mjs`: one card of «اختبار أي مدى» with a lost run → the same marks and line (NFR-FEEL-11).
- no `pageerror`; the button under the card stays in view; nothing moves when the line appears (NFR-FEEL).

Budgets: these three files are in the graphs of quiz (2,847 B free — the tight one), random, exam, plan and mushaf
(`recite.js`, `strings.rec`). Cap for this step: **900 B**.

### Step 3 — «التسميع الحر» (FRE-09; TST-154)

Files: `site/assets/js/pages/mushaf.js`, `site/assets/js/core/strings.mushaf.ar.js`, `tests/e2e/free.test.mjs`.

- `rec.record([], null, (text, lost) => piece(me, text, lost))`; `piece()` with `lost`: `me.S.lost()` (kept in
  `me.early` with the texts, in order, while the index is not there), and the status line says `fr.unheardNow`.
- `finish()`: an error or `late` from `stop()` once a place is known → `me.S.lost()` before `me.S.close()`.
- `keep()`: verses with `unheard` are left out, like `skipped` (so their page of the plan is not counted).
- `result()`: the line `fr.unheard(count of u marks)` when `lostN > 0` (role `alert`); an unheard verse's button reads
  «لم تُسمَع» with the classes `g skip`.
- `fmark` / `fcls` / `paint`: the order of marks becomes `ounwm` (a real mistake shows over an unheard word in a
  two-word item); a `u` word gets the classes `fb fu`; `paint`'s regex removes every `f?` class.
- Strings (فصحى), `MU.fr`:
  - `unheardV`: «لم تُسمَع»
  - `unheardNow`: «تعذّر سماع المقطع الأخير. أكمل القراءة.»
  - `unheard: k =>` «تعذّر سماع جزء من تلاوتك${k ? ' (كلماته: ' + k + ')' : ''}، فلم يُقدَّر، وحُفظ تقدير ما سواه. اضغط «سمّع مرة أخرى» واقرأه.»

TST-154 (Playwright, 390×844, the stand-in worker of `free.test.mjs` given `lost: true` on a chosen piece):
- middle (three verses, the second piece lost): the second verse's words are `fu` and none `fm`; the sheet has the
  line with the count and a button «… – لم تُسمَع»; `quiz:g` and the events hold the first and third verses and
  nothing for the second; a tap on the button turns to its page; «سمّع مرة أخرى» starts again.
- start: the line without a count; no `fm`; the heard verses saved.
- end (`error` at `end` after a place was found): the last verse has no grade and no `fm`; the line.
- every piece lost: the status line says «تعذّر التصحيح. أعد المحاولة.», the mushaf is back, nothing saved.
- a page of the plan recited whole but for one lost piece: no review by voice is recorded for it.
- offline (after one visit, the model stood in): the same middle case.
- no `pageerror`; the sheet and the strip do not move the page (NFR-FEEL); the same at 844×390.

Budgets: mushaf graph 143,791 B → about +1.65 KB with steps 1–2 (9,809 B free).

### Step 4 — the documents (same pass as step 3)

- `docs/REQUIREMENTS.md`: **REC-28** (the rule of §3, with this plan's path and the standing rules it comes from),
  **FRE-09** (the table of §3 for «التسميع الحر»); one sentence each in REC-05, REC-08, FRE-05, FRE-06 and PLN-21
  pointing to them; the TST rows 152–154; the mark `u` wherever the four marks are listed.
- `TRACEABILITY.md`: the rows.
- `README.md`: the map does not change (no page, no name, no link). One line in the English map block:
  `voice  a piece that could not be heard: its words «لم تُسمَع», no grade for its verse / answer / page (REC-28, FRE-09)`.

## 5. Budgets (measured 2026-12-28, `node tools/build.mjs --out /tmp/kh-plan2`, a «hafs» build — the default)

| Budget | Now | Free | This work |
|---|---|---|---|
| CSS, 46,080 B | 46,017 | 63 B | **0 B** by default: a `u` word on a card has no colour class (the page's own text colour — unlike the four marks); in «المصحف» it reuses `.fb` (shown, lighter, not judged). Option B of §7 costs 44 B. |
| Precache, 2,048 KB, floor 32 KB free | 2,013.1 KB | 34.9 KB → **2.9 KB above the floor** | about 2.4 KB (JS and strings). Hard cap **2.6 KB**: if over, shorten `SREC.lost`, then drop `fr.unheardNow`. |
| JS per page, 153,600 B | quiz 150,753 · random 146,119 · mushaf 143,791 · exam 138,194 · plan 131,000 | quiz **2,847** · random 7,481 · mushaf 9,809 | quiz, random, exam, plan: ≤ 0.9 KB (step 2). mushaf: ≤ 1.7 KB. |

The developer measures again after each step and reports the three figures.

Offline: nothing new is fetched; all of it runs on what the page already has.

## 6. Risks, and what cannot be tested here

- The fault was never reproduced: the e2e tests replace the worker, the unit tests make `hear` reject. A real failure
  (the phone's memory, a worker the system kills) is for the owner's iPhone; a killed worker may reload the whole tab,
  which no page code can catch.
- A word the reader truly skipped right beside a lost piece is shown «لم تُسمَع», not «لم تُقرأ» (the run of missing
  words at the gap is taken whole). Chosen on purpose: never blame; the verse has no grade either way.
- A piece that hangs is not a failure until the existing timeouts (`recite.js:146`; 60 s in «التسميع الحر»): the
  wait is as long as today.
- `worker.js:70`: the worker's second attempt is made without options. When the collaborator adds his cap to the
  options, the second attempt will not have it — for him to look at in his PR, not here.
- Two PRs near `rec/`: this one leaves `rec/worker.js` alone so that they do not meet.
- Not in this plan: «أعد التصحيح» without reciting again (it needs the reader's sound kept in memory after the
  result; today a heard piece's sound is dropped). A later plan if the owner asks.
- For the owner to try on the trial address: a long «تسميع حر» and a «سمّع الصفحة» on the iPhone — nothing changes
  when all goes well.

## 7. Owner decision

One, about what he sees — the lead shows him a picture of each option at phone width before asking. The work does
not wait: it is built with the default, and the other option is a change of one CSS rule.

**The look of a word that was not heard («لم تُسمَع»)**
- **أ (default)** — no new style: on a card the word stays in the ordinary text colour (the four marks have colours);
  in «المصحف» it is light, like the words before the place where he began. 0 B of CSS.
- **ب** — the same, with a dotted line under the word in both places (`.rw.u,.fu{text-decoration:underline dotted}`).
  44 B of the 63 B left in the stylesheet.
