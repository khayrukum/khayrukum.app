# Plan — «الاختبار العشوائي» over the whole mushaf (2026-12-25)

Planner: app-planner. Nothing here is built. Branch `v1` at 6161996. Sizes are read from `dist/` (built 2026-12-25
20:06, audio off) and from REQUIREMENTS.md; the developer measures again on his own build before and after each step.
The Claude pages were **not** read (no artifact tool in this session) — see step 7.

## 1. Goal, in the owner's words

Owner, 2026-12-25 21:12 (Cairo), on the trial site's «الاختبار العشوائي»: **«فين باقي المصحف؟ ليه بقرة بس؟»**

Same evening, about «اختبار أي مدى»: **«الاسئلة بالترتيب ورا بعض في كذا باب .. المفروض تبقى عشوائية؟»** — a separate
small item, section 6.

## 2. What exists today, and what is missing (read in the code)

| Thing | Today | Where |
|---|---|---|
| Quran sources | ten chips, one per Al-Baqarah exam (`baqarah-1…10`, rub' pairs) | `pages/random.js` `controls()`, RND-01, RND-13 |
| Quran range | verses of sura 2 only: `prefs.ranges.quran2 = [a, b]`, two selects over 1…286, quick chips «البقرة كلها» + 20 rub's | `covered()`, RND-02/03 |
| Pool | written questions of the chosen exams whose answer refs lie in the range, plus up to 6 «رقم عشوائي» and 6 «ما رقمها؟» per exam, ids `<exam>/random-number/<n>`, answer `2:<n>` typed in code | `core/random-logic.js` `buildPool`, RND-05 |
| Share | equal per family (`quran2`, each poem), then per source | `pickBalanced`, RND-13 |
| Whole-Quran questions on this page | **already there for «مراجعة الأخطاء»** (`?due`): `verseQ()` makes `q/<s>:<a>/next` and `q/<s>:<a>/which-number` from Tanzil for any sura, `prepVerses()` reads the suras needed (`loadQuran`, kept by the worker), `keepVerse()` writes the grade to `quiz:g` | `random.js` lines 32–50, QZ-17 |
| Span picker | «اختبار أي مدى»: kind chips («بالربع» «بالصفحة» «بالسورة» «بالجزء»), «من» / «إلى» selects over 240 / 604 / 114 / 30 units, «إلى» follows «من», a change of kind keeps the place, the line «N آية – من … إلى …» | `pages/quiz.js` `pickerHtml`, `optLabel`, `spanLabel`; `core/span-logic.js` (2,088 B built); QZ-01…03 |
| EX-31 for «أكمل» | `data/quran/next-prompts.json` (14.4 KB, precached): for every verse the least count of closing words that occurs once in the Quran; 29 verses are 0 = never asked; `tools/gen-next-prompts.mjs`, checked by `npm run validate` and `tests/unit/next-prompts.test.mjs` | QZ-04, `core/next-prompt.js` |
| Offline | precached suras: 1, 2, 78–114 (`data/quran/source.json` `precache`); the other 75 are kept in `khayr-data-v1` the first time they are read; Settings «احفظ المصحف كله» reads all | PLN-20a, OFF-05a, OFF-30 |

Measured:
- `random.js` graph 137.5 KB in `dist/` (137,151 B in REQUIREMENTS line 1169) of 153,600 B: **about 16 KB free**. It
  already carries `next-prompt.js`, `strings.quiz.ar.js`, `choices.js`, the type modules; it does **not** carry
  `span-logic.js`.
- `quiz.js` graph 151,040 B: **2,560 B free**. CSS 43,931 + 1,102 B: **23 B free — no new rule**. Precache 8.7 KB free:
  **nothing new precached** (and nothing needs to be: `meta.json` and `next-prompts.json` are precached already).
- Written questions: 310 in the ten exams — exams 1–4 have every type (52–58 each besides «أكمل»), exams 5–10 only
  look-alikes (9, 5, 4, 1, 2, 2). 57 are written «أكمل بعد الآية» (6 of them carry a tip). 34 look-alikes answer with a
  verse of another sura (`extra.json`).
- Rub's do not follow suras: rub' 1 is Al-Fatiha + 2:1–25, rub' 20 is 2:283 – 3:14.
- Three suras have fewer than four verses (العصر، الكوثر، النصر): «ما رقمها؟» cannot offer four numbers there.

Missing / wrong for the goal:
1. No way to choose anything outside sura 2; no generated question outside sura 2; `2:` is typed in `buildPool` and `resolveQ`.
2. `inRange()` compares verse numbers only and ignores the sura (a look-alike answered by 7:161 is «inside» 1–286 by
   accident).
3. A set in progress whose sura text cannot be read on return is **dropped silently** (`if (cur.set.some(id =>
   !resolveQ(id))) cur = null`) — against NFR-FEEL «nothing the reader did is lost»; it matters once sets hold suras
   that are not precached.
4. `controls()` builds the pool on every render (every grade tap). With a whole-mushaf span that is about 18,700
   candidates per tap.
5. `srs.askable()` and the `QV` pattern know `next` and `which-number` only; `history.js` draws a «رقم عشوائي» answer
   from the corpus, which holds sura 2 only.

## 3. The design proposed (defaults; the owner's choices are in section 8)

**What the reader chooses.** The Quran becomes one material with one control — the span picker of «اختبار أي مدى», same
words, same order, same behaviour (QZ-01…03): kind chips, «من», «إلى», then the line «N آية – من … إلى …». The ten
exam chips become one chip «القرآن الكريم» beside the poems' chips (decision D1). The poems keep their own ranges and
chips as they are (RND-12). The verse selects and the 21 quick chips of Al-Baqarah go: «بالربع» in the picker does the
same.

**Saved prefs keep working.** New field `prefs.span = { kind, a, b }`. `prefs.src` and `prefs.ranges.quran2` stay and
stay valid:
- No `span` saved (every reader today): Quran chosen = `src` holds any Quran exam id. Range `[1, 286]` (the default)
  becomes «بالسورة» 2–2. Any other `[a, b]`, cut to the hull of the chosen exams, becomes «بالربع» from the rub' of
  `2:a` to the rub' of `2:b` — widened to rub' borders, never narrowed (rub' 1 brings Al-Fatiha in, rub' 20 the first
  14 verses of Al 'Imran: said in the acceptance test, shown in the span line).
- Written back: `src` holds `quran` plus every Quran exam id when the chip is on, none when off; `ranges.quran2` holds
  the part of the span inside sura 2 (untouched when the span has none). An older build on another device (a backup
  brought back, a worker not updated yet) reads both as before and ignores `span`.
- New reader, nothing saved: «بالسورة» البقرة (what he gets today) — decision D2.

**The pool of the Quran family over the span**
- *Written (Al-Baqarah only, as today):* the questions of the published Quran exams, gradable in random, that belong
  to a verse of the span by the rule «اختبار أي مدى» uses (QZ-11 / EX-40: the first verse of the answer that is the
  exam's own). One rule on both pages; it replaces `inRange` for the Quran (poems keep `inRange`). Types: «الصفحات»،
  «نهاية الموضوع»، «الكلمة المتكررة»، «المتشابهات»، «من وسط الآية»، «السلاسل». The 57 written «أكمل بعد الآية» are no
  longer drawn: the generated one of the same verse stands for them, as on «اختبار أي مدى» (QZ-11). Their ids still
  resolve (a set in progress, the review, «سجلي»).
- *Generated, any sura, nothing written (rule 4: every text by reference, resolved from the Tanzil files):*
  - «أكمل بعد الآية» `q/<s>:<a>/next` — the prompt is `core/next-prompt.js` over `next-prompts.json`, so EX-31 holds
    over the whole Quran with no new data; the 29 verses with 0 and the last verse of the mushaf are not asked; the
    last verse of a sura is answered by the first of the next («أول سورة …»).
  - «ما رقمها؟» `q/<s>:<a>/which-number` — numbers from the verse's own sura inside the span (QZ-12); when that part
    has fewer than four verses, from the whole sura; not asked in a sura of three verses.
  - «رقم عشوائي» `q/<s>:<a>/random-number` — «اقرأ الآية رقم N من سورة X». New id of the same shape.
  - Not in this plan: «خريطة الصفحة» and «رتّب الآيات» (the page has no card for them; about 2 KB of JS; the review
    cannot ask them, QZ-17) — decision D4. «أوائل الحروف» and «الإخفاء التدريجي» are reading drills with no grade: they
    stay on «اختبار أي مدى».
- Ids are made from the verse alone, so they are stable and are the ids «اختبار أي مدى» and «مراجعة الأخطاء» already
  use: one question, one id, one line in «سجلي», whichever page asked it. For sura 2 the ids
  `baqarah-N/random-number/n` and `baqarah-N/which-number/n` are no longer made (never reused; they still resolve).

**The share (RND-13 kept, one level added).** Equal share per material (the Quran, each poem) as today. Inside the
Quran: equal share per **rub' of the span**, and inside a rub' equal share per **kind of question** (the written types
it has, and the three generated ones). So a juz' is not crowded by Al-Baqarah's written questions, a sura without
written content gives the three generated kinds, and Al-Baqarah keeps about its mix of today (rub's 1–8: six written
kinds of nine; today about 68 % written, 17 % «أكمل», 16 % numbers). No cap of six any more: «الأسئلة المتاحة» counts
them all. Decision D3 is whether this mix is what he wants.

**Offline (rule 2).** The pool is counted and dealt from `meta.json` and `next-prompts.json` alone (precached): choosing
a span reads no sura. Only the suras of the questions **drawn** are read (at most 25, plus the next sura for a last
verse), in parallel, «جارٍ تحميل النص…» in the question area meanwhile; the worker keeps each (OFF-05a), so a set built
online resumes offline. Offline:
- a drawn question whose sura cannot be read is replaced by the next one in the deal whose sura is on the device, and
  one line says so (new string, below);
- nothing of the span on the device: the message and button of «اختبار أي مدى» (`QZ.offline`, `QZ.retry`), the
  settings left open, and the set is built by itself when the connection returns (as QZ-18);
- a set in progress that cannot be resolved on return is **kept**, with the same message and «أعد المحاولة» — never
  dropped (fixes 2.3).

**Strings (فصحى; all in `strings.random.ar.js`, none in CSS):**
- chip and block: «القرآن الكريم»; summary of the folded settings: the span's label as «اختبار أي مدى» writes it
  («٢ – البقرة»، «الجزء ٣٠»، «صفحة ٥٠ إلى صفحة ٥٥»);
- `askAya(n, name)`: «اقرأ الآية رقم ${n} من سورة ${name}»;
- partly offline: «بعض سور هذا المدى لم يُحفظ على جهازك بعد، فجاءت الأسئلة مما حُفظ منها. افتح الموقع وأنت متصل، أو احفظ
  المصحف كله من الإعدادات.»;
- link under the picker: «اختبار أي مدى ←» (`quiz/?by=&from=&to=` of the same span — NFR-FEEL-09, related pages linked);
- the question's source tag for a `q/…` question: «سورة X» (today it would read «اختبار أي مدى», which is another page's name).
- Reused from `strings.quiz.ar.js`: kinds, «من», «إلى», unit labels, the span line, «جارٍ تحميل النص…», the offline message.
- «نطاق» (random exam) and «مدى» (quiz) are two words for one thing: decision D5.

## 4. Steps (one developer pass each; tester after each; one push at the end)

Requirement IDs: next free are **RND-14**, **QZ-22**, **TST-125** (grep 2026-12-25). Requirements are written with the
owner's words and date in the step that builds them.

### Step 1 — pure logic: the Quran pool over a span
- Files: `core/random-logic.js`, `core/srs.js`, `tests/unit/logic.test.mjs`, `tests/unit/srs.test.mjs`.
- `quranPool(meta, K, span, written)` → candidates `{ id, type, src: 'quran', sura, aya, rub }` (no text needed);
  written questions placed by the EX-40 verse; `pickBalanced` takes a list of key functions (family → source or rub'
  → kind) instead of one; `askable()` accepts `q/…/random-number`. `buildPool` stays for the poems; its Quran branch
  goes when step 3 lands.
- IDs: **RND-14** (the Quran family is a span of the mushaf; the pool), **RND-15** (generated kinds, their ids, the
  share per rub' and kind); RND-05, RND-13, QZ-17 amended.
- Unit tests (TST-125): span النبأ → only `q/78:…` of the three kinds, none for a verse with K = 0; span «بالسورة» 2 →
  every written non-«أكمل» question of the ten exams once, no `baqarah-N/next/…`, no `baqarah-N/random-number/…`; a
  look-alike answered in another sura is in by its own verse; الكوثر → no «ما رقمها؟»; last verse of a sura → answer
  is the next sura's first; whole mushaf, 15 questions, the Quran and two poems → 5/5/5, the Quran's five from five
  rub's; same verse never twice in a set while others remain; whole-mushaf pool built in under 50 ms; ids are a pure
  function of the verse.
- Budgets: +~0.7 KB JS (random and review graphs only). Offline: none. Feel: none.

### Step 2 — one picker for both pages
- Files: new `core/span-pick.js` (label of a unit, label of a span, the kind chips, the two selects, «إلى follows من»,
  «a change of kind keeps the place» — moved out of `pages/quiz.js`, markup unchanged), `pages/quiz.js` (imports it),
  `tests/e2e/quiz.test.mjs` untouched and green.
- Gate: the quiz graph may grow by at most 300 B (2,560 B free, and section 6 wants some). If it cannot, `quiz.js` is
  left alone, `random.js` gets its own copy, and step 3's test compares the two pages' options one by one.
- IDs: QZ-01 amended (the picker is one module, used by both pages). No new behaviour.
- Tests: the existing QZ-01…03, QZ-10, QZ-15, QZ-16 e2e tests; a pixel comparison of the picker at 390 px before and after.

### Step 3 — the random exam's Quran control, prefs and migration
- Files: `pages/random.js`, `core/strings.random.ar.js`, `core/backup.js` (`random:prefs`: optional `span` with its
  shape), `docs/REQUIREMENTS.md`, `tests/e2e/` (new `random-span.test.mjs`), `tests/unit/logic.test.mjs` (migration as
  a pure function in `random-logic.js`).
- The chip «القرآن الكريم», the picker (step 2) with ids of its own inside the folded «نطاق الاختبار», the span line, the
  link to «اختبار أي مدى»; `covered().quran2`, the verse selects and the rub' chips removed; the pool counted once per
  change of span or sources, not per render (2.4); migration and write-back as in section 3; the which-number choices
  clamp to the sura's part of the span.
- IDs: **RND-16** (the control and its wording, the default, the migration and write-back of `src` / `ranges.quran2`);
  RND-01, RND-02, RND-03, RND-10, SET-04 amended.
- Playwright at 390 px (TST-126): fresh reader → chip pressed, «بالسورة», «من» = «٢ – البقرة», the line «٢٨٦ آية – من
  البقرة ١ إلى البقرة ٢٨٦», a set drawn; kinds, options and labels equal to those of `quiz/`; «بالجزء» ٣٠ → every Quran
  question drawn is of suras 78–114 and the count line changes; saved `{src:[baqarah-1,baqarah-2], ranges:{quran2:[1,74]}}`
  → «بالربع» ١–٤, and after one change the stored prefs still hold `ranges.quran2` inside 1…286 and the exam ids; saved
  prefs of a poem range untouched; chip off → no Quran question, poems only; focus stays on the select changed; nothing
  above the picker moves when the count line changes (bounding boxes); no horizontal scroll at 390 px; a backup with
  `span` goes out and comes back, a backup without it is accepted; a tap on a grade does not rebuild the pool (spy).
- Budgets: random graph about +4 KB (span-logic 2.1, picker module ~1.0, page ~+1.5 after what is removed) → about
  141.5 of 150 KB. No CSS: `.chips`, `.chip`, `.field`, `.small`, `.muted` exist. Precache: +~3 KB of JS files (8.7 KB
  free) — **measure; if the build's OFF-05c line goes under 3 KB free, stop and report**.

### Step 4 — drawing, loading, offline, resume
- Files: `pages/random.js`, `core/strings.random.ar.js`, `tests/e2e/random-span.test.mjs`.
- `newSet()` deals from step 1's pool, reads the suras of the drawn questions, replaces what cannot be read, saves,
  draws; `QV` and `verseQ` take `random-number`; the source tag reads «سورة X»; the kept-set rule and the «online» listener.
- IDs: **RND-17** (texts read for the drawn questions only; kept once read; the three offline cases; a set in progress
  is never dropped); RND-06, RND-08 amended.
- Playwright at 390 px against `dist/` with the worker (TST-127): online, «بالسورة» النساء → set drawn, the requests
  for `data/quran/*.json` are only 004 (and 005 if a last verse was drawn); reload **offline** → same set, same place,
  same grades; offline, span «بالجزء» ٥ never read → the offline message and «أعد المحاولة», settings open, no set
  lost, and back online the set appears by itself; offline, span = whole mushaf on a fresh install → a full set from
  suras 1, 2, 78–114 and the «partly offline» line; a stored set naming `q/4:10/next` with sura 4 not on the device →
  set kept, message shown, grades intact after reconnect; «أكمل» graded here shows on `quiz/` for the same verse
  (`quiz:g`); no layout jump when the text arrives (the question area keeps its place under the settings); the next
  question comes into view.
- Offline: this is the step. Budgets: about +1 KB JS.

### Step 5 — «سجلي», the review, backup
- Files: `pages/history.js` (a `q/…/random-number` line shows its answer from the snapshot when the verse's sura is not
  in the corpus; never «سؤال قديم»; its «اختبرني في الصفحة p» link, HIS-12), `pages/random.js` `?due` (asks
  `q/…/random-number` again), `tests/e2e/learning.test.mjs` or `review.test.mjs`.
- IDs: HIS-12, QZ-17 amended; **RND-18** (ids stable and shared with «اختبار أي مدى»; old exam-made number ids resolve
  for ever).
- Tests (TST-128): a missed «رقم عشوائي» of النساء ٣٦ is in «سجلي» under «اختبار أي مدى» with its verse text and page
  link, and comes back in «مراجعة الأخطاء» the next day (clock moved), offline too once the sura was read; a stored set
  and stored events with `baqarah-1/random-number/12` and `baqarah-1/next/03` still open and show; export → clear →
  import restores the set in progress and the span; the hub's review count equals what the review can ask.
- Budgets: history graph +~0.2 KB (111.8 of 150).

### Step 6 — map, docs, release checks
- Files: `README.md` (site map: the random exam covers any span; one picker), `docs/REQUIREMENTS.md` (version note,
  §9.2 rows TST-125…128), `TRACEABILITY.md`, `core/strings.hub.ar.js` only if D5 changes a word, `docs/SYNC-QUEUE.md`.
- NFR-FEEL-09 check by the tester at 390 px: one name per thing across hub, random, quiz, «سجلي»; the link pair
  random ↔ quiz on the same span (quiz → random is not added here: `quiz.js` has no room and its row of links is shared
  by three pages — a later item, with a picture).
- Then: reviewer on the whole diff → `npm test` → one push, `v1` and `trial`.

### Step 7 — the Claude pages (rule 8)
- The lead reads the artifact's `random.html` and `qtext.js` first (not read here). What is known from
  `docs/SYNC-QUEUE.md`: the Claude pages have no «اختبار أي مدى», and their random exam holds Al-Baqarah and the Tuhfa.
- This request was made on the trial site, so the site goes first; the queue gets one line under *Done* («site only»)
  or, if the owner chooses it (D6), a *Pending* item to give `random.html` the same picker — which needs the whole
  Tanzil text and `next-prompts.json` in the artifact (about 1.5 MB raw; size and load to be measured there).

## 5. Risks, and what cannot be tested here

- **Budgets.** Precache has 8.7 KB free and every JS byte added is precached: steps 2–5 add about 6 KB. If it does not
  fit, the cut is the owner's (D7 is asked only if that happens). `quiz.js` has 2.5 KB free: step 2 must be neutral.
- **First set on a slow connection**: up to 25 sura files (4–110 KB each, about 400 KB worst case) before the first
  question. If the owner feels the wait on his phone, the follow-up is to show the first question as soon as its own
  sura arrives. To try on a real iPhone on mobile data — not testable here.
- **The six tips** on written «أكمل» questions are no longer seen in the random exam (they stay on the exam page). List
  for the owner in the step-3 report.
- **Migration widens** a narrow verse range to rub' borders (Al-Fatiha, Al 'Imran 1–14 may come in). Shown in the span
  line; one tap to change.
- **Old builds / other devices**: covered by write-back; tested by importing a new backup into the previous build's
  shape check (unit).
- **Voice check and the reciter's answer** on suras outside Al-Baqarah work on this page already for the review
  (`rc.words`, `aa.button`); with a real microphone and the trial audio they must be tried by the owner — rule 5: no
  audio leaves the trial address.
- **Storage eviction on iPhone** (Safari may clear `khayr-data-v1`): the kept-set rule makes this a message, not a
  loss; only a real device shows how often it happens.
- **«الأسئلة المتاحة: ١٨٬٧٠٠»** for the whole mushaf is a large number beside 15; harmless, to be seen in the picture of D1.

## 6. Separate small item — the order of questions in «اختبار أي مدى»

Read in `pages/quiz.js`: `deck(r)` shuffles «أكمل بعد الآية» only (not answered first). «أوائل الحروف» and «الإخفاء
التدريجي» get `ids` in mushaf order (QZ-08 says so: «go through the span's verses in order»). The written rounds have
no deck at all: `ofType(r)` draws every card of the round at once in file order, and the handlers address a card by its
place in that list. The drills («ما رقمها؟», «رتّب الآيات», «خريطة الصفحة») and «رقم عشوائي» are random already.

What shuffling costs:
- **The two reading rounds:** one expression in `deck()`. Saved decks (`st.decks[r].ids`, and those inside
  `st.recent`) keep the order they were dealt in, so nothing saved breaks and no migration is needed: a reader in the
  middle of a span stays in order until «أعد المدى من أوله» or a new span. `peek` is keyed by the verse, not by the
  place. Cost: a few bytes. But it changes what the round *is*: read in order they rehearse the passage; shuffled they
  test single verses, which «أكمل» and the drills already do.
- **The written rounds:** they need an order that survives a repaint (every grade repaints) and a reload (QZ-10), so a
  deck of question ids kept like the others (`st.decks[<type>] = { of, ids }`, dealt «not answered first», new
  questions appended, retired ones dropped); `ofType()` returns that order and the handlers stay as they are. Decks
  nothing was done in are not copied to `st.recent` already (`worked()`), so the saved state grows by at most ~0.5 KB
  per span in use. Backup shape unchanged (`decks` is an object). About 300–400 B of JS in a graph with 2,560 B free.
  Several e2e tests take «the first card» of a written round (`#w-0`) and must pick by question id.
- A toggle on the reading rounds («بالترتيب» / «عشوائي», an existing `.chip`, the choice kept in `st`): about 250 B, no CSS.

Recommendation: shuffle the written rounds (they are questions; file order gives the answer away by position), keep
the two reading rounds in order by default and give them the toggle. Requirement **QZ-22** (QZ-07, QZ-08 amended),
tests TST-129: two fresh loads of a span give different orders of a written round, a reload gives the same; a grade
does not move a card; a saved in-order deck of «أوائل الحروف» is still in order after the update; the toggle redeals
and is remembered; focus and scroll rules of QZ-20 hold. One developer pass, after step 2 (both touch `quiz.js`).
The owner's choice is D8.

## 7. Requirement IDs

New: RND-14, RND-15, RND-16, RND-17, RND-18, QZ-22; TST-125…129.
Amended: RND-01, -02, -03, -05, -06, -08, -10, -13; QZ-01, -07, -08, -17; HIS-12; SET-04. No new OFF id: nothing
changes in the worker or the precache list (RND-17 cites PLN-20a, OFF-05a, OFF-30).

## 8. Owner decisions (multiple choice; pictures are mock-ups at 390 px, sent before the question)

- **D1 — the Quran's control.** Picture per option: the settings panel open, with the Tuhfa and the Jazariyya chosen too.
  - A. One chip «القرآن الكريم» + the picker of «اختبار أي مدى» (planned default).
  - B. The picker, and the ten Al-Baqarah chips kept under it to leave some written exams out.
  - C. As A, plus three one-tap chips above the picker («البقرة», «جزء عمّ», «المصحف كله»).
- **D2 — the span a new reader starts with.** (No picture needed.)
  - A. سورة البقرة, as today (planned default).
  - B. The pages marked as memorised in «خطة الحفظ», when he has a plan; otherwise البقرة.
  - C. The whole mushaf.
- **D3 — the mix inside the Quran's share.** Picture: two sample sets of 15 as lists (source tag + kind), one per option.
  - A. Equal per rub', then equal per kind (planned default; in Al-Baqarah about two written questions in three).
  - B. Half written, half generated wherever written questions exist.
  - C. Generated only («أكمل», «ما رقمها؟», «رقم عشوائي»); the written ones stay in «اختبار أي مدى».
- **D4 — «خريطة الصفحة» and «رتّب الآيات» in the random exam.** Picture: each card as it would look here.
  - A. Not now (planned default). B. Add both after this work. C. Add «خريطة الصفحة» only.
- **D5 — one word.** Picture: the folded and open settings with each wording.
  - A. Leave «نطاق الاختبار» / «نطاق تحفة الأطفال (الأبيات)» and call the Quran's block «القرآن الكريم» (planned default).
  - B. «مدى» everywhere on this page, as in «اختبار أي مدى».
- **D6 — the Claude pages.** (No picture.)
  - A. Site only; noted in the queue (planned default). B. The same picker in the Claude pages' random exam too.
- **D7 — only if the precache does not fit** (asked with the measured numbers): raise the 2,048 KB limit, or name what leaves the precache.
- **D8 — order in «اختبار أي مدى».** Picture: «أوائل الحروف» with and without the toggle; a written round before / after.
  - A. Written rounds shuffled; reading rounds in order with a «بالترتيب / عشوائي» toggle (recommended).
  - B. Everything shuffled, no toggle.
  - C. Written rounds shuffled only; reading rounds stay as they are.
  - D. Leave everything as it is.
  - And: the same for the written rounds on the exam pages (the Tuhfa, the Jazariyya, `exam/?id=baqarah-N`)? yes / no.

## 9. The owner's decisions (2026-12-25, Cairo time) — written before the build

The lead told him in plain words that (1) the ten «الربعان» chips become a choice of «من أين إلى أين» in the mushaf with
the same control as «اختبار أي مدى», the exam asking from that span and from the Tuhfa and the Jazariyya, (2) the
questions of «اختبار أي مدى» become random with a button that puts them back in order, and (3) the proposed option is
taken for every other choice and changed later if he dislikes it on the trial site. He answered at 21:22:
**«اه ابدا دلوقتي»**. His words before it: 21:12 «فين باقي المصحف؟ ليه بقرة بس؟»; 20:58, on «اختبار أي مدى»: «الاسئلة
بالترتيب ورا بعض في كذا باب .. المفروض تبقى عشوائية؟».

| | Decision | |
|---|---|---|
| D1 | **A** — one chip «القرآن الكريم» and the picker of «اختبار أي مدى» | built (RND-16) |
| D2 | **A** — a new reader starts with سورة البقرة | built (RND-16) |
| D3 | **A** — equal per rub', then equal per kind of question | built (RND-15) |
| D4 | **A** — «خريطة الصفحة» and «رتّب الآيات» not in the random exam now | — |
| D5 | **A** — «نطاق الاختبار» stays; the Quran's block is «القرآن الكريم» | built |
| D6 | **A** — the site only now; the Claude pages' item is in `docs/SYNC-QUEUE.md` (Pending 1c) | noted |
| D7 | not needed: the precache fits (figures in REQUIREMENTS, the v3.2 note of this work). It is the next thing to run out | — |
| D8 | **every round that went in order is random by default** — the written rounds, «أوائل الحروف» and «الإخفاء التدريجي» — with one choice «عشوائي / بالترتيب» that puts them back in mushaf / file order and is remembered (his word was «عشوائية», so random is the default; this is wider than the plan's option A, which kept the reading rounds in order) | built (QZ-22) |

Two things the plan flagged, as the lead asked for them to be built:
- **The six tips** written for «أكمل بعد الآية» are kept: the question made from the verse shows the tip its exam wrote
  for that place (RND-14).
- **The migration never widens.** A reader of the ten chips gets the rub's that are exactly his old range when there
  are such (2:26–74 → «بالربع» ٢–٤); otherwise the units **inside** it, rub's or pages, whichever hold more of it —
  exams 1–2 (2:1–74) become «بالصفحة» ٢–١٠, which is 2:1–69: the five verses 70–74 share page 11 with verses he had
  not chosen and are left out, and the line under the picker says «٦٩ آية – من البقرة ١ إلى البقرة ٦٩». Only a range
  smaller than one page (nobody could choose one with the chips; the two selects could) becomes the page that holds it.

## 10. Fix round (2026-12-25, after the tester's and the reviewer's reports; nothing pushed before it)

What changed against sections 3 and 9, and why:
- **Migration (B1).** Section 9 said «the migration never widens»; with chips that were not in a row it did (the hull of
  exams 1 and 10 is the whole sura). Now: runs of exams in a row, each cut to the saved range, the largest run (first on a
  tie), and one line said once (RND-16). With the chip off a saved `ranges.quran2` is left alone. An older build that
  wrote last decides the chip by its exam ids (`w`).
- **No verse twice (B2).** A made question never shares a set with another question of its verse; a second written one
  waits until no verse is left. A span with fewer verses than the set's size gives a shorter set (section 3 let the set
  fill up with the other kinds of the same verses). A question passed over costs its material no turn (RND-13).
- **Offline (RND-17).** Nothing replaces a set without a tap; a kept set shows each unreadable question with its place
  and «السابق» / «التالي»; the messages are brought into view; a set without the Quran says so; a change of the settings
  while the texts are read builds from the new ones; one round of reading on a weak connection.
- **«اختبار أي مدى» (QZ-22).** The pressed chip does nothing; a written round half answered before the change keeps the
  exams' order; QZ-22 says exactly what order is kept (while the span is the one open).
- **Bytes.** 1.9 KB free became 5,447 B (figures in REQUIREMENTS, the v3.2 note). `data/plan/baqarah.json` (1.5 KB, no
  page reads it) is the next to give back — it needs a word on DATA-30, which says it stays.

