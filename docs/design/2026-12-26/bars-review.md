# «ملء الشاشة» in «المصحف» — review of the two bars (2026-12-26)

Owner, 19:26 Cairo, phone held sideways: «و الزراير كبيرة و فوق و تحت». He is right, and the designer had not looked
at these bars before. Measured on the scratch build `/tmp/kh/new` (page 42, the print's fonts, CSS px), with the
microphone and a recitation available as on his trial phone. Pictures: `board-sideways-844.png`, `board-upright-390.png`.

## What is on the screen today

| | Top bar `#muFr.mu-fr` | Foot bar `.mt-nav` |
|---|---|---|
| Holds | one button, «تسميع حر» (plus a meter and a status line while reciting). The jump controls `.mu-nav` are **not** in it — they are under the page in «ملء الشاشة» and cannot be reached there | «→», the page («ص ٤١–٤٢»), «▶ تلاوة», «صغّر العرض», «←» |
| 844×390 | 53.6 px (44 px button + 0.3 rem above and below) | 56.8 px (44 px buttons + 0.4 rem); 77.8 px with a 21 px home-indicator margin |
| 390×844 (47 / 34 px margins) | 100.6 px | 107.9 px — the labels break into two lines, so the buttons are 61 px high |

## Findings

1. **Two bars for five controls.** A whole bar 844 px wide exists for one button. Together they take 110 px of 390
   (28 %; 131 px = 34 % with the phone's foot margin). Upright: 209 px of 844 (25 %).
2. **They cover Quran text.** Sideways the pages are fitted to the height (MSH-21): a line every 19.1 px, type 9.1 px.
   The top bar hides both page heads (sura, juz'); the foot bar hides line 15 of both pages (y 329–339 under a bar that
   starts at 333; with the foot margin it starts at 312 and line 15, 309–318, is wholly under it), the frame's lower
   rule and the page's own foot line. Upright the foot bar starts at y 736 and the frame ends at 763: line 15 is
   under it there too. A reader who taps to see where he is loses the last line he was reading.
3. **Too heavy for what they sit on.** Button labels are 16 px beside Quran type of 9 px — the interface speaks
   1.8 times louder than the page. Each button is a white box with a 1 px `--line-strong` edge; «←» is a solid green
   44×44 block, the darkest mark on the screen, heavier than the mushaf's frame.
4. **Empty room is ignored.** Sideways the two pages are 500 px wide in the middle of 844: 172 px of bare paper
   colour on each side (93 px at 667×375, 79 px at 568×320) — and the controls are laid over the text instead.
5. **Not the site's language.** `docs/design/2026-12-23-visual-review.md` set «ورق المصحف»: one strong moment per
   screen, gold leaf for hairlines, green for what you act on. Here the strong moment is the page, and five boxed
   buttons plus a green block compete with it. Nothing ties the bars to the frame (no leaf hairline, no green text).
6. **Unstable height.** Upright the foot bar is 57 px without «تلاوة» and 108 px with it (two-line labels). The same
   bar outside «ملء الشاشة» wraps the same way.
7. **Kept, because they are right:** 44 px targets, safe-area insets, فصحى labels, one name per control, the fade
   after 3 s and the tap that brings the bars back (MSH-17), the order (previous page on the right, RTL).

Not in this review's scope but seen: the first-visit hint «اسحب لتقليب الصفحة ×» also lies on line 15 upright
(`now-390-light.png`).
