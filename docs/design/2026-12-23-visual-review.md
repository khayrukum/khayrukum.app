# Visual review and design direction — 2026-12-23

Owner's request (2026-12-23): «عايز برضه ايجنت بخبرة جرافيكس ديزاين يراجع الجرافيكس بتاعة السايت و يتارجت حاجة اسلامية و
مبهرة و بسيطة». Reviewer: the visual-designer agent (`.claude/agents/visual-designer.md`). Nothing under `site/` was changed;
the developer builds from this spec after the owner chooses (questions at the end).

## ملخّص لصاحب الموقع

- **ما الجيد الآن:** صفحة «المصحف» و«متن التحفة» جميلتان فعلًا: ورق، وإطار ذهبي وأخضر، وخط المجمع. والألوان هادئة،
  والوضع الليلي متقن، والتباين سليم.
- **ما يُضعف الشكل:** باقي الموقع لا يشبه المصحف. الصفحة الرئيسية قائمة بطاقات بيضاء متشابهة على رمادي مخضرّ، وأيقوناتها
  حروف في مربعات («ص»، «م»، «ت»، «؟»، «٪») ورموز من خط الجهاز (☀ ↻) تختلف من هاتف لآخر. لا شيء في أول شاشة يقول «هذا
  موقع قرآن» غير الشعار. والعناوين بنفس خط النص، فلا هيبة لها.
- **الاتجاه المقترح: «ورق المصحف»** — نأخذ لغة صفحة المصحف ونمدّها على الموقع كله: خلفية ورقية دافئة بدل الرمادي، أخضر
  الشعار وذهبه، العناوين بخط «أميري» (موجود عندنا)، ونجمة ثمانية واحدة (نجمة الشعار) زخرفةً في ثلاثة مواضع فقط. وفي أول
  الصفحة الرئيسية لوحة خضراء فيها الشعار والحديث، وتحتها بطاقة «تابِع» بارزة. و١٦ أيقونة رسمتها خصيصًا بدل الحروف.
- **التكلفة:** ملف الأيقونات ٤ ك.ب. الألوان بلا تكلفة. لكن ملف التنسيق (CSS) ممتلئ تمامًا: بقي فيه ٤ بايت من ٤٠ ك.ب، والتصميم
  يحتاج نحو ٣ ك.ب زيادة. فلا بد من قرار منك (السؤال ٣).
- **المطلوب منك:** اختيار في ٥ أسئلة قصيرة في آخر الملف. شاهد الصور: `hub-before-after.png` و`player-before-after.png`
  و`exam-before-after.png` (في كل صورة: الحالي يسارًا، ثم المقترح نهارًا، ثم ليلًا).

## How I looked

Built into a scratch folder (`tools/build.mjs --out <scratch>`, never `dist/`), served it, and took Playwright screenshots
of every main page at 390 px (iPhone 13, RTL) and 1440 px, light and dark. The player was shot with the e2e media fixture
(synthetic tones, `tests/lib/media-fixture.mjs`), on the committed version of the files other agents are editing today.
Byte figures were measured on that build (hub: what Chromium downloads until `load`, no service worker).

## What already works — keep it

1. **The mushaf and matn pages.** Paper (`--pa #fbf5df`), a gold hairline with a green rule (`.mu-ln`), the King Fahd
   page fonts, the gold rules around chapter names in the matn (`.mt-h`). This is the app's best visual and the source of
   the direction below.
2. **Calm palette, careful dark theme.** Every text colour passes AA (muted on bg 5.5:1; gold on gold-soft 4.56:1).
3. **The group icon** — an eight-pointed star in gold on deep green with a ring of progress. Strong, simple, Islamic.
4. **Quran typography:** Amiri Quran at ≥ 1.375 rem with line height 2.45 — generous and correct.
5. Restraint: no stock photos, no clip-art mosques or lanterns. Keep it that way.

## Findings, by weight

