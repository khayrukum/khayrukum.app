# «خطة الحفظ» — a general memorization plan (design)

> Status: **design draft for the owner, 2026-12-05.** Nothing here is built. It replaces «خطة التثبيت»
> (PL-01…15, DATA-30) once the owner has answered section 8.
> Owner's request: a general plan instead of the Al-Baqarah consolidation plan, scientific, built on the latest
> studies and theories, that handles the far memory, the near memory and the new memorization.
> Every Arabic string below is a proposal in فصحى. Guidance texts written by us (steps, tips, rules) are
> «من إعداد الموقع · لم يُراجَع بعد» (CNT-01) until reviewed. No Quran text is typed in this document: where the
> app shows Quran words they come from Tanzil through `[[q:sura:aya:words]]`.

Contents: 1 summary · 2 the evidence · 3 the plan · 4 use of existing features and what is new · 5 data model,
requirements (PLN-xx) and migration · 6 the «اليوم» screen · 7 phasing · 8 open questions · 9 sources.

---

## 1. Summary

- **Unit:** the page of the Madinah mushaf (604 pages, D-3). A page is learned in small chunks of whole verses,
  recited in contiguous runs, and joined to its neighbours («الربط»). Rub', hizb and juz' are groupings of pages.
- **Three tracks**, the classical سبق / سبقي / منزل:
  «الجديد» (the page being learned), «القريب» (pages learned in roughly the last 30 days, recalled often),
  «البعيد» (everything older, recalled on a schedule).
- **One memory model per page** (strength «الثبات» in days, difficulty, date of last recall) in the spirit of
  FSRS. It decides when a near page comes back, which far pages are due, and when a page is promoted or sent
  back. It is fed by evidence the app already produces, weighted by how trustworthy it is: voice check and
  partner > questions the app corrects > the reader's own grade.
- **A traditional safety net on top of the model:** every far page is recited at least once every cycle
  (default 30 days) whatever the model says, because research on verbatim memory of long texts over years is
  thin and tradition is unanimous about regular review.
- **New memorization is gated** by the health of the near and far tracks («القديم قبل الجديد»), and its pace is
  what the reader's daily minutes can sustain. Three presets: «خفيف» ≈ 20 min, «معتدل» ≈ 40 min, «مكثّف» ≈ 75 min.
- **No calendar to fall behind.** Each day's work is computed from the state of the pages. After missed days
  the plan pauses new pages, starts with the most fragile ones and spreads the backlog.
- **Weekly «جلسة التسميع»** with a partner (Friday by default) stays; its result is the strongest signal.
- **Nothing is lost:** `plan:baqarah` is kept, and its weeks, results and mistakes seed the new plan.

---

## 2. The evidence

Each row says what is known, how strong it is, and what the plan takes from it. Sources are in section 9; all
were looked up for this document (2026-12-05). Where I could read only an abstract or a secondary description,
section 9 says so.

### 2.1 Memory research

| Topic | What the research says | Strength for our case | What the plan takes |
|---|---|---|---|
| **Spacing** | Repetitions spread over time give far better long-term retention than the same repetitions massed (Cepeda et al. 2006, a meta-analysis of 317 experiments). The best gap grows with how long you want to remember: about 10–20 % of the retention interval, shrinking in proportion as the interval grows (Cepeda et al. 2008, 1,350 learners, retention up to a year). Spaced *retrieval* beats massed retrieval with a large effect (Latimier et al. 2021, g ≈ 0.74). | Strong and general. Mostly word pairs, facts and short texts, delays of days to a year. | Repetitions of a page are spread over days and weeks, never done as one block. |
| **Expanding vs fixed intervals** | No reliable difference in final retention (Latimier et al. 2021, g = 0.03; Karpicke & Roediger 2007 found equal spacing better after two days, and that what matters is a first recall that is not immediate). Expanding intervals keep more of the material recallable *during* the learning period, with equal retention at the end (Kang et al. 2014). | Good. This contradicts the popular belief that gaps "must" grow. | Expanding intervals are used for efficiency, not as a law. A fixed traditional cycle is not "unscientific"; we keep one as the safety net (3.5). |
| **Retrieval practice (testing effect)** | Recalling from memory strengthens memory more than re-reading (Roediger & Karpicke 2006; Karpicke & Roediger 2008; meta-analysis Rowland 2014). Already in 1917 Gates found that the more of the study time is spent *reciting* rather than reading, the better the retention. Speaking aloud also helps relative to silent reading (the production effect, MacLeod et al. 2010). | Strong. Directly applicable: recitation without the mushaf *is* retrieval practice. | Every counted repetition is an attempt without looking. Reading and listening prepare and correct; they do not count as review. |
| **Successive relearning** | Recall to a criterion in the first session, then relearn to one correct recall in several later spaced sessions. About 3 correct recalls at first learning and 3 or more later sessions was the efficient combination (Rawson & Dunlosky 2011). | Good, closest lab analogue of سبق + سبقي. | Day-0 criterion (3 clean recalls per chunk) and the near ladder (3.4). |
| **Desirable difficulties** | Conditions that make practice feel harder (spacing, retrieval, variation) improve long-term retention; ease during practice is a poor guide (Bjork & Bjork 2011). Harder successful retrievals strengthen more (Pyc & Rawson 2009). | Good as a principle; "how hard" is not quantified for our material. | Reviews are timed for when recall takes effort but still succeeds; scaffolds (first letters, fading) are removed step by step. |
| **Interleaving** | Mixing helps mainly when the task is telling similar things apart; for other material the effect is small or negative (Brunmair & Richter 2019). | Good, but it does **not** say "shuffle your pages". | Pages are recited in mushaf order (the chain matters). Mixing is used only for look-alike verses (rule 6) and for random-start questions. |
| **Overlearning** | Continuing to repeat after the first perfect recall helps for a few weeks, then the benefit fades; the same time spread over later days retains more (Driskell et al. 1992; Rohrer et al. 2005). | Moderate. Studied on simple material; fluent recitation is partly a motor skill, where extra repetition builds fluency. | A small margin on day 0 (criterion plus one whole-page recitation, plus one before sleep), the rest of the repetitions moved to later days. See 2.3 for the disagreement with tradition. |
| **Sleep and consolidation** | Sleep after learning protects and stabilizes new memories (Diekelmann & Born 2010). Relearning after a night's sleep took about half the practice and gave much better retention a week and six months later than relearning the same day (Mazza et al. 2016). | Moderate to good; effect sizes debated, small samples. | New page in one sitting, a single recitation before sleep, first recall the next morning. Day 0 and day 1 are never merged. |
| **Chunking and serial order** | Working memory holds about four chunks (Cowan 2001), so material is learned in small units and joined. Long verbatim texts are recalled as chains: each unit cues the next; recall starts and stops at natural pause points, and beginnings are privileged (Rubin 1977; Rubin 1995 on oral traditions). | Moderate. The mechanism is well described; training studies on long texts are few. | Chunks of whole verses; cumulative joining; the junction between pages and between rub's is trained and tested on purpose; random-start questions test that a verse can be reached without its chain. |
| **Forgetting curve** | Forgetting is fast at first, then slows (Ebbinghaus 1885, replicated by Murre & Dros 2015). Each successful spaced recall flattens the curve. Knowledge relearned at long intervals can last years (Bahrick et al. 1993: fewer sessions at 56-day gaps retained as well as many at 14-day gaps, over nine years). | Strong qualitatively; exact curves for our material unknown. | A per-page strength that grows with each successful recall, more when the recall was hard. |
| **Schedulers: SM-2, half-life regression, FSRS** | SM-2 (Woźniak, 1987–90) multiplies the interval by an ease factor; simple, hand-tuned. Duolingo's half-life regression (Settles & Meeder 2016) and personalized review (Lindsey et al. 2014: about 16 % better retention than massed and 10 % better than one-size spacing in a real course) estimate memory from logs. FSRS (Ye et al. 2022; built into Anki) models each item by Difficulty, Stability, Retrievability (DSR): stability grows more when difficulty is low, when stability is still small and when retrievability at review was low; after a lapse stability drops but not to zero. | Good for predicting recall of flashcards from very large logs. **Not validated** on page-length recitation. | The DSR structure and the shape of its formulas, with conservative caps and our own starting constants, refitted later from the plan's own log (3.6). |
| **Metacognition and self-grading** | Learners overestimate what they know, especially right after seeing the answer (Koriat & Bjork 2005); judgments made after a delay and after an actual recall attempt are far more accurate (Nelson & Dunlosky 1991); lenient self-scoring leads to stopping too early (Dunlosky & Rawson 2012). | Good. | The grade is asked only after a recitation without looking; self-grades count for less and cannot alone promote a page; external checks are required at intervals (3.6). |
| **Cognitive load and session length** | New learning competes for limited working memory (Sweller 1988). There is no solid number for the best session length for memorizing text. | Weak for specific minutes. | Short blocks (new page in 20–30 min sittings), stated as our choice, with the reader's own timings measured. |
| **Habit formation** | Repeating a behaviour in the same context makes it automatic; median 66 days, range 18–254; missing a single day did not harm the process (Lally et al. 2010). "If situation X, then I do Y" plans raise follow-through (Gollwitzer & Sheeran 2006, d ≈ 0.65). | Good in general. | A fixed anchor chosen at set-up (after a prayer), a minimum version of the day that keeps the habit, no punishment for a missed day. |

