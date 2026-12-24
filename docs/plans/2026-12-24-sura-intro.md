# Plan — «عن السورة»: the aim of each sura from «المختصر في تفسير القرآن الكريم», stored in the site (2026-12-24)

**Built, 2026-12-24 (app-developer; on `v1`, not committed): phase 1, steps 0–3 with the default placement.** The 114
lines were collected by the lead from QuranEnc's sura pages into `data/source/mokhtasar/aims.json` (V1.0.0, sha256
pinned in `tools/lib/sura-info.mjs`; no line holds a Quran bracket or four Quran words); `tools/import-sura-info.mjs`
writes `site/data/sura-info.json` (one precached file: the line of «المختصر» byte for byte and al-Biqa'i's sentence,
all 114 suras; no facts line); «قبل أن تبدأ» of «اختبار أي مدى» shows, in every sura's fold, «من مقاصد السورة» with its
credit, then al-Biqa'i's sentence, outlines or not, offline (QZ-21, OFF-33, DATA-65, CNT-05, LIC-33; TST-114, TST-115);
«عن التطبيق» credits the work. After the reviewer, the same day: a fold opened while its outline file is coming stays
open (QZ-20 k); the date of the last update is written out in Arabic digits; the page reads the file itself
(`pages/quiz.js`, not `core/content.js`); the outline files no longer carry `aim`, and `checkAims` lives in
`tools/lib/sura-info.mjs`. Budgets after it (scratch build): JS quiz 148,387 / exam 136,608 / mushaf 149,573 /
range 153,055 of 153,600 B; CSS 45,033 of 45,056 B; precache 1,573 of 2,048 KB.
**Step 5 built, 2026-12-24 (app-developer; on `v1`, not committed): 5a, 5b and 5c — the page «عن السورة», its links and
the facts line — on the owner's answers to the six questions of 5.5 (recorded there, with what was built and measured
in 5.6). Step 5d (close: usability review, reviewer, `docs/SYNC-QUEUE.md`, one push) is the lead's.**
**The owner's answers with pictures (2026-12-24) are in section 5; the page «عن السورة» he asked for is step 5. Production (section 5, question 4), answered the same day: «اه اللي عالتجربة هنزله عالموقع الرسمي لما نجهز» — the lines go
to production with the rest, on QuranEnc's published terms, when the owner says «انشر»; no separate permission request.**

Planner: app-planner. Nothing here was built when this was written. Branch `v1`, commit `2a00444`. Second version of this plan, the same
day: the owner answered the source questions (section 1.1), so the plan is now **phase 1 only**. Licence notes are
what the pages say, not legal advice. Pages were read through the page-fetch tool (some from a stored copy of
2026-12-19 … 23); `curl` to `quranenc.com` is refused by this session's network settings, so **no file was
downloaded and no API answer was seen**.

## 1. Goal, in the owner's words

Owner, 2026-12-24: **«فيه مصادر تانية ناخد منها مقصد السورة او هي عن ايه و اسباب نزولها و مقدمة و ناخدها كاملة عندنا
بدل اللينك ده»** — per sura: its aim / what it is about, its reasons of revelation, an introduction; the text kept
whole in the site (offline), not one sentence and a link to Shamela.

### 1.1 Decided by the owner (2026-12-24), as recorded by the lead

| Question of the first version | The owner's answer | What it means here |
|---|---|---|
| 1 — source of the aim / «هي عن ايه» | «المختصر في التفسير» (مركز تفسير) — only | One source: the line «من مقاصد السورة» of «المختصر في تفسير القرآن الكريم». No «الميسر» introduction, no whole chapter of البقاعي or الفيروزآبادي, no الدرر السنية. Old question 6 (old editions as text) falls away |
| 2 — reasons of revelation | «بلاش أسباب النزول دلوقتي» | **Deferred.** The old step 3 (CNT-06, LIC-34) is out of this plan; the research stays in the appendix (table B) for the day he asks |
| 5 — permission requests | «لأ، مش دلوقتي» | Nothing is drafted or sent: not to الدرر السنية, not to مركز تفسير, not for «الصحيح المسند». The site then rests on QuranEnc's published terms alone (risk 1, question 3) |

Still open (section 5): where it lives, البقاعي's sentence, and two new ones that the verification raised.

## 2. What exists today, and what is missing

- **CNT-04 / LIC-32 / QZ-19 / QZ-20**: one sentence per sura from البقاعي «مصاعد النظر» (`shamela.ws/book/1404`),
  `data/source/outlines/aims-biqai.json` (114), shown inside the sura's fold of «قبل أن تبدأ» (quiz and exam pages)
  with the book's name as a link. A sura's aim shows only when the sura has an outline file: 17 suras today.
- **The introductions inside `data/source/tafsir/muyassar/NNN.json` are NOT «المختصر» and stay unused** (found by
  the lead, 2026-12-24). Sura 80: «المختصر» on `https://quranenc.com/ar/browse/arabic_mokhtasar/80` says «تذكير
  الكافرين المستغنين عن ربهم ببراهين البعث»; our file's «من مقاصد السورة» begins «تعليمُ اللهِ رسولَه ﷺ الطريقَ
  الأصوب…» (three bullets, read in `080.json` today). They are not in QuranEnc's «الميسر» either (first version,
  row A2). **Origin unknown**: `tools/import-tafsir.mjs` keeps dropping them, nothing ships.
- Tanzil's `data/source/quran-data.js` has, per sura, the verse count, the order of revelation and Meccan / Medinan;
  `site/data/quran/meta.json` ships only the name and the count.
- **Budgets (built `dist/`, measured for the first version today; nothing changed since):** CSS 45,033 of 45,056 B
  (**23 B free**); JS quiz 147,203 / exam 136,608 / mushaf 149,573 / range 153,055 of 153,600 B (6.4 KB / 17 KB /
  4.0 KB / **0.5 KB** free); precache 1,561,701 of 2,097,152 B (535 KB free).
