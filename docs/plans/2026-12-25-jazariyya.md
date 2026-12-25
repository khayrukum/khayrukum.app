# Plan — «المقدمة الجزرية» as the second matn, and poems as data (2026-12-25)

Planner: app-planner. Nothing here is built (written 2026-12-25; since then: the owner's answers and step 1 — see 6.0). Branch `v1`, working tree as of 2026-12-25 (budgets measured on a scratch
build of it, audio off). Pages were read through the page-fetch tool (several from stored copies of Oct–Dec 2026); the
planner has no Shamela connector, so **Shamela pages were read only where a web search returned them** — what that
leaves unverified is listed in 2.3 and is the lead's first job (step 0). Licence notes are what the pages say, not
legal advice.

## 1. Goal, in the owner's words

Owner, 2026-12-24: **«بعد كده ندخل في متن الجزرية إن شاء الله»** — «المقدمة الجزرية» (ابن الجزري) as the next matn,
on the materials contract the Tuhfa uses (`docs/LEARNING-PLAN.md`, «Next materials»). After it, the same day: «ممكن
نظم الاجرومية» — so the work is done once for *a poem*, and the third poem must cost data and one hub decision, not code.

Rules that shape it (CLAUDE.md): the matn's text is never typed from memory — it comes from a named printed edition
and the owner checks it, as he did the Tuhfa's (rule 4, LIC-10/11); Quran examples by Tanzil reference (rule 4); the
sharh from a named book and cited, or ours and marked «من إعداد الموقع · لم يُراجَع بعد» (CNT-01); no audio without
the reciter's written permission (rule 5) — **without it the poem is text, sharh and exams only**.

## 2. What exists today, and what is missing

### 2.1 The Tuhfa, end to end (read in the code)

| Part | Files | IDs |
|---|---|---|
| Text | `data/source/tuhfa-tashkeel.json` → `tools/import-tuhfa.mjs` (chapters typed in the tool) → `site/data/tuhfa/abyat.json` (11.4 KB; `schemas/tuhfa-abyat.schema.json`) | DATA-15/16/17, LIC-10/11 |
| Sharh | `data/source/tuhfa-sharh.json` → `tools/import-tuhfa-sharh.mjs` (examples and `[[q:…|…]]`, `[[t:N|…]]` cut from Tanzil / the poem; `src` = Shamela links) → `site/data/tuhfa/sharh.json` (24 KB) | STG-35, CNT-01/02 |
| Matn page | `site/matn/index.html`, `pages/matn.js`, `core/matn-logic.js` (13 rows a page), `strings.matn.ar.js`; state `ui:matn` | MTN-01…09 |
| Exam | `site/data/exams/tuhfa.json` (24 KB, 86 questions, 13 rounds), index entry `kind:"tuhfa"`; types `chapters`, `complete-hemistich`, `next-bayt`, `bayt-topic`, `codes`, `quran-to-tuhfa`, `chain` + the generated drills | EX-*, DATA-20 |
| Listening, «وضع العرض» | `core/materials/poem.js` (`LOADERS`, `SHARH`), collection `tuhfa` in `data/audio/index.json`, `tools/check-audio.mjs` | MAT-01…06, STG-20/34/35 |
| Hub | section «تحفة الأطفال»: matn card, exam card(s), listening card (`pages/hub.js` line 61) | §2.2, HUB-13, NFR-FEEL-09 |
| Refs | `t:N[:h[:words]]`, inline `[[t:…]]` (`core/refs.js`) | §4.1 |

### 2.2 What is hard-coded to the Tuhfa (grep, 2026-12-25: 1009 hits in 132 files; the ones that must change)

- **Loaders and paths:** `core/content.js` `loadTuhfa`, `loadTuhfaSharh`, `loadCorpus` (`bayt`, `review`, `chapters` of
  one poem); `poem.js` `LOADERS`/`SHARH`, `notes: ['tuhfa']`; `pages/about.js`, `pages/admin.js` read `data/tuhfa/abyat.json`.
- **Refs:** `t:` means the Tuhfa (`core/refs.js` `parseRef`, `splitInline`, `resolveRef` → `corpus.bayt(n)`).
- **Exam kind:** `entry.kind === 'tuhfa'` in `content.js` (`normalizeExam`), `exam.js` (`TU()`), `history.js`,
  `random.js`, `random-logic.js`, five type modules (`first-letters`, `progressive-hide`, `order-verses`,
  `random-number`, `which-number` build `t:N`); `schemas/exam-index.schema.json` enum; `round-types.json` titles keyed
  `tuhfa` («من القرآن للتحفة»).
- **Numbers:** 61 abyat and 10 chapters in `random.js` (lines 55, 57, 120), `tools/check-audio.mjs`, the schema
  (`chapters` exactly 10), `tools/import-tuhfa.mjs`, `validate-data.mjs` (`EXPECT.tuhfa`), MAT-06's AC.
- **Routes:** `core/go.js` `go.tuhfa.*`; `matn/` has no parameter; `history.js` empty state → `exam/?id=tuhfa`;
  `range.js` title `WANT === 'tuhfa'`; `settings.js` `collection('tuhfa')`; `hub.js` line 149.