### 2.2 Traditional methods of the huffaz

| Method | What it does | Source quality |
|---|---|---|
| **سبق / سبقي / منزل** (Indian subcontinent) | Three daily elements: the new lesson; the recent portion (what was memorized in about the last 20–30 days, or the current juz'), recited daily; the old portion, rotated, its daily amount growing with what is memorized (one description: 5 pages a day up to 3 juz', 10 up to 7, 20 up to 15, 30 up to 20, two juz' beyond). New memorization is refused when the recent portion was not recited well. One to three mistakes per element are tolerated. | A practitioner's detailed description (Qāri Mubashir 2020). Not an academic study. |
| **اللوح** (Mauritania, the mahdara) | The passage is written on a wooden tablet, recited from it many times, recited to the teacher, and only then wiped; earlier tablets are reviewed constantly. | Popular description (Tarteel 2024); ethnographic work exists (Fortier 2003) but I did not read it for this document. Repetition counts quoted online ("hundreds") are anecdotes. |
| **Turkish / Ottoman method** | The mushaf of 20 pages per juz'. The last page of every juz' is memorized first (30 pages), then the page before it in every juz', and so on. Each new page is recited together with the pages already known in its juz', so review is built into every lesson; the stages are called «خام» and «خاص». | Popular description (QuranSheikh); Turkish academic literature exists (Amasya İlahiyat Dergisi, hifz issue 2026) but I verified only one abstract. |
| **«القديم قبل الجديد»** | Shared by all of the above: review of the old comes before the new, and the new stops when the old is weak. | Consistent across sources. |
| **Daily review norms** | A complete hafiz reviews about a juz' a day (a khatma a month); the weekly khatma in seven portions goes back to the Companions (reported in the hadith collections); the Prophet ﷺ urged constant review of the Quran (Ṣaḥīḥ al-Bukhārī, كتاب فضائل القرآن, the hadiths on «استذكار القرآن وتعاهده»). | Religious and traditional authority, not experimental evidence. |

### 2.3 Studies on Quran memorization itself

- **Black, Mushtaq, Baddeley & Kapur (2020)** compared 10 huffaz with matched controls: memorizing the Quran
  did not make them better at learning other material, and huffaz who do not understand Arabic knew the text as
  well as those who do. For us: the skill is specific to the text and built by practice on it; understanding is
  valuable for its own sake but is not a precondition for retention, so the plan does not gate on tafsir.
- **Dzulkifli & Solihu (2018)** describe the methods used in Malaysia (descriptive, no comparison of outcomes).
- Recent work from Indonesia and Malaysia is mostly small (tens of participants), without control groups, or
  qualitative, e.g. Dimyathi et al. (2025, n = 32, a working-memory strategy training) and Muttaqin et al.
  (2026, interviews with six teachers: what keeps memorization firm is daily review built into the day).
- **I found no controlled experiment that compares review schedules for hifz** (fixed cycle vs adaptive, daily
  vs spaced سبقي). Anyone who says an app schedule is "proven" for the Quran is overstating.

### 2.4 Where evidence is weak, and where tradition and research disagree

1. **Transfer.** Almost all experiments use short material and delays up to a year. A 604-page verbatim text
   kept for life is outside what was tested. The plan therefore treats the model as a helper inside limits set
   by tradition, not the other way round.
2. **Massed repetition.** Tradition (the tablet, "repeat it forty times") prescribes heavy repetition on the
   day of learning; research says most of that benefit fades and the time is better spent on later days. They
   agree on the total amount of repetition and on reciting from memory; they differ on *when*. The plan moves
   repetitions to later days and keeps a modest margin on day 0. The owner may prefer the traditional weight
   (question 8.4).
3. **Daily سبقي for a month vs a spaced ladder.** Research does not show daily review to be better than
   well-spaced review, and it costs two to three times as many recitations. Tradition has centuries of results
   with daily review. The plan's default is daily for the first week, then spaced (question 8.3).
4. **How long may a strong page rest?** FSRS would let a very stable item rest for months. For word-perfect
   recitation I found no evidence that this is safe, and a page left for a year is exactly what the hadith warns
   about. Hence the cycle cap.
5. **Self-grading** is the weakest signal, and until now it was the plan's only one.
6. **The best session length, time of day and order** (new first or review first) have no solid experimental
   answer. Tradition favours the early morning for the new lesson.

---

## 3. The plan

### 3.1 Units

| Unit | Role |
|---|---|
| **Page** (Madinah mushaf, `meta.json` `pages`) | The unit of scheduling and of the memory model. One page ≈ 15 lines ≈ 1.5–3 minutes of recitation from memory. It is what the reader sees when he closes his eyes, what the range player and «خريطة الصفحة» already use, and small enough for one grade to mean something. |
| **Chunk** («مقطع») | The unit of first learning: consecutive whole verses up to about 35 words (about 3 lines); a longer verse is its own chunk and is split at its pause marks. Computed from the Tanzil text, never stored. |
| **Run** («وصلة») | Consecutive pages recited in one go in review. A run starts at the last verse of the page before it, so that every review exercises a junction. |
| **Rub' / hizb / juz'** | Display and grouping: the map, the weekly session, set-up ("I know juz' 30"). A rub' is about 2.5 pages. |

A page that is only partly inside what the reader memorizes (a sura ends mid-page) is tracked as that part
(`clip`), so short suras and partial pages need no special case.

Why not the rub' as the main unit (as today): a rub' takes 5–8 minutes and has ten or more places to go wrong;
one grade for it hides where the weakness is, and a new learner cannot do a rub' a day. The rub' stays as a
grouping.

### 3.2 The three tracks

| Track | Arabic | Contains | Recalled |
|---|---|---|---|
| New | «الجديد» | The page being learned now, and the page learned yesterday until its first next-day recall | Day 0 to criterion, once before sleep, once the next morning |
| Near | «القريب» | Pages learned in about the last 30 days, and old pages sent back for repair («يحتاج إلى تثبيت») | Daily for 7 days, then at growing gaps of at most 7 days |
| Far | «البعيد» | Everything else | When the model says it is due, and at least once per cycle |

Movement of a page:

```
 not started ──start──▶ الجديد ──first clean recall on day 1──▶ القريب ──promotion──▶ البعيد
                                      ▲                                │
                                      └────────── repair ◀─────────────┘
```

- **الجديد → القريب:** the whole page recited clean without the mushaf on a later day than the day it was learned.
- **القريب → البعيد (promotion):** at least 30 days since it was learned, at least 8 clean recalls on different
  days, the last 3 clean, strength ≥ 21 days, and at least one clean result from an external check (voice
  check, partner, or page drill corrected by the app). A page with only self-grades stays near.
- **البعيد → القريب (repair):** one «ضعيف» from an external check, or two in a row from the reader, or two failed
  questions on that page within 14 days. Repair is short: daily for 3 days, then after 2, 4 and 7 days, then back.
- Nothing is ever "un-memorized" by the app; only the reader removes a page from the plan.

### 3.3 What a review is, and its grade

A review of a page is one recitation of the whole page (or `clip`) without looking. Its grade, in the app's
existing three values:

| Grade | Label | Meaning (self or partner) | Voice check (as REC-04) |
|---|---|---|---|
| `ok` | «متقن» | No stop; at most one slip that the reader corrected himself | no word wrong or missing, at most one «قريبة» |
| `mid` | «متردد» | Up to three slips or hesitations, or one prompt | at most one word in ten wrong or missing |
| `bad` | «ضعيف» | More than that, or could not continue | otherwise |

The thresholds follow the tolerance of the traditional schools (one to three mistakes per element) and the voice
check that exists. The label «ضعيف» replaces «خطأ» here because a page is not "wrong"; it is weak.

### 3.4 Learning a new page («الجديد»)

Our guidance, marked as ours until reviewed. About 30–50 minutes in total for an adult, split into sittings.

| Step | What | Why | Existing tool |
|---|---|---|---|
| 1. «استمع واقرأ» (5 min) | Listen to the page once or twice following the text; read «التفسير الميسر» if wanted | Correct pronunciation before memorizing (التلقّي); meaning as an aid | Range player by page, «وضع العرض», tafsir toggle |
| 2. «احفظ مقطعًا مقطعًا» | For each chunk: read it aloud looking 3 times, then recite without looking until **3 clean recalls**; hints fade | Retrieval, criterion of Rawson & Dunlosky, chunking | «الإخفاء التدريجي», «أوائل الحروف», «تسميع» blur |
| 3. «اربط» | After chunk 2: recite 1+2; after chunk 3: 1+2+3; … | The chain between chunks is where recitation breaks | — |
| 4. «سمّع الصفحة» | The whole page once without looking, starting from the last verse of the previous page | Whole-unit retrieval and the junction | Voice check, or self grade |
| 5. «قبل النوم» | One recitation of the page (looking allowed if stuck) | Sleep consolidation | — |
| 6. «صباح الغد» | First thing next day: the page without looking. Clean → the page moves to «القريب» | First spaced recall after sleep (Mazza et al.) | Voice check, or self grade |

If step 6 is «ضعيف», the page stays in «الجديد» one more day and no new page starts. That is not a failure and the
screen says so: «صفحة الأمس تحتاج إلى يوم آخر، وهذا من تمام الحفظ.»

### 3.5 The near and far tracks

**Near ladder.** After the day-1 recall: every day up to day 7, then when the model says, with gaps of at most
7 days, until promotion. With the starting constants this gives recalls on about days 1–7, 9, 12, 16, 21, 28:
twelve recalls in the first month instead of thirty. A «ضعيف» restarts three daily recalls. Every near recall
starts from the last verse of the previous page, and once a week (in the weekly session) all the week's new
pages are recited as one run with the two pages before them.

**Far schedule.** A far page is due on the earlier of:
- the day the model predicts that the chance of a clean recitation falls to the target (95 %), and
- **the cycle cap**: `last recall + C days`. C = 30 by default (the hafiz's "juz' a day" for 604 pages), 14 for
  a reader who is consolidating a first sura, and it may stretch to at most 45 for pages that have been clean
  for three cycles when the reader's minutes cannot cover 30.

Due pages are delivered as **runs in mushaf order**, not as scattered pages: due pages that are neighbours
are merged, a single page between two due pages is taken with them, and when today's budget has room the next
pages of a run are pulled forward so that tomorrow is lighter. When all pages are equally strong this
behaves exactly like the traditional rotation; when some are weak, they come round more often. This is the whole
difference from a fixed cycle.

**The daily load is predictable** (about 2 minutes per far page):

| Memorized (far) | Pages a day at C = 30 | Minutes a day |
|---|---|---|
| 48 pages (Al-Baqarah) | 1.6 (3.4 at C = 14) | 3 (7) |
| 100 pages (5 juz') | 3.3 | 7 |
| 200 pages (10 juz') | 6.7 | 13 |
| 300 pages (15 juz') | 10 | 20 |
| 604 pages | 20 (one juz') | 40 |

The two-minute figure and the 45 minutes for a new page are our assumptions; the app measures the reader's own
times (each review event carries its duration) and uses his median after two weeks.

### 3.6 The memory model

Per page: **S** «الثبات» (days until the chance of a clean recitation falls to 90 %), **D** difficulty (1–10),
**last** (time of the last counted review). From these:

```
R(t)   = (1 + (19/81) · t / S) ^ −0.5          chance of a clean recitation t days after the last review
I(r)   = S · (81/19) · (r^−2 − 1)              days until R falls to r      (I = S at 90 %, 0.46·S at 95 %)

after a review at retrievability R with grade g and evidence weight w:
  ok / mid:  S⁺ = S · (1 + a · (11 − D) · S^−b · (e^(c·(1−R)) − 1) · m)     m = 1 for ok, 0.25 for mid
             S  ← S + w · (S⁺ − S)
  bad:       S  ← min(S, f · D^−0.1 · ((S + 1)^0.3 − 1) · e^(1.5·(1−R)))    weight not applied: a failure is believed
  D ← clamp(D + {ok: −0.2, mid: +0.3, bad: +1.0}, 1, 10)
```

These are the FSRS-4.5 forms (power-law forgetting curve; stability gain that falls with D and S and rises as R
falls; a lapse that lowers stability without resetting it). Starting constants a = 5.2, b = 0.14, c = 1.05,
f = 2.0 are in the neighbourhood of FSRS's published defaults; **they are placeholders**, to be checked against
the FSRS reference implementation and by simulation before coding, and refitted from the group's own review log
once there are a few thousand reviews (PLN-33). Illustration with D = 5, all recalls clean, target 95 %: seven
daily recalls bring S to about 21 days; the next gaps would be 10, 21, 41, 78 days, so from the third month the
30-day cap is what decides, and the model's job is to find the pages that must come *sooner*.

**Evidence and its weight.** The model is told by *whom* a result was judged:

| Signal | Counts as | Weight w | Notes |
|---|---|---|---|
| Partner in «جلسة التسميع» or any «سمّعتُ لشريك» | review | 1.0 | per page, mistakes marked on the text |
| Voice check of the page | review | 1.0 | REC-03 marks; the reader may correct a mark (REC-05), then w = 0.8 |
| Page drill corrected by the app (generated questions covering the page) | review | 0.7 | ≥ 80 % of the page's verses touched |
| Reader's own grade after reciting without looking | review | 0.5 | S from self-grades alone stops growing at 45 days: after that an external check is asked for («تحقّق») |
| A single exam / random / «وِرد اليوم» question whose answer lies on the page, corrected by the app or by voice | probe | — | A failed probe is strong evidence of a weak spot: S × 0.7 and the page is marked. A passed probe is weak evidence about the whole page: no change to S. |
| The same, self-graded | probe | — | Failed: S × 0.85. Passed: nothing. |
| A logged mistake on the page | — | — | D + 0.5 while it is open; it is shown before the page is recited; it closes itself after 3 clean reviews |
| Reading from the mushaf, listening | — | — | Recorded as preparation; never changes S |

A page counts once a local day, by its **first** review of that day (a second attempt right after correction
is practice, not evidence). A grade the reader clears and gives again replaces the first (it is the same event).

**What the reader sees of the model** is deliberately little: per page one of «قوي», «متوسط», «يحتاج إليك»
(R ≥ 95 %, 85–95 %, below), and for the whole: «قوة المحفوظ ٩٢٪» (mean R of all pages). No formulas, no "ease".

### 3.7 Daily structure, time budget, presets

The reader chooses minutes and days; the plan fills them in this **priority** (what is dropped last comes first):

1. «القريب» and open mistakes — the most fragile; a skipped day costs most here.
2. «البعيد» due today.
3. «الجديد» — only if the gate (3.8) is open.

The **order on the screen** is: mistakes and «القريب» (a warm-up that contains yesterday's page), then «الجديد»
while the mind is fresh, then «البعيد» (can be done later in the day, walking, or in prayer), then at night the
single «قبل النوم» recitation. The reader may do them in any order.

| Preset | Minutes a day | New pages a week | Meant for |
|---|---|---|---|
| «خفيف» | ≈ 20 | 1 | Little time; mainly keeping what is memorized |
| «معتدل» | ≈ 40 | 2 | The default |
| «مكثّف» | ≈ 75 | 5 (one a day, Saturday to Wednesday) | A season of memorizing |
| «مراجعة فقط» | any | 0 | Consolidation, exams, travel, Ramadan revision |

How the minutes divide (our estimate, 45 min per new page spread over two days, 3 min per near review,
2 min per far page): «خفيف» 7 new + 5 near + rest far; «معتدل» 13 + 10 + 17; «مكثّف» 32 + 26 + 17.
Minutes and new pages per week can be set by hand; the presets are starting points.

**The plan is honest about capacity.** Far review grows with what is memorized. With «معتدل», 17 minutes of far
review sustain about 255 pages at a 30-day cycle. Before the reader gets there the plan says so and offers three
choices: more minutes, fewer new pages, or a longer cycle for the strongest pages (up to 45 days):
«محفوظك يكبر، ومراجعته تحتاج الآن إلى نحو ٢٥ دقيقة في اليوم. اختر: زِد وقتك، أو خفّف الجديد، أو أطِل دورة المتقَن.»
For orientation: from 53 pages, the rest of the Quran takes about 5.3 years at 2 pages a week and about 2.1 years
at 5.

**For the owner today** (Al-Baqarah consolidating, a few pages after it, Friday partner): «معتدل», C = 14 for
Al-Baqarah until its pages have been clean for two cycles, then 30; 2 new pages a week instead of 1, raised to
3 by the plan's own suggestion after three clean weeks (3.8).

### 3.8 The gate on new memorization

Computed when the day starts, from the state of the pages, in the reader's words:

| State | Condition | Effect |
|---|---|---|
| «الجديد متاح» | ≥ 80 % of near pages clean at their last recall and none overdue by more than a day; far backlog ≤ one day of far minutes; yesterday's page passed its morning recall; last weekly session did not mark the new pages «ضعيف» | The planned new page (or half page) is offered |
| «أكمل ما بدأت» | near health 60–80 %, or far backlog 1–3 days | Finish the page in hand; do not start another |
| «يوم تثبيت» | below that, or back after 3 or more missed days | No new page today. «اليوم للتثبيت: نقوّي القريب ثم نعود إلى الجديد.» |

- The gate **advises, it does not lock**: «احفظ جديدًا على أي حال» is always there (no dead ends, and the reader may
  know something the app does not, e.g. he recited to his teacher). The override is recorded.
- **Raising the pace:** after three weeks in a row with the gate open every planned day, the weekly session
  clean, and minutes to spare, the plan suggests one more page a week:
  «حفظك ثابت منذ ثلاثة أسابيع. أتزيد الجديد إلى ٣ صفحات في الأسبوع؟». It never raises by itself.
- **Lowering:** two «يوم تثبيت» weeks in a row suggest one page fewer.

### 3.9 Missed days

- There are no numbered weeks and nothing "advances", so nothing is behind. Each morning's list is computed
  from page states and today's date.
- **A busy day:** «وِرد الحدّ الأدنى» (about 5 minutes): open mistakes and the two newest near pages. It counts as
  a day kept.
- **Back after k missed days:** new pages pause until the near track is healthy again; near pages whose
  predicted R fell below 85 % restart their daily recalls; the far backlog is spread, most fragile first, at no
  more than 125 % of the normal far minutes a day. The screen says:
  «عدتَ بعد ٤ أيام. نبدأ بما يحتاج إليك أكثر، وما فات يتوزّع على الأيام القادمة.» No reproach, no lost streak.
- **A long break (30 days or more):** the plan proposes «دورة استعادة»: one pass over everything in mushaf order
  at the reader's minutes, reading from the mushaf allowed on the first pass, and only then new pages.
- The plan never changes a page's state without an action of the reader (the spirit of D-4): time passing
  changes what is *due*, not what is recorded.

### 3.10 The weekly partner session («جلسة التسميع»)

Friday by default; any day, or none («أسمّع وحدي»: the voice check stands in for the partner).

1. **This week's new pages** as one run, with the two pages before them.
2. **A far portion:** the runs due around the session day, weakest first, sized to the session
   (default 20 minutes).
3. **«من أي موضع»:** three random starts from the far track; the partner reads a first verse, the reader
   continues half a page (the existing Friday task, now drawn by the app from the weakest pages).
4. **The reader then listens to his partner** in the same way.

«وضع الشريك» (new): the partner holds the reader's phone, which shows the text of the run. He taps a word where
the reader slipped (one tap «تردّد», two «خطأ», three clears; the same marks as the voice check), and
«انتهت الصفحة» grades the page from the marks by the thresholds of 3.3. Mistakes become entries tied to their word,
and they are waiting, on their page, the next day. If the partner has only a printed mushaf, the reader enters
the result per page afterwards with the three grade chips. Where a sura's text is not in the build yet, the
partner view shows the page and verse numbers only and the chips.

### 3.11 Set-up («إعداد الخطة», under two minutes)

1. **«ماذا تحفظ؟»** Pick by juz', sura or page range (several ranges allowed; a sura can be cut by verses).
   Chips for common cases: «جزء عمّ», «سورة البقرة», «لم أبدأ بعد».
2. **«ما مدى إتقانه؟»** per selected group, one of three:
   «متقن: أسمّعه دون توقف» (S = 30 days), «متوسط: أسمّعه بأخطاء» (S = 10), «ضعيف: نسيتُ كثيرًا منه» (S = 3, enters
   repair gradually, a few pages a day). These are marked provisional: the first real review of each page counts
   double and replaces the guess. The last-review dates are spread over the cycle in mushaf order, so the first
   month is one orderly pass, «دورة التعرّف», instead of everything due on day one.
3. **«كم دقيقة في اليوم؟»** the presets, the days of the week, and the anchor:
   «متى تجلس للحفظ؟» with «بعد الفجر», «بعد العصر», «بعد العشاء», «وقت آخر». The answer is shown on the day screen
   («وِردك بعد الفجر») and will drive reminders when they exist.
4. **«أين تكمل الحفظ؟»** the next new page: «بعد آخر ما حفظت» (default), «من جزء عمّ صعودًا», or a sura.
   And the session day and whether there is a partner.

Everything can be changed later in «إعدادات الخطة»; changing it never erases reviews.

### 3.12 Any sura, the whole Quran, and beyond

- Nothing in the plan names a sura. Pages, rub's and juz' come from `meta.json`; the plan definition holds only
  parameters and presets.
- The order of new pages is a setting, so the three common routes work: mushaf order, from juz' 30 upward, or
  a chosen sura. (A Turkish-style route, last page of each juz' first, would be one more order; not proposed now.)
- Where the Quran text of a sura is not in the build (today 46 suras are), the plan still schedules and takes
  self and partner grades; chunks, voice check and drills appear as soon as the text does. Importing all 114
  suras is data only (`SURAS` in `tools/import-tanzil.mjs`) and is recommended before this ships.
- Several readers of a group differ only in set-up and state; there is no shared server state.
- **Ijazah and the ten qira'at:** the state is stored per riwaya (`riwaya: "hafs"`), so a later riwaya is a new
  layer on the same pages rather than a rewrite. Tajweed and performance are not graded by this plan; the weekly
  session has a free note for the teacher's remarks.
- **Look-alike verses** (rule 6): once the computed pairs exist, a far review of a page shows the reader its
  look-alikes among the pages he has memorized and adds a discrimination question, the one place where
  interleaving has good evidence. What tells them apart is shown only from the two cited books.

---

## 4. Use of existing features, and what is new

| Existing feature | Role in the plan |
|---|---|
| **Range player** `/range/` with repeat, «وضع العرض», «تسميع» blur, tafsir | Step 1 of a new page; correcting after a failed recall; listening on the way. Opened from a page row with the range already chosen. |
| **Voice check** (REC-01…05, `recite-check.js`, `rec-card.js`) | «سمّع» on a page or run: the strongest signal available alone. |
| **Exams and their rounds** | A published exam covering pages of the plan is offered on those pages' rows («اختبار هذه الصفحات»). Its app-corrected and voice-checked answers are probes (3.6), mapped to pages by `snap.answerRefs` and `meta.pages`. |
| **Generated rounds** (`first-letters`, `progressive-hide`, `order-verses`, `page-map`, `which-number`) | Scaffolds for learning a chunk, and the **page drill** for any page with text, no authored content needed. |
| **`next`, `mid-verse`, `chain`, `random-number`** | The model for junction and random-start questions; generated from the text for the plan («أكمل من أي موضع»). |
| **«وِرد اليوم»** (`srs.js`) | Unchanged for questions. The day screen shows its count as one row («أسئلة وِردك: ٧»). Its results are probes. Logged mistakes tied to a verse add a «أكمل بعد الآية» question to it. |
| **Random exam** | Source for «من أي موضع» in the weekly session, limited to the reader's memorized pages. |
| **Mistakes list** (PL-07) | Kept, now optionally tied to a word or verse, shown on the page they belong to. |
| **History «سجلي»** | Plan reviews appear as their own group, tagged by who judged («شريك», «صوتي», «آلي», «ذاتي»). |
| **Backup / merge** (DATA-44, DATA-60) | Plan reviews are events (union by id); plan settings are a kv key. |
| **Hub card** | «خطة الحفظ» with today's progress (PLN-30). |

**New work**

| # | New | Size | Depends on |
|---|---|---|---|
| N1 | Plan engine, pure and unit-tested: `core/plan-model.js` (R, I, updates, folding events into page states), `core/plan-day.js` (today's lists, runs, gate, budget, forecasts) | medium | — |
| N2 | `/plan/` rewritten: «اليوم», «الخريطة», «الجلسة», «إعدادات الخطة», set-up | large | N1 |
| N3 | Plan review events and their place in history, statistics and backup | small | N1 |
| N4 | Migration of `plan:baqarah` (5.4) | small | N1 |
| N5 | New-page flow (3.4): chunks from the text, the criterion counter, scaffolds | medium | Quran text of the sura |
| N6 | Range player opened on a given range: `/range/?m=<id>&u=P&a=<from>&b=<to>` and back link | small | — |
| N7 | Voice check for a page-length recitation. REC-04 stops at two minutes and was measured on answers of a few verses: **measure first** (accuracy on 2–4 minute recitation, time and memory on a mid-range phone), else check half pages | medium, uncertain | `quran-speech-pipeline` |
| N8 | «وضع الشريك»: text of a run with tap-to-mark words | medium | text |
| N9 | Page drill and «من أي موضع»: generated questions by page range in the random exam (already on the roadmap: "random exam range by sura + verse") | medium | text |
| N10 | Tanzil text for all 114 suras, loaded per sura on demand | data | — |
| N11 | Refit of the model constants from the log (`tools/plan/fit.mjs`, offline, owner-run) | later | months of data |
| N12 | Reminders with today's count (LEARNING-PLAN: waits for real notifications) | later | native apps |

No audio is added or committed by any of this (rule 5); the voice check keeps audio on the device (REC-01).

---

## 5. Data model, requirements and migration

### 5.1 Plan definition (replaces DATA-30)

`data/plan/plan.json`, validated by `schemas/plan.schema.json` (version 2):

```json
{ "schema": "plan", "version": "2.0.0", "unit": "page", "riwaya": "hafs",
  "model": { "curve": [0.2346, -0.5], "a": 5.2, "b": 0.14, "c": 1.05, "f": 2.0, "midFactor": 0.25,
             "retention": 0.95, "weights": { "partner": 1, "voice": 1, "voiceEdited": 0.8, "app": 0.7, "self": 0.5 },
             "selfCap": 45, "probeFail": { "auto": 0.7, "self": 0.85 }, "initS": { "strong": 30, "medium": 10, "weak": 3 } },
  "near": { "dailyDays": 7, "maxGap": 7, "minAgeDays": 30, "minClean": 8, "minS": 21, "repair": [1, 1, 1, 2, 4, 7] },
  "far": { "cap": 30, "capConsolidating": 14, "capMax": 45, "minutesPerPage": 2, "catchUp": 1.25 },
  "new": { "chunkWords": 35, "criterion": 3, "minutesPerPage": 45 },
  "gate": { "open": 0.8, "hold": 0.6, "backlogOpen": 1, "backlogHold": 3, "awayDays": 3, "raiseAfterWeeks": 3 },
  "presets": [ { "id": "light", "minutes": 20, "newPerWeek": 1 }, { "id": "normal", "minutes": 40, "newPerWeek": 2 },
               { "id": "intensive", "minutes": 75, "newPerWeek": 5 }, { "id": "review", "minutes": 20, "newPerWeek": 0 } ],
  "session": { "day": 6, "minutes": 20, "randomStarts": 3 },
  "weekStart": "saturday",
  "by": "ours", "review": "unreviewed" }
```

Labels and guidance texts live in `strings.pages.ar.js` (GEN-02), not in this file. `data/plan/baqarah.json`
stays in the repo until the migration has shipped for one release, then is removed.

### 5.2 Storage

**kv `plan:main`** (last-writer-wins on `updatedAt` except where noted):

```
{ v: 2, riwaya: 'hafs',
  settings: { preset, minutes, days:[7 booleans, Saturday first], newPerWeek, cap, anchor,
              session: { day | null, partner: bool }, newOrder: { mode: 'mushaf'|'juz30up'|'sura', next: page } },
  scope:    [ { from: page, to: page, clipFrom?: 'sura:aya', clipTo?: 'sura:aya', addedAt } ],       // union
  seed:     { '<page>': { S, D, last, track, provisional: true, src: 'setup'|'plan:baqarah' } },    // per page, first writer wins
  mistakes: [ { id, text, ref?: 'sura:aya:word', page?, kind?: 'slip'|'stop'|'lookalike', closedAt?, deleted, updatedAt } ],   // per id, tombstones
  overrides:[ { t, kind: 'new-anyway'|'pace', value } ],
  legacy:   { baqarah: <the migrated plan:baqarah value, verbatim> },
  migratedFrom: { key: 'plan:baqarah', updatedAt } | null,
  updatedAt }
```

**Events** (store `events`, DATA-40 family). A plan review is an event with **no `qid`**, so «وِرد اليوم»
(`srs.js` requires `qid`) and the per-question statistics ignore it without change:

```json
{ "id": "<uuid>", "t": 0, "updatedAt": 0, "dev": "<uuid>", "session": "<id>", "tool": "plan",
  "type": "page-review", "pg": 50, "run": [50, 52], "track": "new|near|far", "g": "ok|mid|bad",
  "by": "partner|voice|app|self", "edited": false, "n": { "words": 148, "wrong": 1, "near": 0, "missing": 0 },
  "ms": 95000, "deleted": false }
```

Other `type`s of `tool: "plan"`: `page-learned` (day 0 finished: `pg`, `ms`, `chunks`), `page-prep` (listening or
reading; no effect on the model), `page-removed` / `page-added` (scope changes that must merge between devices).

**Page state is derived, not stored:** `state = fold(seed, events up to now)`, the way `srs.js` derives its queue.
This makes merge trivial (events are a union), undo exact (a tombstone), and a later refit of the constants
possible. For speed a cache `plan:cache` = `{ at, upto: <last event t>, pages: {…} }` may be written; it is
disposable and excluded from backup. Pruning (DATA-43) must first fold the plan events it removes into `seed`
(`src: 'pruned'`), so that old reviews are never lost to the model.

### 5.3 Draft requirements (replace PL-01…15 and DATA-30; PL-xx are struck through, not renumbered)

**Structure**
- **PLN-01** MUST: The plan «خطة الحفظ» at `/plan/` works on any set of pages of the Madinah mushaf chosen by the
  reader (`scope`). No sura is named in code or strings. Page, rub', juz' and sura boundaries come from
  `meta.json` (DATA-11).
  - *AC:* a fixture scope of juz' 30 plus pages 2–49 renders with no reference to Al-Baqarah in code.
- **PLN-02** MUST: The unit of scheduling is the page; a page partly inside the scope is tracked as that part.
  Reviews are offered as runs of consecutive pages in mushaf order; a run's first line names the last verse of
  the page before it («ابدأ من آخر آية في الصفحة السابقة») when that page is in the scope.
- **PLN-03** MUST: Every page in scope is in exactly one track: «الجديد», «القريب» or «البعيد». Movements follow
  3.2 with the thresholds of `plan.json`. *AC:* unit tests on fixture logs for each transition, including
  repair and return.
- **PLN-04** MUST: Page state (S, D, last, track, open mistakes) is a pure function of `seed` and the plan events
  (`plan-model.js`), with the formulas and weights of 3.6 taken from `plan.json`. The first review of a page on a
  local day is the one that counts; later ones that day are kept as practice. *AC:* the same events in any order of arrival give the same state.
- **PLN-05** MUST: A far page is due at `last + min(I(retention), cap)`; a near page per the ladder. Due far
  pages are merged into runs (neighbours merged, a one-page gap filled), ordered by the lowest R in the run, and
  cut to the day's far minutes; spare minutes pull forward the pages that continue a run.

**The day**
- **PLN-06** MUST: «اليوم» lists, in this order: open mistakes on today's pages; «القريب»; «الجديد» (or the gate's
  message); «البعيد»; «قبل النوم» when a page was learned today; the row «أسئلة وِردك: <n>» linking to
  `random/?due=1` when n > 0. Each list shows its count and estimated minutes («٣ صفحات · نحو ٩ دقائق»).
- **PLN-07** MUST: A row shows the run's opening words in Quran typography from the Tanzil text (falling back to
  page and verse numbers where the sura's text is not in the build), «ص <a>–<b> · سورة <name> <from>–<to>», its
  strength label, and the actions: «▶ استمع» (PLN-21), «سمّع» (PLN-22, when a model is in the build), «شريك»
  (PLN-18), and the grade chips «متقن», «متردد», «ضعيف» (`aria-pressed`; tapping the active chip clears it and
  tombstones the event, as EX-10).
- **PLN-08** MUST: A run of more than one page takes one grade for all its pages; «قيّم كل صفحة» opens a chip row
  per page in place.
- **PLN-09** MUST (NFR-FEEL): a grade updates the row, the counts and the ring at once and is saved after. A
  graded row stays where it is, tinted, until the page is next opened; nothing jumps. After each grade the
  sticky «التالي» names the next undone item and scrolls it into view. When all is done:
  «أتممتَ وِرد اليوم ✓» with «راجِع أكثر» (the next due pages) and «إلى الرئيسية».
- **PLN-10** MUST: The header shows the date, «وِردك <anchor>», the ring «<done> من <total>» (items), and
  «محفوظك: <n> صفحة · قوة المحفوظ <pct>٪».
- **PLN-11** MUST: The gate (3.8) is computed once when the day is first opened and shown as one line with its
  reason («الجديد متاح», «أكمل ما بدأت», «يوم تثبيت: …»). «احفظ جديدًا على أي حال» is always offered and recorded.
- **PLN-12** MUST: New page flow (3.4): the six steps as a checklist with the page's chunks; each chunk has a
  three-dot criterion counter; steps can be done out of order; closing the page keeps the place. Finishing
  step 4 writes `page-learned`; step 6 the next day writes the first `page-review`.
- **PLN-13** MUST: «وِرد الحدّ الأدنى»: one tap reduces today to open mistakes and the two newest near pages;
  the rest stays due.
- **PLN-14** MUST: On opening after one or more days without activity the page states what happened in one line
  (3.9) and applies the catch-up limits; after 30 days it offers «دورة استعادة». Time alone never changes a
  recorded state.
- **PLN-15** MUST: Capacity: when the forecast far minutes for the next 14 days exceed the far share of the
  reader's minutes, the plan shows the three choices of 3.7 inline. When the conditions of 3.8 hold it suggests
  raising or lowering new pages by one a week. Neither changes a setting without a tap.

**Session, mistakes, map**
- **PLN-16** MUST: «جلسة التسميع» (a tab; selected on the session day): the three parts of 3.10 built from the
  state, each with its rows; the question «هل سمّعتَ لشريكك اليوم؟» with «نعم» / «ليس اليوم»; a free note
  («ملاحظات الشيخ أو الشريك») stored with the session.
- **PLN-17** MUST: Without a partner (`session.partner = false`) the same list is offered with the voice check,
  under «تسميع الأسبوع».
- **PLN-18** SHOULD: «وضع الشريك»: the run's text, a tap on a word cycles «تردّد» → «خطأ» → none, «انتهت الصفحة»
  writes a `page-review` with `by: "partner"` and the counts, and adds a mistake per marked word. Works offline;
  the phone stays awake while it is open (through `platform.js`).
- **PLN-19** MUST: «أخطاء أراجعها»: add by text (as PL-07) or from a marked word; each shows on its page's row
  and at the top of «اليوم» while open; «×» deletes one (GEN-07); a mistake tied to a page closes after three
  clean reviews of that page and can be reopened. Stored per DATA-44 with tombstones.
- **PLN-20** MUST: «خريطة الحفظ»: the scope as juz' rows of page cells. A cell shows its page number and one of
  «جديد», «قريب», «قوي», «متوسط», «يحتاج إليك» by text or pattern as well as colour (NFR-A11Y); pages not in
  scope are outlined. A tap opens the page's card: last five reviews with who judged, strength label, open
  mistakes, the same actions as a row, and «أخرِج الصفحة من الخطة». Summary line:
  «<n> صفحة · <j> جزءًا · جديد <a> · قريب <b> · بعيد <c>».

**Use of other tools**
- **PLN-21** MUST: «▶ استمع» opens `/range/` on the run's pages in the last chosen recitation, with a link back
  to the plan (RNG addition: `?m&u=P&a&b`; the mark is read before the address is made canonical, as RNG-22).
  Hidden when no recitation covers the pages (RNG-12).
- **PLN-22** MUST: «سمّع» records the page or run and checks it on the device (REC-01…05); the result card is
  the one of the exams; the grade follows REC-04 and can be corrected by the reader (the event then has
  `edited: true`). Offered only for lengths the model was measured on (N7).
- **PLN-23** MUST: Exam and random-exam answers whose `answerRefs` fall on a page in scope act as probes (3.6).
  A failed probe marks the page («موضع ضعيف في آية <n>») until its next clean review.
- **PLN-24** SHOULD: «اختبار الصفحة» (page drill): generated questions for the run from the Tanzil text; when
  they touch ≥ 80 % of the verses it writes a `page-review` with `by: "app"`.
- **PLN-25** SHOULD: Look-alike verses among memorized pages are shown on the page card once the computed
  pairs exist (rule 6); distinctions only from the two cited books.

**Set-up, settings, data**
- **PLN-26** MUST: First visit without a plan opens «إعداد الخطة» (3.11): four short steps, each skippable with
  a default, «ابدأ» at the end. *AC:* from a fresh device to the first day's list in at most 8 taps for
  «سورة البقرة · متوسط · معتدل».
- **PLN-27** MUST: «إعدادات الخطة» (a disclosure): minutes and preset, days, new pages a week, order of new
  pages and the next page, cycle length, session day and partner, anchor, add or remove pages, and a page's
  strength set by hand. No setting deletes events.
- **PLN-28** MUST: Guidance written by the project (steps, tips, rules, preset descriptions) carries
  «من إعداد الموقع · لم يُراجَع بعد» until reviewed (CNT-01).
- **PLN-29** MUST: The plan works fully offline; the text of a sura is fetched when first needed and kept
  (OFF); without it the rows fall back to numbers and nothing else breaks.
- **PLN-30** MUST (replaces HUB-05): the hub card «خطة الحفظ» shows a bar and
  «اليوم: <done> من <total> · جديد <a> · قريب <b> · بعيد <c>»; before set-up: «حفظ جديد، وتثبيت قريب، ومراجعة بعيد:
  خطة على قدر وقتك».
- **PLN-31** MUST: Plan events and `plan:main` are in the backup; import merges per 5.2 and DATA-44 and is
  idempotent. `plan:cache` is not exported.
- **PLN-32** MUST: «سجلي» lists plan reviews in their own group «مراجعات الخطة», tagged by who judged; the
  question statistics (HIS-03…06) count only events with a `qid`.
- **PLN-33** LATER: a tool refits the model constants from an exported log and reports whether the fit beats
  the shipped constants; constants change only through `plan.json` and an owner decision.
- **PLN-34** MUST: Migration from `plan:baqarah` (5.4). *AC:* TST fixtures: an untouched plan, a plan in week 4
  with two weeks marked weak and five mistakes (two deleted), a plan with all ten pairs done; after migration
  every mistake id, every history entry and every done pair can be found again, and `plan:baqarah` is byte-identical.

**Data and tests**
- **DATA-30** (replaced): `data/plan/plan.json` as in 5.1. **DATA-31:** kv `plan:main` and `plan:cache` (5.2),
  added to the DATA-51 table; `plan:baqarah` stays listed as legacy, read-only. **DATA-32:** plan event types
  (5.2), added to DATA-40. **DATA-33:** merge rules: `scope` union, `seed` first writer per page, `mistakes` per
  id with tombstones, `legacy` never overwritten by an empty value.
- **TST-77** unit: model formulas against a table of hand-computed cases; fold is order-independent; same-day
  rule; promotion, repair. **TST-78** unit: day builder (runs, budget, gate, catch-up, capacity) on fixture
  states and dates, including a day change at midnight and a Friday. **TST-79** e2e at 375 px: set-up, a day
  done to «أتممتَ وِرد اليوم ✓» with no layout shift (NFR-FEEL-03), undo of a grade, reload restores, offline.
  **TST-80** migration fixtures (PLN-34) and backup round trip of an old backup into a migrated device.

### 5.4 Migration of `plan:baqarah`

Runs once, when `/plan/` or the hub first loads with `plan:baqarah` present and `plan:main` absent (and again,
for mistakes and history only, when an import brings a newer `plan:baqarah`).

| Old data | Becomes |
|---|---|
| The key itself | **Kept unchanged** and also copied verbatim to `plan:main.legacy.baqarah`. Never deleted. |
| The plan's scope (20 rub', pages 2–49) | **Proposed** as `scope` in the set-up, pre-filled; the reader confirms or changes it. The old plan was a consolidation plan, so it assumed the sura was memorized, but the new plan does not assume it silently. |
| `done` pairs with a history entry `clean: true` | their pages seeded «متقن» (S = 30), `last` = that entry's `endedAt` |
| `done` pairs with `clean: null` | S = 14, `last` = `endedAt` |
| pairs whose last history entry is `clean: false` | S = 5, track «القريب» (repair) |
| the current `pair` | track «القريب»; S = 3 + 0.5 × the week's counted repetitions (the PL-03 `x`, 0–20); `last` = `updatedAt` |
| review ticks of the current week (`d<d>:rv<r>`) | `last` = `updatedAt` for those rub's (the old plan stored no date per tick) |
| rub's never reached | «متوسط» (S = 10), provisional, last-review dates spread over the cycle |
| `mistakes` (with `deleted`, `updatedAt`) | `plan:main.mistakes`, **same ids**, text kept, no page tie (the reader can add one). Tombstones are kept so that a merge cannot bring a deleted mistake back. |
| `history` `[{pair, clean, endedAt}]` | kept in `legacy`; shown read-only under «سجل خطة التثبيت السابقة» in the plan's settings: «الأسبوع <p> · الربعان <a> و<b> · <متقن / يحتاج إلى عمل> · <date>» |
| `week.clean`, `week.reps`, `satBannerDismissed` | kept in `legacy` only |

All seeded values are `provisional` with `src: 'plan:baqarah'`; the first real review of each page replaces them.
After migration the reader lands on the set-up with everything filled in and one line:
«نقلنا خطة تثبيت البقرة إلى خطة الحفظ الجديدة: ما ثبّتَه، وأخطاءك المسجّلة، وسجلّ أسابيعك. راجِع الإعداد ثم ابدأ.»
Backups made before the change import as before (the `plan:[a-z0-9-]+` key pattern already admits both keys;
`KV_SHAPE` gains a shape for `plan:main`).

---

## 6. The «اليوم» screen at phone width (375 px)

Right-to-left; one column; the grade chips are at least 44 px high. Quran words are shown from Tanzil
references (written here as ‹…›).

```
┌─────────────────────────────────────────────┐
│ → خيركم من تعلّمه                            │
│ خطة الحفظ                          ╭─────╮  │
│ السبت ٥ ديسمبر · وِردك بعد الفجر    │ ٢/٧ │  │   ring: items done of today's
│ محفوظك: ٥٣ صفحة · قوة المحفوظ ٩٢٪   ╰─────╯  │
├─────────────────────────────────────────────┤
│ [ اليوم ] [ الخريطة ] [ الجلسة ] [ الإعدادات ] │   tabs (role=tablist), sticky
├─────────────────────────────────────────────┤
│ الجديد متاح · صفحتان هذا الأسبوع، بقيت واحدة   │   gate line, one sentence
├─────────────────────────────────────────────┤
│ القريب                    ٣ صفحات · نحو ٩ د   │
│ ┌─────────────────────────────────────────┐ │
│ │ ‹أول كلمات الصفحة›…                       │ │   Quran typography
│ │ ص ٥٢ · آل عمران ١٦–٢٢ · حُفظت أمس         │ │
│ │ ⚠ موضع ضعيف في آية ١٩                    │ │   open mistake / failed probe
│ │ [▶ استمع] [🎙 سمّع] [شريك]                │ │
│ │ [ متقن ]  [ متردد ]  [ ضعيف ]             │ │   aria-pressed chips
│ └─────────────────────────────────────────┘ │
│ ┌ ص ٥٠–٥١ · آل عمران ١–١٥ · متوسط ────────┐ │
│ │ ✓ متقن · تسميع صوتي                      │ │   graded row: tinted, stays in place
│ └─────────────────────────────────────────┘ │
├─────────────────────────────────────────────┤
│ الجديد                     صفحة · نحو ٢٥ د    │
│ ┌─────────────────────────────────────────┐ │
│ │ ص ٥٣ · آل عمران ٢٣–٢٩                    │ │
│ │ ● استمع واقرأ   ○ احفظ مقطعًا مقطعًا (٠/٥)  │ │   steps of 3.4, tap to open
│ │ ○ اربط   ○ سمّع الصفحة   ○ قبل النوم        │ │
│ │ [ ابدأ الحفظ ← ]                          │ │
│ └─────────────────────────────────────────┘ │
├─────────────────────────────────────────────┤
│ البعيد                     ٤ صفحات · نحو ٨ د   │
│ ┌─────────────────────────────────────────┐ │
│ │ ‹أول كلمات الوصلة›…                       │ │
│ │ ص ١٤–١٧ · البقرة ٨٩–١١٢ · الربع ٦          │ │
│ │ ابدأ من آخر آية في الصفحة السابقة          │ │
│ │ [▶ استمع] [🎙 سمّع] [اختبار الصفحة]         │ │
│ │ [ متقن ]  [ متردد ]  [ ضعيف ]  قيّم كل صفحة │ │
│ └─────────────────────────────────────────┘ │
├─────────────────────────────────────────────┤
│ أسئلة وِردك: ٧  ←                            │   link to random/?due=1
│ يومك مزدحم؟ وِرد الحدّ الأدنى (نحو ٥ دقائق)    │
│ يُحفَظ تقدّمك على هذا الجهاز فقط ·             │
│ المصحف هو المرجع عند أي شك                   │   GEN-08
└─────────────────────────────────────────────┘
┌─────────────────────────────────────────────┐
│ التالي: القريب · ص ٥٢              [ ابدأ ← ] │   sticky bottom bar, never a dead end
└─────────────────────────────────────────────┘
```

Behaviour:
- Opening lands on «اليوم» with the first undone item in view. On the session day the «الجلسة» tab carries a dot
  and the gate line reads «اليوم جلسة التسميع».
- A grade tints the row and updates the section count, the ring and the sticky bar at once; the save follows.
  The row does not move or collapse (NFR-FEEL-03). The sticky bar then names the next item.
- «ضعيف» opens, inside the same row, «صحّح الآن»: «▶ استمع» and the text of the page, then «سمّع مرة أخرى».
  For the model the day counts once, with its **first** attempt: a recitation repeated right after hearing the
  page is not evidence of memory (2.1, metacognition). The second attempt is kept in the log as practice.
- «سمّع» opens the recording card in the row (the exam's `rec-card`); the first use shows the model download
  line of REC-04.
- Everything on this screen is available offline. Rows whose sura text is not in the build show numbers and
  the chips only.
- Empty states: before set-up, the set-up; with nothing due:
  «لا شيء مستحقّ الآن. الحمد لله.» with «راجِع أكثر» and «ابدأ صفحة جديدة».
- Narrower than 360 px: the action buttons wrap under the chips; tabs use icons with `aria-label`.

---

## 7. Phasing (each phase ships alone; Claude pages first, rule 8; one push per phase, rule 7)

1. **Core:** N1–N4, N6, set-up, «اليوم» with self and partner chips, the map, the session list, migration,
   hub card. The plan is usable and already better than a fixed cycle; the model runs on self and partner grades.
2. **Evidence:** probes from exams (PLN-23), new-page flow with scaffolds (N5), all suras' text (N10), page
   drill (N9), «وضع الشريك» (N8), voice check on pages after measurement (N7).
3. **Tuning:** refit from the log (N11), look-alikes on the page card, reminders.

---

## 8. Open questions for the owner (recommendation first)

**Owner's answers (2026-12-05):** questions 2, 3, 5, 6, 7, 8, 9 and 11 answered with the recommendation (a). The
others (1, 4, 10, 12, 13) were not asked separately and take the recommendation (a). Phase 1 is on the Claude pages
(`hifz.html`, version 72): set-up with migration of «خطة تثبيت البقرة», «اليوم» with the three tracks and grade chips,
the map, the session, the settings, the hub card; the plan is also kept on the viewer's Claude account. Not yet in
phase 1: «وضع الشريك» (marks on the text), probes from exams, the voice check on pages, the new-page scaffolds.

**Site, 2026-12-05 (owner: «ضيف كمان التسميع في الموقع»):** phase 1 is on the site at `/plan/` (REQUIREMENTS §3.2,
PLN-01…24) with the voice check on every page (PLN-21). Measured on whole recited pages (asr-bench --pages, 18 pages
of the Minshawi recitation): the 30-second windows leave a median 1.7 % of a correct page's words marked (90th
percentile 9.7 %); a verse left out is caught on 17 of 18 pages; a single word cut out of a page is not told apart.
The page grade (`core/recite-page.js`) is set from these numbers; the reader corrects a wrong mark by tapping the word.

1. **Main unit?**
   a) **Page of the Madinah mushaf, shown grouped by rub' and juz' (recommended)** · b) rub' as today ·
   c) the reader chooses.
2. **How far may the model stretch the far review?**
   a) **Model inside a fixed safety net: every page at least once every 30 days, weak pages sooner
   (recommended)** · b) pure traditional rotation, the model only marks weak pages · c) model alone, strong pages
   may rest for months.
3. **The near track («القريب»):**
   a) **daily for 7 days, then growing gaps up to a week until day 30, about 12 recalls (recommended)** ·
   b) daily for 30 days, the traditional سبقي, about 30 recalls · c) the reader chooses in settings.
