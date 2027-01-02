# «ملء الشاشة» bars — proposals, recommendation, build spec (2026-12-26)

Nothing under `site/` was touched. Every mock-up is the real page of the scratch build `/tmp/kh/new` (print fonts,
page 42) rendered by Playwright with the proposed stylesheet in place of `app.css` — true size, deviceScaleFactor 2.
Sideways shots carry an iPhone's margins (47 px left and right, 21 px foot); upright 47 px top, 34 px foot.

## Proposals

| | Picture | What it is | Covers of the page (844×390) | CSS cost |
|---|---|---|---|---|
| Today | `shots/now-844-light.png`, `now-844-dark.png`, `now-390-light.png` | two bars | heads, line 15, foot line — 110 px | — |
| **A** | `shots/A-844-light.png` | one strip at the foot, 45 px + the phone's foot margin, holding everything; no top bar; labels without boxes, green | the page's foot line only; all 15 lines stay visible (line 15 ends about 6 px above the strip) | **+12 B** (fits: 11 B left) |
| **B** | `shots/B-844-light.png`, `B-844-dark.png` | sideways: the same controls stand in the empty bands beside the pages — right: «صغّر العرض», «→», the page; left: «تسميع حر», «←», «▶ تلاوة». Upright and everywhere else: A's strip | **nothing** | A + 534 B as CSS, or A + ~0.5 KB of JS and 0 B of CSS (below) |
| **C** | `shots/C-844-light.png` | B's places with round 44 px icon buttons and a chip for the page | nothing | A + 844 B, two new icons (microphone, shrink) in `ui.svg`; the written labels go |

Upright (the same for A and B): `shots/AB-390-light.png`, `AB-390-dark.png`. Boards: `board-sideways-844.png`,
`board-upright-390.png`, `board-B-light-dark.png`. Checks: `shots/checks/` (667×375, reciting sideways and at 360 px,
outside «ملء الشاشة» at 390 and 1440, «متن تحفة الأطفال»).

## Recommendation

**B sideways, A everywhere else.** Sideways the page is the whole picture and the controls become margin notes — it
answers «كبيرة» (labels 14.4 px, no boxes, no green block) and «فوق وتحت» (no bar at all). Upright one 45 px strip
replaces 209 px of bars and no line of Quran is under it. C looks more like "buttons" but drops the names the reader
knows and costs the most; keep it only if the owner finds B's bare words too quiet.

## Build spec

### 1. One strip: `.mt-nav` (both pages, in and out of «ملء الشاشة»)

Template, `pages/mushaf.js` — the `#muFr` row goes; its three children move into `.mt-nav`, in this order:

```
#muPrev  .btn.quiet            «→»            (aria-label as now)
#muInfo  .muted.small          aria-live
#muFrS   .muted.small  role=status  hidden while empty
#muFrM   .meter        hidden unless reciting
#muFree  .btn.quiet.small      «تسميع حر»     hidden until rec.available()
#muPlay  .btn.quiet.small      hidden until a recitation exists
#muFull  .btn.quiet.small      «ملء الشاشة» / «صغّر العرض»
#muNext  .btn.quiet            «←»            (no `primary`)
```

`pages/matn.js`: `#mtPrev .btn.quiet`, `#mtFull .btn.quiet.small`, `#mtNext .btn.quiet` (no `primary`).
Reused as they are: `.btn`, `.btn.quiet` (no box, `--accent` text: 7.4:1 light, 8.5:1 dark), `.btn.small` (0.9 rem),
`.btn.mic.on` (the red «انتهيت»), `.meter`, `.muted`, `--leaf`, `--bg`, `--sb/--sl/--sr/--st`.

Sizes: strip = 2.75 rem (44 px) + 1 px `--leaf` hairline on top + `--sb` below; inline padding `max(.6rem,var(--sl))`
as now; no gap; every button 44 px high, at least 44 px wide, padding `0 .5rem`, one line; arrows 1 rem, labels
0.9 rem; the page text 0.8 rem / 1.35, `--muted`, takes the free room, at most two lines. While reciting
(`.mu-free`): `#muInfo` and `#muPlay` are hidden, the status is a centred line above the buttons (the strip is then
66 px; `--nb` follows it by itself because it is inside the measured bar).

