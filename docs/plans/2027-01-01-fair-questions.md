# Fair questions: no «تعجيزية» questions, an engaging test — plan (2027-01-01)

Planner's plan for the developer (a smaller model, one step per pass). Branch `v1` at `9cbbad6`; another developer is
building `2027-01-01-answered-cards-length.md` in the same tree, so **no step here starts before that plan is pushed**
(both edit `pages/quiz.js`, `random.js`, `exam.js`). No app code here. Everything below was computed on 2027-01-01 with
node scripts over `data/source/quran-uthmani.txt` (through `tests/lib/tanzil.mjs`), `site/data/exams/`,
`site/data/quran/meta.json` and the site's own `core/random-logic.js`; "occurs once" is counted exactly as
`tests/unit/prompt-unique.test.mjs` counts it (EX-31: the Quran as one stream of words, no diacritics, alef / ya / ta
marbuta / hamza folded). Scripts: `/tmp/fair/an1…5.mjs`. Pictures: `/home/claude/shots/fair/` (390×844, scale 2, dark,
from a build of the tree as it stood, `/tmp/kh-plan13`, the change injected by `/tmp/fair/shots*.mjs`).
Quran text is named by reference only (CLAUDE.md rule 4).

## 1. Goal — the owner's words (2027-01-01)

- «ايوه و دايما خلينا متسقين و بلاش اسئلة تعجيزية في الاختبارات ..عايز تجربة مشوقة و جذابة».
- Asked for an example of a «تعجيزي» question: «كلمة من النص في منها كتير او الرقم العشوائي او رقم الاية مش سهلة اوي».
- The same day, on «نهاية الموضوع» and «الصفحات» taking the clause rule of «أكمل بعد الآية» (Q1 of
  `2027-01-01-next-verse-context.md`): «ايوه».
- Standing: «خليك دايما كونسيستنت» (2026-12-27, NFR-FEEL-11); «ماتضيعش حاجة» (2026-12-08, QZ-11).

So: (1) no question that shows a word or a few words that stand in many places; (2) «رقم عشوائي» and (3) questions by
or for a verse's number are not forced on the reader; (4) the same rule on every card; (5) the test is engaging.

**What the data says about (1) — read this first.** His words «كلمة من النص في منها كتير» fit the round **«الكلمة
المتكررة»** far better than «من وسط الآية»: the 42 mid-verse prompts are already unique in the Quran but for two, while
the 38 «الكلمة المتكررة» prompts are never unique (one or two words, up to 176 places in the Quran). The plan treats
both, and Q2 asks him which he meant.

## 2. Inventory — every question that tests Quran memorisation

Cards: E = the exam page `exam/?id=baqarah-N` (`pages/exam.js`), Q = «اختبار أي مدى» (`pages/quiz.js`), R = the random
exam, V = «مراجعة الأخطاء» (both `pages/random.js`). «خطة الحفظ» asks no question: it grades a whole page (PLN-06/21).
Written = in `site/data/exams/baqarah-1…10.json` (310 questions; 1–4 carry every written round, 5–10 only
«المتشابهات»); made = from the Tanzil text when the card is drawn.

| Round (type) | How many | Shown | Asked | Graded | Prompt chosen by | Where |
|---|---|---|---|---|---|---|
| «أكمل بعد الآية» (`next`) | 6,206 made; 57 written | a whole closing clause (QZ-23) | the next verse | self, or voice | `next-prompts.json` k (once in the Quran) + `clause` | E Q R V |
| «الصفحات» (`pages`) | 39 written (24 forward, 15 back) | end of a page's last verse / start of a page's first | the verse across the page turn | self / voice | the writer's refs | E Q R V |
| «نهاية الموضوع» (`topic-end`) | 32 written | end of a topic's last verse | the next verse and the new topic's name (tip) | self / voice | the writer's refs | E Q R V |
| «الكلمة المتكررة» (`repeated-word`) | 38 written | **1–4 words** | **every place of it in the two rub's, in order, continuing after each** | self | the writer's refs | E Q R V |
| «المتشابهات» (`lookalikes`) | 82 written (48 cited from the two books) | a phrase (0–8 words) | the 2–4 places and what tells them apart | self | `tools/import-mutashabihat.mjs` and the writer | E Q R V |
| «من وسط الآية» (`mid-verse`) | 42 written | 3–9 words from inside a verse, «…» both sides | **the whole verse from its start** (backwards) | self / voice | the writer's refs | E Q R V |
| «السلسلة» (`chain`) | 20 written | the first words of one verse, «من ١ إلى ١٠» | the first words of each of ten verses | self | the writer's refs | E Q R V |
| «رقم عشوائي» (`random-number`) | any verse | **a number**: «اقرأ الآية رقم N من سورة X» | recite that verse | E, Q: none («اكشف»); **R, V: self-graded, enters the review** | random | E Q R V |
| «ما رقمها؟» (`which-number`) | any verse | the verse | **its number**, four choices within ±6 | the app | every verse, batches of ten | E Q R V |
| «خريطة الصفحة» (`page-map`) | any verse | the verse | **its page** (four choices within ±3) and first / middle / last on it | the app | every verse | E Q |
| «رتّب الآيات» (`order-verses`) | windows of 4 | four openings, shuffled | tap them in order | the app | every window | E Q |
| «أوائل الحروف» (`first-letters`) | any verse | first letter of each word | recite; a tap opens a word | self | every verse | E Q |
| «الإخفاء التدريجي» (`progressive-hide`) | any verse | the verse, hidden by quarters | recite | self | every verse | E Q |

