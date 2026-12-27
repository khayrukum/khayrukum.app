# Plan — the makharij drawing in the Jazariyya's sharh (2026-12-27)

## 1. Goal
Owner, 2026-12-27 20:04 Cairo: «عايز ازود الانميشن ده في خيركم في شرح الجزرية اللي عاملينه», then «كل الحروف».
The prototype (`/home/claude/m/w.html`: side view of the mouth, tongue moving from rest to the letter's pose, air
dots, vocal folds, a ring on the makhraj, play/pause, letter buttons) goes into the sharh box of abyat 9–19 of
`/matn/?m=jazariyya`: 10–19 each with its own letters, 9 with every letter by makhraj. Nowhere else.

## 2. Today (read and measured)
- `site/assets/js/pages/matn.js` `sharh()` (l. 70–78) writes `#mtBox`: `.row`(×), `p.frag`, `p` mark, `p` explanation
  (`x.m`), `p` «المصدر», examples. It is called again by `render()`, `shut()`, a bayt tap and `getSharh()` (l. 239).
- The Jazariyya's sharh is not precached (`poems.json` `sharhPrecache:false`, OFF-05b): read as the page opens, kept in
  `khayr-data-v1`, network first (OFF-05f); a read made before the first worker is asked again (OFF-05e, `sw-client.js`).
  Any data file whose top level says `"precache": false` gets the same treatment with **no code change** (OFF-05d:
  `build.mjs` `KEPT` → `sw.template.js` l. 7, 159).
- Budgets, `node tools/build.mjs --out /tmp/kh-plan`: **CSS 45,857 B of 46,080 — 223 B left**; matn page graph
  **90,912 B of 153,600 — 62.7 KB left**; precache 1,567 KB, the full build (computed) 1,958.8 KB — **89.2 KB left**
  (`hafs-font.test` wants ≥ 40 KB free).
- `tapOut` (`core/imm.js` l. 64) closes the box when the click's target is not inside `#mtSh` — a node replaced
  during its own tap counts as outside.
- In «ملء الشاشة» and sideways `#mtSh` is `block-size:40vh; overflow-y:auto` (`app.css` l. 514): 338 px at 390×844,
  266 px at 664, **156 px at 844×390**. (No 45vh rule exists; 46vh is the faces' padding.)
- Pinned by tests: `jazariyya-sharh.test` (TST-122) reads the explanation as `#mtBox > p` index 2, takes **every** `a`
  in the box as the bayt's `src`, forbids Latin letters, digits and double spaces in the box's `innerText`, and
  measures every descendant against the box's sides; `persistence.test` l. 123 pins the `KEPT` list to two files.
- Free IDs (grep of docs, tests, site): **MTN-14, CNT-07, DATA-70, ADM-09, TST-147, TST-148**.

## 3. Decisions
- **Data = one hand-authored site file**, `site/data/jazariyya/makharij.json`, no source twin and no import tool (it is
  a drawing of ours, nothing is derived): `{ schema:"poem-makharij", version, precache:false, id:"jazariyya",
  by:"ours", review:"unreviewed", view:[w,h], rest:{…}, groups:[{ id, name, abyat:[n…], at:[x,y], src:[[title,url]…],
  letters:[{ ch, name, c, …pose }] }] }`. `groups` are in makhraj order (bayt 9 shows all of them); a bayt 10–19 shows
  the groups that name it. The pose fields (tongue points, lips, velum, voiced, flow, nasal, raised back) are the
  lead's; the schema pins the envelope and the invariants of step 1.
- **Kept once read, not precached** — as the sharh it stands under: `"precache": false` (OFF-05d). The engine and the
  strings are JS and are precached like every script. Offline: a device that opened the Jazariyya once online has
  both; one that never did has neither sharh nor drawing (the box already says so, OFF-05b).
- **Engine imported statically** by `matn.js` (counted by the budget check; ceiling **12 KB** built, data **14 KB**
  minified). `poems.json` gets `"makharij": true` on the Jazariyya; the Tuhfa's page asks for nothing.
- **No new CSS rule** (223 B left, no budget raise asked): existing classes only (`.row`, `.chip` with its
  `aria-pressed` look, `.btn`, `.muted`, `.small`, `.field`), everything else as inline style / SVG attributes set by
  the engine; lines, labels and the ring take `var(--ink)`, `var(--muted)`, `var(--accent)`; the flesh fills are fixed.
- **The figure is not a `p` and holds no `a` on abyat 10–19**: `<div id="mtMk">` right after the explanation `p`,
  before «المصدر». Under the drawing one line: «الرسم من إعداد الموقع – لم يُراجَع بعد», followed by the group's `src`
  links **only those not already in the bayt's own «المصدر» line** (in practice bayt 9).
- **Layout without a media query**: `#mtMk` is `display:flex; flex-wrap:wrap; gap`; the SVG `block-size:clamp(7.5rem,
  24vh, 14rem)` with the view's aspect ratio; the controls column `flex:1 1 12rem`. Upright it wraps (drawing, then
  buttons, then caption: 203 + 48 + 48 px at 844 — inside the 338 px box; 159 + 96 at 664 inside 266); sideways the
  controls stand beside a 120 px drawing inside the 156 px box. Organ labels inside the SVG are hidden when they would
  render under 11 px (engine, `ResizeObserver`, no layout effect); the caption names the place instead.