4. **Repetitions on the day a page is learned:**
   a) **to the criterion (3 clean recalls per chunk, the page once, once before sleep) and the rest on later days
   (recommended)** · b) a fixed traditional count on the day, e.g. 20 · c) the reader sets the count.
5. **Default pace of new pages for you now:**
   a) **2 pages a week at about 40 minutes a day, raised by the plan's suggestion when three weeks are clean
   (recommended)** · b) stay at 1 · c) one page a day (about 75 minutes).
6. **When the near or far track is weak:**
   a) **the plan advises «يوم تثبيت» and the reader may override (recommended)** · b) new pages are locked until
   the tracks recover · c) no gate, information only.
7. **Self-grades:**
   a) **count half, and cannot alone promote a page; an external check (partner, voice, or drill) is asked for
   (recommended)** · b) count fully · c) do not count; only checked recitations move the model.
8. **Weekly session:**
   a) **Friday by default, changeable, with «وضع الشريك» on the reader's phone (recommended)** ·
   b) Friday fixed, result entered by chips only · c) no session in the plan.
9. **Migration of «خطة تثبيت البقرة»:**
   a) **propose Al-Baqarah as memorized with strengths taken from the recorded weeks, the reader confirms
   (recommended)** · b) migrate silently · c) start fresh, the old plan kept read-only.
