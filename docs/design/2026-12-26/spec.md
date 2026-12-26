# Proposals, build spec and bytes — 2026-12-26

Nothing under `site/` was touched. Every mock-up is the real page of the scratch build (`design-all/dist`) drawn by
Playwright at scale 2, with the proposal's rules added after `app.css` (`src/css/<file>`) and, where the markup must
differ, a small edit of the page made by `src/mock.mjs` — each such edit is named below so the developer knows what
the picture stands on. Boards: `boards/Pnn-*.png` (today on the right, proposal to its left). Row numbers are those
of `review.md`.

## Bytes first

Measured on the built files: `app.css` 43,931 + `fonts.css` 1,102 = 45,033 of 45,056 (23 free).
`node src/budget.mjs` applies every rule change below to the built file and prints this table:

| Step | Bytes | Running total (free of 45,056) |
|---|---|---|
| K0 clean-up (no change on screen) | −1,476 | 43,557 (1,499) |
| P10 toast · P09 fold gap and edges · P06 card · P05 hint · P13 · P11 · P04 queries | −191 | 43,366 (1,690) |
| P04's page size on a tablet (one rule, estimated) | ≈ +110 | 43,476 (1,580) |
| P01 the verse sheet beside the face | +477 | 43,953 (1,103) |
| Bars A + C, already with the owner (`design-bars/spec.md`: +12, +844 as estimated there) | +856 | 44,809 (247) |
| P02 **B** short strip | +103 | 44,912 (144) |
| P02 **A** rail instead of B | +107 more | 45,019 (37) |
| P03 compact head sideways | +502 | 45,521 — **465 over** |

**So:** with the clean-up, proposal C and everything in this file except P03 fit in today's 44 KB. P03 needs either the
45 KB the owner is already being asked for (559 B would then be free), or the reserve K1 below. If the owner says no
to 45 KB, C no longer depends on it.