- **Nothing moves on a letter change**: one row of letter chips (`flex-wrap:nowrap; overflow-x:auto`, 44 px), play /
  pause first in that row, caption box of fixed height for two lines (captions ≤ 90 characters, validated); the box's
  `scrollTop` and the page's scroll are never touched; opening a box never scrolls to the figure.
- Bayt 9: a `<select>` of the 17 makharij (in `.field`, exempt from the arrow keys, l. 183) above the same chip row.

## 4. Steps (one developer pass each; tester after each; reviewer before the single push)
**Step 1 — data and its checker (DATA-70, CNT-07).** Lead: `site/data/jazariyya/makharij.json`. Developer:
`schemas/poem-makharij.schema.json`; `schemas/poems.schema.json` (+ optional boolean `makharij`);
`site/data/poems.json` (`"makharij": true`, version bump); `tools/validate-data.mjs` in the poems loop (after the
`p.sharh` line, ~l. 91): `p.makharij` ⇔ the file exists; `id`, `by:"ours"`, `review` present, `precache === false`;
group ids unique; every `abyat` entry inside the chapter «مخارج الحروف» (from `abyat.json`, not a number in code) and
every bayt 10–19 named by ≥ 1 group; the 28 letters and the alif each in ≥ 1 group; every point list as long as
`rest`'s; every coordinate inside `view`; `src` 1–3 links `^https://shamela\.ws/book/\d+/\d+$`; `name`, `c` non-empty,
`c` ≤ 90 characters, no Latin letter, digit or double space; `tools/content-lint.mjs` reads `name`/`c` as فصحى text.
*Tests — TST-147 (`tests/unit/makharij.test.mjs`):* the real file passes; one fixture per rule above fails with its
message; a build to a temp folder lists the file in `KEPT`, not in the precache; engine ≤ 12 KB, data ≤ 14 KB, matn
graph ≤ 150 KB, CSS unchanged in bytes. *Update:* `tests/e2e/persistence.test.mjs` l. 123 (third `KEPT` entry and its
message; check the `notPre` filter, l. 126).

**Step 2 — engine (MTN-14 a).** Lead: `site/assets/js/core/makhraj.js`, no import but `fmt.js` if needed:
`mount(el, { groups, view, rest, strings, still }) → stop()`. Contract the tester holds it to: builds its DOM once and
afterwards **changes attributes and text only** (a replaced node would close the box, `tapOut`); `still` or
`prefers-reduced-motion` → drawn at the held pose, no frame requested, button «تشغيل»; otherwise plays; pauses itself
on `visibilitychange` hidden and when the SVG leaves the view (`IntersectionObserver`, also inside the scrolling
40vh box) and resumes only if it was playing; `stop()` cancels the frame, disconnects the observers, removes its
listeners, is safe to call twice; no SVG child outside the view box (TST-122 measures them); `role="img"` with a name
per letter, chips `aria-pressed` in a `role="group"`, caption `aria-live="polite"`, every target ≥ 44 px.
Strings in `strings.matn.ar.js` under `M.mk`: `play` «تشغيل», `pause` «إيقاف مؤقت», `letters` «حروف المخرج», `group`
«المخرج», `alt: n => «مقطع جانبي للفم عند نطق ${n}»`, `ours` «الرسم من إعداد الموقع – لم يُراجَع بعد», the organ
labels. *Tests — TST-147 (same file, engine in a DOM stub or headless page):* the contract above, frame by frame with
a fake clock; `stop()` leaves no pending frame.

