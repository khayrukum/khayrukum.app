# Plan — a tap anywhere closes the sheet; a matn's two whole pages sideways; "always consistent" (2026-12-27)

Planner: app-planner. Nothing here is built. Branch `v1` at 4653c74 with another plan's uncommitted work in the tree
(the Quran text font, step 3: it has `docs/REQUIREMENTS.md`, `README.md`, `TRACEABILITY.md`, `fonts.css` and others
open). **This work starts after that step is committed**, or the lead gives the three documents to one hand at a time.
Figures marked *measured* come from `node tools/build.mjs --out /tmp/kh-plan` of this tree and Playwright (Chromium,
touch) on that build, today. KB = 1,024 B.

## 1. Goal, in the owner's words

2026-12-27 14:49 (Cairo): **«في المصحف و التحفة لما ادوس على ايه او بيت الشرح بيفتح عايز لما ادوس في اي مكان يقفل .. و
بالعرض اعرض الصفحتين كاملين زي ماعملنا في المصحف... خليك دايما كونسيستنت»**

- A. «المصحف» (tafsir of a tapped verse) and a matn's page (sharh of a tapped bayt): a tap anywhere outside closes it.
- B. Sideways, a matn's page shows its two pages whole, as «المصحف» does (MSH-21, MSH-22).
- C. A standing rule: pages of the same kind behave the same.

## 2. What exists today, and what is missing

| | «المصحف» (`pages/mushaf.js`) | a matn's page (`pages/matn.js`, every poem) |
|---|---|---|
| Opens | tap on a word → `pick()`; sheet `#muTaf.mu-taf`, fixed at the foot, 40vh, in and out of «ملء الشاشة» (MSH-15) | tap on `.mt-b` → `sharh()`; box `#mtSh > #mtBox`: **in the page's flow under the links** outside «ملء الشاشة», fixed above the strip (≤ 45vh) inside it (MTN-05, MTN-07, MTN-09) |
| Closes | same verse again · «×» (`#muTafX`) · Escape · a turn to pages without the verse | same bayt again only. **No Escape, no «×»; a page turn leaves it open** on a bayt no longer shown |
| Tap on another verse / bayt | **switches** to it (MSH-15: «replaces it») | **switches** to it |
| Tap elsewhere (margin, page button, link) | sheet stays; the control acts | box stays; the control acts |
| Focus | words are not focusable (MSH-15, «not done»); after «×» the focus falls to `<body>` | the bayt is a `<button aria-pressed>` |
| Not a verse's sheet | the result of «التسميع الحر» uses the same `#muTaf` with `sel = null` (`result()`) | the box that says the sharh did not come: a tap on its bayt asks again and keeps it (OFF-05b) |
| Sideways 844×390, *measured* | two whole pages 250×390, always in the layout of «ملء الشاشة», round signs beside them, hub sign (MSH-21/22) | two pages of **406×634 in a view 390 high** (cut, the document scrolls, 1,116 px); in «ملء الشاشة» 422×659 scrolling inside; the strip of 45 px. Type 13.2 px (Tuhfa), 11.9 px (Jazariyya) |
| Layout code | `WIDE`, `SQUAT`, `AUTO`, `SIDE`, `auto()`, `full()`, `room()`, `fit()`, `bars()`, `lay()`, `turned()`, `foot()` | its own `WIDE` (same string); `fit()` (type by `typeSize`), `render()` on a delayed `resize`; nothing for a short view |
| Stylesheet | the side controls are scoped to «المصحف»: `.mt-imm .mu~.mt-nav …` and `#muPrev/#muNext/#muInfo/#muFull/#muHome` (`app.css`, the `@media (min-aspect-ratio:8/5) and (max-height:31.24em)` block) | none |

Both pages already share `core/imm.js` (`immBars`, `sign`, `swipeHint`) and the classes `mt-sp`, `mt-pg`, `mt-nav`,
`mt-imm`, `mt-idle`. Swipe (right goes forward, 50 px) and the arrow keys are the same code written twice.

Found while measuring (the cause of what he sees, and a trap for step 4): `.mt-pg{padding:5% 6% 3%}` is a share of the
**screen's** width, not the page's. With the pages fitted to 390 px of height it leaves 148 px of text and type of
**5.7 px**. With the padding in px (6/10/3, tried by hand) the same pages give *measured*:

| view | page | Tuhfa type | Jazariyya type | upright 390×844 today |
|---|---|---|---|---|
| 844×390 | 250×390 | 9.8 px | 8.9 px | 13.5 / 12.2 px |
| 667×375 | 240×375 | 9.4 px | 8.5 px | |