- Free IDs (grep today): CNT-05, LIC-33, DATA-65, OFF-33, QZ-21, TST-114.

### 2.1 «المختصر» on QuranEnc — what was verified today, with the URL of each

| Asked | Found | Where |
|---|---|---|
| The line on a sura's page | **Yes, 4 of 4 read**, one sentence above verse 1, outside the verse's text. 1: «تحقيق العبودية الخالصة لله تعالى.» · 2: «الأمر بتحقيق الخلافة في الأرض بإقامة الإسلام، والاستسلام لله، والتحذير من حال بني إسرائيل.» · 114: «الحث على الاستعاذة بالله من شر الشيطان ووسوسته.» · 80 (the lead): «تذكير الكافرين المستغنين عن ربهم ببراهين البعث» | `https://quranenc.com/ar/browse/arabic_mokhtasar/1`, `/2`, `/114`, `/80` |
| All 114 | **Not verified** (4 read; no Quran bracket in the 4) | — |
| Version | «الإصدار V1.0.0 آخر تحديث 15/02/2017», the same on pages 1, 2, 114 and the work's index | same pages; `https://quranenc.com/ar/browse/arabic_mokhtasar` |
| Issuer | «المختصر في تفسير القرآن الكريم باللغة العربية، صادرة عن مركز تفسير للدراسات القرآنية.» | `https://quranenc.com/ar/browse/arabic_mokhtasar` |
| A downloadable file holding the line | **Not found, and unlikely in the API.** The API's verse item has only `id, sura, aya, arabic_text, translation, footnotes`; no sura-level field in the documentation or the OpenAPI file. The list item has `csv_url, xml_url, excel_url, database_url` (zipped SQLite), but the stored copy of `/api/v1/translations/list` showed **no key starting with `arabic`**, and `https://quranenc.com/ar/pdf` does not list the work. Its index page's «تنزيل جميع السور» is a `#` link. So: whether `arabic_mokhtasar` has files at all, and whether the line sits in them (e.g. in verse 1's `footnotes`), **is not known** | `https://quranenc.com/en/home/api`, `https://quranenc.com/openapi.json`, `https://quranenc.com/llms.txt` (names PDF, EPUB, XML, CSV, Excel, SQLite; says to take the SQLite file for bulk use), `https://quranenc.com/api/v1/translations/list` |
| The endpoint to try first | `https://quranenc.com/api/v1/translation/sura/arabic_mokhtasar/<n>` and `https://quranenc.com/api/v1/translations/list/ar` — **not reachable from here** (refused) | pattern from `https://quranenc.com/en/home/api` |
| Credit wording required | **No fixed sentence is given.** The six conditions, word for word: «عدم التعديل أو الإضافة أو الحذف على المحتوى.» · «الإشارة بوضوح للناشر وللمصدر (QuranEnc.com).» · «ذكر رقم الإصدار عند إعادة نشر الترجمة.» · «إفادة المصدر (QuranEnc.com) بأي ملاحظة على الترجمة.» · «تطوير الترجمات وفق النسخ الجديدة الصادرة من المصدر (QuranEnc.com).» · «عدم تضمين إعلانات لا تليق بترجمات معاني القرآن الكريم عند العرض.» So the credit must name the publisher (مركز تفسير للدراسات القرآنية), QuranEnc.com and V1.0.0 | `https://quranenc.com/ar/browse/arabic_mokhtasar/1` and the index page; the same six in English on `/en/home/api` |
| Do the terms cover «المختصر»? | **By placement, yes; by wording, not said.** The terms say «محتوى الترجمات» and stand on the work's own index page and on its sura pages; the site files the work among its «ترجمات» (page titles: «ترجمة معاني سورة الناس - اللغة العربية - المختصر في تفسير القرآن الكريم»). No statement by مركز تفسير itself was found, and none is being asked for (1.1) | same pages |

Our credit line, proposed (ours to word; the terms fix only what it must name): **«من مقاصد السورة – المختصر في
تفسير القرآن الكريم، مركز تفسير للدراسات القرآنية، عن موسوعة القرآن الكريم (QuranEnc.com)، الإصدار V1.0.0»**.

## 3. Steps (phase 1 only)

Each step: requirement text with the owner's words into `docs/REQUIREMENTS.md`; budgets measured after; no push
before the piece of work is whole (rule 7). «اختبار أي مدى» is not on the Claude pages, so rule 8 cannot apply:
trial address, questions with pictures.

**Step 0 — The lead gets the source (no code; needs question 4 answered, or a session that reaches quranenc.com).**
In this order, stopping at the first that holds the line for 114 suras:
(a) `…/api/v1/translations/list/ar` → the item `arabic_mokhtasar`: its `version`, `last_update`, `csv_url`,
`xml_url`, `database_url`; download the file as it is and look for the four known lines (1, 2, 80, 114);
(b) `…/api/v1/translation/sura/arabic_mokhtasar/1` — is the line in verse 1's `footnotes` or `translation`?
(c) neither: the 114 sura pages `…/ar/browse/arabic_mokhtasar/<n>` saved as fetched (HTML), the line taken by a
script from the element that holds it — never retyped, never taken from a model's reading of the page.
Kept in `data/source/sura-info/mokhtasar/`: the file(s) as fetched + `source.json` `{ url, version, last_update,
fetched, sha256, route: "file" | "api" | "pages" }`. Written into this plan before step 1: which route, the count,
and whether any line holds «﴿».

**Step 1 — Import with a check against the source file (DATA-65, CNT-05, LIC-33; TST-114).**
Files: `tools/import-sura-info.mjs` (new; `--check` joins `npm run validate`), `schemas/sura-info.schema.json`,
`site/data/sura-info.json` (generated, **one file**, about 25 KB estimated: 114 short lines + facts),
`tools/content-lint.mjs`, `docs/REQUIREMENTS.md`.
Shipped: `{ schema, source: { key: "mokhtasar", title, publisher, site, version, url }, suras: [{ sura, type, order,
ayas, aim }] }`; `type / order / ayas` computed from `quran-data.js` (question 3 decides whether they are shown).
Rules the tool enforces, failing and writing nothing otherwise:
- 114 aims, in sura order, none empty; each **byte-equal** to its slice of the stored source file (re-read on every
  run; the heading «من مقاصد السورة» itself is not part of the text; nothing trimmed but outer white space);
- the stored file's sha256 equals `source.json`; `version` in the shipped file equals `source.json` — a new
  download with another version fails until `source.json` is updated by hand (condition 5: a yearly look, written in
  `CONTENT-TODO.md`);
- no «﴿ ﴾» and no run of four Quran words (the three spellings of TST-112) in an aim; if step 0 finds one, the
  step stops and the lead asks the owner (risk 2) — it is not turned into a reference silently;
- the four lines read by the planner (1, 2, 80, 114) are a fixture: the import must give exactly those.
- `tools/import-tafsir.mjs` unchanged: the «الميسر» introductions stay dropped; a test says none of their text ships.
Tests (unit, `tests/unit/sura-info.test.mjs`): 114 in order; one letter changed in the shipped file, or in the
source without its sha, fails `--check`; a missing sura fails; a typed bracket fails; a four-word Quran run fails;
version mismatch fails; facts equal `quran-data.js` for all 114; the fixture of four; sura 80's aim is «المختصر»'s
and not the «الميسر» file's first bullet. Budgets: none (not shipped to a page yet). Offline: none yet.

**Step 2 — Pictures, then the placement questions (lead; no code in the repo).** Mocks at 390 × 844, real text,
the site's CSS, each for **النبأ** (short) and **البقرة** (long, rub' sections), saved outside the repo:
- **P-a** a fold «عن السورة» inside the sura's fold of «قبل أن تبدأ» (quiz), closed and open;
- **P-b** a page of its own «عن السورة»: the hub entry, the page for one sura, and the link to it from the mushaf,
  the player and the quiz;