| # | Where | Finding | Evidence |
|---|---|---|---|
| F1 | Hub, first screen | Nothing but the logo says «Quran». A grey-green page (`--bg #f2f4f0`), white cards with one border each, all of equal weight: it reads as a settings list, not as a place of the Quran. On a first visit the install box (5 lines) takes the middle of the first screen. | `hub-before-after.png` (left) |
| F2 | Hub cards | Icons are letters in boxes («ص», «م», «ت», «؟», «٪») and system glyphs (✓ ☀ ↻ ▶) whose drawing differs per phone. «☀» for «مراجعة الأخطاء» and «٪» for «سجلي» say nothing; «ت» and «م» need the label to be read anyway. | `strings.hub.ar.js` `mushafIcon/matnIcon/tuhfaIcon/quizIcon` |
| F3 | All pages | No title face. h1 and section names are Plex bold, the same face as every button; section names on the hub are 1 rem green — smaller than card titles, so the map (NFR-FEEL-09) is weak at a glance. | `app.css` h1 1.65 rem, `section.sec > h2` 1 rem |
| F4 | Consistency | The mushaf/matn have an identity (paper, gold, frame); the other pages do not share it. Quran text in exams and in the range text sits on plain white with no frame, so the Quran looks like any other text there. | `exam-before-after.png` |
| F5 | Player | The play button (2.75 rem) is the same size as «كرّر» and «×١»; the seek bar is thin and grey; controls, the «الترديد» options and the range chooser all have the same weight, so the page has no centre. The «اضغط ▶ ليبدأ المدى» line uses a text triangle. | `player-before-after.png` (left) |
| F6 | Buttons and fields | Control edges `--line #c9d3cb` on white are 1.5:1. Text labels keep them identifiable, but the selects and the number field have no boundary of 3:1 (WCAG 1.4.11 asks for it where the edge identifies the field). | measured |
| F7 | 1440 px | Hub cards flow in two columns card by card, so a section of three leaves a hole and sections lose their heading's column. The mushaf page's three choosers stretch to 1,320 px wide each third. | `hub-1440-*.png` (scratch) |
| F8 | Dark mushaf | The frame's inner rule `#3f8f86` is the brightest thing on the page at night; it competes with the text. | `mushaf-1440-dark` |
| F9 | Mixed shapes | Pills (chips), 0.6 rem rectangles (buttons) and full-width pills of different widths stacked to the right (plan: «خفيف / معتدل / مكثّف») — three shapes for choices on one page. | `plan-390-light` |

Not findings: line height, text size, safe areas and RTL are right everywhere I looked; no overflow at 390 px.

## Direction: «ورق المصحف» — paper, green, gold leaf, one star

