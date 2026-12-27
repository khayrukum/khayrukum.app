# Plan — the Quran text in the King Fahd Complex's Hafs font, outside «المصحف» (2026-12-27)

Planner: app-planner. Nothing here is built. Branch `v1` at 1b532a9, clean. Figures marked *measured today* come from a
build of this tree into a temporary folder and from scripts run on the files in `/home/claude/fontcmp/`; the rest is
quoted from `/home/claude/fontcmp/report.md`, `report2.md` and `/home/claude/overlap/report.md` and was not redone.
KB = 1,024 B throughout.

> **Step 0 is done (2026-12-27) and overrides 0.18 wherever this plan names it.** The font is **version 2.2**
> («KFGQPC HAFS Uthmanic Script», 297,700 B, sha256 `aa68bffc…23f145`; `spa5k/tawqit@eaf21f8`,
> `demo/public/fonts/UthmanicHafs_V22.ttf`; still signed, `DSIG` present). A second public copy
> (`nuqayah/qpc-fonts@8a4f39d`, sha256 `a6e59510…e179f8`) has the same glyph and layout tables; only `name`, `head`
> and the signature differ. The Complex's new site does not list this font, so there is no official hash to compare.
> - The Complex's own 2.2 text writes **no tatweel under a dagger alef** (compared word by word with ours). So the
>   mapping also drops U+0640 before U+0670 (DATA-69).
> - Verses with marks touching: today's Amiri Quran 1,996 inside a word; 0.18 with the first swap 74 (12 inside a
>   word); 2.2 with the first swap 255; **2.2 with the tatweel dropped 5** (9:61, 11:59, 18:18, 57:20 inside a word;
>   5:3 between two words). No two lines touch; the text is 4 % shorter than today.
> - **The string no longer keeps its length.** Words keep their number and order. Whatever cuts or indexes drawn
>   text by character must cut the source first and map after. The copy listener widens to whole words.
> - WOFF2: no published WOFF2 of 2.2 found; packing the TTF gives 107 KB (glyphs unchanged, `DSIG` lost). With Amiri
>   Quran (62 KB) out of the precache it fits. D1 is therefore: packed by us (107 KB, offline from the first visit)
>   or the signed file as it is (298 KB, outside the precache).
> - **D1 decided** (owner 2026-12-27 14:06 Cairo, asked «أ» packed for the web 107 KB / «ب» the signed file 298 KB and
>   told that the licence says the font may not be modified and that neither of us is a lawyer: «مش فارقة»; the lead
>   took «أ», for the trial only, to be put to him again before «انشر»). The file: `kfgqpc-hafs-22.woff2`, 107,084 B,
>   sha256 `01dd316f…16623d8e`, made from the TTF above by fontTools (`flavor='woff2'`, nothing else): all 1,572
>   glyphs and widths equal, `GSUB`, `GPOS`, `GDEF`, `cmap`, `name` byte-equal, only `DSIG` gone. Wherever step 3
>   says Quran.com's file or «as fetched from the pinned commit», read: this file, with both hashes (TTF and WOFF2)
>   and the way it was made written in LICENSES; the credit text says «حُزِم للويب دون تغيير في حروفه» instead of
>   «وملفّه هنا كما نُشر». D2 and D3 stay at their defaults (as today) until he sees the trial.
> - In TST-140 the pinned version is «Version 2.2»; the known verses for the scanner are the five above.

## 1. Goal, in the owner's words

- 2026-12-27 01:02 (Cairo), with a screenshot of «وضع العرض» on 2:76: **«علامة المد كانت ساعات بتدخل في علامات التشكيل …
  عايز دايما ان الكلام يبقى واضح و مش داخل في بعضه»**.
- 09:31, shown the hand-adjusted Amiri Quran: **«مش عايز اضبط حاجة مانيوال .. عايز خط جاهز متراجع»**.
- 10:44, shown آية الكرسي in three fonts with the numbers, told that the Complex's font needs a few characters swapped
  at display time and that this widens his decision of 2026-12-06 («خط المجمع في المصحف بس»): **«أ»** — the Complex's
  Hafs font.

## 2. What exists today, and what is missing