- **P-c** both: the fold, with «المزيد عن السورة ←» leading to the page;
- **B-keep** المختصر's line with البقاعي's sentence under it (as today, with its Shamela link) / **B-drop**
  المختصر's line alone / **B-nolink** both, البقاعي's without the link — one picture each, on the same sura;
- **F** the facts line «مكية · ٤٠ آية · ترتيب نزولها ٨٠» present / absent;
- one picture of a sura **with no outline file** (97 suras today): in P-a its fold would hold only «عن السورة» —
  the owner should see that this is what most suras look like until the outlines are written.
Then questions 1–3 of section 5 with the pictures. Answers are written into this plan and REQUIREMENTS.

**Step 3 — Show it, offline (QZ-21 and / or a new page, OFF-33, LIC-33; TST-115) — after step 2's answers.**
Files, fold: `pages/quiz.js`, `pages/exam.js`, `core/fold.js`, `strings.quiz.ar.js`, `strings.exam.ar.js`,
`tools/build.mjs`, `sw.template.js` (precache list only), `pages/about.js`, README map. Page (if chosen):
`pages/sura.js`, `site/sura/index.html`, `strings.sura.ar.js`, the hub, `core/go.js`.
One name everywhere: **«عن السورة»**; the aim under the credit line of 2.1, in the small muted type, apart from our
outline and its «من إعداد الموقع» note; «عن التطبيق» names the work, the publisher, QuranEnc.com with a link and
the version (LIC-33), and LIC-32 / CNT-04 are amended as question 2 decides.
A sura now shows «عن السورة» **whether or not it has an outline file** (QZ-19 showed an aim only beside a section):
the tab «قبل أن تبدأ» then exists for every span — QZ-19's «removed when nothing belongs in it» rule is amended.
Offline (OFF-33): `data/sura-info.json` is **precached** (25 KB of 535 KB free) — all 114 offline from the first
visit, nothing to keep once, «احفظ المصحف كله» unchanged. Budgets: **CSS 0 new rules (23 B free)** — existing
`details.sum`, `.muted`, `.small` only; JS fold about +0.6 KB on the quiz (6.4 KB free) and the exam (17 KB free);
the range and mushaf pages get a link at most (0.5 KB and 4.0 KB free); a new page has its own graph.
Tests (Playwright, 390 px): the aim and its credit for a sura with outlines and for one without; the credit names
مركز تفسير, QuranEnc.com and V1.0.0; the fold opens in place, nothing above it moves, its state survives a reload
(`st.fold`, key `i<sura>`); the tab is there at once and does not shift the row; first visit → offline → the aim of
a sura never opened is shown; the file failing to load leaves the quiz working with no error; the about page lists
the source; axe on the open fold; no sideways scroll at 375 px; TST-24: the file is there offline after an update.
NFR-FEEL: UI first (the file is read with the page, no wait before the rounds are drawn); no layout jump (QZ-20's
rules hold for the new fold); no dead end (a page of its own links back to the same sura in the mushaf, the player
and the quiz). Map (NFR-FEEL-09): one README line; the hub changes only under P-b / P-c.