10. **Order of new pages offered at set-up:**
    a) **after the last memorized page, with «من جزء عمّ صعودًا» and «سورة أختارها» as choices (recommended)** ·
    b) mushaf order only · c) also the Turkish order (last page of each juz' first).
11. **Quran text for all 114 suras in the build** (needed for chunks, drills and voice check everywhere; data
    only, a few MB in all, loaded per sura and never in the precache as a whole):
    a) **import all now (recommended)** · b) sura by sura as the group reaches them.
12. **What the reader sees of the model:**
    a) **three words per page and one percentage for the whole (recommended)** · b) also the next due date per
    page · c) everything (strength in days, difficulty).
13. **First build:**
    a) **phase 1 on the Claude pages, then the site with the next two-day batch (recommended)** · b) wait until
    voice check on whole pages is measured · c) site directly.

---

## 9. Sources

Read for this document on 2026-12-05. "Abstract" = I read the abstract or the publisher's page, not the full
text. "Known" = a standard reference cited from the literature, link given, not re-read today.

**Spacing, retrieval, schedules**
- Cepeda, Pashler, Vul, Wixted & Rohrer (2006). Distributed practice in verbal recall tasks: a review and
  quantitative synthesis. *Psychological Bulletin* 132(3), 354–380. https://doi.org/10.1037/0033-2909.132.3.354 (known)