One sentence: **the whole app is set like the page of a mushaf — warm paper, the logo's green for what you act on, gold
leaf only for ornament, Amiri for titles, and one eight-pointed star as the only motif.** Striking comes from one strong
moment per screen (the hub's green plate, the framed Quran text, the big play button), not from decoration everywhere.

### Palette (token names kept; three added)

| Token | Light | Dark | Use | Contrast (light / dark) |
|---|---|---|---|---|
| `--bg` | `#f7f3ea` paper | `#0d1513` | page | — |
| `--surface` | `#fffdf8` | `#15201d` | cards | — |
| `--ink` | `#1b2622` | `#ece6d6` | text | 14.1 / 14.9 on bg |
| `--muted` | `#5b6159` | `#a7b0a6` | secondary text | 5.8 / 8.3 on bg; 5.3 / 6.8 on gold-soft |
| `--accent` | `#16594c` | `#6cbfa9` | links, primary, icons | 7.4 / 8.5 on bg; white on it 8.2 |
| `--accent-soft` | `#e3eee7` | `#18302a` | icon tiles | accent on it 6.9 / 6.5 |
| `--gold` | `#7f6119` | `#dcb867` | gold text | 5.2 / 9.8 on bg; 4.8 / 8.0 on gold-soft |
| `--gold-soft` | `#f3e9cf` | `#2b2616` | «اكشف الإجابة», banners, Tuhfa tiles | — |
| **`--leaf`** (new) | `#b8924a` | `#b8924a` | **ornament only** (star, hairlines, ring) — never text, never meaning | 2.6 / 6.4 |
| **`--line-strong`** (new) | `#8f8670` | `#6f7d76` | edges of fields, selects, secondary buttons | ≥ 3:1 on surface |
| **`--band`** (new) | `#0f3f37` | `#0a2621` | the hub's plate; manifest splash | cream text on it > 11:1 |
| `--line`, `--line-soft` | `#ddd3bd`, `#ebe3d1` | `#34443e`, `#22302b` | decorative borders | — |
| ok / mid / bad | unchanged hues (`--ok` follows `--accent`) | unchanged | grades, always with a word or sign | ≥ 5:1 |

Dark: the mushaf frame's inner rule `--f2` goes from `#3f8f86` to `#2f7468` (F8).

### Type

| Role | Face | Today | Change |
|---|---|---|---|
| Titles (hub title, h1 of every page, hub section names, cartouches) | **Amiri 700** (new role `--f-title`) | Plex 600 | headings get the manuscript voice |
| UI | IBM Plex Sans Arabic 400/500/600 | same | none |
| Abyat, hadith | Amiri 400 | same | none |
| Quran | Amiri Quran; the mushaf's own page fonts | same | **untouched** |

All SIL OFL, already self-hosted in `site/assets/fonts/` with their licences. Amiri 700 is in the precache already but is
not downloaded by the hub today. Measured: the hub downloads 477 KB until `load` (fonts 296 KB of it). Adding Amiri 700
as shipped (140 KB) would take the hub over NFR-PERF-02 (400 KB gzip). **Pay for it by subsetting Amiri 400 and 700 to
Arabic** (pyftsubset, layout features kept: 149 → 84 KB and 140 → 84 KB, measured). Net: the hub +19 KB on a first
visit, the precache −121 KB. The subset's character set must be taken from what the site shows (UI strings, the Tuhfa
text, the hadith) and checked by the existing render check before it ships. Option without any bytes: titles in Amiri
400 (question 2).

Scale: h1 1.9 rem Amiri 700 (hub title 2.1 rem); section names 1.25 rem Amiri 700 in `--accent`; card titles 1.05 rem
Plex 600; body 1 rem; small 0.85–0.9 rem. Line heights unchanged.

### The motif: one eight-pointed star, three places

The star of the group icon (`<symbol id="i-star">` in `icons.svg`; as a CSS mask `--star`, 223 bytes). It appears only:
1. **before every section name** (0.8 rem, gold leaf) with a hairline that fades away — the same grammar as the matn's
   chapter rules;
2. **in the hub's plate**, as a lattice at 16 % opacity (`src/girih.svg`, 481 bytes as a data URI);
3. **as the player's seek knob** and the small marks of a cartouche («سورة البقرة»).