What a random set holds (400 sets of 15 dealt by the site's own `quranPool` → `pickBalanced` → `take`):

| Span | أكمل | رقم عشوائي | ما رقمها؟ | written rounds |
|---|---|---|---|---|
| rub' 1–8 (the four full exams) | 11 % | 11 % | 12 % | 66 % (كلمة متكررة 9, وسط الآية 11) |
| Al-Baqarah whole | 21 % | 21 % | 19 % | 39 % |
| rub' 9–20 (2:142–286) | 26 % | 26 % | 25 % | متشابهات 23 % |
| juz' 30, Al-Kahf, the whole Quran | 33–34 % | 32–33 % | 32–34 % | 0–2 % |

**Outside the first eight rub's, two Quran questions in three of the random exam are verse-number questions**, and a
missed «رقم عشوائي» comes back in «مراجعة الأخطاء» up to five times (`core/srs.js` STEPS).

## 3. Hardness, measured

### 3.1 Prompts from inside a verse

| | n | words (min / median / max) | once in the Quran | once in Al-Baqarah | once in the exam's range | start at a clause start | end at a clause end |
|---|---|---|---|---|---|---|---|
| «من وسط الآية» | 42 | 3 / 5 / 9 | **40** | 40 | 42 | **11** | 26 |
| «الكلمة المتكررة» | 38 | 1 / 2 / 4 | **0** | 1 | 3 | 14 | 11 |
| «المتشابهات» | 82 (12 of several parts, not counted) | 0 / 4 / 8 | 36 | 39 | 54 | 36 | 29 |
| «السلسلة» | 20 | 0 / 3 / 4 | 8 | 10 | 13 | 18 | 1 |
| «الصفحات», «نهاية الموضوع», «أكمل» (EX-31) | 39, 32, 57 | 4–16 | all | all | all | 22, 16, 18 | 27, 32, 57 |

- **«من وسط الآية».** Not unique: `baqarah-2/mid-verse/09` (`2:63:7-10`, 3 places: 2:63, 2:93, 7:171 — and the rest of
  2:63 to its end is the end of 7:171, so no lengthening forwards helps; `2:63:6-11` occurs once) and
  `baqarah-3/mid-verse/05` (`2:87:14-16`, 2 places: 2:87, 2:253; `2:87:14-17` occurs once). The real hardness is the
  direction: the verse to recite has 12–74 words (median 26) and the prompt starts at its word 4–25 (median 12, 40 %
  of the way in) — **a median of 11 words to bring back with nothing to start from**, and 31 of 42 prompts start in
  the middle of a clause. A ḥāfiẓ recites forwards from a cue; examiners read from a place and he continues.
- **«الكلمة المتكررة».** Places of the shown words — in the Quran: median 9, 14 of 38 above 12, max 176; in Al-Baqarah:
  up to 22; in the exam's two rub's: 2–5 expected answers (2: 16 questions, 3: 14, 4: 6, 5: 2). The card says «أكمل في
  جميع المواضع» and neither how many nor where (`rw-today.png`; on R the range is only in the source tag; on Q the span
  shown may be one page while the places run over two rub's).
- **Worst 20 prompts by places in the Quran** (ref ×Quran / Al-Baqarah / exam range):
  `2:11:6-7` ×176/11/5 · `2:5:1-1` ×133/18/4 · `2:127:8-8` ×106/11/4 · `2:124:1-1` ×72/22/4 · `2:85:37-38` ×61/4/2 ·
  `2:22:-1` ×56/12/3 · `2:34:-1` ×52/6/1 · `2:8:5-5` ×38/5/2 (look-alike, no tip) · `2:106:-4` ×33/6/2 ·
  `2:23:-3` ×28/4/2 · `2:59:2-3` ×24/4/2 (look-alike, no tip) · `2:44:-1` ×24/4/2 · `2:7:10-11` ×23/3/2 (look-alike, no
  tip) · `2:25:-2` ×19/7/2 (look-alike) · `2:79:9-11` ×17/4/4 · `2:57:8-8` ×15/4/2 · `2:11:1-3` ×13/4/2 (look-alike, no
  tip) · `2:173:22-25` ×13/3/1 (look-alike, cited) · `2:75:7-7` ×13/3/3 · `2:127:11-12` ×13/4/3.
  All but the marked ones are «الكلمة المتكررة». 14 of the 82 look-alikes have no tip.
- **Any mid-verse window, as a baseline** (were such prompts made by the site): four words starting anywhere after a
  verse's first word occur once in the Quran in 84 % of 53,326 places (Al-Baqarah: 82 % of 4,976); three words in
  74 %. A clause that starts after a pause sign and ends before the verse's end: 1,676 in the Quran (1,007 verses),
  256 in Al-Baqarah (109 verses); the whole clause occurs once in the Quran for 1,411 (84 %) / 238 (93 %), **once in
  its own sura for 1,603 (96 %) / 247 (96 %)**; from the clause start the least unique length is median 3, 90th 5, max
  25 words, and 42 (5 in Al-Baqarah) are never unique inside their verse (closing formulas such as `2:282:121-122`,
  ×30). So a made mid-verse question is fair only from a clause start, lengthened, with the sura named — not built
  here (§5, «later»).

### 3.2 «رقم عشوائي» and the verse-number questions

- **What is asked.** «رقم عشوائي»: a bare number, «اقرأ الآية رقم N من سورة X» — nothing of the text. «ما رقمها؟»: the
  verse is shown, its number is chosen among four within ±6. «خريطة الصفحة»: the page among four within ±3, and the
  place on it.
- **Why it is hard for a ḥāfiẓ.** He holds the text by its flow and by where it sits on the page, not by an index.
  77 % of the Quran's verses are in suras of more than 50 verses (18 suras have more than 100); a page holds a median
  of 8 verses (6 in Al-Baqarah). For «ما رقمها؟», 68 % of the numbers it may offer are verses **on the same page** as
  the right one and 31 % on the page beside it (Al-Baqarah: 46 % same page): knowing exactly where the verse is does
  not help, only counting does. For «رقم عشوائي» there is no cue at all: he must count from a number he happens to
  know.
- **Where it is forced.** On E and Q these are tabs he chooses, ungraded or outside the score. On R they are dealt
  with the same weight as «أكمل بعد الآية» (§2) and graded; on V the missed ones return.
- «خريطة الصفحة» is the one of the three that uses a cue he has (the place on the page); it is on E and Q only.

## 4. Proposals

### P0 — the folded-in step: «نهاية الموضوع» and «الصفحات» take the clause rule (EX-45) — decided («ايوه»)
Step 4 of `2027-01-01-next-verse-context.md`, unchanged (§6, step 1). Example: `baqarah-1/pages/02` and
`baqarah-1/topic-end/03` (both `2:16:-6`) show 2:16 whole.

### P1 — verse-number questions are not dealt unasked (RND-19) — Q1
- **Before:** `num-today.png` — a set over Al-Kahf: 5 of 15 cards are a bare number, 5 ask for a number.
- **After:** the random exam deals no «رقم عشوائي» and no «ما رقمها؟ / ما رقمه؟» unless its settings' chip «أسئلة
  أرقام الآيات والأبيات» is pressed (off for everyone, new and old); «مراجعة الأخطاء» and the hub's count leave the
  due ones out while it is off. On E and Q the three number tabs stay — chosen, not forced — and stand **last**
  (`…, أوائل الحروف, الإخفاء التدريجي, رتّب الآيات, خريطة الصفحة, ما رقمها؟, رقم عشوائي`).
- One switch for the Quran and the poems (NFR-FEEL-11: the random exam is one page).
- **Stored:** `random:prefs.nums` (absent = off; the backup's shape check lets it through, `core/backup.js` l. 40). No
  event, grade or id is touched: the number events stay in «سجلي»; a set in progress keeps its cards (RND-18: ids
  resolve for ever); with the chip on, the due ones are asked again from where their schedule stood.
- **Cost of variety, said plainly:** outside rub' 1–8 the Quran's share of a set becomes «أكمل بعد الآية» alone (plus
  look-alikes in Al-Baqarah). A made number-free kind is the «later» item of §5.

### P2 — «الكلمة المتكررة» and «المتشابهات» say how many places and between which verses (EX-47) — Q2
- **Before:** `rw-today.png` — one word and «أكمل في جميع المواضع» (`baqarah-1/repeated-word/01`: `2:5:1-1`, 133 places
  in the Quran, 18 in the sura, 4 wanted).
- **After:** `rw-after.png` — a line from the question's own answer, nothing typed: the number of places
  (`answer.length`) and, when all are in one sura, the first and last verse among them: «وردت في ٤ مواضع، بين الآيتين
  ٥ و٣٩.»; when some are in other suras (34 of the 120 questions): «وردت في ٣ مواضع، بعضها في سور أخرى.». Drawn by the
  type, so the four cards and «سجلي» agree.
- Not proposed: lengthening these prompts (a look-alike's shortness is its point; what tells the places apart stays
  the two books', rule 6) or writing tips for the 14 look-alikes without one (content, owner's review — CONTENT-TODO).

### P3 — «من وسط الآية»: two prompts mended, the test covers the round (EX-47) — and Q4 for its direction
- Data: `baqarah-2/mid-verse/09` prompt `2:63:7-10` → `2:63:6-11`; `baqarah-3/mid-verse/05` `2:87:14-16` →
  `2:87:14-17` (same ids, same answers; each new prompt occurs once). `prompt-unique.test.mjs` takes `mid-verse` in.
  2:63 / 2:93 stay a look-alike question (`baqarah-3/lookalikes/01`), where they belong.
- The direction is the owner's (Q4): (أ) stay «اقرأ الآية من أولها» with the hint ladder of P4, whose first hint is
  exactly the missing cue — the verse's first word; (ب) turn it forwards («أكمل من هنا إلى آخر الآية»: the two
  questions whose prompt ends the verse, `baqarah-1/mid-verse/05` and `baqarah-2/mid-verse/06`, would be retired);
  (ج) leave the random exam and the review.

### P4 — «تلميح»: a hint ladder that never fails you (EX-48) — Q3
- **Before:** a card offers «اكشف الإجابة» or nothing: stuck means failed.
- **After:** `next-hint.png`, `num-hint.png` — under the question, «تلميح». First tap: the first word of the answer
  (`<ref>:1-1`, drawn by reference). Second tap («تلميح آخر»): its first three words. For «رقم عشوائي» one hint
  comes before these: «في صفحة ٢٩، وهي أول آية فيها.» (`core/pages.js` `pageOf` — the cue a ḥāfiẓ has). Then the
  button goes and «اكشف الإجابة» is what is left. The hint is written **under** the button, so the button does not
  move under the thumb and a second tap in the same place gives the next hint (the pictures show this order).
- On every typed card whose answer begins with a reference (verse or bayt: «أكمل», «الصفحات», «نهاية الموضوع», «من وسط
  الآية», «رقم عشوائي», «المتشابهات» and «الكلمة المتكررة» — the first place — and the poems' rounds): one rule, E Q R
  V alike. Not on the cards the app checks («ما رقمها؟», «رتّب الآيات», «خريطة الصفحة»), nor «أوائل الحروف» /
  «الإخفاء التدريجي» (they are hints themselves), nor «سجلي».
- **Stored:** nothing. The level of a card is kept in memory while the page is open (a redraw keeps it); the grade is
  the reader's as today; the voice check and «▶ استمع إلى الإجابة» read `q.answer`, untouched.

### P5 — a finished span says so and offers the next (QZ-25) — Q5
- **Before:** the last verse of a span graded: «٤ من ٤» and «أعد المدى من أوله».
- **After:** `done.png` — at the list's end (where the thumb is, nothing above moves): «أتممتَ صفحة ٢٩. صحيح ٣ – متردد
  ١ – خطأ ٠» and «صفحة ٣٠ ←» (the next unit of the same kind: page, rub', sura, juz'; none after the last);
  «أعد المدى من أوله» stays. NFR-FEEL-04: every finished state offers the next step. (The cards in the picture are
  the other plan's folded cards, as the tree stood.)

### P6 — a random set starts with its easier questions (RND-20) — Q6
- `orderSet` deals «أكمل بعد الآية» and «الصفحات» first, then the rest, keeping «not the same source and kind twice
  in a row»; the set's contents do not change. A few lines of `core/random-logic.js`, unit-tested.

### «مشوقة و جذابة» — what the site has, and the three things proposed
Has: immediate feedback and no lost work (§7.0); the three coloured grades with signs (VIS-06); the hub's bars
(«خطة الحفظ» strength, the exams, a set in progress) and the count of due questions; the random exam's dots and its
result («أتممتَ الاختبار», «ما شاء الله، لا أخطاء.»); «أتممتَ وِرد اليوم. بارك الله فيك.» in the plan; drills that bring a
miss back in the same batch; the voice check. Has not: any hint, any streak, any end to a span of «اختبار أي مدى».
Approved and, by `docs/design/2026-12-26/DECISIONS.md`'s own closing line, not built: its items 1–7, 9, 10 — item 7
(`P06-card`: one coloured edge, a gold line above the answer, a 44 px «استمع إلى الإجابة») is the one that bears on
these cards; the other plan's VIS-08 works the same edge. Not re-planned here.
Proposed, and no more: **P4** (the ladder), **P5** (the finished span), **P6** (easy first). No points, streaks,
sounds or pictures: 0 B of CSS, about 1.3 KB of JS in the fullest graph.

### Later, not in this plan
A made, number-free kind to replace the numbers' share: «أكمل من وسط الآية» forwards from a clause start, unique in
its sura with the sura named (1,509 clauses of three words or more in 929 verses; Al-Baqarah 238 in 103), checked
when drawn from the sura's text already on the device (no data file). It needs a type, ids (`q/<s>:<a>/mid`) and the
review — a plan of its own, after Q1 and Q4.

## 5. Requirements, consistency, stored state, bytes

New ids (grepped 2027-01-01: highest in use QZ-23, EX-44, RND-18, TST-158, VIS-07; held by the other plan: QZ-24,
EX-46, VIS-08, TST-160; held by the folded step: EX-45, TST-159): **EX-45, EX-47, EX-48, RND-19, RND-20, QZ-25,
TST-159, TST-161, TST-162, TST-163, TST-164**. Amended with one sentence each: EX-04 and QZ-12 (the number tabs
last), EX-12, RND-05, RND-14, RND-15, QZ-17 (numbers only when chosen), EX-31 (`mid-verse` in; the count line), RND-06
(easy first), NFR-FEEL-11's table of the exam cards (the count line, the hint, the chip).

| Proposal | Ids | The four cards (NFR-FEEL-11) | Stored state |
|---|---|---|---|
| P0 | EX-45, TST-159 | drawn by the types: E Q R V and «سجلي» live | none; ids, grades, `exam:<id>` untouched |
| P1 | RND-19, TST-162 | R and V by the chip; E and Q: the same tabs, last, in both | `random:prefs.nums`; events, SRS, sets in progress kept |
| P2, P3 | EX-47, TST-161 | drawn by the types: all four and «سجلي» | two prompt refs in two exam files; ids and grades kept; old snapshots in «سجلي» keep their old words |
| P4 | EX-48, TST-163 | one module, E Q R V; not «سجلي» (recorded exception, as D4 of the earlier plan) | none |
| P5 | QZ-25, TST-164 | Q only: R has «أتممتَ الاختبار», E its score line (recorded) | none (read from `quiz:g`) |
| P6 | RND-20, TST-164 | R only (V is dealt oldest first) | none; a set in progress keeps its order |

**Budgets (NFR-PERF-08).** Free today, two readings: at `9cbbad6` — CSS 484, `quiz.js` 11,146, `random.js` 14,148,
`exam.js` 21,288, precache 67,371 (floor 51,200); **the tree as it stood when this was written, the other plan half
built** (build table, `/tmp/kh-plan13`) — CSS **270**, `quiz.js` **9,501**, `random.js` **13,004**, `exam.js`
**20,098**, `history.js` 48,802, `hub.js` 38,330, precache **66,183** (14,983 above the floor). That plan has already
taken more than its estimate in every line but the precache (1,645 / 1,144 / 1,190 / 214 / 1,188 B). The costs below
are estimates from the code described and are counted from the second reading; **the build's table after each step
is the truth and goes in the pull request**.

| Step | `quiz.js` | `random.js` | `exam.js` | `history.js` | `hub.js` | CSS | precache |
|---|---|---|---|---|---|---|---|
| 1 (P0) | 150 | 150 | 150 | 150 | – | 0 | 200 |
| 2 (P2, P3) | 320 | 320 | 320 | 320 | – | 0 | 350 |
| 3 (P1) | 40 | 550 | 0 | – | 120 | 0 | 700 |
| 4 (P4) | 750 | 750 | 750 | 750 | – | 0 | 800 |
| 5 (P5) | 400 | – | – | – | – | 0 | 400 |
| 6 (P6) | – | 130 | – | – | – | 0 | 130 |
| **all** | **1,660** | **1,900** | **1,220** | 1,220 | 120 | **0** | **2,580** |
| **left free** | **about 7,840** | about 11,100 | about 18,880 | about 47,580 | about 38,210 | **270** | **about 63,600** (12,400 above the floor) |

No floor or limit is lowered. **Stop and report** if `quiz.js` has fewer than 7,000 B free or the precache fewer than
62,000. **No CSS rule is added** (existing `.btn`, `.row`, `.muted`, `.small`, `.banner.good`, `.frag`): 270 B is not
room for one. Where bytes can come back if a line is crossed: drop the page cue of «رقم عشوائي»'s ladder (about 150 B
in three graphs) and step 6 (130 B) first; `quiz.js`'s own «رقم عشوائي» card (`randHtml` and its two actions, about
600 B) only if the owner chooses Q1 (ب). Nothing else was found that is safe to take without a decision.
Offline: every step reads what the page already has (the exam files, `meta.json`, the suras of the cards); no new file,
no new request.

## 6. Steps (tester after each; one push at the end; each after the other plan's push)

### Step 1 — the same clause in «نهاية الموضوع» and «الصفحات» (forward) (EX-45; TST-159) — folded in unchanged
Files: `site/assets/js/types/topic-end.js`, `site/assets/js/types/pages.js` (the `render` of step 2 of
`2027-01-01-next-verse-context.md`, each), `tests/e2e/quiz-written.test.mjs` or `tests/e2e/next-clause.test.mjs`.
`shownItems` already leaves the 15 «الصفحات» questions asked backwards (`2:135:1-6`, `dots: after`) as they are.
On screen 16 of 32 «نهاية الموضوع» and 17 of 24 forward «الصفحات» get longer; `baqarah-4/topic-end/08` and
`baqarah-4/pages/05` (2:134) reach the ceiling. The reveal of these two rounds is **not** changed (the owner's
words were about «أكمل بعد الآية»; «نهاية الموضوع» answers with a tip about the new topic).
TST-159: `baqarah-1/pages/02` and `baqarah-1/topic-end/03` (both `2:16:-6`) show 2:16 whole in the exam, in
«اختبار أي مدى» and in the random exam; `baqarah-1/pages/06` (backwards) is unchanged; their grades and ids as in
TST-158 f. Budgets: about +150 B in the graphs with the registry.
Docs in the same pass: EX-45 in REQUIREMENTS with his «ايوه» (2027-01-01); EX-31's last sentence («… show the
writer's words») replaced by «… are drawn by QZ-23's rule from the writer's words»; README's `prompts` line and the
Arabic map sentence name the two rounds.

### Step 2 — fair written prompts (EX-47; TST-161) — the count line after Q2
Files: `site/data/exams/baqarah-2.json`, `baqarah-3.json` (one ref each, §4 P3), `tests/unit/prompt-unique.test.mjs`,
`site/assets/js/types/generic.js` (or `repeated-word.js` and `lookalikes.js`), `site/assets/js/core/strings.ar.js`,
`tests/e2e/quiz-written.test.mjs`.
- `prompt-unique.test.mjs`: `mid-verse` joins `next`, `topic-end`, `pages`; the floor of questions checked rises to
  the real count (170). Run it before the data change: it must fail on exactly the two ids.
- The two types' `render` puts, above the prompt, `<div class="muted small">` + `S.exam.places(k, a, b)` /
  `S.exam.placesFar(k)`: `k = q.answer.length` (a `chain` or `refs` item counts its refs); `a`, `b` the least and
  greatest verse when every answer ref is of the prompt's sura. Strings (فصحى, with `count()` for the dual and the
  plural): «وردت في موضعين، بين الآيتين ٥ و٣٩.» / «وردت في ٣ مواضع، بعضها في سور أخرى.». A question with one
  answer item gets no line.
- TST-161 (unit): every `mid-verse` prompt occurs once; for all 120 questions of the two types the line's count
  equals the number of answer items and its verses are the least and greatest of them. (Playwright, 390×844):
  `baqarah-1/repeated-word/01` shows «٤ مواضع» and «٥ و٣٩» on E, on Q's written round (span rub' 1–2), on R and V
  (seeded), and in «سجلي» drawn live; `baqarah-2/mid-verse/09` draws `2:63:6-11` (through `tests/lib/drawn.mjs`);
  a grade given to it before (seed `exam:baqarah-2`) is still on it; no sideways scroll; `qfont.test.mjs` green.