No hemistich is cut. That is the mushaf's sideways size (9–10.5 px, MSH-21), which he chose from a picture.

Odd last page: both poems have an even number of pages today (6 and 12), so it does not show; the test fixture poem
(TST-120) has one page, and a lone page is drawn alone and centred. «المصحف» never has the case (604 pages).

**Ids** (grep of REQUIREMENTS.md and the plans, today): highest in use MSH-23, MTN-11, NFR-FEEL-10, TST-140;
TST-141…143 are taken by the font plan. This plan takes **MSH-24, MTN-12, MTN-13, NFR-FEEL-11, TST-144, TST-145,
TST-146**. (MSH-16 is unused and stays so.)

## 3. What is decided here (the lead may overrule; the owner's questions are in §6)

**The closing tap (MSH-24, MTN-12) — the same words for both pages.** While a verse's tafsir or a bayt's sharh is open:

1. A tap (a pointer's `click`) **anywhere outside the sheet's own box closes it and does nothing else**: no page turn,
   no control pressed, no link followed, no other verse or bayt opened, the bars not hidden. "Outside" is every
   element that is not inside `#muTaf` / `#mtSh` — the page, its margins, the strip or the round signs, the header,
   the links — wherever the sheet stands (see 7). A tap inside the sheet does what it does there («×», «أعد المحاولة»,
   «عن السورة», a source's link) and closes nothing by itself.
2. Another verse / bayt: **closes only** (default of Q1) — overturned by the owner, see the end. Today both pages switch; "anywhere closes" on a page that
   is nearly all words would otherwise rarely close. The same verse / bayt: closes, as today.
3. A swipe, the arrow keys, the pickers, `?p=`/`?b=`: turn the page as always (a swipe is not a tap and is not
   swallowed). The sheet **closes when no page shown holds its verse / bayt** — the mushaf's rule today, now the
   matn's too (upright every turn closes a bayt's sharh; with two pages a turn of the spread does).
4. Escape closes on both. «×» is on both (new in the matn, named «إغلاق الشرح», as «إغلاق التفسير»).
5. A `click` that no pointer made (`detail` 0: the keyboard's Enter on a control, a screen reader, a switch) is not a
   closing tap: the control does what it does. Those readers close with Escape, «×» or the bayt's own button.
6. Focus: if it was inside the sheet when it closed, it goes to what opened it — the bayt's button; in «المصحف»,
   whose words take no focus, to the faces' place (`#muSp`, `tabindex="-1"`) — without scrolling. Otherwise it is
   left where it is.
7. Sideways: the same rule. Design item 1 (`docs/design/2026-12-26/DECISIONS.md`, P01: the sheet beside the face,
   not built) is not built here and is not contradicted: the rule goes by the sheet's element, not by where it
   stands, so the face left beside the sheet is "outside". When P01 is built, NFR-FEEL-11 asks for `#mtSh` with it.
8. After the closing tap, in «ملء الشاشة», the controls are shown and fade after three seconds (MSH-17 as it is);
   the faces do not move (NFR-FEEL-03).
9. Recorded exceptions (NFR-FEEL-11): the result of «التسميع الحر» is not a verse's sheet and closes by «تم» only
   (a result is not lost to a stray tap, NFR-FEEL-04); the matn's «تعذّر تحميل الشرح» box keeps its retry tap on its
   own bayt (OFF-05b) — every other tap closes it.

**Sideways matn (MTN-13)** = MSH-21 and MSH-22 (b) read for a matn's page, with the same media queries and names:
two whole pages (0.64, as high as the view between the phone's margins), nothing scrolls, always in the layout of
«ملء الشاشة» on a phone held sideways (`AUTO`), the layout follows the phone and his choice / page / open sharh /
history do not (MSH-21 b1–b4, b7), «ملء الشاشة / صغّر العرض» not shown there, round signs beside the pages where the
view is at least 8:5 — right: the hub's sign, («صغّر العرض» where shown), the page before, the chip «ص ١–٢»; left:
the page after, filled. No microphone, no triangle (a matn's page has none). The chapter list and the links
«اختبار … / الاستماع إلى …» are reached upright, as the mushaf's pickers are (MSH-21 b5). A short wide window with a
mouse keeps the ordinary page and gets the same whole-page fit (MSH-21 c). Swipe, keys and page numbers unchanged.
**Odd last page:** it keeps its right-hand place and size, with an empty place of a page beside it (in every
two-page view, not only sideways).

**Shared, not written twice** — moved into `core/imm.js` (both pages load it; no page else does):
`WIDE`, `SQUAT`, `AUTO`, `SIDE`; `room(sp, full)` (the generic half of the mushaf's `room()`: the faces' block size
and centring out of «ملء الشاشة», the side margins in it, each page's largest width); `between(el, on)` (a sheet's
place between the two columns of signs — today four inline styles in `bars()`); `tapOut(open, box, close, pass)`.
«المصحف» keeps what is its own (the frame's paddings, the rub' note, `fit()` by measured lines); the matn keeps its
`fit()` by `typeSize`. The matn's functions take the mushaf's names: `auto`, `full`, `lay`, `turned`, `foot`.
Stylesheet: the block's selectors lose `.mu~` and gain the matn's ids.

## 4. Steps (one developer pass each; tester after each; e2e at 390×844 and 844×390, touch, light theme)

### Step 1 — `tapOut` and «المصحف» (MSH-24, amends MSH-15)
- Files: `core/imm.js` (`tapOut`: one capture `click` listener on `document`, registered when the page starts, so
  before `immBars`' own; `preventDefault` + `stopImmediatePropagation`), `pages/mushaf.js` (use it with
  `open = () => sel && !$taf.hidden`; `tabindex="-1"` on `#muSp`; focus rule 6), `docs/REQUIREMENTS.md` (MSH-24 with
  the owner's words; MSH-15's «a tap on another verse replaces it» marked amended), `TRACEABILITY.md`.
- Tests, **TST-144** (`tests/e2e/sheet.test.mjs`, new; real touches as in `imm.test.mjs`), each at both sizes, in
  and out of «ملء الشاشة» upright: (a) tap on the margin, on another verse, on the same verse → sheet hidden,
  `mu-open` gone, and for another verse no sheet and its tafsir not asked for; (b) tap on «الصفحة التالية», on the
  reciter's sign (stubbed), on a link of the row, on the hub's sign sideways → closed, page number / address /
  audio state unchanged; the second tap acts; (c) a swipe turns the page and closes only when the verse left;
  (d) Escape and «×» close; focus from «×» is on `#muSp`, `scrollY` unchanged; keyboard Enter on «الصفحة التالية»
  with the sheet open turns the page; (e) the result of «التسميع الحر» stays on a tap outside; (f) a tap inside the
  sheet's text closes nothing; (g) in «ملء الشاشة» the faces' boxes are equal before and after, the controls are
  shown after the tap (`mt-idle` absent), no `pageerror`.
- Existing tests that say "replaces" (`range.test.mjs` MSH-15, `imm.test.mjs` TST-131 g) follow the new rule.
- Budgets: JS only, about +0.3 KB in both graphs. Offline: nothing fetched. NFR-FEEL-02: the sheet goes in the
  tap's own frame.

### Step 2 — the matn's sharh (MTN-12, amends MTN-05)
- Files: `pages/matn.js` (`tapOut` with `pass` = the retry tap of OFF-05b; Escape; «×» in the box's first row with
  existing classes `row`, `btn`; `go()` drops `sel` when its page is not shown; focus to the bayt's button),
  `core/strings.matn.ar.js` (`shClose: 'إغلاق الشرح'`, `x: '×'`), REQUIREMENTS (MTN-12), TRACEABILITY.
- Tests, TST-144 h–n, the same list as step 1 read for a bayt, on `matn/` and `matn/?m=jazariyya`: tap on the
  paper beside the text, another bayt (`aria-pressed` false on all, no box), the same bayt, «الصفحة التالية», «اختبار
  …» link, the chapter list (the box closes; see §5 for the native list); swipe upright closes; Escape; «×» is
  ≥ 44×44 px and named; focus returns to the bayt; OFF-05b's box still retries on its bayt and closes on any other
  tap; `feel.test.mjs` «bayt again → closed» still passes; no horizontal scroll at 320 and 390 px.
- Budgets: no CSS (if «×» needs a rule, stop and tell the lead). JS matn +≈0.4 KB.

### Step 3 — the shared layout pieces, «المصحف» unchanged (no new id: MSH-21/22 as they are)
- Files: `core/imm.js` (`WIDE`, `SQUAT`, `AUTO`, `SIDE`, `room`, `between`), `pages/mushaf.js` (imports them; its
  `room()` = the shared call + its own paddings; `bars()` calls `between($taf, sd)`), `pages/matn.js` (imports `WIDE`).
- Tests: none new. **TST-131, 132, 133, 134 and `free.test.mjs`, `range.test.mjs` pass untouched** — that is the
  acceptance; plus a unit line in `tests/unit/` that `matn.js` and `mushaf.js` define none of the four strings.
- Budgets: mushaf graph about −0.3 KB, matn +≈0.6 KB.

### Step 4 — a matn's two whole pages sideways (MTN-13; amends MTN-03, MTN-07, MSH-22 a/b, MSH-18's wording)
- Files: `pages/matn.js` (`auto`, `full`, `lay`, `turned` on `matchMedia(SQUAT)`'s own `change` — layout and `fit()`
  with nothing drawn again; `foot()` split from `render()`; `room(sp, full())` before the first draw, then the page's
  padding in px while `SQUAT` (see §2; mushaf does the same inline); `#mtHome` (`sign(..., 'i-home', S.titles.hub)`,
  `href('')`) shown beside the pages only; `#mtFull` hidden while `auto()`; `immBars(full(), nav, close, st.imm)`
  with the mushaf's `close`; `between(#mtSh, side)`; the place kept upright, `upY`; the empty place beside an odd
  last page: `<section class="mt-pg alt" aria-hidden="true" style="visibility:hidden">`), `assets/css/app.css`
  (in the one `@media` block: `.mt-imm .mu~.mt-nav` → `.mt-imm .mt-nav` four times; add `#mtHome`, `#mtFull`,
  `#mtPrev`, `#mtNext`, `#mtInfo` beside their `#mu…` twins), REQUIREMENTS (MTN-13 with the measured sizes),
  TRACEABILITY.
- Tests, **TST-145** (`tests/e2e/matn-side.test.mjs`, modelled on TST-131/132), both poems: (a) 844×390, 915×412,
  667×375 touch: opens with two pages whole in the view (each box inside it, ratio 0.64 ± 0.01, equal heights),
  `scrollHeight` of document and of `.mt-sp` = the view, type ≥ 8 px, no `.h` wider than its box, CLS ≤ 0.05;
  (b) round signs 44 px beside the pages, over no page's box, inside the phone margins `imm.test.mjs` uses (44 px at the side, 21 px at the foot); their names; the chip
  «ص ١–٢»; the hub's sign leads to the hub and «رجوع» returns to the same pages; no `#mtFull`; (c) signs fade after
  3 s, a tap brings them back and turns nothing, a swipe turns two pages with them hidden; (d) upright → sideways →
  upright: page, open sharh (its bayt in view), `ui:matn` and `history.length` unchanged, the scroll place given
  back; with «ملء الشاشة» chosen upright it is still on after the turns; «رجوع» sideways leaves the page; (e) the
  sharh open sideways stands between the signs and covers none, the pages scroll under it, tap outside closes
  (step 2); (f) 1280×480 with a mouse: header kept, pages whole and equally high, «ملء الشاشة» still his choice;
  (g) upright 390×844 and 1440×900: boxes and type as before this step (numbers taken before the step);
  (h) the fixture poem with one page and one with three: the last page at the right-hand place, its box equal to a
  full spread's right page, the empty place not announced; (i) TST-132 e's sideways half is rewritten to the signs.
- Budgets: **CSS about +50 B** (−16 for `.mu~`, +≈65 for five ids). If it does not fit, the matn's five positions
  are set inline by `lay()` instead — no stylesheet change, as MSH-21 first did. JS matn +≈1.2 KB.
- NFR-FEEL: nothing lost at a turn; no dead end sideways (the hub's sign; upright for the rest).

### Step 5 — the standing rule and the map (NFR-FEEL-11)
- Files: REQUIREMENTS §7.0 (NFR-FEEL-11, text below), `README.md` (§«خريطة الموقع»: the sentence on the sideways
  mushaf and the one on the signs say «المصحف وصفحة المتن»; the English `mushaf` and `controls` lines: `matn/` is in
  the same layout sideways, and «a tap outside closes the tafsir / the sharh»), TRACEABILITY, `CLAUDE.md` rule 1
  (the lead's hand, not the developer's — line below), `.claude/agents/reviewer.md` and `app-tester.md` one line
  each: "check NFR-FEEL-11 for every page of the same kind".
- Tests, **TST-146** (`tests/e2e/same-kind.test.mjs`): one table of gestures run on `mushaf/` and on `matn/` by the
  same code, at both sizes — tap opens; tap outside, Escape, «×», the same item again close; a swipe right goes
  forward; the page chip's form; sideways two whole pages and the same signs in the same places (±1 px for the ones
  both have); upright one strip of 45 px; «ملء الشاشة» in and out. A new row is added whenever one of the two pages
  gets a gesture or a layout rule.
- Then: the usability reviewer walks both pages at 390×844 and 844×390 (NFR-FEEL-10), `npm test`, one push.

**NFR-FEEL-11 Consistent** MUST (owner 2026-12-27 14:49 Cairo: «خليك دايما كونسيستنت»): pages of the same kind answer
the same gesture the same way and follow the same layout rule. «المصحف» and every matn's page are one kind: a tap
opens the verse's / the bayt's sheet; a tap outside, Escape, «×» or the same item again closes it; a swipe and the
arrows turn the page; sideways the two pages are whole and the signs stand beside them; upright one strip at the
foot; «ملء الشاشة» and «رجوع» behave alike. A change to one of them is made to the others in the same piece of work,
or the difference is written here as a decided exception with the owner's words. Exceptions today: (1) the matn has
no «تسميع حر» and no «تلاوة» sign; (2) the result of «التسميع الحر» closes by its button only; (3) the retry tap of
OFF-05b; (4) where the matn's sharh stands outside «ملء الشاشة» (Q2). Test: TST-146.

**CLAUDE.md, rule 1, one line to add:** "Pages of the same kind («المصحف» and every matn's page; the exams; the
players) behave the same — same gesture, same layout rule; change one, change the others in the same piece of work
or record the exception (NFR-FEEL-11, owner 2026-12-27: «خليك دايما كونسيستنت»)."

## 5. Budgets, risks, what cannot be tested here

*Measured* on this tree:
- CSS **45,808 B of 46,080 — 272 B free**; this plan about +50 B. The font plan's step 3 is not finished: measure
  again before step 4.
- JS per page graph (the build's own rule), limit 153,600 B: **mushaf 141,068 B — 12,532 free; matn 83,608 B —
  69,992 free.** This plan: mushaf about +0.1 KB net, matn about +2.5 KB.
- Precache of the full build (computed): 1,995.8 KB of 2,048 — 52.2 KB free; this plan about +2.5 KB. No new file.
- Offline: no new request; the sharh and tafsir are read as today.

Risks:
- `tapOut` and `immBars` both listen on `document` in the capture phase: the order is by registration. The waking
  tap (bars hidden) cannot meet an open sheet (a sheet keeps the bars), but the tester tries it.
- A native `<select>` (the chapter list, the mushaf's pickers) may open its list before the `click` that closes the
  sheet can stop it. Accepted if so: the sheet closes, the list is open, nothing is lost; the tester writes what
  happens.
- Step 3 touches `room()` of a page with 30 layout tests; it is a move, not a rewrite. Any changed number fails it.
- Sideways the matn's type is 8.5–9.8 px (upright 12–13.5): what "two whole pages" costs, as in «المصحف».
- Step 1 changes what he has today in «المصحف» (a tap on another verse no longer switches) — Q1.

For the owner to try on the trial address, on his iPhone (not testable here): the closing tap in Safari (no page
turn, no ghost tap on what was under the finger); the turn sideways and back on the matn with the browser's bars
coming and going (`100dvh`), the notch side; the size of the type sideways for both poems.

## 6. Owner decisions (each has a default; no step waits)

- **Q1.** With a tafsir / sharh open, a tap on **another** verse / bayt: **(أ) يغلق فقط** — default, as «في أي مكان
  يقفل» says; **(ب) ينتقل إلى الآية / البيت الآخر** (as today on both pages; a tap beside the text still closes). It is
  the `pass` argument of `tapOut` on each page: one line to change either way.
- **Q2.** (with two pictures when asked) Outside «ملء الشاشة» the matn's sharh opens **in the page, under the
  links**, while the tafsir is a sheet fixed at the foot: **(أ) يبقى كما هو** — default, written as exception 4;
  **(ب) يصير لوحة ثابتة أسفل الشاشة مثل التفسير** (a further step, about +100 B of CSS that the stylesheet may not
  have).

## Decided after the first push (2026-12-27)
- Q1 → (ب): a tap on another verse or bayt changes the sheet to it (owner 21:30 Cairo, on the trial: «المفروض يغير الشرح للبيت الجديد ميقفلش الشرح خالص»). The lead's default (أ) was wrong.
- Q2 → (ب): the matn's sharh is the tafsir's fixed sheet (owner 20:26, with three pictures: «خليها متسقة»).
- The room kept after closing is removed (owner 20:31, a screenshot of an empty half screen).