- **Strings:** `strings.matn.ar.js` (`pageTitle`, `title`, `by`, `goTest`, `goListen`), `strings.ar.js`
  (`listen.album/artist/stageCtx` = «تحفة الأطفال – الباب …», `notes.tuhfa`, `mailSubject`), `strings.hub.ar.js`
  (`secTuhfa`, `matn`, `tuhfaListen`…), `strings.random.ar.js` (`famTuhfa`, `rangeTuhfa`, `askBayt` «من التحفة»),
  `strings.pages.ar.js` (`goTuhfa`, About's `poem`), `strings.range.ar.js` (`titleTuhfa`), `matn/index.html` `<title>`.
- **Tools:** `import-tuhfa*.mjs`, `validate-data.mjs` (lines 35, 57–69, 197), `build.mjs` (253–255), `release-check.mjs`
  (26–27), `check-audio.mjs`, `package.json` scripts.
- **Tests naming the Tuhfa:** 16 e2e files and 8 unit files (`map`, `range`, `persistence`, `visual`, `e2e`, `matn`,
  `refs`, `logic`, …). They stay as they are and must stay green: they are the regression net of step 1.

### 2.3 Research — the poem, its editions, its sharhs (URLs; what is not verified is said)

**Size.** The poem counts itself: «أبياتها قاف وزاي في العدد» = 107 (read in the OpenITI copy of Shamela 12093,
<https://raw.githubusercontent.com/OpenITI/0850AH/master/data/0833IbnJazari/0833IbnJazari.ManzumaJazariyya/0833IbnJazari.ManzumaJazariyya.Shamela0012093-ara1>);
«التعليقات الزكية» (كشيدان, 2015) says «عدد أبيات المنظومة: 107»
(<https://quran-uni.com/wp-content/uploads/qs/tajwid/tajweed-qraat/6Lb4pxq2.pdf>). A bookseller describes سويد's
edition (دار الغوثاني, 24 pages) as «109 lines»
(<https://sifatusafwa.com/en/matn-of-tajweed/al-muqaddimat-ul-jazariyyah-fi-tajweed-verified-by-shaykh-ayman-suwayd.html>).
**Not verified:** which two abyat make 109 and where each edition ends — step 0 reads the last pages of both Shamela
books. So the count is **107 or 109 by edition**; nothing in the design may assume either.

**Chapters.** 18 headings in Shamela 12093 (المقدمة، مخارج الحروف، صفات الحروف، التجويد، الترقيق، استعمال الحروف،
الراءات، اللامات، الضاد والظاء، التحذيرات، النون والميم المشددتين والميم الساكنة، أحكام النون الساكنة والتنوين،
المد، معرفة الوقف والابتداء، المقطوع والموصول، التاءات، همز الوصل، الوقف على أواخر الكلم); Shamela 581 divides
differently («في معرفة مخارج الحروف», «في الترقيقات», «في الظاءات», «في المدات», «في الوقوف», … «خاتمة» — 18 entries
read in its sidebar, <https://shamela.ws/book/581/27>). **Headings are the editors', not the poet's**: they come from
the chosen edition with the text.

**Editions of the text.**

| Edition | Where | What was read | Not verified |
|---|---|---|---|
| «المقدمة الجزرية – ت القاسم» | **Shamela book 581** (<https://shamela.ws/author/25>) | Fully vocalised, abyat numbered, footnotes with variants of manuscripts and of the commentators (<https://shamela.ws/book/581/80>: abyat 75–77; <https://shamela.ws/book/581/84>: 84–85); about 50 manuscripts collected, 10 relied on, the first (السليمانية ٧٠, copied 800 AH) read to the author and bearing his hand and his licence, as the editor describes it (<https://shamela.ws/book/581/10>); sharhs consulted: ابن المصنف، عبد الدائم الأزهري، طاش كبري زاده، القاري (<https://shamela.ws/book/581/7>). Its text carries editorial punctuation and «…» around the quoted Quran words | The editor's full name, publisher, edition and year (the pages show only «ت القاسم», 2020); the last bayt's number |
| «منظومة المقدمة … (الجزرية)» ط دار المغني, الأولى 1422 / 2001 — widely known as أيمن رشدي سويد's text | **Shamela book 12093**; OpenITI copy above | Shamela's copy has **no tashkeel** and no bayt numbers; 18 chapters | That this is سويد's edition (the card names no editor); his manuscripts; the 109 |
| سويد, دار الغوثاني / دار نور المكتبات (printed, vocalised, with his recording) | bookseller page above | «109 lines», 24 pages | No faithful digital copy found; would be typed from the print — by the owner or from his photos, never from memory |
| غانم قدوري الحمد, «شرح المقدمة الجزرية» (معهد الإمام الشاطبي) | a seller's page only (search hit, not fetched) | — | Everything: its matn, its manuscripts, a digital text. Modern and copyrighted as a sharh |
| Wikisource «الجزرية» | <https://ar.wikisource.org/wiki/الجزرية> | fetch failed | Its source edition and state |

Differences between copies that were read: «من لم يجوّد» / «من لم يصحح»; «وجب» / «يجب»; «الوقف» / «يوقف»; single
words and vowels (كشيدان's notes; القاسم's footnotes). They are few and local, as the Tuhfa's 26 / 28 / 57 were.

**Licence.** The poem (d. 833 AH) is public domain. An editor's vocalisation, punctuation, headings and apparatus may
carry rights; taking the *reading* of an edition (which word, which vowel) for 107 abyat, crediting it, is what the
Tuhfa did with `tuhfa-tashkeel.json`. We take **the abyat only** — no footnote, no introduction — and name the edition
on «عن التطبيق». Whether to ask the editor or publisher is the owner's question (Q2).

**Sharh sources.**

| Sharh | Status | Digital |
|---|---|---|
| ابن الناظم (أحمد بن الجزري), «الحواشي المفهمة» — the first sharh | classical, public domain | **Shamela id not found by search**; manuscript scans at Princeton (<https://digital-collections.princeton.edu/i/الحواشي-المفهمة-شرحالخ/item/29d15d39-16a3-4a55-a9b9-7e1710226a42/viewer/4>) |
| زكريا الأنصاري, «الدقائق المحكمة» | classical, public domain | **Shamela id not found by search** (the hits were his other books: 9086 «فتح الرحمن», 21848 «الغرر البهية») |
| ملا علي القاري, «المنح الفكرية» | classical, public domain | text on ketabonline, 158 pages, «المصدر: الشاملة الذهبية» (<https://ketabonline.com/ar/books/40776>) — so it exists in a Shamela edition; **id not found** |
| غانم قدوري الحمد; سويد's lessons; صفوت محمود سالم; others | modern, copyrighted | quote only short, cited |
| **جمال القرش** (the owner's Tuhfa reference, `.claude/skills/quran-content-from-sources`) | modern | **A Jazariyya sharh by him was not confirmed.** Found: «الخلاصة في ضبط متن تحفة الأطفال والمقدمة الجزرية» (سلسلة زاد المقرئين ٥, دار ابن الجوزي / الدار العالمية) — a *vocalised text with variant notes*, not a sharh, taken «وفق النُّسخة التي حققها الشيخ أيمن رشدي سويد» (<https://mtafsir.net/threads/كتاب-الخلاصة-في-ضبط-متن-تحفة-الأطفال-والمقدمة-الجزرية.16939/>). The same post links «شرح التحفة والجزرية» files and a «الجزرية» playlist without naming their author — unverified |

For the lead (who has the Shamela connector), step 0: the ids of «الحواشي المفهمة», «الدقائق المحكمة», «المنح الفكرية»,
«الطرازات المعلمة»; the card of 581 (editor, publisher) and its last bayt; whether 12093 is سويد's text.

### 2.4 Budgets, measured today (scratch build, audio off)

| | Used | Free |
|---|---|---|
| CSS (44 KB) | 45,033 B | **23 B** — no new rule; the work reuses `.mt-*`, `.sec`, `.list`, card classes |
| JS `range.js` graph (holds `poem.js`, `content.js`, `strings.ar.js`) | 149.5 KB | **0.2 KB** — step 1 must leave this graph no larger |
| JS `quiz.js` / `mushaf.js` (hold `content.js`, `refs.js`) | 145.5 / 146.8 KB | 4.5 / 3.2 KB |
| JS `exam.js` / `random.js` / `hub.js` / `matn.js` | 134.0 / 131.1 / 116.8 / 81.4 KB | 16.0 / 18.9 / 33.2 / 68.6 KB |
| Precache (2,048 KB) | 1,612 KB | 436 KB — the poem costs about 90–110 KB (abyat ≈ 21 KB, sharh ≈ 45 KB, exam ≈ 40 KB, by the Tuhfa's bytes per bayt) |

Free IDs (grep today): MAT-08, MTN-10, DATA-67, LIC-34, CNT-06, HUB-16, OFF-35, EX-43, RND-12, TST-120, OWNER-11.
(LIC-34 and CNT-06 were pencilled for the deferred «أسباب النزول» in the 2026-12-24 plan, never written into
REQUIREMENTS.md; this plan takes them.)

## 3. Design — a poem is data

### 3.1 Data format (the same for the third poem)

```
data/source/poems/<id>/matn.json      {"1":["صدر","عجز"], …}          the edition's reading, never edited by a tool
data/source/poems/<id>/poem.json      { id, title, short, author, by, edition:{ title, editor, publisher, year,
                                        shamela? }, chapters:[{ n, name, short, from, to }], review:{} }
data/source/poems/<id>/sharh.json     as tuhfa-sharh.json: { by, review, abyat:{ N:{ m, ex:[[verse, words, note]],
                                        src:[[title (page), https://shamela.ws/book/B/P]] } } }
site/data/<id>/abyat.json             written by tools/import-poem.mjs <id> — schema "poem-abyat" (today's shape + `id`,
site/data/<id>/sharh.json             `short`, `by`, `source.edition`); written by tools/import-poem-sharh.mjs <id>
site/data/poems.json                  [{ id, title, short, exam, sharh:true }] in hub order — the one list every page reads
site/data/exams/<id>.json             index entry { kind:"poem", poem:"<id>", unit:"بيت", … }
```

- The Tuhfa's files do not move (`data/source/tuhfa-*.json`, `site/data/tuhfa/`): the tools take the two old paths for
  `tuhfa` from a table, so no saved address, cache entry or test changes. `schema:"tuhfa-abyat"` stays valid.
- **Refs:** `t:N…` keeps meaning the Tuhfa for ever (history events, exam files and question ids hold it). Another
  poem is `m:<id>:N[:h[:words]]`, inline `[[m:<id>:N|…]]`; `parseRef` returns `{ kind:'t', poem:'<id>', … }` (`poem:
  'tuhfa'` for `t:`), so everything that branches on `kind === 't'` keeps working, and `corpus.bayt(n, poem)` picks
  the text.
- **Exam kind:** `kind:"poem"` + `poem`; `kind:"tuhfa"` stays accepted and means `poem:"tuhfa"`. One helper
  `poemOf(entry)` replaces the eleven `=== 'tuhfa'` tests. Round titles: the `tuhfa` column of `round-types.json`
  serves every poem; a poem-specific title («من القرآن إلى الجزرية») is the exam's own `roundText` (EX-06, exists).
- **Routes:** `matn/?m=<id>` (no `m` = `tuhfa`), `exam/?id=<id>`, `range/?m=<id>`; `go.poem(id).{matn,test,listen}`
  (`go.tuhfa` kept as `go.poem('tuhfa')`).
- **State:** `ui:matn` stays the Tuhfa's; another poem's page and full-screen choice live in `ui:matn:<id>` (the
  backup allow-list in `core/backup.js` gets the pattern). Random exam: `ranges[<poem id>]` beside `quran2`, `tuhfa`.
- **Third poem (the Ajurrumiyya nazm):** three source files, one line in `poems.json`, an exam file and index entry,
  the hub's answer (Q6 decides the rule once). No code — except that a grammar poem's examples are often *not* Quran
  verses: `ex` then needs a second form `[null, text, note]` marked ours; left for that plan.

### 3.2 What generalising costs

About 30 files, no new page, no new CSS: `core/content.js`, `core/refs.js`, `core/go.js`, `core/materials/poem.js`,
`core/random-logic.js`, `core/backup.js`, `core/ui.js` (notes), `pages/{matn,exam,random,history,hub,range,about,admin,settings}.js`,
five `types/*.js`, six `strings.*.ar.js`, `matn/index.html`; `schemas/` (poem-abyat, exam-index, new poems);
`tools/` (`import-poem.mjs`, `import-poem-sharh.mjs` replacing the two Tuhfa tools, `validate-data.mjs`, `build.mjs`,
`release-check.mjs`, `content-lint.mjs` if it names the kind), `package.json`; docs (`REQUIREMENTS.md` §2.1, §2.2,
§3.2b, §3.11, §4.1, §4.4, §8; `MATERIALS.md`; `README.md` map; `TRACEABILITY.md`). `check-audio.mjs` only if audio
comes (step 9).

## 4. Steps (plan → owner's answers → per step: develop → test → fix → review → `npm test`; one push at the end of each phase)

**Step 0 — sources (lead, with the Shamela connector; no code).** Finish 2.3's open items; make the pictures of
section 6; ask the owner. Nothing below starts before Q1–Q3 are answered; steps 1–2 need none of them and may run
while he answers.

**Step 1 — poems as data, the Tuhfa unchanged (developer).** 3.1 and 3.2 for one poem: `loadPoem(id)`,
`loadPoemSharh(id)`, `poems.json` (Tuhfa only), `m:` refs, `kind:"poem"`, `matn/?m=`, `go.poem`, strings that take
the poem's `title` / `short` from data, tools by id, schema `poem-abyat` (chapters ≥ 1).
- IDs: **MAT-08** (a poem is data: the list, the loaders, what a new poem needs), **DATA-67** (`poems.json`,
  `poem-abyat`, source layout, `m:` refs — §4.1 and §4.4 amended), **MTN-10** (`matn/?m=<id>`, `ui:matn:<id>`).
- Tests (TST-120): unit — `parseRef`/`resolveRef`/`splitInline` for `m:x:3:2:1-2` and unchanged `t:`; a fixture poem
  of 5 abyat in 2 chapters through `import-poem`, `import-poem-sharh --check`, `paginate`, `normalizeExam`,
  `random-logic`; importer byte-equality: `site/data/tuhfa/*.json` come out **byte-identical** to today's. e2e at
  390 px — every existing Tuhfa test green untouched; `matn/` and `matn/?m=tuhfa` render the same DOM; an unknown `m`
  falls back to the Tuhfa with no error; a backup made before the change imports.
- Budgets: `range.js` graph ≤ today's 149.5 KB (measure before and after; the duplicated sharh markup of `poem.js`
  and `matn.js` may be merged to pay for it); CSS 0 B. Offline: same precache list plus `poems.json` (< 1 KB).
- NFR-FEEL: no visible change at all — the tester compares screenshots of hub, matn, exam, range before and after.

**Step 2 — the hub and the names (developer, after Q6/Q7).** The hub draws its poem section(s) from `poems.json`:
per poem the matn card, the exam card when `exam`, the listening card only when its collection is in the build; the
page title, `<h1>`, back links, random-exam chips and history labels use the one name of Q7. `README.md` map and
§2.2 rewritten.
- IDs: **HUB-16** (the poems on the hub, one name per poem everywhere; NFR-FEEL-09's «the Tuhfa's «المتن والشرح» ↔
  «الاستماع» ↔ «الاختبار»» becomes «each poem's»). Tests: `map.test.mjs` extended — from the hub to the second
  poem's matn and exam in ≤ 2 taps (or as Q6 says), the names equal on card, title and `<h1>`; no listening link for
  a poem without audio; 390 px and 320 px, light and dark; hub CLS ≤ 0.05.
- Budgets: `hub.js` 33 KB free; CSS 0 B (a new section is the same markup as today's).

**Step 3 — the text (lead + two agents + the owner; data only).** From the edition of Q1: one agent transcribes the
abyat from the edition's pages into `matn.json` by script where a digital text exists (never by hand from memory),
chapters and names into `poem.json`; a **separate checker** re-reads all pages against the file and lists every
difference; the lead settles them only from the page. Then the owner checks as Q2 says; every bayt he has not seen is
`review: "pending"` and shows «قيد المراجعة» (DATA-17) until then. `import-poem.mjs jazariyya`; About names the
edition.
- IDs: **LIC-34** (the Jazariyya's text: the named edition, byte for byte from `matn.json`, the release gate as
  LIC-11 — edition, verifier and date recorded in `source.verifiedAgainst`). Tests: validate — count = the edition's
  (107 or 109), chapters tile 1…N, sha256, each bayt two non-empty hemistichs; unit — no Latin or digit character in
  the text; `fonts-subset.test.mjs` (the Amiri subset may need a rerun for new letters or signs — the test says);
  e2e — `matn/?m=jazariyya`: first and last bayt present, the chapter select holds every chapter, a pending bayt says
  «قيد المراجعة», offline reload works, no horizontal scroll at 390 and 320 px.
- Note for the owner and the reviewer: the poem quotes Quran words («حَيْثُ مَا», «أَنْ لَمِ»…) as part of its own
  text, shaped by the metre. They are the poem's bytes, from the edition — not Tanzil references and not to be
  "corrected" to the mushaf's spelling.
- Risk to measure here: the Jazariyya's hemistichs are longer and carry more signs than the Tuhfa's; MTN-04's «all
  but the eight longest» may set the type too small at 390 px. The tester measures the type size on the page; below
  the Tuhfa's by more than 10 % → the developer makes the count a share of the poem (a number in `matn-logic.js`).

**Step 4 — the sharh, in batches (writers and checkers, as the outlines).** Per Q3. Six batches by chapter groups of
about 18 abyat (1–2 chapters, 3–4, …), three batches at a time: a **writer** per batch writes `m` (2–4 lines of
فصحى: what the bayt says, the rule, the letters) and `ex` (verse, plain words, what to notice) into its own file
`data/source/poems/jazariyya/sharh/NN.json`; a **separate checker** per batch reads each explanation against the
Shamela pages of the book(s) of Q3, records `src` for what it confirms and returns what it cannot confirm; the lead
merges. `import-poem-sharh.mjs` cuts every example from Tanzil and fails on typed Quran or typed matn (as today).
- IDs: **CNT-06** (the Jazariyya's sharh: its source per Q3, the mark it carries, `src` links; every bayt has an
  explanation; chapters where an example is possible have at least one). Tests: the importer's `--check` in
  `npm run validate`; unit fixtures for its failures with an `m:` poem (typed verse, typed matn, example found 0 or
  2 times, bad `src`); e2e — tap bayt 1 and one bayt per chapter: the explanation, its mark, its examples in the
  Quran font, its source link; scrolled into view (MTN-09); offline.
- The writer agents may run on a smaller model; the checkers and the makharij / sifat chapters (few Quran examples,
  much terminology) go to the stronger one. `tools/review-list.mjs` / `/admin/` list the new sharh for the owner's
  review (ADM: one more section, from data).

**Step 5 — the exam (developer for the frame, writers + checkers for the questions).** Per Q4. If «as the Tuhfa»:
`site/data/exams/jazariyya.json`, `kind:"poem"`; generated rounds need no content (`random-number`, `which-number`,
`first-letters`, `progressive-hide`, `order-verses`, `chain` by chapter group, `next-bayt`, `complete-hemistich` — a
tool writes them from the text); written rounds in the same batches as step 4 with a separate checker: `chapters`
(18), `bayt-topic`, `codes` (the poem's letter sets: makharij, sifat, «خص ضغط قظ», «قطب جد»…), `quran-to-tuhfa`
(a Quran example → its bayt; title from `roundText`). `by:"ours", review:"unreviewed"` (CNT-01). Random exam: the
poem is a source with its own range and chapter chips.
- IDs: **EX-43** (the exam of a poem by data; the Jazariyya's rounds), **RND-12** (a poem as a random-exam family:
  range 1…N from the text, chips from its chapters). Tests: validate (refs resolve, ids unique, answers inside the
  poem); e2e — open the exam, answer one question of each round, grade, see it in «سجلي» under the poem's name, find
  it again after reload and offline; random exam with only the Jazariyya chosen gives only its questions; the Tuhfa
  exam's 86 questions and saved progress untouched.
- Budgets: `exam.js` 16 KB, `random.js` 18.9 KB free — enough for the helper, not for a new type module of size;
  no new question type in this plan.

**Step 6 — close (lead).** Usability review by a separate agent (NFR-FEEL-10: 390 px and 1440 px, first-time reader:
"where is the Jazariyya, what is in it"), reviewer on the whole diff, `docs/SYNC-QUEUE.md`, REQUIREMENTS / README /
MATERIALS / TRACEABILITY, `npm test`, **one push** `v1 v1:trial`. Production stays the owner's.

**Step 7 — audio (only on the owner's word, Q5).** A collection `{ id:"jazariyya", type:"poem", reciter, permission }`
with chapter clips and bayt segments (`tools/audio/align/poemalign.py`, `check-audio.mjs` by collection id), nothing in
Git, the trial address only until the written permission is recorded. With it: the listening card, «وضع العرض» with
the sharh (STG-35), «اختبرني». Without it: `range/?m=jazariyya` shows the text only (MAT-06). IDs then: AUD-54, LIC-35.

Phases and pushes: steps 1–2 (one push: nothing new visible but the code path), steps 3–6 (one push: the poem).

## 5. Risks, and what cannot be tested here

- **The text is the risk.** A vocalised 107-bayt poem taken from a web copy of an edition may carry the copy's typing
  errors; two agents agreeing does not prove the print. Only the owner (or a teacher) with the printed book closes
  it — hence «قيد المراجعة» by default and Q2.
- **Editor's rights** in the vocalised text (2.3): low for bare abyat with credit, not nil; Q2's last option.
- **Budgets:** `range.js` has 0.2 KB; a careless step 1 fails the build. CSS has 23 B: any design wish for the new
  hub section beyond today's classes needs the owner to raise the limit again.
- **Sharh quality:** makharij and sifat are where a wrong sentence teaches a wrong articulation; ours stays marked
  unreviewed, and the checker's «cannot confirm» items go to the owner as multiple-choice, not shipped as guesses.
- **Hub length:** a second poem section adds about 250 px above «سجلّك» at 390 px (Q6).
- Cannot be tested here: the page on a real iPhone (Amiri with the edition's signs, full screen, swipe), the owner's
  reading of the text against his print, and — if audio comes — lock-screen playback and the real recording's cues.

## 6. Owner decisions (multiple choice; the lead adds the pictures named)

### 6.0 Decisions taken (owner, 2026-12-25) and step 0's findings

| # | Question | The owner's answer (2026-12-25) | What it means for the steps |
|---|---|---|---|
| 1 | Which edition gives the text? | «طبعة القاسم من الشاملة» — option A | The text is Shamela book 581 «المقدمة الجزرية – ت القاسم» (step 3, LIC-34): abyat only, no footnote, the edition named on «عن التطبيق» |
| 2 | How does he check the text? | «الأبيات المختلف فيها بس» | He checks the abyat where the editions differ (the lead lists them with both readings). The rest ships **to the trial address** marked «قيد المراجعة» and he reviews it at his leisure; production stays his decision (rule 9). Option D (writing to the editor or publisher) was not answered: open |
| 3 | Sharh source? | «نكتبه إحنا» — option A | Ours, short, marked «من إعداد الموقع · لم يُراجَع بعد», as the Tuhfa's (step 4, CNT-06). See the finding on the classical sharhs below: what a checker can confirm from Shamela is narrower than the plan assumed |
| 4, 5 | Exams? Audio? | «اختبارات زي التحفة، من غير صوت» — 4 A, 5 A | Every round the Tuhfa's exam has (step 5, EX-43, RND-12); no recitation: step 7 is not started (rule 5) |
| 6 | Where on the hub? | «B قسم «متون التجويد»» (picture Q6-hub) | One hub section «متون التجويد» holds both poems (the Tuhfa, then the Jazariyya), each with its cards; a later grammar poem gets its own section «متون النحو» (step 2, HUB-16) |
| 7 | The name shown? | «A «المقدمة الجزرية»» (picture Q7-name) | `title` «المقدمة الجزرية», `short` «الجزرية» in `poem.json` — the one name on card, page title and `<h1>` |
| 8 | Where the two editions differ in a word? | «القاسم في الكل» | The text is Qasim's in all 107 abyat. Under a bayt where دار المغني's print has another **word** (19 abyat; spelling and spacing differences are not shown) the other reading is shown as that one word, with the edition's name — never the editor's footnote text (step 3, LIC-34) |
| 9 | The two abyat only in دار المغني's print? | «نضيفهم ونكتب مصدرهم» | Added in their places (after Qasim's 106 and after his 107): the poem has **109** abyat here; each of the two says it is from «ط. دار المغني» and is marked for the owner's own check, because Shamela's copy of that print is partly unvocalised and has typing slips (copied as on its page, nothing completed from memory) |
| 10 | The chapter names? (after the source review, 2026-12-25 14:43) | «استخدم اسماء الابواب المتفق عليها» | The 18 chapters are the headings that دار المغني's print, «الروضة الندية», «فتح رب البرية» and «الوافي» agree on («باب مخارج الحروف» …), not Qasim's «في …» headings: 45–51 under «باب اللامات», 60–61 «باب التحذيرات» and 62–64 «باب النون والميم المشددتين والميم الساكنة»; `short` = the name without «باب » (LIC-34, DATA-16). Items 4, 5 and 6 of the list below are closed by it |
| 11 | The letters called الشجرية (bayt 13): three, or four with الضاد as one view reported in «هداية القاري» 1/73 has it? (asked by the exam's checker, 2026-12-25 19:47) | «انا درستها ٣ بس» | Three (الجيم والشين والياء), as the site's sharh and the exam's tip (`codes`, the makhraj of الشجرية) already say. Nothing changes; the other view is not mentioned on the site. |
| 12 | Two chapters lost their Quran question in the checker's pass (each example had a second right answer): add «بضنين» (At-Takwir 24, an example the sharh gives under bayt 59) for «الضاد والظاء», and write a new example without a madd for «الوقف على أواخر الكلم»? The lead advised the first and to leave the second (2026-12-25 19:49) | «ماشي» | `quran-to-tuhfa/25` (81:24 → bayt 59) added: 21 questions in the round, 176 in the exam. «الوقف على أواخر الكلم» keeps no Quran question until the owner has read the sharh. |

Step 0, the lead's findings in Shamela (2026-12-25, through the connector):
- Book **581** is fully vocalised and its abyat are numbered; the poem starts at `page_id` 51.
- Book **12093** «ط المغني» exists (the unvocalised copy of 2.3).
- The three classical sharhs — «الحواشي المفهمة», «الدقائق المحكمة», «المنح الفكرية» — are **not** in Shamela's catalogue as the connector sees it. The only sharh of the Jazariyya found there is «فتح رب البرية» (صفوت محمود سالم, book 21580, modern). So in step 4 a `src` link can point only at that book (short, cited) or at book 581's own pages; a sentence a checker cannot confirm there goes to the owner as a multiple-choice question, not into the site as a guess (section 5).

Step 1 is built (2026-12-25; MAT-08, DATA-67, MTN-10, TST-120 in `docs/REQUIREMENTS.md`). Where it differs from 3.1:
- `site/data/poems.json` is `{ schema, version, poems: [ … ] }` (every data file carries its schema), one line per poem:
  `{ id, title, short, by, exam, sharh }` — `by` is the author's line of the matn page («للشيخ …»), `exam` and `sharh`
  are true / false; the exam of a poem has the poem's id.
- The loaders moved from `core/content.js` to a new `core/load.js`, which paid for the change in the listening page's
  budget (149.8 → 147.2 KB) instead of merging the sharh markup.
- The Tuhfa's names and chapters are now data too: `data/source/poems/tuhfa/poem.json`.
- Left for step 2, with HUB-16: the hub's cards, the listening page's `<h1>` for a poem («الاستماع إلى …»), the empty
  state of «سجلي» and «عن التطبيق» still name the Tuhfa in their strings.

Steps 2 and 3 are built (2026-12-25; HUB-16, LIC-34, MAT-06a, TST-121, TST-121a in `docs/REQUIREMENTS.md`). Where they differ from sections 3 and 4:
- **109 numbering.** The two abyat of دار المغني's print are ours 107 and 109; Qasim's 107 is ours 108. Exams and sharh (steps 4, 5) use this numbering.
- **`variants.json`** beside `matn.json` (not in 3.1): for 19 abyat the other word of دار المغني's print and the word of our text it stands for; `added` in `poem.json` names the two abyat that are not Qasim's; the importer copies both into `site/data/jazariyya/abyat.json`. All three source files are written by `tools/build-jazariyya.mjs` from `text-qasim.json` and the comparison kept outside Git — never by hand.
- **Groups in `poems.json`.** `groups: [{ id, title }]` and a `group` per poem give the hub its sections (Q6: «متون التجويد»); a grammar poem adds a group, no code.
- **`audio: false`** on a poem's line (Q5: no recitation): the listening pages do not speak of it; `range/?m=jazariyya` is its text alone with the way back to its matn (step 7 would remove the flag).
- **The release gate.** A poem after the Tuhfa needs `verifiedAgainst { edition, verifier, date }` in its `poem.json`; `--accept-review` does not open it, `--accept-unverified jazariyya` does. From this commit a production release fails until the owner verifies the text or accepts it by name — intended (rule 9). The review state of a poem lives in `poem.json` only (DATA-17) and follows the text of each bayt.
- The text keeps the edition's commas, colons and semicolons; its «…» marks, particle gaps and the two dashes of bayt 102 are taken off by four named rules (LIC-34 lists them).
- Type size at 390 px: 12.18 px against the Tuhfa's 13.48 px (9.6 % smaller): inside step 3's 10 %, MTN-04 unchanged.

Step 4 is built, and the source review applied (2026-12-25; CNT-06, TST-122, LIC-34 amended in `docs/REQUIREMENTS.md`). Where it differs from step 4 as written:
- The sharh is one source file `data/source/poems/jazariyya/sharh.json` (not `sharh/NN.json` per batch), put in place by `tools/set-poem-sharh.mjs` from the merged file the writers and checkers hand over; its sources are the modern books Shamela has (6.0's finding), not the three classical sharhs.
- The owner's «استخدم المصادر المتاحة للشرح و مراجعة ٢١ بيت»: the 21 abyat were read against the Shamela copies. Items 1–3 of the list below are answered by it as far as online copies can (nine readings dropped, 107 and 109 vocalised from «فتح رب البرية»); every bayt is still `pending` — the print is still his to check. Items 4–6 (the headings) are closed by his decision 10 above: the chapters carry the agreed names. Item 7 waits for him.

Step 5's frame is built (2026-12-25; EX-43, RND-12, TST-124, and step 4's leftovers OFF-05d, OFF-05e in `docs/REQUIREMENTS.md`). Where it differs from step 5 as written:
- The exam file is written by `tools/import-poem-exam.mjs` from `data/source/poems/jazariyya/exam/` — `exam.json` (rounds, rules) and one file per written round. Three rounds are made from the text and stored (`complete-hemistich` 36, `next-bayt` 30, `chain` 7 — by groups of chapters 1–2, 3–4, 5–7, 8–10, 11–13, 14, 15–18); the five drills need no data (the exam page makes them from the range, as for the Tuhfa).
- *(Superseded by the fix round below: the four written rounds are in.)* **The written rounds wait for the writers and checkers.** Each of `chapters`, `bayt-topic`, `codes`, `quran-to-tuhfa` holds one worked example. `docs/POEM-EXAM-WRITERS.md` is their brief. Of the sharh's 187 Quran examples 177 are distinct and 169 stand under one bayt; 28 are of Al-Baqarah — every other verse used costs its bytes in `extra.json` (precached).
- **107 and 109** (decided while building, for the owner to confirm): the exam keeps the site's numbering 1…109 in the drills and the chain; «أكمل البيت» and «البيت التالي» do not ask on or across the two added abyat (`generated.added: "skip"`).
- *(Figures superseded by the fix round below.)* The exam file is precached (17.3 KB); full-audio precache 2,011.2 KB, 36.8 KB free, after `data/review.json` left the precache by `"precache": false` (OFF-05d).
- Not done: the chapter select's long name at 320 px (chapter 10) — the short name is cut too, and showing short names would change the Tuhfa's select; it needs a CSS rule (23 B free) or the owner's word on a shorter name.

Step 5, fix round (2026-12-25, after its reviewer and tester; EX-43 amended, ADM-02, OFF-05e, OFF-05f, TST-124a):
- **The written rounds:** the writers' four files (22, 36, 24, 21 — 176 questions with the generated 73) are in. The hardened importer first refused four tips (`bayt-topic` 09 and 26: three words in a row that also stand in the Quran, ordinary phrases of ours; `bayt-topic` 17: a word of the poem typed with a sign inside quotation marks; `quran-to-tuhfa` 06: three words in a row of bayt 37). The lead reworded the four tips the same day; nothing else of the checked files was changed, and the rules were not relaxed.
- **Checked at 320 px** (scratch build with the two files less those four questions, 171 questions): the answer of two abyat apart (`quran-to-tuhfa/01`, 24 and 39) and of two following abyat (`codes/12`…): each bayt whole under its own number, nothing cut.
- **Budgets:** full-audio precache with the 176 questions: 2,038.5 KB, 9.5 KB free of 2,048 KB. The listening page's graph has 1,311 B free; CSS 23 B.
- Also fixed: chain ids by first bayt (`chain/001`); `/admin/` lists the exam's tips; «قيد المراجعة» once per drill item and once per tip, after the closing mark; the chain's instruction («اذكر أول كل بيت بالترتيب: كلمة أو بضع كلمات من أوله.» — shared round text: the Tuhfa's exam shows it too, its file untouched); kept files network first (OFF-05f); a read in flight at the first takeover kept (OFF-05e); no pinned hash of the Tuhfa in tests.

**For the owner's first review of the text** (Q2: «الأبيات المختلف فيها بس»; `/admin/` lists them under «نص المقدمة الجزرية: ما يُراجَع أولًا», each with a link to its bayt):
1. The 19 abyat where دار المغني has another word — 8, 27, 37, 56, 58, 59, 63, 68, 74, 77, 79, 82, 88, 92, 93, 94, 98, 104, 108 — and the two added abyat, 107 and 109 (partly unvocalised, as on that print's Shamela page; 109 has «واله» as typed there): 21 abyat.
2. Bayt 58, first hemistich: it reads «إِلَّا بِوَيْلٌ هَلْ…» — the edition prints «بِـ «وَيْلٌ»» (the quoted word in its Quranic case) and our rule rejoined the particle; is «بِوَيْلٌ» how his print reads?
3. Bayt 93: the Shamela copy of دار المغني has «ووزنزهم», taken as a typing slip of the copy and not shown; only «كالوهم» (without the waw) and the order «ويا وها» are. To be checked in the printed book.
4. The two headings in the editor's brackets, shown with them: «[فِي الوَقْفِ عَلَى أَوَاخِرِ الكَلِمِ]» (104–105) and «[خَاتِمَةٌ]» (106–109) — keep the brackets, or drop them?
5. «فِي التَّحْذِيرَاتِ» heads two chapters (45–51 and 60–64); their short names are «التحذيرات (١)» and «التحذيرات (٢)».
6. Our heading «المقدمة» over abyat 1–8, where the edition has none.
7. The edition's commas, colons and semicolons inside the abyat: keep or remove?

### 6.1 The questions as they were asked

1. **Which edition gives the text?**
   A) Shamela 581 «ت القاسم» — vocalised, numbered, built on a copy read to the poet; digital, so no typing.
   B) أيمن سويد's printed edition (109 abyat) — the one most teachers recite from; no faithful digital text found, so
   it is typed from your copy / photos and checked twice. C) Another edition you study from — name it.
   *Picture: abyat 1–5 and one disputed bayt («من لم يجوّد / يصحح») as each edition has them, side by side.*
2. **How do you check the text?** A) All of it, bayt by bayt on `/admin/` against your book (as abyat 26 / 28 / 57,
   but 107). B) Only the abyat where the editions differ (the lead lists them with both readings); the rest stays
   «قيد المراجعة» until a teacher sees it. C) B now, and the mark is removed for the whole poem once you finish A at
   your pace. — And: D) also write to the editor / publisher for permission to use his vocalised text (yes / no).
3. **Sharh source?** A) Ours, short, for beginners, checked against the classical sharhs on Shamela with a link under
   each (as the Tuhfa's), marked unreviewed. B) The classical text itself under each bayt — which: «الحواشي المفهمة»
   (ابن الناظم) / «الدقائق المحكمة» (زكريا الأنصاري) / «المنح الفكرية» (القاري) — longer and harder language.
   C) A first, with «من الشرح» folded under it quoting one classical sharh. D) A modern book you name (short cited
   quotes only; a جمال القرش sharh of the Jazariyya was not found — do you have one?).
   *Picture: one bayt's panel at 390 px in A, B and C.*
4. **Exams?** A) As the Tuhfa's: all its rounds. B) Only the rounds the app makes from the text (complete the bayt,
   next bayt, first letters, order, number) now; the written rounds (topic, letter sets, Quran → bayt) later.
   C) No exam yet: text and sharh first.
5. **Audio?** A) None for now — text, sharh and exams. B) الشيخ أحمد مهدي, if he records it and permits in writing.
   C) A published recitation you name, after its owner's written permission. (Nothing is committed or published
   before the permission in any case.)
6. **Where on the hub?** A) Its own section after «تحفة الأطفال», same cards. B) One section «متون التجويد» with
   the two poems under small headings. C) One section «المتون», one card per poem opening its matn page, which leads
   to its exam and listening (shorter hub; the Tuhfa exam becomes three taps, against NFR-FEEL-09's two).
   *Picture: the hub at 390 px in A, B and C, each also with a third poem (النحو) to show how it grows.*
7. **The name shown** (one everywhere)? A) «المقدمة الجزرية», short «الجزرية». B) «متن الجزرية», short «الجزرية».
   C) «منظومة المقدمة» with the full title under it on the matn page. *Picture: the hub card and the page head in each.*