| Thing | Today | Where |
|---|---|---|
| Quran face | «Amiri Quran» 400, `--f-quran: "Amiri Quran","Amiri","Traditional Arabic",serif`, `--lh-q: 2.45` | `app.css` 14, 19; NFR-TYP-01, -07, -08 |
| Rules that use it | `.frag.qf` · `.hz-run .qf` · `.task .main.qf` · `.fls` (and `.fl`, `.hw`, `.hd`, `.fl-mark` inside) · `.ord-i` · `.st-ex .qf` · `.st-text` (kind q) · `.rec-w`; **and two in «المصحف» that are not Quran text**: `.mu .ph` (sura name and juz' over a page), `.mu-r b` (the rub' star) | `app.css` 126, 248, 269, 399, 414, 443, 452, 488, 523, 540 |
| Display rule | `joinPauses` (DATA-68), pure, `core/refs.js`; called in `render.js` `refHtml`, `stage.js` `drawn`, `plan.js` (3), `matn.js`, `materials/poem.js`, `exam.js` (slips), `history.js` (snapshots), `random.js`; `pausesAfter` in `first-letters.js`, `progressive-hide.js` | TST-135, TST-137 |
| Tanzil text drawn in the **UI** face | history snapshots (`.rv`), slip lines (`.slips`), the copied lists | `history.js` 45, `exam.js` 326 |
| Fonts tool | `tools/fonts.mjs`: one `@font-face` per file present; header comment says «OFL-licensed» | `build.mjs` 129–133 warns when no OFL text |
| Credits | `about.fonts` «… وكلها مرخّصة برخصة SIL Open Font License»; README «Fonts: SIL OFL»; LIC-30; NFR-TYP-01 «All fonts are … OFL» | will be untrue |
| LIC-03 | MAY use the Complex's Hafs text and font «after its license terms are confirmed in writing» | to amend: font only, never the text |
| Collisions (report2) | Amiri Quran 1,996 verses in a word, 333 damma into madda, 5 line pairs; Hafs with the swap: **12**, 0, 0 of 13,013 | |

*Measured today*
- Precache of the full build: 1,967.6 KB of 2,048 — **80.4 KB free**. The build that printed it had no «المصحف» (page
  fonts not fetched here); the developer confirms the figure on a build that has them.
- CSS 45,851 B of 46,080 — **229 B free** (`fonts.css` 1,102 B is counted; its header comment is 104 B).
- JS per page graph, free of 153,600 B: **quiz 141 B · range 579 B** · random 4,441 · mushaf 5,637 · exam 13,245 ·
  plan 20,584 · hub 30,586 · history 43,543 · matn 67,927 · sura 74,272. Every page that draws Tanzil text imports
  `refs.js`; `mushaf.js` does not.
- The font (`hafs.18.ttf`, sha256 `a0636e68…cbec3a`, 242,368 B): family «KFGQPC HAFS Uthmanic Script», «Version 0.18»,
  unique id «Ashfaq Ahmad Niazi: KFGQPC HAFS Uthmanic Script Regular: 2019», manufacturer «King Fahd Glorious Quran
  Printing Complex», embedding bits 0, tables include `DSIG`. 608 code points.
  **It has no** U+FD3E/FD3F (﴿ ﴾), U+2026 (…), « », U+25CC, Latin letters. **Arabic-Indic digits alone are drawn as
  the verse-end medallion with the number inside** (one ligature glyph, as the Complex's text writes a verse end:
  no-break space + digits); U+06DD + digits draws two medallions.
- The swap (section 3.1) is one character for one character, except the dropped tatweel (step 0): **words keep their
  number and order, characters do not keep their index**; it is
  local to a word; it commutes with `joinPauses`; forward then back is the source in 6,236 of 6,236 verses and in
  every single word; it changes 6,068 verses (the iqlab rule: 339 places in 321 verses). U+06EB occurs in Tanzil only
  at 12:11 and U+06E3 only at 52:37, so the forward map needs no verse key; the way back can be told by the letters
  around (meem + fatha before U+06EC; sad before and fatha after U+06DC) — proven over the whole file.
- 52:37 and 12:11 after the swap are drawn by ligatures the font has for exactly these sequences (the seen comes out
  **under** the sad, as printed). Checked by shaping, not yet by eye.
- The 12 verses with marks touching in a word (recomputed; report2 gives only the count): **2:72, 9:61, 11:59, 18:18,
  18:50, 18:77, 23:100, 26:62, 57:20, 70:15, 70:39, 74:16**. Nine of them are a joined pause sign against the word's
  last mark; the worst is 2:72 word 4.

