# Answered cards: «أخفِ» everywhere, shorter pages, cards that do not run together — plan (2027-01-01)

Planner's plan for the developer (a smaller model, one step per pass). Branch `v1` at `9cbbad6`, clean tree. No app
code here. Everything below was measured on 2027-01-01 on a build (`node tools/build.mjs --out /tmp/kh-plan11`) in
Chromium at 390×844, dark, the Hafs face; with a stand-in speech model (as the trial has one: each card carries
«سمّع الإجابة», 69 px). Scripts: `/home/claude/shots/len/scripts/`. Pictures: `/home/claude/shots/len/`.

## 1. Goal — the owner's words (2027-01-01, after QZ-23 / EX-44 reached the trial)

- «هو في زرار اخف الاجابة؟»
- «طب و من ناحية سهولة الاستخدام؟ الاسئلة و الاجابات بتبقى طويلة و سكرول كبير و بتدخل في بعض».
- Standing: «خليك دايما كونسيستنت» (2026-12-27, NFR-FEEL-11).

So: (a) an answer can be hidden again on every card; (b) a page of answered cards is not a long scroll; (c) the
reader sees where one question ends and the next begins.

## 2. What exists today (read and measured)

**The four cards.**
| Card | File | Shown at once | Open is | «أخفِ» | Kept |
|---|---|---|---|---|---|
| «اختبار أي مدى», made «أكمل بعد الآية» | `pages/quiz.js` `nextCard` (l. 364) | 8 per batch (`BATCH.next`; page 29 has 4 verses) | `deck('next').open[i] || grades[verse]` — **a graded card is always open** | **none** (l. 372–374: the button is replaced by the answer) | `quiz` (deck), `quiz:g` (grade per verse, QZ-05) |
| «اختبار أي مدى», written rounds | `quiz.js` `writtenCard` (l. 245) | the whole round | `wopen[q.id]` (memory only; a grade sets it) | yes | `exam:<id>` grades |
| the exams | `pages/exam.js` `questionHtml` (l. 106) | the whole round (13–18 in «أكمل بعد الآية») | `st.open[q.id]` (EX-09, saved) | yes | `exam:<id>` |
| random exam and review | `pages/random.js` `questionView` (l. 196) | **one card**, then «التالي» | `revealed` (memory) | yes | `random:current` / `review:current` |

The reveal's no-jump code (`stood` / `back`) and `rc.showAnswer` (EX-44) are in `exam.js` l. 396–403, `random.js`
l. 272–277, `quiz.js` l. 482. `core/rec-card.js` l. 16–23 already folds a recitation result when the reader taps
elsewhere and moves the page so that what is under the finger stays (REC-11) — the precedent for option B.

**Page heights (px; the document, 390×844).**
| Page | Cards | Nothing revealed | All revealed | Longest card |
|---|---|---|---|---|
| quiz, page 48 (2:282 alone) | 1 | 1,221 | 2,704 | 256 → **1,738** |
| quiz, pages 47–49 | 8 | 3,405 | 8,344 (graded too: 8,606) | 1,738 |
| quiz, page 29 (2:187–190) | 4 | 2,288 | 4,553 (graded too: 4,684) | 1,146 |
| quiz, page 3 (ordinary) | 8 | 3,459 | 5,940 | 715 |
| quiz, page 590 (short verses) | 8 | 3,302 | 5,136 | 661 |
| exam `baqarah-1`, «أكمل بعد الآية» | 13 | 5,694 | **10,736** | 979 |
| exam `baqarah-4`, «أكمل بعد الآية» | 18 | 7,733 | **15,154** | 1,033 |
| exam `baqarah-1`, «نهاية الموضوع» / «الصفحات» | 7 / 8 | 3,384 / 3,859 | 5,440 / 5,467 | 753 / 675 |
| random exam, 2:282 / 2:187 / 2:6 | 1 | 944 / 998 / 998 | 2,422 / 1,830 / 1,291 | 1,825 |
| review, 2:282 / 2:187 / 2:6 | 1 | 882 / 936 / 936 | 2,360 / 1,768 / 1,229 | 1,825 |