Stylesheet (`site/assets/css/app.css`; strings as in the built file). Net **+12 B → 45,045 of 45,056**; the resulting
file is `src/app-A.css`.

| # | Rule today | Becomes | Bytes |
|---|---|---|---|
| R1 | `.mt-nav{justify-content:space-between;flex-wrap:nowrap}` | add `;gap:0;border-block-start:1px solid var(--leaf)`, then four new rules: `.mt-nav .btn{padding:0 .5rem;min-block-size:2.75rem;white-space:nowrap}` `.mt-nav .muted{flex:1;padding-inline:.4rem;font-size:.8rem;line-height:1.35;max-block-size:2.75rem;overflow:hidden}` `.mu-free .mt-nav{flex-wrap:wrap}` `#muFrS{flex:0 0 100%;order:-1;max-block-size:none;text-align:center}` | +333 |
| R2 | `.mt-imm .mt-nav,.mt-imm .mu-fr,.mt-imm #mtSh{transition…}` | drop `.mt-imm .mu-fr,` | −15 |
| R3 | `.mt-idle .mt-nav,.mt-idle .mu-fr,.mt-idle #mtSh{…}` | drop `.mt-idle .mu-fr,` | −16 |
| R4 | `.mt-imm .mt-nav,.mt-imm #mtSh{…padding:.4rem max(.6rem,var(--sl)) calc(.4rem + var(--sb));…}` | `padding:0 max(.6rem,var(--sl)) var(--sb)` | −18 |
| R5 | `.mu-fr{flex-wrap:nowrap;align-items:center;gap:.6rem}` | removed | −53 |
| R6 | `.mu-fr .meter,.echo-turn .meter{…}` | `.mt-nav .meter,.echo-turn .meter{…}` | +1 |
| R7 | `.mu-fr .small{flex:1;min-inline-size:0}` | removed | −39 |
| R8 | `.mt-imm .mu-fr{position:fixed;inset-inline:0;inset-block-start:0;z-index:41;margin:0;background:var(--bg);padding:calc(.3rem + var(--st)) .6rem .3rem}` | removed | −150 |
| R9 | `.mu-free #muPlay{display:none}` | `.mu-free #muPlay,.mu-free #muInfo{display:none}` | +17 |
| R10 | upright, outside: `.mt-nav{…padding-block:.4rem calc(.4rem + var(--sb))}` | `padding-block:0 var(--sb)` | −18 |
| R11 | `.mt-imm .mu-taf{inset-block-end:calc(4.7rem + var(--sb));…}` | `inset-block-end:var(--bb)` (the bar's measured height; 4.7 rem was the old bar) | −15 |
| R12 | `.mt-imm{…;--nt:var(--st)}` and three `var(--nt)` | `var(--st)` in the three places, the declaration removed (no top bar is left to measure) | −15 |

JS that goes with it: `immBars(on, nav, null, close)` — the `top` argument, `--nt` and `mu-hasfr` are no longer needed;
`$fr.hidden = false` becomes `$btn.hidden = false`; `say()` also sets `$s.hidden = !text`; the two
`$taf.style.insetBlockEnd = …` lines can go (R11). Tests that name `#muFr`, `.mu-fr` or the `primary` arrow:
`tests/e2e/imm.test.mjs`, `free.test.mjs`, `range.test.mjs`.

One thing A cannot solve by CSS: upright, with both «تسميع حر» and «▶ تلاوة» present, the page text has 31–61 px and
«ص ٤٢ – الوجه الأيسر» is clipped (`shots/checks/A-390-outside.png`). Proposed: upright the strip says «ص ٤٢» only — the
face's name is printed under the page and in its `aria-label` (owner's choice 3).