- Cepeda, Vul, Rohrer, Wixted & Pashler (2008). Spacing effects in learning: a temporal ridgeline of optimal
  retention. *Psychological Science* 19(11), 1095–1102. https://pubmed.ncbi.nlm.nih.gov/19076480/ (abstract)
- Latimier, Peyre & Ramus (2021). A meta-analytic review of the benefit of spacing out retrieval practice
  episodes on retention. *Educational Psychology Review* 33, 959–987. https://doi.org/10.1007/s10648-020-09572-8 (abstract)
- Karpicke & Roediger (2007). Expanding retrieval practice promotes short-term retention, but equally spaced
  retrieval enhances long-term retention. *JEP: Learning, Memory, and Cognition* 33(4), 704–719.
  https://profiles.wustl.edu/en/publications/expanding-retrieval-practice-promotes-short-term-retention-but-eq/ (abstract)
- Kang, Lindsey, Mozer & Pashler (2014). Retrieval practice over the long term: should spacing be expanding or
  equal-interval? *Psychonomic Bulletin & Review* 21, 1544–1550. https://doi.org/10.3758/s13423-014-0636-z (abstract)
- Roediger & Karpicke (2006). Test-enhanced learning. *Psychological Science* 17(3), 249–255.
  https://doi.org/10.1111/j.1467-9280.2006.01693.x (known)