(Without a speech model every card is 69 px shorter. A grade adds its badge: 33 px in the quiz card.)
So a revealed page is 1.6–2.2 screens **per card**: 5.4 screens for four cards of page 29, 18 screens for
`baqarah-4`'s round. On the random exam and the review the length is one card's, and «التالي» is right under the grades.

**Where two open cards meet** (`today.png`): 10 px between cards in the quiz, 12 px in the exam (`.stack`'s gap and
the card's own); each card has a 1 px border and a side stripe in the grade's colour. Inside a card the same verse
stands twice (the question box, then «الآية كاملة»), and the next card's question box looks like the answer above
it: nothing but 10 px says «a new question». In the middle of a long card (`today-mid-card.png`) no question number
is on the screen at all.

**Budgets (the build's table, 2027-01-01, at `9cbbad6`).** CSS 45,596 of 46,080 — **484 B free**; JS `quiz.js`
142,454 of 153,600 — **11,146 free**; `random.js` 14,148 free; `exam.js` 21,288 free; precache of the full build
2,029,781 of 2,097,152 — **67,371 free**, floor 51,200 (16,171 above it).

**Missing:** «أخفِ» on the quiz's made card; any way for an answered card to take less room; a clear border between
cards. Ids: highest in use QZ-23, EX-44, TST-158, VIS-07; **EX-45 and TST-159 are held** by the unanswered Q1 of
`2027-01-01-next-verse-context.md` — not reused here.

## 3. The options (each drawn on the built page: quiz, page 29, four cards revealed, two graded)

`compare-whole-page.png` shows the whole page of each, side by side: today 4,618 px · A 4,826 · B 2,905 · C 4,052 ·
C2 3,768 · D 4,697 · A+B+D 3,089.

| | What | Pictures | Page 29 | Fixes |
|---|---|---|---|---|
| today | | `today.png` (two cards meet), `today-top.png`, `today-mid-card.png` | 4,618 | |
| **A** | «أخفِ» on the quiz card, in the same row as on the exam card (`ref-exam-today.png`) | `A-hide-button.png`, `A-hide-button-top.png` | 4,826 (+52 per card: the button's line) | his first question |
| **B** | a graded card folds to one block: number, «ما بعدها؟», the grade, the question's first line, «افتح» (133 px) | `B-graded-cards-fold.png` | 2,905 with two of four folded; 4 × 133 when all are | the long scroll; the cards running together (one card open at a time) |
| **C** | a long «الآية كاملة» (over 4 lines) shows its last two lines after «…»; a tap shows it whole | `C-long-verse-last-lines-top.png`, `C-long-verse-last-lines.png` | 4,052 | long verses only |
| **C2** | the same, closed to its heading «الآية كاملة ＋» | `C2-long-verse-closed-top.png` | 3,768 | long verses only |
| **D** | 32 px between cards and a thick top edge in the grade's colour; and (second picture) the question's number stays at the top of the screen while its card is read | `D-separation.png`, `D-separation-top.png`, `D-sticky-number-mid-card.png` | 4,697 | the cards running together |
| A+B+D | together, without the sticky number | `ABD-together.png` | 3,089 | all three |

**What combines.** A with anything. B needs A's model (a card is closed, open or folded) and makes C nearly
needless: the long verse is on the screen only while its card is worked on. C and C2 exclude each other. D with
anything; with B its spacing matters less but still marks the border of the one open card.

**Seen while drawing C:** its two last lines are the words of the question box right above them (`C-…-top.png`: «…
كذلك يبين الله آياته للناس لعلهم يتقون» twice). C2 says the same with less. And C takes back, for long verses, what
the owner chose this morning («كشف الايتين», then «الصفحة تنزل لوحدها»). Over 4 lines is about over 24 words: 609 of
the 6,206 asked verses, 87 of Al-Baqarah's 285.

### What each does

**A — «أخفِ» on the quiz card.**
- §7.0: the row «أخفِ» + grades is under the answer, as on the other three cards; «أخفِ» puts the card back where it
  stood (the `stood` / `back` code of `exam.js`, to be shared). Nothing is lost: the grade stays.
- NFR-FEEL-11: removes today's difference — the one card without it.
- Stored: `quiz:g` untouched. «Open» stops meaning «graded»: `deck.open[i]` alone says it (a grade sets it, as
  `recHost.grade` does today). A card graded on another day or in another span is then **not open** when the page
  is drawn — with A alone it is the closed card with its badge and «اكشف الإجابة».
- Recitation: marks are kept in `st.rec`; a hidden card keeps its «النتيجة» fold as the exam card does.
- Bytes (estimate): `quiz.js` about +250 (→ about 10,900 free); CSS 0 (`.row`, `.btn` exist); precache about +250.

**B — a graded card folds.**
- The brief's form — fold **at the grade tap** — breaks §7.0 three ways: the pressed button vanishes under the
  finger, so a wrong tap («خطأ» meant «متردد») needs an extra tap to mend; a grade set by the voice check would
  fold the word marks the reader is about to read (REC-05); a second tap in the same place lands on the folded card
  and opens it. Proposed instead (Q2 asks him): **the card being worked on never folds; every other graded card
  is folded** — it folds when the reader taps anything in another card, and on a fresh draw of the page. The
  tapped card keeps its place on the screen (the page is moved by what folded above it — REC-11's rule).
- «The next question comes into view»: already true — the next card starts 10 px under the grades; with the fold
  it is still there and the page above it is short.
- NFR-FEEL-11: one rule for the four cards. On the random exam and the review there is no other card, so nothing
  folds there; the rule is the same and a test says so.
- Stored: no new key. Folded = graded and not open and not the card in hand (`hot`, memory only). Quiz: `quiz:g`
  untouched, `deck.open[i]` as in A. Exam: `st.open` as today (a graded, hidden card is drawn folded instead of
  363 px closed). Written quiz cards: `wopen`. A reload shows every graded card folded, an ungraded revealed one open.
- Folded card: `.qtop` (number, ask, the grade badge, «افتح») + the question box cut to its first line. A tap
  anywhere on it opens it (answer, marks, grades, «أخفِ»). «أخفِ» on a graded card in hand gives the closed card;
  it folds when he goes on.
- Recitation: a card being recorded or checked is the card in hand. Its result stays in `st.rec` and is there when
  the card is opened. The answer's audio goes on when its card folds (the bar at the foot stays).
- Bytes (estimate): `core/rec-card.js` about +450 (in `quiz.js`, `random.js`, `exam.js`), `strings.ar.js` «افتح»
  about +40 (every page), `quiz.js` about +300 more, `exam.js` about +250 more; CSS about 70 B (the one-line cut)
  or 0 (set by JS, below); precache about +1,150.

**C / C2 — a long «الآية كاملة» folded.**
- §7.0: the reveal is shorter, so `showAnswer` (EX-44) rarely has to move the page; opening the verse pushes the
  answer and the grades down under the finger's line (as any reveal does).
- NFR-FEEL-11: in `types/next.js` `asked`, so the four cards get it at once. State: none kept (closed at every draw).
- Recitation and audio: untouched (`q.answer`).
- Bytes (estimate): `types/next.js` about +300 in every graph with the registry; CSS 0 for C2 with `details.more`
  (exists), about 90 B for C; precache about +300.

**D — separation.**
- §7.0 and state: nothing. NFR-FEEL-11: `.q` is every card on the four pages.
- The sticky number stands under the sticky round tabs (57 px): two bars take about 100 px of the 664 px an iPhone
  leaves. It cannot be tried here on Safari.
- Bytes (estimate): spacing and edge about 60 B of CSS (→ about 424 free); the sticky number about +110 B (→ about
  314). JS 0. Precache the same bytes.

**Together (A + B + D's spacing), estimate:** `quiz.js` about −1,050 → about **10,100 free**; `random.js` about
−500 → 13,650; `exam.js` about −750 → 20,540; CSS about −130 → about **354 free**; precache about −1,550 → about
**65,800 free** (14,600 above the floor). These are estimates from the size of the code described: the developer
reads the build's table after each step, writes the real numbers in this file and the pull request, and **stops
and reports** if `quiz.js` has fewer than 9,500 B free, the CSS fewer than 250 B, or the precache fewer than
64,000 B. No limit or floor changes.

**Where bytes can be found if needed** (candidates, not yet measured): CSS — B's folded card from existing classes
only, its one-line cut set by `rec-card.js` through `el.style` (the page's CSP allows it: the pictures were made
so; `pages/mushaf.js` is the precedent, NFR-PERF-03); `.rec-d > summary` and `details.more > summary` (app.css
l. 380, 480) repeat four declarations. JS — `quiz.js` `nextCard` and `writtenCard` draw the same row after step 1:
one function for both.

## 4. Recommendation

**A + B (folding when he goes on, not under the finger) + D's spacing; no C, no sticky number.** A is owed by
NFR-FEEL-11; B is the only option that shortens every page (C touches a tenth of the verses and reverses this
morning's choice); D's spacing costs 60 B and answers «بتدخل في بعض» for the one card left open.

## 5. Steps (after the owner's answers; tester after each; one push at the end)

New ids: **QZ-24** (A), **EX-46** (B), **VIS-08** (D), **TST-160**. Amended: EX-09, EX-44 (one line: the fold
does not trigger `showAnswer`), NFR-FEEL-11 (the exam cards' paragraph), QZ-04/QZ-05 if a sentence there says a
graded card shows its answer (grep before writing).

### Step 1 — «أخفِ» on the quiz's made card (QZ-24; TST-160 a–c)
Files: `site/assets/js/pages/quiz.js`, `site/assets/js/core/rec-card.js`, `tests/e2e/quiz.test.mjs` (or a new
`tests/e2e/cards-fold.test.mjs`).
- `nextCard`: `open = !!deck('next').open[i]`; the open card ends with the exam card's row: `.row` > «أخفِ»
  (`data-open`, `aria-expanded="true"`) + `grades3`. The button setter `d.g` sets `open[i] = true` with a grade.
- The `d.open` handler toggles, with the exam's no-jump code moved into `rec-card.js` as one function (say
  `rc.keep(el, draw)`: the card's top before and after) and used by `exam.js` and `random.js` too — only if the
  table shows it gives bytes back; else copy the two lines.
- TST-160 a: reveal → «أخفِ» is there, `aria-expanded`; tap → the answer is gone, the badge and `quiz:g` stay, the
  card's top did not move (±1 px), focus on «اكشف الإجابة». b: grade, reload → grade kept; an older profile (`quiz:g`
  seeded, no `open`) draws without error. c: `same-kind.test.mjs` (TST-146) gets the row: the four cards have
  «اكشف الإجابة / أخفِ» with the same label and the same `aria-expanded`.
- Budgets: `quiz.js` about +250; CSS 0. Offline: no new read. Map: nothing new, no new name.

### Step 2 — graded cards fold (EX-46; TST-160 d–j) — if Q1 = yes; the moment by Q2
Files: `core/rec-card.js` (the folded card's markup and the «card in hand» rule, once), `core/strings.ar.js`
(`open: 'افتح'` beside `hide`), `pages/quiz.js` (both cards), `pages/exam.js`, `pages/random.js` (uses the same
function; nothing folds), the e2e file.
- TST-160 d (quiz, page 29, and exam `baqarah-1` «أكمل بعد الآية»): reveal and grade card 1; it stays open; tap
  «اكشف الإجابة» on card 2 → card 1 is folded (no `.ans`, no grade buttons; its badge, its number, «افتح»,
  `aria-expanded="false"`), card 2's top on the screen is where it was (±1 px), then EX-44's move to the answer.
- e: the folded card is at most 160 px; a tap on it opens it with the answer, the marks and the pressed grade, and
  its top does not move; the grade can be changed and taken back as today.
- f: a wrong grade is mended in one tap while the card is in hand (tap «خطأ», then «متردد»: one event each, the
  last one stands).
- g: reload → graded cards folded, an ungraded revealed card open, nothing scrolled; page 29 all graded is under
  1,500 px (today 4,684); `baqarah-4`'s round all graded under 4,500 px (today 15,154+).
- h: voice (`quiz-voice.test.mjs`'s stand-in): after a recitation the card is open with its marks and does not
  fold; it folds when another card is tapped; opened again, the marks are there. A recording in another card is
  not stopped by the fold.
- i: stored state: `quiz:g`, the events, `exam:<id>.grades` equal to a run without folds; a profile saved before
  (grades, `open`) reads back, graded cards folded.
- j: random exam and review: grade → the card stays whole, «التالي» in view; no folded card ever. Axe on a folded
  card; keyboard: «افتح» is a button and takes the focus after the fold of a card that had it.
- `feel.test.mjs` (TST-60) green; no sideways scroll at 390 px.
- Budgets: as §3; CSS 0 or about 70 B. Offline: nothing read. NFR-FEEL-03: d, e, g. NFR-FEEL-11: d on both pages, j.

### Step 3 — the border between cards (VIS-08; TST-160 k) — by Q4
Files: `site/assets/css/app.css` (compact: the budget has 484 B), `tests/e2e/visual.test.mjs` if it pictures cards.
- TST-160 k: the distance between two cards is at least 24 px on quiz, exam; the top edge of a graded card has the
  grade's colour; `dead-css.test.mjs` green; the CSS line of the build's table ≥ 250 B free.
- The sticky number only if he asks for it (Q4 b): then also: at 390×844 in the middle of a revealed 2:187 the
  card's number is on the screen under the tabs, and nothing is drawn over a button.

### Step 4 — requirements, map, tests' table (docs only)
`docs/REQUIREMENTS.md`: QZ-24, EX-46, VIS-08 with the owner's words and answers; EX-09 and NFR-FEEL-11 amended;
TST-160 in §10. `README.md`: one sentence in the Arabic map under «القرآن الكريم» («البطاقة التي قيّمتها تُطوى إلى
سطر فيه رقم السؤال وتقييمه، وتُفتح بنقرة؛ وفي كل بطاقة «أخفِ»») and the `budget` line's new numbers.
`TRACEABILITY.md`. No hub change (NFR-FEEL-09: no new page, no new name; «افتح» and «أخفِ» are the only words).

(C2 only if Q3 = b: `types/next.js` `asked`, a fifth step with its own test: a verse over 4 lines is closed, a tap
opens it in place, 2:6 is shown whole; EX-44 amended with his words.)

## 6. Risks, and what cannot be tested here

- With B a reader cannot keep two answers open side by side (two look-alike verses): he opens one at a time.
- With A alone, a verse graded last week is no longer open when the page is drawn; with B it is folded. Both
  change what «اختبار أي مدى» shows on entry; existing tests that expect a graded card open (`quiz.test.mjs`,
  `quiz-plan.test.mjs`, `persistence.test.mjs`, `next-clause.test.mjs`) are updated by the tester, not weakened.
- The fold moves the page by hundreds of pixels in one frame while the finger is down: right in Chromium (REC-11
  does it today); on iPhone Safari a scroll still gliding may land a frame late (seen for «أخفِ» in EX-44, step 3b).
- The folded card cuts the question to its first line; a written question with a long ask may still take two lines.
- Not testable here: a real thumb on an iPhone (Safari's bars, the glide), the real microphone during a fold, the
  reciter's audio going on after its card folded (no audio in Git: the trial only). For the owner to try: page 29
  and page 48 of «اختبار أي مدى», `baqarah-4`'s «أكمل بعد الآية», five questions of the review.
- Bytes in this plan are estimates except §2's; the build's table after each step is the truth.

## 7. Owner decisions (one at a time, each with its pictures; A is not asked: NFR-FEEL-11 owes it)

**Q1 — pictures `today-top.png` and `B-graded-cards-fold.png` (and `compare-whole-page.png`).**
السؤال الذي قيّمته، هل يُطوى إلى سطر صغير؟ مثال: في صفحة ٢٩ أجبت السؤالين ١ و٢؛ اليوم يبقيان مفتوحين بطول
شاشتين ونصف، وفي الصورة الثانية يصير كل منهما سطرًا فيه «سؤال ١ – صحيح» وأول السؤال، وتفتحه بنقرة.
- (أ) نعم، يُطوى. **(المقترح)**
- (ب) لا، يبقى مفتوحًا كما هو اليوم، ويكفي زر «أخفِ».

**Q2 — only if Q1 = أ; picture `B-graded-cards-fold.png`.**
متى يُطوى؟ مثال: ضغطت «خطأ» في السؤال ١.
- (أ) يبقى مفتوحًا أمامك (لتصحّح التقييم أو تقرأ الإجابة)، ويُطوى حين تنتقل إلى السؤال ٢. **(المقترح)**
- (ب) يُطوى فورًا عند الضغط على التقييم.

**Q3 — pictures `today-top.png`, `C2-long-verse-closed-top.png`, `C-long-verse-last-lines-top.png`.**
الآية الطويلة عند كشف الإجابة. مثال: الآية ١٨٧ من البقرة (١١ سطرًا) ثم إجابتها ١٨٨.
- (أ) تبقى كاملة كما اخترتَ اليوم. **(المقترح، إذا طُويت الأسئلة المجابة)**
- (ب) تظهر مغلقة بعنوان «الآية كاملة ＋» وتُفتح بنقرة، والإجابة تحتها مباشرة.
- (ج) يظهر آخر سطرين منها فقط، وتُفتح كاملة بنقرة.

**Q4 — pictures `today.png` and `D-separation.png`; then `today-mid-card.png` and `D-sticky-number-mid-card.png`.**
الفاصل بين سؤال وسؤال.
- (أ) مسافة أوسع وحافة ملوّنة أعلى كل سؤال (الصورة الثانية). **(المقترح)**
- (ب) مثل (أ)، ومعها رقم السؤال يبقى ثابتًا أعلى الشاشة وأنت تقرأ إجابة طويلة (الصورة الرابعة).
- (ج) يبقى كما هو.

Nothing here costs money, publishes audio or changes an account.

## 8. Built (2027-01-02, steps 1–4, then the reviewer's and tester's fix round; not committed)

Answers: Q1 yes, Q2 as proposed («تمام زي ماقلت»), Q3 unchanged, Q4 (أ) («ا تمام»). Final build (trial) against `9cbbad6`:

| budget (bytes free) | at `9cbbad6` | after | stop line |
|---|---|---|---|
| CSS | 484 | **318** | 250 |
| `quiz.js` | 11,146 | **9,578** (9,502 before the title mark was removed, 2027-01-02) | 9,500 |
| `random.js` | 14,148 | 12,749 | |
| `exam.js` | 21,288 | 19,814 | |
| `plan.js` | | 28,639 | |
| precache, full build | 67,371 | **66,271** (66,195 before) | 64,000 |

Release build (`--strict`): 108.6 KB of the precache budget free. The folded card is made from the drawn card
(`rec-card.js` `tidy`), not by the pages. «page 29 all graded» is under 1,700 px, not under 1,500: the picker above the
cards is 725 px alone.

Changed by the fix round: no `paddingTop` room (a card that cannot fold in place stays open); a card whose audio plays
stays open; the folded card is one row and one line (the question's end), cut between words; the exams' round switch and
reset fold all.

Known, not done:
- at 320 px the title of a folded card keeps only its first word or two, sometimes only «…»;
- focus after «افتح» goes to «أخفِ», which can be below the screen; the folded cards' buttons share the name «افتح»
  (neither fits in `quiz.js` above its stop line);
- a graded card hidden by «أخفِ» has no grade buttons, while a closed exam card has;
- a «سجلي» link lands on a folded card without highlighting it;
- no «open all answers» control.