Missing: the font and its credit; the display mapping; a way to be sure the mapped text and the font always go
together; room in two JS graphs and in the stylesheet; the verse-end number's look; a check that fails on a 13th verse.

## 3. Design

### 3.1 The mapping (DATA-69)
`core/refs.js` (pure, no DOM), next to `joinPauses`:

| Tanzil | drawn as | where |
|---|---|---|
| U+0652 sukun | U+06E1 | everywhere |
| U+06DF round zero | U+0652 | everywhere |
| U+064B / U+064C / U+064D directly before (an optional alef or alef maqsura and) U+06E2 or U+06ED | U+064E / U+064F / U+0650 | 339 places |
| U+06EB | U+06EC | 12:11 only |
| U+06E3 | U+06DC | 52:37 only |

- `toHafs(text)` — one `replace` with one table; `fromHafs(text)` — its exact inverse. Nothing else is touched: pause
  signs, any other tatweel, yeh, hamza and closed tanween stay Tanzil's (report2: the fuller rule set is not reversible).
- `qdraw(text) = hafsOn ? toHafs(joinPauses(text)) : joinPauses(text)` in a new small module `core/qfont.js`, which
  also holds the state (3.2) and the copy listener. `joinPauses` keeps its meaning.
- **Applied only where an element in the Quran face is written**, by the code that writes it. Text drawn in the UI face
  (history snapshots, slip lines) and every string that is stored, compared, counted, timed, searched, copied by a
  button or sent to the recognizer stays the source. Saved snapshots are never mapped when written.
- Fragments: because the map is per character and per word, `[[q:s:a:from-to]]`, word spans (`data-w`), hidden words,
  order cards and openings are mapped after they are cut from the source; no word index moves. «أوائل الحروف» shows bare
  letters (`firstLetter`): nothing to map there; its opened words and pause signs go through `qdraw`.
- Copy and share: the buttons already copy source strings. A hand selection gives the screen's characters, so
  `qfont.js` listens to `copy` on the document and, when the selection touches an element in the Hafs face, puts
  the selection on the clipboard as plain text, widened to whole words, with `fromHafs` run **only on the parts inside
  elements in the Hafs face** (on our own فصحى text it would turn a sukun into the round zero). (iOS «مشاركة» / «بحث» from the selection menu bypass the event:
  section 5.)
- Screen readers hear the drawn characters: sukun becomes a sign a voice may not know (silent either way); in the 339
  iqlab places tanween is heard as a short vowel. No hidden duplicate text in this piece of work (it would double
  every word span); recorded as a known limit (NFR-A11Y-11, SHOULD, later).