- Karpicke & Roediger (2008). The critical importance of retrieval for learning. *Science* 319, 966–968.
  https://doi.org/10.1126/science.1152408 (known)
- Rowland (2014). The effect of testing versus restudy on retention: a meta-analytic review of the testing
  effect. *Psychological Bulletin* 140(6), 1432–1463. https://doi.org/10.1037/a0037559 (known)
- Gates (1917). *Recitation as a factor in memorizing.* Archives of Psychology 40.
  https://archive.org/details/recitationasfact00gaterich (known)
- MacLeod, Gopie, Hourihan, Neary & Ozubko (2010). The production effect. *JEP: LMC* 36(3), 671–685.
  https://doi.org/10.1037/a0018785 (known)
- Rawson & Dunlosky (2011). Optimizing schedules of retrieval practice for durable and efficient learning: how
  much is enough? *JEP: General* 140(3), 283–302. https://doi.org/10.1037/a0023956 (known)
- Bjork & Bjork (2011). Making things hard on yourself, but in a good way: creating desirable difficulties to
  enhance learning. In *Psychology and the Real World*, Worth, 56–64. (book chapter; known, no link verified)
- Pyc & Rawson (2009). Testing the retrieval effort hypothesis. *Journal of Memory and Language* 60(4), 437–447.
  https://doi.org/10.1016/j.jml.2009.01.004 (known)