- NFR-FEEL: the line is there from the first paint (no shift). Map: no new name.

### Step 3 — verse-number questions only when chosen (RND-19; TST-162) — after Q1
Files: `site/assets/js/core/random-logic.js` (`quranPool(…, nums)`, `buildPool(…, nums)`: skip `random-number` and
`which-number` when falsy), `core/srs.js` (`askable(qid, K, nums)`: a `…/(random|which)-number/…` id, verse or exam
form, is askable only with `nums`), `pages/random.js` (the chip in the folded settings, group «أنواع الأسئلة»;
`prefs.nums`; the count line and the set follow it; the review passes it), `pages/hub.js` (reads `random:prefs` for
the due count), `core/strings.random.ar.js` («أسئلة أرقام الآيات والأبيات»), `pages/quiz.js` (the `ROUNDS` order only),
the `rounds` arrays of `site/data/exams/*.json` and their writer (`tools/write-outlines.mjs`, the poems' importer) so
the number rounds stand last, `tests/unit/logic.test.mjs`, `tests/unit/srs.test.mjs`, `tests/e2e/random-span.test.mjs`,
`review.test.mjs`, `quiz-drills.test.mjs`.
- TST-162 (unit): `quranPool` over juz' 30 without `nums` holds only `next`; with it, the three kinds as today;
  `buildPool` for a poem the same; `askable('q/2:5/random-number', K)` is false, with `nums` true; RND-13's equal
  share per material still holds with the numbers off. (Playwright): a new profile's set over Al-Kahf has no number
  card and the count line equals the pool; the chip pressed → a new set has them and `random:prefs.nums === 1`; an
  old profile (seed `random:prefs` without `nums`, one due `q/2:187/random-number` event, a set in progress holding a
  number card): the set in progress still shows its card, the hub's due count leaves the event out, «سجلي» still
  lists it, and with the chip on the review asks it; the chip is a 44 px target, the focus stays on it, nothing above
  the count line moves (RND-16's rule); E and Q show the three number tabs last and a saved `round` of one of them
  is restored.
- If Q1 = (ب): also hide the three tabs on E and Q while `nums` is off (a saved `round` of one falls back to
  «أكمل بعد الآية»), and the switch moves to «الإعدادات» as the one place. If (ج): skip the step; step 4's ladder is
  then what eases these cards.

### Step 4 — «تلميح» (EX-48; TST-163) — after Q3
Files: new `site/assets/js/core/hint.js`, `site/assets/js/types/generic.js`, `types/next.js`,
`types/random-number.js`, `core/strings.ar.js`, the `ctx` objects of `pages/exam.js` (l. 108), `quiz.js`
(`writtenCard`, `nextCard`) and `random.js` (`t.render(q, { corpus, meta, hint: 1 })`), new `tests/e2e/hint.test.mjs`.
- `hint.js`: `html(q, ctx)` → `''` unless `ctx.hint` and `q.answer[0]` begins with a ref (its own, or the first of its
  `chain` / `refs`); else `<div class="row"><button class="btn" data-hint="<qid>">` «تلميح» / «تلميح آخر» + the
  hints given so far, each `<p class="muted">`; the level per qid in a module `Map`; one delegated `click` listener
  on `document` raises the level and rewrites that block only (no page redraw, no scroll). Levels: [page cue — only
  for `random-number` of a verse, when `ctx.meta`] → first word (`ref:1-1` through `refHtml`) → first three words
  (the whole answer when it has three words or fewer: then this level is left out). After the last level the button
  is removed. Strings: «تلميح», «تلميح آخر», «تبدأ الإجابة بـ», «في صفحة N، وهي أول آية فيها / آخر آية فيها / في
  وسطها».
- `makeType`'s `render` and the two custom ones append `hint.html(q, ctx)`.
- TST-163 (Playwright, 390×844), on E, Q (made and written), R, V for 2:187 and on R for `q/2:187/random-number`:
  the first tap shows one word equal to the answer verse's first word (`sourceOf`), the second its first three, then
  no button; for the number card the first hint names page 29 and «أول آية»; the `top` of the tapped button, of the
  card and of its prompt are the same before and after each tap; a grade or a recitation result redraws the card
  with its hints still there; «اكشف الإجابة», the grades, `rc.words` (the next verse only) and the stored event
  (`snap.prompt`, `answerRefs`) are what they were; `history/` shows no «تلميح»; a Tuhfa card («البيت التالي») gets
  the first word of the bayt; axe on a hinted card; `dead-css.test.mjs` green; TST-60 (`feel.test.mjs`) green.
- NFR-FEEL-01/03: a tap answers at once, nothing above the thumb moves (the hint is under the button; what is under
  it moves down by the hint's line, as a reveal does today).

### Step 5 — the finished span (QZ-25; TST-164 a–c) — after Q5
Files: `site/assets/js/pages/quiz.js` (the foot row of the made round, l. 395), `core/strings.quiz.ar.js`
(«أتممتَ <المدى>.», the unit's name from `unitShort`), `tests/e2e/quiz.test.mjs`.
When every asked verse of the span has a grade: above the foot row, `<div class="banner good" role="status">` with
the span's name, the tally's three counts and, unless the span ends the mushaf, a `.btn.primary` to the next unit of
the same kind (`from = to = b + 1`; the span picker, the address and «تابِع من حيث توقفت» follow as for any change
of span). TST-164: (a) page 29 with three of four graded: no banner; the fourth graded: the banner is there, the
graded card's `top` did not move, the counts are right; (b) a reload shows it; clearing a grade removes it; (c) its
button opens page 30 with `?by=page&from=30&to=30` and the rounds in view; page 604 / sura 114 / juz' 30 / rub' 240:
no button; by rub', sura and juz' the name is right.

### Step 6 — easy first (RND-20; TST-164 d) — after Q6
Files: `core/random-logic.js` (`orderSet`), `tests/unit/logic.test.mjs`. `next` and `pages` before the other kinds,
the existing rule inside each part. TST-164 d: for 200 dealt sets over Al-Baqarah the first third holds no
«المتشابهات», «الكلمة المتكررة», «من وسط الآية» or number card while an easier one is left; the set's ids are the
same multiset as before the ordering; RND-06's test stays green.

### Step 7 — requirements, map, tables (docs only)
`docs/REQUIREMENTS.md` (the ids of §5 with the owner's words and dates, the amended sentences, TST-159/161–164 in
§9.2), `README.md` (Arabic map: one sentence under «اليوم» — the random exam asks no verse numbers unless chosen,
and every question offers «تلميح»; English map: `prompts` and `random` lines, the `budget` line's new numbers),
`TRACEABILITY.md`, `CONTENT-TODO.md` (the 14 look-alikes without a tip, for the owner's review).

## 7. Risks, and what cannot be tested here

- **Which round he meant** is a reading of seven words; Q2 settles it. If he meant a third thing, steps 2–3 still
  stand on the numbers above.
- With the numbers off, a random set outside Al-Baqarah's first eight rub's is «أكمل بعد الآية» only: fair, but one
  kind. The «later» item is the cure; say so when asking Q1.
- The count line gives away how many places there are: meant. Its two verse numbers are numbers too — of the range,
  not of the answer.
- A hint makes «صحيح» easier to give oneself; the grade is his own as always. Whether a hinted answer should count as
  «متردد» is not decided here (it would touch DATA-41).
- The ladder's first word can be a verse's common opening (a «و» word): little help on some cards; the second hint
  covers it.
- `hint.js` listens on `document`: it must not swallow a tap meant for the page (it handles `[data-hint]` only).
- The round order changes in twelve exam files: a test pins EX-04's order today and must be updated in the same pass.
- Both plans edit the same three pages: the lead sequences them; the bytes above assume the other plan ends near
  where the tree stood.
- Not testable here: the feel of «تلميح» under a real thumb on an iPhone (Safari's bars), the real microphone on a
  hinted card, whether the count line reads well aloud for a questioner holding the mushaf, the reciter's audio
  (trial address only).

## 8. Owner decisions — one at a time, each with its picture, in this order

**Q1 — أسئلة الأرقام** (`num-today.png`).
في الاختبار العشوائي، لو اخترت سورة الكهف مثلًا: من كل ١٥ سؤال، ٥ بيطلعوا رقم بس («اقرأ الآية رقم ١٨٧») و٥ «ما رقم
هذه الآية؟». نعمل إيه؟
- (أ) مايطلعوش في الاختبار العشوائي ولا في مراجعة الأخطاء إلا لو انت شغّلتهم بزرار، ويفضلوا موجودين كجولات في آخر
  القائمة للي عايز يتمرن عليهم. **(المقترح)**
- (ب) يختفوا من كل حتة إلا لو شغّلتهم من الإعدادات.
- (ج) يفضلوا زي ما هم، ونضيف لهم «تلميح» بس (صفحة الآية ومكانها في الصفحة).

**Q2 — «الكلمة المتكررة»** (`rw-today.png` ثم `rw-after.png`).
لما قلت «كلمة من النص في منها كتير»، تقصد السؤال اللي في الصورة الأولى؟ كلمة واحدة ومطلوب كل مواضعها (الكلمة دي
موجودة ١٣٣ مرة في المصحف و١٨ مرة في البقرة، والمطلوب ٤ مواضع بس). المقترح في الصورة التانية: السؤال يقول «وردت في ٤
مواضع، بين الآيتين ٥ و٣٩».
- (أ) أيوه ده اللي أقصده، والحل ده كفاية. **(المقترح)**
- (ب) أيوه، وكمان شيله من الاختبار العشوائي وخليه جولة لوحده بس.
- (ج) لا، أقصد سؤال «من وسط الآية» (`mid-today.png`).

**Q3 — «تلميح»** (`next-hint.png`، `num-hint.png`).
نضيف زرار «تلميح» تحت كل سؤال؟ أول ضغطة تديك أول كلمة من الإجابة، تاني ضغطة أول ٣ كلمات، وبعدها «اكشف الإجابة».
وفي سؤال الرقم أول تلميح يقولك الآية في صفحة كام ومكانها فين.
- (أ) أيوه. **(المقترح)**
- (ب) لا.

**Q4 — «من وسط الآية»** (`mid-today.png`).
السؤال ده بيديك كام كلمة من نص الآية ويطلب منك تقرا الآية من أولها (يعني ترجع لورا حوالي ١١ كلمة). نخليه إزاي؟
- (أ) زي ما هو، ومعاه «تلميح» يديك أول كلمة في الآية. **(المقترح)**
- (ب) نقلبه: تكمّل من الكلمات دي لآخر الآية (زي ما الشيخ بيسأل في المسابقات).
- (ج) نشيله من الاختبار العشوائي ويفضل جولة لوحده.

**Q5 — لما تخلص صفحة** (`done.png`).
لما تجاوب كل آيات الصفحة (أو الربع أو السورة) في «اختبار أي مدى»، يظهر في الآخر «أتممتَ صفحة ٢٩» ونتيجتك وزرار «صفحة
٣٠ ←».
- (أ) أيوه. **(المقترح)**
- (ب) لا.

**Q6 — الترتيب** (no picture: nothing changes on a card).
الاختبار العشوائي يبدأ بالأسئلة الأسهل («أكمل بعد الآية») وبعدين المتشابهات والباقي؟ مثال: من ١٥ سؤال، أول ٥ يبقوا
«أكمل»، والمتشابهات تيجي بعدهم.
- (أ) أيوه. **(المقترح)**
- (ب) لا، خليه عشوائي خالص.

Nothing here costs money, publishes audio or changes an account.

## 9. The owner's answers (2027-01-02, in chat, one question at a time with its picture)

| Q | Shown | His words | Decided |
|---|---|---|---|
| 2 «الكلمة المتكررة» | `rw-today.png`, `rw-after.png`, explained with «أولئك …» | «اه» (yes, this is the question he meant by «كلمة من النص في منها كتير») | P2: the card says the count and the verses. Stays in the random exam. |
| 1 number questions | `num-today.png` | «ا و ج مع بعض» | P1 (out of the random exam and the review unless switched on; the tabs stay, last) AND the hint for them (page and place). |
| 3 «تلميح» | `next-hint.png` | «فكرة حلوة» | P4 on every question kind alike. |
| 4 «من وسط الآية» | told, not asked: stays as it is; the hint gives the verse's first word; the two non-unique prompts are lengthened (P3) | no objection yet | P3 + the hint. Revisit if he says otherwise. |
| 5 finished span | `done.png` | «حلو» | P5. |
| 6 easy first | example in words | «ايوة» | P6. |

Standing wish behind this plan (2027-01-01): «دايما خلينا متسقين و بلاش اسئلة تعجيزية في الاختبارات .. عايز تجربة مشوقة و جذابة».
Step 1 (EX-45 / TST-159: the clause rule on «نهاية الموضوع» and «الصفحات») was already decided: «ايوه».
All steps start after the folding-cards work (`2027-01-01-answered-cards-length.md`) is pushed.