**Step 4 — Close.** REQUIREMENTS (CNT-05, DATA-65, LIC-33, OFF-33, QZ-21, TST-114, TST-115; CNT-04, LIC-32, QZ-19
amended), `TRACEABILITY.md`, README (map, layout, Licenses), `CONTENT-TODO.md` (the yearly version look; asbab and
the permission requests as deferred, with the owner's words), `docs/SYNC-QUEUE.md`; usability review at 390 and
1440 px (NFR-FEEL-10); reviewer; one push.

## 4. Risks, and what cannot be tested here

1. **The licence rests on QuranEnc's page alone.** The terms say «الترجمات»; they stand on the Mokhtasar's pages,
   but مركز تفسير's own word was not found and is not being asked for (owner, 1.1). Question 3 lets the owner choose
   how far that carries.
2. **«عدم … الحذف» against taking one line.** We show the aim without the tafsir it heads. Each line is whole and
   unchanged, and named as a part («من مقاصد السورة»), but the terms do not say that a part may be published alone.
   The same condition forbids turning a Quran quotation inside a line into a Tanzil reference (rule 4): none in the
   4 lines read; step 1 stops if one appears.
3. **No source file may exist.** Then route (c): 114 saved pages. Sound if a script cuts the line from the saved
   HTML and the fixture of four holds; unsound if anyone retypes or a model's summary of a page is trusted.
4. **V1.0.0 of 2017 on the site** may trail the printed editions of «المختصر»; we follow QuranEnc's number, as its
   terms ask.
5. **One short line may not be «كاملة»** as the owner meant it on 2026-12-24 (he asked for aim, about and
   introduction); «المختصر» gives the aim only. The mocks of step 2 will show him exactly how much it is.
6. **Not verified:** 110 of the 114 lines; any file or API field holding them; the API's answer for
   `arabic_mokhtasar`; whether the pages read from a stored copy changed since 2026-12-19.
- **For the owner to try on his iPhone:** «عن السورة» in Safari and the home-screen app at his font size; first
  open online, then aeroplane mode, a sura never opened; whether المختصر's line and البقاعي's read well together.

## 5. Owner decisions

**Answered by the owner with pictures, 2026-12-24 (recorded by the lead):**

| Question | His answer | What it means |
|---|---|---|
| 1 — where «عن السورة» lives | «كمان صفحة «عن السورة»» | (c) both: the fold in «قبل أن تبدأ» stays as built, **and** he wants a page of its own, «عن السورة», opened from «المصحف» and from the player. The page is **not built**: step 5 below |
| 2 — al-Biqa'i's sentence | «الاتنين» | (a) both lines are kept: «من مقاصد السورة» of «المختصر» first, then al-Biqa'i's sentence with its link — as built (QZ-21, CNT-04) |
| 3 — the facts line | not answered | open; nothing is shown |
| 4 — production on QuranEnc's terms alone | «اه اللي عالتجربة هنزله عالموقع الرسمي لما نجهز» | (a) what is on the trial address goes to production with the rest, on QuranEnc's published terms, **when the owner says «انشر»** (the release is his decision); no separate permission request |
| 5 — getting the text | done by the lead (the 114 sura pages, cut by script) | `data/source/mokhtasar/aims.json` |

### Step 5 — the page «عن السورة» (planned by app-planner; built 2026-12-24, see 5.6)

Owner, 2026-12-24, shown the rough mock of a page of its own: **«كمان صفحة «عن السورة»»** — a page besides the fold
of «قبل أن تبدأ», opened from «المصحف» and from the player. Planned by app-planner the same day; nothing built.

#### 5.1 What was measured and read (built `dist/` of 2026-12-24 13:35, the build's own import walk)

- **Free room:** CSS 45,033 of 45,056 B (**23 B**); JS range 153,055 (**545 B**), mushaf 149,573 (4,027 B), quiz
  148,439 (5,161 B), exam 16,992 B free, plan 20,023 B free; precache 1,610,739 of 2,097,152 B (**486 KB**, 210 files).
- **A small page's graph** («عن التطبيق»): 74,192 B, of which its own module 3,005 B and `strings.pages.ar.js`
  16,499 B. What the new page would add to the shared shell: `core/fold.js` 2,321, `render.js` 4,157, `refs.js` 4,510,
  `content.js` 4,296, `go.js` 934, `strings.quiz.ar.js` 3,988 B.
- **The player** (`pages/range.js:223`) has one row, `.row.tools`: «تابِع في المصحف» and «اختبرني», each an `<a>` whose
  address `testLink()` (line 190) sets from the material's adapter (`core/materials/quran.js:107`, `test()`). The page
  does not import `core/go.js`; its labels come from `S.go` in `strings.ar.js`.
- **«المصحف»** (`pages/mushaf.js:116`) draws `goRow(…, 'mushaf')` under the page — today two links, «▶ اسمع» and
  «اختبرني» — and knows the sura: the verse tapped (`sel`, MSH-08 / MSH-15), else the page's first (`$su.value`, line 111).
  It takes `?p=` only; a sura's first page is `idx.sura[s-1]` there, and can be computed from `meta.pages` elsewhere.
- **Addresses that already open one sura:** `range/?m=quran&u=S&a=<s>&b=<s>` (HUB-14), `quiz/?by=sura&from=<s>&to=<s>`
  (`span-logic.js` `KINDS`), `mushaf/?p=<first page>`.
- **Content on the device:** `data/sura-info.json` (56,183 B, 114 suras, precached: `aim` + `biqai{text,book,src}`;
  **no** type / order / verse count); `data/outlines/` — 18 suras today (1–5, 78, 103–114), precached for the suras of
  `data/quran/source.json` `precache`, kept once read for the others (OFF-32), all of them by «احفظ المصحف كله»;
  `meta.json` — name and verse count only. Meccan / Medinan and the order of revelation are in
  `data/source/quran-data.js` (columns 8 and 3) and ship nowhere.
- **The two aim lines are drawn in one place**, `pages/quiz.js:217–218`, with strings of `strings.quiz.ar.js`
  (`aimM`, `mokh`, `ver`, `aim`, `books`, `oursAim`). The exam page does not draw them.
- Free IDs (grep today): family **SUR** unused; MSH-20, RNG-47, HUB-15, OFF-34, DATA-66, TST-117; IA ends at IA-07.

#### 5.2 Decided here, with the evidence

| Choice | Decision | Why |
|---|---|---|
| A page, or a dialog / sheet inside «المصحف» and the player | **A page of its own, `/sura/?s=<1…114>`**, title «عن السورة» | A dialog must be drawn by both pages: the player has 545 B and a dialog needs rules the stylesheet has no room for (23 B). A page starts a fresh graph (about 76 KB estimated of 150), needs **no new CSS** (`.panel`, `details.sum`, `.muted.small.aim`, `.go.row`, `.btn`, `select` exist), is one address the fold, the mushaf and the player can all link to (IA-01), and is what the owner was shown |
| Link from the player | One more `<a class="btn" hidden>` in `.row.tools`, its address from a new `about()` of the Quran adapter (the range's first sura), set by `testLink()`; label `S.go.about` | Estimated **+255 B of 545** (markup 62, loop in `testLink` 70, adapter 95, string 28). No icon (a sprite symbol costs more). The poem's adapter has no `about()`: the link stays hidden for the Tuhfa. **If the measured build passes 153,600 B the step stops and the lead asks** — nothing else is cut from the player to make room |
| Link from «المصحف» | A third link in the row under the page: `goRow(a, b, 'mushaf', sura)` → `go.about(sura)`; the sura of the verse tapped, else the page's first | About +130 B in `go.js` (in the graphs of mushaf, quiz, plan, history: all have room) and +60 B in `mushaf.js`, of 4,027 |
| The sura's own links | Built on the page itself from `meta`: «▶ اسمع» (`u=S`), «في المصحف» (first page), «اختبرني» (`by=sura`), in `nav.go.row` with `data-k` so `go.js` removes «▶ اسمع» in a build without audio (AUD-40) | Keeps `go.js` small for the other pages |
| Changing the sura on the page | The mushaf's sura `<select>` (same markup), at the top; choosing redraws in place and rewrites `?s=` (`replaceState`) | A range or a mushaf page can hold several suras (page 604 holds three); the link can name only one. No new CSS |
| One drawing of the two aim lines | Moved from `quiz.js` into `core/fold.js` as `aims(…)` (strings passed in), used by the quiz and the new page | One wording and one credit everywhere (CNT-04, CNT-05, LIC-33); the quiz's bytes stay about the same |
| Reading the file | The page reads `data/sura-info.json` itself | `core/content.js` is in the player's graph (reviewer, 2026-12-24) |
| Hub | **No card by default** (question 5): the page is about one sura and is reached from that sura | README's rule «at most two taps» holds through «المصحف» |

#### 5.3 Steps

**Step 5a — The page, offline (SUR-01 … SUR-05, OFF-34, IA-01 row, DATA-51 row; TST-117).** After questions 3–5.
Files: `site/sura/index.html` (copy of `about/index.html`), `pages/sura.js`, `core/strings.sura.ar.js`, `core/fold.js`
(`aims`), `pages/quiz.js` (calls it), `docs/REQUIREMENTS.md` (§2.1 row `/sura/` «عن السورة»; new §3.2f), README map,
`TRACEABILITY.md`. `tools/build.mjs` and `sw.template.js` are **not** touched: the precache list and the JS budget walk
find a new page by themselves (`PRE`, `walk(pages)`), and the worker's keep-once rule already covers `data/outlines/`.
- **SUR-01** `/sura/?s=<n>`: `<h1>` «عن السورة», the sura `<select>` (label «السورة»), `<h2>` «سورة <الاسم>»; the page's
  title is «عن سورة <الاسم>». A missing or wrong `s` opens the sura last shown there (`sura:view` = `{ s, fold }`, new
  DATA-51 row, in the backup), else الفاتحة, and the address is rewritten.
- **SUR-02** the two lines as in the fold, same order, wording and credits (`aims`): «من مقاصد السورة: …» with «المختصر
  في التفسير – مركز تفسير للدراسات القرآنية – QuranEnc.com – الإصدار V1.0.0», then «مقصد سورة … عند البقاعي: «…» – مصاعد
  النظر». Both for all 114.
- **SUR-03** the sura's outlines when it has a file, as question 4 decides (default: one fold per section, all closed,
  «افتح الكل» above more than three, state kept in `sura:view.fold`), under the note «عناوين الموضوعات والملخص من إعداد
  الموقع، ولم تُراجَع بعد.»; a sura without a file shows no heading and no empty box. Quotes inside items are Tanzil
  references drawn from the sura's text (rule 4), never typed.
- **SUR-04** the row «▶ اسمع · في المصحف · اختبرني» for that sura; the home link (IA-04) above. No dead end.
- **SUR-05** the page is drawn from `meta.json` and `sura-info.json` at once; the outline comes after and is added
  **below** everything already drawn (nothing moves); choosing another sura keeps the select under the finger.
- **OFF-34** offline from the first visit: the page, the two lines and the links for all 114 (precached; about +7 KB
  of 486 KB). An outline or sura text not on the device: «ملخص السورة غير محفوظ على جهازك، وسيظهر عند عودة الاتصال.»
  in its place, loaded by itself on `online` (as QZ-18); the rest of the page works.
- Tests (**TST-117**, Playwright 390 × 844, `tests/e2e/sura.test.mjs`): النبأ (outline) and يس (none) show both lines
  and the three names of the credit; `?s=0`, `?s=115`, no `s` → a real sura and a canonical address; the select
  changes the sura without a reload and the scroll position of the select does not move; each of the three links opens
  its page on that sura; a build without audio has no «▶ اسمع»; first visit → offline → `?s=36` shows both lines;
  offline with the outline of a non-precached sura missing shows the sentence and no error, then fills when back
  online; fold state survives a reload; no layout shift when the outline arrives (bounding boxes above it equal before
  and after); axe clean, one `<h1>`, the select labelled; no sideways scroll at 375 px; TST-24 (present after an
  update). Unit: `aims()` gives the quiz the same HTML as before the move (snapshot of 1, 2, 78).
- Budgets: CSS **0 bytes** (the tester fails the step on any new rule); new graph measured and written here; quiz and
  exam re-measured after `aims` moves.

**Step 5b — The links (MSH-20, RNG-47, HUB-15; TST-118).** Needs questions 1, 2 and 6. Files: `core/go.js`,
`pages/mushaf.js`, `pages/range.js`, `core/materials/quran.js`, `core/strings.ar.js` (`S.go.about: 'عن السورة'`),
(`pages/quiz.js` if question 6 says yes), REQUIREMENTS, `tests/e2e/map.test.mjs`.
- **MSH-20** the row under the mushaf page ends with «عن السورة» (`aria-label` «عن سورة <الاسم>»): the sura of the
  verse tapped, else the first on the page; it follows a page turn; hidden with the other buttons in «ملء الشاشة».
- **RNG-47** the player's row shows «عن السورة» for a Quran range (its first sura), never for the Tuhfa; a tap leaves
  the player as «اختبرني» does (the range and position are already kept, RNG-18).
- **HUB-15** the map: «عن السورة» is one name everywhere (page title, both links, the fold's link if any); README's
  map and §2.1 name it; HUB-13's sentence gains the fourth page.
- Tests (**TST-118**): mushaf page 582 → «عن السورة» opens `sura/?s=78`; page 604 with a verse of الفلق tapped →
  `?s=113`, with none → `?s=112`; player on pages 582–583 → `?s=78`; on the Tuhfa no such link; the row of three does
  not overflow at 375 px; back from the page returns to the same mushaf page / the same range.
- Budgets: **range measured before and after; the step fails over 153,600 B** (estimate 153,310); mushaf and go.js
  graphs re-measured.

**Step 5c — only if question 3 is «yes»: the facts line (DATA-66, SUR-06; in TST-117).** `tools/import-sura-info.mjs`
adds `type` and `order` per sura from `quran-data.js` (`--check` compares all 114 with the source; precache +3 KB);
the page shows under the name «مكية – ٤٠ آية – ترتيبها في النزول ٨٠» in `.muted.small` (dash per GEN-03a, Arabic
digits). «عن التطبيق» says these come from Tanzil's data. The fold in the quiz is not changed.

**Step 5d — Close.** REQUIREMENTS, TRACEABILITY, README (map: `sura` line; the «planned, not built» sentence goes),
`docs/SYNC-QUEUE.md`; usability review at 390 and 1440 px (NFR-FEEL-10: is the page found from the mushaf in one tap,
does the name mean one thing); reviewer; one push with the rest of this piece of work (rule 7). The page is not on
the Claude pages, so the owner tries it on the trial address (rule 8 cannot apply).

#### 5.4 Risks, and what cannot be tested here

1. **The player's 545 B.** The estimate leaves about 290 B. If the real build does not fit, the player's link waits
   for the owner (drop it for now, or make room by a decision of his) — the page and the mushaf link do not depend on it.
2. **A thin page for 96 suras.** Without an outline the page is two sentences and three buttons (the mock). The
   pictures of question 4 must show يس as well as النبأ and البقرة.
3. **The same content twice** (fold and page): one `aims()` keeps them from drifting; the outlines are the same files.
4. **The order of revelation** in Tanzil's data is one traditional list among several, and Meccan / Medinan is disputed
   for some suras: if shown, it is shown as Tanzil gives it and credited — the owner should know before he says yes.
5. **البقرة**: about 20 section folds on one page; long but folded. Not measured at his font size.
- **For the owner on his iPhone:** the row of three under the mushaf page and in the player at his font size (does it
  wrap); the page in the home-screen app offline for a sura never opened; «رجوع» from the page back to the same mushaf
  page and to the player still holding its range.

#### 5.5 Owner questions for step 5 — each with pictures at 390 px, made by the lead before asking

Pictures (real text, the site's CSS; النبأ, البقرة and يس — a sura without outlines): **M1** the mushaf page 582 with
the row «▶ اسمع · اختبرني · عن السورة»; **M2** the same link inside the tafsir sheet of a tapped verse; **M3** page
604 (three suras) with a verse tapped. **R1** the player's row with three buttons; **R2** the player as today.
**F1 / F0** the page with and without the facts line. **O-fold / O-open / O-none** the page for النبأ and البقرة.
**Y** the page for يس. **H1 / H0** the hub's «القرآن الكريم» with and without a fourth card. **Q1** the quiz fold
with «عن السورة ←» at its end.

1. **Where is the link in «المصحف»?** (M1, M2, M3) — (a) in the row under the page [planned default]; (b) in the
   sheet of the tapped verse, beside its tafsir; (c) both.
2. **The player** (R1, R2) — (a) a third button «عن السورة» beside «تابِع في المصحف» and «اختبرني», for the first
   sura of the range [default]; (b) not in the player for now.
3. **The facts line «مكية – ٤٠ آية – ترتيبها في النزول ٨٠»** (F1, F0; open since the first round) — (a) show it on
   the page; (b) only «مكية – ٤٠ آية», no order; (c) no.
4. **The outlines on the page** (O-fold, O-open, O-none, Y) — (a) folded per section, as in «قبل أن تبدأ» [default];
   (b) open; (c) not there: the two lines only.
5. **The hub** (H1, H0) — (a) no card: the page is reached from the mushaf, the player and the fold [default];
   (b) a fourth card «عن السورة» under «القرآن الكريم».
6. **From the fold in «اختبار أي مدى»** (Q1) — (a) a link «عن السورة ←» at the end of each sura's fold; (b) none.

**Answered by the owner with pictures, 2026-12-24** (pictures `Q1-mushaf-link.png` … `Q6-quiz-fold-link.png`, made by
the lead; recorded by the developer as the lead passed them on):

| Question | His answer | What was built |
|---|---|---|
| 1 — where the link is in «المصحف» | «C الاتنين» | both: the row under the page **and** the tapped verse's tafsir sheet (MSH-20) |
| 2 — the player | «A أيوه، زرار تالت» | a third button «عن السورة» beside «تابِع في المصحف» and «اختبرني»; the row may wrap (he saw the card grow by about 60 px) (RNG-47). The lead's instruction on the 545 B: past the budget, make room by compaction in `range.js`, do not drop the button — not needed (153,355 of 153,600 B) |
| 3 — the facts line | «A ومعاه ترتيب النزول» | «مكية – ٤٠ آية – ترتيبها في النزول ٨٠» on the page, from Tanzil's `data/source/quran-data.js` (DATA-66, SUR-06); «عن التطبيق» says it is Tanzil's list, one of the traditional ones |
| 4 — the outlines on the page | «A مطوية» | a fold per section, all closed, `core/fold.js` (SUR-03) |
| 5 — the hub | «A لأ» | no card (HUB-15) |
| 6 — from the fold in «اختبار أي مدى» | «A أيوه» | «عن السورة ←» at the end of each sura's fold (QZ-21 amended) |

#### 5.6 Built, 2026-12-24 — what differs from 5.2 / 5.3, and what was measured

- **IDs:** SUR-01…06, OFF-34, DATA-66, MSH-20, RNG-47, HUB-15 as planned. **Tests are TST-118 (the page) and TST-119
  (the links)**: TST-117 is kept for the collaborator's pull request #17 (lead, 2026-12-24). The link from the fold is
  an amendment of QZ-21, not a new ID.
- **Files:** as 5.3, and: the link tests are in `tests/e2e/sura.test.mjs`, not `map.test.mjs` (that file can only run on
  `dist/`; this one takes `KH_DIST`, a scratch build); `core/backup.js` (`sura:view`); `pages/about.js` and
  `strings.pages.ar.js` (where the facts come from); `tools/lib/sura-info.mjs` and the schema (`type`, `order`; file
  version 1.1.0). `tools/build.mjs` and `sw.template.js` were not touched, as planned.
- **The page does not import `core/go.js`**: its three links are for a sura (`u=S`, `by=sura`), not for pages, and the
  page reads the config itself to leave out «▶ اسمع» (AUD-40). `go.js` gained `go.about` and `aboutLink` for «المصحف».
- **The spoken name of the link is «عن السورة: <الاسم>»**, not «عن سورة <الاسم>» as 5.3 said: the visible words stay
  inside the spoken ones (WCAG 2.5.3, label in name). The page's title is «عن سورة <الاسم>» as planned.
- **The player's button has no `aria-label`** (the range's bytes): it reads «عن السورة».
- **Measured (scratch build, after the reviewer's fixes):** JS sura 80,346 / quiz 149,039 / exam 137,190 / mushaf 150,294 / range **153,355** of
  153,600 B (245 B free); CSS 45,033 of 45,056 B, **no rule added**; precache 213 files, 1,621,926 B of 2,097,152
  (`sura-info.json` 54,261 B with the two new fields).
- **After the reviewer, the same day:** the mushaf row's link counts the marked verse only while it is on a shown face
  (the player's hand-over marks one with no sheet open), and with two faces shown it is the first sura of the right
  face; the page saves its sura before awaiting the outline; an outline that fails while online says «تعذّر تحميل ملخص
  السورة.» and both cases have «أعد المحاولة»; DATA-65 and QZ-21 point to DATA-66 and §3.2f; tests for each, for the
  three-link row at 320 px and for the khatm du'a (no button).
- **Found while testing, not changed:** the site's «offline» banner (OFF-24) stands above `#main` on every page; when
  the connection comes back it goes and the page moves up by its height. Older than this step and the same on every
  page; for the usability review.
- **Not done here (step 5d, the lead):** `docs/SYNC-QUEUE.md`, the usability review at 390 and 1440 px, the reviewer,
  the push. Risk 5 of 5.4 stands (البقرة's 20 folds at the owner's font size: his to try).

The questions as they were asked:

Pictures first (workflow rule 2026-12-23) — the mocks of step 2.

1. **Where does «عن السورة» live?** — *pictures P-a, P-b, P-c.*
   (a) a fold inside the sura's fold of «قبل أن تبدأ» (quiz and exam); (b) a page of its own, linked from the
   mushaf, the player and the quiz; (c) both.
2. **البقاعي's sentence, now that «المختصر» is the source** — *pictures B-keep, B-drop, B-nolink.*
   (a) keep it under المختصر's line, with its link; (b) drop it from the site (the file stays in the repo);
   (c) keep the sentence, drop the Shamela link.
3. **The facts line from Tanzil's data («مكية · ٤٠ آية · ترتيب نزولها ٨٠»)** — *picture F.* (a) show it; (b) no.
4. **With no permission request: how far may «المختصر»'s lines go on QuranEnc's terms alone?**
   (a) trial address and production alike; (b) trial address only, until مركز تفسير is asked one day; (c) wait.
5. **Getting the text** (the planner's session could not reach quranenc.com):
   (a) the owner allows `quranenc.com` in the session's network settings, and the lead downloads the file or the API;
   (b) the lead collects the 114 pages through the page reader and a second agent checks each line against its page;
   (c) the owner downloads the file himself and hands it over.

## Appendix — the first version's research (kept for the deferred parts; not this plan's work)

Row A1's «not verified» items are replaced by section 2.1. Row A2 is settled: not «المختصر», origin unknown, unused.
Table B is the research for the reasons of revelation, **deferred** («بلاش أسباب النزول دلوقتي», 2026-12-24).

### A.1 Sources, ranked per need (first version)

Licence column: **Open** = the page states that republishing is allowed; **Old text** = the author's words are public
domain but the edition may carry rights; **Closed** = rights reserved or no statement, needs written permission.

**A. Aim / what the sura is about**

| # | Source | Licence, with evidence | Standing | 114? | Size | Verdict |
|---|---|---|---|---|---|---|
| A1 | «المختصر في تفسير القرآن الكريم» (مركز تفسير للدراسات القرآنية): one line «من مقاصد السورة» per sura | **Open.** `https://quranenc.com/ar/browse/arabic_mokhtasar/80`: «يتاح تنزيل محتوى الترجمات وإعادة نشره، بالشروط والضوابط التالية»: no change, addition or deletion; name the publisher and QuranEnc.com; give the version number; keep the version note inside the file; tell them of any remark; follow new versions; no unfit advertising. Downloads: CSV, XLS, XML, API. | Contemporary, a team of scholars, widely translated | Seen for sura 80 only («تذكير الكافرين المستغنين عن ربهم ببراهين البعث»). Not verified: all 114, and that the download files hold this field | about 20 KB (estimate) | **1st.** The only candidate with written republishing terms |
| A2 | The introduction inside our «الميسر» source: «تسمية السورة» + «من مقاصد السورة» | **Unclear.** Measured 114 / 114. But `quranenc.com/ar/browse/arabic_moyassar/1` (V1.0.1, same republishing terms) and Quranpedia's copy of the Complex's 2nd edition (`quranpedia.net/surah/2/114/book/32`) show **no** such introduction. So it may be a later edition of the Complex, or text quran.com joined from elsewhere. `github.com/spa5k/tafsir_api` is MIT for its code and names no licence for this text | Unknown until its origin is known | 114 (measured) | 157 KB | **2nd, on hold**: fullest plain answer to «هي عن ايه», already here, but must not be shown under the Complex's name until its origin is confirmed |
| A3 | البقاعي (ت ٨٨٥هـ) «مصاعد النظر», the whole chapter per sura (book 1404) | **Old text.** Edition مكتبة المعارف 1987. `shamela.ws/page/terms` §5: «تبقى الحقوق في الكتب والطبعات والمواد لأصحابها» and «لا تمنحك هذه الشروط حقًا في إعادة استخدام المحتوى خارج ما يسمح به النظام أو إذن صاحب الحق». German law gives a scholarly edition 25 years from publication (§ 70 UrhG, `gesetze-im-internet.de/urhg/__70.html`) — over for a 1987 edition; the editor's own footnotes are his work and are left out | High; the book on this subject. Dense wording; its «فضائل» sections carry weak reports | 114 chapters (aims verified 2026-12-23) | 1.5–3 MB (estimate from ~1,200 Shamela pages) | **3rd**: the true «كاملة» of today's source, but long, heavy with Quran quotations and hadith |
| A4 | الفيروزآبادي (ت ٨١٧هـ) «بصائر ذوي التمييز» ج١ (book 9856): per sura — place of revelation, counts, names, «مقصود السورة», abrogation, look-alikes, virtue | **Old text**, as A3; editor محمد علي النجار — his notes left out | High. Its «فضل السورة» reports are widely held weak or fabricated; its look-alike part is not one of rule 6's two books | One «بصيرة» per sura (one page read, 2026-12-23) | 0.5–1 MB (estimate) | 4th; only without the virtue and look-alike parts — which is no longer «كاملة» |
| A5 | الدرر السنية «موسوعة التفسير»: names, virtues with grading, Meccan / Medinan, «مقاصد السورة», «موضوعات السورة» (`dorar.net/tafseer/2`, ~650 words for البقرة) | **Closed.** Footer «جميع الحقوق محفوظة لمؤسسة الدرر السنية» (`dorar.net/article/353`); an API by hand-reviewed request (`dorar.net/en/api-services/en_tafseer`, English shown) with no terms on the page | Contemporary, five professors, reports graded | 114 (as the site is built; not counted) | — | Best content of all; **only with written permission** (question 5) |
| A6 | ابن عاشور «التحرير والتنوير», sura introductions («أغراض السورة») | **Closed**: author died 1973, protected in Germany to the end of 2043 (date from general knowledge, not fetched) | Very high | 114 | — | No |
| A7 | QUL (Tarteel) «Surah info»: one Arabic resource, «Surahs names and their virtues» | **Unknown.** `qul.tarteel.ai/faq`: «The resources available on QUL vary in their copyright status… review the licensing information provided by each resource's author»; `qul.tarteel.ai/surah_infos` names no source or licence. Credits / terms pages not read | Unknown source | not checked | — | No, until its source is named |
| A8 | tafsir.app, quran.com surah info | No licence statement found; quran.com footer «All Rights Reserved», its surah info names no Arabic source | — | — | — | No |

Useful beside the table: `quranpedia.net/dumps/LICENSE.md` (version 2026-12-22) lets its digitisation of classical
texts be used freely in sites and apps and says contemporary works stay their owners' — a second, licensed place to
take a classical text from instead of copying Shamela's. Which dumps exist was not verified.

**B. Reasons of revelation**

| # | Source | Licence | Authenticity | Verdict |
|---|---|---|---|---|
| B1 | Reports found in «صحيح البخاري» and «صحيح مسلم» only, each in the book's own words with its number | **Old text** (the two books; no editor's work used) | The strongest ground there is, with no grading of ours | **1st — safe.** Covers a minority of suras; a sura without one shows nothing |
| B2 | السيوطي (ت ٩١١هـ) «لباب النقول» whole (`shamela.ws/book/2247`, دار الكتب العلمية, year not on the card, 220 pp.) | **Old text**; edition year unknown | Mixed: sound and weak together | 2nd, and only under a standing note that it holds weak reports |
| B3 | الواحدي (ت ٤٦٨هـ) «أسباب النزول» whole (`shamela.ws/book/11314` ت الحميدان 1992, 474 pp.; `/book/11456` ت زغلول 1411هـ, 508 pp.) | **Old text**; the editors' gradings are in footnotes that are theirs | Mixed, long chains | 3rd; about 0.7–1 MB |
| B4 | مقبل الوادعي (ت ١٤٢٢هـ) «الصحيح المسند من أسباب النزول» (مكتبة ابن تيمية ط٤ 1987, `ketabonline.com/ar/books/975`) | **Closed**: modern author; no rights statement found either way | Sound by design | Only with permission. Copying his selection is also his work |
| B5 | خالد المزيني «المحرر في أسباب نزول القرآن»; الدرر السنية «سبب النزول» | **Closed** | Graded | Only with permission |

**C. Introduction (names, where revealed, order, count):** the facts come from Tanzil's metadata (ours to state,
computed); the prose from A2 («تسمية السورة»), then A3 / A4, or A5 with permission.