- Brunmair & Richter (2019). Similarity matters: a meta-analysis of interleaved learning and its moderators.
  *Psychological Bulletin* 145(11), 1029–1052. https://pubmed.ncbi.nlm.nih.gov/31556629/ (abstract)
- Driskell, Willis & Copper (1992). Effect of overlearning on retention. *Journal of Applied Psychology* 77(5),
  615–622. https://doi.org/10.1037/0021-9010.77.5.615 (known)
- Rohrer, Taylor, Pashler, Wixted & Cepeda (2005). The effect of overlearning on long-term retention. *Applied
  Cognitive Psychology* 19, 361–374. https://doi.org/10.1002/acp.1083 (abstract)
- Dunlosky, Rawson, Marsh, Nathan & Willingham (2013). Improving students' learning with effective learning
  techniques. *Psychological Science in the Public Interest* 14(1), 4–58.
  https://doi.org/10.1177/1529100612453266 (known; the general review behind several rows of 2.1)

**Sleep, serial memory, forgetting**
- Diekelmann & Born (2010). The memory function of sleep. *Nature Reviews Neuroscience* 11, 114–126.
  https://doi.org/10.1038/nrn2762 (known)
- Mazza, Gerbier, Gustin, Kasikci, Koenig, Toppino & Magnin (2016). Relearn faster and retain longer: along with
  practice, sleep makes perfect. *Psychological Science* 27(10), 1321–1330.
  https://doi.org/10.1177/0956797616659930 (abstract and the journal's summary)