### 3.2 Mapped text and font always together (NFR-TYP-09)
- `fonts.css` names the face with a short family name of ours, `"KFGQPC Hafs"` (a CSS name; the file is untouched).
- `qfont.ready` (awaited by `ui.initPage`, alongside the page's own reads): `document.fonts.load('1em "KFGQPC Hafs"',
  <a sample word>)` raced with 1.5 s. A face returned → `hafsOn = true`, `<html data-qf="h">`. Nothing returned, an
  error, or the time-out → `hafsOn = false`, `data-qf="a"`. (`fonts.check` is not used: it answers true for a family
  nobody declared.)
- CSS: `:root { --f-quran: "Amiri Quran","Amiri",… }` as today; `[data-qf=h] { --f-quran: "KFGQPC Hafs","Amiri",serif }`.
  The Hafs family is named **only** under `data-qf=h`, so a font that arrives late is not swapped under unmapped text.
  «Amiri» (precached, has ﴿ ﴾ … and all of Tanzil's signs) draws the characters the Hafs font lacks.
- **Decided once per page load, never flipped**: no re-render, no layout jump (NFR-FEEL). A slow first visit shows one
  page in Amiri Quran with Tanzil's characters; the next page has the font from the cache.
- `.mu .ph` and `.mu-r b` leave `--f-quran` (they are not Quran text, and the juz' number would turn into a medallion):
  default «Amiri» (`--f-bayt`). A small visible change over the mushaf page — the tester screenshots it, the visual
  designer looks at it.

### 3.3 Where it applies
Every rule of the table in section 2 except the two of «المصحف». **Decided here (not a question): the Quran examples of
the poems' sharh (`.st-ex .qf`, `matn.js`, `materials/poem.js`) are Quran text and take the font and the mapping;**
the abyat, the sharh's own words and the hadith stay in Amiri. «المصحف» keeps its page fonts.

### 3.4 Roll-out and the way back (DEP-12)
`site/config.json` `"quranFont": { "trial": "hafs", "release": "amiri" }`, read by `tools/build.mjs`: a `--strict`
(release) build takes `release`, any other build `trial`. Value `hafs` → the face is in `fonts.css` and the file in the
precache, Amiri Quran is shipped but not precached. Value `amiri` → no Hafs face, no Hafs file in the build, Amiri
Quran precached: the site is byte for byte today's in behaviour, because `fonts.load` finds no face.
**One step back:** set the value to `amiri`, build, one push. `release` becomes `hafs` when the owner says «انشر» after
his iPhone check.

### 3.5 Budgets and offline (OFF-35)
| Option | Precache free (of 80.4 KB today) | Offline |
|---|---|---|
| **B (default)** Hafs WOFF2 precached (85.7 KB), Amiri Quran shipped, not precached (+60.7) | **55.4 KB**, about 54 after code and strings | Hafs from the first visit; Amiri Quran is fetched only if the Hafs file fails while online |
| A both precached | **−5.3 KB: the build fails** | — |
| C Hafs precached, Amiri Quran deleted | 55.4 KB | fallback is the cut «Amiri» (2,758 verses collide); no one-step way back |
| D the Complex's TTF untouched (236.7 KB) | cannot be precached (−156.3); Amiri Quran stays: 80.4 KB | the font is kept once read (`khayr-data-v1`); a reader who was never online on a Quran page keeps Amiri Quran |
| flag `amiri` | 80.4 KB | as today |

The precache is atomic and hash-checked (OFF-02a), so offline a precached Hafs file cannot be missing.
No request goes to another host: the file is in `site/assets/fonts/`.
- CSS: about +250 B (one `@font-face`, the `[data-qf=h]` rule, the two «المصحف» rules, the verse number's rule) against
  229 free: the header comment of `fonts.css` is shortened (it must stop saying «OFL-licensed» anyway, −80 B) and
  `Traditional Arabic` leaves the stacks if needed. No raise asked.
- JS: `toHafs`, `fromHafs`, `qfont.js` and the calls are about 1.0–1.3 KB in every graph that draws Tanzil text.
  **quiz has 141 B and range 579 B**: step 1 frees at least 1.5 KB in each first, or the work stops there (owner
  decision D5 only then).

### 3.6 Licence and provenance (LIC-36)
Terms shipped inside the font (name table, read today), quoted:
- Licence: «Permission is hereby granted, Free of Cost, to any person obtaining a copy of this Font accompanying this
  license, the rights to Use, Copy, Distribute, subject to the following conditions: 1. The Font Software cannot be
  Sold, Modified, Altered, Translated, Reverse Engineered, Decompiled, Disassembled, Reproduced or Attempted to
  discover the Source Code of this Font in no means.» · «KFGQPC retains full title and ownership of this Typeface both
  as artwork and font software. This Agreement does not grant you any intellectual property rights in the Font.»
  (© 2010 in this file; LIC-25 recorded 2009 for the page fonts.)
- Copyright field: «The digitally signed machine readable Typeface(Font) … may not be reproduced, modified without the
  express written approval of King Fahd Glorious Quran Printing Complex.»
- The Complex's own page (fonts.qurancomplex.gov.sa/wp02/en/?p=19, read today through a stored copy): «You can get the
  font free of charge.» · «No other individual or party has the right to reprogram or modify its structures …» ·
  programming «under the supervision and review of the calligrapher of the Musḥaf» · and in Arabic: «فضلاً قم بتحميل
  الإصدار 2.2 للخط لضمان الحصول على أحدث نسخة من الخط.»

Source: the Complex's download page gave no file address from here. Byte-identical copies:
`thetruetruth/quran-data-kfgqpc` @ `281dbbe8eed1370daa5a023b6cd81655cbfd6473` (`hafs/font/hafs.18.ttf`, `.woff2`) and
`quran/quran.com-frontend-next` @ `4e2473e7fc659554f493234833f2466146a0c5b4`
(`public/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.ttf`, `.woff2`).
TTF sha256 `a0636e68e375af9552470d67773936f54d536e6586ce2608311b2fe7f9cbec3a`; WOFF2 (87,760 B) sha256
`8c00e7a7d5f773bcfb1642fdcfba505dbd81975fef39f14718827a32d075020c`.

**Is WOFF2 a modification?** We convert nothing ourselves. The published WOFF2 has the same outlines (every glyph
compared) and the same layout tables as the TTF, but **the Complex's digital signature table (`DSIG`, 4,484 B) is gone**
and `glyf`/`head` are re-encoded, as any WOFF2 does. So it is a third party's repackaging, not the Complex's file.
LIC-25 already accepts exactly this for the page fonts of «المصحف» (Quran.com's web-font files). Default: the same —
ship Quran.com's WOFF2, pinned by sha256, never subset or edited. The strict reading is option D above. This is the
owner's call (D1); neither of us is a lawyer.

Android app / store: the terms allow free distribution, so a free app carrying the file is within them; **a paid app,
a paid unlock or selling anything that contains the font is not**. A store asks the publisher to hold the rights to
what the app carries: what we hold is this licence text, not a letter from the Complex. LIC-27 (the app is free) keeps
us inside. If he ever wants certainty, a written request to the Complex is the way (not planned here).

Credit on «عن التطبيق» (فصحى), replacing `about.fonts`:
> «نص القرآن الكريم خارج صفحة «المصحف» مكتوب بخط «حفص» العثماني من إعداد مجمع الملك فهد لطباعة المصحف الشريف، وهو
> للمجمع وحده، يُوزَّع مجانًا ولا يُباع ولا يُعدَّل، وملفّه هنا كما نُشر. والنص نفسه نص «تنزيل»، وتُعرَض بضع علامات منه
> بالرمز الذي ينتظره هذا الخط (السكون، والصفر المستدير، والتنوين قبل الميم الصغيرة، وموضعان في يوسف ١١ والطور ٣٧)، ولا تُرسم الشرطة التي تحمل الألف الخنجرية كما في نص المجمع، دون
> تغيير في النص المحفوظ. وباقي الخطوط: «IBM Plex Sans Arabic» و«Amiri» و«Amiri Quran» برخصة SIL Open Font License.
> ونصوص الرخص مرفقة مع التطبيق.»

### 3.7 CLAUDE.md rule 4 — new wording of the exceptions (for the owner to see; the lead puts it in)
> Two exceptions, both the Complex's fonts:
> (a) (owner decision, 2026-12-06: «خط المجمع في المصحف بس») the page «المصحف» draws each page in the King Fahd Complex
> page fonts, and every word of it is checked by `tools/mushaf/import_site.py` to stand for a Tanzil word.
> (b) (owner decision, 2026-12-27 10:44, after «مش عايز اضبط حاجة مانيوال .. عايز خط جاهز متراجع»: «أ») every other page
> draws the Tanzil text in the Complex's «KFGQPC HAFS Uthmanic Script» font. That font expects the Complex's encoding,
> so **at display time only** one function (`toHafs`, `core/refs.js`) shows some of Tanzil's signs by the code the font
> draws correctly: sukun, the round zero, tanween before a small meem, and one sign each in 12:11 and 52:37; and it
> leaves out the tatweel under a dagger alef, as the Complex's own text does. The
> function has an exact inverse, tested over all 6,236 verses. Stored text, references, word indexes, timings, what a
> recitation is compared with, search and copy stay Tanzil's characters. The mapped characters are never shown in
> another font, nor Tanzil's own in this one. The Complex's own text is not used.

## 4. Requirements

New: **DATA-69** (the mapping, 3.1) · **NFR-TYP-09** (font and mapped text together; decided once per page; no digit
in the Hafs face except the verse-end number as decided in D2) · **LIC-36** (3.6: terms quoted, source, commit, both
sha256, version, no subsetting or editing, credit, free only) · **OFF-35** (3.5, option B) · **DEP-12** (3.4) ·
**NFR-A11Y-11** SHOULD (screen-reader limit) · **OWNER-11** (the decision and its open points) · **TST-139…143**.
Amended: NFR-TYP-01 (Quran face; «all OFL» no longer true), NFR-TYP-02 (verse number, per D2), NFR-TYP-07/-08 (the
line height is the Quran text's, whichever face; value per D3), LIC-03 (the font only, never the Complex's text),
LIC-30 (licence texts: OFL files and `KFGQPC-Hafs.txt`, the name-table text verbatim), DATA-68 (composed with
DATA-69), EX-32 (openings differ as drawn too). Also: README (licences line, map unchanged), `about.fonts`,
`tools/fonts.mjs` comment, `build.mjs` line 133, TRACEABILITY.md, CONTENT-TODO.md.
NFR-FEEL-09: no page, name or link changes; the map in README is untouched.

## 5. Steps (one developer pass each; the tester after each; one push at the end)

**Step 0 — the file and the numbers (lead or tester, no site code).** Try once more for the Complex's version 2.2
(the name its page gives is «KFGQPC Uthmanic Script HAFS»). If a copy with a traceable source is found: run
`fontcmp/scripts/collide.py` and `lines.py` on it with the same swap and compare with 0.18. Same or better and the
same swap → use it and re-pin; anything else → stay on 0.18 and tell the owner. Time-box: one hour.

**Step 1 — room.** Free ≥ 1.5 KB in the `quiz.js` and `range.js` graphs and ≥ 100 B of CSS, changing no behaviour.
Files: whatever the developer measures as cheapest (shared strings, repeated markup helpers); `tools/fonts.mjs`
(shorter, true header). Tests: all suites unchanged and green; the build prints the new free bytes.

**Step 2 — the mapping, pure (DATA-69).** Files: `core/refs.js` (`toHafs`, `fromHafs`), REQUIREMENTS.
TST-139 `tests/unit/hafs-map.test.mjs`, over `data/source/quran-uthmani.txt`:
a) `fromHafs(toHafs(v)) === v` for all 6,236 verses, for every word alone, and for `joinPauses(v)`;
b) the same with the two one-offs checked by reference: the sign in 12:11 and in 52:37 is drawn by its one other code, and
   U+06EB / U+06E3 occur nowhere else in the source (so a new Tanzil file that breaks this fails here);
c) the length differs only by the 5,924 dropped tatweels; `toHafs(joinPauses(v)) === joinPauses(toHafs(v))`;
d) after `toHafs` no verse holds U+06DF, U+06EB, U+06E3 or tanween before a small meem; the source holds no U+06E1;
e) `isMarkToken`, `isPause`, `wordCount`, `wordIndex` give the same answers on a mapped verse as on the source;
f) counts pinned: 6,092 lines of the file (6,068 verses) changed, 339 iqlab places in 321 verses;
g) every verse is drawn exactly as a table written again in the test says.

**Step 3 — the font, the licence, the switch (LIC-36, DEP-12, OFF-35).** Files: `site/assets/fonts/kfgqpc-hafs-18.woff2`
(as fetched from the pinned commit, sha256 checked by a small `tools/fonts/fetch-hafs.mjs` or committed with the hash
in a test), `LICENSES/KFGQPC-Hafs.txt` + README there, `tools/fonts.mjs` (face by config), `tools/build.mjs` (precache
by config; the OFL warning), `site/config.json`, `schemas/` for the new key, `about.fonts`, README, REQUIREMENTS.
TST-140 unit: the shipped file's sha256 is the pinned one; its name table says «Version 0.18» and the Complex; the
licence file equals name ID 13; a build with `hafs` lists the Hafs file and not Amiri Quran in the precache and stays
under 2,048 KB with ≥ 40 KB free (50 until 2026-12-27); a build with `amiri` has no Hafs file and no Hafs face; a `--strict` build follows
`release`. e2e (390 px): «عن التطبيق» shows the credit; no request leaves the origin.

**Step 4 — the state and the coupling (NFR-TYP-09).** Files: `core/qfont.js` (new), `core/ui.js` (`initPage` awaits
it), `app.css` (`[data-qf=h]`, `.mu .ph`, `.mu-r b`). No caller maps yet, so the CSS rule ships in step 5's commit set
only; the developer keeps steps 4–6 in one working tree.
TST-141 `tests/e2e/qfont.test.mjs` at 390×844, light and dark: a) font served → `data-qf=h`; b) font request aborted →
`data-qf=a`, no U+06E1 in the document, computed family of `.frag.qf` starts with «Amiri Quran»; c) font delayed 3 s →
`a` for the whole page view, no element changes size when it arrives (bounding boxes before and after), the next
navigation is `h`; d) offline after the first visit → `h`.

**Step 5 — every drawing site.** Replace `joinPauses` by `qdraw` where the element is in the Quran face; leave it
where the text is in the UI face. Files: `core/render.js` (`refHtml`), `core/stage.js` (`drawn`/`wordHtml`),
`core/rec-card.js` (`part`), `types/first-letters.js`, `types/progressive-hide.js`, `types/order-verses.js`,
`pages/plan.js` (three openings, the run line), `pages/matn.js`, `core/materials/poem.js`, `pages/admin.js` (line 89,
if it is in the Quran face), `site/exam/index.html` (it names Amiri Quran: check why), `tests/render/stage-render.js`.
Not changed: `history.js` snapshots, `exam.js` slips, `random.js` line 244, every store, timing, recognizer and
comparison path.
TST-142 e2e at 390 px on: «وضع العرض» (2:76, 2:255, 12:11, 52:37), an exam of every round type, «اختبار أي مدى» with
«أوائل الحروف», «الإخفاء التدريجي» and «رتّب الآيات», the random exam, «خطة الحفظ», «عن السورة», «متن التحفة» with a
bayt that has examples, «سجلي», «التسميع» result:
a) every text node whose element's computed family starts with «KFGQPC Hafs» holds none of U+06DF, U+06EB, U+06E3,
   and equals `toHafs` of its source; no node outside such elements holds U+06E1;
b) `data-w` word spans: same count and same numbers as before; the word being heard is marked as before (range test);
c) hidden words stay hidden and open on a tap; an opened first letter shows the mapped word;
d) order cards: no two cards of a window read the same as drawn (EX-32), on 2:68–70;
e) a saved answer's snapshot in IndexedDB holds Tanzil's characters; what the recognizer result is compared with is the
   source (existing recite tests untouched and green);
f) select a verse by script, dispatch `copy`: the clipboard text equals the source substring (joined pause signs
   aside); the copy buttons give what they gave before;
g) no Arabic-Indic or Latin digit is drawn in the Hafs face except the verse number as D2 decides; ﴿ ﴾ and … are
   drawn (by «Amiri») and are not empty boxes;
h) unit `pause-join.test.mjs` and `fonts-subset.test.mjs` amended, not weakened.

**Step 6 — layout (after the owner's D2 and D3).** Files: `app.css` only (and `render.js` `vnum` / `stage` `vnum` if
D2 = the font's medallion). The tester measures before the owner is asked: `lines.py`-style pitch needed by this font
(median, p99, max) at 360 px over the whole Quran, and screenshots at 390 px, light and dark, of: the stage on 2:255
and 2:282 (fit above the controls, STG-24, TST-136), an exam card, three order cards, a line of «أوائل الحروف» (bare
letters in this font), `.hz-run .qf` at 1.1 rem = 17.6 px and `.ord-i` at 19.2 px (report2: the marks are hairline at
18 px, comfortable from 22), 1:1 (basmala), 32:15 (۩), 2:26 (۞), a verse number. Proposal only, not decided: the
font's own line is 1.76 em and no line pair collides at 2.45, so 2.2 may be enough and would give the stage and the
exam cards more text per screen; and a size about 1.1 times today's would bring the letters back to today's height
(alef 25.3 px against 27.8 at 40 px).
TST-143: line height and size of every Quran rule as decided; no line pair shares ink on the pages of TST-142
(the tester's `text.mjs` method, in the e2e suite, threshold as his: 6 device px at DPR 3).

**Step 7 — the scanner as a gate.** Files: `tools/fonts/scan-marks.py` (from `/home/claude/overlap/intra.py` and
`fontcmp/scripts/collide.py`: paths relative to the repo, the font and text as arguments, `toHafs` + `joinPauses`
applied), `tests/fixtures/qfont-touch.json` (font sha256, Tanzil sha256, threshold 0.010 em, the 12 references,
damma+madda 0), `tests/unit/qfont-touch.test.mjs`, `ci.yml` if Python with `uharfbuzz fonttools brotli numpy scipy`
is acceptable there (the developer reads `ci.yml`; else the tool runs in `release-check` and by the tester).
Acceptance: the tool's list equals the 12 exactly — a 13th verse, a damma into a madda, or a changed font or source
hash without a fresh run fails. The tester makes one board of the 12 words (64 px, light and dark, the touching
pixels in red) for the owner, and runs `/home/claude/overlap/scan.mjs`'s line-pair method on the stage for 2:282,
6:151, 2:276, 40:1.

**Step 8 — Apple's text engine, then the trial.** Extend `tests/render/stage-render.js` and the `render-check`
workflow with the Hafs variant on the verses of section 6 (Core Text beside Chromium; one push to `render-check`).
Reviewer agent on the whole diff; usability review at 390 px (NFR-FEEL-10); `npm test`; one push `v1` and `v1:trial`.
Nothing is ported to the Claude pages (rule 8).

## 6. Risks, and what cannot be tested here

- **iPhone (Core Text, not HarfBuzz).** Marks, the two ligatures and the medallion may sit differently. For the owner
  on `trial.khayrukum.pages.dev`, Safari and the home-screen app, light and dark:
  «وضع العرض» on البقرة 76 (his case), 255, 72 (the worst word), 18 (صمٌّۢ: tanween before the small meem), 245
  (يبصۜط), 282 (long, scrolls); يوسف 11 (تأمنّا); الطور 37 (المصيطرون: the seen under the sad); فصلت 44 (ءاعجمي);
  هود 41 (مجريها); الكهف 50; هود 59; السجدة 15 (۩); the start of a rub' (۞).
  Then one exam of «اختبار أي مدى» with «رتّب الآيات», «أوائل الحروف» and «الإخفاء التدريجي»; «خطة الحفظ» (the small
  opening lines); «سجلي»; a bayt of the Tuhfa with its Quran examples; long-press a verse → «نسخ» and paste it in Notes.
- iOS «مشاركة» and «بحث» from the selection menu do not fire `copy`: they carry the drawn characters. Known limit.
- Screen readers (VoiceOver, TalkBack) on the mapped signs: not testable here.
- Version: the Complex says 2.2 is the latest; everything measured is 0.18 (2019).
- Nobody has reviewed «this font + Tanzil + this swap»; the Complex's review covers its font with its own text.
  Tanween stays closed where the Madinah mushaf opens it (as today).
- The licence is the text inside the file; its wording both grants «Copy, Distribute» and forbids «Reproduced».
- First visit on a slow line: one page view in Amiri Quran (by design), then the new font.
- The collisions are computed from outlines (HarfBuzz), not from screenshots; 66 verses have a mark near another
  letter (kaf with a dagger alef most of all) — on the tester's board for a look.
- JS room: if step 1 cannot free 1.5 KB in the quiz and range graphs cleanly, the work waits for D5.

## 7. Owner decisions — one at a time, each with its picture

| # | Question (فصحى للعرض، يُسأل بالمصرية) | Picture | Options | Default |
|---|---|---|---|---|
| D1 | أيّ ملف للخط نضع؟ | بطاقة واحدة: الملفان وحجمهما وما يعمل دون إنترنت | أ) ملف الويب كما ينشره Quran.com (٨٦ ك.ب، يعمل دون إنترنت من أول زيارة، الحروف نفسها، وتوقيع المجمع الرقمي غير موجود فيه) · ب) ملف المجمع كما هو (٢٣٧ ك.ب، لا يدخل الحفظ المسبق: يعمل دون إنترنت بعد أول قراءة فقط) | أ (كما في خطوط «المصحف»، LIC-25) |
| D2 | كيف يُكتب رقم الآية؟ | آية واحدة بالشكلين، ٣٩٠ بكسل | أ) «﴿٦﴾» كما اليوم (القوسان بخط أميري) · ب) علامة آخر الآية التي في خط المجمع والرقم داخلها | أ |
| D3 | حجم الخط وتباعد السطور | «وضع العرض» على آية الكرسي بثلاث صور | أ) كما اليوم (الحجم نفسه، ٢٫٤٥) · ب) أكبر قليلًا (×١٫١) والتباعد نفسه · ج) الحجم نفسه وسطور أقرب (٢٫٢) | أ |
| D4 | نص القاعدة ٤ الجديد (القسم ٣٫٧) | صورة النص | موافق · عدّل | موافق (قال «أ») |
| D5 | **فقط إن لم يجد المطوّر مكانًا:** رفع حدّ الجافاسكربت للصفحة من ١٥٠ إلى ١٥٢ ك.ب | سطر الأرقام | نعم · لا (يُؤجَّل النسخ اليدوي المصحَّح) | لا يُسأل إلا عند الحاجة |

Production follows his «انشر» after the iPhone check (rule 9); the config value `release` changes then.