### 2. Sideways bands (B) — «المصحف» only

When: `st.imm`, and `(min-aspect-ratio:8/5) and (max-height:31.24em)` (SQUAT plus a band of at least 46 px each side;
narrower squat windows keep the strip). «متن تحفة الأطفال» keeps the strip: its pages fill the width.

Places (physical sides, the page is RTL): edge distance `max(.5rem, inset)` at the sides, `max(.25rem, inset)` top
and foot.

| Control | Side | Block position |
|---|---|---|
| `#muFull` «صغّر العرض» | right | top |
| `#muPrev` «→» | right | middle (`top:calc(50% - 1.375rem)`) |
| `#muInfo`, `#muFrS` | right | foot |
| `#muFree` «تسميع حر» | left | top |
| `#muFrM` meter | left | `top:3.5rem`, 4.5 rem wide |
| `#muNext` «←» | left | middle |
| `#muPlay` «▶ تلاوة» | left | foot |

Each is `position:fixed`, `white-space:normal`, `max-inline-size:calc(50vw - 64dvh - 1rem - max(var(--sl),var(--sr)))`
(109 px at 844×390 with margins, 78 px at 667×375 where «صغّر العرض» takes two lines — `shots/checks/B-667.png`). The
bar itself: `inset-block:0 auto;block-size:0;padding:0;border:0` — still one element, so the fade (R2, R3) works as now.

Two ways to pay, same picture:

- **(a) CSS**, `src/rails-B.css`, 534 B → the budget would have to go from 44 KB to 45 KB (490 B of the new KB left).
- **(b) JS, 0 B of CSS** — recommended inside today's limits; `room()` already sets the faces' sizes this way for the
  same reason. About 0.5 KB in `pages/mushaf.js` (page JS 143.9 KB of 150; precache 4 KB free). Sketch, not run by
  me — the mock-ups used (a):

```js
// in room(): q is SQUAT
const side = q && st.imm && matchMedia('(min-aspect-ratio:8/5)').matches;
const R = 'right:max(.5rem,var(--sr))', L = 'left:max(.5rem,var(--sl))', T = 'top:max(.25rem,var(--st))', M = 'top:calc(50% - 1.375rem)', B = 'bottom:max(.25rem,var(--sb))';
const at = { muFull: [T, R], muPrev: [M, R], muInfo: [B, R], muFrS: [B, R], muFree: [T, L], muFrM: ['top:3.5rem;inline-size:4.5rem', L], muNext: [M, L], muPlay: [B, L] };
ui.$('.mt-nav').style.cssText = side ? 'inset-block:0 auto;block-size:0;padding:0;border:0' : '';
for (const id in at) ui.$('#' + id).style.cssText = side ? `position:fixed;${at[id].join(';')};max-inline-size:calc(50vw - 64dvh - 1rem - max(var(--sl),var(--sr)));white-space:normal` : '';
```

`core/imm.js`, needed for B either way: the bar now measures 0 px high, and `set()` writes `--nb:0px` while
«تسميع حر» or the tafsir is open — in the mock-up the faces then moved down 10.5 px (`shots/checks/B-844-recite.png`,
NFR-FEEL-03). In `set()`: when `nav.offsetHeight` is 0, remove `--nb` (leave the default `var(--sb)`); `--bb` stays 0,
so the tafsir sheet sits on the screen's foot (give it `var(--sb)` of bottom padding there).

### 3. Requirements to amend when built

MSH-17 and NFR-FEEL-08 («التسميع الحر adds a row at the top» → a status line above the strip; sideways nothing lies
over the pages), MSH-21 (a) («shown, they cover the foot of the pages as before» → sideways they cover nothing),
TST-101 b, TST-131; README's map is unchanged (same controls, same names).

### Not verified

The JS route (b) and the `imm.js` change were not run; real devices were not used (margins were stood in for); no
test suite was run, by instruction. The tafsir sheet over the bands and a keyboard's focus ring on the bare labels
were not shot.