- Cowan (2001). The magical number 4 in short-term memory. *Behavioral and Brain Sciences* 24, 87–114.
  https://doi.org/10.1017/S0140525X01003922 (known)
- Rubin (1977). Very long-term memory for prose and verse. *Journal of Verbal Learning and Verbal Behavior*
  16(5), 611–621. https://doi.org/10.1016/S0022-5371(77)80023-6 (abstract)
- Rubin (1995). *Memory in Oral Traditions: The Cognitive Psychology of Epic, Ballads, and Counting-out Rhymes.*
  Oxford University Press. https://academic.oup.com/book/53811 (known)
- Murre & Dros (2015). Replication and analysis of Ebbinghaus' forgetting curve. *PLOS ONE* 10(7), e0120644.
  https://doi.org/10.1371/journal.pone.0120644 (known)
- Bahrick, Bahrick, Bahrick & Bahrick (1993). Maintenance of foreign language vocabulary and the spacing effect.
  *Psychological Science* 4(5), 316–321. https://doi.org/10.1111/j.1467-9280.1993.tb00571.x (known)

**Schedulers**
- Woźniak (1990). The SM-2 algorithm. https://super-memory.com/english/ol/sm2.htm (known)
- Settles & Meeder (2016). A trainable spaced repetition model for language learning. *ACL 2016.*
  https://aclanthology.org/P16-1174/ (known)
- Lindsey, Shroyer, Pashler & Mozer (2014). Improving students' long-term knowledge retention through
  personalized review. *Psychological Science* 25(3), 639–647. https://doi.org/10.1177/0956797613504302 (known)
- Ye, Su & Cao (2022). A stochastic shortest path algorithm for optimizing spaced repetition scheduling.
  *KDD '22.* https://doi.org/10.1145/3534678.3539081 (known)
- FSRS: the algorithm as documented by its community, version 6:
  https://expertium.github.io/Algorithm.html (read; the page gives the formulas as images, so the forms in 3.6
  are written from my knowledge of FSRS-4.5 and must be checked against the reference implementation at
  https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm, which I could not open today);
  Anki's note on its schedulers: https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm

**Metacognition, load, habit**
- Koriat & Bjork (2005). Illusions of competence in monitoring one's knowledge during study. *JEP: LMC* 31(2),
  187–194. https://doi.org/10.1037/0278-7393.31.2.187 (known)
- Nelson & Dunlosky (1991). When people's judgments of learning are extremely accurate at predicting subsequent
  recall: the "delayed-JOL effect". *Psychological Science* 2(4), 267–270.
  https://doi.org/10.1111/j.1467-9280.1991.tb00147.x (known)
- Dunlosky & Rawson (2012). Overconfidence produces underachievement. *Learning and Instruction* 22(4), 271–280.
  https://doi.org/10.1016/j.learninstruc.2011.08.003 (known)
- Sweller (1988). Cognitive load during problem solving. *Cognitive Science* 12(2), 257–285.
  https://doi.org/10.1207/s15516709cog1202_4 (known)
- Lally, van Jaarsveld, Potts & Wardle (2010). How are habits formed: modelling habit formation in the real
  world. *European Journal of Social Psychology* 40(6), 998–1009. https://doi.org/10.1002/ejsp.674
  (the university's summary: https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit)
- Gollwitzer & Sheeran (2006). Implementation intentions and goal achievement: a meta-analysis. *Advances in
  Experimental Social Psychology* 38, 69–119. https://doi.org/10.1016/S0065-2601(06)38002-1 (known)

**Quran memorization**
- Black, Mushtaq, Baddeley & Kapur (2020). Does learning the Qur'an improve memory capacity? Practical and
  theoretical implications. *Memory* 28(8), 1014–1023. https://doi.org/10.1080/09658211.2020.1811347
  (abstract: https://eprints.whiterose.ac.uk/id/eprint/164378/)
- Dzulkifli & Solihu (2018). Methods of Qur'ānic memorisation (ḥifẓ): implications for learning performance.
  *Intellectual Discourse* 26(2), 931–947.
  https://journals.iium.edu.my/intdiscourse/index.php/id/article/view/1238 (abstract)
- Dimyathi, Thabrani, Syairozi, Wibowo & Fatihunnada (2025). The cognitive-pedagogical link: working memory
  strategies and the enhancement of Qur'an memorization and retention. *Jurnal Pendidikan Islam* 11(2), 376–389.
  https://doi.org/10.15575/jpi.v11i2.44968 (abstract)
- Muttaqin et al. (2026). Professional and spiritual practices in sustaining mutqin Qur'anic memorization.
  *Jurnal Pendidikan Islam* 12(2), 217–236. https://doi.org/10.15575/jpi.v12i2.50667 (abstract)
- Qāri Mubashir (2020). The way to memorise the Qur'ān in the subcontinent: a detailed process.
  https://medium.com/how-to-memorise-the-quran/the-way-to-memorise-the-qur%C4%81n-in-the-subcontinent-a-detailed-process-869c429ab2df
  (read; a practitioner's account)
- Tarteel (2024). Quran memorization techniques: the Mauritanian method.
  https://tarteel.ai/blog/quran-memorization-techniques-the-mauritanian-method/ (read; popular)
- Fortier (2003). Une pédagogie coranique : modes de transmission des savoirs islamiques (Mauritanie).
  *Cahiers d'études africaines* 169–170. (not read for this document; listed as the academic reference to consult)
- QuranSheikh. What is the Ottoman method of memorizing Quran.
  https://www.quransheikh.com/ottoman-method-of-memorizing-quran/ (read; popular)
- Çelikkol & Akdağ (2026). A lost method in the history of Qur'an memorization. *Amasya İlahiyat Dergisi*, hifz
  special issue, 147–183. https://dergipark.org.tr/en/pub/amailad/article/1804595 (abstract; lists historical
  orders of memorization, including from the last pages of each juz' back to the first)
- Ṣaḥīḥ al-Bukhārī, كتاب فضائل القرآن, باب استذكار القرآن وتعاهده. https://sunnah.com/bukhari/66 (not quoted here;
  any hadith text shown in the app must be copied from a verified edition and reviewed)