JS: the edits are small and spread — `core/go.js` +≈150 B (icons in the row), `pages/mushaf.js` +≈120 B (P01's class)
and −≈60 B (the two inline `insetBlockEnd` lines), `core/imm.js` ≈ 0, `core/answer-audio.js` and `pages/exam.js`
+≈60 B each (icon), `pages/matn.js` +≈80 B, `pages/range.js` ≈ 0. The largest page is `mushaf` at 143.9 of 150 KB
(figure from `design-bars/spec.md`); nothing here comes near the limit. Precache (3.7 KB free): the stylesheet shrinks
by about 0.2 KB after bars and P01–P02, the JS grows by about 0.5 KB, two or three icons for C and P12 add about
0.6 KB to `ui.svg` — a net of about +0.9 KB, 2.8 KB left. I did not build it, so these are estimates.

## K0 — clean-up of the stylesheet (ask nobody; no change on screen)

No selector in the built file is dead: every class and id in it is written by a page (eight are built from parts in
JS: `r-mid`, `hz-strong/mid/weak`, `fo/fw/fm/fb`). The waste is repetition. `node src/clean.mjs` writes
`tmp/app-clean.css` and prints each step:

| Step | Bytes |
|---|---|
| `.st-memo[hidden]`, `.st-taf[hidden]`, `.mu-taf[hidden]` `{display:none}` — `[hidden]{display:none!important}` already rules | −88 |
| `.notes a{color:var(--accent)}` — repeats `a{…}` | −29 |
| One rule for `.btn.primary`, `.chip[aria-pressed=true]`, `#echoBtn[data-on]`, `.rt[aria-selected="true"]` | −152 |
| One rule for `.task.checked .main`, `.rw.m`, `.mu-free .mu-l .fm` | −96 |
| One rule for `.intro`, `.prompt`, `.field` | −92 |
| One rule for `.banner.good`, `.banner.offline`, `button.fl:hover`, `button.hw:hover` | −90 |
| `.bar>i` with `.prog>i` | −79 |
| `.frag.qf` with `.task .main.qf` | −70 |
| `.roundnav` with `.kv` | −68 |
| `.chip.bad[aria-pressed=true]` with `.hz-weak` | −67 |
| `.grow`, `.addrow input`, `.txs .tx .bayt` | −64 |
| `:focus-visible` with `label.btn:has(+ input.sr-only:focus-visible)` · `.row` with `.rng` · `.ord-i.on` with `.choice.on` | −57 each |
| `.hz-head .txt` with `.task .t` | −53 |
| `.rw.w` with `.mu-free .mu-l .fw` · `.mt-nav` with `.mu-taf .row` · `.ic.g` with `.qtag.alt` · `.gradetag.mid` with `.who-tag.m` | −48, −47, −46, −44 |
| `.btn.danger` with `.mu-frv .bad` · the two `…mt-imm .mt-sp{padding-block-end:…46vh}` · `.field label` with `.tile span` | −41, −41, −35 |
| `.stage.idle .fade` with the `.mt-idle …` rule · `.ord-t` with `.mu-fr .small` | −30, −25 |
| **Total** | **−1,476** |

Each joined rule stands where the first of its members stood. **Checked:** every state of the upright light pass and
of the desktop dark pass (128 each) was
drawn with the built file, then the cleaned file was put in its place in the same page and the computed style of
every element and its `::before`/`::after` compared, all properties: no difference that the unchanged file put in the
same way does not also show (two states re-wrap text on any stylesheet reload; playing states move with time).
Not checked that way: hover, focus and pressed states that were not on screen, the sideways and tablet views. The developer should run the suite's visual and a11y tests on it. Some of these
rules go anyway with the bars work (`.mu-fr`): take the smaller figure where they overlap (−25 and −30 at most).

Reserves, not counted above:

- **K1 dark tokens written twice** — `@media (prefers-color-scheme:dark){:root:not([data-theme=light]){…}}` (457 B)
  and `:root[data-theme=dark]{…}` (414 B) hold the same 23 values. If the theme script in each page's head always set
  `data-theme` (the saved choice, else the system's, and again when the system changes), the media block could go:
  **−457 B**, for about 120 B more in the inline script (its CSP hash changes) and a listener. `light-dark()` would do it
  without script but leaves iOS 17.0–17.4 without a night theme; not proposed.
- **K2 `--warn` is `--bad` again** — night: the same two values; day: #8f4419 against #9a4b1f on the same soft colour
  (5.75:1 against 5.09:1). One pair of tokens: **−111 B**, and the under-review tag turns a shade lighter by day.
- **K3 type and corners** (no bytes): small text to two sizes, 0.8 and 0.9 rem, in place of 0.8, 0.83, 0.85, 0.88,
  0.9, 0.92, 0.95; corners to 0.5 rem (fields, tags), 0.75 rem (buttons, inner boxes), 0.9 rem (cards) and the pill,
  in place of eleven values. Changes are a pixel or two each; do it with the visual tests open.

## P01 — the verse's sheet with the phone on its side (row 1) · `boards/P01-sheet-sideways.png`

The sheet stands beside the face that holds the verse, the whole height of the screen, in place of the other face:
the tapped verse stays in view with its page, and the tafsir has 390 px instead of 156.

`src/css/sheet-side.css`, 477 B:

```css
@media (min-aspect-ratio:11/10) and (max-height:31.24em){
.mt-imm .mu-taf{inset-block:0;inset-inline:auto 0;inline-size:50%;block-size:auto;border-block-start:0;border-inline-start:1px solid var(--leaf);padding:max(.6rem,var(--st)) .9rem max(.6rem,var(--sb)) max(.9rem,var(--sl))}
.mu-tl.mt-imm .mu-taf{inset-inline:0 auto;border-inline:0 solid var(--leaf);border-inline-end-width:1px;padding-inline:max(.9rem,var(--sr)) .9rem}
.mu-open.mt-imm .mt-sp{padding-block-end:var(--nb)}}
```

JS (`pages/mushaf.js`): when a verse is chosen, `document.body.classList.toggle('mu-tl', word.closest('.mt-pg').classList.contains('l'))`;
in this layout do not write `$taf.style.insetBlockEnd` (the mock-up clears it; with it the sheet stops 78 px short).
With C, the corner buttons on the sheet's half are under it while it is open; its «×» closes it.
Mock-up stands on: the class set by hand; the bars hidden as after three seconds.
Not checked: the sheet with «تسميع حر» running; a face narrower than half the screen at 667×375 (the sheet is 50 %
there too, 333 px); the matn's sharh, which has the same squeeze and could take the same rule for `#mtSh`.

## P02 — the controls of «وضع العرض» with the phone on its side (row 3) · `boards/P02-stage-sideways.png`

Inside the existing `@media (orientation:landscape) and (max-height:32em)` block:

- **A, a rail at the edge** (`src/css/stage-rail.css`, +210 B inside that block): the four buttons stand in a column
  at the left, in the same place as C's page button on «المصحف»; the text gives up 58 px on that side and nothing is
  ever under them (0 words; today 2).
  `.st-ctl{inset-inline:auto max(.5rem,var(--sl));inset-block:0;margin-block:auto;block-size:max-content;flex-direction:column;gap:.5rem;padding:.35rem}.stage{padding-inline-end:calc(max(1rem,var(--sl)) + 3.6rem)}`
- **B, a short strip at the foot** (`src/css/stage-pill.css`, +103 B): as wide as its buttons (223 px instead of 820),
  on the line of the progress bar. Cheaper; it still touches the last line's marks (1 word under it in the mock-up).
  `.st-ctl{inset-inline:0;margin-inline:auto;inline-size:max-content;inset-block-end:max(.4rem,var(--sb))}`

Recommended: A, because sideways the owner chose corners and edges for the mushaf and this is the same answer.
`core/stage.js` sizes the text from its box, so A needs no change there; I did not test A with the tafsir panel open.

## P03 — a page's head with the phone on its side (rows 7, 8) · `boards/P03-head-sideways.png`

`src/css/head-side.css`, 502 B, one block `@media (max-height:32em) and (min-aspect-ratio:8/5)`:

```css
.plate{flex-flow:row wrap;justify-content:center;column-gap:.8rem;padding-block:.6rem .7rem}.plate.lifted{padding-block-end:3.4rem}
.plate img{inline-size:2.6rem;block-size:2.6rem}.plate h1{font-size:1.7rem}.plate p{flex-basis:100%;max-inline-size:none}.plate p+p:not(.rd){display:none}
.wrap{position:relative}.homelink{position:absolute;inset-inline-end:max(1rem,var(--sl))}h1{font-size:1.6rem;min-block-size:2.75rem;display:flex;align-items:center}
```

Hub: logo beside the title, the hadith under them, the line «رفيقك…» not shown sideways: the plate is 173 px instead
of 287 and «اليوم» is on the first screen. Inner pages: the way back stands at the far end of the title's line:
content starts at 74 px instead of 132. No markup change. Not checked: a long title beside the way back (the exams' «اختبار ١٠ – الربعان ١٩–٢٠»; if it reaches the link it
must wrap under it, so give `h1` `padding-inline-end:10rem` there); `.mt-wide` pages at 64 em and
up are not touched (the query is for short screens only).

## P04 — a tablet held upright shows one face (rows 4, 12) · `boards/P04-tablet.png`

Two faces only when the view is wider than it is tall, or on a wide screen:

| Rule today | Becomes |
|---|---|
| `@media (min-width:47.5em),(min-aspect-ratio:11/10){.mt-pg.alt{display:flex}…}` | `@media (min-width:64em),(min-aspect-ratio:11/10){…}` |
| `@media (max-width:47.49em) and (max-aspect-ratio:11/10)` (twice: the sticky page buttons; the page's height in «ملء الشاشة») | `(max-width:63.99em) and (max-aspect-ratio:11/10)` |
| — | in that range from 47.5 em: `.mt-pg{max-inline-size:calc((100dvh - 20.5rem)*.64)}` so the face, the links and the buttons fit one screen (820×1180: face 545×852, Quran type 22 px; today 15.9) |

JS: `WIDE` in `pages/mushaf.js` and `pages/matn.js` and the query in `core/imm.js` line 21 are the same strings —
change them together (a turn must move one page, not two, and the swipe hint applies). Mock-up stands on: the second
face hidden by CSS and the page re-measured by a resize; page turns were not exercised. The same rule gives the matn
one page on a tablet (larger abyat; I did not measure the matn in the mock-up). Desktop matn (row 12) is not solved by this: its page is
bound by the window's height; raising the abyat there means fewer lines a page — a content decision, not proposed.

## P05 — the swipe hint (row 6) · `boards/P05-hint.png`

The hint is said once in the page line of the bar («اسحب لتقليب الصفحة» in the accent, where «ص ٤٢ – الوجه الأيسر»
stands), and gives the line back at the first turn or after six seconds. Nothing lies on the page.
CSS: the rule `.swh{…}` goes (−103 B). JS (`core/imm.js`): instead of appending a button, write the text into the info
element passed in (`#muInfo` / `#mtInfo`, already `aria-live`) and restore it on the first `go()`.

## P06 — a question that was answered (row 9) · `boards/P06-card.png`

- The answer stands under a horizontal gold-leaf hairline (as the mock-up of 2026-12-23 had it) instead of beside a
  vertical one: `.ans{border-block-start:1px solid var(--leaf);padding-block-start:.6rem;…}` (−4 B).
- A graded card keeps its soft outline and colours only its thick edge:
  `.q.r-ok{border-inline-start-color:var(--ok)}` and the same for `r-mid`, `r-bad` (+39 B).
- «استمع إلى الإجابة / البيت» is a chip with `i-listen`, 44 px, pressed while it plays (the chip's pressed look is
  already there): `class="chip"` in `core/answer-audio.js` and `pages/exam.js`, the typed ▶ out of the strings, and
  both `.play` rules go (−234 B).

Not proposed: touching the grade buttons or the gold «اكشف الإجابة». Separate small thing: «ابدأ الاختبار ←» under
«قبل أن تبدأ» wears the gold of «اكشف»; it is the page's next step and should be `.btn.primary` (no bytes).

## P07 — one look for the links to the same stretch (rows 10, 17) · `boards/P07-gorow.png`

`core/go.js` `goRow` and `aboutLink`: `class="chip"` instead of `btn small`, each with its icon through `ui.icon()`
— `i-listen`, `i-mushaf`, `i-test` — and the ▶ out of `S.go.listen`. 44 px high, the same drawings as the player's
own links. The matn's «اختبار التحفة», «الاستماع إلى التحفة» the same way. No CSS.
«عن السورة»: the card's `<h2>` takes `class="tx-h"` (the cartouche that exists for sura names). No CSS.
`.btn.small` stays for the admin's and the plan's small actions; of those, «أضف» in the plan should be a full `.btn`.

## P08 — one mark for «قيد المراجعة» (row 18) · `boards/P08-review-mark.png`

`pages/matn.js`: the line over the page and the states in the sharh box («قيد المراجعة», «من إعداد الموقع»,
«لم يُراجَع بعد») are each a `<span class="review">` — the tag the exams use — after «البيت ٤», not words chained
with dashes. No CSS. The sharh's source links: give the line `line-height:2` or make them one link per line (22 px
high today).

## P09 — edges and the closed fold (rows 15, 16) · `boards/P09-edges.png`

- `details.sum:not([open]){gap:0}` → `details.panel:not([open]){gap:0}` (+2 B): 90 → 78 px, the text centred.
- `.chip,.rt,.choice,.ord-i{border-color:var(--line-strong)}` (+57 B) after those rules: 1.34:1 → 3.26:1 on the
  page, 3.55:1 on a card; pressed and graded states keep their own colours (they are more specific). This is the one
  item here that changes the look of every page a little — a row of fourteen tabs gets firmer. Owner's choice 6.

## P10 — the error toast at night (row 5) · `boards/P10-toast-dark.png`

`.toast.error{background:var(--bad);color:#fff}` → `color:var(--surface)` (+10 B): 2.15:1 → 7.78:1 at night,
6.08:1 by day. Do it whatever else is decided.

## P11 — the tafsir's line on a wide screen (row 11) · `boards/P11-tafsir-wide.png`

`.mu-taf{…padding:.6rem max(.9rem,var(--sl),50% - 22.5rem) calc(.6rem + var(--sb))…}` (+14 B): the sheet still
spans the window, its text keeps the site's 45 rem column. Phones are unchanged.

## P12 — «وضع العرض» on the listening page (row 14) · `boards/P12-stage-button.png`

The button joins the player's row of links as its first, a `.btn` like its neighbours («وضع العرض», «تابِع في
المصحف» / «اختبرني», «عن السورة»): the row is 2 + 2 at 390 instead of 2 + 1, and the play button is again the one
solid thing on the card. `pages/range.js` markup only; the typed ⛶ goes and wants a drawn `i-full` (the same icon C
needs for «ملء الشاشة»; about 0.2 KB in `ui.svg`). If the owner wants it to stay loud, keep `primary` on it inside
the row.

## P13 — drills with the phone on its side (row 13) · `boards/P13-drill-sideways.png`

`@media (max-height:32em){.nowbar{position:static}}` → `{.nowbar,.rounds,.hz-tabs{position:static}}` (+17 B): on a
short screen the row of rounds scrolls away like the player already does, and the card (354 px) with «التالي» fits
the 390.

## Not proposed, and why

- The page turn's solid green arrow and the two-line bar upright: `design-bars/spec.md` A covers both.
- Rows 20–22 (desktop pickers, the plan's paces, the poems' range fields): real but small; each is one rule or one
  template line — `.mu-nav{max-inline-size:45rem;margin-inline:auto}` (+46 B), the paces as a one-column `.list` of
  rows, the poems' «من / إلى» in the Quran picker's layout. Take them with the next work on those pages.
- Loading skeletons (row 23): I saw the empty state only with the data held back by 2.5 s; a skeleton would add rules
  for a state a kept copy should not show. Timing was not measured here.
- Row 24: an empty «المصحف» when even its index cannot be read wants the quiz's banner («تعذّر التحميل… أعد المحاولة»);
  that is the developer's and the usability reviewer's, not a matter of looks.

## Requirements to amend when built

VIS-03 (icons in the go rows; the cartouche on «عن السورة»), VIS-05 (the answer under a horizontal rule), VIS-07 (the
player's row holds «وضع العرض»; a short screen lets the rounds go), MSH-17/MSH-21 (the sheet beside the face
sideways), NFR-FEEL-07 (two faces by shape, not by 760 px), STG-24 (the controls' place sideways), NFR-A11Y-02 (the
36 and 40 px controls are gone from the list). The README's map does not change: same pages, same names.