Never on cards, buttons or behind text. No arches, domes, lanterns, crescents as decoration (the one crescent is the
moon inside the plan's calendar icon, which means the Hijri month).

### Icons

`docs/design/icons.svg` — 16 symbols drawn for this project (4.2 KB, 1.3 KB gzip), 24 px grid, 1.6 stroke, `currentColor`.
One icon per **kind of action**, the section names the material, so the same icon serves the Quran and the Tuhfa:

| Icon | Used for |
|---|---|
| `i-mushaf` (book on a rahl) | المصحف; «تابِع في المصحف» |
| `i-matn` (manuscript with a bayt mark) | متن تحفة الأطفال |
| `i-listen` (play in a returning circle) | الاستماع والتكرار; الاستماع إلى التحفة; «آخر ما استمعت إليه» |
| `i-test` (star with a check) | اختبار أي مدى; اختبار تحفة الأطفال; «اختبرني»; the «صحيح» badge |
| `i-plan` (calendar with the new moon) | خطة الحفظ; وِرد اليوم |
| `i-review` (clock turning back) | مراجعة الأخطاء |
| `i-random` | الاختبار العشوائي |
| `i-history` | سجلي |
| `i-continue` (bookmark) | the «تابِع» heading |
| `i-settings` | الإعدادات |
| `i-chev`, `i-play`, `i-pause`, `i-prev`, `i-next`, `i-repeat` | links and the player |
| `i-star` | the motif |

Ship it as `site/assets/icons/ui.svg` and draw with `<svg class="i" aria-hidden="true"><use href="…/ui.svg#i-mushaf"/></svg>`
(same origin; svg files are in the precache already). The card keeps its text label; the icon is decoration.

### App icon and splash

Keep the group icon: it is good and the star motif comes from it. Two zero-byte changes: the manifest's
`background_color` becomes `#0f3f37` (the Android splash becomes the green plate with the gold star, as on the hub), and
on the hub only the light `theme-color` becomes `#0f3f37` so the status bar runs into the plate.

## Mockups

Self-contained HTML in `docs/design/mockups/` (fonts read from `site/assets/fonts/`, nothing from a CDN; add `#dark` to
the address for the dark theme). They are generated by `node docs/design/mockups/make.mjs` from `mockups/src/`, which
fills every Quran word from `site/data/quran/` through the site's own `core/refs.js` — no Quran word is typed.

| Mockup | Shows | Screenshot (left: today, middle: proposed light, right: proposed dark) |
|---|---|---|
| `mockups/hub.html` | the plate, «تابِع» lifted over it (returning reader), compact install row, sections with star marks, icons; two columns of sections at ≥ 64 em | `hub-before-after.png`, `hub-desktop-after.png` |
| `mockups/player.html` | the range as one line with «غيّر المدى», the text framed as a mushaf page with the verse heard tinted, the player with a 4.25 rem play button ringed in gold leaf, star knob, options as chips, the links to the mushaf and the quiz | `player-before-after.png` |
| `mockups/exam.html` | a question card: Quran text on paper, the answer under a gold rule, grades as three equal buttons with a sign and a word | `exam-before-after.png` |

The «today» hub is a first visit (no «تابِع» yet); the mockup shows a returning reader. On a first visit the plate is
followed by the install row and «اليوم». The mockup drops the tagline from the plate (question 4).

## Spec for the developer

Work in this order; each step ships alone and passes axe, the reflow widths and NFR-FEEL.

1. **Tokens** (`:root`, the dark block twice): new values from the table; add `--leaf`, `--line-strong`, `--band`,
   `--f-title`, `--star`. Use `--line-strong` for `.btn`, `select`, `input` edges. Dark `--f2` → `#2f7468`.
2. **Icons:** add `site/assets/icons/ui.svg` (from `docs/design/icons.svg`); replace `.num` letter boxes with
   `.ic` tiles (2.75 rem, radius 0.75 rem, `--accent-soft`; `.ic.g` gold for the Tuhfa section); the arrow «←» becomes
   `i-chev` in `--line-strong`. Remove `mushafIcon`, `matnIcon`, `tuhfaIcon`, `quizIcon` from `strings.hub.ar.js`.
3. **Titles:** `h1` and `.sec > h2` in `--f-title`, sizes above; section names get `.sec-h` (star + fading hairline).
4. **Hub plate:** `.hub-head` becomes `.plate` (band colour, girih lattice, logo 4 rem with a leaf ring, title, hadith
   in gold); «تابِع» is one panel lifted 2.6 rem over the plate (gold-leaf edge, soft shadow) with up to three rows.
   The install box becomes one row (text, «ثبّت التطبيق», «لاحقًا»); on iOS the button opens the steps.
   At ≥ 64 em: sections, not cards, form the two columns.
5. **Reading frame outside the mushaf:** the range text and the exam's Quran text sit on paper (`--pa`) with the
   mushaf's hairline; the verse heard is tinted at 50 % with accent text (no box shadow, `box-decoration-break: clone`).
6. **Player:** play 4.25 rem, ring `0 0 0 .3rem surface, 0 0 0 .38rem leaf`; prev/next 3 rem round; seek knob = star
   mask 1.5 rem in leaf; position and repeat count in one line above. No change to what the controls do.
7. **Exam:** grades as a 3-column grid of equal buttons (≥ 3 rem high), each with a sign and a word.

Remove: `.num`, `.num.g`, `.hub-head img` and the letter strings; the text triangles in labels.
Keep: everything in `.mu*`/`.mt*` (the mushaf and matn pages), except the token values.

## Cost and budgets

| Change | CSS (min.) | JS | Precache | Hub first visit |
|---|---|---|---|---|
| Tokens, dark tokens | ~+0.15 KB (three new tokens × 3 blocks) | 0 | 0 | 0 |
| `--star` mask token | +0.22 KB | 0 | 0 | 0 |
| Icons (`ui.svg`), `.ic`, chevron | +0.2 KB, −0.55 KB removed | hub ≈ +0.6 KB (markup), −0.05 KB strings | +4.2 KB | +1.3 KB gzip |
| Section marks `.sec-h` | +0.35 KB | 0 | 0 | 0 |
| Plate (incl. lattice 0.48 KB) and lifted «تابِع» | +1.5 KB | 0 | 0 | 0 |
| Reading frame, verse tint, cartouche | +0.5 KB | 0 | 0 | 0 |
| Player ring, knob, sizes | +0.3 KB | 0 | 0 | 0 |
| Exam grade grid | +0.2 KB | 0 | 0 | 0 |
| Amiri 700 for titles, with both Amiri weights subset to Arabic | 0 | 0 | **−121 KB** | +19 KB |
| **Total** | **≈ +2.9 KB** | ≈ +0.6 KB on the hub | ≈ −117 KB | ≈ +20 KB (stays < 400 KB gzip) |

**The CSS budget is the problem:** the build measures `app.css` + `fonts.css` = 40,956 bytes against 40,960 — four bytes
left. I found no unused selectors to remove (every class that looked unused is built in JS: `hz-*`, `r-mid`, `.fo/.fw/…`).
Ways to pay, for the owner to choose (question 3):
- raise the CSS budget to 44 KB (what a phone downloads grows by ~1 KB gzip);
- or gate CSS **per page** at 40 KB and move the reading-view rules (`«وضع العرض»`, `.mu*`, `.mt*`, ~15 KB) into a second
  file that only «المصحف», «متن التحفة» and the listening page load — every other page then downloads less than today;
- or ship steps 1–3 now (≈ +0.4 KB, paid by removing `.num`) and the plate, frame and player after one of the above.

## Questions for the owner

1. **الاتجاه العام؟** (أ) «ورق المصحف» كما في النماذج، مع اللوحة الخضراء أعلى الصفحة الرئيسية · (ب) نفسه دون اللوحة الخضراء
   (أهدأ) · (ج) أبقِ الألوان الحالية وغيّر الأيقونات والعناوين فقط.
2. **خط العناوين؟** (أ) «أميري» عريض، مع تصغير ملفي «أميري» للحروف العربية (+١٩ ك.ب في أول زيارة، −١٢١ ك.ب من التخزين) ·
   (ب) «أميري» عادي (بلا تكلفة) · (ج) يبقى خط الواجهة.
3. **ميزانية التنسيق (CSS) ممتلئة — كيف ندفع ٣ ك.ب؟** (أ) ارفعها إلى ٤٤ ك.ب · (ب) اجعلها لكل صفحة، وافصل تنسيق المصحف والمتن
   في ملف خاص بهما · (ج) نفّذ الألوان والأيقونات والعناوين الآن فقط، والباقي لاحقًا.
4. **سطر «رفيقك في حفظ القرآن الكريم وإتقانه…»؟** (أ) ينتقل إلى «عن التطبيق» · (ب) يبقى تحت الحديث في اللوحة.
5. **شاشة الافتتاح وشريط الحالة باللون الأخضر الداكن في الصفحة الرئيسية؟** (أ) نعم · (ب) لا، تبقى بلون الخلفية.


## Owner's decisions (2026-12-23, chat)
- Direction: «زي الصور بالظبط» — «ورق المصحف» as in the mockups, with the green header on the hub.
- Title font: «أميري» bold, both Amiri files subset to the Arabic letters (+19 KB on the hub's first visit, −121 KB offline).
- CSS budget: «نرفع الحد لـ٤٤ كيلو» — raised from 40 KB to 44 KB (NFR-PERF; tools/build.mjs).
- Splash screen and the hub's status bar: deep green — «أيوه».
- Still open: the line «رفيقك في حفظ القرآن…» (moves to «عن التطبيق», or stays under the hadith) — the developer keeps it under the hadith until asked.