**Step 3 — on the page (MTN-14 b).** `core/load.js`: `loadPoemMakharij(id)` beside `loadPoemSharh` (l. 18).
`matn.js`: import it and `mount` (l. 4–16); `let mk = null, mkStop = null` (l. 34); in `sharh()` — `mkStop?.();
mkStop = null` as its first line (covers close, another bayt, a page turn, a re-draw), the `<div id="mtMk">` in the
template after `<p>${esc(x.m)}</p>` only when `x` and `mk` have groups for `sel`, then `mkStop = mount(…)`; a
`getMakharij()` next to `getSharh()` (l. 239–240), **its own promise** (a failure leaves the sharh as it is, silent,
retried with `shFail`'s `online` listener and on the next page open), calling `sharh()` when it lands only if the open
bayt has a figure. Nothing in `tapOut`, `shut`, `clear`, `turned` changes.
*Tests — TST-148 (`tests/e2e/makharij.test.mjs`, 390×844 and 320×664, real touches as `sheet.test`):* each bayt
9–19 shows `#mtMk` with exactly its data's letters, abyat 8 and 20 and the Tuhfa none; `#mtBox > p` index 2 is still
the explanation; tapping every chip, play/pause and the bayt-9 select keeps the box open, `scrollY`, the box's
`scrollTop` and `getBoundingClientRect()` of box and chips unchanged (± 0.5 px), and changes caption and `aria-pressed`;
a tap outside closes and no frame is requested afterwards (`requestAnimationFrame` counted); the same after a page
turn, Escape, `visibilitychange`, and scrolling the figure out of view; reduced motion: zero frames until «تشغيل»;
default motion: the tongue path differs between two frames; «ملء الشاشة» upright and 844×390: drawing, chips and
caption whole inside the 40vh box, nothing wider than the box, labels ≥ 11 px or hidden; both themes: axe clean
(NFR-A11Y-01), label and caption contrast ≥ 4.5, ring ≥ 3; offline after one online visit (first page ever, OFF-05e):
figure shown; `makharij.json` aborted: sharh shown, no figure, no error; a corrected file shows on the next opening
(OFF-05f). *Update:* TST-122 — links read as `:scope > p a`, plus the figure's own links on bayt 9;
`same-kind.test` header — exception (5); `feel.test` row «bayt → sharh» run once on a Jazariyya makhraj bayt.

**Step 4 — the owner's review list and the record (ADM-09).** `tools/review-list.mjs` + `review.json`
(`figures: [{ id, groups:[id…] }]` for a file that says `unreviewed`), `pages/admin.js` after the sharh section
(l. 83): «رسوم مخارج الحروف», a row per group linking `matn/?m=jazariyya&b=<its first bayt>`, marks «صحيح» / «فيه
ملاحظة», ids `makhraj jazariyya <group>`; `strings.admin.ar.js`. Docs: REQUIREMENTS (MTN-14, CNT-07, DATA-70, ADM-09,
TST-147/148 rows, a line under OFF-05d and CNT-06, NFR-FEEL-11's exception), README map line for `/matn/?m=`,
`.claude/skills/khayrukum-dev-workflow` untouched. *Tests:* `review.test`/`jazariyya.test` rows for the new list.

## 5. Requirement texts (short form, to be written in REQUIREMENTS.md)
- **MTN-14** the figure: where, the controls, no shift, stops, reduced motion, 40vh fit, never closes the box.
- **CNT-07** the drawings and captions are ours, marked under the figure until reviewed; each group cites its Shamela
  pages; a caption says only what the bayt's cited sharh says; no sound (rule 5).
- **DATA-70** the file, its schema and the checker's rules. **ADM-09** the owner's list of figures.
- **NFR-FEEL-11, recorded exception:** the Tuhfa's page has no figure because the Tuhfa has no bayt on makharij — the
  rule is data (`makharij` in `poems.json`), the code is the one page; a poem that gets such abyat gets the figure by
  adding its file. «المصحف» has no counterpart. «وضع العرض» has no Jazariyya listening yet (`audio:false`); when it
  comes, whether the figure shows there is decided then.

## 6. Risks and what cannot be tested here
- A wrong pose teaches a wrong articulation (the 2026-12-25 plan's risk for this chapter): the mark stays until a
  qualified reader passes each group on `/admin/`; captions are held to the cited pages by the reviewer agent.
- Real iPhone, for the owner: smoothness with 12 abyat faces behind in «ملء الشاشة»; that a tap on a chip never
  closes the box in iOS Safari; the 120 px drawing sideways — legible or not; battery on a long loop; dark theme.
- TST-122's `innerText` rule now also reads the figure: an organ label or caption with a digit or Latin letter fails.
- Precache after this work: about 89.2 − 12 (engine) − 1 (strings) ≈ 76 KB free; CSS stays at 223 B free.

## 7. Owner decisions needed
None blocks the work. One, with pictures, when the lead has bayt 9 drawn:
1. Bayt 9 with 17 makharij — (a) a list «المخرج» above the letters (planned); (b) no figure on bayt 9, only 10–19.
