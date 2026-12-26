# Visual review of every page, four views — 2026-12-26

Owner, 20:05 Cairo: «اه وسع المراجعة الشكلية لكل الصفحات». The review of 2026-12-23 looked at 390 px upright and
1440 px only. This one walks every page of the README's map at **phone upright 390×844, phone sideways 844×390
(touch), tablet 820×1180, desktop 1440×900**, light and dark, in these states: first visit, loading, cannot load,
mid-round, graded, sheet open, bars shown and hidden.

## How I looked

- One scratch build of the working tree as it stood at 19:34 CET (`design-all/dist`, with the uncommitted
  `pages/mushaf.js` and `core/imm.js`), served by `tools/serve.mjs`, shot with Playwright. Nothing under `site/` or
  `dist/` was written; no test suite was run.
- «المصحف» with the print's fonts for pages 1–4 and 39–44 (`/tmp/kh/fonts`). The player with the tests' synthetic tones
  (`tests/lib/media-fixture.mjs`) routed onto the build. `/admin/` with the password gate taken out by the route.
- 124–129 states per view, 8 passes (4 views × light and dark): `shots/<view>-<theme>/<state>.png`
  (`p` upright, `l` sideways, `t` tablet, `d` desktop; `.full.png` is the whole page). Survey shots are at
  scale 1; the mock-ups and the boards at scale 2.
- Every state was also **measured** in the page (`audit/<view>-<theme>.json`): size of every control, contrast of
  every text node against what is behind it, the edge of boxed controls, text below 12 px, clipped text, anything
  outside the view, sideways scroll.
- Margins stood in for a phone: sideways 47 px left and right, 21 px foot; upright 34 px foot, none at the top
  (the site sets no translucent status bar, so the top inset is 0 in Safari and as an installed app).
- Not seen: a real iPhone or Android phone, the microphone («تسميع حر» is hidden without a speech model, so the top bar
  of «ملء الشاشة» is not in these shots — it is in `design-bars/`), real recitations, the service worker (blocked),
  pages 5–38 and 45–604 in the print's fonts.

Whole numbers below are CSS px unless a ratio is given.

## Result in six lines

1. Upright on a phone the site is in good order: no sideways scroll in any of 1,000 shots, no text below AA except
   one toast, the direction «ورق المصحف» holds on the pages that existed on 2026-12-23.
2. **Sideways is where it breaks.** Three overlays cover Quran text or leave a third of the screen for it, and every
   page spends a third to three quarters of the 390 px on its own head.
3. **A tablet held upright gets the worst mushaf of all four views**: two faces at 15.9 px type with 280 px of the
   screen empty.
4. What was built after 2026-12-23 works, but took its controls from the old stock: 36 px text links with a typed
   ▶, a green block lying on line 15, a plain bold line where the direction has a cartouche, two different marks for
   «قيد المراجعة».
5. One real contrast failure: the error toast at night, 2.15:1.
6. The stylesheet has no dead selector, but 1.4 KB of it is the same declarations written twice (list in `spec.md`).

## Findings by weight

Each row: page · view · what is wrong · measurement · picture. `P nn` is the proposal in `spec.md` and its board in
`boards/`.

