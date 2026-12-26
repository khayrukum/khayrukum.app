# Visual review of 2026-12-26 — the owner's decisions

The designer agent reviewed every page at four views (phone upright 390×844, phone sideways 844×390, tablet 820×1180,
desktop 1440×900): `review.md` (findings), `spec.md` (proposals P01–P13 and the build spec), `bars-review.md` and
`bars-spec.md` (the bars of «ملء الشاشة»), `boards/` (the pictures shown to the owner), `css/` (each proposal's rules).
The owner decided one proposal at a time, each with its picture (2026-12-26, Cairo time). His words are quoted.

| # | Proposal (picture in `boards/`) | Decision | His words |
|---|---|---|---|
| bars, sideways | `board-sideways-844` — A strip / B words at the sides / C round icon buttons at the corners | **C** | 20:05 «ج حلوة بالعرض» |
| bars, elsewhere | `board-upright-390` — one slim strip at the foot in place of the two bars | **Yes, with icons too** | 20:07 «تمام و ممكن بالايكونز برضه» |
| CSS limit | 44 KB → 45 KB for C | **Yes** | 20:07 «ماشي» |
| 1 | `P01-sheet-sideways` — the tafsir sheet beside the page, full height, when the phone is sideways | **Yes** | 21:24 «موافق عالاقتراح لل ٣» |
| 2 | `P02-stage-sideways` — the buttons of «وضع العرض» sideways: A a column at the edge / B a short strip / leave | **A** | the same answer |
| 3 | `P04-tablet` — «المصحف» on a tablet held upright: one large face instead of two small ones | **Yes** | the same answer |
| 4 | `P03-head-sideways` — sideways: a compact hub plate; title and back link on one line on inner pages | **Yes** | 21:35 «المقترح حلو» |
| 5 | `P05-hint` — «اسحب لتقليب الصفحة» shown once in the place of the page number, not as a green button on the page | **Yes** | 21:36 «موافق» |
| 6 | `P09-edges` — chips and tabs get the same firm edge as buttons (every page changes slightly) | **Yes** | 21:36 «ايوه» |
| 7 | `P06-card` — the answered question card: one coloured edge, a horizontal gold line above the answer, «استمع إلى الإجابة» at 44 px with the app's icon | **Yes** | 21:41 «تمام» |
| 8 | `P12-stage-button` — «وضع العرض» on the player as an ordinary button among the links | **No — it stays the full-width green bar** | 22:01 «لا بستخدمه كتير و عجبني» |
| 9 | `P07-gorow` — the links «اسمع / في المصحف / اختبرني / عن السورة» at 44 px with the app's icons; the sura's name in a cartouche on «عن السورة» | **Yes** | 22:02 «تمام» |
| 10 | `P08-review-mark` — one tag for «قيد المراجعة» / «من إعداد الموقع» / «لم يُراجَع بعد», the one the exams use | **Yes** | 22:05 «اه حلوه» |

Built without a decision (plain fixes, `spec.md`): the error toast's contrast at night (`P10`), the closed fold's gap,
the tafsir's line width on wide screens (`P11`), the round tabs scrolling away sideways (`P13`), and the stylesheet
clean-up (1,476 B of declarations written twice).

Also decided the same evening (22:05): «خلي المنفذين مش فابل عشان الليميت» — the developer agent runs on a smaller
model (`.claude/agents/app-developer.md`: `model: sonnet`, as the tester already does); the planner, the reviewer and
the designer are unchanged.

State when this was written: the bars (C and the strip) are built in the tree with MSH-21/MSH-22 and wait for one
push; items 1–7, 9, 10 and the plain fixes are not built yet.