| # | Page | View | What is wrong | Measured | Picture |
|---|---|---|---|---|---|
| 1 | «المصحف», a verse tapped | sideways | The tafsir sheet and the page bar together take 60 % of the screen; the verse the reader tapped is cut and three lines of tafsir show. | sheet 156, bar 78, page left 156 of 390; tafsir 366 high in a 156 window | `shots/l-light/mushaf-sheet.png` · P01 |
| 2 | «المصحف» | sideways | The foot bar lies on lines 14–15 of both faces (already reviewed; the owner chose C). Listed so the order is whole. | bar 78 of 390 | `shots/l-light/mushaf.png` · `design-bars/` |
| 3 | «وضع العرض» | sideways | The control strip is a slab from edge to edge for four 44 px buttons, across the second line of the verse. | 820×55 at y 262; 2 words under it; 600 px of the slab hold nothing | `mock/stage-now.png` · P02 |
| 4 | «المصحف» | tablet upright | Two faces side by side at half size while the lower part of the screen is bare. A phone shows this page larger than a tablet does. | faces 394×616, Quran type 15.9; buttons end at 901 of 1180: 279 empty | `shots/t-light/mushaf.png` · P04 |
| 5 | A failed sound | dark, all views | The error toast is white on the night's light orange. | 2.15:1 (#fff on #e9a07a); AA asks 4.5 | `mock/toast-now.png` · P10 |
| 6 | «المصحف», first visits | upright | «اسحب لتقليب الصفحة ×» is a solid green button laid on the last line of the page. | 181×44 at y 684–728; line 15 at 673–688 | `mock/hint-now.png` · P05 |
| 7 | Hub | sideways | The plate takes three quarters of the first screen; with «تابِع» lifted, nothing of «اليوم» shows. | plate 287 of 390 | `mock/head-hub-now.png` · P03 |
| 8 | Every inner page | sideways | The way back, the title and its sub-line are stacked as upright; content starts a third of the way down. | `#main` starts at 132 of 390 (quiz), 215 (matn's first line) | `mock/head-quiz-now.png`, `shots/l-light/matn.png` · P03 |
| 9 | A question answered (exams, «اختبار أي مدى», random, «مراجعة الأخطاء») | all | Two vertical rules side by side — the card's coloured edge and the answer's gold rule — and the graded card is outlined all round as well. Five shapes in one card: gold «اكشف», boxed «أخفِ», a green-outlined pill «استمع», three grade buttons, a badge. | `.q` edge 4.8 + outline 1; `.ans` rule 3.2; «استمع» 139×40 | `mock/card-now.png` · P06 |
| 10 | Links to the same stretch («اسمع», «في المصحف», «اختبرني», «عن السورة») | all | Built as small text buttons with a typed ▶, while the player draws the same three destinations 44 px high with the app's icons. | 36 high in 22 states per view; player's: 44 | `mock/gorow-mushaf-now.png` · P07 |
| 11 | The tafsir sheet | desktop, tablet | The text runs the whole width of the window. | 1404 wide, ≈ 162 characters a line at 1440; 791 at 820 | `mock/taf-d-now.png` · P11 |
| 12 | «متن التحفة», «متن الجزرية» | tablet, desktop | Two pages side by side set the abyat smaller than body text; chapter names smaller still. | abyat 11.2–11.6 (tablet), 10.4–11.6 (desktop, where body text is 20); chapter names 8.6–10.5; bayt numbers 6.5–7.9 | `shots/t-light/matn.png`, `shots/d-light/matn-jaz.png` · P04 covers the tablet |
| 13 | Drills («ما رقمها؟», «خريطة الصفحة») | sideways | The sticky row of rounds plus the card are taller than the screen: «التالي» is cut after every answer. | row 57 + card 354 = 411 > 390; «التالي» at y 360–404 | `mock/drill-now.png` · P13 |
| 14 | «الاستماع والتكرار» | all, worst at night | «وضع العرض» is the widest, most solid thing on the page — heavier than the play button, which the direction made the page's one strong moment. At night it is a mint bar. | 358×44 solid; play 68 round | `mock/stagebtn-dark-now.png` · P12 |
| 15 | Chips, round tabs, choices, order cards | all | Their edge is the decorative hairline; buttons and fields beside them have the strong one. Two edges for "something you press". | 1.34:1 on the page, 1.46:1 on a card (night 1.8, 1.63); `.btn` 3.55:1 on a card, 3.26:1 on the page | `mock/edges-quiz-now.png` · P09 |
| 16 | Closed folds that are panels (random's «نطاق الاختبار», the player's «ضبط بداية المدى ونهايته», «نص تحفة الأطفال») | all | The text sits high in the box: the panel's gap is kept for the hidden content. The folds of «قبل أن تبدأ» were fixed for this; these were not. | 90 high, should be 78 | `mock/edges-random-now.png` · P09 |
| 17 | «عن السورة» | all | The sura's name is a plain bold line inside the card. The direction gives sura names a cartouche (`.tx-h`). | — | `mock/gorow-sura-now.png` · P07 |
| 18 | «متن الجزرية» and its sharh | all | «قيد المراجعة» is said three ways: a grey centred line over the page, grey words chained with dashes in the sharh box, and the orange tag in the exams. | — | `mock/review-now.png` · P08 |
| 19 | «المصحف» | upright | The page bar is two lines high whenever «تلاوة» is there (reviewed today; proposal A is not decided). | 108 with the foot margin | `shots/p-light/mushaf.png` · `design-bars/` |
| 20 | «المصحف» pickers | desktop | Three fields stretch across the window (F7 of 2026-12-23, still open). | 1,320 wide | `shots/d-light/mushaf.png` |
| 21 | «خطة الحفظ», setup | all | The four paces are pills two lines high of different widths (F9 of 2026-12-23, still open). | 57 high | `shots/p-light/plan-setup.png` |
| 22 | The random exam's range | all | In one panel the Quran's span is chosen with full-width fields under their labels, each poem's with two 80 px fields beside theirs. | 324 against 80 wide | `shots/p-light/random-ctl-all.png` |
| 23 | Loading | all | While data is on its way a page is its title on bare paper; the hub is wholly blank (by design, so that nothing moves). Not seen on a kept copy; seen for 2.5 s with the data held back. | — | `shots/p-light/*-loading.png` |
| 24 | «المصحف» when nothing at all can be read (its index too) | all | The page stays empty under its title: no words, no way on. A single page that cannot be read does say so, with «أعد المحاولة». | `#main` empty after 6 s | `tmp/mu-fail-390.png`, `tmp/mu-nofont-390.png` |

## (a) Phone held sideways

Rows 1, 2, 3, 7, 8, 13 above, and:

- **What holds:** no sideways scroll on any page; the player is not sticky and fits (280 high); the hub's cards, the
  exams' cards and the pickers keep their 624 px column with 110 px of margin each side; «وضع العرض» with its
  controls hidden is the best screen of the app (`shots/l-light/stage-idle.png`).
- «المصحف» with the bars hidden: two whole faces, Quran type 8.5–9.1 px. That is what MSH-21 asks for; it reads only
  with a pinch. Not a finding against the build — a fact for the owner.
- «متن التحفة» sideways outside «ملء الشاشة»: the two pages take the width, so only their first four lines show
  under the head (`shots/l-light/matn.png`); P03 gives 58 px back.
- The sharh over the matn in «ملء الشاشة»: the same squeeze as row 1 (`shots/l-light/matn-jaz-full.png`).
- Sticky rows sideways: the rounds' row (57) and the plan's tabs stay fixed; the player's rule already lets go on a
  short screen. P13 gives the rounds and the plan the same rule.

## (b) Built after 2026-12-23 and not in the agreed direction

| Built | What is off «ورق المصحف» | Row |
|---|---|---|
| Sideways «المصحف», the bars of «ملء الشاشة» (12-26) | boxed buttons and a solid green arrow over the page | 2 — decided (C) |
| The verse's sheet sideways (12-26) | never laid out for a short screen | 1 |
| The swipe hint (`core/imm.js`; I did not check its date) | a primary button used as a notice, on Quran text | 6 |
| «عن السورة» (12-24) | no cartouche; its links are the small text buttons | 17, 10 |
| Links under the mushaf page, in the quiz's head, in «قبل أن تبدأ» | typed ▶, 36 px | 10 |
| «متن الجزرية», its sharh, its exam (12-25) | three marks for «قيد المراجعة»; source links 22 px high in a 14 px line | 18 |
| Random exam over the whole mushaf (12-25) | two pickers in one panel; the fold's dead gap | 22, 16 |
| «عشوائي / بالترتيب» (12-25) | right as chips; on «الإخفاء التدريجي» they make a third row of controls in a third shape (tabs, chips, boxed buttons) | 15 · `mock/edges-quiz-now.png` |
| Typed signs where the icon set has a drawing or needs one | ▶ («اسمع», «استمع إلى الإجابة», «تلاوة»), ← → (every page turn, «التالي», «ابدأ الاختبار»), ↻ («اختبار جديد», the stage), ⛶ («وضع العرض»), ＋ － (folds), × (close) — VIS-07's "not done yet" list has grown, not shrunk | — |

In the direction, and built after that date: the folds of «قبل أن تبدأ», the sura page's structure, the chips of the
random exam, the under-review tag inside exam prompts, the Jazariyya's pages.

## (c) Consistency across pages

**One shape per kind of control — today's stock**

| Kind | Shapes in use |
|---|---|
| Go somewhere | card with icon (hub) · `.btn` with icon (player) · `.btn.small` with typed ▶ (go rows) · underlined link («افتح السؤال») · `.linkbtn` |
| Choose one of a few | chip (pill) · round tab (pill, its own rule with the same look) · two-line pill (plan) · `.choice` box |
| Do | `.btn` 12 px corners · `.btn.primary` · `.btn.show` gold — used for «اكشف الإجابة» **and** for «ابدأ الاختبار ←» **and** for «آية عشوائية» · `.play` pill · `.g` grade |
| Field | select and input, 8 px corners, filled with the page colour inside a card (they read as sunk or disabled) |

Corner radii in use: 5.6, 6.4, 8, 9.6, 11.2, 12, 12.8, 14.4, 16, 17.6, 25.6 and the pill — eleven values between 5 and
26 px. Three would do (fields and tags 8, buttons and inner boxes 12, cards 14.4).

**Type scale.** Titles are in order (Amiri 700 30.4 / 20 / 17.6). Small UI text is not: 12.7, 12.8, 13.3, 13.6, 14.1,
14.4, 14.7, 15.2 px — eight sizes inside 2.5 px (0.8, 0.83, 0.85, 0.88, 0.9, 0.92, 0.95 rem). Two would do: 0.8 and
0.9 rem. No cost; `spec.md` K3.

**Tap targets under 44 px** (the same list in every view; counts are states of the upright pass):

| Control | Size | Where |
|---|---|---|
| «▶ اسمع», «في المصحف», «اختبرني», «عن السورة» | 60–89 × 36 | mushaf, quiz, sura (22 states) |
| «اختبار التحفة», «▶ الاستماع إلى التحفة», «اختبار الجزرية» | 91–142 × 36 | matn pages |
| «▶ استمع إلى الإجابة / البيت» | 134–139 × 40 | every answered question with sound |
| ±5 s | 40 × 40 | player |
| «قدّم / أخّر البداية ثانية», «احفظ تلاوة هذا المدى…» | 59 × 36, 297 × 36 | player |
| «أضف» (plan), «ابدأ الخطة من جديد» | 54 × 36, 107 × 36 | plan |
| a bayt (opens its sharh) | 315 × 23 Jazariyya, × 26 Tuhfa; 285 × 21 sideways | matn — under the tested minimum of 24 (NFR-A11Y-02) at 21–23; rows are 28 apart, so the spacing exception of WCAG 2.5.8 holds |
| «افتح السؤال», «اختبرني في الصفحة …», the sharh's sources | 22 high, inline | history, sharh |
| speed chips 37–43 wide, first letters 26–38 wide, hidden words 18–39 wide | named exceptions or text-sized by nature | — |

**Contrast.** Text: one failure (row 5). Disabled buttons 3.61:1 (allowed). The rub' star «۞» in the frame's gold on
its green tile 2.24:1 (night 2.78) — ornament, the word «الحزب» beside it carries the meaning. Control edges: row 15.

**Spacing.** The 16 px gutter, the 17.6 px rhythm between blocks and the 12 px inside cards hold on every page. The
exceptions are rows 16 and 22, and the player's third row of links breaking 2 + 1 at 390 (`shots/p-light/range.png`).

**Same thing, same place.** The page turn is «→ … ←» with the next page as a solid green block on «المصحف» and the
matn, but «السابق → … التالي ←» with words in the random exam and round buttons in «وضع العرض». The question's star
leads its number when the row has no tags and sits in the middle of the row when it has
(`shots/p-light/random-q.png`).

## (d) Fine — do not touch

- The hub upright, first visit and returning, light and dark: the plate, «تابِع» lifted, sections with the star.
- The mushaf page's paper, frame and print fonts, in both themes; the sura header; the rub' marker.
- «وضع العرض» typography, its top tools, its progress line; the tinted word being recited.
- The player's card: the ringed play button, the star knob, the three chips, the lists that open over it.
- The three grade buttons with sign and word, and the filled chosen state.
- The matn's page upright (gold rules, justified hemistichs, the lit bayt).
- The folds of «قبل أن تبدأ» and of «عن السورة»; «سجلي» tiles and bars; the plan's day view.
- Settings, «عن التطبيق», «الخصوصية», 404, the admin's list: plain and in order.
- Dark theme as a whole: every text pair measured passes but the toast.
- Desktop inner pages: one 900 px column at 125 %; nothing to add.

## Files

`shots/` every state · `audit/` the measurements · `sheets/` one contact sheet per view and theme ·
`boards/` before/after per proposal and `boards/top-ten.png` · `mock/` each mock-up at true size, scale 2 ·
`spec.md` proposals, exact rules, bytes · `src/` the scripts and the proposals' CSS.
